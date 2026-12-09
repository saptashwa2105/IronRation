import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Link } from 'react-router-dom';
import {
  Utensils,
  Camera,
  Plus,
  Sparkles,
  RotateCcw,
  Flame,
  AlertTriangle,
  CheckCircle2,
  ChevronRight,
  ChevronDown,
  Info,
  Trash2,
  ArrowRight,
  Search,
  Filter,
  Leaf,
  Scale,
  FileDown,
  Share2,
  Check,
  Settings2,
  X
} from 'lucide-react';
import { FOOD_DATABASE_CATALOG, STANDARD_HOSTEL_WEEKLY_PRESET } from '../data/messMenuPresets';
import { calculateDynamicMacros, calculateDailyMenuTotals } from '../utils/macroCalculator';
import OCRScannerModal from '../components/OCRScannerModal';
import { exportToPdf, copyDailyRationWhatsApp } from '../utils/exportUtils';
import {
  syncProfile,
  getUserScopeKey,
  fetchUserPreference,
  syncUserPreference,
  isGuestProfile,
} from '../lib/supabase';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';

const DAYS = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday'];
const MEALS = ['Breakfast', 'Lunch', 'Snacks', 'Dinner'];
const LEGACY_PURE_VEG_PREFIX = 'Pure Veg: Soya / Paneer Ration (replaces ';

const isNonVegDish = (dish) => {
  if (!dish || typeof dish !== 'object') return false;
  if (dish.isVeg === false || dish.isEgg === true) return true;
  if (dish.isVeg === true) return false;
  return /\b(eggs?|chicken|mutton|fish|meat|omelette)\b/i.test(dish.name || '');
};

const isConvertedPureVegDish = (dish) => {
  if (!dish || typeof dish !== 'object') return false;
  return Boolean(
    dish.convertedFromNonVeg ||
    dish.originalDish ||
    (typeof dish.name === 'string' && dish.name.startsWith(LEGACY_PURE_VEG_PREFIX))
  );
};

const restoreNonVegDish = (dish, day, meal) => {
  if (dish?.originalDish && typeof dish.originalDish === 'object' && dish.originalDish.name) {
    return { ...dish.originalDish };
  }

  // Fallback for legacy converted entries created before originalDish metadata was stored
  const rawName = typeof dish?.name === 'string' ? dish.name : '';
  const replacedPrefix = rawName.startsWith(LEGACY_PURE_VEG_PREFIX)
    ? rawName.slice(LEGACY_PURE_VEG_PREFIX.length).replace(/\.\.\.\)$/, '').trim().toLowerCase()
    : '';

  if (replacedPrefix) {
    const slotCandidates = STANDARD_HOSTEL_WEEKLY_PRESET[day]?.[meal] || [];
    const slotMatch = slotCandidates.find(
      item => isNonVegDish(item) && item.name.toLowerCase().startsWith(replacedPrefix)
    );
    if (slotMatch) return { ...slotMatch };

    for (const presetDay of Object.values(STANDARD_HOSTEL_WEEKLY_PRESET)) {
      for (const presetMealItems of Object.values(presetDay)) {
        const presetMatch = presetMealItems.find(
          item => isNonVegDish(item) && item.name.toLowerCase().startsWith(replacedPrefix)
        );
        if (presetMatch) return { ...presetMatch };
      }
    }

    const catalogMatch = FOOD_DATABASE_CATALOG.find(
      item => isNonVegDish(item) && item.name.toLowerCase().startsWith(replacedPrefix)
    );
    if (catalogMatch) return { ...catalogMatch };
  }

  const fallbackName = replacedPrefix
    ? `${replacedPrefix.charAt(0).toUpperCase()}${replacedPrefix.slice(1)}`
    : 'Restored Non-Veg Item';

  return {
    name: fallbackName,
    protein: dish?.protein || 14,
    carbs: dish?.carbs || 4,
    fats: dish?.fats || 10,
    calories: dish?.calories || 162,
    fiber: dish?.fiber ?? 0,
    isVeg: false,
    ...(/\b(egg|omelette)\b/i.test(fallbackName) ? { isEgg: true } : {})
  };
};

export default function MessMenuPage({
  user,
  setUser,
  updateProfile,
  macroTargets,
  calorieTargetOverride = null,
  weeklyMenu,
  setWeeklyMenu
}) {
  const [isOcrOpen, setIsOcrOpen] = useState(false);
  const [selectedDayTab, setSelectedDayTab] = useState('Monday');
  const [isExportingPdf, setIsExportingPdf] = useState(false);
  const [copiedWhatsApp, setCopiedWhatsApp] = useState(false);
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [showPresetConfirm, setShowPresetConfirm] = useState(false);

  // Primary Goal & Dietary Filter State (User-Scoped, synced to DB + localStorage)
  const activeGoal = user?.goal === 'cut' || user?.goal === 'bulk' ? user.goal : null;
  const dietaryStorageKey = getUserScopeKey('ironration_dietary_filter', user);
  const [dietaryFilter, setDietaryFilter] = useState(() => {
    if (user?.dietaryPreference === 'pure_veg') return 'pure_veg';
    try {
      const saved = localStorage.getItem(dietaryStorageKey);
      return saved === 'pure_veg' ? 'pure_veg' : 'all';
    } catch {
      return 'all';
    }
  }); // 'all' | 'pure_veg'

  useEffect(() => {
    let isMounted = true;
    const localVal = (() => {
      if (user?.dietaryPreference === 'pure_veg' || user?.dietaryPreference === 'all') {
        return user.dietaryPreference;
      }
      try {
        const raw = localStorage.getItem(dietaryStorageKey);
        if (!raw) return 'all';
        return raw === 'pure_veg' || raw === '"pure_veg"' ? 'pure_veg' : 'all';
      } catch {
        return 'all';
      }
    })();
    setDietaryFilter(localVal);

    async function loadRemoteDietaryPref() {
      if (!user || isGuestProfile(user)) return;
      const remotePref = await fetchUserPreference('dietary_filter', null, user, 'ironration_dietary_filter');
      if (!isMounted) return;
      if (remotePref === 'pure_veg' || remotePref === 'all') {
        setDietaryFilter(remotePref);
      } else if (user?.dietaryPreference === 'pure_veg' || user?.dietaryPreference === 'all') {
        setDietaryFilter(user.dietaryPreference);
      }
    }
    loadRemoteDietaryPref();

    return () => {
      isMounted = false;
    };
  }, [dietaryStorageKey, user?.id, user?.dietaryPreference]);

  const handleDietaryFilterChange = async (nextFilter) => {
    const normalized = nextFilter === 'pure_veg' ? 'pure_veg' : 'all';
    setDietaryFilter(normalized);
    try {
      localStorage.setItem(dietaryStorageKey, normalized);
    } catch {
      // Ignore storage quota / privacy mode errors
    }
    if (user) {
      syncUserPreference('dietary_filter', normalized, user, 'ironration_dietary_filter');
      if (updateProfile) {
        try {
          await updateProfile({ dietaryPreference: normalized });
        } catch { }
      }
    }
    if (normalized === 'all' && hasConvertedVegInMenu) {
      handleConvertToNonVeg();
    }
  };

  // Manual Food Modal State
  const [isManualModalOpen, setIsManualModalOpen] = useState(false);
  const {
    dialogRef: manualFoodDialogRef,
    handleBackdropClick: handleManualFoodBackdropClick
  } = useAccessibleDialog({
    isOpen: isManualModalOpen,
    onClose: () => setIsManualModalOpen(false)
  });
  const [activeSlotTarget, setActiveSlotTarget] = useState({ day: 'Monday', meal: 'Lunch' });
  const [foodSearchQuery, setFoodSearchQuery] = useState('');
  const [customFoodName, setCustomFoodName] = useState('');
  const [customProtein, setCustomProtein] = useState('10');
  const [customCarbs, setCustomCarbs] = useState('20');
  const [customFats, setCustomFats] = useState('5');
  const [customFiber, setCustomFiber] = useState('3');
  const [customIsVeg, setCustomIsVeg] = useState(true);

  // Switch Goal Handler (Updates user state globally & syncs cleanly outside updater)
  const handleGoalChange = async (newGoal) => {
    if (updateProfile) {
      try {
        await updateProfile({ goal: newGoal });
      } catch (err) {
        console.warn('[MessMenu] Goal update warning:', err);
      }
      return;
    }
    if (setUser) {
      const updated = { ...(user || {}), goal: newGoal };
      setUser(updated);
      syncProfile(updated);
    }
  };

  // Convert non-veg/egg items to pure-veg alternatives in the active weekly menu
  const handleConvertToPureVeg = () => {
    setWeeklyMenu(prev => {
      const updated = JSON.parse(JSON.stringify(prev));
      DAYS.forEach(day => {
        MEALS.forEach(meal => {
          if (Array.isArray(updated[day]?.[meal])) {
            updated[day][meal] = updated[day][meal].map(dish => {
              if (isNonVegDish(dish)) {
                const { originalDish: _ignored, convertedFromNonVeg: _ignoredFlag, ...cleanOriginal } = dish;
                return {
                  name: `${LEGACY_PURE_VEG_PREFIX}${dish.name.slice(0, 15)}...)`,
                  protein: dish.protein || 14,
                  carbs: dish.carbs || 8,
                  fats: dish.fats || 10,
                  calories: dish.calories || 180,
                  fiber: dish.fiber || 4,
                  isVeg: true,
                  convertedFromNonVeg: true,
                  originalDish: cleanOriginal
                };
              }
              return dish;
            });
          }
        });
      });
      return updated;
    });
  };

  // Restore previously converted pure-veg replacements back to their non-veg items
  const handleConvertToNonVeg = () => {
    setWeeklyMenu(prev => {
      const updated = JSON.parse(JSON.stringify(prev));
      DAYS.forEach(day => {
        MEALS.forEach(meal => {
          const mealItems = updated[day]?.[meal];
          if (Array.isArray(mealItems)) {
            const nonConvertedKeys = new Set(
              mealItems
                .filter(d => !isConvertedPureVegDish(d))
                .map(d => `${(d.name || '').trim().toLowerCase()}::${Number(d.calories || 0)}`)
            );
            const restoredKeys = new Set();
            const nextMealItems = [];

            mealItems.forEach(dish => {
              if (isConvertedPureVegDish(dish)) {
                const restored = restoreNonVegDish(dish, day, meal);
                const key = `${(restored.name || '').trim().toLowerCase()}::${Number(restored.calories || 0)}`;
                if (!nonConvertedKeys.has(key) && !restoredKeys.has(key)) {
                  restoredKeys.add(key);
                  nextMealItems.push(restored);
                }
              } else {
                nextMealItems.push(dish);
              }
            });

            updated[day][meal] = nextMealItems;
          }
        });
      });
      return updated;
    });
  };

  // Compute daily totals for a specific day using shared macro engine
  const calculateDayTotals = (dayName) => {
    const dayData = weeklyMenu[dayName] || {};
    return calculateDailyMenuTotals(dayData);
  };

  const currentDayTotals = calculateDayTotals(selectedDayTab);
  const userWeight = user?.weight != null && Number(user.weight) > 0 ? Number(user.weight) : null;
  const userHeight = user?.height != null && Number(user.height) > 0 ? Number(user.height) : null;

  // Dynamic Macro Targets based on activeGoal & current weight/height (nulls when uncalibrated)
  const liveMacros = calculateDynamicMacros({
    weightKg: userWeight,
    heightCm: userHeight,
    age: user?.age ?? null,
    goal: activeGoal,
    activityLevel: user?.activityLevel ?? 1.45,
    calorieTargetOverride,
  });

  const isMacrosCalibrated = liveMacros.isCalibrated;
  const targetProtein = liveMacros.protein;
  const targetCalories = liveMacros.calories;
  const targetCarbs = liveMacros.carbs;
  const targetFats = liveMacros.fats;
  const targetFiber = liveMacros.fiber;

  const proteinGap = targetProtein !== null ? Math.max(0, targetProtein - currentDayTotals.protein) : null;
  const calorieGap = targetCalories !== null ? targetCalories - currentDayTotals.calories : null;

  // Check if weekly schedule contains non-veg items or converted pure-veg items
  const allWeeklyDishes = DAYS.flatMap(day => Object.values(weeklyMenu[day] || {}).flat());
  const hasNonVegInMenu = allWeeklyDishes.some(isNonVegDish);
  const hasConvertedVegInMenu = allWeeklyDishes.some(isConvertedPureVegDish);

  // Check if weeklyMenu contains any existing dishes before loading preset
  const hasExistingMeals = Object.values(weeklyMenu || {}).some(dayObj =>
    Object.values(dayObj || {}).some(items => Array.isArray(items) && items.length > 0)
  );

  const handlePresetTrigger = () => {
    if (hasExistingMeals) {
      setShowPresetConfirm(true);
    } else {
      setWeeklyMenu(STANDARD_HOSTEL_WEEKLY_PRESET);
    }
  };

  const handleConfirmPresetLoad = () => {
    setWeeklyMenu(STANDARD_HOSTEL_WEEKLY_PRESET);
    setShowPresetConfirm(false);
  };

  // Handle OCR scan population
  const handleApplyScan = (day, meal, dishes) => {
    setWeeklyMenu(prev => {
      const dayMeals = prev[day] || {};
      const existingItems = dayMeals[meal] || [];
      return {
        ...prev,
        [day]: {
          ...dayMeals,
          [meal]: [...existingItems, ...dishes]
        }
      };
    });
  };

  // Manual Item Operations
  const openAddModal = (day, meal) => {
    setActiveSlotTarget({ day, meal });
    setFoodSearchQuery('');
    setIsManualModalOpen(true);
  };

  const handleAddCatalogItem = (item) => {
    setWeeklyMenu(prev => {
      const dayMeals = prev[activeSlotTarget.day] || {};
      const existing = dayMeals[activeSlotTarget.meal] || [];
      return {
        ...prev,
        [activeSlotTarget.day]: {
          ...dayMeals,
          [activeSlotTarget.meal]: [...existing, item]
        }
      };
    });
    setIsManualModalOpen(false);
  };

  const handleAddCustomItem = (e) => {
    e.preventDefault();
    const trimmedName = customFoodName.trim();
    if (!trimmedName) return;

    const p = Math.max(0, Number(customProtein) || 0);
    const c = Math.max(0, Number(customCarbs) || 0);
    const f = Math.max(0, Number(customFats) || 0);
    const fib = Math.max(0, Number(customFiber) || 0);
    const cal = Math.round(p * 4 + c * 4 + f * 9);

    const newItem = {
      name: trimmedName,
      protein: p,
      carbs: c,
      fats: f,
      calories: cal,
      fiber: fib,
      isVeg: customIsVeg,
      isCustom: true
    };

    handleAddCatalogItem(newItem);
    setCustomFoodName('');
  };

  const handleDeleteItem = (day, meal, itemIndex) => {
    setWeeklyMenu(prev => {
      const dayMeals = prev[day] || {};
      const items = [...(dayMeals[meal] || [])];
      items.splice(itemIndex, 1);
      return {
        ...prev,
        [day]: {
          ...dayMeals,
          [meal]: items
        }
      };
    });
  };

  // Filter food catalog for manual modal
  const filteredCatalog = FOOD_DATABASE_CATALOG.filter(item => {
    if (dietaryFilter === 'pure_veg' && item.isVeg === false) return false;
    if (foodSearchQuery.trim() === '') return true;
    return item.name.toLowerCase().includes(foodSearchQuery.toLowerCase());
  });

  // PDF & WhatsApp Export Handlers
  const handleExportPdf = async () => {
    setIsExportingPdf(true);
    await exportToPdf('mess-menu-export-card', `IronRation-${selectedDayTab}-Mess-Schedule.pdf`);
    setIsExportingPdf(false);
  };

  const handleShareWhatsApp = async () => {
    const success = await copyDailyRationWhatsApp({
      day: selectedDayTab,
      user,
      todayMeals: weeklyMenu[selectedDayTab] || {},
      todayTotals: currentDayTotals,
      macroTargets
    });
    if (success) {
      setCopiedWhatsApp(true);
      setTimeout(() => setCopiedWhatsApp(false), 3000);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-space-xl py-space-lg space-y-space-xl animate-fade-in overflow-x-hidden w-full">

      {/* 1. Editorial Page Header */}
      <section className="relative surface-hero p-6 sm:p-space-xl overflow-hidden">
        <div className="absolute -right-8 -top-8 opacity-5 pointer-events-none select-none text-on-surface">
          <span className="material-symbols-outlined text-[180px]">restaurant</span>
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-space-lg">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-space-xs px-space-sm py-1 rounded-full bg-secondary-container text-on-secondary-container font-label-caps-sm text-label-caps-sm tracking-wider uppercase select-none">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <span>Dining Command • 7x4 Mess Telemetry</span>
            </div>
            <h1 className="type-page-title">
              Hostel 7x4 Dining Command
            </h1>
            <p className="type-body">
              Log daily campus dining rations, scan mess notice charts with client-side OCR, and reconcile macronutrient deficits for optimal recovery.
            </p>
          </div>

          {/* Target Daily Intake Anchor */}
          <div className="p-4 sm:p-5 surface-charcoal shrink-0 min-w-[235px] space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span className="font-label-caps-sm text-[10px] uppercase tracking-wider text-outline-variant">
                Target Fuel Baseline
              </span>
              <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-fixed font-label-caps-sm text-[9px] uppercase font-bold">
                {activeGoal === 'cut' ? 'Lean Cut' : activeGoal === 'bulk' ? 'Mass Bulk' : 'Goal Unset'}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <span className="type-stat-xl text-inverse-on-surface">{targetCalories !== null ? targetCalories : '--'}</span>
              <span className="font-label-caps-sm text-label-caps-sm uppercase text-outline-variant">
                {targetCalories !== null ? 'kcal / day' : 'calibration pending'}
              </span>
            </div>
            <div className="font-body-sm text-[11px] text-outline-variant tabular-nums">
              {isMacrosCalibrated
                ? `${targetProtein}g P • ${targetCarbs}g C • ${targetFats}g F`
                : 'Set height, weight & goal to calculate'}
            </div>
          </div>
        </div>
      </section>

      {/* 2. Nutrition Overview & Daily Balance Dashboard */}
      <div className="surface-card p-5 sm:p-space-lg space-y-space-md">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-surface-variant pb-4">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-surface-container border border-surface-variant text-primary flex items-center justify-center shrink-0">
              <Flame className="w-5 h-5" />
            </div>
            <div>
              <div className="type-label">
                Daily Nutrition Telemetry // {selectedDayTab.toUpperCase()}
              </div>
              <h2 className="type-section-title mt-0.5">
                {selectedDayTab} Daily Nutrition Balance
              </h2>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="font-label-caps-sm text-label-caps-sm uppercase px-2.5 py-1 bg-secondary-container text-on-secondary-container rounded-lg">
              {activeGoal === 'cut' ? 'Lean Cut • 2.0g/kg' : activeGoal === 'bulk' ? 'Mass Bulk • 1.8g/kg' : 'Calibration Pending'}
            </span>
            <button
              type="button"
              onClick={handleExportPdf}
              disabled={isExportingPdf}
              className="btn-kinetic-secondary py-1.5 px-3 text-xs flex items-center gap-1.5"
              title="Download print-ready A4 poster"
            >
              <FileDown className="w-3.5 h-3.5 text-primary" />
              <span>{isExportingPdf ? 'Generating...' : 'PDF'}</span>
            </button>
            <button
              type="button"
              onClick={handleShareWhatsApp}
              className={`py-1.5 px-3 text-xs flex items-center gap-1.5 ${copiedWhatsApp ? 'btn-kinetic-accent' : 'btn-kinetic-secondary'
                }`}
              title="Copy formatted summary to clipboard for WhatsApp"
            >
              {copiedWhatsApp ? (
                <>
                  <Check className="w-3.5 h-3.5" />
                  <span>Copied!</span>
                </>
              ) : (
                <>
                  <Share2 className="w-3.5 h-3.5 text-primary" />
                  <span>WhatsApp</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* 5-Column Macronutrient Breakdown Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-5 gap-3 tabular-nums">
          {/* Protein Target & Current (Featured Inverse Card) */}
          <div className="p-4 surface-charcoal flex flex-col justify-between">
            <div className="font-label-caps-sm text-[10px] uppercase tracking-wider text-outline-variant">
              Protein Target
            </div>
            <div className="type-stat-lg text-inverse-on-surface mt-1.5">
              {currentDayTotals.protein}g <span className="font-body-sm text-xs text-outline-variant font-normal">/ {targetProtein !== null ? `${targetProtein}g` : '--'}</span>
            </div>
            <div className="w-full h-1.5 bg-surface-container-highest/20 rounded-full mt-2.5 overflow-hidden">
              <div
                className="h-full bg-primary-container rounded-full transition-all duration-300"
                style={{ width: `${targetProtein ? Math.min(100, (currentDayTotals.protein / targetProtein) * 100) : 0}%` }}
              />
            </div>
          </div>

          {/* Calorie Target & Current */}
          <div className="p-4 surface-inset flex flex-col justify-between">
            <div className="type-label">
              Calories
            </div>
            <div className="type-stat-lg text-on-surface mt-1.5">
              {currentDayTotals.calories} <span className="font-body-sm text-xs text-secondary font-normal">/ {targetCalories !== null ? targetCalories : '--'}</span>
            </div>
            <div className="w-full h-1.5 bg-surface-container-high rounded-full mt-2.5 overflow-hidden">
              <div
                className="h-full bg-primary rounded-full transition-all duration-300"
                style={{ width: `${targetCalories ? Math.min(100, (currentDayTotals.calories / targetCalories) * 100) : 0}%` }}
              />
            </div>
          </div>

          {/* Carbs */}
          <div className="p-4 surface-inset flex flex-col justify-between">
            <div className="type-label">
              Carbohydrates
            </div>
            <div className="type-stat-lg text-on-surface mt-1.5">
              {currentDayTotals.carbs}g <span className="font-body-sm text-xs text-secondary font-normal">/ {targetCarbs !== null ? `${targetCarbs}g` : '--'}</span>
            </div>
            <div className="w-full h-1.5 bg-surface-container-high rounded-full mt-2.5 overflow-hidden">
              <div
                className="h-full bg-secondary rounded-full transition-all duration-300"
                style={{ width: `${targetCarbs ? Math.min(100, (currentDayTotals.carbs / targetCarbs) * 100) : 0}%` }}
              />
            </div>
          </div>

          {/* Fats */}
          <div className="p-4 surface-inset flex flex-col justify-between">
            <div className="type-label">
              Fats
            </div>
            <div className="type-stat-lg text-on-surface mt-1.5">
              {currentDayTotals.fats}g <span className="font-body-sm text-xs text-secondary font-normal">/ {targetFats !== null ? `${targetFats}g` : '--'}</span>
            </div>
            <div className="w-full h-1.5 bg-surface-container-high rounded-full mt-2.5 overflow-hidden">
              <div
                className="h-full bg-tertiary rounded-full transition-all duration-300"
                style={{ width: `${targetFats ? Math.min(100, (currentDayTotals.fats / targetFats) * 100) : 0}%` }}
              />
            </div>
          </div>

          {/* Fiber */}
          <div className="col-span-2 sm:col-span-1 p-4 surface-inset flex flex-col justify-between">
            <div className="type-label">
              Fiber
            </div>
            <div className="type-stat-lg text-on-surface mt-1.5">
              {currentDayTotals.fiber}g <span className="font-body-sm text-xs text-secondary font-normal">/ {targetFiber !== null ? `${targetFiber}g` : '--'}</span>
            </div>
            <div className="w-full h-1.5 bg-surface-container-high rounded-full mt-2.5 overflow-hidden">
              <div
                className="h-full bg-primary/80 rounded-full transition-all duration-300"
                style={{ width: `${targetFiber ? Math.min(100, (currentDayTotals.fiber / targetFiber) * 100) : 0}%` }}
              />
            </div>
          </div>
        </div>

        {/* Protein Gap or Target Success Status */}
        {!isMacrosCalibrated ? (
          <div className="p-3.5 bg-surface-container border border-surface-variant rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 font-body-sm text-body-sm text-secondary">
              <Info className="w-4 h-4 text-primary shrink-0" />
              <span>
                <strong>Calibration Required:</strong> Set your height, weight, target weight, and fitness goal on Body Composition to compute daily protein &amp; calorie targets.
              </span>
            </div>
            <Link
              to="/dashboard"
              className="btn-kinetic-secondary py-2 px-3.5 text-xs whitespace-nowrap flex items-center gap-1.5 shrink-0"
            >
              <span>Calibrate Profile</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : proteinGap > 0 ? (
          <div className="p-3.5 bg-tertiary-fixed/50 border border-tertiary-fixed-dim rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 font-body-sm text-body-sm text-on-tertiary-fixed">
              <AlertTriangle className="w-4 h-4 text-tertiary shrink-0" />
              <span>
                <strong>Macro Deficit Alert:</strong> Protein gap of <strong>{proteinGap}g</strong> remaining for {selectedDayTab} to hit daily target.
              </span>
            </div>

            <Link
              to={`/hacks?gap=${proteinGap}`}
              className="btn-kinetic-primary py-2 px-3.5 text-xs whitespace-nowrap flex items-center gap-1.5 shrink-0"
            >
              <Sparkles className="w-3.5 h-3.5 text-primary-container" />
              <span>Fill {proteinGap}g Gap with Hostel Hacks</span>
              <ArrowRight className="w-3.5 h-3.5" />
            </Link>
          </div>
        ) : (
          <div className="p-3.5 bg-primary/15 border border-primary/40 rounded-xl flex items-center gap-2.5 font-body-sm text-body-sm text-on-surface font-semibold">
            <CheckCircle2 className="w-4 h-4 text-primary shrink-0" />
            <span>Target attained! Daily protein requirements ({currentDayTotals.protein}g) fully satisfied for {selectedDayTab}.</span>
          </div>
        )}
      </div>

      {/* 3. Day Schedule Selector (Mon–Sun) */}
      <div className="space-y-3">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <label className="font-label-caps-md text-label-caps-md uppercase tracking-wider text-secondary">
            Weekly Mess Schedule
          </label>
          <div className="font-body-sm text-body-sm text-secondary">
            Selected Day: <strong className="text-on-surface">{selectedDayTab}</strong>
          </div>
        </div>

        <div
          role="tablist"
          aria-label="Select day of the week"
          className="flex items-center gap-2 overflow-x-auto max-w-full pb-1"
        >
          {DAYS.map(day => {
            const isSelected = selectedDayTab === day;
            return (
              <button
                key={day}
                type="button"
                role="tab"
                aria-selected={isSelected}
                aria-controls={`panel-${day}`}
                id={`tab-${day}`}
                onClick={() => setSelectedDayTab(day)}
                className={`px-4 py-2.5 rounded-lg font-label-caps-sm text-label-caps-sm uppercase tracking-wider transition-all whitespace-nowrap select-none border flex items-center gap-2 ${isSelected
                    ? 'bg-inverse-surface text-inverse-on-surface border-inverse-surface ring-2 ring-primary-container shadow-sm'
                    : 'bg-surface-container-lowest text-secondary border-surface-variant hover:border-outline hover:text-on-surface'
                  }`}
              >
                <span>{day}</span>
                {isSelected && (
                  <span className="w-1.5 h-1.5 rounded-full bg-primary-container inline-block" aria-hidden="true" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {/* 4. Selected Day's Four Meal Cards */}
      <div
        id={`panel-${selectedDayTab}`}
        role="tabpanel"
        aria-labelledby={`tab-${selectedDayTab}`}
        className="space-y-space-md"
      >
        <div className="flex items-center justify-between pb-2 border-b border-surface-variant">
          <h3 className="font-headline-md text-headline-md text-on-surface">
            {selectedDayTab} 4-Meal Schedule
          </h3>
          <span className="font-label-caps-sm text-label-caps-sm uppercase tracking-widest text-outline">
            4 SLOTS ACTIVE
          </span>
        </div>

        <div id="mess-menu-export-card" className="grid grid-cols-1 lg:grid-cols-2 gap-space-lg">
          {MEALS.map(mealKey => {
            const items = weeklyMenu[selectedDayTab]?.[mealKey] || [];
            const mealTotals = calculateDailyMenuTotals({ [mealKey]: items });
            const mealP = mealTotals.protein;
            const mealCal = mealTotals.calories;

            return (
              <div
                key={mealKey}
                className="p-5 sm:p-space-lg surface-card-interactive space-y-4 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <span className="font-label-caps-sm text-[11px] uppercase tracking-wider px-2.5 py-1 bg-secondary-container text-on-secondary-container rounded-lg">
                        {mealKey}
                      </span>
                      <span className="font-body-sm text-body-sm text-outline tabular-nums">
                        ({items.length} {items.length === 1 ? 'Item' : 'Items'})
                      </span>
                    </div>

                    <button
                      type="button"
                      onClick={() => openAddModal(selectedDayTab, mealKey)}
                      className="btn-kinetic-secondary py-1.5 px-3 text-[11px] flex items-center gap-1"
                      aria-label={`Add food to ${selectedDayTab} ${mealKey}`}
                    >
                      <Plus className="w-3.5 h-3.5 text-primary" />
                      <span>Add Food</span>
                    </button>
                  </div>

                  {/* Dishes inside this meal */}
                  <div className="divide-y divide-surface-variant border-t border-surface-variant mt-2">
                    {items.length === 0 ? (
                      <div className="mt-3 p-4 rounded-lg border border-dashed border-outline-variant bg-surface-container-low text-center font-body-sm text-body-sm text-outline">
                        No dishes logged for {mealKey}. Click <strong>+ Add Food</strong> or run OCR scanner.
                      </div>
                    ) : (
                      items.map((dish, dIdx) => (
                        <div
                          key={dIdx}
                          className="py-3 flex items-center justify-between gap-3 group"
                        >
                          <div className="space-y-0.5 min-w-0">
                            <div className="font-headline-sm text-body-md font-semibold text-on-surface flex items-center gap-2 flex-wrap">
                              <span className={`w-2 h-2 rounded-full shrink-0 ${dish.isVeg === false ? 'bg-tertiary' : 'bg-primary'}`} aria-hidden="true" />
                              <span className="truncate">{dish.name}</span>
                              {dish.isVeg === false && (
                                <span className="font-label-caps-sm text-[9px] uppercase px-1.5 py-0.5 bg-tertiary-fixed text-on-tertiary-fixed rounded">
                                  Non-Veg/Egg
                                </span>
                              )}
                            </div>
                            <div className="font-body-sm text-[11px] text-secondary tabular-nums">
                              Protein: <strong className="text-primary">{dish.protein}g</strong> • Carbs: {dish.carbs}g • Fat: {dish.fats}g • Fiber: {dish.fiber || 0}g
                            </div>
                          </div>

                          <div className="flex items-center gap-2 shrink-0">
                            <span className="font-label-caps-sm text-[11px] font-semibold text-on-surface bg-surface-container-low px-2.5 py-1 rounded-lg border border-surface-variant tabular-nums">
                              {dish.calories} kcal
                            </span>
                            <button
                              type="button"
                              onClick={() => handleDeleteItem(selectedDayTab, mealKey, dIdx)}
                              className="p-1.5 text-outline hover:text-error hover:bg-error-container/40 rounded-lg transition-colors"
                              title={`Delete ${dish.name}`}
                              aria-label={`Delete ${dish.name} from ${mealKey}`}
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                <div className="pt-3 border-t border-surface-variant flex items-center justify-between tabular-nums">
                  <span className="type-label">Meal Yield</span>
                  <span className="type-stat-md text-primary">
                    <strong>{mealP}g Protein</strong> <span className="font-body-sm text-xs font-normal text-secondary">• {mealCal} kcal</span>
                  </span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* 5. Import Actions & Presets Console */}
      <div className="space-y-3 pt-2">
        <div className="flex items-center justify-between font-label-caps-md text-label-caps-md uppercase tracking-wider text-secondary">
          <span>Import Actions & Presets</span>
          <span className="text-primary font-semibold">Tesseract.js Engine Active</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-12 gap-4">
          {/* Primary Import Action: Scan Mess Notice Chart */}
          <button
            type="button"
            onClick={() => setIsOcrOpen(true)}
            aria-label="Scan mess menu notice with OCR"
            className="md:col-span-6 p-5 sm:p-space-lg rounded-xl bg-inverse-surface text-inverse-on-surface text-left shadow-sm border border-outline/20 hover:border-primary-container transition-all flex flex-col justify-between group"
          >
            <div className="flex items-center justify-between w-full">
              <div className="p-2.5 rounded-lg bg-primary-container/20 border border-primary-container/30 text-primary-container">
                <Camera className="w-6 h-6" />
              </div>
              <span className="font-label-caps-sm text-[10px] px-2.5 py-1 bg-primary-container text-on-primary-fixed rounded-full tracking-wider uppercase font-bold">
                Primary Import • Free OCR
              </span>
            </div>
            <div className="mt-4">
              <h3 className="font-headline-md text-headline-md text-inverse-on-surface group-hover:text-primary-container transition-colors flex items-center gap-2">
                <span>Scan Mess Notice Chart</span>
                <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
              </h3>
              <p className="font-body-sm text-body-sm text-outline-variant mt-1 leading-relaxed">
                Upload or capture a photo of your hostel notice board to auto-populate the 7x4 matrix via in-browser Tesseract.js.
              </p>
            </div>
          </button>

          {/* Secondary Action 1: Custom Slot Adder */}
          <button
            type="button"
            onClick={() => openAddModal(selectedDayTab, 'Lunch')}
            className="md:col-span-3 p-5 rounded-xl bg-surface-container-lowest text-on-surface text-left shadow-sm border border-surface-variant hover:border-primary/50 transition-all flex flex-col justify-between group"
          >
            <div className="flex items-center justify-between w-full">
              <div className="p-2.5 rounded-lg bg-surface-container border border-surface-variant text-primary group-hover:bg-primary-container group-hover:text-on-primary-fixed transition-colors">
                <Plus className="w-5 h-5" />
              </div>
              <span className="font-label-caps-sm text-[10px] uppercase px-2 py-0.5 bg-surface-container text-outline rounded">
                MANUAL
              </span>
            </div>
            <div className="mt-3">
              <h4 className="font-headline-sm text-headline-sm text-on-surface group-hover:text-primary transition-colors">
                Custom Slot Adder
              </h4>
              <p className="font-body-sm text-[12px] text-secondary mt-1 leading-relaxed">
                Search 20+ Indian hostel staples or add custom recipes with precise macros.
              </p>
            </div>
          </button>

          {/* Secondary Action 2: Load Standard Hostel Menu Preset */}
          <button
            type="button"
            onClick={handlePresetTrigger}
            className="md:col-span-3 p-5 rounded-xl bg-surface-container-lowest text-on-surface text-left shadow-sm border border-surface-variant hover:border-tertiary transition-all flex flex-col justify-between group"
          >
            <div className="flex items-center justify-between w-full">
              <div className="p-2.5 rounded-lg bg-surface-container border border-surface-variant text-tertiary group-hover:bg-tertiary-fixed group-hover:text-on-tertiary-fixed transition-colors">
                <RotateCcw className="w-5 h-5" />
              </div>
              <span className="font-label-caps-sm text-[10px] uppercase px-2 py-0.5 bg-surface-container text-outline rounded">
                PRESET
              </span>
            </div>
            <div className="mt-3">
              <h4 className="font-headline-sm text-headline-sm text-on-surface group-hover:text-tertiary transition-colors">
                Load Standard Menu
              </h4>
              <p className="font-body-sm text-[12px] text-secondary mt-1 leading-relaxed">
                Populate realistic 7-day Indian hostel roti, dal, sabzi, paneer, and egg schedule.
              </p>
            </div>
          </button>
        </div>
      </div>

      {/* 6. Nutrition Settings & Calibration Collapsible Card */}
      <div className="bg-surface-container-lowest border border-surface-variant rounded-xl shadow-sm overflow-hidden">
        {/* Collapsible Header */}
        <button
          type="button"
          onClick={() => setIsSettingsOpen(!isSettingsOpen)}
          aria-expanded={isSettingsOpen}
          aria-controls="nutrition-settings-content"
          className="w-full p-4 sm:p-5 flex items-center justify-between text-left hover:bg-surface-container-low transition-colors select-none gap-4"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-surface-container border border-surface-variant text-primary flex items-center justify-center shrink-0">
              <Settings2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-headline-sm text-headline-sm text-on-surface flex flex-wrap items-center gap-2">
                <span>Nutrition Settings & Calibration</span>
                <span className="font-label-caps-sm text-[10px] uppercase text-outline bg-surface-container px-2 py-0.5 rounded border border-surface-variant tabular-nums">
                  {userWeight !== null ? `${userWeight}kg Baseline` : 'Weight Unset'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                <span className="font-label-caps-sm text-[10px] uppercase px-2.5 py-0.5 bg-secondary-container text-on-secondary-container rounded-full">
                  Goal: {activeGoal === 'cut' ? 'Lean Cut (2.0g/kg)' : activeGoal === 'bulk' ? 'Mass Bulk (1.8g/kg)' : 'Not Selected'}
                </span>
                <span className="font-label-caps-sm text-[10px] uppercase px-2.5 py-0.5 bg-surface-container text-secondary rounded-full border border-surface-variant">
                  Protocol: {dietaryFilter === 'pure_veg' ? 'Pure Veg' : 'All (Non-Veg)'}
                </span>
              </div>
            </div>
          </div>

          <div className="btn-kinetic-secondary py-2 px-3.5 flex items-center gap-1.5 shrink-0">
            <span>{isSettingsOpen ? 'Hide' : 'Configure'}</span>
            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isSettingsOpen ? 'rotate-180' : ''}`} />
          </div>
        </button>

        {/* Expandable Content Panel */}
        {isSettingsOpen && (
          <div
            id="nutrition-settings-content"
            className="p-5 sm:p-6 border-t border-surface-variant space-y-5 bg-surface-container-low animate-panel-expand"
          >
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">

              {/* Training Goal Selector */}
              <div className="space-y-2.5">
                <label className="font-label-caps-md text-label-caps-md uppercase tracking-wider text-on-surface flex items-center gap-1.5">
                  <Flame className="w-4 h-4 text-primary" />
                  <span>1. Training Goal Calibration:</span>
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    aria-pressed={activeGoal === 'cut'}
                    onClick={() => handleGoalChange('cut')}
                    className={`p-3.5 rounded-xl text-left border transition-all flex flex-col justify-between ${activeGoal === 'cut'
                        ? 'bg-inverse-surface text-inverse-on-surface border-inverse-surface ring-1 ring-primary-container shadow-sm'
                        : 'bg-surface-container-lowest text-on-surface border-surface-variant hover:border-outline'
                      }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-headline-sm text-body-sm font-bold">Lean Cut</span>
                      <span className={`font-label-caps-sm text-[10px] px-2 py-0.5 rounded-full ${activeGoal === 'cut' ? 'bg-primary-container text-on-primary-fixed font-bold' : 'bg-secondary-container text-on-secondary-container'
                        }`}>
                        2.0g/kg
                      </span>
                    </div>
                    <div className={`font-body-sm text-[11px] mt-1 tabular-nums ${activeGoal === 'cut' ? 'text-outline-variant' : 'text-secondary'}`}>
                      {userWeight !== null ? `High Protein (${Math.round(userWeight * 2.0)}g)` : '2.0g/kg'} • Fat Loss
                    </div>
                  </button>

                  <button
                    type="button"
                    aria-pressed={activeGoal === 'bulk'}
                    onClick={() => handleGoalChange('bulk')}
                    className={`p-3.5 rounded-xl text-left border transition-all flex flex-col justify-between ${activeGoal === 'bulk'
                        ? 'bg-inverse-surface text-inverse-on-surface border-inverse-surface ring-1 ring-primary-container shadow-sm'
                        : 'bg-surface-container-lowest text-on-surface border-surface-variant hover:border-outline'
                      }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-headline-sm text-body-sm font-bold">Mass Bulk</span>
                      <span className={`font-label-caps-sm text-[10px] px-2 py-0.5 rounded-full ${activeGoal === 'bulk' ? 'bg-primary-container text-on-primary-fixed font-bold' : 'bg-tertiary-container text-on-tertiary-container'
                        }`}>
                        1.8g/kg
                      </span>
                    </div>
                    <div className={`font-body-sm text-[11px] mt-1 tabular-nums ${activeGoal === 'bulk' ? 'text-outline-variant' : 'text-secondary'}`}>
                      {userWeight !== null ? `Surplus Energy (${Math.round(userWeight * 1.8)}g)` : '1.8g/kg'} • Growth
                    </div>
                  </button>
                </div>
              </div>

              {/* Dietary Protocol Selector */}
              <div className="space-y-2.5">
                <label className="font-label-caps-md text-label-caps-md uppercase tracking-wider text-on-surface flex items-center gap-1.5">
                  <Leaf className="w-4 h-4 text-primary" />
                  <span>2. Dietary Protocol & Filter:</span>
                </label>
                <div className="grid grid-cols-2 gap-2.5">
                  <button
                    type="button"
                    aria-pressed={dietaryFilter === 'all'}
                    onClick={() => handleDietaryFilterChange('all')}
                    className={`p-3.5 rounded-xl text-left border transition-all flex flex-col justify-between ${dietaryFilter === 'all'
                        ? 'bg-inverse-surface text-inverse-on-surface border-inverse-surface ring-1 ring-primary-container shadow-sm'
                        : 'bg-surface-container-lowest text-on-surface border-surface-variant hover:border-outline'
                      }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-headline-sm text-body-sm font-bold">NON VEG</span>
                      <span className={`font-label-caps-sm text-[10px] px-2 py-0.5 rounded-full ${dietaryFilter === 'all' ? 'bg-primary-container text-on-primary-fixed font-bold' : 'bg-surface-container text-secondary'
                        }`}>
                        Standard
                      </span>
                    </div>
                    <div className={`font-body-sm text-[11px] mt-1 ${dietaryFilter === 'all' ? 'text-outline-variant' : 'text-secondary'}`}>
                      Eggs, Chicken, Dairy, Soya, Paneer
                    </div>
                  </button>

                  <button
                    type="button"
                    aria-pressed={dietaryFilter === 'pure_veg'}
                    onClick={() => handleDietaryFilterChange('pure_veg')}
                    className={`p-3.5 rounded-xl text-left border transition-all flex flex-col justify-between ${dietaryFilter === 'pure_veg'
                        ? 'bg-primary text-on-primary border-primary ring-1 ring-primary-container shadow-sm'
                        : 'bg-surface-container-lowest text-on-surface border-surface-variant hover:border-primary/50'
                      }`}
                  >
                    <div className="flex items-center justify-between w-full">
                      <span className="font-headline-sm text-body-sm font-bold flex items-center gap-1">
                        <Leaf className="w-3.5 h-3.5" />
                        Pure Veg
                      </span>
                      <span className={`font-label-caps-sm text-[10px] px-2 py-0.5 rounded-full ${dietaryFilter === 'pure_veg' ? 'bg-primary-container text-on-primary-fixed font-bold' : 'bg-secondary-container text-on-secondary-container'
                        }`}>
                        100% Veg
                      </span>
                    </div>
                    <div className={`font-body-sm text-[11px] mt-1 ${dietaryFilter === 'pure_veg' ? 'text-on-primary/80' : 'text-secondary'}`}>
                      Filters eggs/meat • Soya & Paneer
                    </div>
                  </button>
                </div>
              </div>

            </div>

            {/* Pure Veg Quick Conversion Action Bar */}
            {dietaryFilter === 'pure_veg' && hasNonVegInMenu && (
              <div className="p-3.5 bg-primary/15 border border-primary/40 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 font-body-sm text-body-sm text-on-surface">
                  <Leaf className="w-4 h-4 text-primary shrink-0" />
                  <span>
                    <strong>Pure Veg Protocol Active:</strong> Non-veg / egg items detected in schedule.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleConvertToPureVeg}
                  className="btn-kinetic-accent py-2 px-3.5 text-xs shrink-0 flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>1-Click Convert to Soya/Paneer Staples</span>
                </button>
              </div>
            )}

            {/* Non-Veg Quick Restoration Action Bar */}
            {dietaryFilter === 'all' && hasConvertedVegInMenu && (
              <div className="p-3.5 bg-primary/15 border border-primary/40 rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
                <div className="flex items-center gap-2 font-body-sm text-body-sm text-on-surface">
                  <RotateCcw className="w-4 h-4 text-primary shrink-0" />
                  <span>
                    <strong>Non-Veg Protocol Active:</strong> Converted Pure Veg rations detected in schedule.
                  </span>
                </div>
                <button
                  type="button"
                  onClick={handleConvertToNonVeg}
                  className="btn-kinetic-accent py-2 px-3.5 text-xs shrink-0 flex items-center gap-1.5"
                >
                  <RotateCcw className="w-3.5 h-3.5" />
                  <span>1-Click Restore Non-Veg Items</span>
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Preset Overwrite Confirmation Dialog (Portaled to document.body) */}
      {showPresetConfirm && typeof document !== 'undefined' && createPortal(
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="preset-confirm-title"
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fade-in"
          onClick={(e) => {
            if (e.target === e.currentTarget) setShowPresetConfirm(false);
          }}
        >
          <div
            tabIndex={-1}
            className="modal-shell w-full max-w-md p-6 space-y-4"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-lg bg-tertiary-fixed text-on-tertiary-fixed shrink-0">
                <AlertTriangle className="w-5 h-5" />
              </div>
              <h3 id="preset-confirm-title" className="font-headline-md text-headline-md text-on-surface">
                Replace Existing Menu Data?
              </h3>
            </div>

            <p className="font-body-sm text-body-sm text-secondary leading-relaxed">
              Loading the standard hostel menu preset will replace all existing meal entries across your 7-day schedule with standard Indian hostel rations. This action cannot be undone.
            </p>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowPresetConfirm(false)}
                className="btn-kinetic-secondary py-2 px-4 text-xs"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmPresetLoad}
                className="btn-kinetic-primary py-2 px-4 text-xs"
              >
                Confirm & Replace
              </button>
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* Manual Food Selection Modal (Portaled to document.body) */}
      {isManualModalOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fade-in"
          onClick={handleManualFoodBackdropClick}
        >
          <div
            ref={manualFoodDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="manual-food-modal-title"
            tabIndex={-1}
            className="modal-shell w-full max-w-xl relative max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="bg-inverse-surface border-b border-outline/20 p-5 text-inverse-on-surface relative shrink-0 flex items-center justify-between">
              <div>
                <div className="font-label-caps-sm text-[10px] uppercase tracking-widest text-primary-container">
                  Dining Command // {activeSlotTarget.day} {activeSlotTarget.meal}
                </div>
                <h3 id="manual-food-modal-title" className="font-headline-md text-headline-md text-inverse-on-surface mt-0.5">
                  Log Meal Item
                </h3>
                <p className="font-body-sm text-body-sm text-outline-variant">
                  Choose from Indian Hostel staples or create a custom dish
                </p>
              </div>
              <button
                type="button"
                onClick={() => setIsManualModalOpen(false)}
                className="text-outline-variant hover:text-inverse-on-surface p-2 rounded-lg hover:bg-surface-container-highest/15 transition-colors"
                aria-label="Close food selection modal"
              >
                <X className="w-5 h-5" aria-hidden="true" />
              </button>
            </div>

            <div className="p-6 overflow-y-auto space-y-6 flex-1">

              {/* Search Indian Hostel Catalog */}
              <div className="space-y-3">
                <div className="flex items-center justify-between font-label-caps-sm text-label-caps-sm uppercase text-outline">
                  <span>Search Hostel Food Catalog</span>
                  <span className="text-primary font-bold">
                    {dietaryFilter === 'pure_veg' ? 'Pure Veg Filter Active' : 'All Items'}
                  </span>
                </div>

                <div className="relative">
                  <Search className="w-4 h-4 text-outline absolute left-3 top-3" />
                  <input
                    type="text"
                    value={foodSearchQuery}
                    onChange={(e) => setFoodSearchQuery(e.target.value)}
                    placeholder="Search paneer, eggs, dal, chole, soya, roti..."
                    className="w-full h-10 pl-9 pr-3 bg-surface-container-low border border-surface-variant rounded-lg font-body-sm text-body-sm text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest focus:border-on-surface transition-colors"
                    aria-label="Search food catalog"
                  />
                </div>

                <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                  {filteredCatalog.length === 0 ? (
                    <div className="p-4 text-center font-body-sm text-body-sm text-outline">
                      No matching items found. Create a custom item below!
                    </div>
                  ) : (
                    filteredCatalog.map(item => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => handleAddCatalogItem(item)}
                        className="w-full p-3 bg-surface-container-low hover:bg-surface-container border border-surface-variant hover:border-primary/50 rounded-lg text-left flex items-center justify-between transition-colors group"
                      >
                        <div>
                          <div className="font-headline-sm text-body-sm font-semibold text-on-surface group-hover:text-primary flex items-center gap-1.5">
                            <span className={`w-2 h-2 rounded-full ${item.isVeg === false ? 'bg-tertiary' : 'bg-primary'}`} aria-hidden="true" />
                            {item.name}
                          </div>
                          <div className="font-body-sm text-[11px] text-secondary tabular-nums">
                            P: <strong className="text-primary">{item.protein}g</strong> • C: {item.carbs}g • F: {item.fats}g • Fiber: {item.fiber || 0}g
                          </div>
                        </div>
                        <span className="btn-kinetic-accent py-1 px-3 text-[11px]">
                          + Add
                        </span>
                      </button>
                    ))
                  )}
                </div>
              </div>

              {/* Custom Dish Builder */}
              <form onSubmit={handleAddCustomItem} className="p-4 rounded-xl bg-surface-container border border-surface-variant space-y-3">
                <div className="font-label-caps-sm text-label-caps-sm uppercase tracking-wider text-on-surface flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5 text-primary" />
                  <span>Create Custom / Local Mess Item</span>
                </div>

                <div className="grid grid-cols-3 gap-2">
                  <div className="col-span-2">
                    <input
                      type="text"
                      required
                      placeholder="Dish Name (e.g. Canteen Boiled Chickpeas)"
                      value={customFoodName}
                      onChange={(e) => setCustomFoodName(e.target.value)}
                      className="w-full h-10 px-3 bg-surface-container-lowest border border-surface-variant rounded-lg font-body-sm text-body-sm text-on-surface focus:outline-none focus:border-on-surface"
                      aria-label="Dish name"
                    />
                  </div>
                  <div>
                    <select
                      value={customIsVeg ? 'veg' : 'nonveg'}
                      onChange={(e) => setCustomIsVeg(e.target.value === 'veg')}
                      className="w-full h-10 px-2.5 bg-surface-container-lowest border border-surface-variant rounded-lg font-body-sm text-body-sm font-semibold text-on-surface focus:outline-none focus:border-on-surface"
                      aria-label="Dietary classification"
                    >
                      <option value="veg">Pure Veg</option>
                      <option value="nonveg">Non-Veg/Egg</option>
                    </select>
                  </div>
                </div>

                <div className="grid grid-cols-4 gap-2 tabular-nums">
                  <div>
                    <label className="block font-label-caps-sm text-[9px] uppercase text-secondary mb-1">Protein (g)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      required
                      value={customProtein}
                      onChange={(e) => setCustomProtein(e.target.value)}
                      className="w-full h-9 px-2.5 bg-surface-container-lowest border border-surface-variant rounded-lg font-body-sm text-body-sm font-semibold text-on-surface focus:outline-none focus:border-on-surface"
                    />
                  </div>
                  <div>
                    <label className="block font-label-caps-sm text-[9px] uppercase text-secondary mb-1">Carbs (g)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      required
                      value={customCarbs}
                      onChange={(e) => setCustomCarbs(e.target.value)}
                      className="w-full h-9 px-2.5 bg-surface-container-lowest border border-surface-variant rounded-lg font-body-sm text-body-sm font-semibold text-on-surface focus:outline-none focus:border-on-surface"
                    />
                  </div>
                  <div>
                    <label className="block font-label-caps-sm text-[9px] uppercase text-secondary mb-1">Fats (g)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      required
                      value={customFats}
                      onChange={(e) => setCustomFats(e.target.value)}
                      className="w-full h-9 px-2.5 bg-surface-container-lowest border border-surface-variant rounded-lg font-body-sm text-body-sm font-semibold text-on-surface focus:outline-none focus:border-on-surface"
                    />
                  </div>
                  <div>
                    <label className="block font-label-caps-sm text-[9px] uppercase text-secondary mb-1">Fiber (g)</label>
                    <input
                      type="number"
                      min="0"
                      step="0.5"
                      required
                      value={customFiber}
                      onChange={(e) => setCustomFiber(e.target.value)}
                      className="w-full h-9 px-2.5 bg-surface-container-lowest border border-surface-variant rounded-lg font-body-sm text-body-sm font-semibold text-on-surface focus:outline-none focus:border-on-surface"
                    />
                  </div>
                </div>

                <button
                  type="submit"
                  className="w-full btn-kinetic-accent py-2.5 text-xs"
                >
                  Save & Insert Custom Item
                </button>
              </form>

            </div>
          </div>
        </div>,
        document.body
      )}

      {/* OCR Scanner Modal Component */}
      <OCRScannerModal
        isOpen={isOcrOpen}
        onClose={() => setIsOcrOpen(false)}
        onApplyScan={handleApplyScan}
      />

    </div>
  );
}

