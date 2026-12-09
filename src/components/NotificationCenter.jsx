import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import {
  Bell,
  Check,
  CheckCheck,
  Dumbbell,
  Utensils,
  Droplets,
  TrendingUp,
  Sparkles,
  Lightbulb,
  Trash2,
  UserCheck,
  X
} from 'lucide-react';
import { WORKOUT_TEMPLATES } from '../data/workoutData';
import { MOTIVATIONAL_QUOTES } from '../data/quotes';
import { calculateBMI, getBMICategory, calculateDailyMenuTotals } from '../utils/macroCalculator';
import { calculateLinearTrajectory } from '../utils/chartMath';
import { fetchUserPreference, getUserScopeKey, isGuestProfile, syncUserPreference } from '../lib/supabase';

const DAILY_HUSTLE_TIPS = [
  'Scoop dense lentils from the bottom of the mess dal bowl rather than thin broth for extra amino acids.',
  'Keep roasted black chana or whey in your dorm locker so missed canteen meals never derail protein targets.',
  'Log morning weigh-ins right after waking up before water or food to keep your 5-day EMA trend clean.',
  'Hit 7–8 hours of sleep after heavy compound sessions — tissue synthesis peaks during deep sleep.',
  'Soak 40–60g soya chunks in hot kettle water for 5–10 minutes for a rapid low-cost protein boost.',
  'Control the eccentric (lowering) phase on lifts for 2–3 seconds to maximize mechanical tension.',
  'Pair steady hydration with electrolytes around evening workouts to minimize false scale-weight swings.'
];

const CATEGORY_META = {
  workout: {
    label: 'Workout Reminder',
    icon: Dumbbell,
    pillClass: 'bg-primary/15 text-primary border-primary/35',
  },
  nutrition: {
    label: 'Nutrition Reminder',
    icon: Utensils,
    pillClass: 'bg-secondary-container text-on-secondary-container border-outline-variant',
  },
  hydration: {
    label: 'Hydration Reminder',
    icon: Droplets,
    pillClass: 'bg-primary-container/25 text-primary border-primary/30',
  },
  progress: {
    label: 'Progress Update',
    icon: TrendingUp,
    pillClass: 'bg-tertiary-container/60 text-on-tertiary-container border-tertiary/30',
  },
  motivation: {
    label: 'Daily Motivation',
    icon: Sparkles,
    pillClass: 'bg-surface-container-high text-on-surface border-outline-variant',
  },
  tip: {
    label: 'Daily Hustle Tip',
    icon: Lightbulb,
    pillClass: 'bg-tertiary-container/45 text-tertiary border-outline-variant',
  },
};

function getSavedWorkoutEntry(user, weekdayName, overrideSchedule) {
  if (!user) return null;
  try {
    const parsed = Array.isArray(overrideSchedule) ? overrideSchedule : (() => {
      if (typeof window === 'undefined') return null;
      const scopeKey = getUserScopeKey('ironration_custom_workout', user);
      const raw = window.localStorage.getItem(scopeKey) || (isGuestProfile(user) ? window.localStorage.getItem('ironration_custom_workout') : null);
      if (!raw) return null;
      const data = JSON.parse(raw);
      return Array.isArray(data) ? data : null;
    })();
    if (!Array.isArray(parsed)) return null;
    const match = parsed.find((d) => d?.day?.toLowerCase() === weekdayName.toLowerCase());
    return match ? { source: 'custom', day: match } : null;
  } catch {
    return null;
  }
}

export default function NotificationCenter({
  user,
  weeklyMenu,
  macroTargets,
  weighInHistory,
  customWorkoutSchedule,
  notificationPreferences,
  onOpenAuth,
  now
}) {
  const [isOpen, setIsOpen] = useState(false);
  const containerRef = useRef(null);
  const navigate = useNavigate();

  const todayKey = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
  const weekdayName = new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(now);
  const dayIndex = Math.floor(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000);

  const storageKey = getUserScopeKey('ironration_notifications_state', user);

  const [readIds, setReadIds] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
      return saved.date === todayKey && Array.isArray(saved.readIds) ? saved.readIds : [];
    } catch {
      return [];
    }
  });

  const [dismissedIds, setDismissedIds] = useState(() => {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
      return saved.date === todayKey && Array.isArray(saved.dismissedIds) ? saved.dismissedIds : [];
    } catch {
      return [];
    }
  });

  // Reload read/dismissed state when active user scope or calendar day changes (local + DB)
  useEffect(() => {
    let isMounted = true;
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey) || '{}');
      if (saved.date === todayKey) {
        setReadIds(Array.isArray(saved.readIds) ? saved.readIds : []);
        setDismissedIds(Array.isArray(saved.dismissedIds) ? saved.dismissedIds : []);
      } else {
        setReadIds([]);
        setDismissedIds([]);
      }
    } catch {
      setReadIds([]);
      setDismissedIds([]);
    }

    async function loadRemoteNotifications() {
      if (!user || isGuestProfile(user)) return;
      const remote = await fetchUserPreference('notifications_state', null, user, 'ironration_notifications_state');
      if (!isMounted) return;
      if (remote && remote.date === todayKey) {
        setReadIds(Array.isArray(remote.readIds) ? remote.readIds : []);
        setDismissedIds(Array.isArray(remote.dismissedIds) ? remote.dismissedIds : []);
      }
    }
    loadRemoteNotifications();

    return () => {
      isMounted = false;
    };
  }, [storageKey, todayKey, user]);

  const persistState = (nextRead, nextDismissed) => {
    const payload = { date: todayKey, readIds: nextRead, dismissedIds: nextDismissed };
    try {
      localStorage.setItem(storageKey, JSON.stringify(payload));
    } catch {
      // Ignore storage quota / privacy restrictions
    }
    if (user && !isGuestProfile(user)) {
      syncUserPreference('notifications_state', payload, user, 'ironration_notifications_state');
    }
  };

  // Close panel on outside click or Escape key
  useEffect(() => {
    if (!isOpen) return;

    const handlePointerDown = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setIsOpen(false);
      }
    };

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsOpen(false);
      }
    };

    document.addEventListener('mousedown', handlePointerDown);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handlePointerDown);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isOpen]);

  // Build real, deduplicated notifications from genuine app data sources
  const notifications = useMemo(() => {
    const rawList = [];

    const workoutEnabled = notificationPreferences?.workoutReminderEnabled !== false;
    const reminderTimeSuffix = notificationPreferences?.reminderTime ? ` • ${notificationPreferences.reminderTime}` : '';
    const nutritionEnabled = notificationPreferences?.nutritionReminderEnabled !== false;
    const hydrationEnabled = notificationPreferences?.hydrationReminderEnabled !== false;

    // 1. Workout Reminder (from saved custom routine or standard PPL split template)
    const savedCustom = workoutEnabled ? getSavedWorkoutEntry(user, weekdayName, customWorkoutSchedule) : null;
    if (workoutEnabled && savedCustom) {
      const exList = Array.isArray(savedCustom.day.exercises) ? savedCustom.day.exercises : [];
      const isRest = Boolean(savedCustom.day.isRest) || exList.length === 0;
      const splitLabel = savedCustom.day.name || savedCustom.day.tabLabel || weekdayName;
      rawList.push({
        id: `workout-${todayKey}`,
        category: 'workout',
        title: isRest ? `${weekdayName}: Recovery Day` : `Today's Split: ${splitLabel}`,
        body: isRest
          ? 'Your custom schedule marks today for recovery. Focus on sleep, stretching, and hitting protein targets.'
          : `${exList.length} ${exList.length === 1 ? 'exercise' : 'exercises'} planned in your custom ${weekdayName} routine.`,
        timestamp: `Today • Schedule${reminderTimeSuffix}`,
        to: '/workout',
      });
    } else if (workoutEnabled) {
      const pplDay = WORKOUT_TEMPLATES?.ppl?.schedule?.find(
        (d) => d.day?.toLowerCase() === weekdayName.toLowerCase()
      );
      if (pplDay) {
        rawList.push({
          id: `workout-${todayKey}`,
          category: 'workout',
          title: `Scheduled Split: ${pplDay.name}`,
          body: `${weekdayName} PPL focus: ${pplDay.focus}. Open Workout Suite to run or customize your session.`,
          timestamp: `Today • Template${reminderTimeSuffix}`,
          to: '/workout',
        });
      }
    }

    // 2. Nutrition Reminder (from real weeklyMenu[weekdayName] & live macroTargets)
    const dayMeals = nutritionEnabled && weeklyMenu && typeof weeklyMenu === 'object' ? weeklyMenu[weekdayName] : null;
    if (dayMeals && typeof dayMeals === 'object' && macroTargets?.protein) {
      const { protein: roundedProtein, calories: roundedCalories, itemCount: dishCount } = calculateDailyMenuTotals(dayMeals);
      const proteinGap = Math.max(0, macroTargets.protein - roundedProtein);

      if (dishCount === 0) {
        rawList.push({
          id: `nutrition-${todayKey}`,
          category: 'nutrition',
          title: `Log ${weekdayName} Mess Meals`,
          body: `No dishes are logged for ${weekdayName} yet. Target baseline is ${macroTargets.protein}g protein (${macroTargets.calories} kcal).`,
          timestamp: 'Today • Dining',
          to: '/meals',
        });
      } else if (proteinGap > 0) {
        rawList.push({
          id: `nutrition-${todayKey}`,
          category: 'nutrition',
          title: `${proteinGap}g Protein Gap on ${weekdayName}`,
          body: `${roundedProtein}g / ${macroTargets.protein}g protein planned (${roundedCalories} kcal). Bridge the remaining ${proteinGap}g with Hostel Hacks.`,
          timestamp: 'Today • Meal Plan',
          to: `/hacks?gap=${proteinGap}`,
        });
      } else {
        rawList.push({
          id: `nutrition-${todayKey}`,
          category: 'nutrition',
          title: `${weekdayName} Protein Target Covered`,
          body: `${roundedProtein}g / ${macroTargets.protein}g protein and ${roundedCalories} kcal are planned across ${dishCount} dishes today.`,
          timestamp: 'Today • Meal Plan',
          to: '/meals',
        });
      }
    }

    // 3. Progress Update (strictly from real weighInHistory records — omitted if empty)
    if (Array.isArray(weighInHistory) && weighInHistory.length > 0) {
      const sortedDesc = [...weighInHistory].sort((a, b) => {
        const aMs = a?.date ? Date.parse(a.date) : 0;
        const bMs = b?.date ? Date.parse(b.date) : 0;
        return bMs - aMs;
      });
      const latest = sortedDesc[0];
      const latestWeight = Number(latest?.weight);
      const heightCm = user?.height != null && Number(user.height) > 0 ? Number(user.height) : null;
      const goalWeight = user?.goalWeight != null && Number(user.goalWeight) > 0 ? Number(user.goalWeight) : null;

      if (!isNaN(latestWeight) && latestWeight > 0) {
        const bmi = calculateBMI(latestWeight, heightCm);
        const bmiMeta = bmi !== null ? getBMICategory(bmi) : null;
        const trajectory = goalWeight !== null ? calculateLinearTrajectory(weighInHistory, goalWeight, latestWeight) : { hasValidTrend: false };

        const trendDetail = trajectory.hasValidTrend
          ? ` Weekly trend: ${trajectory.slopePerWeek > 0 ? `+${trajectory.slopePerWeek}` : trajectory.slopePerWeek} kg/wk (${trajectory.targetReachDate}).`
          : goalWeight === null
            ? ' Complete goal weight calibration to unlock trend projection.'
            : ' Log weigh-ins across 2+ distinct dates to unlock trend projection.';

        rawList.push({
          id: `progress-${todayKey}`,
          category: 'progress',
          title: `Latest Weigh-In: ${latestWeight.toFixed(1)} kg`,
          body: `${bmi !== null ? `BMI ${bmi} (${bmiMeta.label})` : 'Height calibration needed for BMI'}${goalWeight !== null ? ` toward ${goalWeight.toFixed(1)} kg goal.` : '.'}${trendDetail}`,
          timestamp: latest.date || 'Telemetry',
          to: '/dashboard',
        });
      }
    }

    // 4. Hydration Reminder (personalized target only when user weight exists; general otherwise)
    const userWeight = Number(user?.weight);
    if (hydrationEnabled && !isNaN(userWeight) && userWeight > 0) {
      const targetLiters = (userWeight * 0.048).toFixed(1);
      rawList.push({
        id: `hydration-${todayKey}`,
        category: 'hydration',
        title: `Hydration Target: ${targetLiters} L / Day`,
        body: `Calculated from your ${userWeight} kg profile (~48 ml/kg). Sip steadily before and after training.`,
        timestamp: 'Daily Guideline',
        to: '/dashboard',
      });
    } else if (hydrationEnabled) {
      rawList.push({
        id: `hydration-${todayKey}`,
        category: 'hydration',
        title: 'Daily Hydration Reminder',
        body: 'Maintain steady water intake throughout lectures and workouts to support recovery and performance.',
        timestamp: 'Daily Guideline',
        to: null,
      });
    }

    // 5. Daily Motivation (curated quote from src/data/quotes.js)
    if (Array.isArray(MOTIVATIONAL_QUOTES) && MOTIVATIONAL_QUOTES.length > 0) {
      const quoteItem = MOTIVATIONAL_QUOTES[dayIndex % MOTIVATIONAL_QUOTES.length];
      rawList.push({
        id: `motivation-${todayKey}`,
        category: 'motivation',
        title: `Motivation • ${quoteItem.tag}`,
        body: `"${quoteItem.quote}" — ${quoteItem.author}`,
        timestamp: 'Daily Brief',
        to: null,
      });
    }

    // 6. Daily Hustle Tip (curated hostel fitness/nutrition guidance)
    const tipText = DAILY_HUSTLE_TIPS[(dayIndex + 2) % DAILY_HUSTLE_TIPS.length];
    rawList.push({
      id: `tip-${todayKey}`,
      category: 'tip',
      title: 'Hostel Performance Tip',
      body: tipText,
      timestamp: 'Daily Tip',
      to: '/hacks',
    });

    // Deduplicate strictly by ID and filter cleared/dismissed items
    const seen = new Set();
    const dismissedSet = new Set(dismissedIds);
    return rawList.filter((item) => {
      if (seen.has(item.id) || dismissedSet.has(item.id)) return false;
      seen.add(item.id);
      return true;
    });
  }, [user, weeklyMenu, macroTargets, weighInHistory, customWorkoutSchedule, notificationPreferences, weekdayName, todayKey, dayIndex, dismissedIds]);

  const readSet = useMemo(() => new Set(readIds), [readIds]);
  const unreadCount = useMemo(
    () => notifications.filter((n) => !readSet.has(n.id)).length,
    [notifications, readSet]
  );

  const handleMarkAsRead = (id, e) => {
    if (e) e.stopPropagation();
    if (readSet.has(id)) return;
    const nextRead = [...readIds, id];
    setReadIds(nextRead);
    persistState(nextRead, dismissedIds);
  };

  const handleMarkAllRead = () => {
    const nextRead = Array.from(new Set([...readIds, ...notifications.map((n) => n.id)]));
    setReadIds(nextRead);
    persistState(nextRead, dismissedIds);
  };

  const handleClearAll = () => {
    const nextDismissed = Array.from(new Set([...dismissedIds, ...notifications.map((n) => n.id)]));
    setDismissedIds(nextDismissed);
    persistState(readIds, nextDismissed);
  };

  const handleRestoreNotifications = () => {
    setDismissedIds([]);
    persistState(readIds, []);
  };

  const handleNotificationClick = (item) => {
    handleMarkAsRead(item.id);
    if (item.to) {
      setIsOpen(false);
      navigate(item.to);
    }
  };

  return (
    <div ref={containerRef} className="relative">
      {/* Bell Trigger */}
      <button
        type="button"
        onClick={() => setIsOpen((prev) => !prev)}
        className={`relative p-2 rounded-lg transition-colors flex items-center justify-center ${isOpen
            ? 'bg-inverse-surface text-primary-container'
            : 'text-secondary hover:text-on-surface hover:bg-surface-container-high'
          }`}
        title="Notifications Center"
        aria-label={`Notifications (${unreadCount} unread)`}
        aria-expanded={isOpen}
        aria-haspopup="true"
      >
        <Bell className="w-5 h-5" />
        {unreadCount > 0 && (
          <span
            data-testid="notification-unread-badge"
            className="absolute -top-0.5 -right-0.5 min-w-[17px] h-[17px] px-1 rounded-full bg-primary-container text-on-primary-fixed font-hanken text-[10px] font-bold flex items-center justify-center ring-2 ring-surface tabular-nums"
          >
            {unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown Panel */}
      {isOpen && (
        <div
          role="dialog"
          aria-label="Smart Notification Center"
          className="fixed left-3 right-3 top-[68px] sm:absolute sm:left-auto sm:right-0 sm:top-full sm:mt-2 sm:w-[400px] max-h-[calc(100vh-88px)] bg-surface-container-lowest text-on-surface border border-outline-variant/75 rounded-2xl shadow-2xl overflow-hidden flex flex-col z-50 animate-panel-expand"
        >
          {/* Panel Header */}
          <div className="px-4 py-3.5 bg-inverse-surface border-b border-outline/25 flex items-center justify-between gap-2 shrink-0">
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-primary-container/15 border border-primary-container/30 text-primary-container flex items-center justify-center shrink-0">
                <Bell className="w-4 h-4" />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-2">
                  <h2 className="font-hanken text-sm font-bold text-inverse-on-surface tracking-tight">
                    Notification Center
                  </h2>
                  <span className="px-1.5 py-0.5 rounded bg-primary-container text-on-primary-fixed font-label-caps-sm text-[9px] font-bold uppercase tabular-nums">
                    {unreadCount} New
                  </span>
                </div>
                <p className="font-body-sm text-[11px] text-inverse-on-surface/75 truncate">
                  {weekdayName} daily telemetry & briefings
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1 shrink-0">
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={handleMarkAllRead}
                  className="px-2 py-1 rounded-md text-[10px] font-label-caps-sm uppercase tracking-wider text-primary-container hover:bg-white/10 transition-colors flex items-center gap-1"
                  title="Mark all notifications as read"
                >
                  <CheckCheck className="w-3.5 h-3.5" />
                  <span className="hidden sm:inline">Mark all</span>
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  type="button"
                  onClick={handleClearAll}
                  className="p-1.5 rounded-md text-inverse-on-surface/75 hover:text-inverse-on-surface hover:bg-white/10 transition-colors"
                  aria-label="Clear all notifications"
                  title="Clear all notifications"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                </button>
              )}
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-1.5 rounded-md text-inverse-on-surface/75 hover:text-inverse-on-surface hover:bg-white/10 transition-colors"
                aria-label="Close notifications"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
          </div>

          {/* Notification Items List or Empty State */}
          <div className="flex-1 overflow-y-auto divide-y divide-surface-variant max-h-[60vh]">
            {notifications.length === 0 ? (
              <div className="p-8 text-center space-y-3">
                <div className="w-11 h-11 rounded-xl bg-surface-container-low border border-outline-variant text-primary flex items-center justify-center mx-auto">
                  <CheckCheck className="w-5 h-5" />
                </div>
                <div className="space-y-1">
                  <div className="font-hanken text-sm font-semibold text-on-surface">
                    All Caught Up
                  </div>
                  <p className="font-body-sm text-xs text-secondary max-w-[260px] mx-auto leading-relaxed">
                    No active alerts right now. Check back after updating your workout split, meals, or weigh-ins.
                  </p>
                </div>
                {dismissedIds.length > 0 && (
                  <button
                    type="button"
                    onClick={handleRestoreNotifications}
                    className="btn-kinetic-accent py-1.5 px-3 text-[10px]"
                  >
                    Restore Today&apos;s Briefings
                  </button>
                )}
              </div>
            ) : (
              notifications.map((item) => {
                const isRead = readSet.has(item.id);
                const meta = CATEGORY_META[item.category] || CATEGORY_META.tip;
                const Icon = meta.icon;

                return (
                  <div
                    key={item.id}
                    onClick={() => handleNotificationClick(item)}
                    role={item.to ? 'button' : undefined}
                    tabIndex={item.to ? 0 : undefined}
                    onKeyDown={(e) => {
                      if (item.to && (e.key === 'Enter' || e.key === ' ')) {
                        e.preventDefault();
                        handleNotificationClick(item);
                      }
                    }}
                    className={`p-3.5 sm:p-4 transition-colors flex items-start gap-3 ${item.to ? 'cursor-pointer hover:bg-surface-container' : ''
                      } ${isRead ? 'bg-surface-container-lowest opacity-75' : 'bg-surface-container-low'}`}
                  >
                    {/* Category Icon */}
                    <div
                      className={`w-8 h-8 rounded-lg border flex items-center justify-center shrink-0 mt-0.5 ${isRead
                          ? 'bg-surface-container border-outline-variant text-outline'
                          : 'bg-primary/15 border-primary/35 text-primary'
                        }`}
                    >
                      <Icon className="w-4 h-4" />
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0 space-y-1">
                      <div className="flex items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center px-2 py-0.5 rounded border font-label-caps-sm text-[9px] uppercase tracking-wider ${meta.pillClass}`}
                        >
                          {meta.label}
                        </span>
                        <span className="font-body-sm text-[10px] text-outline shrink-0">
                          {item.timestamp}
                        </span>
                      </div>

                      <div className="flex items-start justify-between gap-2">
                        <h3
                          className={`font-hanken text-[13px] leading-snug ${isRead
                              ? 'font-medium text-on-surface/75'
                              : 'font-bold text-on-surface'
                            }`}
                        >
                          {item.title}
                        </h3>

                        {!isRead && (
                          <button
                            type="button"
                            onClick={(e) => handleMarkAsRead(item.id, e)}
                            title="Mark as read"
                            aria-label={`Mark "${item.title}" as read`}
                            className="p-1 rounded hover:bg-primary/15 text-primary shrink-0 flex items-center gap-1"
                          >
                            <span className="w-2 h-2 rounded-full bg-primary" aria-hidden="true" />
                            <Check className="w-3 h-3" />
                          </button>
                        )}
                      </div>

                      <p className="font-body-sm text-xs text-secondary leading-relaxed">
                        {item.body}
                      </p>
                    </div>
                  </div>
                );
              })
            )}
          </div>

          {/* Panel Footer: Profile Quick Access */}
          {onOpenAuth && (
            <div className="px-4 py-2.5 bg-inverse-surface border-t border-outline/25 flex items-center justify-between gap-2 shrink-0">
              <span className="font-body-sm text-[11px] text-inverse-on-surface/75 truncate">
                {user?.name
                  ? `Active: ${user.name}`
                  : user && !isGuestProfile(user)
                    ? (user.email || 'Signed-in account')
                    : user?.isGuest
                      ? 'Guest telemetry session'
                      : 'Not signed in'}
              </span>
              <button
                type="button"
                onClick={() => {
                  setIsOpen(false);
                  onOpenAuth();
                }}
                className="font-label-caps-sm text-[10px] uppercase tracking-wider text-primary-container hover:text-inverse-on-surface transition-colors flex items-center gap-1.5 shrink-0"
              >
                <UserCheck className="w-3.5 h-3.5" />
                <span>{user ? 'Cadet Profile' : 'Sign In / Profile'}</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
