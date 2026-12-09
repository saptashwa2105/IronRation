import { createClient } from 'jsr:@supabase/supabase-js@2';
import {
  DEFAULT_IP_RPM_LIMIT,
  DEFAULT_RPD_LIMIT,
  DEFAULT_RPM_LIMIT,
  MAX_OUTPUT_TOKENS,
  MAX_REQUEST_BYTES,
  buildAuthoritativeContextFromDb,
  buildCandidateModels,
  buildCorsHeaders,
  buildSystemInstruction,
  checkRateLimit,
  isTransientUpstreamStatus,
  mapGeminiError,
  resolveSafeWeekday,
  sanitizeMessages,
  type RateLimitEntry,
} from './logic.ts';
import {
  CALORIE_OVERRIDE_PREF_KEY,
  FOOD_PREFERENCES_PREF_KEY,
  GEMINI_TOOL_DECLARATIONS,
  NOTIFICATION_PREFERENCES_PREF_KEY,
  PENDING_ACTION_PREF_KEY,
  WORKOUT_COMPLETIONS_PREF_KEY,
  clearPendingAction,
  dispatchRationAITool,
  executePendingAction,
  loadActivePendingAction,
  parseConfirmationIntent,
  resolveSafeLocalDate,
  type ToolExecutionContext,
} from './tools.ts';

const userRateStore = new Map<string, RateLimitEntry>();
const ipRateStore = new Map<string, RateLimitEntry>();

function jsonResponse(payload: unknown, status: number, extraHeaders: Record<string, string> = {}) {
  return new Response(JSON.stringify(payload), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      ...extraHeaders,
    },
  });
}

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

async function callGeminiSingle({
  apiKey,
  model,
  systemInstruction,
  contents,
  useTools = true,
  timeoutMs = 12_000,
}: {
  apiKey: string;
  model: string;
  systemInstruction: string;
  contents: Array<{ role: string; parts: Array<Record<string, unknown>> }>;
  useTools?: boolean;
  timeoutMs?: number;
}) {
  const endpoint = `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent`;

  const generationConfig: Record<string, unknown> = {
    temperature: 0.4,
    topP: 0.9,
    maxOutputTokens: MAX_OUTPUT_TOKENS,
  };
  if (/^gemini-(2\.5|3)/i.test(model)) {
    generationConfig.thinkingConfig = { thinkingBudget: 0 };
  }

  const requestBody: Record<string, unknown> = {
    systemInstruction: {
      parts: [{ text: systemInstruction }],
    },
    contents,
    generationConfig,
  };

  if (useTools) {
    requestBody.tools = [{ functionDeclarations: GEMINI_TOOL_DECLARATIONS }];
  }

  return await fetch(endpoint, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-goog-api-key': apiKey,
    },
    signal: AbortSignal.timeout(timeoutMs),
    body: JSON.stringify(requestBody),
  });
}

async function discoverAvailableGeminiFlashModels(apiKey: string, timeoutMs = 6_000): Promise<string[]> {
  try {
    const res = await fetch('https://generativelanguage.googleapis.com/v1beta/models', {
      method: 'GET',
      headers: { 'x-goog-api-key': apiKey },
      signal: AbortSignal.timeout(timeoutMs),
    });
    if (!res.ok) return [];
    const json = await res.json();
    const models = Array.isArray(json?.models) ? json.models : [];
    const supported = models
      .filter((m: { supportedGenerationMethods?: string[]; name?: string }) =>
        Array.isArray(m?.supportedGenerationMethods) &&
        m.supportedGenerationMethods.includes('generateContent') &&
        typeof m?.name === 'string'
      )
      .map((m: { name: string }) => m.name.replace(/^models\//, ''));

    // Prefer flash models first, newest/stable order
    const flashModels = supported.filter((n: string) => /flash/i.test(n) && !/image|tts|audio|thinking/i.test(n));
    return flashModels.length > 0 ? flashModels.slice(0, 4) : supported.slice(0, 3);
  } catch {
    return [];
  }
}

async function callGeminiModelTurn({
  apiKey,
  candidateModels,
  systemInstruction,
  contents,
  deadlineMs,
}: {
  apiKey: string;
  candidateModels: string[];
  systemInstruction: string;
  contents: Array<{ role: string; parts: Array<Record<string, unknown>> }>;
  deadlineMs: number;
}) {
  let lastStatus = 502;
  let lastErrBody = '';
  let lastWasTimeout = false;
  const modelsToTry = [...candidateModels];
  let discoveredInjected = false;

  for (let mIdx = 0; mIdx < modelsToTry.length; mIdx++) {
    const model = modelsToTry[mIdx];
    const maxAttemptsForModel = mIdx === 0 ? 2 : 1;

    for (let attempt = 1; attempt <= maxAttemptsForModel; attempt++) {
      const remainingMs = deadlineMs - Date.now();
      if (remainingMs < 2_500) break;

      try {
        const perModelTimeoutMs =
          mIdx === 0 && attempt === 1 && modelsToTry.length > 1
            ? Math.min(8_000, remainingMs)
            : Math.min(12_000, remainingMs);
        const res = await callGeminiSingle({
          apiKey,
          model,
          systemInstruction,
          contents,
          useTools: true,
          timeoutMs: perModelTimeoutMs,
        });

        if (res.ok) {
          const json = await res.json();
          const candidate = json?.candidates?.[0];
          const parts = Array.isArray(candidate?.content?.parts) ? candidate.content.parts : [];
          const functionCalls = parts
            .filter((p: Record<string, unknown>) => p?.functionCall && typeof p.functionCall === 'object')
            .map((p: Record<string, unknown>) => p.functionCall as { name: string; args?: unknown });
          const replyText = parts
            .map((p: { text?: string }) => (typeof p?.text === 'string' ? p.text : ''))
            .join('')
            .trim();

          if (functionCalls.length > 0 || replyText) {
            return {
              ok: true as const,
              model,
              rawParts: parts as Array<Record<string, unknown>>,
              functionCalls,
              replyText,
              finishReason: candidate?.finishReason,
            };
          }

          const finishReason = candidate?.finishReason;
          if (finishReason === 'SAFETY' || finishReason === 'RECITATION') {
            return { ok: false as const, status: 400, errBody: 'SAFETY', isTimeout: false };
          }

          console.warn('[rationai-chat] Empty Gemini candidate', { model, finishReason });
          lastStatus = 502;
          lastErrBody = 'EMPTY_CANDIDATE';
        } else {
          lastStatus = res.status;
          lastErrBody = await res.text().catch(() => '');
          console.warn('[rationai-chat] Gemini non-OK response', {
            model,
            attempt,
            status: lastStatus,
            detail: lastErrBody.slice(0, 180),
          });

          if (lastStatus === 400 || lastStatus === 401 || lastStatus === 403 || lastStatus === 429) {
            return { ok: false as const, status: lastStatus, errBody: lastErrBody, isTimeout: false };
          }

          if (lastStatus === 404 || ((lastStatus === 503 || lastStatus === 502) && mIdx < modelsToTry.length - 1)) {
            if (lastStatus === 404 && !discoveredInjected && deadlineMs - Date.now() > 5_000) {
              discoveredInjected = true;
              const discovered = await discoverAvailableGeminiFlashModels(apiKey, Math.min(5_000, deadlineMs - Date.now() - 2_000));
              for (const dm of discovered) {
                if (!modelsToTry.includes(dm)) {
                  modelsToTry.push(dm);
                }
              }
            }
            break;
          }
        }
      } catch (err) {
        const isTimeout = err instanceof Error && (err.name === 'TimeoutError' || err.name === 'AbortError');
        lastWasTimeout = isTimeout;
        lastStatus = isTimeout ? 504 : 502;
        lastErrBody = err instanceof Error ? err.message : 'FETCH_ERROR';
        console.warn('[rationai-chat] Gemini fetch exception', {
          model,
          attempt,
          isTimeout,
          message: lastErrBody.slice(0, 180),
        });
        if (isTimeout && mIdx < modelsToTry.length - 1) {
          break;
        }
      }

      if (isTransientUpstreamStatus(lastStatus) && deadlineMs - Date.now() > 4_000) {
        const baseDelay = attempt === 1 && mIdx === 0 ? 350 : 650;
        const jitter = Math.floor(Math.random() * 200);
        await sleep(baseDelay + jitter);
      }
    }
  }

  return {
    ok: false as const,
    status: lastStatus,
    errBody: lastErrBody,
    isTimeout: lastWasTimeout,
  };
}

async function callGeminiWithToolLoop({
  apiKey,
  candidateModels,
  systemInstruction,
  messages,
  execCtx,
}: {
  apiKey: string;
  candidateModels: string[];
  systemInstruction: string;
  messages: Array<{ role: 'user' | 'assistant'; text: string }>;
  execCtx: ToolExecutionContext;
}) {
  const deadlineMs = Date.now() + 26_000;
  const contents: Array<{ role: string; parts: Array<Record<string, unknown>> }> = messages.map((msg) => ({
    role: msg.role === 'assistant' ? 'model' : 'user',
    parts: [{ text: msg.text }],
  }));

  let usedModel = candidateModels[0] || 'gemini-2.5-flash';
  const maxHops = 3;

  for (let hop = 0; hop < maxHops; hop++) {
    const turn = await callGeminiModelTurn({
      apiKey,
      candidateModels: hop === 0 ? candidateModels : [usedModel, ...candidateModels.filter((m) => m !== usedModel)],
      systemInstruction,
      contents,
      deadlineMs,
    });

    if (!turn.ok) {
      if (execCtx.actionLogs.length > 0) {
        const failed = execCtx.actionLogs.filter((l) => !l.ok);
        const succeeded = execCtx.actionLogs.filter((l) => l.ok && l.operation !== 'read');
        if (succeeded.length > 0) {
          return {
            ok: true as const,
            model: usedModel,
            replyText: `Done! ${succeeded.map((s) => s.summary).join('; ')}.`,
          };
        }
        if (failed.length > 0) {
          return {
            ok: true as const,
            model: usedModel,
            replyText: `I couldn't complete that update: ${failed.map((f) => f.summary).join('; ')}.`,
          };
        }
      }
      return turn;
    }

    usedModel = turn.model;

    if (turn.functionCalls.length === 0) {
      return {
        ok: true as const,
        model: turn.model,
        replyText: turn.replyText,
      };
    }

    // Execute Gemini-requested tools cleanly against RLS-enforced userClient
    contents.push({ role: 'model', parts: turn.rawParts });
    const responseParts: Array<Record<string, unknown>> = [];

    for (const call of turn.functionCalls.slice(0, 5)) {
      const toolResult = await dispatchRationAITool(call.name, call.args, execCtx);
      if (!toolResult.ok) {
        execCtx.actionLogs.push({
          tool: call.name,
          operation: 'error',
          module: toolResult.module || 'system',
          summary: toolResult.error || 'Operation failed',
          ok: false,
        });
      }
      responseParts.push({
        functionResponse: {
          name: call.name,
          response: { result: toolResult },
        },
      });
    }

    contents.push({ role: 'user', parts: responseParts });
  }

  const completed = execCtx.actionLogs.filter((l) => l.ok && l.operation !== 'read');
  if (execCtx.stagedPendingAction) {
    return {
      ok: true as const,
      model: usedModel,
      replyText: `${execCtx.stagedPendingAction.summary}. Please confirm (Yes / Cancel)?`,
    };
  }
  if (completed.length > 0) {
    return {
      ok: true as const,
      model: usedModel,
      replyText: `Done! ${completed.map((c) => c.summary).join('; ')}.`,
    };
  }
  return { ok: false as const, status: 504, errBody: 'TOOL_LOOP_EXCEEDED', isTimeout: true };
}

Deno.serve(async (req: Request) => {
  const corsHeaders = buildCorsHeaders(
    req.headers.get('origin'),
    Deno.env.get('ALLOWED_ORIGINS')
  );

  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204, headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return jsonResponse({ error: 'Method not allowed.', code: 'METHOD_NOT_ALLOWED' }, 405, corsHeaders);
  }

  // 1. Authenticate caller via Supabase Auth using public anon key (no service-role key needed)
  const supabaseUrl = Deno.env.get('SUPABASE_URL');
  const supabaseAnonKey = Deno.env.get('SUPABASE_ANON_KEY');
  if (!supabaseUrl || !supabaseAnonKey) {
    return jsonResponse(
      { error: 'Supabase runtime environment is incomplete.', code: 'SERVER_MISCONFIGURED' },
      500,
      corsHeaders
    );
  }

  const authHeader = req.headers.get('authorization') || '';
  const match = authHeader.match(/^Bearer\s+(.+)$/i);
  const accessToken = match?.[1]?.trim();

  if (!accessToken) {
    return jsonResponse(
      { error: 'Please sign in with your IronRation account to chat with RationAI.', code: 'AUTH_REQUIRED' },
      401,
      corsHeaders
    );
  }

  const authClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  const { data: authData, error: authError } = await authClient.auth.getUser(accessToken);
  const authedUser = authData?.user;
  if (authError || !authedUser?.id) {
    return jsonResponse(
      { error: 'Your session is invalid or expired. Please sign in again.', code: 'AUTH_INVALID' },
      401,
      corsHeaders
    );
  }

  // 2. Enforce per-user and per-IP rate limits
  const rpmLimit = Number(Deno.env.get('RATIONAI_RPM_LIMIT')) || DEFAULT_RPM_LIMIT;
  const rpdLimit = Number(Deno.env.get('RATIONAI_RPD_LIMIT')) || DEFAULT_RPD_LIMIT;
  const nowMs = Date.now();

  const userRate = checkRateLimit(`user:${authedUser.id}`, nowMs, userRateStore, rpmLimit, rpdLimit);
  if (!userRate.allowed) {
    return jsonResponse(
      {
        error: `Too many requests. Please wait ${userRate.retryAfterSeconds}s before asking again.`,
        code: 'RATE_LIMITED',
        retryAfterSeconds: userRate.retryAfterSeconds,
      },
      429,
      {
        ...corsHeaders,
        'Retry-After': String(userRate.retryAfterSeconds),
      }
    );
  }

  const forwardedIp = (req.headers.get('x-forwarded-for') || '').split(',')[0].trim();
  if (forwardedIp) {
    const ipRate = checkRateLimit(`ip:${forwardedIp}`, nowMs, ipRateStore, DEFAULT_IP_RPM_LIMIT, rpdLimit * 2);
    if (!ipRate.allowed) {
      return jsonResponse(
        {
          error: `Network request limit reached. Please wait ${ipRate.retryAfterSeconds}s and retry.`,
          code: 'RATE_LIMITED',
          retryAfterSeconds: ipRate.retryAfterSeconds,
        },
        429,
        {
          ...corsHeaders,
          'Retry-After': String(ipRate.retryAfterSeconds),
        }
      );
    }
  }

  // 3. Parse and validate bounded JSON body
  const rawBodyText = await req.text();
  if (rawBodyText.length > MAX_REQUEST_BYTES) {
    return jsonResponse(
      { error: 'Conversation payload is too large. Try resetting older chat history.', code: 'PAYLOAD_TOO_LARGE' },
      400,
      corsHeaders
    );
  }

  let parsedBody: Record<string, unknown>;
  try {
    parsedBody = JSON.parse(rawBodyText);
  } catch {
    return jsonResponse({ error: 'Invalid JSON request body.', code: 'INVALID_JSON' }, 400, corsHeaders);
  }

  const msgResult = sanitizeMessages(parsedBody?.messages);
  if (!msgResult.ok) {
    return jsonResponse({ error: msgResult.error, code: 'INVALID_MESSAGES' }, 400, corsHeaders);
  }

  // 4. Fetch ONLY the authenticated user's authoritative records via RLS-enforced client
  const userClient = createClient(supabaseUrl, supabaseAnonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
    global: {
      headers: {
        Authorization: `Bearer ${accessToken}`,
      },
    },
  });

  const clientContext =
    parsedBody?.context && typeof parsedBody.context === 'object' && !Array.isArray(parsedBody.context)
      ? (parsedBody.context as Record<string, unknown>)
      : {};
  const todayNutritionHint =
    clientContext.todayNutrition && typeof clientContext.todayNutrition === 'object'
      ? (clientContext.todayNutrition as Record<string, unknown>)
      : {};
  const todayWeekday = resolveSafeWeekday(todayNutritionHint.day);
  const todayDate = resolveSafeLocalDate(todayNutritionHint.todayDate || clientContext.todayDate);
  const confirmActionId = typeof parsedBody?.confirmActionId === 'string' ? parsedBody.confirmActionId.trim() : null;
  const cancelActionId = typeof parsedBody?.cancelActionId === 'string' ? parsedBody.cancelActionId.trim() : null;

  const execCtx: ToolExecutionContext = {
    dbClient: userClient,
    userId: authedUser.id,
    todayWeekday,
    todayDate,
    mutatedModules: new Set<string>(),
    actionLogs: [],
    stagedPendingAction: null,
  };

  // 4a. Check active pending confirmation before running model
  const activePending = await loadActivePendingAction(userClient, authedUser.id);
  const latestUserText = msgResult.messages[msgResult.messages.length - 1]?.text || '';
  const confirmIntent = parseConfirmationIntent(latestUserText);

  if (activePending) {
    if (cancelActionId === activePending.id || (!confirmActionId && confirmIntent === 'cancel')) {
      await clearPendingAction(userClient, authedUser.id);
      execCtx.actionLogs.push({
        tool: activePending.actionName,
        operation: 'cancelled',
        module: activePending.targetModule,
        summary: `Cancelled: ${activePending.summary}`,
        ok: true,
      });
      return jsonResponse(
        {
          reply: `Cancelled — no changes were made (${activePending.summary}).`,
          model: 'rationai-engine',
          actionLogs: execCtx.actionLogs,
          pendingAction: null,
          mutatedModules: [],
          rateRemaining: { minute: userRate.remainingMinute, day: userRate.remainingDay },
        },
        200,
        corsHeaders
      );
    }

    if (confirmActionId === activePending.id || (!cancelActionId && confirmIntent === 'confirm')) {
      const execRes = await executePendingAction(execCtx, activePending);
      if (!execRes.ok) {
        execCtx.actionLogs.push({
          tool: activePending.actionName,
          operation: 'error',
          module: activePending.targetModule,
          summary: execRes.error || 'Could not execute confirmed action.',
          ok: false,
        });
        return jsonResponse(
          {
            reply: `I couldn't complete that update because the database operation failed: ${execRes.error || 'Please try again.'}`,
            model: 'rationai-engine',
            actionLogs: execCtx.actionLogs,
            pendingAction: null,
            mutatedModules: Array.from(execCtx.mutatedModules),
            rateRemaining: { minute: userRate.remainingMinute, day: userRate.remainingDay },
          },
          200,
          corsHeaders
        );
      }

      return jsonResponse(
        {
          reply: `Done! ${execRes.summary || activePending.summary}.`,
          model: 'rationai-engine',
          actionLogs: execCtx.actionLogs,
          pendingAction: null,
          mutatedModules: Array.from(execCtx.mutatedModules),
          rateRemaining: { minute: userRate.remainingMinute, day: userRate.remainingDay },
        },
        200,
        corsHeaders
      );
    }

    // Topic shifted while an action was waiting -> clear stale pending action so it never fires later by mistake
    await clearPendingAction(userClient, authedUser.id);
  }

  const [
    profileRes,
    weightLogsRes,
    menuRes,
    inventoryRes,
    prefsRes,
    customExRes,
  ] = await Promise.all([
    userClient
      .from('profiles')
      .select('full_name, age, height_cm, current_weight_kg, target_weight_kg, goal_directive, activity_level, dietary_preference')
      .eq('id', authedUser.id)
      .maybeSingle(),
    userClient
      .from('weight_logs')
      .select('log_date, scale_weight_kg, ema_weight_kg, body_fat_pct')
      .eq('user_id', authedUser.id)
      .order('log_date', { ascending: false })
      .limit(60),
    userClient
      .from('user_mess_menus')
      .select('day_of_week, meal_slot, food_items')
      .eq('user_id', authedUser.id)
      .limit(28),
    userClient
      .from('user_inventory')
      .select('item_id, item_name, is_in_stock, quantity')
      .eq('user_id', authedUser.id)
      .limit(60),
    userClient
      .from('user_preferences')
      .select('preference_key, preference_value')
      .eq('user_id', authedUser.id)
      .in('preference_key', [
        'custom_workout_routine',
        'workout_preferences',
        'dietary_filter',
        'hostel_preferences',
        CALORIE_OVERRIDE_PREF_KEY,
        WORKOUT_COMPLETIONS_PREF_KEY,
        FOOD_PREFERENCES_PREF_KEY,
        NOTIFICATION_PREFERENCES_PREF_KEY,
        PENDING_ACTION_PREF_KEY,
      ]),
    userClient
      .from('user_custom_exercises')
      .select('name, muscle_group')
      .eq('user_id', authedUser.id)
      .limit(30),
  ]);

  const authoritativeContext = buildAuthoritativeContextFromDb({
    authUser: {
      id: authedUser.id,
      fullName:
        (typeof authedUser.user_metadata?.full_name === 'string' && authedUser.user_metadata.full_name) ||
        (typeof authedUser.user_metadata?.name === 'string' && authedUser.user_metadata.name) ||
        null,
    },
    profileRow: profileRes.data || null,
    weightLogs: weightLogsRes.data || [],
    todayMenuRows: (menuRes.data || []).filter((r) => !r.day_of_week || String(r.day_of_week).toLowerCase() === todayWeekday.toLowerCase()),
    allMenuRows: menuRes.data || [],
    inventoryRows: inventoryRes.data || [],
    preferenceRows: prefsRes.data || [],
    customExerciseRows: customExRes.data || [],
    todayWeekday,
    todayDate,
    clientHints: clientContext,
  });

  // 5. Verify Gemini API secret stored in Supabase Secrets
  const geminiApiKey = Deno.env.get('GEMINI_API_KEY')?.trim();
  if (!geminiApiKey) {
    return jsonResponse(
      { error: 'RationAI is not configured yet on the server (missing GEMINI_API_KEY secret).', code: 'SERVICE_UNCONFIGURED' },
      503,
      corsHeaders
    );
  }

  const systemInstruction = buildSystemInstruction(authoritativeContext);
  const candidateModels = buildCandidateModels(
    Deno.env.get('GEMINI_MODEL'),
    Deno.env.get('GEMINI_FALLBACK_MODEL')
  );

  const outcome = await callGeminiWithToolLoop({
    apiKey: geminiApiKey,
    candidateModels,
    systemInstruction,
    messages: msgResult.messages,
    execCtx,
  });

  if (!outcome.ok) {
    const mapped = mapGeminiError(outcome.isTimeout ? 504 : outcome.status, outcome.errBody);
    return jsonResponse(
      {
        error: mapped.error,
        code: mapped.code,
        upstreamStatus: outcome.status,
        retryAfterSeconds: mapped.retryAfterSeconds,
      },
      mapped.status,
      {
        ...corsHeaders,
        ...(mapped.retryAfterSeconds ? { 'Retry-After': String(mapped.retryAfterSeconds) } : {}),
      }
    );
  }

  return jsonResponse(
    {
      reply: outcome.replyText,
      model: outcome.model,
      contextUserFirstName: (authoritativeContext.profile as Record<string, unknown>)?.firstName,
      actionLogs: execCtx.actionLogs,
      pendingAction: execCtx.stagedPendingAction,
      mutatedModules: Array.from(execCtx.mutatedModules),
      rateRemaining: {
        minute: userRate.remainingMinute,
        day: userRate.remainingDay,
      },
    },
    200,
    corsHeaders
  );
});
