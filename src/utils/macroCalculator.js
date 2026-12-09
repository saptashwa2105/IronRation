/**
 * IronRation Tactical Macro & Calibration Engine
 * Based on Mifflin-St Jeor equation and sports nutrition standards for student athletes.
 */

export function calculateBMR(weightKg, heightCm, age = 20, gender = 'male') {
  if (gender === 'female') {
    return Math.round(10 * weightKg + 6.25 * heightCm - 5 * age - 161);
  }
  return Math.round(10 * weightKg + 6.25 * heightCm - 5 * age + 5);
}

export function calculateBMI(weightKg, heightCm) {
  const w = Number(weightKg);
  const h = Number(heightCm);
  if (!weightKg || !heightCm || !isFinite(w) || !isFinite(h) || w <= 0 || h <= 0) {
    return null;
  }
  const heightM = h / 100;
  return Number((w / (heightM * heightM)).toFixed(1));
}

export function getBMICategory(bmi) {
  if (bmi === null || bmi === undefined || isNaN(Number(bmi)) || Number(bmi) <= 0) {
    return { label: 'Calibration Needed', color: 'text-secondary', bg: 'bg-surface-container' };
  }
  if (bmi < 18.5) return { label: 'Underweight / Lean', color: 'text-tertiary', bg: 'bg-tertiary-fixed' };
  if (bmi < 25.0) return { label: 'Optimal Athletic Range', color: 'text-primary', bg: 'bg-secondary-container' };
  if (bmi < 30.0) return { label: 'Overweight / Hypertrophy Heavy', color: 'text-tertiary', bg: 'bg-tertiary-fixed' };
  return { label: 'High Mass Category', color: 'text-error', bg: 'bg-error-container' };
}

export const ACTIVITY_LEVEL_OPTIONS = [
  { key: 'sedentary', label: 'Sedentary (Desk / Minimal)', multiplier: 1.2 },
  { key: 'light', label: 'Lightly Active (1-2x/wk)', multiplier: 1.375 },
  { key: 'moderate', label: 'Moderate Lifter (3-5x/wk)', multiplier: 1.45 },
  { key: 'active', label: 'High Volume (6x/wk)', multiplier: 1.65 },
  { key: 'athlete', label: 'Two-a-Day / Athlete', multiplier: 1.85 },
];

export function resolveActivityMultiplier(activityLevel) {
  if (typeof activityLevel === 'number' && Number.isFinite(activityLevel) && activityLevel > 1) {
    return activityLevel;
  }
  if (typeof activityLevel === 'string') {
    const found = ACTIVITY_LEVEL_OPTIONS.find((opt) => opt.key === activityLevel.trim().toLowerCase());
    if (found) return found.multiplier;
    const parsed = Number(activityLevel);
    if (Number.isFinite(parsed) && parsed > 1) return parsed;
  }
  return 1.45;
}

export function calculateDynamicMacros({
  weightKg = null,
  heightCm = null,
  age = null,
  goal = null, // 'cut' | 'bulk' | null
  activityLevel = 1.45, // Moderate student lifter
  calorieTargetOverride = null,
} = {}) {
  const w = Number(weightKg);
  const h = Number(heightCm);
  const parsedAge = age !== null && age !== undefined && age !== '' ? Number(age) : 20;
  const resolvedAge = Number.isFinite(parsedAge) && parsedAge >= 13 && parsedAge <= 100 ? Math.round(parsedAge) : 20;
  const parsedCalOverride =
    calorieTargetOverride !== null && calorieTargetOverride !== undefined && calorieTargetOverride !== ''
      ? Number(calorieTargetOverride)
      : null;
  const customCalories =
    parsedCalOverride !== null && Number.isFinite(parsedCalOverride) && parsedCalOverride >= 1000 && parsedCalOverride <= 7000
      ? Math.round(parsedCalOverride)
      : null;
  const hasGoal = goal === 'cut' || goal === 'bulk';
  const resolvedActivity = resolveActivityMultiplier(activityLevel);

  if (!weightKg || !heightCm || !isFinite(w) || !isFinite(h) || w <= 0 || h <= 0 || !hasGoal) {
    return {
      isCalibrated: false,
      bmr: null,
      tdee: null,
      calories: customCalories,
      protein: null,
      carbs: null,
      fats: null,
      fiber: null,
      isCustomCalorieTarget: customCalories !== null,
    };
  }

  const bmr = calculateBMR(w, h, resolvedAge);
  const tdee = Math.round(bmr * resolvedActivity);

  let targetCalories;
  let targetProtein;
  let targetFats;
  let targetCarbs;
  let targetFiber;

  if (goal === 'cut') {
    // Lean Cut: 400-500 kcal deficit, high protein (2.0g/kg) to protect muscle mass
    targetCalories = customCalories !== null ? customCalories : Math.max(1500, tdee - 450);
    targetProtein = Math.round(w * 2.0); // 2.0g per kg
    targetFats = Math.round(w * 0.8);    // 0.8g per kg
    const fatCalories = targetFats * 9;
    const proteinCalories = targetProtein * 4;
    const remainingCalories = Math.max(0, targetCalories - (fatCalories + proteinCalories));
    targetCarbs = Math.round(remainingCalories / 4);
    targetFiber = Math.max(28, Math.round((targetCalories / 1000) * 14));
  } else {
    // Mass Bulk: 350 kcal surplus, 1.8g/kg protein, high complex carbs
    targetCalories = customCalories !== null ? customCalories : tdee + 350;
    targetProtein = Math.round(w * 1.8); // 1.8g per kg
    targetFats = Math.round(w * 0.9);    // 0.9g per kg
    const fatCalories = targetFats * 9;
    const proteinCalories = targetProtein * 4;
    const remainingCalories = Math.max(0, targetCalories - (fatCalories + proteinCalories));
    targetCarbs = Math.round(remainingCalories / 4);
    targetFiber = Math.max(32, Math.round((targetCalories / 1000) * 14));
  }

  return {
    isCalibrated: true,
    bmr,
    tdee,
    calories: targetCalories,
    protein: targetProtein,
    carbs: targetCarbs,
    fats: targetFats,
    fiber: targetFiber,
    isCustomCalorieTarget: customCalories !== null,
  };
}

/**
 * Compute consistent, rounded daily macro totals across Home, Dining Command, Notifications & RationAI.
 */
export function calculateDailyMenuTotals(dayMeals) {
  if (!dayMeals || typeof dayMeals !== 'object') {
    return { protein: 0, carbs: 0, fats: 0, fiber: 0, calories: 0, itemCount: 0 };
  }

  let totalP = 0;
  let totalC = 0;
  let totalF = 0;
  let totalFib = 0;
  let totalCal = 0;
  let itemCount = 0;

  Object.values(dayMeals).forEach((mealItems) => {
    if (!Array.isArray(mealItems)) return;
    mealItems.forEach((item) => {
      if (!item || typeof item !== 'object') return;
      const p = Math.max(0, Number(item.protein) || 0);
      const c = Math.max(0, Number(item.carbs) || 0);
      const f = Math.max(0, Number(item.fats) || 0);
      const fib = Math.max(0, Number(item.fiber) || 0);
      const hasExplicitCal = item.calories !== undefined && item.calories !== null && item.calories !== '' && Number.isFinite(Number(item.calories));
      const cal = hasExplicitCal ? Math.max(0, Number(item.calories)) : Math.round(p * 4 + c * 4 + f * 9);

      totalP += p;
      totalC += c;
      totalF += f;
      totalFib += fib;
      totalCal += cal;
      itemCount += 1;
    });
  });

  return {
    protein: Math.round(totalP),
    carbs: Math.round(totalC),
    fats: Math.round(totalF),
    fiber: Math.round(totalFib),
    calories: Math.round(totalCal),
    itemCount,
  };
}
