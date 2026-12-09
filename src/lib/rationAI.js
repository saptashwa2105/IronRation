/**
 * RationAI — Conversational AI Context Builder & Supabase Edge Function Client
 * Integrates with the `rationai-chat` Edge Function (no API keys or service-role secrets in frontend).
 */
import {
  supabase,
  isOfflineMode,
  getUserScopeKey,
  isGuestProfile,
  fetchRationAIChatMessages,
  syncRationAIChatMessages,
  clearRationAIChatMessages,
} from './supabase';
import { HOSTEL_STAPLE_INVENTORY, NO_COOK_HOSTEL_RECIPES } from '../data/hostelRecipes';
import {
  WORKOUT_TEMPLATES,
  GYM_EXERCISE_DATABASE,
  HOME_CUSTOM_EXERCISES,
} from '../data/workoutData';
import { calculateBMI, getBMICategory } from '../utils/macroCalculator';
import { calculateEMA, calculateLinearTrajectory, getLocalDateKey } from '../utils/chartMath';

export const RATION_AI_IDENTITY = {
  name: 'RationAI',
  role: 'Conversational fitness, hostel nutrition, workout, and recovery companion.',
  tagline: 'CONVERSATIONAL AI COMPANION',
  greeting:
    "Hi! Ask me anything about workouts, hostel meals, macros, or recovery in English, Hindi, or Hinglish.",
};

// Optional starter shortcuts (never restrictive)
export const QUICK_TACTICAL_PROMPTS = [
  'Analyse my fitness progress',
  'How much protein should I consume?',
  'Review my workout routine',
  'Help me improve my nutrition',
  'Explain my BMI',
  'Suggest improvements to my diet',
];

const CHAT_STORAGE_PREFIX = 'ironration_rationai_history';
const THREAD_ARCHIVE_PREFIX = 'ironration_rationai_threads';
const MAX_STORED_MESSAGES = 30;
const MAX_ARCHIVED_THREADS = 15;
const MAX_CLIENT_HISTORY_MESSAGES = 14;
const MAX_CLIENT_MESSAGE_CHARS = 1500;
const inFlightChatRequests = new Map();

export class RationAIError extends Error {
  constructor(message, { code = 'UNKNOWN_ERROR', status = 500, retryable = true, retryAfterSeconds = null } = {}) {
    super(message);
    this.name = 'RationAIError';
    this.code = code;
    this.status = status;
    this.retryable = retryable;
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

export function getRationAIChatStorageKey(user) {
  return getUserScopeKey(CHAT_STORAGE_PREFIX, user);
}

export function createInitialMessages() {
  return [
    {
      id: 'msg_0',
      sender: 'assistant',
      senderName: 'RationAI',
      text: RATION_AI_IDENTITY.greeting,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    },
  ];
}

export function loadStoredChatHistory(user) {
  if (!user || typeof window === 'undefined' || !window.localStorage) {
    return createInitialMessages();
  }
  try {
    const raw = window.localStorage.getItem(getRationAIChatStorageKey(user));
    if (!raw) return createInitialMessages();
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed) || parsed.length === 0) return createInitialMessages();
    const clean = parsed
      .filter((m) => m && (m.sender === 'user' || m.sender === 'assistant') && typeof m.text === 'string' && !m.isError)
      .slice(-MAX_STORED_MESSAGES);
    return clean.length > 0 ? clean : createInitialMessages();
  } catch {
    return createInitialMessages();
  }
}

export function saveStoredChatHistory(messages, user) {
  if (!user || typeof window === 'undefined' || !window.localStorage || !Array.isArray(messages)) return;
  try {
    const clean = messages.filter((m) => !m?.isError).slice(-MAX_STORED_MESSAGES);
    window.localStorage.setItem(getRationAIChatStorageKey(user), JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export function deriveConversationTitle(messages) {
  if (!Array.isArray(messages)) return 'New Conversation';
  const firstUserMsg = messages.find(
    (m) => m?.sender === 'user' && typeof m.text === 'string' && m.text.trim().length > 0
  );
  if (!firstUserMsg) return 'New Conversation';
  const normalized = firstUserMsg.text.trim().replace(/\s+/g, ' ');
  return normalized.length > 52 ? `${normalized.slice(0, 49)}...` : normalized;
}

export function getRationAIThreadsStorageKey(user) {
  return getUserScopeKey(THREAD_ARCHIVE_PREFIX, user);
}

export function loadArchivedThreads(user) {
  if (!user || typeof window === 'undefined' || !window.localStorage) return [];
  try {
    const raw = window.localStorage.getItem(getRationAIThreadsStorageKey(user));
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter((t) => t && t.id && Array.isArray(t.messages) && t.messages.length > 0)
      .slice(0, MAX_ARCHIVED_THREADS);
  } catch {
    return [];
  }
}

export function saveArchivedThreads(threads, user) {
  if (!user || typeof window === 'undefined' || !window.localStorage || !Array.isArray(threads)) return;
  try {
    const clean = threads
      .filter((t) => t && t.id && Array.isArray(t.messages) && t.messages.length > 0)
      .slice(0, MAX_ARCHIVED_THREADS);
    window.localStorage.setItem(getRationAIThreadsStorageKey(user), JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors cleanly
  }
}

export {
  fetchRationAIChatMessages,
  syncRationAIChatMessages,
  clearRationAIChatMessages,
};

function resolveTodayWeekday() {
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return days[new Date().getDay()];
}

function resolveInventory(user, propInventory) {
  if (Array.isArray(propInventory) && propInventory.length > 0) {
    return propInventory;
  }
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const scoped = window.localStorage.getItem(getUserScopeKey('ironration_inventory', user));
      if (scoped) {
        const parsed = JSON.parse(scoped);
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // Ignore parse errors
    }
  }
  return HOSTEL_STAPLE_INVENTORY;
}

function resolveWorkoutContext(user, todayWeekday) {
  let customSchedule = null;
  if (typeof window !== 'undefined' && window.localStorage) {
    try {
      const scopedKey = getUserScopeKey('ironration_custom_workout', user);
      const raw = window.localStorage.getItem(scopedKey) || (!user || isGuestProfile(user) ? window.localStorage.getItem('ironration_custom_workout') : null);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          customSchedule = parsed;
        }
      }
    } catch {
      // Ignore parse errors
    }
  }

  let activeSource = 'PPL Default Template';
  let todayEntry = null;

  if (customSchedule) {
    activeSource = 'Saved Custom Split';
    todayEntry = customSchedule.find((d) => d?.day?.toLowerCase() === todayWeekday.toLowerCase()) || null;
  } else {
    const pplSchedule = WORKOUT_TEMPLATES?.ppl?.schedule || [];
    todayEntry = pplSchedule.find((d) => d?.day?.toLowerCase() === todayWeekday.toLowerCase()) || null;
  }

  const plannedExercises = [];
  if (todayEntry) {
    if (Array.isArray(todayEntry.exercises)) {
      todayEntry.exercises.forEach((ex) => {
        if (ex?.name) plannedExercises.push(`${ex.name} (${ex.sets || 3}x${ex.reps || '10'})`);
      });
    } else if (Array.isArray(todayEntry.autoFilled)) {
      todayEntry.autoFilled.forEach((ex) => {
        if (ex?.name) plannedExercises.push(`${ex.name} (${ex.sets || 3}x${ex.reps || '10'})`);
      });
      if (todayEntry.defaultSlot3?.exercise) plannedExercises.push(todayEntry.defaultSlot3.exercise);
      if (todayEntry.defaultSlot4?.exercise) plannedExercises.push(todayEntry.defaultSlot4.exercise);
    }
  }

  const gymMuscles = Object.keys(GYM_EXERCISE_DATABASE || {});
  const gymExerciseCount = gymMuscles.reduce((sum, m) => sum + (GYM_EXERCISE_DATABASE[m]?.length || 0), 0);
  const homeExerciseCount = Object.keys(HOME_CUSTOM_EXERCISES || {}).reduce(
    (sum, m) => sum + (HOME_CUSTOM_EXERCISES[m]?.length || 0),
    0
  );

  return {
    activeSource,
    todayDay: todayWeekday,
    todaySplitName: todayEntry?.name || todayEntry?.tabLabel || undefined,
    todayFocus: todayEntry?.focus || undefined,
    isRestDay: Boolean(todayEntry?.isRest),
    plannedExercises: plannedExercises.slice(0, 8),
    exerciseLibrarySummary: {
      gymExercises: gymExerciseCount,
      homeExercises: homeExerciseCount,
      muscleGroups: gymMuscles,
    },
  };
}

/**
 * Build minimal, non-PII IronRation fitness context safely grounded in actual app state.
 */
export function buildRationAIContext({
  user,
  macroTargets,
  proteinGap,
  inventory,
  weeklyMenu,
  weighInHistory,
}) {
  const todayWeekday = resolveTodayWeekday();
  const hasUser = Boolean(user);
  const firstName = user?.name ? String(user.name).trim().split(/\s+/)[0].slice(0, 30) : 'User';

  const weightKg = typeof user?.weight === 'number' || Number(user?.weight) > 0 ? Number(user.weight) : null;
  const heightCm = typeof user?.height === 'number' || Number(user?.height) > 0 ? Number(user.height) : null;
  const goalWeightKg = typeof user?.goalWeight === 'number' || Number(user?.goalWeight) > 0 ? Number(user.goalWeight) : null;
  const bmi = weightKg && heightCm ? calculateBMI(weightKg, heightCm) : null;
  const bmiMeta = bmi ? getBMICategory(bmi) : null;

  // Today's actual meals across capitalized or lowercase keys
  const dayMenu = weeklyMenu && typeof weeklyMenu === 'object' ? weeklyMenu[todayWeekday] : null;
  const mealSlots = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
  const todayMeals = [];
  let loggedProtein = 0;
  let loggedCalories = 0;

  if (dayMenu && typeof dayMenu === 'object') {
    mealSlots.forEach((slot) => {
      const items = dayMenu[slot] || dayMenu[slot.toLowerCase()];
      if (Array.isArray(items) && items.length > 0) {
        items.forEach((dish) => {
          if (dish?.name) {
            const p = Number(dish.protein || 0);
            const c = Number(dish.calories || 0);
            loggedProtein += p;
            loggedCalories += c;
            todayMeals.push(`${slot}: ${dish.name} (${Math.round(p)}g P, ${Math.round(c)} kcal)`);
          }
        });
      }
    });
  }

  const roundedProtein = Math.round(loggedProtein);
  const roundedCalories = Math.round(loggedCalories);
  const targetProtein = macroTargets?.protein ? Number(macroTargets.protein) : null;
  const computedGap =
    typeof proteinGap === 'number'
      ? proteinGap
      : targetProtein !== null
        ? Math.max(0, targetProtein - roundedProtein)
        : null;

  // Dorm inventory & matching no-cook recipes
  const effectiveInventory = resolveInventory(user, inventory);
  const inStockSet = new Set(effectiveInventory.filter((i) => i?.defaultChecked).map((i) => i.id));
  const inStockItems = effectiveInventory.filter((i) => i?.defaultChecked).map((i) => i.name).slice(0, 16);

  const matchedRecipes = NO_COOK_HOSTEL_RECIPES.filter((recipe) => {
    const reqs = recipe.requiredIngredients || recipe.requiredItems || [];
    return reqs.every((id) => inStockSet.has(id));
  })
    .slice(0, 8)
    .map((r) => `${r.name} (${r.targetProtein}g P, ${r.calories} kcal, ${r.prepTime})`);

  // Body composition & EMA telemetry strictly from real weighInHistory
  const safeHistory = Array.isArray(weighInHistory) ? weighInHistory.filter((w) => w?.weight && w?.date) : [];
  let latestWeighIn = null;
  let emaWeightKg = null;
  let trajectory = { hasValidTrend: false };

  if (safeHistory.length > 0) {
    const emaSeries = calculateEMA(safeHistory, 5);
    const sorted = [...safeHistory]
      .map((item, idx) => ({ item, ema: emaSeries[idx]?.smoothedWeight, ms: Date.parse(item.date) || 0 }))
      .sort((a, b) => b.ms - a.ms);
    const latest = sorted[0];
    latestWeighIn = {
      date: latest.item.date,
      weightKg: Number(latest.item.weight),
      ...(latest.item.bodyFat !== null && latest.item.bodyFat !== undefined
        ? { bodyFatPct: Number(latest.item.bodyFat) }
        : {}),
    };
    emaWeightKg = latest.ema ? Number(latest.ema) : Number(latest.item.weight);
    trajectory = calculateLinearTrajectory(safeHistory, goalWeightKg || Number(latest.item.weight), Number(latest.item.weight));
  }

  return {
    profile: hasUser
      ? {
          firstName,
          goal: user?.goal === 'cut' ? 'cut' : user?.goal === 'bulk' ? 'bulk' : 'unspecified',
          heightCm,
          weightKg,
          goalWeightKg,
          bmi,
          bmiCategory: bmiMeta?.label,
        }
      : { firstName: 'Guest', goal: 'unspecified' },
    targets: {
      calories: macroTargets?.calories ?? null,
      proteinG: targetProtein,
      carbsG: macroTargets?.carbs ?? null,
      fatsG: macroTargets?.fats ?? null,
      fiberG: macroTargets?.fiber ?? null,
      hydrationL: weightKg ? Number((weightKg * 0.048).toFixed(1)) : null,
    },
    todayNutrition: {
      day: todayWeekday,
      todayDate: getLocalDateKey(),
      loggedMealsCount: todayMeals.length,
      proteinG: roundedProtein,
      calories: roundedCalories,
      proteinGapG: computedGap,
      meals: todayMeals.slice(0, 16),
    },
    hostel: {
      inStockItems,
      matchedRecipes,
    },
    workout: resolveWorkoutContext(user, todayWeekday),
    bodyComposition: {
      weighInCount: safeHistory.length,
      latestWeighIn,
      emaWeightKg,
      hasValidTrend: Boolean(trajectory?.hasValidTrend),
      weeklyRateKg: trajectory?.hasValidTrend ? trajectory.slopePerWeek : null,
      projectedGoalDate: trajectory?.hasValidTrend ? trajectory.targetReachDate : null,
    },
  };
}

async function invokeRationAIFunctionOnce(
  supabaseClient,
  accessToken,
  payloadMessages,
  context,
  confirmActionId = null,
  cancelActionId = null
) {
  return await supabaseClient.functions.invoke('rationai-chat', {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
    body: {
      messages: payloadMessages,
      context: context || {},
      ...(confirmActionId ? { confirmActionId } : {}),
      ...(cancelActionId ? { cancelActionId } : {}),
    },
  });
}

async function readErrorBody(error) {
  const ctx = error?.context;
  if (!ctx) return null;

  try {
    if (typeof ctx.clone === 'function') {
      const cloned = ctx.clone();
      if (typeof cloned.json === 'function') {
        return await cloned.json();
      }
      if (typeof cloned.text === 'function') {
        const text = await cloned.text();
        return text ? JSON.parse(text) : null;
      }
    }
    if (typeof ctx.json === 'function') {
      return await ctx.json();
    }
  } catch {
    try {
      if (typeof ctx.text === 'function') {
        const raw = await ctx.text();
        return raw ? { error: raw } : null;
      }
    } catch {
      return null;
    }
  }
  return null;
}

/**
 * Send a conversational turn to the authenticated `rationai-chat` Supabase Edge Function
 * with safe single-retry backoff on transient relay/5xx failures.
 */
export async function sendRationAIChat({
  messages,
  context,
  confirmActionId = null,
  cancelActionId = null,
  supabaseClient = supabase,
  offline = isOfflineMode,
}) {
  if (offline || !supabaseClient) {
    throw new RationAIError(
      'Live RationAI requires a configured Supabase cloud connection.',
      { code: 'OFFLINE_MODE', status: 503, retryable: false }
    );
  }

  const { data: sessionData, error: sessionError } = await supabaseClient.auth.getSession();
  const accessToken = sessionData?.session?.access_token;

  if (sessionError || !accessToken) {
    throw new RationAIError(
      'Sign in with your IronRation account to use RationAI.',
      { code: 'AUTH_REQUIRED', status: 401, retryable: false }
    );
  }

  const payloadMessages = (Array.isArray(messages) ? messages : [])
    .filter((m) => m && !m.isError && typeof m.text === 'string' && m.text.trim().length > 0)
    .slice(-MAX_CLIENT_HISTORY_MESSAGES)
    .map((m) => ({
      role: m.sender === 'assistant' || m.role === 'assistant' ? 'assistant' : 'user',
      text: m.text.trim().slice(0, MAX_CLIENT_MESSAGE_CHARS),
    }));

  if (payloadMessages.length === 0) {
    throw new RationAIError('Please enter a message before sending.', {
      code: 'EMPTY_MESSAGE',
      status: 400,
      retryable: false,
    });
  }

  const tailMessage = payloadMessages[payloadMessages.length - 1]?.text || '';
  const dedupeKey = `${accessToken.slice(-16)}:${confirmActionId || cancelActionId || 'chat'}:${tailMessage}`;
  if (inFlightChatRequests.has(dedupeKey)) {
    return await inFlightChatRequests.get(dedupeKey);
  }

  const runRequest = async () => {
    let attempt = 0;
    const maxAttempts = 2;

    while (attempt < maxAttempts) {
      attempt += 1;
      const { data, error } = await invokeRationAIFunctionOnce(
        supabaseClient,
        accessToken,
        payloadMessages,
        context,
        confirmActionId,
        cancelActionId
      );

      if (!error) {
        if (!data?.reply) {
          throw new RationAIError('RationAI returned an empty response. Please try again.', {
            code: 'EMPTY_RESPONSE',
            status: 502,
            retryable: true,
          });
        }
        return data;
      }

      const isNetworkOrRelay =
        error?.name === 'FunctionsFetchError' || error?.name === 'FunctionsRelayError';
      const status = error?.context?.status || (isNetworkOrRelay ? 503 : 502);
      const parsedBody = await readErrorBody(error);
      const code =
        parsedBody?.code ||
        (status === 401
          ? 'AUTH_REQUIRED'
          : status === 429
            ? 'RATE_LIMITED'
            : status === 503
              ? 'UPSTREAM_OVERLOADED'
              : status === 504
                ? 'TIMEOUT'
                : 'UPSTREAM_ERROR');

      // Retry only fast relay/502/503 hiccups; never double-fire full 24s server timeouts or rate limits
      const isFastTransient =
        isNetworkOrRelay || status === 500 || status === 502 || status === 503;

      if (isFastTransient && attempt < maxAttempts) {
        await new Promise((resolve) => setTimeout(resolve, 650));
        continue;
      }

      const message =
        parsedBody?.error ||
        (status === 401
          ? 'Your session expired. Please sign in again to continue.'
          : status === 429
            ? 'Too many requests or free-tier quota reached. Please wait a moment and try again.'
            : isNetworkOrRelay
              ? 'Network error reaching RationAI. Please check your connection and retry.'
              : 'Unable to reach RationAI right now. Please tap Retry.');

      throw new RationAIError(message, {
        code,
        status,
        retryable: status !== 401 && code !== 'AUTH_REQUIRED' && code !== 'SERVICE_UNCONFIGURED',
        retryAfterSeconds: parsedBody?.retryAfterSeconds || null,
      });
    }
  };

  const pendingPromise = runRequest().finally(() => {
    inFlightChatRequests.delete(dedupeKey);
  });
  inFlightChatRequests.set(dedupeKey, pendingPromise);
  return await pendingPromise;
}

/**
 * Compatibility wrapper preserving previous export signature while using the real Edge Function.
 */
export async function getRationAIResponse({
  prompt,
  user,
  macroTargets,
  proteinGap,
  inventory = [],
  weeklyMenu = {},
  weighInHistory = [],
  conversationHistory = [],
}) {
  const context = buildRationAIContext({
    user,
    macroTargets,
    proteinGap,
    inventory,
    weeklyMenu,
    weighInHistory,
  });

  const messages = [
    ...(Array.isArray(conversationHistory) ? conversationHistory : []),
    { sender: 'user', text: prompt },
  ];

  const data = await sendRationAIChat({ messages, context });
  return data.reply;
}
