/**
 * Controlled backend tool registry, strict input validation, RLS-enforced CRUD
 * executors, and persistent pending-action confirmation engine for RationAI 2.0.
 *
 * Security invariants:
 * - Zero arbitrary SQL or model-supplied SQL strings.
 * - Authenticated user UUID always comes exclusively from the verified JWT session.
 * - All database reads and writes execute through the caller's JWT Supabase client (RLS enforced).
 * - Destructive deletes are strictly two-step and never run without explicit user confirmation.
 */

export const PENDING_ACTION_PREF_KEY = 'rationai_pending_action';
export const CALORIE_OVERRIDE_PREF_KEY = 'calorie_target_override';
export const WORKOUT_COMPLETIONS_PREF_KEY = 'workout_completions';
export const FOOD_PREFERENCES_PREF_KEY = 'food_preferences';
export const NOTIFICATION_PREFERENCES_PREF_KEY = 'notification_preferences';

export const PENDING_ACTION_TTL_MS = 10 * 60 * 1000;

export const VALID_WEEKDAYS = [
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
  'Sunday',
] as const;

export const VALID_MEAL_SLOTS = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'] as const;

export interface PendingActionRecord {
  id: string;
  actionName: string;
  args: Record<string, unknown>;
  summary: string;
  confirmationType: 'mutation' | 'delete';
  targetModule: string;
  createdAtIso: string;
  expiresAtIso: string;
}

export interface ActionLogItem {
  tool: string;
  operation: 'read' | 'create' | 'update' | 'delete' | 'pending' | 'cancelled' | 'error';
  module: string;
  summary: string;
  ok: boolean;
}

export interface ToolExecutionContext {
  // deno-lint-ignore no-explicit-any
  dbClient: any;
  userId: string;
  todayWeekday: string;
  todayDate: string;
  mutatedModules: Set<string>;
  actionLogs: ActionLogItem[];
  stagedPendingAction: PendingActionRecord | null;
}

export interface ToolResult {
  ok: boolean;
  operation?: ActionLogItem['operation'];
  module?: string;
  summary?: string;
  requiresConfirmation?: boolean;
  pendingAction?: PendingActionRecord | null;
  data?: unknown;
  error?: string;
  code?: string;
}

const DEFAULT_CUSTOM_WORKOUT_FALLBACK = [
  {
    day: 'Monday',
    tabLabel: 'Chest & Tri',
    isRest: false,
    focus: 'Chest & Triceps Hypertrophy',
    targetMuscles: ['Chest', 'Triceps'],
    exercises: [
      { id: 'c_ex_1', name: 'Barbell Bench Press', muscle: 'Chest', sets: '4', reps: '6-8', tip: 'Retract scapula, arch slightly, drive through heels.' },
      { id: 'c_ex_2', name: 'Incline Dumbbell Press', muscle: 'Chest', sets: '3', reps: '8-12', tip: 'Upper chest clavicular focus at 30 degrees.' },
      { id: 'c_ex_3', name: 'Cable Chest Fly (High-to-Low)', muscle: 'Chest', sets: '3', reps: '12-15', tip: 'Squeeze pecs for 1 second at full contraction.' },
      { id: 'c_ex_4', name: 'Overhead Rope Cable Extension', muscle: 'Triceps', sets: '3', reps: '12-15', tip: 'Full overhead tricep long head stretch.' },
      { id: 'c_ex_5', name: 'Straight Bar Pushdowns', muscle: 'Triceps', sets: '3', reps: '10-12', tip: 'Lock out elbows cleanly at the bottom.' },
    ],
  },
  {
    day: 'Tuesday',
    tabLabel: 'Back & Bi',
    isRest: false,
    focus: 'Lats, Upper Back & Biceps',
    targetMuscles: ['Back', 'Biceps'],
    exercises: [
      { id: 'c_ex_6', name: 'Barbell Deadlift / RDL', muscle: 'Back', sets: '4', reps: '5-6', tip: 'Brace core and lats; hinge hips back smoothly.' },
      { id: 'c_ex_7', name: 'Lat Pulldown (Neutral Grip)', muscle: 'Back', sets: '4', reps: '8-12', tip: 'Drive elbows down to hip pockets.' },
      { id: 'c_ex_8', name: 'Chest-Supported T-Bar Row', muscle: 'Back', sets: '3', reps: '10-12', tip: 'Retract shoulder blades fully at peak.' },
      { id: 'c_ex_9', name: 'Incline Dumbbell Curl', muscle: 'Biceps', sets: '3', reps: '10-12', tip: 'Keep elbows behind torso for maximum bicep stretch.' },
      { id: 'c_ex_10', name: 'Cross-Body Hammer Curls', muscle: 'Biceps', sets: '3', reps: '12-14', tip: 'Brachialis and forearm thickness.' },
    ],
  },
  {
    day: 'Wednesday',
    tabLabel: 'Legs & Core',
    isRest: false,
    focus: 'Quads, Hamstrings & Core',
    targetMuscles: ['Quads', 'Hamstrings', 'Abs/Core'],
    exercises: [
      { id: 'c_ex_11', name: 'Barbell Back Squat', muscle: 'Quads', sets: '4', reps: '6-8', tip: 'Descend below parallel with knees tracking toes.' },
      { id: 'c_ex_12', name: 'Romanian Deadlift (Dumbbell/Bar)', muscle: 'Hamstrings', sets: '3', reps: '8-10', tip: 'Deep hamstring stretch with soft knee bend.' },
      { id: 'c_ex_13', name: 'Leg Press (Low & Narrow Footing)', muscle: 'Quads', sets: '3', reps: '10-12', tip: 'Control eccentric phase without locking knees.' },
      { id: 'c_ex_14', name: 'Standing Heavy Calf Raises', muscle: 'Calves', sets: '4', reps: '12-15', tip: '2 second pause at bottom stretch.' },
      { id: 'c_ex_15', name: 'Hanging Leg / Knee Raises', muscle: 'Abs/Core', sets: '3', reps: '12-15', tip: 'Roll pelvis upward without swinging.' },
    ],
  },
  {
    day: 'Thursday',
    tabLabel: 'Shoulders & Arms',
    isRest: false,
    focus: 'Deltoids, Biceps & Triceps',
    targetMuscles: ['Shoulders', 'Biceps', 'Triceps'],
    exercises: [
      { id: 'c_ex_16', name: 'Overhead Barbell Military Press', muscle: 'Shoulders', sets: '4', reps: '6-8', tip: 'Strict vertical press with braced glutes.' },
      { id: 'c_ex_17', name: 'Egyptian Cable Lateral Raise', muscle: 'Shoulders', sets: '4', reps: '12-15', tip: '3D lateral deltoid capping.' },
      { id: 'c_ex_18', name: 'Rear Delt Reverse Pec Deck', muscle: 'Shoulders', sets: '3', reps: '15-20', tip: 'Lead with elbows to isolate rear delts.' },
      { id: 'c_ex_19', name: 'Close-Grip Bench Press', muscle: 'Triceps', sets: '3', reps: '8-10', tip: 'Elbows tucked close to ribcage.' },
      { id: 'c_ex_20', name: 'EZ-Bar Preacher Curl', muscle: 'Biceps', sets: '3', reps: '8-10', tip: 'Strict short head bicep peak.' },
    ],
  },
  {
    day: 'Friday',
    tabLabel: 'Upper Power',
    isRest: false,
    focus: 'Incline Pecs & Lat Thickness',
    targetMuscles: ['Chest', 'Back'],
    exercises: [
      { id: 'c_ex_21', name: 'Incline Dumbbell Press', muscle: 'Chest', sets: '4', reps: '8-10', tip: 'Upper pectoral clavicular recruitment.' },
      { id: 'c_ex_22', name: 'Single-Arm Dumbbell Row', muscle: 'Back', sets: '3', reps: '10 each', tip: 'Pull dumbbell toward hip crease.' },
      { id: 'c_ex_23', name: 'Weighted Chest Dips', muscle: 'Chest', sets: '3', reps: '8-10', tip: 'Lean forward 30 degrees for lower chest bias.' },
      { id: 'c_ex_24', name: 'Lat Pulldown (Neutral Grip)', muscle: 'Back', sets: '3', reps: '10-12', tip: 'V-taper lat width.' },
    ],
  },
  {
    day: 'Saturday',
    tabLabel: 'Lower & Calves',
    isRest: false,
    focus: 'Posterior Chain, Glutes & Calves',
    targetMuscles: ['Glutes', 'Hamstrings', 'Calves'],
    exercises: [
      { id: 'c_ex_25', name: 'Barbell Hip Thrust', muscle: 'Glutes', sets: '4', reps: '8-12', tip: 'Posterior pelvic tilt with 1s lockout.' },
      { id: 'c_ex_26', name: 'Bulgarian Split Squat', muscle: 'Glutes', sets: '3', reps: '8-10 each', tip: 'Forward torso lean for glute bias.' },
      { id: 'c_ex_27', name: 'Lying Leg Curls', muscle: 'Hamstrings', sets: '3', reps: '10-12', tip: 'Strict hamstring flexion.' },
      { id: 'c_ex_28', name: 'Standing Heavy Calf Raises', muscle: 'Calves', sets: '3', reps: '15-20', tip: 'Full stretch and contraction.' },
    ],
  },
  {
    day: 'Sunday',
    tabLabel: 'Rest / Recovery',
    isRest: true,
    focus: 'Mobility & Active Recovery',
    targetMuscles: ['Rest/Recovery'],
    exercises: [
      { id: 'c_ex_29', name: "Heavy Farmer's Walks", muscle: 'Forearms', sets: '3', reps: '45 sec', tip: 'Grip strength and trap stabilization.' },
      { id: 'c_ex_30', name: 'Ab Wheel Rollouts', muscle: 'Abs/Core', sets: '3', reps: '10-12', tip: 'Core anti-extension bracing.' },
    ],
  },
];

export const DEFAULT_NOTIFICATION_PREFS = {
  workoutReminderEnabled: true,
  reminderTime: '18:00',
  nutritionReminderEnabled: true,
  hydrationReminderEnabled: true,
};

// Built-in verified per-unit nutritional reference for common hostel/mess foods
const COMMON_FOOD_MACROS: Array<{
  pattern: RegExp;
  canonicalName: string;
  protein: number;
  carbs: number;
  fats: number;
  fiber: number;
  calories: number;
  isVeg: boolean;
  isEgg?: boolean;
}> = [
  { pattern: /\b(egg omelette|omelette|omlet)\b/i, canonicalName: 'Egg Omelette', protein: 7, carbs: 1, fats: 6.5, fiber: 0, calories: 92, isVeg: false, isEgg: true },
  { pattern: /\b(boiled egg|eggs?|anda)\b/i, canonicalName: 'Boiled Egg', protein: 6, carbs: 0.5, fats: 5, fiber: 0, calories: 72, isVeg: false, isEgg: true },
  { pattern: /\b(paneer\s*bhurji|paneer)\b/i, canonicalName: 'Paneer (100g)', protein: 18, carbs: 4, fats: 20, fiber: 0, calories: 268, isVeg: true },
  { pattern: /\b(chicken breast|chicken)\b/i, canonicalName: 'Chicken Breast (100g)', protein: 27, carbs: 0, fats: 3.5, fiber: 0, calories: 145, isVeg: false },
  { pattern: /\b(soya chunks?|soya)\b/i, canonicalName: 'Soya Chunks (50g)', protein: 26, carbs: 16, fats: 0.5, fiber: 6, calories: 172, isVeg: true },
  { pattern: /\b(whey|protein shake|scoop)\b/i, canonicalName: 'Whey Protein Scoop', protein: 24, carbs: 3, fats: 1.5, fiber: 0, calories: 122, isVeg: true },
  { pattern: /\b(banana|kela)\b/i, canonicalName: 'Banana', protein: 1.3, carbs: 27, fats: 0.3, fiber: 3, calories: 105, isVeg: true },
  { pattern: /\b(milk|doodh)\b/i, canonicalName: 'Milk (250ml)', protein: 8, carbs: 12, fats: 8, fiber: 0, calories: 152, isVeg: true },
  { pattern: /\b(curd|dahi|yogurt)\b/i, canonicalName: 'Curd / Dahi (150g)', protein: 6, carbs: 7, fats: 5, fiber: 0, calories: 97, isVeg: true },
  { pattern: /\b(dal|lentil)\b/i, canonicalName: 'Hostel Dal Bowl', protein: 9, carbs: 22, fats: 3, fiber: 6, calories: 151, isVeg: true },
  { pattern: /\b(roti|chapati|phulka)\b/i, canonicalName: 'Wheat Roti', protein: 3, carbs: 18, fats: 1, fiber: 2.5, calories: 93, isVeg: true },
  { pattern: /\b(rice|chawal)\b/i, canonicalName: 'Steamed Rice (1 Bowl)', protein: 4, carbs: 44, fats: 0.5, fiber: 1, calories: 196, isVeg: true },
  { pattern: /\b(oats|oatmeal)\b/i, canonicalName: 'Oats Bowl (50g)', protein: 6.5, carbs: 33, fats: 3.5, fiber: 5, calories: 190, isVeg: true },
  { pattern: /\b(peanut butter)\b/i, canonicalName: 'Peanut Butter (1 Tbsp)', protein: 4, carbs: 3, fats: 8, fiber: 1, calories: 95, isVeg: true },
  { pattern: /\b(sprouts?|chana)\b/i, canonicalName: 'Moong/Chana Sprouts Bowl', protein: 10, carbs: 22, fats: 1.5, fiber: 6, calories: 142, isVeg: true },
];

function cleanStr(val: unknown, maxLen = 120): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function finiteNum(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

export function normalizeWeekday(raw: unknown, fallbackWeekday = 'Monday'): string | null {
  if (raw === undefined || raw === null || raw === '') return fallbackWeekday;
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase();
  if (s === 'today' || s === 'aaj') return fallbackWeekday;
  const found = VALID_WEEKDAYS.find((d) => d.toLowerCase() === s || d.toLowerCase().startsWith(s.slice(0, 3)));
  return found || null;
}

export function normalizeMealSlot(raw: unknown, fallbackSlot = 'Snacks'): string | null {
  if (raw === undefined || raw === null || raw === '') return fallbackSlot;
  if (typeof raw !== 'string') return null;
  const s = raw.trim().toLowerCase();
  const found = VALID_MEAL_SLOTS.find((m) => m.toLowerCase() === s);
  if (found) return found;
  if (s === 'morning' || s === 'nashta') return 'Breakfast';
  if (s === 'afternoon' || s === 'dopahar') return 'Lunch';
  if (s === 'evening' || s === 'snack') return 'Snacks';
  if (s === 'night' || s === 'raat') return 'Dinner';
  return null;
}

export function normalizeReminderTime(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim().toLowerCase();
  const match24 = trimmed.match(/^([01]?\d|2[0-3]):([0-5]\d)$/);
  if (match24) {
    return `${match24[1].padStart(2, '0')}:${match24[2]}`;
  }
  const match12 = trimmed.match(/^(\d{1,2})(?::([0-5]\d))?\s*(am|pm)$/);
  if (match12) {
    let hr = Number(match12[1]);
    const min = match12[2] || '00';
    const mer = match12[3];
    if (hr < 1 || hr > 12) return null;
    if (mer === 'pm' && hr < 12) hr += 12;
    if (mer === 'am' && hr === 12) hr = 0;
    return `${String(hr).padStart(2, '0')}:${min}`;
  }
  return null;
}

export function resolveSafeLocalDate(rawHint: unknown): string {
  const todayUtc = new Date().toISOString().slice(0, 10);
  if (typeof rawHint === 'string') {
    const clean = rawHint.trim();
    if (/^\d{4}-\d{2}-\d{2}$/.test(clean)) {
      const hintMs = Date.parse(`${clean}T00:00:00Z`);
      const utcMs = Date.parse(`${todayUtc}T00:00:00Z`);
      if (!Number.isNaN(hintMs) && Math.abs(hintMs - utcMs) <= 2 * 86_400_000) {
        return clean;
      }
    }
  }
  return todayUtc;
}

export function normalizeValidLogDate(rawDate: unknown, fallbackToday: string): string | null {
  if (rawDate === undefined || rawDate === null || rawDate === '') return fallbackToday;
  if (typeof rawDate !== 'string') return null;
  const clean = rawDate.trim().toLowerCase();
  if (clean === 'today' || clean === 'aaj') return fallbackToday;
  if (clean === 'yesterday' || clean === 'kal') {
    const ms = Date.parse(`${fallbackToday}T00:00:00Z`) - 86_400_000;
    return new Date(ms).toISOString().slice(0, 10);
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean)) return null;
  const ms = Date.parse(`${clean}T00:00:00Z`);
  if (Number.isNaN(ms)) return null;
  const maxFutureMs = Date.parse(`${fallbackToday}T00:00:00Z`) + 86_400_000;
  if (ms > maxFutureMs || ms < Date.parse('2020-01-01T00:00:00Z')) return null;
  return clean;
}

export function parseConfirmationIntent(text: string): 'confirm' | 'cancel' | null {
  const clean = cleanStr(text, 120)
    .toLowerCase()
    .replace(/[!.,?]+$/g, '')
    .trim();
  if (!clean) return null;

  if (/^(yes|yeah|yep|yup|y|ok|okay|sure|confirm|confirmed|do it|save|save it|haan|ha|han|hn|kar do|kardo|karo|thik hai|theek hai|bilkul|yes please|haan kar do|go ahead)$/.test(clean)) {
    return 'confirm';
  }
  if (/^(no|nope|nah|cancel|stop|abort|don't|dont|na|nahi|mat karo|mat kardo|rehne do|chhod do|skip)$/.test(clean)) {
    return 'cancel';
  }
  return null;
}

export function isPendingActionExpired(pending: PendingActionRecord | null | undefined, nowMs = Date.now()): boolean {
  if (!pending || !pending.expiresAtIso) return true;
  const expMs = Date.parse(pending.expiresAtIso);
  return Number.isNaN(expMs) || expMs <= nowMs;
}

async function readUserPref(dbClient: ToolExecutionContext['dbClient'], userId: string, key: string) {
  const { data, error } = await dbClient
    .from('user_preferences')
    .select('preference_value')
    .eq('user_id', userId)
    .eq('preference_key', key)
    .maybeSingle();
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const, value: data?.preference_value ?? null };
}

async function writeUserPref(dbClient: ToolExecutionContext['dbClient'], userId: string, key: string, value: unknown) {
  const { error } = await dbClient.from('user_preferences').upsert(
    {
      user_id: userId,
      preference_key: key,
      preference_value: value,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,preference_key' }
  );
  if (error) return { ok: false as const, error: error.message };
  return { ok: true as const };
}

export async function loadActivePendingAction(
  dbClient: ToolExecutionContext['dbClient'],
  userId: string,
  nowMs = Date.now()
): Promise<PendingActionRecord | null> {
  const res = await readUserPref(dbClient, userId, PENDING_ACTION_PREF_KEY);
  if (!res.ok || !res.value || typeof res.value !== 'object') return null;
  const rec = res.value as PendingActionRecord;
  if (!rec.id || !rec.actionName) return null;
  if (isPendingActionExpired(rec, nowMs)) {
    await clearPendingAction(dbClient, userId);
    return null;
  }
  return rec;
}

export async function clearPendingAction(dbClient: ToolExecutionContext['dbClient'], userId: string) {
  await dbClient
    .from('user_preferences')
    .delete()
    .eq('user_id', userId)
    .eq('preference_key', PENDING_ACTION_PREF_KEY);
}

async function stagePendingActionInDb(
  ctx: ToolExecutionContext,
  actionName: string,
  args: Record<string, unknown>,
  summary: string,
  confirmationType: 'mutation' | 'delete',
  targetModule: string
): Promise<ToolResult> {
  const now = new Date();
  const pending: PendingActionRecord = {
    id: `pa_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    actionName,
    args,
    summary: cleanStr(summary, 240),
    confirmationType,
    targetModule,
    createdAtIso: now.toISOString(),
    expiresAtIso: new Date(now.getTime() + PENDING_ACTION_TTL_MS).toISOString(),
  };

  const writeRes = await writeUserPref(ctx.dbClient, ctx.userId, PENDING_ACTION_PREF_KEY, pending);
  if (!writeRes.ok) {
    return { ok: false, error: `Could not stage confirmation: ${writeRes.error}`, code: 'DB_WRITE_FAILED' };
  }
  ctx.stagedPendingAction = pending;
  ctx.actionLogs.push({
    tool: actionName,
    operation: 'pending',
    module: targetModule,
    summary: pending.summary,
    ok: true,
  });
  return {
    ok: true,
    operation: 'pending',
    module: targetModule,
    summary: pending.summary,
    requiresConfirmation: true,
    pendingAction: pending,
  };
}

function recordAction(ctx: ToolExecutionContext, item: ActionLogItem) {
  ctx.actionLogs.push(item);
  if (item.ok && (item.operation === 'create' || item.operation === 'update' || item.operation === 'delete')) {
    ctx.mutatedModules.add(item.module);
  }
}

// ============================================================================
// READ EXECUTORS
// ============================================================================

async function execReadProfile(ctx: ToolExecutionContext): Promise<ToolResult> {
  const [profileRes, calPref] = await Promise.all([
    ctx.dbClient
      .from('profiles')
      .select('full_name, age, height_cm, current_weight_kg, target_weight_kg, goal_directive, activity_level, dietary_preference, onboarding_completed')
      .eq('id', ctx.userId)
      .maybeSingle(),
    readUserPref(ctx.dbClient, ctx.userId, CALORIE_OVERRIDE_PREF_KEY),
  ]);
  if (profileRes.error) {
    return { ok: false, error: profileRes.error.message, code: 'DB_READ_FAILED' };
  }
  const p = profileRes.data || {};
  const missing: string[] = [];
  if (!p.age) missing.push('age');
  if (!p.height_cm) missing.push('height_cm');
  if (!p.current_weight_kg) missing.push('current_weight_kg');
  if (!p.target_weight_kg) missing.push('target_weight_kg');
  if (!p.goal_directive) missing.push('goal_directive');

  recordAction(ctx, {
    tool: 'read_profile_and_targets',
    operation: 'read',
    module: 'profile',
    summary: 'Read profile & targets',
    ok: true,
  });

  return {
    ok: true,
    operation: 'read',
    module: 'profile',
    data: {
      profile: p,
      calorieTargetOverride: calPref.ok ? calPref.value : null,
      missingFields: missing,
    },
  };
}

async function execReadWeightHistory(ctx: ToolExecutionContext, args: Record<string, unknown>): Promise<ToolResult> {
  const days = finiteNum(args.days);
  const limit = Math.min(60, Math.max(1, Math.trunc(finiteNum(args.limit) || 30)));
  let query = ctx.dbClient
    .from('weight_logs')
    .select('id, log_date, scale_weight_kg, ema_weight_kg, body_fat_pct, notes')
    .eq('user_id', ctx.userId)
    .order('log_date', { ascending: false })
    .limit(limit);

  if (days !== null && days >= 1 && days <= 365) {
    const cutoffMs = Date.parse(`${ctx.todayDate}T00:00:00Z`) - Math.trunc(days) * 86_400_000;
    const cutoffStr = new Date(cutoffMs).toISOString().slice(0, 10);
    query = query.gte('log_date', cutoffStr);
  }

  const { data, error } = await query;
  if (error) return { ok: false, error: error.message, code: 'DB_READ_FAILED' };

  const entries = (data || []).map((r: Record<string, unknown>) => ({
    id: r.id,
    date: r.log_date,
    weightKg: Number(r.scale_weight_kg),
    emaKg: r.ema_weight_kg !== null ? Number(r.ema_weight_kg) : null,
    bodyFatPct: r.body_fat_pct !== null ? Number(r.body_fat_pct) : null,
    notes: r.notes || undefined,
  }));

  const latest = entries[0] || null;
  const oldest = entries[entries.length - 1] || null;
  const deltaKg = latest && oldest && entries.length >= 2
    ? Number((latest.weightKg - oldest.weightKg).toFixed(2))
    : null;

  recordAction(ctx, {
    tool: 'read_weight_history',
    operation: 'read',
    module: 'weight',
    summary: `Read ${entries.length} weight log(s)`,
    ok: true,
  });

  return {
    ok: true,
    operation: 'read',
    module: 'weight',
    data: { count: entries.length, latest, deltaKg, entries },
  };
}

async function execReadWorkoutRoutine(ctx: ToolExecutionContext, args: Record<string, unknown>): Promise<ToolResult> {
  const requestedDay = args.day ? normalizeWeekday(args.day, ctx.todayWeekday) : null;
  const [routineRes, prefsRes, completionsRes, customExRes] = await Promise.all([
    readUserPref(ctx.dbClient, ctx.userId, 'custom_workout_routine'),
    readUserPref(ctx.dbClient, ctx.userId, 'workout_preferences'),
    readUserPref(ctx.dbClient, ctx.userId, WORKOUT_COMPLETIONS_PREF_KEY),
    ctx.dbClient
      .from('user_custom_exercises')
      .select('id, name, muscle_group, environment, equipment, sets, reps')
      .eq('user_id', ctx.userId)
      .limit(30),
  ]);

  const schedule = Array.isArray(routineRes.ok ? routineRes.value : null) ? routineRes.value : [];
  const filteredDay = requestedDay
    ? schedule.find((d: Record<string, unknown>) => String(d?.day || '').toLowerCase() === requestedDay.toLowerCase()) || null
    : null;

  recordAction(ctx, {
    tool: 'read_workout_routine',
    operation: 'read',
    module: 'workout',
    summary: requestedDay ? `Read ${requestedDay} workout` : 'Read workout schedule',
    ok: true,
  });

  return {
    ok: true,
    operation: 'read',
    module: 'workout',
    data: {
      activeTemplate: (prefsRes.ok && (prefsRes.value as Record<string, unknown>)?.activeTemplateKey) || 'ppl',
      hasCustomSchedule: schedule.length > 0,
      ...(filteredDay ? { requestedDay: filteredDay } : { schedule }),
      completedWorkouts: Array.isArray(completionsRes.ok ? completionsRes.value : null) ? completionsRes.value : [],
      customExercises: customExRes.data || [],
    },
  };
}

async function execReadNutritionSummary(ctx: ToolExecutionContext, args: Record<string, unknown>): Promise<ToolResult> {
  const targetDay = normalizeWeekday(args.day, ctx.todayWeekday) || ctx.todayWeekday;
  const [menuRes, calRes, filterRes, foodPrefRes] = await Promise.all([
    ctx.dbClient
      .from('user_mess_menus')
      .select('day_of_week, meal_slot, food_items')
      .eq('user_id', ctx.userId)
      .eq('day_of_week', targetDay),
    readUserPref(ctx.dbClient, ctx.userId, CALORIE_OVERRIDE_PREF_KEY),
    readUserPref(ctx.dbClient, ctx.userId, 'dietary_filter'),
    readUserPref(ctx.dbClient, ctx.userId, FOOD_PREFERENCES_PREF_KEY),
  ]);

  if (menuRes.error) return { ok: false, error: menuRes.error.message, code: 'DB_READ_FAILED' };

  const totals = { protein: 0, carbs: 0, fats: 0, fiber: 0, calories: 0, itemsCount: 0 };
  const meals: Record<string, unknown[]> = {};
  for (const row of menuRes.data || []) {
    const items = Array.isArray(row.food_items) ? row.food_items : [];
    meals[row.meal_slot] = items;
    for (const d of items) {
      if (!d || typeof d !== 'object') continue;
      totals.protein += Number((d as Record<string, unknown>).protein || 0);
      totals.carbs += Number((d as Record<string, unknown>).carbs || 0);
      totals.fats += Number((d as Record<string, unknown>).fats || 0);
      totals.fiber += Number((d as Record<string, unknown>).fiber || 0);
      totals.calories += Number((d as Record<string, unknown>).calories || 0);
      totals.itemsCount += 1;
    }
  }

  recordAction(ctx, {
    tool: 'read_nutrition_summary',
    operation: 'read',
    module: 'nutrition',
    summary: `Read ${targetDay} nutrition (${Math.round(totals.protein)}g P)`,
    ok: true,
  });

  return {
    ok: true,
    operation: 'read',
    module: 'nutrition',
    data: {
      day: targetDay,
      totals: {
        protein: Math.round(totals.protein),
        carbs: Math.round(totals.carbs),
        fats: Math.round(totals.fats),
        fiber: Math.round(totals.fiber),
        calories: Math.round(totals.calories),
        itemsCount: totals.itemsCount,
      },
      meals,
      calorieTargetOverride: calRes.ok ? calRes.value : null,
      dietaryFilter: filterRes.ok ? filterRes.value : null,
      foodPreferences: foodPrefRes.ok ? foodPrefRes.value : null,
    },
  };
}

async function execReadInventory(ctx: ToolExecutionContext): Promise<ToolResult> {
  const { data, error } = await ctx.dbClient
    .from('user_inventory')
    .select('id, item_id, item_name, category, is_in_stock, quantity')
    .eq('user_id', ctx.userId)
    .order('updated_at', { ascending: false })
    .limit(60);

  if (error) return { ok: false, error: error.message, code: 'DB_READ_FAILED' };

  recordAction(ctx, {
    tool: 'read_hostel_inventory',
    operation: 'read',
    module: 'inventory',
    summary: `Read ${(data || []).length} inventory item(s)`,
    ok: true,
  });

  return {
    ok: true,
    operation: 'read',
    module: 'inventory',
    data: { items: data || [] },
  };
}

async function execReadNotificationsAndPrefs(ctx: ToolExecutionContext): Promise<ToolResult> {
  const [notifPref, notifState, filterPref, foodPref] = await Promise.all([
    readUserPref(ctx.dbClient, ctx.userId, NOTIFICATION_PREFERENCES_PREF_KEY),
    readUserPref(ctx.dbClient, ctx.userId, 'notifications_state'),
    readUserPref(ctx.dbClient, ctx.userId, 'dietary_filter'),
    readUserPref(ctx.dbClient, ctx.userId, FOOD_PREFERENCES_PREF_KEY),
  ]);

  recordAction(ctx, {
    tool: 'read_notifications_and_preferences',
    operation: 'read',
    module: 'preferences',
    summary: 'Read notification & dietary preferences',
    ok: true,
  });

  return {
    ok: true,
    operation: 'read',
    module: 'preferences',
    data: {
      notificationPreferences:
        notifPref.ok && notifPref.value && typeof notifPref.value === 'object'
          ? { ...DEFAULT_NOTIFICATION_PREFS, ...(notifPref.value as Record<string, unknown>) }
          : DEFAULT_NOTIFICATION_PREFS,
      notificationsState: notifState.ok ? notifState.value : null,
      dietaryFilter: filterPref.ok ? filterPref.value : null,
      foodPreferences: foodPref.ok ? foodPref.value : null,
    },
  };
}

// ============================================================================
// MUTATION EXECUTORS (WITH STRICT VALIDATION & RLS)
// ============================================================================

export function validateProfileFields(args: Record<string, unknown>) {
  const patch: Record<string, unknown> = {};
  const changes: string[] = [];

  if (args.age !== undefined && args.age !== null && args.age !== '') {
    const age = finiteNum(args.age);
    if (age === null || age < 13 || age > 100) {
      return { ok: false as const, error: 'Age must be between 13 and 100.' };
    }
    patch.age = Math.round(age);
    changes.push(`age ${patch.age}`);
  }
  if (args.height_cm !== undefined && args.height_cm !== null && args.height_cm !== '') {
    const h = finiteNum(args.height_cm);
    if (h === null || h < 100 || h > 250) {
      return { ok: false as const, error: 'Height must be between 100 cm and 250 cm.' };
    }
    patch.height_cm = Number(h.toFixed(2));
    changes.push(`height ${patch.height_cm} cm`);
  }
  if (args.current_weight_kg !== undefined && args.current_weight_kg !== null && args.current_weight_kg !== '') {
    const w = finiteNum(args.current_weight_kg);
    if (w === null || w < 30 || w > 300) {
      return { ok: false as const, error: 'Current weight must be between 30 kg and 300 kg.' };
    }
    patch.current_weight_kg = Number(w.toFixed(2));
    changes.push(`current weight ${patch.current_weight_kg} kg`);
  }
  if (args.target_weight_kg !== undefined && args.target_weight_kg !== null && args.target_weight_kg !== '') {
    const tw = finiteNum(args.target_weight_kg);
    if (tw === null || tw < 30 || tw > 300) {
      return { ok: false as const, error: 'Target weight must be between 30 kg and 300 kg.' };
    }
    patch.target_weight_kg = Number(tw.toFixed(2));
    changes.push(`target weight ${patch.target_weight_kg} kg`);
  }
  if (args.goal_directive !== undefined && args.goal_directive !== null && args.goal_directive !== '') {
    const g = String(args.goal_directive).trim().toUpperCase();
    const mapped =
      g === 'LEAN_CUT' || g === 'CUT' || g === 'FAT_LOSS'
        ? 'LEAN_CUT'
        : g === 'MASS_BULK' || g === 'BULK' || g === 'MUSCLE_GAIN'
          ? 'MASS_BULK'
          : null;
    if (!mapped) {
      return { ok: false as const, error: 'Goal must be LEAN_CUT or MASS_BULK.' };
    }
    patch.goal_directive = mapped;
    changes.push(`goal ${mapped === 'LEAN_CUT' ? 'Lean Cut' : 'Mass Bulk'}`);
  }
  if (args.activity_level !== undefined && args.activity_level !== null && args.activity_level !== '') {
    const a = String(args.activity_level).trim().toLowerCase();
    if (!['sedentary', 'light', 'moderate', 'active', 'athlete'].includes(a)) {
      return { ok: false as const, error: 'Activity level must be sedentary, light, moderate, active, or athlete.' };
    }
    patch.activity_level = a;
    changes.push(`activity level ${a}`);
  }
  if (args.dietary_preference !== undefined && args.dietary_preference !== null && args.dietary_preference !== '') {
    const d = String(args.dietary_preference).trim().toLowerCase();
    const mapped = d === 'pure_veg' || d === 'veg' || d === 'vegetarian' ? 'pure_veg' : d === 'all' || d === 'non_veg' ? 'all' : null;
    if (!mapped) {
      return { ok: false as const, error: 'Dietary preference must be all or pure_veg.' };
    }
    patch.dietary_preference = mapped;
    changes.push(`dietary preference ${mapped}`);
  }
  if (args.full_name !== undefined && args.full_name !== null && String(args.full_name).trim() !== '') {
    const name = cleanStr(args.full_name, 120);
    if (!name) return { ok: false as const, error: 'Name cannot be empty.' };
    patch.full_name = name;
    changes.push(`name ${name}`);
  }

  if (Object.keys(patch).length === 0) {
    return { ok: false as const, error: 'Specify at least one valid profile field to update.' };
  }
  return { ok: true as const, patch, changes };
}

async function execUpsertProfileFields(ctx: ToolExecutionContext, args: Record<string, unknown>): Promise<ToolResult> {
  const validated = validateProfileFields(args);
  if (!validated.ok) return { ok: false, error: validated.error, code: 'VALIDATION_ERROR' };

  const { data: existing, error: readErr } = await ctx.dbClient
    .from('profiles')
    .select('id, height_cm, current_weight_kg, target_weight_kg, goal_directive')
    .eq('id', ctx.userId)
    .maybeSingle();

  if (readErr) return { ok: false, error: readErr.message, code: 'DB_READ_FAILED' };

  const mergedHeight = (validated.patch.height_cm ?? existing?.height_cm) ?? null;
  const mergedWeight = (validated.patch.current_weight_kg ?? existing?.current_weight_kg) ?? null;
  const mergedTarget = (validated.patch.target_weight_kg ?? existing?.target_weight_kg) ?? null;
  const mergedGoal = (validated.patch.goal_directive ?? existing?.goal_directive) ?? null;
  const onboardingCompleted = Boolean(mergedHeight && mergedWeight && mergedTarget && mergedGoal);

  const upsertPayload = {
    id: ctx.userId,
    ...validated.patch,
    onboarding_completed: onboardingCompleted,
    updated_at: new Date().toISOString(),
  };

  const { data: savedRow, error: writeErr } = await ctx.dbClient
    .from('profiles')
    .upsert(upsertPayload, { onConflict: 'id' })
    .select('age, height_cm, current_weight_kg, target_weight_kg, goal_directive, activity_level, dietary_preference, full_name, onboarding_completed')
    .maybeSingle();

  if (writeErr) return { ok: false, error: writeErr.message, code: 'DB_WRITE_FAILED' };

  const summary = `Updated profile: ${validated.changes.join(', ')}`;
  recordAction(ctx, {
    tool: 'upsert_profile_fields',
    operation: 'update',
    module: 'profile',
    summary,
    ok: true,
  });

  return { ok: true, operation: 'update', module: 'profile', summary, data: savedRow };
}

export function validateWeightLogArgs(args: Record<string, unknown>, fallbackToday: string) {
  const weightKg = finiteNum(args.weight_kg);
  if (weightKg === null || weightKg < 30 || weightKg > 300) {
    return { ok: false as const, error: 'Weight must be between 30 kg and 300 kg.' };
  }
  const logDate = normalizeValidLogDate(args.log_date, fallbackToday);
  if (!logDate) {
    return { ok: false as const, error: 'Log date must be a valid YYYY-MM-DD date (not in the future).' };
  }
  let bodyFatPct: number | null = null;
  if (args.body_fat_pct !== undefined && args.body_fat_pct !== null && args.body_fat_pct !== '') {
    const bf = finiteNum(args.body_fat_pct);
    if (bf === null || bf < 2 || bf > 70) {
      return { ok: false as const, error: 'Body fat percentage must be between 2% and 70%.' };
    }
    bodyFatPct = Number(bf.toFixed(1));
  }
  const notes = cleanStr(args.notes, 200) || null;
  return {
    ok: true as const,
    weightKg: Number(weightKg.toFixed(2)),
    logDate,
    bodyFatPct,
    notes,
  };
}

async function execCreateWeightLog(ctx: ToolExecutionContext, args: Record<string, unknown>): Promise<ToolResult> {
  const validated = validateWeightLogArgs(args, ctx.todayDate);
  if (!validated.ok) return { ok: false, error: validated.error, code: 'VALIDATION_ERROR' };

  const { data: historyRows, error: histErr } = await ctx.dbClient
    .from('weight_logs')
    .select('log_date, scale_weight_kg')
    .eq('user_id', ctx.userId)
    .order('log_date', { ascending: true })
    .limit(60);

  if (histErr) return { ok: false, error: histErr.message, code: 'DB_READ_FAILED' };

  const mergedMap = new Map<string, number>();
  for (const r of historyRows || []) {
    if (r?.log_date && Number(r?.scale_weight_kg) > 0) {
      mergedMap.set(String(r.log_date), Number(r.scale_weight_kg));
    }
  }
  const isUpdateExistingDate = mergedMap.has(validated.logDate);
  mergedMap.set(validated.logDate, validated.weightKg);

  const sortedDates = Array.from(mergedMap.keys()).sort();
  const k = 2 / (5 + 1);
  let ema = mergedMap.get(sortedDates[0]) || validated.weightKg;
  for (const d of sortedDates) {
    const w = mergedMap.get(d)!;
    ema = w * k + ema * (1 - k);
  }
  const emaRounded = Number(ema.toFixed(2));

  const rowPayload: Record<string, unknown> = {
    user_id: ctx.userId,
    log_date: validated.logDate,
    scale_weight_kg: validated.weightKg,
    ema_weight_kg: emaRounded,
    ...(validated.bodyFatPct !== null ? { body_fat_pct: validated.bodyFatPct } : {}),
    ...(validated.notes ? { notes: validated.notes } : {}),
  };

  const { data: savedLog, error: upsertErr } = await ctx.dbClient
    .from('weight_logs')
    .upsert(rowPayload, { onConflict: 'user_id,log_date' })
    .select('id, log_date, scale_weight_kg, ema_weight_kg, body_fat_pct')
    .maybeSingle();

  if (upsertErr) return { ok: false, error: upsertErr.message, code: 'DB_WRITE_FAILED' };

  // Keep profiles.current_weight_kg synced if this log is the latest or today
  const latestDate = sortedDates[sortedDates.length - 1];
  if (validated.logDate >= latestDate) {
    await ctx.dbClient
      .from('profiles')
      .upsert(
        {
          id: ctx.userId,
          current_weight_kg: validated.weightKg,
          updated_at: new Date().toISOString(),
        },
        { onConflict: 'id' }
      );
    ctx.mutatedModules.add('profile');
  }

  const operation = isUpdateExistingDate ? 'update' : 'create';
  const summary = `${isUpdateExistingDate ? 'Updated' : 'Saved'} ${validated.weightKg} kg weight entry for ${validated.logDate}`;
  recordAction(ctx, {
    tool: 'create_weight_log',
    operation,
    module: 'weight',
    summary,
    ok: true,
  });

  return { ok: true, operation, module: 'weight', summary, data: savedLog };
}

async function execUpdateWorkoutSchedule(ctx: ToolExecutionContext, args: Record<string, unknown>): Promise<ToolResult> {
  const action = cleanStr(args.action, 40);
  if (!['set_rest_day', 'set_active_day', 'add_exercise', 'remove_exercise', 'replace_exercise', 'rename_day', 'mark_completed'].includes(action)) {
    return { ok: false, error: 'Unsupported workout schedule action.', code: 'VALIDATION_ERROR' };
  }

  if (action === 'mark_completed') {
    const dateKey = normalizeValidLogDate(args.date, ctx.todayDate);
    if (!dateKey) return { ok: false, error: 'Invalid workout completion date.', code: 'VALIDATION_ERROR' };

    const dayName = normalizeWeekday(args.day, ctx.todayWeekday) || ctx.todayWeekday;
    const compRes = await readUserPref(ctx.dbClient, ctx.userId, WORKOUT_COMPLETIONS_PREF_KEY);
    if (!compRes.ok) return { ok: false, error: compRes.error, code: 'DB_READ_FAILED' };

    const existingList = Array.isArray(compRes.value) ? (compRes.value as Array<Record<string, unknown>>) : [];
    const entry = {
      date: dateKey,
      day: dayName,
      splitName: cleanStr(args.split_name, 80) || `${dayName} Session`,
      completedAt: new Date().toISOString(),
      ...(cleanStr(args.notes, 160) ? { notes: cleanStr(args.notes, 160) } : {}),
    };
    const filtered = existingList.filter((item) => item?.date !== dateKey);
    const updatedList = [entry, ...filtered].slice(0, 60);

    const writeRes = await writeUserPref(ctx.dbClient, ctx.userId, WORKOUT_COMPLETIONS_PREF_KEY, updatedList);
    if (!writeRes.ok) return { ok: false, error: writeRes.error, code: 'DB_WRITE_FAILED' };

    const summary = `Marked ${dayName} (${dateKey}) workout completed`;
    recordAction(ctx, {
      tool: 'update_workout_schedule',
      operation: 'create',
      module: 'workout',
      summary,
      ok: true,
    });
    return { ok: true, operation: 'create', module: 'workout', summary, data: entry };
  }

  const targetDay = normalizeWeekday(args.day, ctx.todayWeekday);
  if (!targetDay) return { ok: false, error: 'Specify a valid weekday (Monday through Sunday).', code: 'VALIDATION_ERROR' };

  const prefRes = await readUserPref(ctx.dbClient, ctx.userId, 'custom_workout_routine');
  if (!prefRes.ok) return { ok: false, error: prefRes.error, code: 'DB_READ_FAILED' };

  const baseSchedule =
    Array.isArray(prefRes.value) && prefRes.value.length === 7
      ? JSON.parse(JSON.stringify(prefRes.value))
      : JSON.parse(JSON.stringify(DEFAULT_CUSTOM_WORKOUT_FALLBACK));

  const dayIdx = baseSchedule.findIndex((d: Record<string, unknown>) => String(d?.day || '').toLowerCase() === targetDay.toLowerCase());
  if (dayIdx < 0) return { ok: false, error: `Could not locate ${targetDay} in schedule.`, code: 'NOT_FOUND' };

  const dayEntry = baseSchedule[dayIdx] as Record<string, unknown>;
  let summary = '';

  if (action === 'set_rest_day') {
    dayEntry.isRest = true;
    dayEntry.tabLabel = cleanStr(args.split_name, 48) || 'Recovery Day';
    dayEntry.focus = cleanStr(args.focus, 100) || 'Active Recovery & Mobility';
    summary = `Set ${targetDay} as Rest / Recovery Day`;
  } else if (action === 'set_active_day') {
    dayEntry.isRest = false;
    if (args.split_name) dayEntry.tabLabel = cleanStr(args.split_name, 48);
    if (args.focus) dayEntry.focus = cleanStr(args.focus, 100);
    summary = `Set ${targetDay} as active training (${dayEntry.tabLabel || 'Training'})`;
  } else if (action === 'rename_day') {
    if (args.split_name) dayEntry.tabLabel = cleanStr(args.split_name, 48);
    if (args.focus) dayEntry.focus = cleanStr(args.focus, 100);
    if (!args.split_name && !args.focus) {
      return { ok: false, error: 'Provide split_name or focus to rename a workout day.', code: 'VALIDATION_ERROR' };
    }
    summary = `Updated ${targetDay} split to ${dayEntry.tabLabel || dayEntry.focus}`;
  } else if (action === 'add_exercise') {
    const exName = cleanStr(args.exercise_name, 100);
    if (!exName) return { ok: false, error: 'Provide exercise_name to add.', code: 'VALIDATION_ERROR' };
    const exercises = Array.isArray(dayEntry.exercises) ? [...dayEntry.exercises] : [];
    const duplicate = exercises.some((e: Record<string, unknown>) => String(e?.name || '').trim().toLowerCase() === exName.toLowerCase());
    if (duplicate) {
      return { ok: false, error: `${exName} is already in your ${targetDay} workout.`, code: 'DUPLICATE_ITEM' };
    }
    const newEx = {
      id: `ai_ex_${Date.now()}`,
      name: exName,
      muscle: cleanStr(args.muscle, 48) || 'Custom',
      sets: cleanStr(args.sets, 12) || '3',
      reps: cleanStr(args.reps, 16) || '8-12',
      tip: cleanStr(args.notes, 180) || 'Controlled tempo with full range of motion.',
    };
    exercises.push(newEx);
    dayEntry.exercises = exercises;
    dayEntry.isRest = false;
    summary = `Added ${exName} (${newEx.sets}x${newEx.reps}) to ${targetDay}`;
  } else if (action === 'replace_exercise') {
    const oldName = cleanStr(args.old_exercise_name, 100);
    const newName = cleanStr(args.exercise_name, 100);
    if (!oldName || !newName) {
      return { ok: false, error: 'Provide both old_exercise_name and exercise_name to replace an exercise.', code: 'VALIDATION_ERROR' };
    }
    const exercises = Array.isArray(dayEntry.exercises) ? [...dayEntry.exercises] : [];
    const matchIdx = exercises.findIndex((e: Record<string, unknown>) => String(e?.name || '').toLowerCase().includes(oldName.toLowerCase()));
    if (matchIdx < 0) {
      return { ok: false, error: `${oldName} was not found in ${targetDay}.`, code: 'NOT_FOUND' };
    }
    const duplicate = exercises.some(
      (e: Record<string, unknown>, idx: number) => idx !== matchIdx && String(e?.name || '').trim().toLowerCase() === newName.toLowerCase()
    );
    if (duplicate) {
      return { ok: false, error: `${newName} is already in your ${targetDay} workout.`, code: 'DUPLICATE_ITEM' };
    }
    const existing = exercises[matchIdx] as Record<string, unknown>;
    exercises[matchIdx] = {
      ...existing,
      id: `ai_ex_${Date.now()}`,
      name: newName,
      muscle: cleanStr(args.muscle, 48) || existing.muscle || 'Custom',
      sets: cleanStr(args.sets, 12) || existing.sets || '3',
      reps: cleanStr(args.reps, 16) || existing.reps || '8-12',
      tip: cleanStr(args.notes, 180) || existing.tip || 'Controlled tempo with full range of motion.',
    };
    dayEntry.exercises = exercises;
    dayEntry.isRest = false;
    summary = `Replaced ${existing.name} with ${newName} on ${targetDay}`;
  } else if (action === 'remove_exercise') {
    const exName = cleanStr(args.exercise_name, 100);
    if (!exName) return { ok: false, error: 'Provide exercise_name to remove.', code: 'VALIDATION_ERROR' };
    const exercises = Array.isArray(dayEntry.exercises) ? [...dayEntry.exercises] : [];
    const matchIdx = exercises.findIndex((e: Record<string, unknown>) => String(e?.name || '').toLowerCase().includes(exName.toLowerCase()));
    if (matchIdx < 0) {
      return { ok: false, error: `${exName} was not found in ${targetDay}.`, code: 'NOT_FOUND' };
    }
    const removed = exercises.splice(matchIdx, 1)[0] as Record<string, unknown>;
    dayEntry.exercises = exercises;
    summary = `Removed ${removed.name} from ${targetDay}`;
  }

  baseSchedule[dayIdx] = dayEntry;

  const [writeSchedule, writePrefs] = await Promise.all([
    writeUserPref(ctx.dbClient, ctx.userId, 'custom_workout_routine', baseSchedule),
    writeUserPref(ctx.dbClient, ctx.userId, 'workout_preferences', { activeTemplateKey: 'custom' }),
  ]);

  if (!writeSchedule.ok || !writePrefs.ok) {
    return { ok: false, error: writeSchedule.ok ? writePrefs.error : writeSchedule.error, code: 'DB_WRITE_FAILED' };
  }

  recordAction(ctx, {
    tool: 'update_workout_schedule',
    operation: action === 'remove_exercise' ? 'delete' : 'update',
    module: 'workout',
    summary,
    ok: true,
  });

  return { ok: true, operation: 'update', module: 'workout', summary, data: dayEntry };
}

export function resolveFoodItemPayload(args: Record<string, unknown>) {
  const rawName = cleanStr(args.food_name, 80);
  if (!rawName) return { ok: false as const, error: 'Food name is required.' };

  const qtyRaw = finiteNum(args.quantity);
  const quantity = qtyRaw !== null ? Math.min(20, Math.max(0.25, qtyRaw)) : 1;

  const matched = COMMON_FOOD_MACROS.find((item) => item.pattern.test(rawName));

  const pArg = finiteNum(args.protein_g);
  const cArg = finiteNum(args.carbs_g);
  const fArg = finiteNum(args.fats_g);
  const fibArg = finiteNum(args.fiber_g);
  const calArg = finiteNum(args.calories);

  const protein = pArg !== null && pArg >= 0 && pArg <= 300
    ? Number(pArg.toFixed(1))
    : matched
      ? Number((matched.protein * quantity).toFixed(1))
      : 0;
  const carbs = cArg !== null && cArg >= 0 && cArg <= 500
    ? Number(cArg.toFixed(1))
    : matched
      ? Number((matched.carbs * quantity).toFixed(1))
      : 0;
  const fats = fArg !== null && fArg >= 0 && fArg <= 200
    ? Number(fArg.toFixed(1))
    : matched
      ? Number((matched.fats * quantity).toFixed(1))
      : 0;
  const fiber = fibArg !== null && fibArg >= 0 && fibArg <= 100
    ? Number(fibArg.toFixed(1))
    : matched
      ? Number((matched.fiber * quantity).toFixed(1))
      : 0;
  const computedKcal = Math.round(protein * 4 + carbs * 4 + fats * 9);
  const calories = calArg !== null && calArg >= 0 && calArg <= 4000
    ? Math.round(calArg)
    : matched && pArg === null && cArg === null && fArg === null
      ? Math.round(matched.calories * quantity)
      : computedKcal;

  const displayName =
    quantity !== 1 && !/^\d/.test(rawName)
      ? `${quantity}x ${rawName}`
      : rawName;

  return {
    ok: true as const,
    item: {
      id: `ai_food_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      name: displayName.slice(0, 80),
      protein,
      carbs,
      fats,
      fiber,
      calories,
      isVeg: typeof args.is_veg === 'boolean' ? args.is_veg : (matched ? matched.isVeg : true),
      ...(matched?.isEgg ? { isEgg: true } : {}),
      isCustom: true,
    },
  };
}

async function execLogFoodItem(ctx: ToolExecutionContext, args: Record<string, unknown>): Promise<ToolResult> {
  const day = normalizeWeekday(args.day, ctx.todayWeekday);
  const mealSlot = normalizeMealSlot(args.meal_slot, 'Snacks');
  if (!day || !mealSlot) {
    return { ok: false, error: 'Specify a valid day and meal slot (Breakfast, Lunch, Snacks, Dinner).', code: 'VALIDATION_ERROR' };
  }

  const built = resolveFoodItemPayload(args);
  if (!built.ok) return { ok: false, error: built.error, code: 'VALIDATION_ERROR' };

  const { data: existingRow, error: readErr } = await ctx.dbClient
    .from('user_mess_menus')
    .select('food_items')
    .eq('user_id', ctx.userId)
    .eq('day_of_week', day)
    .eq('meal_slot', mealSlot)
    .maybeSingle();

  if (readErr) return { ok: false, error: readErr.message, code: 'DB_READ_FAILED' };

  const currentItems = Array.isArray(existingRow?.food_items) ? [...existingRow.food_items] : [];
  // Prevent accidental double-submission of identical custom food in the same slot
  const dup = currentItems.some(
    (d: Record<string, unknown>) =>
      String(d?.name || '').trim().toLowerCase() === built.item.name.toLowerCase() &&
      Number(d?.calories || 0) === built.item.calories &&
      Boolean(d?.isCustom)
  );
  if (dup) {
    return {
      ok: false,
      error: `${built.item.name} is already logged under ${day} ${mealSlot}.`,
      code: 'DUPLICATE_ITEM',
    };
  }

  const nextItems = [...currentItems, built.item];
  const { error: upsertErr } = await ctx.dbClient.from('user_mess_menus').upsert(
    {
      user_id: ctx.userId,
      day_of_week: day,
      meal_slot: mealSlot,
      food_items: nextItems,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,day_of_week,meal_slot' }
  );

  if (upsertErr) return { ok: false, error: upsertErr.message, code: 'DB_WRITE_FAILED' };

  const summary = `Logged ${built.item.name} (${built.item.protein}g P, ${built.item.calories} kcal) in ${day} ${mealSlot}`;
  recordAction(ctx, {
    tool: 'log_food_item',
    operation: 'create',
    module: 'nutrition',
    summary,
    ok: true,
  });

  return { ok: true, operation: 'create', module: 'nutrition', summary, data: { day, mealSlot, item: built.item } };
}

async function execSetNutritionPreferences(ctx: ToolExecutionContext, args: Record<string, unknown>): Promise<ToolResult> {
  const changes: string[] = [];

  if (args.calorie_target !== undefined && args.calorie_target !== null) {
    const cal = finiteNum(args.calorie_target);
    if (cal === null || (cal !== 0 && (cal < 1000 || cal > 7000))) {
      return { ok: false, error: 'Calorie target must be between 1000 and 7000 kcal (or 0 to reset).', code: 'VALIDATION_ERROR' };
    }
    const proteinTarget = finiteNum(args.protein_target);
    const val = cal === 0
      ? null
      : {
          calories: Math.round(cal),
          ...(proteinTarget && proteinTarget >= 30 && proteinTarget <= 400 ? { protein: Math.round(proteinTarget) } : {}),
          updatedAt: new Date().toISOString(),
        };
    const res = await writeUserPref(ctx.dbClient, ctx.userId, CALORIE_OVERRIDE_PREF_KEY, val);
    if (!res.ok) return { ok: false, error: res.error, code: 'DB_WRITE_FAILED' };
    changes.push(cal === 0 ? 'reset calorie target to automatic' : `calorie target ${Math.round(cal)} kcal`);
    ctx.mutatedModules.add('nutrition');
  }

  if (args.dietary_filter !== undefined && args.dietary_filter !== null) {
    const raw = String(args.dietary_filter).trim().toLowerCase();
    const mapped = raw === 'pure_veg' || raw === 'veg' || raw === 'vegetarian' ? 'pure_veg' : raw === 'all' || raw === 'non_veg' ? 'all' : null;
    if (!mapped) return { ok: false, error: 'Dietary filter must be pure_veg or all.', code: 'VALIDATION_ERROR' };
    const [prefRes, profRes] = await Promise.all([
      writeUserPref(ctx.dbClient, ctx.userId, 'dietary_filter', mapped),
      ctx.dbClient.from('profiles').upsert({ id: ctx.userId, dietary_preference: mapped, updated_at: new Date().toISOString() }, { onConflict: 'id' }),
    ]);
    if (!prefRes.ok || profRes.error) {
      return { ok: false, error: prefRes.ok ? profRes.error?.message : prefRes.error, code: 'DB_WRITE_FAILED' };
    }
    changes.push(`dietary filter ${mapped}`);
    ctx.mutatedModules.add('profile');
    ctx.mutatedModules.add('nutrition');
  }

  if (args.dislike_food || args.remove_dislike || args.like_food) {
    const prefRes = await readUserPref(ctx.dbClient, ctx.userId, FOOD_PREFERENCES_PREF_KEY);
    if (!prefRes.ok) return { ok: false, error: prefRes.error, code: 'DB_READ_FAILED' };
    const current =
      prefRes.value && typeof prefRes.value === 'object'
        ? (prefRes.value as { dislikedFoods?: string[]; likedFoods?: string[] })
        : {};
    let disliked = Array.isArray(current.dislikedFoods) ? [...current.dislikedFoods] : [];
    let liked = Array.isArray(current.likedFoods) ? [...current.likedFoods] : [];

    if (args.dislike_food) {
      const item = cleanStr(args.dislike_food, 80);
      if (item && !disliked.some((x) => x.toLowerCase() === item.toLowerCase())) {
        disliked.push(item);
      }
      liked = liked.filter((x) => x.toLowerCase() !== item.toLowerCase());
      changes.push(`disliked food: ${item}`);
    }
    if (args.remove_dislike) {
      const item = cleanStr(args.remove_dislike, 80);
      disliked = disliked.filter((x) => x.toLowerCase() !== item.toLowerCase());
      changes.push(`removed dislike: ${item}`);
    }
    if (args.like_food) {
      const item = cleanStr(args.like_food, 80);
      if (item && !liked.some((x) => x.toLowerCase() === item.toLowerCase())) {
        liked.push(item);
      }
      disliked = disliked.filter((x) => x.toLowerCase() !== item.toLowerCase());
      changes.push(`liked food: ${item}`);
    }

    const writeRes = await writeUserPref(ctx.dbClient, ctx.userId, FOOD_PREFERENCES_PREF_KEY, {
      dislikedFoods: disliked.slice(-40),
      likedFoods: liked.slice(-40),
    });
    if (!writeRes.ok) return { ok: false, error: writeRes.error, code: 'DB_WRITE_FAILED' };
    ctx.mutatedModules.add('preferences');
  }

  if (changes.length === 0) {
    return { ok: false, error: 'Specify at least one nutrition or food preference to update.', code: 'VALIDATION_ERROR' };
  }

  const summary = `Updated nutrition preferences: ${changes.join(', ')}`;
  recordAction(ctx, {
    tool: 'set_nutrition_preferences',
    operation: 'update',
    module: 'nutrition',
    summary,
    ok: true,
  });

  return { ok: true, operation: 'update', module: 'nutrition', summary };
}

async function execUpsertInventoryItem(ctx: ToolExecutionContext, args: Record<string, unknown>): Promise<ToolResult> {
  const itemName = cleanStr(args.item_name, 80);
  if (!itemName) return { ok: false, error: 'Inventory item_name is required.', code: 'VALIDATION_ERROR' };

  let quantity: number | null = null;
  if (args.quantity !== undefined && args.quantity !== null && args.quantity !== '') {
    const q = finiteNum(args.quantity);
    if (q === null || q < 0 || q > 500) {
      return { ok: false, error: 'Inventory quantity must be between 0 and 500.', code: 'VALIDATION_ERROR' };
    }
    quantity = Math.round(q);
  }

  const { data: existingRows, error: readErr } = await ctx.dbClient
    .from('user_inventory')
    .select('item_id, item_name, category, is_in_stock, quantity')
    .eq('user_id', ctx.userId);

  if (readErr) return { ok: false, error: readErr.message, code: 'DB_READ_FAILED' };

  const lower = itemName.toLowerCase();
  const slug = lower.replace(/[^a-z0-9]+/g, '_').replace(/^_+|_+$/g, '') || `item_${Date.now()}`;
  const matched = (existingRows || []).find(
    (r: Record<string, unknown>) =>
      String(r.item_id || '').toLowerCase() === slug ||
      String(r.item_name || '').trim().toLowerCase() === lower ||
      String(r.item_name || '').trim().toLowerCase().includes(lower)
  );

  const isInStock =
    typeof args.is_in_stock === 'boolean'
      ? args.is_in_stock
      : quantity !== null
        ? quantity > 0
        : true;

  const payload = {
    user_id: ctx.userId,
    item_id: matched ? matched.item_id : slug,
    item_name: matched ? matched.item_name : itemName,
    category: cleanStr(args.category, 40) || matched?.category || 'Dorm Stash',
    is_in_stock: isInStock,
    quantity: quantity !== null ? quantity : (matched?.quantity ?? null),
    updated_at: new Date().toISOString(),
  };

  const { data: savedRow, error: writeErr } = await ctx.dbClient
    .from('user_inventory')
    .upsert(payload, { onConflict: 'user_id,item_id' })
    .select('item_id, item_name, is_in_stock, quantity, category')
    .maybeSingle();

  if (writeErr) return { ok: false, error: writeErr.message, code: 'DB_WRITE_FAILED' };

  const op = matched ? 'update' : 'create';
  const qtyText = savedRow?.quantity !== null && savedRow?.quantity !== undefined ? ` (qty: ${savedRow.quantity})` : '';
  const summary = `${matched ? 'Updated' : 'Added'} ${payload.item_name}${qtyText} — ${isInStock ? 'In Stock' : 'Out of Stock'}`;
  recordAction(ctx, {
    tool: 'upsert_inventory_item',
    operation: op,
    module: 'inventory',
    summary,
    ok: true,
  });

  return { ok: true, operation: op, module: 'inventory', summary, data: savedRow };
}

async function execUpdateNotificationPrefs(ctx: ToolExecutionContext, args: Record<string, unknown>): Promise<ToolResult> {
  const prefRes = await readUserPref(ctx.dbClient, ctx.userId, NOTIFICATION_PREFERENCES_PREF_KEY);
  if (!prefRes.ok) return { ok: false, error: prefRes.error, code: 'DB_READ_FAILED' };

  const current =
    prefRes.value && typeof prefRes.value === 'object'
      ? { ...DEFAULT_NOTIFICATION_PREFS, ...(prefRes.value as Record<string, unknown>) }
      : { ...DEFAULT_NOTIFICATION_PREFS };

  const changes: string[] = [];
  if (typeof args.workout_reminder_enabled === 'boolean') {
    current.workoutReminderEnabled = args.workout_reminder_enabled;
    changes.push(`workout reminder ${args.workout_reminder_enabled ? 'enabled' : 'disabled'}`);
  }
  if (args.reminder_time !== undefined && args.reminder_time !== null && args.reminder_time !== '') {
    const normalizedTime = normalizeReminderTime(args.reminder_time);
    if (!normalizedTime) {
      return { ok: false, error: 'Reminder time must be a valid time like 18:00 or 6:30 PM.', code: 'VALIDATION_ERROR' };
    }
    current.reminderTime = normalizedTime;
    changes.push(`reminder time ${normalizedTime}`);
  }
  if (typeof args.nutrition_reminder_enabled === 'boolean') {
    current.nutritionReminderEnabled = args.nutrition_reminder_enabled;
    changes.push(`nutrition reminder ${args.nutrition_reminder_enabled ? 'enabled' : 'disabled'}`);
  }
  if (typeof args.hydration_reminder_enabled === 'boolean') {
    current.hydrationReminderEnabled = args.hydration_reminder_enabled;
    changes.push(`hydration reminder ${args.hydration_reminder_enabled ? 'enabled' : 'disabled'}`);
  }

  if (changes.length === 0) {
    return { ok: false, error: 'Specify at least one notification preference to change.', code: 'VALIDATION_ERROR' };
  }

  const writeRes = await writeUserPref(ctx.dbClient, ctx.userId, NOTIFICATION_PREFERENCES_PREF_KEY, current);
  if (!writeRes.ok) return { ok: false, error: writeRes.error, code: 'DB_WRITE_FAILED' };

  const summary = `Updated notification settings: ${changes.join(', ')}`;
  recordAction(ctx, {
    tool: 'update_notification_preferences',
    operation: 'update',
    module: 'preferences',
    summary,
    ok: true,
  });

  return { ok: true, operation: 'update', module: 'preferences', summary, data: current };
}

// ============================================================================
// TWO-STEP DELETE ENGINE (NEVER DELETES WITHOUT EXPLICIT CONFIRMATION)
// ============================================================================

async function execRequestDeleteRecord(ctx: ToolExecutionContext, args: Record<string, unknown>): Promise<ToolResult> {
  const targetType = cleanStr(args.target_type, 40);
  const identifier = cleanStr(args.identifier, 120);

  if (targetType === 'weight_log') {
    const targetDate = normalizeValidLogDate(identifier, ctx.todayDate);
    if (!targetDate) return { ok: false, error: 'Specify the exact weigh-in date (YYYY-MM-DD, today, or yesterday) to delete.', code: 'VALIDATION_ERROR' };
    const { data: row, error } = await ctx.dbClient
      .from('weight_logs')
      .select('id, log_date, scale_weight_kg')
      .eq('user_id', ctx.userId)
      .eq('log_date', targetDate)
      .maybeSingle();
    if (error) return { ok: false, error: error.message, code: 'DB_READ_FAILED' };
    if (!row) return { ok: false, error: `No weight log found for ${targetDate}.`, code: 'NOT_FOUND' };

    return await stagePendingActionInDb(
      ctx,
      'execute_delete_record',
      { target_type: 'weight_log', record_id: row.id, log_date: row.log_date, weight_kg: row.scale_weight_kg },
      `Delete weight log for ${row.log_date} (${row.scale_weight_kg} kg)`,
      'delete',
      'weight'
    );
  }

  if (targetType === 'inventory_item') {
    if (!identifier) return { ok: false, error: 'Specify the inventory item name to delete.', code: 'VALIDATION_ERROR' };
    const { data: rows, error } = await ctx.dbClient
      .from('user_inventory')
      .select('id, item_id, item_name')
      .eq('user_id', ctx.userId);
    if (error) return { ok: false, error: error.message, code: 'DB_READ_FAILED' };

    const matches = (rows || []).filter(
      (r: Record<string, unknown>) =>
        String(r.item_name || '').toLowerCase().includes(identifier.toLowerCase()) ||
        String(r.item_id || '').toLowerCase() === identifier.toLowerCase()
    );
    if (matches.length === 0) return { ok: false, error: `No inventory item matching "${identifier}" found.`, code: 'NOT_FOUND' };
    if (matches.length > 1) {
      return {
        ok: false,
        error: `Multiple inventory items match "${identifier}": ${matches.map((m: Record<string, unknown>) => m.item_name).join(', ')}. Please specify the exact item.`,
        code: 'AMBIGUOUS_TARGET',
      };
    }
    const target = matches[0];
    return await stagePendingActionInDb(
      ctx,
      'execute_delete_record',
      { target_type: 'inventory_item', record_id: target.id, item_id: target.item_id, item_name: target.item_name },
      `Delete "${target.item_name}" from Hostel Inventory`,
      'delete',
      'inventory'
    );
  }

  if (targetType === 'food_item') {
    const day = normalizeWeekday(args.day, ctx.todayWeekday);
    const mealSlot = args.meal_slot ? normalizeMealSlot(args.meal_slot, 'Snacks') : null;
    if (!day || !identifier) {
      return { ok: false, error: 'Specify the food item name and day to delete.', code: 'VALIDATION_ERROR' };
    }
    let query = ctx.dbClient
      .from('user_mess_menus')
      .select('day_of_week, meal_slot, food_items')
      .eq('user_id', ctx.userId)
      .eq('day_of_week', day);
    if (mealSlot) query = query.eq('meal_slot', mealSlot);
    const { data: rows, error } = await query;
    if (error) return { ok: false, error: error.message, code: 'DB_READ_FAILED' };

    const candidates: Array<{ slot: string; name: string }> = [];
    for (const row of rows || []) {
      for (const d of Array.isArray(row.food_items) ? row.food_items : []) {
        if (d?.name && String(d.name).toLowerCase().includes(identifier.toLowerCase())) {
          candidates.push({ slot: row.meal_slot, name: String(d.name) });
        }
      }
    }
    if (candidates.length === 0) {
      return { ok: false, error: `No logged dish matching "${identifier}" found on ${day}.`, code: 'NOT_FOUND' };
    }
    if (candidates.length > 1 && new Set(candidates.map((c) => `${c.slot}:${c.name}`)).size > 1) {
      return {
        ok: false,
        error: `Multiple logged dishes match "${identifier}" on ${day}: ${candidates.map((c) => `${c.name} (${c.slot})`).join(', ')}. Please specify which meal slot or exact name.`,
        code: 'AMBIGUOUS_TARGET',
      };
    }
    const target = candidates[0];
    return await stagePendingActionInDb(
      ctx,
      'execute_delete_record',
      { target_type: 'food_item', day, meal_slot: target.slot, food_name: target.name },
      `Remove "${target.name}" from ${day} ${target.slot}`,
      'delete',
      'nutrition'
    );
  }

  if (targetType === 'custom_exercise') {
    if (!identifier) return { ok: false, error: 'Specify the custom exercise name to delete.', code: 'VALIDATION_ERROR' };
    const { data: rows, error } = await ctx.dbClient
      .from('user_custom_exercises')
      .select('id, name, muscle_group')
      .eq('user_id', ctx.userId);
    if (error) return { ok: false, error: error.message, code: 'DB_READ_FAILED' };

    const matches = (rows || []).filter((r: Record<string, unknown>) =>
      String(r.name || '').toLowerCase().includes(identifier.toLowerCase())
    );
    if (matches.length === 0) return { ok: false, error: `No custom exercise matching "${identifier}" found.`, code: 'NOT_FOUND' };
    if (matches.length > 1) {
      return {
        ok: false,
        error: `Multiple custom exercises match "${identifier}": ${matches.map((m: Record<string, unknown>) => m.name).join(', ')}. Please specify the exact name.`,
        code: 'AMBIGUOUS_TARGET',
      };
    }
    const target = matches[0];
    return await stagePendingActionInDb(
      ctx,
      'execute_delete_record',
      { target_type: 'custom_exercise', record_id: target.id, name: target.name, muscle_group: target.muscle_group },
      `Delete custom exercise "${target.name}" (${target.muscle_group})`,
      'delete',
      'workout'
    );
  }

  if (targetType === 'workout_exercise') {
    const day = normalizeWeekday(args.day, ctx.todayWeekday);
    if (!day || !identifier) {
      return { ok: false, error: 'Specify the weekday and exercise name to remove.', code: 'VALIDATION_ERROR' };
    }
    const prefRes = await readUserPref(ctx.dbClient, ctx.userId, 'custom_workout_routine');
    const schedule = Array.isArray(prefRes.ok ? prefRes.value : null) ? prefRes.value : [];
    const dayEntry = schedule.find((d: Record<string, unknown>) => String(d?.day || '').toLowerCase() === day.toLowerCase()) as Record<string, unknown> | undefined;
    const exercises = Array.isArray(dayEntry?.exercises) ? dayEntry!.exercises : [];
    const match = exercises.find((e: Record<string, unknown>) => String(e?.name || '').toLowerCase().includes(identifier.toLowerCase())) as Record<string, unknown> | undefined;
    if (!match) {
      return { ok: false, error: `No exercise matching "${identifier}" found in ${day} schedule.`, code: 'NOT_FOUND' };
    }
    return await stagePendingActionInDb(
      ctx,
      'execute_delete_record',
      { target_type: 'workout_exercise', day, exercise_name: String(match.name) },
      `Remove "${match.name}" from ${day} workout`,
      'delete',
      'workout'
    );
  }

  return { ok: false, error: 'Unsupported delete target type.', code: 'VALIDATION_ERROR' };
}

async function execConfirmedDelete(ctx: ToolExecutionContext, args: Record<string, unknown>): Promise<ToolResult> {
  const targetType = cleanStr(args.target_type, 40);

  if (targetType === 'weight_log') {
    const recordId = cleanStr(args.record_id, 64);
    const { data: deleted, error } = await ctx.dbClient
      .from('weight_logs')
      .delete()
      .eq('user_id', ctx.userId)
      .eq('id', recordId)
      .select('id, log_date, scale_weight_kg')
      .maybeSingle();
    if (error) return { ok: false, error: error.message, code: 'DB_DELETE_FAILED' };
    if (!deleted) return { ok: false, error: 'Weight log no longer exists or access denied.', code: 'NOT_FOUND' };

    const summary = `Deleted weight log for ${deleted.log_date} (${deleted.scale_weight_kg} kg)`;
    recordAction(ctx, { tool: 'execute_delete_record', operation: 'delete', module: 'weight', summary, ok: true });
    return { ok: true, operation: 'delete', module: 'weight', summary, data: deleted };
  }

  if (targetType === 'inventory_item') {
    const recordId = cleanStr(args.record_id, 64);
    const { data: deleted, error } = await ctx.dbClient
      .from('user_inventory')
      .delete()
      .eq('user_id', ctx.userId)
      .eq('id', recordId)
      .select('id, item_name')
      .maybeSingle();
    if (error) return { ok: false, error: error.message, code: 'DB_DELETE_FAILED' };
    if (!deleted) return { ok: false, error: 'Inventory item no longer exists or access denied.', code: 'NOT_FOUND' };

    const summary = `Deleted "${deleted.item_name}" from Hostel Inventory`;
    recordAction(ctx, { tool: 'execute_delete_record', operation: 'delete', module: 'inventory', summary, ok: true });
    return { ok: true, operation: 'delete', module: 'inventory', summary, data: deleted };
  }

  if (targetType === 'custom_exercise') {
    const recordId = cleanStr(args.record_id, 64);
    const { data: deleted, error } = await ctx.dbClient
      .from('user_custom_exercises')
      .delete()
      .eq('user_id', ctx.userId)
      .eq('id', recordId)
      .select('id, name')
      .maybeSingle();
    if (error) return { ok: false, error: error.message, code: 'DB_DELETE_FAILED' };
    if (!deleted) return { ok: false, error: 'Custom exercise no longer exists or access denied.', code: 'NOT_FOUND' };

    const summary = `Deleted custom exercise "${deleted.name}"`;
    recordAction(ctx, { tool: 'execute_delete_record', operation: 'delete', module: 'workout', summary, ok: true });
    return { ok: true, operation: 'delete', module: 'workout', summary, data: deleted };
  }

  if (targetType === 'food_item') {
    const day = cleanStr(args.day, 20);
    const mealSlot = cleanStr(args.meal_slot, 20);
    const foodName = cleanStr(args.food_name, 100);
    const { data: row, error: readErr } = await ctx.dbClient
      .from('user_mess_menus')
      .select('food_items')
      .eq('user_id', ctx.userId)
      .eq('day_of_week', day)
      .eq('meal_slot', mealSlot)
      .maybeSingle();
    if (readErr) return { ok: false, error: readErr.message, code: 'DB_READ_FAILED' };
    const items = Array.isArray(row?.food_items) ? [...row.food_items] : [];
    const idx = items.findIndex((d: Record<string, unknown>) => String(d?.name || '') === foodName);
    if (idx < 0) return { ok: false, error: `"${foodName}" was not found in ${day} ${mealSlot}.`, code: 'NOT_FOUND' };
    items.splice(idx, 1);
    const { error: writeErr } = await ctx.dbClient
      .from('user_mess_menus')
      .upsert(
        { user_id: ctx.userId, day_of_week: day, meal_slot: mealSlot, food_items: items, updated_at: new Date().toISOString() },
        { onConflict: 'user_id,day_of_week,meal_slot' }
      );
    if (writeErr) return { ok: false, error: writeErr.message, code: 'DB_DELETE_FAILED' };

    const summary = `Removed "${foodName}" from ${day} ${mealSlot}`;
    recordAction(ctx, { tool: 'execute_delete_record', operation: 'delete', module: 'nutrition', summary, ok: true });
    return { ok: true, operation: 'delete', module: 'nutrition', summary };
  }

  if (targetType === 'workout_exercise') {
    return await execUpdateWorkoutSchedule(ctx, {
      action: 'remove_exercise',
      day: args.day,
      exercise_name: args.exercise_name,
    });
  }

  return { ok: false, error: 'Unsupported delete target.', code: 'VALIDATION_ERROR' };
}

// ============================================================================
// PENDING ACTION STAGING & EXECUTION
// ============================================================================

async function execProposePendingAction(ctx: ToolExecutionContext, args: Record<string, unknown>): Promise<ToolResult> {
  const actionName = cleanStr(args.action_name, 60);
  const payload =
    args.payload && typeof args.payload === 'object' && !Array.isArray(args.payload)
      ? (args.payload as Record<string, unknown>)
      : {};
  const summary = cleanStr(args.summary, 220) || cleanStr(args.confirmation_prompt, 220) || 'Confirm pending update';

  if (actionName === 'create_weight_log') {
    const check = validateWeightLogArgs(payload, ctx.todayDate);
    if (!check.ok) return { ok: false, error: check.error, code: 'VALIDATION_ERROR' };
    return await stagePendingActionInDb(ctx, 'create_weight_log', payload, summary, 'mutation', 'weight');
  }
  if (actionName === 'upsert_profile_fields') {
    const check = validateProfileFields(payload);
    if (!check.ok) return { ok: false, error: check.error, code: 'VALIDATION_ERROR' };
    return await stagePendingActionInDb(ctx, 'upsert_profile_fields', payload, summary, 'mutation', 'profile');
  }
  if (actionName === 'update_workout_schedule') {
    return await stagePendingActionInDb(ctx, 'update_workout_schedule', payload, summary, 'mutation', 'workout');
  }
  if (actionName === 'log_food_item') {
    const check = resolveFoodItemPayload(payload);
    if (!check.ok) return { ok: false, error: check.error, code: 'VALIDATION_ERROR' };
    return await stagePendingActionInDb(ctx, 'log_food_item', payload, summary, 'mutation', 'nutrition');
  }
  if (actionName === 'set_nutrition_preferences') {
    return await stagePendingActionInDb(ctx, 'set_nutrition_preferences', payload, summary, 'mutation', 'nutrition');
  }
  if (actionName === 'upsert_inventory_item') {
    if (!cleanStr(payload.item_name, 80)) return { ok: false, error: 'item_name required.', code: 'VALIDATION_ERROR' };
    return await stagePendingActionInDb(ctx, 'upsert_inventory_item', payload, summary, 'mutation', 'inventory');
  }
  if (actionName === 'update_notification_preferences') {
    return await stagePendingActionInDb(ctx, 'update_notification_preferences', payload, summary, 'mutation', 'preferences');
  }

  return { ok: false, error: `Action "${actionName}" cannot be staged.`, code: 'VALIDATION_ERROR' };
}

export async function executePendingAction(ctx: ToolExecutionContext, pending: PendingActionRecord): Promise<ToolResult> {
  if (isPendingActionExpired(pending)) {
    await clearPendingAction(ctx.dbClient, ctx.userId);
    return { ok: false, error: 'That confirmation request expired after 10 minutes. Please repeat what you want to update.', code: 'EXPIRED_PENDING_ACTION' };
  }

  // Consume pending action BEFORE running to guarantee at-most-once execution
  await clearPendingAction(ctx.dbClient, ctx.userId);

  switch (pending.actionName) {
    case 'create_weight_log':
      return await execCreateWeightLog(ctx, pending.args);
    case 'upsert_profile_fields':
      return await execUpsertProfileFields(ctx, pending.args);
    case 'update_workout_schedule':
      return await execUpdateWorkoutSchedule(ctx, pending.args);
    case 'log_food_item':
      return await execLogFoodItem(ctx, pending.args);
    case 'set_nutrition_preferences':
      return await execSetNutritionPreferences(ctx, pending.args);
    case 'upsert_inventory_item':
      return await execUpsertInventoryItem(ctx, pending.args);
    case 'update_notification_preferences':
      return await execUpdateNotificationPrefs(ctx, pending.args);
    case 'execute_delete_record':
      return await execConfirmedDelete(ctx, pending.args);
    default:
      return { ok: false, error: `Unknown pending action: ${pending.actionName}`, code: 'INVALID_PENDING_ACTION' };
  }
}

export async function dispatchRationAITool(
  toolName: string,
  rawArgs: unknown,
  ctx: ToolExecutionContext
): Promise<ToolResult> {
  const args =
    rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs)
      ? (rawArgs as Record<string, unknown>)
      : {};

  switch (toolName) {
    case 'read_profile_and_targets':
      return await execReadProfile(ctx);
    case 'read_weight_history':
      return await execReadWeightHistory(ctx, args);
    case 'read_workout_routine':
      return await execReadWorkoutRoutine(ctx, args);
    case 'read_nutrition_summary':
      return await execReadNutritionSummary(ctx, args);
    case 'read_hostel_inventory':
      return await execReadInventory(ctx);
    case 'read_notifications_and_preferences':
      return await execReadNotificationsAndPrefs(ctx);
    case 'propose_pending_action':
      return await execProposePendingAction(ctx, args);
    case 'upsert_profile_fields':
      return await execUpsertProfileFields(ctx, args);
    case 'create_weight_log':
      return await execCreateWeightLog(ctx, args);
    case 'update_workout_schedule':
      return await execUpdateWorkoutSchedule(ctx, args);
    case 'log_food_item':
      return await execLogFoodItem(ctx, args);
    case 'set_nutrition_preferences':
      return await execSetNutritionPreferences(ctx, args);
    case 'upsert_inventory_item':
      return await execUpsertInventoryItem(ctx, args);
    case 'update_notification_preferences':
      return await execUpdateNotificationPrefs(ctx, args);
    case 'request_delete_record':
      return await execRequestDeleteRecord(ctx, args);
    default:
      return { ok: false, error: `Tool "${toolName}" is not permitted.`, code: 'FORBIDDEN_TOOL' };
  }
}

// ============================================================================
// GEMINI FUNCTION DECLARATIONS (WHITELISTED SAFE TOOLS)
// ============================================================================

export const GEMINI_TOOL_DECLARATIONS = [
  {
    name: 'read_profile_and_targets',
    description: 'Read authenticated user profile (age, height, weight, target weight, fitness goal, activity level, dietary preference) and macro/calorie targets.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'read_weight_history',
    description: 'Read historical weight logs and trend for the user over optional days window.',
    parameters: {
      type: 'OBJECT',
      properties: {
        days: { type: 'INTEGER', description: 'Optional number of past days (e.g. 7, 30).' },
        limit: { type: 'INTEGER', description: 'Max rows to return (1..60).' },
      },
    },
  },
  {
    name: 'read_workout_routine',
    description: 'Read workout routine schedule, completed workout records, and custom exercises.',
    parameters: {
      type: 'OBJECT',
      properties: {
        day: { type: 'STRING', description: 'Optional weekday filter (Monday..Sunday or today).' },
      },
    },
  },
  {
    name: 'read_nutrition_summary',
    description: 'Read logged meals, macro totals, calorie target override, and food preferences for a day.',
    parameters: {
      type: 'OBJECT',
      properties: {
        day: { type: 'STRING', description: 'Weekday name (Monday..Sunday or today).' },
      },
    },
  },
  {
    name: 'read_hostel_inventory',
    description: 'Read user hostel inventory items, quantities, and stock availability.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'read_notifications_and_preferences',
    description: 'Read user notification reminder settings and dietary preferences.',
    parameters: { type: 'OBJECT', properties: {} },
  },
  {
    name: 'propose_pending_action',
    description: 'Stage a pending write action and ask the user for confirmation before committing (use for weight observations like "Mera weight 60 kg hai" or overwriting an existing target weight).',
    parameters: {
      type: 'OBJECT',
      properties: {
        action_name: {
          type: 'STRING',
          description: 'Allowed: create_weight_log, upsert_profile_fields, update_workout_schedule, log_food_item, set_nutrition_preferences, upsert_inventory_item, update_notification_preferences.',
        },
        payload: {
          type: 'OBJECT',
          description: 'Arguments matching the target action tool.',
        },
        summary: { type: 'STRING', description: 'Short human-readable summary shown in confirmation card.' },
      },
      required: ['action_name', 'payload', 'summary'],
    },
  },
  {
    name: 'upsert_profile_fields',
    description: 'Update user profile fields (age, height_cm, current_weight_kg, target_weight_kg, goal_directive [LEAN_CUT|MASS_BULK], activity_level, dietary_preference).',
    parameters: {
      type: 'OBJECT',
      properties: {
        age: { type: 'INTEGER', description: 'Age 13..100.' },
        height_cm: { type: 'NUMBER', description: 'Height in cm (100..250).' },
        current_weight_kg: { type: 'NUMBER', description: 'Current weight in kg (30..300).' },
        target_weight_kg: { type: 'NUMBER', description: 'Target weight in kg (30..300).' },
        goal_directive: { type: 'STRING', description: 'LEAN_CUT or MASS_BULK.' },
        activity_level: { type: 'STRING', description: 'sedentary, light, moderate, active, or athlete.' },
        dietary_preference: { type: 'STRING', description: 'all or pure_veg.' },
        full_name: { type: 'STRING' },
      },
    },
  },
  {
    name: 'create_weight_log',
    description: 'Create or update a dated weight entry (kg) and sync current weight if latest.',
    parameters: {
      type: 'OBJECT',
      properties: {
        weight_kg: { type: 'NUMBER', description: 'Scale weight in kg (30..300).' },
        log_date: { type: 'STRING', description: 'YYYY-MM-DD (defaults to today).' },
        body_fat_pct: { type: 'NUMBER' },
        notes: { type: 'STRING' },
      },
      required: ['weight_kg'],
    },
  },
  {
    name: 'update_workout_schedule',
    description: 'Modify custom workout routine or mark a workout day completed.',
    parameters: {
      type: 'OBJECT',
      properties: {
        action: {
          type: 'STRING',
          description: 'set_rest_day | set_active_day | add_exercise | remove_exercise | replace_exercise | rename_day | mark_completed',
        },
        day: { type: 'STRING', description: 'Weekday (Monday..Sunday or today).' },
        split_name: { type: 'STRING' },
        focus: { type: 'STRING' },
        old_exercise_name: { type: 'STRING', description: 'Existing exercise name when replacing.' },
        exercise_name: { type: 'STRING' },
        muscle: { type: 'STRING' },
        sets: { type: 'STRING' },
        reps: { type: 'STRING' },
        date: { type: 'STRING', description: 'YYYY-MM-DD for mark_completed.' },
        notes: { type: 'STRING' },
      },
      required: ['action'],
    },
  },
  {
    name: 'log_food_item',
    description: 'Log a food item eaten by the user into their daily meal log with nutrition calculation.',
    parameters: {
      type: 'OBJECT',
      properties: {
        food_name: { type: 'STRING' },
        quantity: { type: 'NUMBER' },
        day: { type: 'STRING' },
        meal_slot: { type: 'STRING', description: 'Breakfast, Lunch, Snacks, or Dinner.' },
        protein_g: { type: 'NUMBER' },
        carbs_g: { type: 'NUMBER' },
        fats_g: { type: 'NUMBER' },
        calories: { type: 'NUMBER' },
        fiber_g: { type: 'NUMBER' },
        is_veg: { type: 'BOOLEAN' },
      },
      required: ['food_name'],
    },
  },
  {
    name: 'set_nutrition_preferences',
    description: 'Update user calorie target override, dietary filter (pure_veg/all), or liked/disliked food preferences.',
    parameters: {
      type: 'OBJECT',
      properties: {
        calorie_target: { type: 'NUMBER', description: '1000..7000 kcal (or 0 to reset).' },
        protein_target: { type: 'NUMBER' },
        dietary_filter: { type: 'STRING', description: 'all or pure_veg.' },
        dislike_food: { type: 'STRING' },
        remove_dislike: { type: 'STRING' },
        like_food: { type: 'STRING' },
      },
    },
  },
  {
    name: 'upsert_inventory_item',
    description: 'Add or update a hostel inventory item stock status and optional quantity.',
    parameters: {
      type: 'OBJECT',
      properties: {
        item_name: { type: 'STRING' },
        quantity: { type: 'INTEGER' },
        is_in_stock: { type: 'BOOLEAN' },
        category: { type: 'STRING' },
      },
      required: ['item_name'],
    },
  },
  {
    name: 'update_notification_preferences',
    description: 'Enable/disable reminders or update reminder time.',
    parameters: {
      type: 'OBJECT',
      properties: {
        workout_reminder_enabled: { type: 'BOOLEAN' },
        reminder_time: { type: 'STRING', description: 'Time e.g. 18:00 or 6:30 PM.' },
        nutrition_reminder_enabled: { type: 'BOOLEAN' },
        hydration_reminder_enabled: { type: 'BOOLEAN' },
      },
    },
  },
  {
    name: 'request_delete_record',
    description: 'Stage a destructive deletion ONLY after looking up the user record; always requires explicit confirmation from the user.',
    parameters: {
      type: 'OBJECT',
      properties: {
        target_type: {
          type: 'STRING',
          description: 'weight_log | food_item | inventory_item | workout_exercise | custom_exercise',
        },
        identifier: { type: 'STRING', description: 'Exact date (YYYY-MM-DD) for weight_log, or item/food/exercise name.' },
        day: { type: 'STRING' },
        meal_slot: { type: 'STRING' },
      },
      required: ['target_type', 'identifier'],
    },
  },
];
