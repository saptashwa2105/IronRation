import test from 'node:test';
import assert from 'node:assert/strict';
import {
  toPositiveNumber,
  isGuestProfile,
  isProfileCalibrated,
  mapProfileRowToUser,
  buildProfileUpsertPayload,
  getUserScopeKey,
  clearUserScopedStorageCache,
  clearLegacyUnscopedKeys,
  getFreshWeighInHistory,
  deduplicateWeightLogsByDate,
  upsertWeighInEntry,
  deriveTodayWorkoutFromSchedule,
  readCachedCustomWorkout,
} from '../src/lib/supabase.js';
import {
  validateAuthEmail,
  parseOAuthCallbackState,
  getResendCooldownRemaining,
  isEmailRateLimitError,
  formatAuthErrorMessage,
} from '../src/utils/authValidation.js';
import {
  calculateBMI,
  getBMICategory,
  calculateDynamicMacros,
  resolveActivityMultiplier,
  calculateDailyMenuTotals,
} from '../src/utils/macroCalculator.js';
import {
  calculateEMA,
  calculateLinearTrajectory,
  getLocalDateKey,
  parseDateUtcMs,
} from '../src/utils/chartMath.js';
import {
  buildAuthoritativeContextFromDb,
  buildSystemInstruction,
  sanitizeMessages,
  checkRateLimit,
  mapGeminiError,
} from '../supabase/functions/rationai-chat/logic.ts';
import {
  validateProfileFields,
  validateWeightLogArgs,
  resolveFoodItemPayload,
  parseConfirmationIntent,
  normalizeReminderTime,
  isPendingActionExpired,
  dispatchRationAITool,
  executePendingAction,
} from '../supabase/functions/rationai-chat/tools.ts';

function createMockStorage(initial = {}) {
  const map = new Map(Object.entries(initial));
  return {
    getItem: (k) => (map.has(k) ? map.get(k) : null),
    setItem: (k, v) => map.set(k, String(v)),
    removeItem: (k) => map.delete(k),
    keys: () => Array.from(map.keys()),
  };
}

test('Profile calibration & mapping never fabricate missing metrics', () => {
  const row = {
    id: '11111111-1111-1111-1111-111111111111',
    full_name: 'Alice',
    email: 'alice@example.com',
    avatar_url: 'https://lh3.googleusercontent.com/a/alice',
    height_cm: null,
    current_weight_kg: null,
    target_weight_kg: null,
    goal_directive: null,
    activity_level: null,
    dietary_preference: null,
    onboarding_completed: false,
  };
  const mapped = mapProfileRowToUser(row);
  assert.equal(mapped.height, null);
  assert.equal(mapped.weight, null);
  assert.equal(mapped.goalWeight, null);
  assert.equal(mapped.goal, null);
  assert.equal(mapped.avatarUrl, 'https://lh3.googleusercontent.com/a/alice');
  assert.equal(mapped.onboardingCompleted, false);
  assert.equal(isProfileCalibrated(mapped), false);

  const payload = buildProfileUpsertPayload(mapped, { id: row.id, email: row.email });
  assert.equal(payload.height_cm, null);
  assert.equal(payload.current_weight_kg, null);
  assert.equal(payload.target_weight_kg, null);
  assert.equal(payload.goal_directive, null);
  assert.equal(payload.onboarding_completed, false);
});

test('Guest vs registered scope keys and cache cleanup stay strictly isolated', () => {
  const userA = { id: 'uuid-user-a', email: 'a@domain.com', isGuest: false };
  const userB = { id: 'uuid-user-b', email: 'b@domain.com', isGuest: false };
  const guest = { name: 'Cadet Rex', isGuest: true };

  assert.equal(getUserScopeKey('ironration_weighins', userA), 'ironration_weighins_uuid-user-a');
  assert.equal(getUserScopeKey('ironration_weighins', userB), 'ironration_weighins_uuid-user-b');
  assert.equal(getUserScopeKey('ironration_weighins', guest), 'ironration_weighins_guest');
  assert.equal(getUserScopeKey('ironration_weighins', null), 'ironration_weighins_anonymous');

  assert.equal(isGuestProfile(guest), true);
  assert.equal(isGuestProfile(userA), false);

  // Registered user never gets guest weigh-in baseline
  assert.deepEqual(getFreshWeighInHistory({ ...userA, weight: 75 }), []);
  assert.equal(getFreshWeighInHistory({ ...guest, weight: 72.5 }).length, 1);

  const storage = createMockStorage({
    ironration_user_profile_uuid_a: '{"id":"uuid_a"}',
    ironration_weighins_uuid_a: '[{"date":"2026-12-01","weight":80}]',
    ironration_rationai_history_uuid_a: '[{"sender":"user","text":"secret"}]',
    ironration_rationai_threads_uuid_a: '[{"id":"t1","title":"secret","messages":[]}]',
    ironration_weighins_guest: '[{"date":"2026-12-01","weight":72.5}]',
    ironration_rationai_threads_guest: '[{"id":"g1","title":"guest","messages":[]}]',
    ironration_user_profile: '{"name":"Cadet Rex"}',
    ironration_user: '{"name":"Cadet Rex"}',
  });

  clearUserScopedStorageCache('uuid_a', storage);
  clearLegacyUnscopedKeys(storage);

  assert.equal(storage.getItem('ironration_user_profile_uuid_a'), null);
  assert.equal(storage.getItem('ironration_weighins_uuid_a'), null);
  assert.equal(storage.getItem('ironration_rationai_history_uuid_a'), null);
  assert.equal(storage.getItem('ironration_rationai_threads_uuid_a'), null);
  assert.equal(storage.getItem('ironration_user_profile'), null);
  assert.equal(storage.getItem('ironration_user'), null);
  // Guest key remains intact!
  assert.ok(storage.getItem('ironration_weighins_guest'));
  assert.ok(storage.getItem('ironration_rationai_threads_guest'));
});

test('readCachedCustomWorkout never reads legacy unscoped key for registered users', () => {
  const prevWin = globalThis.window;
  const storage = createMockStorage({
    ironration_custom_workout: JSON.stringify([{ day: 'Monday', name: 'Guest Legacy Split', exercises: [{}] }]),
  });
  globalThis.window = { localStorage: storage };
  try {
    const regUser = { id: 'reg-123', isGuest: false };
    const guestUser = { name: 'Cadet Rex', isGuest: true };
    assert.equal(readCachedCustomWorkout(regUser), null);
    assert.equal(readCachedCustomWorkout(guestUser)?.[0]?.name, 'Guest Legacy Split');
  } finally {
    globalThis.window = prevWin;
  }
});

test('Weight log deduplication, EMA smoothing, and linear trajectory forecasting', () => {
  let history = [];
  history = upsertWeighInEntry(history, { date: '2026-12-01', weight: 80.0 });
  history = upsertWeighInEntry(history, { date: '2026-12-01', weight: 79.8 });
  history = upsertWeighInEntry(history, { date: '2026-12-08', weight: 78.6 });

  const deduped = deduplicateWeightLogsByDate(history);
  assert.equal(deduped.length, 2);
  assert.equal(deduped.find((d) => d.date === '2026-12-01')?.weight, 79.8);

  const ema = calculateEMA(deduped, 5);
  assert.equal(ema.length, 2);
  assert.ok(ema[0].smoothedWeight > 0);

  // Invalid entries never coerce to 0 in EMA
  const emaInvalid = calculateEMA([{ date: '2026-12-01', weight: null }], 5);
  assert.equal(emaInvalid[0].rawWeight, null);
  assert.equal(emaInvalid[0].smoothedWeight, null);

  const traj = calculateLinearTrajectory(deduped, 75, 78.6);
  assert.equal(traj.hasValidTrend, true);
  assert.equal(traj.status, 'on_track');
  assert.ok(traj.slopePerWeek < 0);

  // Missing goal or current weight never fabricates default 75/70 trajectory
  const missingCalTraj = calculateLinearTrajectory(deduped, null, 78.6);
  assert.equal(missingCalTraj.hasValidTrend, false);
  assert.equal(missingCalTraj.targetReachDate, 'Calibration Pending');

  // Same-day local key formatting & UTC calendar day parsing
  const localKey = getLocalDateKey(new Date(2026, 11, 9, 0, 15));
  assert.equal(localKey, '2026-12-09');
  assert.equal(parseDateUtcMs('2026-12-09') - parseDateUtcMs('2026-12-08'), 86_400_000);
});

test('BMI, dynamic macro calculator, and daily menu macro totals handle edge cases accurately', () => {
  assert.equal(calculateBMI(null, 180), null);
  assert.equal(calculateBMI(0, 180), null);
  assert.equal(calculateBMI(70, 0), null);
  assert.equal(getBMICategory(null).label, 'Calibration Needed');
  assert.equal(calculateBMI(81, 180), 25.0);
  assert.equal(resolveActivityMultiplier('active'), 1.65);

  const uncal = calculateDynamicMacros({ weightKg: null, heightCm: 180, goal: 'bulk' });
  assert.equal(uncal.isCalibrated, false);
  assert.equal(uncal.protein, null);

  const cal = calculateDynamicMacros({ weightKg: 80, heightCm: 180, goal: 'cut', activityLevel: 'active' });
  assert.equal(cal.isCalibrated, true);
  assert.equal(cal.protein, 160);
  assert.ok(cal.calories >= 1500);

  // Daily menu totals: empty, negative defense, decimal rounding, and macro-calorie fallback
  const emptyTotals = calculateDailyMenuTotals({});
  assert.equal(emptyTotals.itemCount, 0);
  assert.equal(emptyTotals.calories, 0);

  const menuTotals = calculateDailyMenuTotals({
    Breakfast: [
      { name: 'Test Eggs', protein: 12.6, carbs: 1.2, fats: 9.8, fiber: 0, calories: 146 },
      { name: 'Fallback Cal Item', protein: 10, carbs: 20, fats: 5, fiber: 3 },
      { name: 'Negative Guard', protein: -10, carbs: -5, fats: -2, calories: -100 },
    ],
  });
  assert.equal(menuTotals.itemCount, 3);
  assert.equal(menuTotals.protein, 23); // round(12.6 + 10 + 0)
  assert.equal(menuTotals.carbs, 21);   // round(1.2 + 20 + 0)
  assert.equal(menuTotals.fats, 15);    // round(9.8 + 5 + 0)
  assert.equal(menuTotals.fiber, 3);
  assert.equal(menuTotals.calories, 146 + 165); // 10*4 + 20*4 + 5*9 = 165
});

test('Auth validation, OAuth callback parsing, and resend cooldown', () => {
  assert.equal(validateAuthEmail('rex.cadet@ironration.org', { mode: 'signup' }).valid, false);
  assert.equal(validateAuthEmail('fake@example.com', { mode: 'signup' }).valid, false);
  assert.equal(validateAuthEmail('athlete@gmail.com', { mode: 'signup' }).valid, true);

  const cancelled = parseOAuthCallbackState('?error=access_denied&error_description=User+cancelled', '');
  assert.equal(cancelled.hasError, true);
  assert.equal(cancelled.isCancelled, true);

  assert.equal(getResendCooldownRemaining(Date.now() - 10_000, Date.now(), 60), 50);
  assert.equal(getResendCooldownRemaining(Date.now() - 65_000, Date.now(), 60), 0);
  assert.equal(isEmailRateLimitError({ status: 429 }), true);
  assert.ok(formatAuthErrorMessage({ code: 'user_already_exists' }).toLowerCase().includes('already registered'));
  assert.ok(formatAuthErrorMessage({ code: 'email_not_confirmed' }).toLowerCase().includes('not confirmed'));
});

test('RationAI authoritative DB context ignores forged client data and strips PII', () => {
  const context = buildAuthoritativeContextFromDb({
    authUser: { id: 'uid-a', fullName: 'Arjun Mehta' },
    profileRow: {
      id: 'uid-a',
      full_name: 'Arjun Mehta',
      email: 'arjun@secret.com',
      mobile_no: '+91 9999999999',
      height_cm: 180,
      current_weight_kg: 82,
      target_weight_kg: 76,
      goal_directive: 'LEAN_CUT',
      activity_level: 'active',
      dietary_preference: 'pure_veg',
    },
    weightLogs: [
      { log_date: '2026-12-01', scale_weight_kg: 83 },
      { log_date: '2026-12-08', scale_weight_kg: 82 },
    ],
    todayMenuRows: [
      { meal_slot: 'Lunch', food_items: [{ name: 'Soya Curry', protein: 22, carbs: 12, fats: 4, fiber: 6, calories: 172 }] },
    ],
    allMenuRows: [
      { day_of_week: 'Monday', meal_slot: 'Lunch', food_items: [{ name: 'Soya Curry', protein: 22, carbs: 12, fats: 4, fiber: 6, calories: 172 }] },
      { day_of_week: 'Tuesday', meal_slot: 'Dinner', food_items: [{ name: 'Paneer Sabzi', protein: 14, carbs: 8, fats: 16, fiber: 2, calories: 232 }] },
    ],
    inventoryRows: [
      { item_id: 'oats', item_name: 'Rolled Oats', is_in_stock: true },
      { item_id: 'almonds', item_name: 'Almonds', is_in_stock: false },
    ],
    preferenceRows: [
      {
        preference_key: 'custom_workout_routine',
        preference_value: [
          { day: 'Monday', name: 'Upper Power', focus: 'Chest & Back', isRest: false, exercises: [{ name: 'Bench Press', sets: '4', reps: '6' }] },
          { day: 'Sunday', tabLabel: 'Rest Day', isRest: true },
        ],
      },
    ],
    customExerciseRows: [{ name: 'Paused Squat', muscle_group: 'Quads' }],
    todayWeekday: 'Monday',
    clientHints: {
      profile: { firstName: 'Cadet Rex', weightKg: 999 },
    },
  });

  assert.equal(context.profile.firstName, 'Arjun');
  assert.equal(context.profile.weightKg, 82);
  assert.equal(context.profile.goal, 'cut');
  assert.ok(Array.isArray(context.profile.missingFields) && context.profile.missingFields.some((f) => f.includes('age')));
  assert.equal(context.profile.email, undefined);
  assert.equal(context.profile.mobile_no, undefined);
  assert.equal(context.todayNutrition.proteinG, 22);
  assert.equal(context.todayNutrition.carbsG, 12);
  assert.equal(context.todayNutrition.fatsG, 4);
  assert.equal(context.todayNutrition.fiberG, 6);
  assert.equal(context.todayNutrition.weeklyMenuSummary.length, 2);
  assert.deepEqual(context.hostel.inStockItems, ['Rolled Oats']);
  assert.equal(context.hostel.outOfStockCount, 1);
  assert.equal(context.workout.todaySplitName, 'Upper Power');
  assert.equal(context.workout.weeklySplit.length, 2);
  assert.equal(context.bodyComposition.weighInCount, 2);
  assert.equal(context.bodyComposition.totalChangeKg, -1);
  assert.equal(context.bodyComposition.previousWeighIn.weightKg, 83);
  assert.equal(context.bodyComposition.hasValidTrend, true);
  assert.equal(context.bodyComposition.recentCheckpoints.length, 2);

  const sysPrompt = buildSystemInstruction(context);
  assert.ok(sysPrompt.includes('Hinglish') && sysPrompt.includes('never behave like a fixed FAQ template') || sysPrompt.includes('Hinglish'));
  assert.ok(sysPrompt.includes('Arjun'));

  const msgCheck = sanitizeMessages([
    { role: 'user', text: 'How much protein do I need?' },
    { role: 'assistant', text: 'Aim for ~164g protein.' },
    { role: 'user', text: 'What foods can help me reach that?' },
  ]);
  assert.equal(msgCheck.ok, true);
  assert.equal(msgCheck.messages.length, 3);

  assert.equal(mapGeminiError(504, '').code, 'TIMEOUT');
  assert.equal(mapGeminiError(429, '').code, 'QUOTA_EXCEEDED');

  const store = new Map();
  assert.equal(checkRateLimit('user:1', 1000, store, 2, 10).allowed, true);
  assert.equal(checkRateLimit('user:1', 2000, store, 2, 10).allowed, true);
  assert.equal(checkRateLimit('user:1', 3000, store, 2, 10).allowed, false);
});

test('deriveTodayWorkoutFromSchedule handles active split and rest days', () => {
  const schedule = [
    { day: 'Monday', name: 'Push Power', exercises: [{ name: 'Bench' }], isRest: false },
    { day: 'Sunday', tabLabel: 'Rest / Recovery', exercises: [], isRest: true },
  ];
  assert.deepEqual(deriveTodayWorkoutFromSchedule(schedule, 'Monday'), { label: 'Push Power', exerciseCount: 1 });
  assert.deepEqual(deriveTodayWorkoutFromSchedule(schedule, 'Sunday'), { label: 'Recovery Day', exerciseCount: 0 });
});

test('RationAI 2.0 validators, macro/age override, pending action lifecycle, and two-step delete isolation', async () => {
  // Custom age & calorie override in calculateDynamicMacros
  const customMacro = calculateDynamicMacros({
    weightKg: 70,
    heightCm: 175,
    age: 19,
    goal: 'bulk',
    activityLevel: 'moderate',
    calorieTargetOverride: 2800,
  });
  assert.equal(customMacro.calories, 2800);
  assert.equal(customMacro.isCustomCalorieTarget, true);

  // Input validators
  assert.equal(validateProfileFields({ age: 5 }).ok, false);
  assert.equal(validateProfileFields({ age: 19, height_cm: 175 }).ok, true);
  assert.equal(validateWeightLogArgs({ weight_kg: 12 }, '2026-12-09').ok, false);
  assert.equal(validateWeightLogArgs({ weight_kg: 60 }, '2026-12-09').ok, true);
  assert.equal(normalizeReminderTime('6:30 PM'), '18:30');
  assert.equal(normalizeReminderTime('99:99'), null);
  assert.equal(parseConfirmationIntent('Haan kar do!'), 'confirm');
  assert.equal(parseConfirmationIntent('Mat karo'), 'cancel');
  assert.equal(parseConfirmationIntent('Mera weight 60 kg hai'), null);

  const eggs = resolveFoodItemPayload({ food_name: 'Boiled Egg', quantity: 3 });
  assert.equal(eggs.ok, true);
  assert.equal(eggs.item.protein, 18);
  assert.equal(eggs.item.calories, 216);

  // Stateful mock RLS-enforced Supabase client scoped strictly to callerUid
  const tables = {
    profiles: [{ id: 'user-a', full_name: 'Arjun', age: null, height_cm: 175, current_weight_kg: 62, target_weight_kg: 65, goal_directive: 'MASS_BULK' },
               { id: 'user-b', full_name: 'Vikram', age: 25, height_cm: 180, current_weight_kg: 80, target_weight_kg: 75, goal_directive: 'LEAN_CUT' }],
    weight_logs: [{ id: 'wl-b1', user_id: 'user-b', log_date: '2026-12-08', scale_weight_kg: 80 }],
    user_mess_menus: [],
    user_inventory: [],
    user_preferences: [],
    user_custom_exercises: [],
  };

  function makeMockClient(callerUid) {
    return {
      from(table) {
        const filters = [];
        let op = 'select';
        let payload = null;
        let conflictKeys = [];
        const applyFilters = (rows) => rows.filter((r) => filters.every(([k, v]) => r[k] === v));
        const api = {
          select() { return api; },
          eq(k, v) { filters.push([k, v]); return api; },
          gte() { return api; },
          order() { return api; },
          limit() { return api; },
          upsert(row, opts = {}) {
            op = 'upsert';
            payload = row;
            conflictKeys = (opts.onConflict || '').split(',').map((s) => s.trim()).filter(Boolean);
            return api;
          },
          delete() { op = 'delete'; return api; },
          async maybeSingle() {
            const r = await exec();
            return { data: Array.isArray(r.data) ? (r.data[0] || null) : r.data, error: r.error };
          },
          then(resolve, reject) { return exec().then(resolve, reject); },
        };
        async function exec() {
          // Enforce simulated RLS: row owner must match callerUid
          const ownerCol = table === 'profiles' ? 'id' : 'user_id';
          if (op === 'select') {
            const matched = applyFilters(tables[table]).filter((r) => r[ownerCol] === callerUid);
            return { data: matched, error: null };
          }
          if (op === 'upsert') {
            if (payload[ownerCol] !== callerUid) {
              return { data: null, error: { message: 'RLS policy violation' } };
            }
            const idx = tables[table].findIndex((r) => conflictKeys.every((k) => r[k] === payload[k]));
            const nextRow = idx >= 0 ? { ...tables[table][idx], ...payload } : { id: `${table}_${Date.now()}_${Math.random()}`, ...payload };
            if (idx >= 0) tables[table][idx] = nextRow;
            else tables[table].push(nextRow);
            return { data: nextRow, error: null };
          }
          if (op === 'delete') {
            const removed = [];
            tables[table] = tables[table].filter((r) => {
              const hit = filters.every(([k, v]) => r[k] === v) && r[ownerCol] === callerUid;
              if (hit) removed.push(r);
              return !hit;
            });
            return { data: removed, error: null };
          }
          return { data: null, error: null };
        }
        return api;
      },
    };
  }

  const ctxA = {
    dbClient: makeMockClient('user-a'),
    userId: 'user-a',
    todayWeekday: 'Wednesday',
    todayDate: '2026-12-09',
    mutatedModules: new Set(),
    actionLogs: [],
    stagedPendingAction: null,
  };

  // Reject arbitrary / forbidden tool
  const badTool = await dispatchRationAITool('execute_raw_sql', { sql: 'DROP TABLE profiles' }, ctxA);
  assert.equal(badTool.ok, false);
  assert.equal(badTool.code, 'FORBIDDEN_TOOL');

  // Update profile age -> persisted strictly for user-a, user-b untouched
  const ageRes = await dispatchRationAITool('upsert_profile_fields', { age: 19 }, ctxA);
  assert.equal(ageRes.ok, true);
  assert.equal(tables.profiles.find((p) => p.id === 'user-a').age, 19);
  assert.equal(tables.profiles.find((p) => p.id === 'user-b').age, 25);

  // Stage pending weight log -> confirm -> verify saved & pending cleared -> duplicate confirm fails
  const staged = await dispatchRationAITool('propose_pending_action', {
    action_name: 'create_weight_log',
    payload: { weight_kg: 60 },
    summary: 'Save 60 kg weight log for 2026-12-09',
  }, ctxA);
  assert.equal(staged.ok, true);
  assert.equal(staged.requiresConfirmation, true);
  assert.ok(ctxA.stagedPendingAction);

  const confirmed = await executePendingAction(ctxA, ctxA.stagedPendingAction);
  assert.equal(confirmed.ok, true);
  assert.equal(tables.weight_logs.some((w) => w.user_id === 'user-a' && w.scale_weight_kg === 60), true);
  assert.equal(tables.profiles.find((p) => p.id === 'user-a').current_weight_kg, 60);

  // Expired pending action is rejected safely
  const expiredRes = await executePendingAction(ctxA, {
    ...staged.pendingAction,
    expiresAtIso: new Date(Date.now() - 1000).toISOString(),
  });
  assert.equal(expiredRes.ok, false);
  assert.equal(expiredRes.code, 'EXPIRED_PENDING_ACTION');

  // Cross-user delete attempt: User A tries to delete User B's weight log -> blocked!
  const crossDel = await dispatchRationAITool('request_delete_record', { target_type: 'weight_log', identifier: '2026-12-08' }, ctxA);
  assert.equal(crossDel.ok, false);
  assert.equal(crossDel.code, 'NOT_FOUND');
  assert.equal(tables.weight_logs.some((w) => w.id === 'wl-b1'), true);

  // Two-step delete on User A's own record: stage first (still exists), then confirm (deleted)
  const delStage = await dispatchRationAITool('request_delete_record', { target_type: 'weight_log', identifier: '2026-12-09' }, ctxA);
  assert.equal(delStage.ok, true);
  assert.equal(delStage.requiresConfirmation, true);
  assert.equal(tables.weight_logs.some((w) => w.user_id === 'user-a' && w.log_date === '2026-12-09'), true);
  const delExec = await executePendingAction(ctxA, delStage.pendingAction);
  assert.equal(delExec.ok, true);
  assert.equal(tables.weight_logs.some((w) => w.user_id === 'user-a' && w.log_date === '2026-12-09'), false);

  // Update workout schedule fallback keeps default Monday exercises & supports replace + duplicate guard
  const repRes = await dispatchRationAITool('update_workout_schedule', {
    action: 'replace_exercise',
    day: 'Monday',
    old_exercise_name: 'Barbell Bench Press',
    exercise_name: 'Dumbbell Bench Press',
  }, ctxA);
  assert.equal(repRes.ok, true);
  assert.equal(repRes.data.exercises.length, 5);
  assert.equal(repRes.data.exercises[0].name, 'Dumbbell Bench Press');

  const dupExRes = await dispatchRationAITool('update_workout_schedule', {
    action: 'add_exercise',
    day: 'Monday',
    exercise_name: 'Dumbbell Bench Press',
  }, ctxA);
  assert.equal(dupExRes.ok, false);
  assert.equal(dupExRes.code, 'DUPLICATE_ITEM');

  assert.equal(isPendingActionExpired(null), true);
});
