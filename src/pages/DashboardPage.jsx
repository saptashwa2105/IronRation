import React, { useState } from 'react';
import {
  BarChart3,
  Flame,
  Award,
  Calendar,
  TrendingUp,
  TrendingDown,
  Activity,
  Scale,
  Sparkles,
  Sliders,
  ChevronDown,
  Settings2
} from 'lucide-react';
import WeighInModal from '../components/WeighInModal';
import { ACTIVITY_LEVEL_OPTIONS, calculateBMI, getBMICategory } from '../utils/macroCalculator';
import { calculateEMA, calculateLinearTrajectory, getLocalDateKey, parseDateUtcMs } from '../utils/chartMath';
import {
  syncProfile,
  toPositiveNumber,
  isProfileCalibrated,
  upsertWeighInEntry,
  normalizeActivityLevel,
} from '../lib/supabase';

export default function DashboardPage({
  user,
  setUser,
  updateProfile,
  weighInHistory,
  setWeighInHistory,
  macroTargets
}) {
  const [isWeighInModalOpen, setIsWeighInModalOpen] = useState(false);
  const [isCalibrating, setIsCalibrating] = useState(false);
  const [historyRange, setHistoryRange] = useState('all'); // 'all' | '30d' | '7d'

  // Editable Calibration Inputs (preserve empty string when user fields are NULL)
  const [heightInput, setHeightInput] = useState(user?.height ?? '');
  const [weightInput, setWeightInput] = useState(user?.weight ?? '');
  const [goalWeightInput, setGoalWeightInput] = useState(user?.goalWeight ?? '');
  const [goalInput, setGoalInput] = useState(user?.goal ?? '');
  const [activityInput, setActivityInput] = useState(user?.activityLevel ?? 'moderate');

  // Keep calibration form inputs in sync with user profile
  React.useEffect(() => {
    if (user) {
      setHeightInput(user.height ?? '');
      setWeightInput(user.weight ?? '');
      setGoalWeightInput(user.goalWeight ?? '');
      setGoalInput(user.goal ?? '');
      setActivityInput(user.activityLevel ?? 'moderate');
    } else {
      setHeightInput('');
      setWeightInput('');
      setGoalWeightInput('');
      setGoalInput('');
      setActivityInput('moderate');
    }
  }, [user]);

  // Verified User Metric State (never fabricate defaults for NULL registered profiles)
  const currentWeight = toPositiveNumber(user?.weight);
  const heightCm = toPositiveNumber(user?.height);
  const goalWeight = toPositiveNumber(user?.goalWeight);
  const currentGoal = user?.goal === 'cut' || user?.goal === 'bulk' ? user.goal : null;
  const isProfileComplete = isProfileCalibrated(user);

  const bmi = calculateBMI(currentWeight, heightCm);
  const bmiMeta = getBMICategory(bmi);
  const bmiBadgeTone =
    bmi === null
      ? 'bg-surface-container text-secondary border-surface-variant'
      : bmi < 18.5
        ? 'bg-tertiary-fixed text-on-tertiary-fixed border-tertiary-fixed-dim'
        : bmi < 25.0
          ? 'bg-primary/20 text-primary border-primary/35'
          : bmi < 30.0
            ? 'bg-tertiary-fixed/80 text-on-tertiary-fixed border-tertiary-fixed-dim'
            : 'bg-error-container text-on-error-container border-error/30';

  // Safe Weigh-In History & Telemetry Calculations
  const safeWeighIns = Array.isArray(weighInHistory) ? weighInHistory : [];
  const hasHistory = safeWeighIns.length > 0;

  const emaProcessedData = calculateEMA(safeWeighIns, 5);
  const trajectory = calculateLinearTrajectory(
    safeWeighIns,
    goalWeight,
    currentWeight
  );
  const hasTrajectoryData = trajectory.hasValidTrend && goalWeight !== null && currentWeight !== null;

  // Sort entries chronologically descending (newest -> oldest) using UTC-midnight calendar keys without timezone drift
  const pairedEntriesDesc = safeWeighIns
    .map((item, idx) => {
      const dateMs = parseDateUtcMs(item?.date);
      return {
        item,
        emaVal: emaProcessedData[idx]?.smoothedWeight ?? item.weight,
        originalIdx: idx,
        dateMs: dateMs !== null ? dateMs : NaN,
      };
    })
    .sort((a, b) => {
      const aValid = !isNaN(a.dateMs);
      const bValid = !isNaN(b.dateMs);
      if (aValid && bValid && a.dateMs !== b.dateMs) return b.dateMs - a.dateMs;
      return a.originalIdx - b.originalIdx;
    });

  // Latest logged optional Body Fat % (if any record includes it)
  const latestBodyFatEntry = pairedEntriesDesc.find(
    ({ item }) => item.bodyFat !== null && item.bodyFat !== undefined && !isNaN(Number(item.bodyFat))
  )?.item;
  const latestBodyFat = latestBodyFatEntry ? Number(latestBodyFatEntry.bodyFat).toFixed(1) : null;

  const latestWeighIn = pairedEntriesDesc[0]?.item || null;
  const earliestWeighIn = pairedEntriesDesc[pairedEntriesDesc.length - 1]?.item || null;

  // Net logged scale delta between oldest and latest entry
  const loggedNetDelta = pairedEntriesDesc.length >= 2
    ? Number((Number(latestWeighIn.weight) - Number(earliestWeighIn.weight)).toFixed(1))
    : null;

  // Calendar-accurate range filter anchored to local today (or future latest log)
  const rangeCutoffMs = React.useMemo(() => {
    if (historyRange === 'all' || pairedEntriesDesc.length === 0) return null;
    const daysBack = historyRange === '7d' ? 7 : 30;
    const todayUtcMs = parseDateUtcMs(getLocalDateKey()) ?? Date.now();
    const latestUtcMs = !isNaN(pairedEntriesDesc[0]?.dateMs) ? pairedEntriesDesc[0].dateMs : todayUtcMs;
    const anchorMs = Math.max(todayUtcMs, latestUtcMs);
    return anchorMs - daysBack * 86400000;
  }, [historyRange, pairedEntriesDesc]);

  const visibleEntries = rangeCutoffMs
    ? pairedEntriesDesc.filter(({ dateMs }) => !isNaN(dateMs) && dateMs >= rangeCutoffMs)
    : pairedEntriesDesc;

  // Goal Direction & Delta Math (null when calibration incomplete)
  const weightDelta =
    goalWeight !== null && currentWeight !== null
      ? Number((goalWeight - currentWeight).toFixed(1))
      : null;
  const isGainingGoal = weightDelta !== null && weightDelta > 0;
  const isLosingGoal = weightDelta !== null && weightDelta < 0;

  const handleSaveWeighIn = async (newEntry) => {
    setWeighInHistory(prev => upsertWeighInEntry(prev, newEntry));
    const nextWeight = toPositiveNumber(newEntry.weight);
    if (nextWeight === null) return;

    if (updateProfile) {
      try {
        await updateProfile({ weight: nextWeight });
      } catch (err) {
        console.warn('[Dashboard] Weigh-in profile sync warning:', err);
      }
      return;
    }

    if (setUser) {
      const merged = { ...(user || {}), weight: nextWeight };
      const updated = {
        ...merged,
        onboardingCompleted: merged.isGuest ? true : isProfileCalibrated(merged),
      };
      setUser(updated);
      syncProfile(updated);
    }
  };

  const handleSaveCalibration = async (e) => {
    e.preventDefault();
    const h = toPositiveNumber(heightInput);
    const w = toPositiveNumber(weightInput);
    const gw = toPositiveNumber(goalWeightInput);
    const g = goalInput === 'cut' || goalInput === 'bulk' ? goalInput : null;
    const act = normalizeActivityLevel(activityInput) || 'moderate';

    if (updateProfile) {
      try {
        await updateProfile({
          height: h,
          weight: w,
          goalWeight: gw,
          goal: g,
          activityLevel: act,
        });
      } catch (err) {
        console.warn('[Dashboard] Calibration sync warning:', err);
      }
      setIsCalibrating(false);
      return;
    }

    if (setUser) {
      const merged = {
        ...(user || {}),
        height: h,
        weight: w,
        goalWeight: gw,
        goal: g,
        activityLevel: act,
      };
      const updated = {
        ...merged,
        onboardingCompleted: merged.isGuest ? true : isProfileCalibrated(merged),
      };
      setUser(updated);
      syncProfile(updated);
    }
    setIsCalibrating(false);
  };

  // SVG Chart Dimensions
  const chartWidth = 700;
  const chartHeight = 260;
  const padding = { top: 25, right: 30, bottom: 35, left: 45 };

  // Calculate scales for chart
  const chartSeries = visibleEntries;
  const weights = [
    ...chartSeries.map(({ item }) => Number(item.weight)).filter(w => !isNaN(w) && isFinite(w)),
    ...chartSeries.map(({ emaVal }) => Number(emaVal)).filter(w => !isNaN(w) && isFinite(w)),
    ...(goalWeight !== null ? [goalWeight] : []),
    ...(currentWeight !== null ? [currentWeight] : []),
  ];
  const minW = Math.floor((weights.length ? Math.min(...weights) : 55) - 2);
  const maxW = Math.ceil((weights.length ? Math.max(...weights) : 85) + 2);

  const getX = (index, total) => {
    const usableWidth = chartWidth - padding.left - padding.right;
    if (total <= 1) return padding.left + usableWidth / 2;
    return padding.left + (index / (total - 1)) * usableWidth;
  };

  const getY = (val) => {
    const usableHeight = chartHeight - padding.top - padding.bottom;
    const range = (maxW - minW) || 1;
    const safeVal = Number(val) || minW;
    return chartHeight - padding.bottom - ((safeVal - minW) / range) * usableHeight;
  };

  // Build SVG Path strings (chronological order left -> right)
  const chronologicalSeries = [...chartSeries].reverse();
  const rawPath = chronologicalSeries.length > 0
    ? chronologicalSeries.map(({ item }, i) => `${i === 0 ? 'M' : 'L'} ${getX(i, chronologicalSeries.length)} ${getY(item.weight)}`).join(' ')
    : '';

  const emaPath = chronologicalSeries.length > 0
    ? chronologicalSeries.map(({ emaVal }, i) => `${i === 0 ? 'M' : 'L'} ${getX(i, chronologicalSeries.length)} ${getY(emaVal)}`).join(' ')
    : '';

  return (
    <div id="body-composition-command" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-space-xl py-space-lg space-y-space-xl animate-fade-in overflow-x-hidden w-full">

      {/* 1. Editorial Page Header */}
      <section className="relative surface-hero p-6 sm:p-space-xl overflow-hidden">
        <div className="absolute -right-8 -top-8 opacity-5 pointer-events-none select-none text-on-surface">
          <span className="material-symbols-outlined text-[180px]">monitoring</span>
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-space-lg">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-space-xs px-space-sm py-1 rounded-full bg-secondary-container text-on-secondary-container font-label-caps-sm text-label-caps-sm tracking-wider uppercase select-none">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <BarChart3 className="w-3.5 h-3.5 text-primary" />
              <span>Body Composition & Progress Command</span>
            </div>
            <h1 className="type-page-title">
              Body Composition Command Center
            </h1>
            <p className="type-body">
              Track verified scale weigh-ins, 5-day Exponential Moving Average (EMA) smoothing trends, and dynamic macro targets.
            </p>
          </div>

          {/* Active Scale Telemetry Anchor */}
          <div className="p-4 sm:p-5 surface-charcoal shrink-0 min-w-[245px] space-y-2">
            <div className="flex items-center justify-between gap-3">
              <span className="font-label-caps-sm text-[10px] uppercase tracking-wider text-outline-variant">
                Active Scale Telemetry
              </span>
              <span className="px-2 py-0.5 rounded-full bg-primary-container text-on-primary-fixed font-label-caps-sm text-[9px] uppercase font-bold">
                {currentGoal === 'cut' ? 'Lean Cut' : currentGoal === 'bulk' ? 'Mass Bulk' : 'Goal Pending'}
              </span>
            </div>
            <div className="flex items-baseline gap-1.5 tabular-nums">
              <span className="type-stat-xl text-inverse-on-surface">
                {currentWeight !== null ? currentWeight.toFixed(1) : '--'}
              </span>
              <span className="font-label-caps-sm text-label-caps-sm uppercase text-outline-variant">
                {currentWeight !== null ? 'kg current' : 'calibration pending'}
              </span>
            </div>
            <div className="font-body-sm text-[11px] text-outline-variant tabular-nums">
              Target: {goalWeight !== null ? `${goalWeight.toFixed(1)} kg` : '--'} • BMI {bmi !== null ? bmi : '--'}{latestBodyFat ? ` • ${latestBodyFat}% BF` : ''}
            </div>
          </div>
        </div>
      </section>

      {/* Incomplete Profile Onboarding Banner */}
      {user && !isProfileComplete && (
        <div
          data-testid="incomplete-profile-banner"
          className="p-4 sm:p-5 rounded-xl bg-primary-container/15 border border-primary/40 flex flex-col sm:flex-row sm:items-center justify-between gap-4"
        >
          <div className="space-y-1">
            <div className="font-label-caps-sm text-[10px] uppercase tracking-wider text-primary font-bold">
              Onboarding Required // Profile Incomplete
            </div>
            <div className="font-headline-sm text-base font-bold text-on-surface">
              Complete your physiological calibration to unlock BMI, BMR, and daily macro targets.
            </div>
            <p className="font-body-sm text-xs text-secondary">
              Missing:{' '}
              {[
                heightCm === null ? 'Height (cm)' : null,
                currentWeight === null ? 'Current Weight (kg)' : null,
                goalWeight === null ? 'Target Weight (kg)' : null,
                currentGoal === null ? 'Fitness Goal' : null,
              ]
                .filter(Boolean)
                .join(' • ')}
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setIsCalibrating(true);
              document.getElementById('calibration-settings-section')?.scrollIntoView({ behavior: 'smooth', block: 'center' });
            }}
            className="btn-kinetic-accent py-2.5 px-4 text-xs shrink-0"
          >
            Complete Profile Calibration
          </button>
        </div>
      )}

      {/* 2. Current Progress Brief (Dominant Log Weigh-In Action) */}
      <div data-testid="current-progress-brief" className="surface-card p-5 sm:p-space-lg space-y-5">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-surface-variant pb-4">

          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-lg bg-surface-container border border-surface-variant text-primary flex items-center justify-center shrink-0">
              <Scale className="w-6 h-6" />
            </div>
            <div>
              <div className="type-label">
                Current Progress Brief // Real-Time Telemetry
              </div>
              <h2 className="type-section-title tabular-nums mt-0.5">
                {currentWeight !== null ? `${currentWeight.toFixed(1)} kg Scale Weight` : 'Scale Weight Not Calibrated'}
              </h2>
              <div className="type-secondary mt-1 flex flex-wrap items-center gap-2 tabular-nums">
                <span>Height: <strong className="text-on-surface">{heightCm !== null ? `${heightCm} cm` : 'Not set'}</strong></span>
                <span>•</span>
                <span>Goal: <strong className="text-on-surface">{goalWeight !== null ? `${goalWeight.toFixed(1)} kg` : 'Not set'}</strong></span>
                <span>•</span>
                <span>Strategy: <strong className="text-on-surface">{currentGoal === 'cut' ? 'Lean Cut' : currentGoal === 'bulk' ? 'Mass Bulk' : 'Not set'}</strong></span>
                {latestBodyFat && (
                  <>
                    <span>•</span>
                    <span>Body Fat: <strong className="text-primary">{latestBodyFat}%</strong></span>
                  </>
                )}
              </div>
            </div>
          </div>

          {/* Action Hub: Dominant Primary CTA & Secondary Recalibration */}
          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={() => setIsWeighInModalOpen(true)}
              className="btn-kinetic-primary py-2.5 px-5 text-xs flex items-center gap-2 shadow-sm"
              aria-label="Log Scale Weigh-In"
            >
              <Scale className="w-4 h-4 text-primary-container" />
              <span>Log Weigh-In</span>
            </button>

            <button
              type="button"
              aria-expanded={isCalibrating}
              aria-controls="calibration-settings-panel"
              onClick={() => setIsCalibrating(!isCalibrating)}
              className="btn-kinetic-secondary py-2 px-3.5 text-xs flex items-center gap-1.5"
            >
              <Sliders className="w-3.5 h-3.5 text-primary" />
              <span>{isCalibrating ? 'Close Settings' : 'Recalibrate Metrics'}</span>
            </button>
          </div>

        </div>

        {/* Progress Target Context Row */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 tabular-nums">
          <div className="p-3.5 rounded-xl bg-surface-container-low border border-surface-variant">
            <div className="font-label-caps-sm text-[10px] text-outline uppercase tracking-wider">Target Trajectory</div>
            <div className="font-headline-sm text-base font-bold text-on-surface mt-0.5 flex items-center gap-1.5">
              {isGainingGoal && <TrendingUp className="w-4 h-4 text-primary shrink-0" />}
              {isLosingGoal && <TrendingDown className="w-4 h-4 text-tertiary shrink-0" />}
              <span>
                {weightDelta === null
                  ? 'Calibration Pending'
                  : isGainingGoal
                    ? `Surplus Target (+${weightDelta} kg)`
                    : isLosingGoal
                      ? `Deficit Target (${weightDelta} kg)`
                      : 'Maintenance (At Target)'}
              </span>
            </div>
            <div className="font-body-sm text-[11px] text-secondary mt-0.5">
              Goal Scale: <strong className="text-on-surface">{goalWeight !== null ? `${goalWeight.toFixed(1)} kg` : 'Not set'}</strong>
              {loggedNetDelta !== null && (
                <span> • Logged Δ: <strong className="text-primary">{loggedNetDelta > 0 ? `+${loggedNetDelta}` : loggedNetDelta} kg</strong></span>
              )}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-surface-container-low border border-surface-variant">
            <div className="font-label-caps-sm text-[10px] text-outline uppercase tracking-wider">Weigh-In Records</div>
            <div className="font-headline-sm text-base font-bold text-on-surface mt-0.5">
              {safeWeighIns.length} {safeWeighIns.length === 1 ? 'Entry Logged' : 'Entries Logged'}
            </div>
            <div className="font-body-sm text-[11px] text-secondary mt-0.5">
              {hasHistory ? `Latest: ${latestWeighIn?.date}` : 'Baseline log pending'}
            </div>
          </div>

          <div className="p-3.5 rounded-xl bg-inverse-surface text-inverse-on-surface border border-outline/20">
            <div className="font-label-caps-sm text-[10px] text-outline-variant uppercase tracking-wider">Statistical Status</div>
            <div className="font-headline-sm text-base font-bold text-inverse-on-surface mt-0.5 flex items-center gap-1.5">
              <span className={`w-2 h-2 rounded-full ${hasTrajectoryData ? 'bg-primary-container' : 'bg-outline-variant'}`} aria-hidden="true" />
              <span>{hasTrajectoryData ? 'Trend Active' : 'Baseline Calibration'}</span>
            </div>
            <div className="font-body-sm text-[11px] text-outline-variant mt-0.5">
              {hasTrajectoryData
                ? `${trajectory.distinctDays} distinct dates (${trajectory.spanDays}d span)`
                : 'Log 2+ distinct dates to forecast'}
            </div>
          </div>
        </div>
      </div>

      {/* 3. Core Metrics Grid */}
      <div data-testid="core-metrics-grid" className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 tabular-nums">

        {/* BMI Card */}
        <div className="p-5 surface-card space-y-2.5">
          <div className="flex items-center justify-between type-label">
            <span>Body Mass Index (BMI)</span>
            <Activity className="w-4 h-4 text-primary" />
          </div>
          <div className="type-stat-lg text-on-surface">
            {bmi !== null ? (
              <>
                {bmi} <span className="font-body-sm text-xs font-normal text-outline">kg/m²</span>
              </>
            ) : (
              <span className="text-secondary">--</span>
            )}
          </div>
          <div className="flex items-center gap-1.5 flex-wrap">
            <span className={`font-label-caps-sm text-[10px] px-2 py-0.5 rounded-md border ${bmiBadgeTone}`}>
              {bmiMeta.label}
            </span>
            <span className="type-secondary text-[11px] text-outline">
              {heightCm !== null ? `(${heightCm}cm baseline)` : '(Height & weight required)'}
            </span>
          </div>
        </div>

        {/* Protein Target Card */}
        <div className="p-5 surface-card space-y-2.5">
          <div className="flex items-center justify-between type-label">
            <span>Daily Protein Target</span>
            <Flame className="w-4 h-4 text-primary" />
          </div>
          <div className="type-stat-lg text-on-surface">
            {macroTargets?.protein != null ? `${macroTargets.protein} g` : <span className="text-secondary">--</span>}
          </div>
          <div className="font-body-sm text-xs text-primary font-semibold">
            {currentGoal === 'cut'
              ? '2.0 g/kg (Muscle Shield)'
              : currentGoal === 'bulk'
                ? '1.8 g/kg (Hypertrophy Surplus)'
                : 'Select goal & calibrate metrics'}
          </div>
        </div>

        {/* Metabolic Expenditure Card */}
        <div className="p-5 surface-card space-y-2.5">
          <div className="flex items-center justify-between type-label">
            <span>Metabolic Rates</span>
            <Sparkles className="w-4 h-4 text-tertiary" />
          </div>
          <div className="type-stat-lg text-on-surface">
            {macroTargets?.bmr != null ? (
              <>
                {macroTargets.bmr} <span className="font-body-sm text-xs font-normal text-outline">kcal BMR</span>
              </>
            ) : (
              <span className="text-secondary">--</span>
            )}
          </div>
          <div className="font-body-sm text-xs text-secondary font-semibold">
            {macroTargets?.tdee != null ? `TDEE: ${macroTargets.tdee} kcal` : 'Complete profile calibration'}
          </div>
        </div>

        {/* Forecast Trajectory Card */}
        <div className="p-5 surface-card space-y-2.5">
          <div className="flex items-center justify-between type-label">
            <span>Projected Goal Date</span>
            <Award className="w-4 h-4 text-primary" />
          </div>
          {hasTrajectoryData ? (
            <>
              <div className="type-stat-md text-on-surface truncate" title={trajectory.targetReachDate}>
                {trajectory.targetReachDate}
              </div>
              <div className="font-body-sm text-xs text-primary font-semibold">
                Rate: {trajectory.slopePerWeek > 0 ? `+${trajectory.slopePerWeek}` : trajectory.slopePerWeek} kg / week
              </div>
            </>
          ) : (
            <>
              <div className="type-card-title text-secondary">
                Awaiting Data
              </div>
              <div className="type-secondary">
                Log 2+ distinct dates to forecast
              </div>
            </>
          )}
        </div>

      </div>

      {/* 4. Weight-Trend Chart Card */}
      <div data-testid="weight-trend-chart" className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5 sm:p-space-lg shadow-sm space-y-5">

        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 border-b border-surface-variant pb-4">
          <div>
            <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full font-label-caps-sm text-label-caps-sm uppercase tracking-wider bg-secondary-container text-on-secondary-container">
              Dual-Curve Telemetry Engine
            </div>
            <h3 className="font-headline-md text-headline-md text-on-surface mt-1.5">
              Weight Scale vs. 5-Day Smoothed EMA Trend
            </h3>
            <p className="font-body-sm text-body-sm text-secondary">
              The primary curve applies 5-day Exponential Moving Average (EMA) smoothing to filter water & sodium fluctuations.
            </p>
          </div>

          <div className="flex flex-col sm:flex-row sm:items-center gap-3">
            {/* Date Range Filter */}
            <div className="inline-flex p-1 bg-surface-container rounded-lg border border-surface-variant self-start sm:self-auto" role="group" aria-label="Filter telemetry timeframe">
              {[
                { key: 'all', label: 'All' },
                { key: '30d', label: '30D' },
                { key: '7d', label: '7D' },
              ].map(range => (
                <button
                  key={range.key}
                  type="button"
                  aria-pressed={historyRange === range.key}
                  onClick={() => setHistoryRange(range.key)}
                  className={`px-2.5 py-1 rounded-md font-label-caps-sm text-[10px] uppercase tracking-wider transition-all ${historyRange === range.key
                      ? 'bg-inverse-surface text-inverse-on-surface shadow-sm'
                      : 'text-secondary hover:text-on-surface'
                    }`}
                >
                  {range.label}
                </button>
              ))}
            </div>

            {/* Clear Legend */}
            <div className="flex flex-wrap items-center gap-4 text-xs font-semibold tabular-nums">
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-1 bg-outline-variant inline-block rounded-full" />
                <span className="text-secondary">Daily Scale</span>
              </div>
              <div className="flex items-center gap-1.5">
                <span className="w-3 h-1 bg-primary inline-block rounded-full" />
                <span className="text-primary font-bold">Smoothed EMA</span>
              </div>
              {goalWeight !== null && (
                <div className="flex items-center gap-1.5">
                  <span className="w-3 h-0.5 inline-block border-t border-dashed border-tertiary" />
                  <span className="text-tertiary">Target ({goalWeight.toFixed(1)}kg)</span>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* SVG Chart Container with strictly contained scrolling */}
        <div className="w-full overflow-x-auto border border-surface-variant rounded-xl bg-surface-container-low p-2 sm:p-4">
          <div className="min-w-[580px] sm:min-w-[640px] relative">
            <svg
              viewBox={`0 0 ${chartWidth} ${chartHeight}`}
              className="w-full h-auto text-on-surface overflow-visible"
              role="img"
              aria-label="Weight progress and exponential moving average trend chart"
            >

              {/* Horizontal Grid lines */}
              {[minW, Math.round((minW + maxW) / 2), maxW].map((wVal, i) => (
                <g key={i}>
                  <line
                    x1={padding.left}
                    y1={getY(wVal)}
                    x2={chartWidth - padding.right}
                    y2={getY(wVal)}
                    stroke="rgb(var(--ir-surface-variant))"
                    strokeWidth="1"
                    strokeDasharray="4 3"
                  />
                  <text
                    x={padding.left - 8}
                    y={getY(wVal) + 4}
                    fill="rgb(var(--ir-outline))"
                    fontSize="10"
                    textAnchor="end"
                    fontWeight="bold"
                    fontFamily="monospace"
                  >
                    {wVal} kg
                  </text>
                </g>
              ))}

              {/* Goal Weight Target Line */}
              {goalWeight !== null && (
                <>
                  <line
                    x1={padding.left}
                    y1={getY(goalWeight)}
                    x2={chartWidth - padding.right}
                    y2={getY(goalWeight)}
                    stroke="rgb(var(--ir-tertiary))"
                    strokeWidth="1.5"
                    strokeDasharray="5 3"
                  />
                  <text
                    x={chartWidth - padding.right - 5}
                    y={getY(goalWeight) - 6}
                    fill="rgb(var(--ir-tertiary))"
                    fontSize="10"
                    textAnchor="end"
                    fontWeight="bold"
                    fontFamily="monospace"
                  >
                    Target Goal: {goalWeight.toFixed(1)} kg
                  </text>
                </>
              )}

              {/* Raw Weight Line */}
              <path
                d={rawPath}
                fill="none"
                stroke="rgb(var(--ir-outline-variant))"
                strokeWidth="2"
                strokeLinecap="round"
              />

              {/* Smoothed EMA Curve (Primary Kinetic Olive-Green) */}
              <path
                d={emaPath}
                fill="none"
                stroke="rgb(var(--ir-primary))"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
              />

              {/* Explicit No-Data State */}
              {chronologicalSeries.length === 0 && (
                <g>
                  <text
                    x={chartWidth / 2}
                    y={chartHeight / 2 - 10}
                    fill="rgb(var(--ir-secondary))"
                    fontSize="13"
                    textAnchor="middle"
                    fontWeight="bold"
                  >
                    {safeWeighIns.length === 0 ? 'No weigh-in records found' : 'No records within selected timeframe'}
                  </text>
                  <text
                    x={chartWidth / 2}
                    y={chartHeight / 2 + 12}
                    fill="rgb(var(--ir-primary))"
                    fontSize="11"
                    textAnchor="middle"
                    fontWeight="600"
                  >
                    {safeWeighIns.length === 0
                      ? 'Click "Log Weigh-In" to establish your baseline scale curve'
                      : 'Switch filter to "All" or log a new weigh-in'}
                  </text>
                </g>
              )}

              {/* Data Node Points */}
              {chronologicalSeries.map(({ item, emaVal }, i) => {
                const total = chronologicalSeries.length;
                const cx = getX(i, total);
                const cyRaw = getY(item.weight);
                const cyEma = getY(emaVal || item.weight);
                const labelStep = total > 8 ? Math.ceil(total / 7) : 1;
                const showDateLabel = i === 0 || i === total - 1 || i % labelStep === 0;

                return (
                  <g key={item.id || i}>
                    {/* Raw point dot */}
                    <circle cx={cx} cy={cyRaw} r="3" fill="rgb(var(--ir-outline))" />
                    {/* EMA smoothed point dot */}
                    <circle cx={cx} cy={cyEma} r="5" fill="rgb(var(--ir-primary))" stroke="rgb(var(--ir-primary-container))" strokeWidth="2" />

                    {/* Date label at bottom (thinned for >8 records to avoid label collisions) */}
                    {showDateLabel && (
                      <text
                        x={cx}
                        y={chartHeight - 10}
                        fill="rgb(var(--ir-secondary))"
                        fontSize="9"
                        textAnchor="middle"
                        fontWeight="bold"
                        fontFamily="monospace"
                      >
                        {item.date ? item.date.slice(5) : ''}
                      </text>
                    )}
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Data Trust & Forecast Summary Bar */}
        <div className="p-4 bg-surface-container-low border border-surface-variant rounded-xl flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs">
          <div>
            <div className="font-headline-sm text-sm font-bold text-on-surface flex items-center gap-1.5">
              <Sparkles className="w-4 h-4 text-primary" />
              <span>Predictive Trajectory Analysis:</span>
            </div>
            <div className="font-body-sm text-secondary mt-0.5">
              {hasTrajectoryData ? (
                trajectory.status === 'on_track' ? (
                  <span>
                    Current trajectory indicates a weekly delta of <strong className="text-on-surface">{trajectory.slopePerWeek > 0 ? `+${trajectory.slopePerWeek}` : trajectory.slopePerWeek} kg/week</strong> over {trajectory.spanDays} days. Projected to reach <strong className="text-on-surface">{goalWeight.toFixed(1)} kg</strong> on <strong className="text-primary">{trajectory.targetReachDate}</strong>.
                  </span>
                ) : trajectory.status === 'achieved' ? (
                  <span>
                    Current scale weight (<strong className="text-on-surface">{currentWeight.toFixed(1)} kg</strong>) is at your <strong className="text-primary">{goalWeight.toFixed(1)} kg</strong> goal. Current rate: <strong className="text-on-surface">{trajectory.slopePerWeek > 0 ? `+${trajectory.slopePerWeek}` : trajectory.slopePerWeek} kg/week</strong>.
                  </span>
                ) : (
                  <span>
                    Current rate is <strong className="text-on-surface">{trajectory.slopePerWeek > 0 ? `+${trajectory.slopePerWeek}` : trajectory.slopePerWeek} kg/week</strong> across {trajectory.distinctDays} distinct dates, which is not currently converging toward <strong className="text-on-surface">{goalWeight.toFixed(1)} kg</strong>. Adjust intake or log more dates to calibrate.
                  </span>
                )
              ) : (
                <span>
                  {goalWeight === null || currentWeight === null
                    ? 'Complete profile calibration and log weigh-ins across 2+ distinct dates to unlock trajectory forecasting.'
                    : trajectory.insufficientReason}
                </span>
              )}
            </div>
          </div>

          <button
            type="button"
            onClick={() => setIsWeighInModalOpen(true)}
            className="btn-kinetic-secondary py-2 px-3.5 text-xs shrink-0"
          >
            + Add Weigh-In Log
          </button>
        </div>

      </div>

      {/* 5. Detailed History (Chronological Weigh-In Archive) */}
      <div data-testid="weigh-in-history" className="surface-card p-5 sm:p-space-lg space-y-4">
        <div className="flex items-center justify-between">
          <h3 className="type-section-title flex items-center gap-2">
            <Calendar className="w-5 h-5 text-primary" />
            <span>Chronological Weigh-In & Progress Archive</span>
          </h3>
          <span className="font-label-caps-sm text-label-caps-sm uppercase px-2.5 py-1 bg-secondary-container text-on-secondary-container rounded-lg tabular-nums">
            {visibleEntries.length} {visibleEntries.length === 1 ? 'Record' : 'Records'}
          </span>
        </div>

        <div className="border border-surface-variant rounded-xl overflow-x-auto">
          <div className="min-w-[540px] divide-y divide-surface-variant tabular-nums">
            <div className="bg-surface-container p-3.5 grid grid-cols-12 font-label-caps-sm text-[11px] text-secondary uppercase tracking-wider">
              <div className="col-span-3">Timestamp</div>
              <div className="col-span-3">Scale Weight</div>
              <div className="col-span-3">EMA Smoothed</div>
              <div className="col-span-3 text-right">Notes / BF%</div>
            </div>

            {visibleEntries.length === 0 ? (
              <div className="p-8 text-center text-outline font-body-sm text-xs bg-surface-container-low/50">
                {safeWeighIns.length === 0
                  ? 'No historical weigh-ins logged. Click "Log Weigh-In" above to record your first entry.'
                  : 'No records within the selected timeframe. Switch back to "All" to view full archive.'}
              </div>
            ) : (
              visibleEntries.map(({ item, emaVal, originalIdx }) => (
                <div key={item.id || originalIdx} className="p-3.5 grid grid-cols-12 text-xs items-center hover:bg-surface-container-low transition-colors">
                  <div className="col-span-3 font-mono font-semibold text-on-surface">{item.date}</div>
                  <div className="col-span-3 font-headline-sm font-bold text-on-surface">{Number(item.weight).toFixed(1)} kg</div>
                  <div className="col-span-3 font-headline-sm font-bold text-primary">{Number(emaVal).toFixed(1)} kg</div>
                  <div className="col-span-3 text-right text-secondary flex items-center justify-end gap-1.5 truncate">
                    {item.bodyFat !== null && item.bodyFat !== undefined && !isNaN(Number(item.bodyFat)) && (
                      <span className="font-label-caps-sm text-[9px] uppercase px-1.5 py-0.5 rounded bg-primary/20 text-primary border border-primary/30 shrink-0">
                        {Number(item.bodyFat).toFixed(1)}% BF
                      </span>
                    )}
                    <span className="truncate">{item.notes || 'Routine check'}</span>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      </div>

      {/* 6. Calibration: Secondary, Clearly Labelled Settings Action */}
      <div id="calibration-settings-section" data-testid="calibration-settings" className="bg-surface-container-lowest border border-surface-variant rounded-xl shadow-sm overflow-hidden">
        {/* Collapsible Settings Trigger */}
        <button
          type="button"
          aria-expanded={isCalibrating}
          aria-controls="calibration-settings-panel"
          onClick={() => setIsCalibrating(!isCalibrating)}
          className="w-full p-4 sm:p-5 flex items-center justify-between text-left hover:bg-surface-container-low transition-colors select-none gap-4"
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-10 h-10 rounded-lg bg-surface-container border border-surface-variant text-primary flex items-center justify-center shrink-0">
              <Settings2 className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <div className="font-headline-sm text-headline-sm text-on-surface flex flex-wrap items-center gap-2">
                <span>Profile Calibration & Metric Settings</span>
                <span className="font-label-caps-sm text-[10px] text-outline uppercase">
                  {isProfileComplete ? 'Secondary Settings' : 'Onboarding Required'}
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-1.5 mt-1.5 text-xs tabular-nums">
                <span className="font-label-caps-sm text-[10px] uppercase px-2 py-0.5 bg-surface-container text-on-surface rounded border border-surface-variant">
                  Height: {heightCm !== null ? `${heightCm} cm` : 'Not set'}
                </span>
                <span className="font-label-caps-sm text-[10px] uppercase px-2 py-0.5 bg-surface-container text-on-surface rounded border border-surface-variant">
                  Scale: {currentWeight !== null ? `${currentWeight.toFixed(1)} kg` : 'Not set'}
                </span>
                <span className="font-label-caps-sm text-[10px] uppercase px-2 py-0.5 bg-secondary-container text-on-secondary-container rounded">
                  Goal: {goalWeight !== null ? `${goalWeight.toFixed(1)} kg` : 'Not set'} ({currentGoal === 'cut' ? 'Cut' : currentGoal === 'bulk' ? 'Bulk' : 'Unset'})
                </span>
              </div>
            </div>
          </div>

          <div className="btn-kinetic-secondary py-2 px-3.5 flex items-center gap-1.5 shrink-0">
            <span>{isCalibrating ? 'Hide Settings' : 'Configure Calibration'}</span>
            <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isCalibrating ? 'rotate-180' : ''}`} />
          </div>
        </button>

        {/* Expandable Calibration Form */}
        {isCalibrating && (
          <div id="calibration-settings-panel" className="p-5 sm:p-6 border-t border-surface-variant bg-surface-container-low space-y-4 animate-panel-expand">
            <div className="font-body-sm text-body-sm text-secondary">
              Update your physiological baselines to recalculate your BMI, BMR, TDEE, and daily protein targets.
            </div>

            <form onSubmit={handleSaveCalibration} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 tabular-nums">
              <div>
                <label className="block font-label-caps-sm text-[10px] uppercase text-secondary mb-1.5">
                  Height (cm)
                </label>
                <input
                  type="number"
                  required
                  min="100"
                  max="250"
                  placeholder="e.g. 175"
                  value={heightInput}
                  onChange={(e) => setHeightInput(e.target.value)}
                  className="w-full h-10 px-3 bg-surface-container-lowest border border-surface-variant rounded-lg font-body-sm text-xs font-bold text-on-surface focus:outline-none focus:border-on-surface transition-colors"
                  aria-label="Height in centimeters"
                />
              </div>

              <div>
                <label className="block font-label-caps-sm text-[10px] uppercase text-secondary mb-1.5">
                  Current Weight (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  required
                  min="30"
                  max="300"
                  placeholder="e.g. 70.0"
                  value={weightInput}
                  onChange={(e) => setWeightInput(e.target.value)}
                  className="w-full h-10 px-3 bg-surface-container-lowest border border-surface-variant rounded-lg font-body-sm text-xs font-bold text-on-surface focus:outline-none focus:border-on-surface transition-colors"
                  aria-label="Current weight in kilograms"
                />
              </div>

              <div>
                <label className="block font-label-caps-sm text-[10px] uppercase text-secondary mb-1.5">
                  Goal Weight (kg)
                </label>
                <input
                  type="number"
                  step="0.1"
                  required
                  min="30"
                  max="300"
                  placeholder="e.g. 75.0"
                  value={goalWeightInput}
                  onChange={(e) => setGoalWeightInput(e.target.value)}
                  className="w-full h-10 px-3 bg-surface-container-lowest border border-surface-variant rounded-lg font-body-sm text-xs font-bold text-on-surface focus:outline-none focus:border-on-surface transition-colors"
                  aria-label="Goal weight in kilograms"
                />
              </div>

              <div>
                <label className="block font-label-caps-sm text-[10px] uppercase text-secondary mb-1.5">
                  Activity Level
                </label>
                <select
                  value={activityInput}
                  onChange={(e) => setActivityInput(e.target.value)}
                  className="w-full h-10 px-2.5 bg-surface-container-lowest border border-surface-variant rounded-lg font-body-sm text-xs font-bold text-on-surface focus:outline-none focus:border-on-surface transition-colors"
                  aria-label="Training activity level"
                >
                  {ACTIVITY_LEVEL_OPTIONS.map(opt => (
                    <option key={opt.key} value={opt.key}>{opt.label}</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-label-caps-sm text-[10px] uppercase text-secondary mb-1.5">
                  Macro Strategy
                </label>
                <div className="flex gap-2">
                  <select
                    required
                    value={goalInput}
                    onChange={(e) => setGoalInput(e.target.value)}
                    className="flex-1 h-10 px-2.5 bg-surface-container-lowest border border-surface-variant rounded-lg font-body-sm text-xs font-bold text-on-surface focus:outline-none focus:border-on-surface transition-colors"
                    aria-label="Macro goal strategy"
                  >
                    <option value="" disabled>Select Strategy</option>
                    <option value="cut">Lean Cut (2.0g/kg)</option>
                    <option value="bulk">Mass Bulk (1.8g/kg)</option>
                  </select>
                  <button
                    type="submit"
                    className="btn-kinetic-primary py-2 px-4 text-xs whitespace-nowrap"
                  >
                    Save
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </div>

      {/* Weigh-In Modal */}
      <WeighInModal
        isOpen={isWeighInModalOpen}
        onClose={() => setIsWeighInModalOpen(false)}
        onSaveWeight={handleSaveWeighIn}
        lastWeight={currentWeight}
      />

    </div>
  );
}
