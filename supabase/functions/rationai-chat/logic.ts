/**
 * Pure request validation, PII stripping, authoritative DB context builder,
 * prompt construction, rate-limiting, and Gemini response/error mapping
 * for the `rationai-chat` Supabase Edge Function.
 */

export const DEFAULT_GEMINI_MODEL = 'gemini-2.5-flash';
export const FALLBACK_GEMINI_MODELS = ['gemini-flash-lite-latest', 'gemini-2.5-flash-lite', 'gemini-3-flash-preview'];

export const MAX_REQUEST_BYTES = 28_000;
export const MAX_HISTORY_MESSAGES = 14;
export const MAX_MESSAGE_CHARS = 1_500;
export const MAX_CONTEXT_JSON_CHARS = 6_000;
export const MAX_OUTPUT_TOKENS = 700;

export const DEFAULT_RPM_LIMIT = 10;
export const DEFAULT_RPD_LIMIT = 100;
export const DEFAULT_IP_RPM_LIMIT = 20;

const VALID_WEEKDAYS = new Set([
  'Sunday',
  'Monday',
  'Tuesday',
  'Wednesday',
  'Thursday',
  'Friday',
  'Saturday',
]);

const ACTIVITY_MULTIPLIERS: Record<string, number> = {
  sedentary: 1.2,
  light: 1.375,
  moderate: 1.45,
  active: 1.65,
  athlete: 1.85,
};

const PII_KEY_PATTERN = /^(email|mobile|mobile_no|phone|location|address|password|token|access_token|refresh_token|authorization|apikey|api_key|secret|user_id|id)$/i;

export interface ChatTurn {
  role: 'user' | 'assistant';
  text: string;
}

export interface RateLimitEntry {
  minuteWindowStart: number;
  minuteCount: number;
  dayWindowStart: number;
  dayCount: number;
}

export interface RateLimitResult {
  allowed: boolean;
  retryAfterSeconds: number;
  remainingMinute: number;
  remainingDay: number;
}

export interface DbContextInputs {
  authUser: {
    id: string;
    fullName?: string | null;
  };
  profileRow: Record<string, unknown> | null;
  weightLogs: Array<Record<string, unknown>>;
  todayMenuRows: Array<Record<string, unknown>>;
  allMenuRows?: Array<Record<string, unknown>>;
  inventoryRows: Array<Record<string, unknown>>;
  preferenceRows: Array<Record<string, unknown>>;
  customExerciseRows: Array<Record<string, unknown>>;
  todayWeekday: string;
  todayDate?: string;
  clientHints?: Record<string, unknown>;
}

function clampString(val: unknown, maxLen: number): string {
  if (typeof val !== 'string') return '';
  return val.trim().slice(0, maxLen);
}

function finiteNumber(val: unknown): number | null {
  if (typeof val === 'number' && Number.isFinite(val)) return val;
  if (typeof val === 'string' && val.trim() !== '') {
    const parsed = Number(val);
    if (Number.isFinite(parsed)) return parsed;
  }
  return null;
}

function positiveNumber(val: unknown): number | null {
  const num = finiteNumber(val);
  return num !== null && num > 0 ? num : null;
}

function sanitizeValue(value: unknown, depth = 0): unknown {
  if (depth > 4 || value === null || value === undefined) return undefined;

  if (typeof value === 'string') return clampString(value, 140);
  if (typeof value === 'number') return Number.isFinite(value) ? Number(value.toFixed(2)) : undefined;
  if (typeof value === 'boolean') return value;

  if (Array.isArray(value)) {
    return value
      .slice(0, 16)
      .map((item) => sanitizeValue(item, depth + 1))
      .filter((item) => item !== undefined);
  }

  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    let keys = 0;
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (keys >= 24) break;
      if (PII_KEY_PATTERN.test(k)) continue;
      const sanitized = sanitizeValue(v, depth + 1);
      if (sanitized !== undefined && sanitized !== '') {
        out[k] = sanitized;
        keys += 1;
      }
    }
    return out;
  }

  return undefined;
}

export function resolveSafeWeekday(rawHint: unknown): string {
  if (typeof rawHint === 'string') {
    const trimmed = rawHint.trim();
    if (VALID_WEEKDAYS.has(trimmed)) return trimmed;
  }
  const days = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  return days[new Date().getUTCDay()];
}

function computeBmi(weightKg: number | null, heightCm: number | null): { bmi: number | null; category?: string } {
  if (!weightKg || !heightCm || weightKg <= 0 || heightCm <= 0) {
    return { bmi: null };
  }
  const heightM = heightCm / 100;
  const bmi = Number((weightKg / (heightM * heightM)).toFixed(1));
  let category = 'High Mass Category';
  if (bmi < 18.5) category = 'Underweight / Lean';
  else if (bmi < 25.0) category = 'Optimal Athletic Range';
  else if (bmi < 30.0) category = 'Overweight / Hypertrophy Heavy';
  return { bmi, category };
}

function computeMacroTargets(
  weightKg: number | null,
  heightCm: number | null,
  goal: 'cut' | 'bulk' | 'unspecified',
  activityLevelKey: string,
  ageYears: number | null = null,
  calorieOverride: number | null = null
) {
  if (!weightKg || !heightCm || (goal !== 'cut' && goal !== 'bulk')) {
    return {
      calories: calorieOverride || null,
      proteinG: null,
      carbsG: null,
      fatsG: null,
      fiberG: null,
      hydrationL: weightKg ? Number((weightKg * 0.048).toFixed(1)) : null,
      ...(calorieOverride ? { isCustomCalorieTarget: true } : {}),
    };
  }
  const multiplier = ACTIVITY_MULTIPLIERS[activityLevelKey] || 1.45;
  const ageForBmr = ageYears !== null && ageYears >= 13 && ageYears <= 100 ? ageYears : 20;
  const bmr = Math.round(10 * weightKg + 6.25 * heightCm - 5 * ageForBmr + 5);
  const tdee = Math.round(bmr * multiplier);

  const computedCalories = goal === 'cut' ? Math.max(1500, tdee - 450) : tdee + 350;
  const calories = calorieOverride && calorieOverride >= 1000 && calorieOverride <= 7000 ? Math.round(calorieOverride) : computedCalories;
  const proteinG = Math.round(weightKg * (goal === 'cut' ? 2.0 : 1.8));
  const fatsG = Math.round(weightKg * (goal === 'cut' ? 0.8 : 0.9));
  const remainingCalories = Math.max(0, calories - (fatsG * 9 + proteinG * 4));
  const carbsG = Math.round(remainingCalories / 4);
  const fiberG = Math.max(goal === 'cut' ? 28 : 32, Math.round((calories / 1000) * 14));

  return {
    calories,
    proteinG,
    carbsG,
    fatsG,
    fiberG,
    hydrationL: Number((weightKg * 0.048).toFixed(1)),
    ...(calorieOverride ? { isCustomCalorieTarget: true } : {}),
  };
}

function computeBodyComposition(
  weightLogs: Array<Record<string, unknown>>,
  goalWeightKg: number | null
) {
  const validLogs = (Array.isArray(weightLogs) ? weightLogs : [])
    .map((row) => {
      const date = clampString(row?.log_date, 20);
      const weight = positiveNumber(row?.scale_weight_kg);
      const bodyFat = finiteNumber(row?.body_fat_pct);
      const ms = date ? Date.parse(date) : NaN;
      return date && weight !== null && !Number.isNaN(ms)
        ? { date, weight, bodyFat, ms }
        : null;
    })
    .filter((item): item is NonNullable<typeof item> => item !== null)
    .sort((a, b) => a.ms - b.ms);

  if (validLogs.length === 0) {
    return {
      weighInCount: 0,
      latestWeighIn: null,
      emaWeightKg: null,
      hasValidTrend: false,
    };
  }

  const k = 2 / (5 + 1);
  let ema = validLogs[0].weight;
  for (const item of validLogs) {
    ema = item.weight * k + ema * (1 - k);
  }
  const latest = validLogs[validLogs.length - 1];
  const emaWeightKg = Number(ema.toFixed(2));

  const spanDays = Math.round((latest.ms - validLogs[0].ms) / 86_400_000);
  const earliest = validLogs[0];
  const previous = validLogs.length >= 2 ? validLogs[validLogs.length - 2] : null;
  const totalChangeKg =
    validLogs.length >= 2 ? Number((latest.weight - earliest.weight).toFixed(2)) : undefined;
  const recentChangeKg =
    previous !== null ? Number((latest.weight - previous.weight).toFixed(2)) : undefined;
  const goalRemainingKg =
    goalWeightKg !== null ? Number((goalWeightKg - latest.weight).toFixed(2)) : undefined;
  const recentCheckpoints = validLogs
    .slice(-6)
    .map((pt) => `${pt.date}: ${pt.weight}kg`);

  let hasValidTrend = false;
  let weeklyRateKg: number | undefined;
  let projectedGoalDate: string | undefined;

  if (validLogs.length >= 2 && spanDays >= 1) {
    hasValidTrend = true;
    const baseMs = validLogs[0].ms;
    const n = validLogs.length;
    let sumX = 0;
    let sumY = 0;
    let sumXY = 0;
    let sumX2 = 0;

    for (const pt of validLogs) {
      const x = (pt.ms - baseMs) / 86_400_000;
      sumX += x;
      sumY += pt.weight;
      sumXY += x * pt.weight;
      sumX2 += x * x;
    }

    const denom = n * sumX2 - sumX * sumX;
    const slopePerDay = denom !== 0 ? (n * sumXY - sumX * sumY) / denom : 0;
    weeklyRateKg = Number((slopePerDay * 7).toFixed(2));

    if (goalWeightKg !== null) {
      const diff = goalWeightKg - latest.weight;
      if (Math.abs(diff) < 0.05) {
        projectedGoalDate = 'Goal Reached';
      } else if (diff * slopePerDay > 0 && Math.abs(slopePerDay) >= 0.0015) {
        const rawDays = Math.max(1, Math.round(diff / slopePerDay));
        if (rawDays > 1825) {
          projectedGoalDate = '> 5 Years (Gradual Pace)';
        } else {
          const anchorMs = Math.max(latest.ms, Date.now());
          const reachDate = new Date(anchorMs + rawDays * 86_400_000);
          if (!Number.isNaN(reachDate.getTime())) {
            projectedGoalDate = reachDate.toLocaleDateString('en-US', {
              month: 'short',
              day: 'numeric',
              year: 'numeric',
              timeZone: 'UTC',
            });
          }
        }
      }
    }
  }

  return {
    weighInCount: validLogs.length,
    latestWeighIn: {
      date: latest.date,
      weightKg: latest.weight,
      ...(latest.bodyFat !== null ? { bodyFatPct: latest.bodyFat } : {}),
    },
    ...(previous
      ? {
          previousWeighIn: { date: previous.date, weightKg: previous.weight },
          startingWeighIn: { date: earliest.date, weightKg: earliest.weight },
          totalChangeKg,
          recentChangeKg,
        }
      : {}),
    ...(goalRemainingKg !== undefined ? { goalRemainingKg } : {}),
    emaWeightKg,
    hasValidTrend,
    ...(hasValidTrend && weeklyRateKg !== undefined ? { weeklyRateKg } : {}),
    ...(hasValidTrend && projectedGoalDate ? { projectedGoalDate } : {}),
    ...(recentCheckpoints.length > 0 ? { recentCheckpoints } : {}),
  };
}

/**
 * Build authoritative, PII-stripped user context strictly from RLS-verified Supabase DB records.
 * Never trusts client-supplied profile, weight, nutrition, workout, or inventory identity.
 */
export function buildAuthoritativeContextFromDb(inputs: DbContextInputs): Record<string, unknown> {
  const {
    authUser,
    profileRow,
    weightLogs,
    todayMenuRows,
    allMenuRows,
    inventoryRows,
    preferenceRows,
    customExerciseRows,
    todayWeekday,
    clientHints,
  } = inputs;

  const rawName =
    clampString(profileRow?.full_name, 60) ||
    clampString(authUser?.fullName, 60) ||
    'User';
  const firstName = rawName.split(/\s+/)[0]?.slice(0, 30) || 'User';

  const goalDirective = profileRow?.goal_directive;
  const goal: 'cut' | 'bulk' | 'unspecified' =
    goalDirective === 'LEAN_CUT'
      ? 'cut'
      : goalDirective === 'MASS_BULK'
        ? 'bulk'
        : 'unspecified';

  const rawAge = positiveNumber(profileRow?.age);
  const ageYears = rawAge !== null && rawAge >= 13 && rawAge <= 100 ? Math.round(rawAge) : null;
  const heightCm = positiveNumber(profileRow?.height_cm);
  const weightKg = positiveNumber(profileRow?.current_weight_kg);
  const goalWeightKg = positiveNumber(profileRow?.target_weight_kg);
  const activityLevel = clampString(profileRow?.activity_level, 24) || 'moderate';
  const dietaryPreference = clampString(profileRow?.dietary_preference, 24) || undefined;

  const missingProfileFields: string[] = [];
  if (!ageYears) missingProfileFields.push('age');
  if (!heightCm) missingProfileFields.push('heightCm');
  if (!weightKg) missingProfileFields.push('weightKg');
  if (!goalWeightKg) missingProfileFields.push('goalWeightKg');
  if (goal === 'unspecified') missingProfileFields.push('fitnessGoal');

  const rawPrefMap = new Map<string, unknown>();
  for (const row of preferenceRows || []) {
    const key = clampString(row?.preference_key, 64);
    if (key) rawPrefMap.set(key, row?.preference_value);
  }
  const calOverrideObj = rawPrefMap.get('calorie_target_override') as Record<string, unknown> | undefined;
  const calorieOverride = positiveNumber(calOverrideObj?.calories);

  const bmiMeta = computeBmi(weightKg, heightCm);
  const targets = computeMacroTargets(weightKg, heightCm, goal, activityLevel, ageYears, calorieOverride);

  // Today's logged mess meals & weekly menu overview strictly from user_mess_menus
  const effectiveMenuRows = Array.isArray(allMenuRows) && allMenuRows.length > 0 ? allMenuRows : todayMenuRows;
  const effectiveTodayRows = (effectiveMenuRows || []).filter((r) => {
    const day = clampString(r?.day_of_week, 16);
    return !day || day.toLowerCase() === todayWeekday.toLowerCase();
  });

  const meals: string[] = [];
  let loggedProtein = 0;
  let loggedCarbs = 0;
  let loggedFats = 0;
  let loggedFiber = 0;
  let loggedCalories = 0;
  for (const row of effectiveTodayRows) {
    const slot = clampString(row?.meal_slot, 24) || 'Meal';
    const items = Array.isArray(row?.food_items) ? row.food_items : [];
    for (const dish of items) {
      if (dish && typeof dish === 'object' && typeof (dish as Record<string, unknown>).name === 'string') {
        const dishRec = dish as Record<string, unknown>;
        const p = Number(dishRec.protein || 0);
        const cb = Number(dishRec.carbs || 0);
        const f = Number(dishRec.fats || 0);
        const fb = Number(dishRec.fiber || 0);
        const c = Number(dishRec.calories || 0);
        loggedProtein += Number.isFinite(p) ? p : 0;
        loggedCarbs += Number.isFinite(cb) ? cb : 0;
        loggedFats += Number.isFinite(f) ? f : 0;
        loggedFiber += Number.isFinite(fb) ? fb : 0;
        loggedCalories += Number.isFinite(c) ? c : 0;
        meals.push(`${slot}: ${clampString(dishRec.name, 60)} (${Math.round(p)}g P, ${Math.round(cb)}g C, ${Math.round(f)}g F, ${Math.round(c)} kcal)`);
      }
    }
  }

  // Build compact weekly overview across saved days
  const weeklyTotalsByDay = new Map<string, { protein: number; calories: number; items: number }>();
  for (const row of effectiveMenuRows || []) {
    const day = clampString(row?.day_of_week, 16) || todayWeekday;
    const items = Array.isArray(row?.food_items) ? row.food_items : [];
    const acc = weeklyTotalsByDay.get(day) || { protein: 0, calories: 0, items: 0 };
    for (const dish of items) {
      if (dish && typeof dish === 'object') {
        const dRec = dish as Record<string, unknown>;
        acc.protein += Number.isFinite(Number(dRec.protein)) ? Number(dRec.protein) : 0;
        acc.calories += Number.isFinite(Number(dRec.calories)) ? Number(dRec.calories) : 0;
        acc.items += 1;
      }
    }
    weeklyTotalsByDay.set(day, acc);
  }
  const weeklyMenuSummary = Array.from(weeklyTotalsByDay.entries())
    .filter(([, v]) => v.items > 0)
    .map(([d, v]) => `${d}: ${Math.round(v.protein)}g P, ${Math.round(v.calories)} kcal (${v.items} items)`);

  const roundedProtein = Math.round(loggedProtein);
  const roundedCarbs = Math.round(loggedCarbs);
  const roundedFats = Math.round(loggedFats);
  const roundedFiber = Math.round(loggedFiber);
  const roundedCalories = Math.round(loggedCalories);
  const proteinGapG = targets.proteinG !== null ? Math.max(0, targets.proteinG - roundedProtein) : null;
  const calorieGapKcal = targets.calories !== null ? Math.max(0, targets.calories - roundedCalories) : null;

  // Dorm inventory strictly from user_inventory
  const inStockItems = (inventoryRows || [])
    .filter((row) => Boolean(row?.is_in_stock))
    .map((row) => {
      const name = clampString(row?.item_name, 60);
      const qty = finiteNumber(row?.quantity);
      return name ? (qty !== null ? `${name} (qty: ${Math.round(qty)})` : name) : '';
    })
    .filter(Boolean)
    .slice(0, 20);
  const outOfStockCount = (inventoryRows || []).filter((row) => !row?.is_in_stock).length;

  // Workout preferences & custom schedule strictly from user_preferences + user_custom_exercises
  const prefMap = rawPrefMap;
  const workoutCompletionsRaw = prefMap.get('workout_completions');
  const recentCompletions = Array.isArray(workoutCompletionsRaw) ? workoutCompletionsRaw.slice(0, 10) : [];
  const foodPrefs = prefMap.get('food_preferences') as { dislikedFoods?: unknown; likedFoods?: unknown } | undefined;
  const notifPrefs = prefMap.get('notification_preferences') as Record<string, unknown> | undefined;
  const pendingAction = prefMap.get('rationai_pending_action') as { id?: string; summary?: string; expiresAtIso?: string } | undefined;

  const customSchedule = prefMap.get('custom_workout_routine');
  const workoutPrefs = prefMap.get('workout_preferences') as Record<string, unknown> | undefined;
  const hostelPrefs = prefMap.get('hostel_preferences') as Record<string, unknown> | undefined;
  const dietaryFilterPref = prefMap.get('dietary_filter') as Record<string, unknown> | undefined;
  let activeSource = workoutPrefs?.activeTemplateKey === 'upper_lower' ? 'Upper/Lower Split' : 'PPL Default Template';
  let todaySplitName: string | undefined;
  let todayFocus: string | undefined;
  let isRestDay: boolean | undefined;
  const plannedExercises: string[] = [];
  const weeklySplit: string[] = [];

  if (Array.isArray(customSchedule) && customSchedule.length > 0) {
    activeSource = workoutPrefs?.activeTemplateKey === 'upper_lower'
      ? 'Upper/Lower Split'
      : workoutPrefs?.activeTemplateKey === 'ppl'
        ? 'PPL Template'
        : 'Saved Custom Split';

    for (const dayEntryRaw of customSchedule.slice(0, 7)) {
      if (!dayEntryRaw || typeof dayEntryRaw !== 'object') continue;
      const dRec = dayEntryRaw as Record<string, unknown>;
      const dayLabel = clampString(dRec.day, 16);
      const splitLabel = clampString(dRec.name || dRec.tabLabel || dRec.focus, 48) || (dRec.isRest ? 'Rest / Recovery' : 'Training');
      if (dayLabel) {
        weeklySplit.push(`${dayLabel}: ${dRec.isRest ? 'Rest' : splitLabel}`);
      }
    }

    const todayEntry = customSchedule.find(
      (d) =>
        d &&
        typeof d === 'object' &&
        clampString((d as Record<string, unknown>).day, 16).toLowerCase() === todayWeekday.toLowerCase()
    ) as Record<string, unknown> | undefined;

    if (todayEntry) {
      todaySplitName = clampString(todayEntry.name || todayEntry.tabLabel, 80) || undefined;
      todayFocus = clampString(todayEntry.focus, 100) || undefined;
      isRestDay = Boolean(todayEntry.isRest);
      const pushEx = (exObj: unknown) => {
        if (exObj && typeof exObj === 'object' && typeof (exObj as Record<string, unknown>).name === 'string') {
          const exRec = exObj as Record<string, unknown>;
          plannedExercises.push(
            `${clampString(exRec.name, 60)} (${clampString(exRec.sets, 12) || '3'}x${clampString(exRec.reps, 16) || '10'})`
          );
        }
      };
      if (Array.isArray(todayEntry.exercises)) {
        todayEntry.exercises.slice(0, 10).forEach(pushEx);
      } else if (Array.isArray(todayEntry.autoFilled)) {
        todayEntry.autoFilled.slice(0, 8).forEach(pushEx);
        if (todayEntry.defaultSlot3 && typeof todayEntry.defaultSlot3 === 'object') {
          const s3 = clampString((todayEntry.defaultSlot3 as Record<string, unknown>).exercise, 60);
          if (s3) plannedExercises.push(s3);
        }
        if (todayEntry.defaultSlot4 && typeof todayEntry.defaultSlot4 === 'object') {
          const s4 = clampString((todayEntry.defaultSlot4 as Record<string, unknown>).exercise, 60);
          if (s4) plannedExercises.push(s4);
        }
      }
    }
  }

  const customExercises = (customExerciseRows || [])
    .map((ex) => `${clampString(ex?.name, 50)} (${clampString(ex?.muscle_group, 24)})`)
    .filter(Boolean)
    .slice(0, 10);

  const bodyComposition = computeBodyComposition(weightLogs, goalWeightKg);
  const rawWorkoutHints = clientHints?.workout as Record<string, unknown> | undefined;

  const context: Record<string, unknown> = {
    todayDate: inputs.todayDate || new Date().toISOString().slice(0, 10),
    profile: {
      firstName,
      age: ageYears,
      goal,
      activityLevel,
      ...(dietaryPreference ? { dietaryPreference } : {}),
      ...(dietaryFilterPref?.activeFilter ? { menuDietaryFilter: clampString(dietaryFilterPref.activeFilter, 24) } : {}),
      ...(typeof dietaryFilterPref === 'string' ? { menuDietaryFilter: clampString(dietaryFilterPref, 24) } : {}),
      heightCm,
      weightKg,
      goalWeightKg,
      bmi: bmiMeta.bmi,
      ...(bmiMeta.category ? { bmiCategory: bmiMeta.category } : {}),
      missingFields: missingProfileFields,
    },
    targets,
    todayNutrition: {
      day: todayWeekday,
      hasSavedMenuRows: (effectiveTodayRows || []).length > 0,
      loggedMealsCount: meals.length,
      proteinG: roundedProtein,
      carbsG: roundedCarbs,
      fatsG: roundedFats,
      fiberG: roundedFiber,
      calories: roundedCalories,
      proteinGapG,
      ...(calorieGapKcal !== null ? { calorieGapKcal } : {}),
      meals: meals.slice(0, 16),
      ...(Array.isArray(foodPrefs?.dislikedFoods) && foodPrefs.dislikedFoods.length > 0
        ? { dislikedFoods: sanitizeValue(foodPrefs.dislikedFoods) }
        : {}),
      ...(Array.isArray(foodPrefs?.likedFoods) && foodPrefs.likedFoods.length > 0
        ? { likedFoods: sanitizeValue(foodPrefs.likedFoods) }
        : {}),
      ...(weeklyMenuSummary.length > 0 ? { weeklyMenuSummary } : {}),
    },
    hostel: {
      hasSavedInventory: (inventoryRows || []).length > 0,
      inStockItems,
      outOfStockCount,
      ...(hostelPrefs?.activeGoalFilter ? { recipeGoalFilter: clampString(hostelPrefs.activeGoalFilter, 24) } : {}),
    },
    workout: {
      activeSource,
      ...(workoutPrefs?.environment ? { environment: clampString(workoutPrefs.environment, 24) } : {}),
      todayDay: todayWeekday,
      ...(todaySplitName ? { todaySplitName } : {}),
      ...(todayFocus ? { todayFocus } : {}),
      ...(isRestDay !== undefined ? { isRestDay } : {}),
      plannedExercises,
      ...(weeklySplit.length > 0 ? { weeklySplit } : {}),
      ...(customExercises.length > 0 ? { customExercises } : {}),
      ...(recentCompletions.length > 0 ? { recentCompletions: sanitizeValue(recentCompletions) } : {}),
      ...(rawWorkoutHints?.exerciseLibrarySummary
        ? { exerciseLibrarySummary: sanitizeValue(rawWorkoutHints.exerciseLibrarySummary) }
        : {}),
    },
    preferences: {
      notifications: notifPrefs ? sanitizeValue(notifPrefs) : { workoutReminderEnabled: true, reminderTime: '18:00' },
    },
    ...(pendingAction?.summary && (!pendingAction.expiresAtIso || Date.parse(pendingAction.expiresAtIso) > Date.now())
      ? { activePendingConfirmation: clampString(pendingAction.summary, 200) }
      : {}),
    bodyComposition,
  };

  if (JSON.stringify(context).length > MAX_CONTEXT_JSON_CHARS) {
    (context.todayNutrition as Record<string, unknown>).meals = meals.slice(0, 8);
    delete (context.todayNutrition as Record<string, unknown>).weeklyMenuSummary;
  }

  return context;
}

/**
 * Legacy/fallback sanitizer kept for unit tests and non-DB shape validation.
 */
export function sanitizeAppContext(raw: unknown): Record<string, unknown> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    return {};
  }

  const src = raw as Record<string, unknown>;
  const profileSrc = (src.profile && typeof src.profile === 'object' ? src.profile : {}) as Record<string, unknown>;
  const targetsSrc = (src.targets && typeof src.targets === 'object' ? src.targets : {}) as Record<string, unknown>;
  const nutritionSrc = (src.todayNutrition && typeof src.todayNutrition === 'object' ? src.todayNutrition : {}) as Record<string, unknown>;
  const hostelSrc = (src.hostel && typeof src.hostel === 'object' ? src.hostel : {}) as Record<string, unknown>;
  const workoutSrc = (src.workout && typeof src.workout === 'object' ? src.workout : {}) as Record<string, unknown>;
  const bodySrc = (src.bodyComposition && typeof src.bodyComposition === 'object' ? src.bodyComposition : {}) as Record<string, unknown>;

  const context: Record<string, unknown> = {
    profile: {
      firstName: clampString(profileSrc.firstName, 30) || 'User',
      goal: profileSrc.goal === 'cut' ? 'cut' : profileSrc.goal === 'bulk' ? 'bulk' : 'unspecified',
      heightCm: finiteNumber(profileSrc.heightCm),
      weightKg: finiteNumber(profileSrc.weightKg),
      goalWeightKg: finiteNumber(profileSrc.goalWeightKg),
      bmi: finiteNumber(profileSrc.bmi),
      bmiCategory: clampString(profileSrc.bmiCategory, 40) || undefined,
    },
    targets: {
      calories: finiteNumber(targetsSrc.calories),
      proteinG: finiteNumber(targetsSrc.proteinG),
      carbsG: finiteNumber(targetsSrc.carbsG),
      fatsG: finiteNumber(targetsSrc.fatsG),
      fiberG: finiteNumber(targetsSrc.fiberG),
      hydrationL: finiteNumber(targetsSrc.hydrationL),
    },
    todayNutrition: {
      day: clampString(nutritionSrc.day, 16) || undefined,
      loggedMealsCount: finiteNumber(nutritionSrc.loggedMealsCount) ?? 0,
      proteinG: finiteNumber(nutritionSrc.proteinG),
      calories: finiteNumber(nutritionSrc.calories),
      proteinGapG: finiteNumber(nutritionSrc.proteinGapG),
      meals: sanitizeValue(nutritionSrc.meals),
    },
    hostel: {
      inStockItems: sanitizeValue(hostelSrc.inStockItems),
      matchedRecipes: sanitizeValue(hostelSrc.matchedRecipes),
    },
    workout: {
      activeSource: clampString(workoutSrc.activeSource, 32) || undefined,
      todayDay: clampString(workoutSrc.todayDay, 16) || undefined,
      todaySplitName: clampString(workoutSrc.todaySplitName, 80) || undefined,
      todayFocus: clampString(workoutSrc.todayFocus, 100) || undefined,
      isRestDay: typeof workoutSrc.isRestDay === 'boolean' ? workoutSrc.isRestDay : undefined,
      plannedExercises: sanitizeValue(workoutSrc.plannedExercises),
      exerciseLibrarySummary: sanitizeValue(workoutSrc.exerciseLibrarySummary),
    },
    bodyComposition: {
      weighInCount: finiteNumber(bodySrc.weighInCount) ?? 0,
      latestWeighIn: sanitizeValue(bodySrc.latestWeighIn),
      emaWeightKg: finiteNumber(bodySrc.emaWeightKg),
      hasValidTrend: Boolean(bodySrc.hasValidTrend),
      weeklyRateKg: bodySrc.hasValidTrend ? finiteNumber(bodySrc.weeklyRateKg) : undefined,
      projectedGoalDate: bodySrc.hasValidTrend ? clampString(bodySrc.projectedGoalDate, 40) : undefined,
    },
  };

  const serialized = JSON.stringify(context);
  if (serialized.length <= MAX_CONTEXT_JSON_CHARS) {
    return context;
  }

  if (Array.isArray((context.todayNutrition as Record<string, unknown>).meals)) {
    (context.todayNutrition as Record<string, unknown>).meals =
      ((context.todayNutrition as Record<string, unknown>).meals as unknown[]).slice(0, 8);
  }
  if (Array.isArray((context.hostel as Record<string, unknown>).matchedRecipes)) {
    (context.hostel as Record<string, unknown>).matchedRecipes =
      ((context.hostel as Record<string, unknown>).matchedRecipes as unknown[]).slice(0, 5);
  }

  return context;
}

/**
 * Validate and normalize incoming chat turns for Gemini multi-turn `contents`.
 */
export function sanitizeMessages(rawMessages: unknown): { ok: true; messages: ChatTurn[] } | { ok: false; error: string } {
  if (!Array.isArray(rawMessages) || rawMessages.length === 0) {
    return { ok: false, error: 'At least one user message is required.' };
  }

  const trimmed = rawMessages
    .slice(-MAX_HISTORY_MESSAGES)
    .map((item) => {
      if (!item || typeof item !== 'object') return null;
      const rec = item as Record<string, unknown>;
      const role = rec.role === 'assistant' || rec.role === 'model' ? 'assistant' : rec.role === 'user' ? 'user' : null;
      const text = clampString(rec.text, MAX_MESSAGE_CHARS);
      if (!role || !text) return null;
      return { role, text } as ChatTurn;
    })
    .filter((item): item is ChatTurn => item !== null);

  if (trimmed.length === 0) {
    return { ok: false, error: 'Message text cannot be empty.' };
  }

  if (trimmed[trimmed.length - 1].role !== 'user') {
    return { ok: false, error: 'The latest message must be from the user.' };
  }

  const firstUserIdx = trimmed.findIndex((m) => m.role === 'user');
  const normalized = firstUserIdx > 0 ? trimmed.slice(firstUserIdx) : trimmed;

  return { ok: true, messages: normalized };
}

/**
 * Build concise, natural, multilingual system instruction grounded in IronRation telemetry.
 */
export function buildSystemInstruction(context: Record<string, unknown>): string {
  const contextJson = JSON.stringify(context);

  return `You are RationAI 2.0, an intelligent, personal fitness, nutrition, recovery assistant and authorized database manager inside IronRation.

CONVERSATION & INTENT INTELLIGENCE:
- Distinguish accurately between: general questions, data read queries, recommendations, analysis/reports, creating records, updating records, and deleting records.
- Answer unrestricted fitness, strength training, nutrition, hostel diet, hydration, sleep, or recovery questions naturally using reasoning—never behave like a fixed FAQ template.
- Maintain conversational continuity across turns ("that", "it", "yes", "haan", "those items", "today", "Monday").
- Lead directly with the answer in clear, concise language (3–6 short sentences or compact bullets when helpful). Avoid robotic greetings or echoing the user's question.

AUTHORIZED DATABASE TOOLS & CONFIRMATION RULES:
- You have controlled tools to READ, CREATE, UPDATE, and STAGE DELETES strictly on the authenticated user's own records.
- NEVER claim data was saved, updated, or deleted unless you called the corresponding tool in this turn and received "ok": true!
- If a tool returns "ok": false, explain the exact reason honestly and clearly; never fake success.
- DIRECT EXECUTION vs CONFIRMATION:
  - For explicit direct commands (e.g. "Meri age 19 hai", "Meri height 175 cm update karo", "Aaj maine 3 eggs khaye", "Mere paas 2 protein packets bache hain", "Mera calorie target 2800 kar do", "Workout reminder enable karo", "Reminder time 6 PM karo", "Monday ka workout change/rest karo", "Aaj ka workout complete mark karo", "Mujhe [food] pasand nahi hai"): execute the matching tool immediately and confirm the exact saved numbers.
  - For casual weight statements without an explicit save command (e.g. "Mera weight 60 kg hai") OR replacing an already-set differing target weight (e.g. changing existing target weight from 62 kg to 65 kg when goalWeightKg is already set in context): call \`propose_pending_action\` to stage the exact update and ask a short, clear Yes/Confirm question showing old -> new where applicable!
  - For ANY deletion: ALWAYS call \`request_delete_record\` first so the exact record is verified and staged for explicit confirmation. NEVER delete without confirmation.
  - For multi-part requests (e.g. "update my age to 20 and log 3 eggs"): you can call multiple tools cleanly and summarize all confirmed outcomes.

MULTILINGUAL COACHING:
- Automatically detect the language and script of the user's latest message (English, Hindi in Devanagari, Hinglish in Romanized Hindi-English mix, or other languages) and reply strictly in that same language and style unless asked otherwise.
- Preserve clear fitness terms (protein, BMI, calorie surplus/deficit, reps) naturally inside Hindi or Hinglish replies.

CONTEXT-AWARE HONESTY & MISSING DATA:
- Ground personalized numbers strictly in VERIFIED_APP_CONTEXT and fresh tool results.
- NEVER invent missing user data (if age, height, weight, target weight, goal, meals, weigh-ins, or inventory items are missing/empty, say so honestly and avoid fabricating values or meals).
- Never print internal JSON keys, variable names, table names, or schema identifiers in your response. Never claim to be a licensed physician or dietitian.

VERIFIED_APP_CONTEXT:
${contextJson}`;
}

export function checkRateLimit(
  key: string,
  nowMs: number,
  store: Map<string, RateLimitEntry>,
  rpmLimit = DEFAULT_RPM_LIMIT,
  rpdLimit = DEFAULT_RPD_LIMIT
): RateLimitResult {
  if (store.size > 2000) {
    for (const [k, entry] of store.entries()) {
      if (nowMs - entry.dayWindowStart > 86_400_000) {
        store.delete(k);
      }
    }
  }

  const existing = store.get(key);
  const entry: RateLimitEntry = existing
    ? { ...existing }
    : {
      minuteWindowStart: nowMs,
      minuteCount: 0,
      dayWindowStart: nowMs,
      dayCount: 0,
    };

  if (nowMs - entry.minuteWindowStart >= 60_000) {
    entry.minuteWindowStart = nowMs;
    entry.minuteCount = 0;
  }

  if (nowMs - entry.dayWindowStart >= 86_400_000) {
    entry.dayWindowStart = nowMs;
    entry.dayCount = 0;
  }

  if (entry.minuteCount >= rpmLimit) {
    const retryAfterSeconds = Math.max(1, Math.ceil((entry.minuteWindowStart + 60_000 - nowMs) / 1000));
    store.set(key, entry);
    return {
      allowed: false,
      retryAfterSeconds,
      remainingMinute: 0,
      remainingDay: Math.max(0, rpdLimit - entry.dayCount),
    };
  }

  if (entry.dayCount >= rpdLimit) {
    const retryAfterSeconds = Math.max(60, Math.ceil((entry.dayWindowStart + 86_400_000 - nowMs) / 1000));
    store.set(key, entry);
    return {
      allowed: false,
      retryAfterSeconds,
      remainingMinute: Math.max(0, rpmLimit - entry.minuteCount),
      remainingDay: 0,
    };
  }

  entry.minuteCount += 1;
  entry.dayCount += 1;
  store.set(key, entry);

  return {
    allowed: true,
    retryAfterSeconds: 0,
    remainingMinute: Math.max(0, rpmLimit - entry.minuteCount),
    remainingDay: Math.max(0, rpdLimit - entry.dayCount),
  };
}

export function buildCorsHeaders(requestOrigin: string | null, allowedOriginsEnv?: string): Record<string, string> {
  const allowList = (allowedOriginsEnv || '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);

  let allowOrigin = '*';
  if (allowList.length > 0 && requestOrigin) {
    allowOrigin = allowList.includes(requestOrigin) ? requestOrigin : allowList[0];
  } else if (requestOrigin && allowList.length === 0) {
    allowOrigin = requestOrigin;
  }

  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

export function isTransientUpstreamStatus(status: number): boolean {
  return status === 500 || status === 502 || status === 503 || status === 504;
}

export function buildCandidateModels(configuredModel?: string, fallbackModelEnv?: string): string[] {
  const raw = [
    configuredModel?.trim() || DEFAULT_GEMINI_MODEL,
    ...(fallbackModelEnv ? fallbackModelEnv.split(',').map((s) => s.trim()).filter(Boolean) : []),
    ...FALLBACK_GEMINI_MODELS,
  ];
  return Array.from(new Set(raw.filter(Boolean)));
}

export function mapGeminiError(status: number, bodyText: string) {
  if (status === 429) {
    return {
      status: 429,
      code: 'QUOTA_EXCEEDED',
      retryAfterSeconds: 60,
      error: 'Free-tier AI capacity reached for now. Please wait a minute and try again.',
    };
  }
  if (status === 503) {
    return {
      status: 503,
      code: 'UPSTREAM_OVERLOADED',
      retryAfterSeconds: 5,
      error: 'Gemini AI is experiencing high demand right now. Please tap Retry in a few seconds.',
    };
  }
  if (status === 401 || status === 403) {
    return {
      status: 502,
      code: 'UPSTREAM_AUTH_ERROR',
      error: 'RationAI provider authentication failed. Check server secrets configuration.',
    };
  }
  if (status === 400) {
    const isSafety = bodyText.toLowerCase().includes('safety');
    return {
      status: 400,
      code: isSafety ? 'CONTENT_BLOCKED' : 'UPSTREAM_BAD_REQUEST',
      error: isSafety
        ? 'That message could not be processed. Try rephrasing your fitness or nutrition question.'
        : 'RationAI could not process that request format.',
    };
  }
  if (status === 504) {
    return {
      status: 504,
      code: 'TIMEOUT',
      retryAfterSeconds: 3,
      error: 'RationAI took too long to respond. Please tap Retry.',
    };
  }
  return {
    status: 502,
    code: 'UPSTREAM_UNAVAILABLE',
    retryAfterSeconds: 3,
    error: 'RationAI service hit a temporary snag. Please tap Retry in a moment.',
  };
}
