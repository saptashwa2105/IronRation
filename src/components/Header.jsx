import React, { useState, useEffect, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { Sun, Moon } from 'lucide-react';
import {
  CUSTOM_WORKOUT_UPDATED_EVENT,
  deriveTodayWorkoutFromSchedule,
  getUserScopeKey,
  readCachedCustomWorkout,
} from '../lib/supabase';
import { useTheme } from '../context/ThemeContext';
import NotificationCenter from './NotificationCenter';

const DAILY_DIRECTIVES = [
  'Discipline today compounds into strength tomorrow.',
  'Fuel with intent — hit today’s protein baseline.',
  'Controlled reps and steady recovery win the week.',
  'Consistency beats intensity when building iron habits.',
  'Hydrate early, train sharp, recover purposefully.',
  'Earn every rep with clean form and full focus.',
  'Small daily executions forge lasting physical discipline.',
];

function getTimeGreeting(date) {
  const hour = date.getHours();
  if (hour < 12) return 'Good Morning';
  if (hour < 17) return 'Good Afternoon';
  return 'Good Evening';
}

export default function Header({
  onToggleSidebar,
  onOpenSearch,
  onOpenAuth,
  user,
  weeklyMenu,
  macroTargets,
  weighInHistory,
  customWorkoutSchedule,
  notificationPreferences,
}) {
  const { theme, toggleTheme } = useTheme();
  const [now, setNow] = useState(() => new Date());
  const expectedScopeKey = user ? getUserScopeKey('ironration_custom_workout', user) : null;
  const [liveWorkoutState, setLiveWorkoutState] = useState(null);

  // Clear any previous user's live workout override immediately when user/scope or parent prop changes
  useEffect(() => {
    setLiveWorkoutState(null);
  }, [expectedScopeKey, customWorkoutSchedule]);

  // Synchronize Header immediately when the active user's custom workout updates
  useEffect(() => {
    if (typeof window === 'undefined' || !expectedScopeKey) return undefined;
    const handleCustomWorkoutUpdated = (event) => {
      const detail = event?.detail;
      if (!detail || detail.scopeKey !== expectedScopeKey) return;
      if (Array.isArray(detail.schedule)) {
        setLiveWorkoutState({
          scopeKey: expectedScopeKey,
          schedule: detail.schedule,
        });
      }
    };
    window.addEventListener(CUSTOM_WORKOUT_UPDATED_EVENT, handleCustomWorkoutUpdated);
    return () => {
      window.removeEventListener(CUSTOM_WORKOUT_UPDATED_EVENT, handleCustomWorkoutUpdated);
    };
  }, [expectedScopeKey]);

  // Refresh clock every minute so greeting and calendar date stay accurate across boundaries
  useEffect(() => {
    const intervalId = setInterval(() => {
      setNow(new Date());
    }, 60000);
    return () => clearInterval(intervalId);
  }, []);

  const greeting = getTimeGreeting(now);
  const firstName = user?.name ? String(user.name).trim().split(/\s+/)[0] : '';

  const todayFormatted = useMemo(
    () =>
      new Intl.DateTimeFormat('en-US', {
        weekday: 'short',
        day: 'numeric',
        month: 'short',
      }).format(now),
    [now]
  );

  const compactDate = useMemo(
    () =>
      new Intl.DateTimeFormat('en-US', {
        day: 'numeric',
        month: 'short',
      }).format(now),
    [now]
  );

  const weekdayName = useMemo(
    () =>
      new Intl.DateTimeFormat('en-US', {
        weekday: 'long',
      }).format(now),
    [now]
  );

  // Deterministic daily motivational cue derived from current local date
  const dailyDirective = useMemo(() => {
    const dayIndex = Math.floor(
      Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()) / 86400000
    );
    return DAILY_DIRECTIVES[dayIndex % DAILY_DIRECTIVES.length];
  }, [now]);

  // Only surface today's workout label for the active user's saved custom schedule
  const effectiveCustomSchedule = useMemo(() => {
    if (!user || !expectedScopeKey) return null;
    if (liveWorkoutState && liveWorkoutState.scopeKey === expectedScopeKey) {
      return liveWorkoutState.schedule;
    }
    if (Array.isArray(customWorkoutSchedule)) {
      return customWorkoutSchedule;
    }
    return readCachedCustomWorkout(user);
  }, [user, expectedScopeKey, liveWorkoutState, customWorkoutSchedule]);

  const todayWorkout = useMemo(
    () => deriveTodayWorkoutFromSchedule(effectiveCustomSchedule, weekdayName),
    [effectiveCustomSchedule, weekdayName]
  );

  return (
    <header className="fixed top-0 left-0 lg:left-64 right-0 h-16 bg-surface/90 backdrop-blur-xl border-b border-surface-variant z-40 flex items-center justify-between gap-2 sm:gap-4 px-3 sm:px-6 lg:px-space-lg transition-all duration-300">
      {/* Left: Mobile Toggle & Daily Intelligence Bar */}
      <div className="flex items-center gap-2 sm:gap-3 min-w-0 flex-1">
        {/* Mobile Hamburger Drawer Trigger */}
        <button
          type="button"
          onClick={onToggleSidebar}
          className="lg:hidden p-2 text-on-surface hover:bg-surface-container rounded-lg transition-colors flex items-center justify-center shrink-0"
          aria-label="Open navigation menu"
        >
          <span className="material-symbols-outlined text-2xl">menu</span>
        </button>

        {/* Daily Intelligence Bar (Charcoal Surface + Olive/Kinetic Lime Accents) */}
        <div
          data-testid="daily-intelligence-bar"
          className="flex items-center gap-2.5 px-2.5 sm:px-3.5 py-1.5 rounded-xl bg-inverse-surface text-inverse-on-surface border border-outline/30 shadow-sm min-w-0 max-w-full"
        >
          <span
            className="w-2 h-2 rounded-full bg-primary-container shrink-0 animate-pulse shadow-[0_0_8px_rgba(182,232,137,0.55)]"
            aria-hidden="true"
          />

          <div className="flex flex-col min-w-0">
            <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
              <span className="font-headline-sm text-xs sm:text-[13px] font-bold text-inverse-on-surface tracking-tight truncate">
                {greeting}{firstName ? `, ${firstName}` : ''}
              </span>

              <span className="text-outline/60 text-[10px] shrink-0" aria-hidden="true">•</span>

              <span className="sm:hidden font-label-caps-sm text-[10px] uppercase tracking-wider text-primary-container shrink-0">
                {compactDate}
              </span>
              <span className="hidden sm:inline font-label-caps-sm text-[10px] uppercase tracking-wider text-primary-container shrink-0">
                {todayFormatted}
              </span>
            </div>

            <p className="hidden sm:block font-body-sm text-[11px] text-inverse-on-surface/75 leading-tight truncate">
              {dailyDirective}
            </p>
          </div>

          {todayWorkout && (
            <Link
              to="/workout"
              title={`Open today's scheduled workout: ${todayWorkout.label}`}
              className="hidden xl:inline-flex items-center gap-1.5 pl-2.5 ml-0.5 border-l border-outline/25 font-label-caps-sm text-[10px] uppercase tracking-wider text-primary-container hover:text-inverse-on-surface transition-colors shrink-0"
            >
              <span className="material-symbols-outlined text-sm text-primary-container">fitness_center</span>
              <span className="max-w-[140px] truncate">{todayWorkout.label}</span>
            </Link>
          )}
        </div>
      </div>

      {/* Right: Search Input, Notifications & Start Session CTA */}
      <div className="flex items-center gap-1.5 sm:gap-space-md shrink-0">
        {/* Search Overlay Trigger */}
        <button
          type="button"
          onClick={onOpenSearch}
          className="relative flex items-center text-left group"
          title="Quick Search (Ctrl + K or /)"
          aria-label="Search exercises, mess menu, biometrics"
        >
          <span className="material-symbols-outlined absolute left-2.5 sm:left-3 text-outline text-lg pointer-events-none group-hover:text-on-surface transition-colors">
            search
          </span>
          <input
            readOnly
            type="text"
            placeholder="Search..."
            className="w-24 sm:w-44 md:w-52 xl:w-64 h-9 pl-8 sm:pl-9 pr-2 sm:pr-8 bg-surface-container-lowest border border-surface-variant rounded-lg font-body-sm text-body-sm text-on-surface placeholder:text-outline cursor-pointer focus:outline-none group-hover:border-on-surface transition-colors"
          />
          <kbd className="absolute right-2.5 hidden sm:inline-block px-1.5 py-0.5 text-[10px] font-mono bg-surface-container-low border border-surface-variant rounded text-outline group-hover:text-on-surface transition-colors">
            /
          </kbd>
        </button>

        {/* Theme Mode Toggle (Dark / Light) */}
        <button
          type="button"
          onClick={toggleTheme}
          aria-label={theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode'}
          aria-pressed={theme === 'light'}
          title={theme === 'dark' ? 'Switch to Light Mode' : 'Switch to Dark Mode'}
          data-testid="header-theme-toggle"
          className="h-9 px-2 sm:px-2.5 rounded-lg border border-surface-variant bg-surface-container-lowest hover:bg-surface-container-high text-on-surface transition-colors flex items-center gap-1.5 shrink-0 select-none"
        >
          {theme === 'dark' ? (
            <Sun className="w-4 h-4 text-primary-container" aria-hidden="true" />
          ) : (
            <Moon className="w-4 h-4 text-primary" aria-hidden="true" />
          )}
          <span className="hidden md:inline font-label-caps-sm text-[10px] uppercase tracking-wider font-semibold text-on-surface-variant">
            {theme === 'dark' ? 'Dark' : 'Light'}
          </span>
        </button>

        {/* Smart Notification Center */}
        <NotificationCenter
          user={user}
          weeklyMenu={weeklyMenu}
          macroTargets={macroTargets}
          weighInHistory={weighInHistory}
          customWorkoutSchedule={effectiveCustomSchedule}
          notificationPreferences={notificationPreferences}
          onOpenAuth={onOpenAuth}
          now={now}
        />

        {/* Quick Launch CTA: Start Session */}
        <Link
          to="/workout"
          className="flex items-center gap-space-xs h-9 px-2.5 sm:px-space-md bg-inverse-surface text-inverse-on-surface rounded-lg font-label-caps-md text-label-caps-md uppercase tracking-wider hover:opacity-90 transition-all border border-outline/30 shrink-0 select-none shadow-sm"
        >
          <span className="material-symbols-outlined text-primary-container text-base font-bold">
            play_arrow
          </span>
          <span className="hidden sm:inline">+ Start Session</span>
        </Link>
      </div>
    </header>
  );
}
