import React, { useState, useEffect, useRef, lazy, Suspense } from 'react';
import { Routes, Route, useLocation, useNavigate } from 'react-router-dom';
import Sidebar from './components/Sidebar';
import Header from './components/Header';
import Footer from './components/Footer';
import AuthModal from './components/AuthModal';
import SearchOverlay from './components/SearchOverlay';
import NetworkStatusPill from './components/NetworkStatusPill';

const RationAIChat = lazy(() => import('./components/RationAIChat'));

const Home = lazy(() => import('./pages/Home'));
const WorkoutPage = lazy(() => import('./pages/WorkoutPage'));
const MessMenuPage = lazy(() => import('./pages/MessMenuPage'));
const HostelHacksPage = lazy(() => import('./pages/HostelHacksPage'));
const DashboardPage = lazy(() => import('./pages/DashboardPage'));

import { STANDARD_HOSTEL_WEEKLY_PRESET } from './data/messMenuPresets';
import { HOSTEL_STAPLE_INVENTORY } from './data/hostelRecipes';
import { DEFAULT_CUSTOM_WORKOUT_SCHEDULE } from './data/workoutData';
import { calculateDynamicMacros, calculateDailyMenuTotals } from './utils/macroCalculator';
import { useAuth } from './context/AuthContext';
import { useTheme } from './context/ThemeContext';
import { 
  fetchProfile,
  fetchWeeklyMenu, 
  syncWeeklyMenu, 
  fetchInventory,
  syncInventory,
  fetchWeightLogs, 
  syncWeightLogs,
  fetchCustomWorkout,
  syncCustomWorkout,
  fetchCustomExercises,
  saveCustomExercise,
  deleteCustomExercise,
  fetchUserPreference,
  getFreshWeighInHistory 
} from './lib/supabase';

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

export default function App() {
  const {
    user,
    setUser,
    updateProfile,
    oauthError,
    oauthRedirectReady,
    consumeOAuthRedirect,
  } = useAuth();
  const { syncThemeForUser } = useTheme();
  const navigate = useNavigate();
  const location = useLocation();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isSearchOpen, setIsSearchOpen] = useState(false);
  const [isAuthOpen, setIsAuthOpen] = useState(false);

  // Surface OAuth cancellation or callback errors immediately inside AuthModal
  useEffect(() => {
    if (oauthError) {
      setIsAuthOpen(true);
    }
  }, [oauthError]);

  // Open dashboard cleanly after successful OAuth callback authentication
  useEffect(() => {
    if (oauthRedirectReady && user && !user.isGuest) {
      consumeOAuthRedirect();
      setIsAuthOpen(false);
      if (location.pathname !== '/dashboard') {
        navigate('/dashboard', { replace: true });
      }
    }
  }, [oauthRedirectReady, user, location.pathname, navigate, consumeOAuthRedirect]);

  // User-scoped Weekly 7x4 Mess Menu State
  const [weeklyMenu, setWeeklyMenuState] = useState(STANDARD_HOSTEL_WEEKLY_PRESET);
  const weeklyMenuRef = useRef(weeklyMenu);
  weeklyMenuRef.current = weeklyMenu;

  // User-scoped Hostel Inventory State
  const [inventory, setInventoryState] = useState(HOSTEL_STAPLE_INVENTORY);
  const inventoryRef = useRef(inventory);
  inventoryRef.current = inventory;

  // User-scoped Weigh-In History
  const [weighInHistory, setWeighInHistoryState] = useState(() => getFreshWeighInHistory(user));
  const weighInHistoryRef = useRef(weighInHistory);
  weighInHistoryRef.current = weighInHistory;

  // User-scoped Custom Workout Schedule State (null clears Header on logout/account switch)
  const [customWorkoutSchedule, setCustomWorkoutScheduleState] = useState(null);
  const customWorkoutRef = useRef(customWorkoutSchedule);
  customWorkoutRef.current = customWorkoutSchedule;

  // User-scoped Custom Exercises Library
  const [customExercises, setCustomExercisesState] = useState([]);

  // User-scoped Nutrition & Notification Overrides (synced via user_preferences)
  const [calorieTargetOverride, setCalorieTargetOverride] = useState(null);
  const [notificationPreferences, setNotificationPreferences] = useState(null);

  const activeUserScopeId = user ? (user.id || (user.isGuest ? 'guest' : user.email?.toLowerCase() || 'guest')) : 'anonymous';
  const isSwitchingUserRef = useRef(false);
  const dataLoadSeqRef = useRef(0);
  const activeUserRef = useRef(user);
  activeUserRef.current = user;

  // Reactive Loader: Clear previous user's state immediately, then load isolated data for active user
  useEffect(() => {
    let isMounted = true;
    const mySeq = ++dataLoadSeqRef.current;
    isSwitchingUserRef.current = true;

    const resetMenu = JSON.parse(JSON.stringify(STANDARD_HOSTEL_WEEKLY_PRESET));
    const resetInv = JSON.parse(JSON.stringify(HOSTEL_STAPLE_INVENTORY));

    weeklyMenuRef.current = resetMenu;
    inventoryRef.current = resetInv;
    weighInHistoryRef.current = [];
    customWorkoutRef.current = null;

    setWeeklyMenuState(resetMenu);
    setInventoryState(resetInv);
    setWeighInHistoryState([]);
    setCustomWorkoutScheduleState(null);
    setCustomExercisesState([]);
    setCalorieTargetOverride(null);
    setNotificationPreferences(null);

    async function loadScopedUserData() {
      const targetUser = activeUserRef.current;
      if (!targetUser) {
        if (isMounted && dataLoadSeqRef.current === mySeq) {
          isSwitchingUserRef.current = false;
        }
        return;
      }

      const [menu, inv, logs, savedCustomWorkout, userCustomExs, _theme, calOverride, notifPrefs] = await Promise.all([
        fetchWeeklyMenu(targetUser, STANDARD_HOSTEL_WEEKLY_PRESET),
        fetchInventory(targetUser, HOSTEL_STAPLE_INVENTORY),
        fetchWeightLogs(targetUser),
        fetchCustomWorkout(targetUser, DEFAULT_CUSTOM_WORKOUT_SCHEDULE),
        fetchCustomExercises(targetUser),
        syncThemeForUser(targetUser),
        fetchUserPreference('calorie_target_override', null, targetUser, 'ironration_calorie_target_override'),
        fetchUserPreference('notification_preferences', null, targetUser, 'ironration_notification_preferences'),
      ]);

      if (isMounted && dataLoadSeqRef.current === mySeq) {
        const nextSchedule =
          Array.isArray(savedCustomWorkout) && savedCustomWorkout.length === 7
            ? savedCustomWorkout
            : DEFAULT_CUSTOM_WORKOUT_SCHEDULE;

        weeklyMenuRef.current = menu;
        inventoryRef.current = inv;
        weighInHistoryRef.current = logs;
        customWorkoutRef.current = nextSchedule;

        setWeeklyMenuState(menu);
        setInventoryState(inv);
        setWeighInHistoryState(logs);
        setCustomWorkoutScheduleState(nextSchedule);
        setCustomExercisesState(Array.isArray(userCustomExs) ? userCustomExs : []);
        setCalorieTargetOverride(calOverride && typeof calOverride === 'object' ? calOverride : null);
        setNotificationPreferences(notifPrefs && typeof notifPrefs === 'object' ? notifPrefs : null);
        isSwitchingUserRef.current = false;
      }
    }

    loadScopedUserData();

    return () => {
      isMounted = false;
    };
  }, [activeUserScopeId, syncThemeForUser]);

  // Wrapped Setters that compute next state cleanly outside React state updaters (StrictMode-safe)
  const setWeeklyMenu = (update) => {
    const next = typeof update === 'function' ? update(weeklyMenuRef.current) : update;
    weeklyMenuRef.current = next;
    setWeeklyMenuState(next);
    const activeUser = activeUserRef.current;
    if (activeUser && !isSwitchingUserRef.current) {
      syncWeeklyMenu(next, activeUser);
    }
  };

  const setInventory = (update) => {
    const next = typeof update === 'function' ? update(inventoryRef.current) : update;
    inventoryRef.current = next;
    setInventoryState(next);
    const activeUser = activeUserRef.current;
    if (activeUser && !isSwitchingUserRef.current) {
      syncInventory(next, activeUser);
    }
  };

  const setWeighInHistory = (update) => {
    const next = typeof update === 'function' ? update(weighInHistoryRef.current) : update;
    weighInHistoryRef.current = next;
    setWeighInHistoryState(next);
    const activeUser = activeUserRef.current;
    if (activeUser && !isSwitchingUserRef.current) {
      syncWeightLogs(next, activeUser);
    }
  };

  const setCustomWorkoutSchedule = (update) => {
    const prev = customWorkoutRef.current;
    const base = Array.isArray(prev) && prev.length === 7 ? prev : DEFAULT_CUSTOM_WORKOUT_SCHEDULE;
    const next = typeof update === 'function' ? update(base) : update;
    customWorkoutRef.current = next;
    setCustomWorkoutScheduleState(next);
    const activeUser = activeUserRef.current;
    if (activeUser && !isSwitchingUserRef.current) {
      syncCustomWorkout(next, activeUser);
    }
  };

  const handleSaveCustomExercise = async (exercise) => {
    const activeUser = activeUserRef.current;
    if (!activeUser || isSwitchingUserRef.current) return null;
    const saved = await saveCustomExercise(exercise, activeUser);
    if (saved) {
      setCustomExercisesState(prev => {
        const filtered = prev.filter(
          item => !(item.name?.toLowerCase() === saved.name.toLowerCase() && item.muscle === saved.muscle)
        );
        return [saved, ...filtered];
      });
    }
    return saved;
  };

  const handleDeleteCustomExercise = async (exerciseName, muscleGroup) => {
    const activeUser = activeUserRef.current;
    if (!activeUser || isSwitchingUserRef.current) return;
    setCustomExercisesState(prev =>
      prev.filter(item => !(item.name === exerciseName && (!muscleGroup || item.muscle === muscleGroup)))
    );
    await deleteCustomExercise(exerciseName, muscleGroup, activeUser);
  };

  const handleRationAIDatabaseMutated = async (mutatedModules = []) => {
    const targetUser = activeUserRef.current;
    const seqSnapshot = dataLoadSeqRef.current;
    if (!targetUser || !Array.isArray(mutatedModules) || mutatedModules.length === 0) return;

    const mods = new Set(mutatedModules);
    if (mods.has('profile') || mods.has('weight')) {
      const [freshProfile, freshLogs] = await Promise.all([
        targetUser.id ? fetchProfile(targetUser.id) : Promise.resolve(null),
        fetchWeightLogs(targetUser),
      ]);
      if (dataLoadSeqRef.current !== seqSnapshot) return;
      if (freshProfile && setUser) setUser(freshProfile);
      if (Array.isArray(freshLogs)) {
        weighInHistoryRef.current = freshLogs;
        setWeighInHistoryState(freshLogs);
      }
    }
    if (mods.has('nutrition')) {
      const [freshMenu, freshCal] = await Promise.all([
        fetchWeeklyMenu(targetUser, STANDARD_HOSTEL_WEEKLY_PRESET),
        fetchUserPreference('calorie_target_override', null, targetUser, 'ironration_calorie_target_override'),
      ]);
      if (dataLoadSeqRef.current !== seqSnapshot) return;
      weeklyMenuRef.current = freshMenu;
      setWeeklyMenuState(freshMenu);
      setCalorieTargetOverride(freshCal && typeof freshCal === 'object' ? freshCal : null);
    }
    if (mods.has('inventory')) {
      const freshInv = await fetchInventory(targetUser, HOSTEL_STAPLE_INVENTORY);
      if (dataLoadSeqRef.current !== seqSnapshot) return;
      inventoryRef.current = freshInv;
      setInventoryState(freshInv);
    }
    if (mods.has('workout')) {
      const [freshSchedule, freshCustomEx] = await Promise.all([
        fetchCustomWorkout(targetUser, DEFAULT_CUSTOM_WORKOUT_SCHEDULE),
        fetchCustomExercises(targetUser),
      ]);
      if (dataLoadSeqRef.current !== seqSnapshot) return;
      const nextSchedule =
        Array.isArray(freshSchedule) && freshSchedule.length === 7
          ? freshSchedule
          : DEFAULT_CUSTOM_WORKOUT_SCHEDULE;
      customWorkoutRef.current = nextSchedule;
      setCustomWorkoutScheduleState(nextSchedule);
      setCustomExercisesState(Array.isArray(freshCustomEx) ? freshCustomEx : []);
    }
    if (mods.has('preferences')) {
      const freshNotif = await fetchUserPreference('notification_preferences', null, targetUser, 'ironration_notification_preferences');
      if (dataLoadSeqRef.current !== seqSnapshot) return;
      setNotificationPreferences(freshNotif && typeof freshNotif === 'object' ? freshNotif : null);
    }
  };

  // Compute live dynamic macro targets based on calibration (returns uncalibrated nulls if incomplete)
  const dynamicMacroTargets = calculateDynamicMacros({
    weightKg: user?.weight ?? null,
    heightCm: user?.height ?? null,
    age: user?.age ?? null,
    goal: user?.goal ?? null,
    activityLevel: user?.activityLevel ?? 1.45,
    calorieTargetOverride: calorieTargetOverride?.calories ?? null,
  });

  // Calculate today's actual weekday totals using the single macro helper
  const weekdayNames = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  const todayWeekday = weekdayNames[new Date().getDay()];
  const todayMeals = weeklyMenu?.[todayWeekday] || {};
  const todayTotals = calculateDailyMenuTotals(todayMeals);
  const todayProtein = todayTotals.protein;
  const todayCalories = todayTotals.calories;
  const todayWorkoutEntry = Array.isArray(customWorkoutSchedule)
    ? customWorkoutSchedule.find((d) => d?.day?.toLowerCase() === todayWeekday.toLowerCase())
    : null;
  const activeSplitLabel = todayWorkoutEntry
    ? (todayWorkoutEntry.isRest ? 'Recovery Day' : (todayWorkoutEntry.tabLabel || todayWorkoutEntry.name || 'Custom Split'))
    : '7-Day PPL';

  // Global search keyboard shortcuts
  useEffect(() => {
    const handleKeyDown = (e) => {
      if ((e.key === '/' && document.activeElement.tagName !== 'INPUT' && document.activeElement.tagName !== 'TEXTAREA') ||
          ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k')) {
        e.preventDefault();
        setIsSearchOpen(true);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  return (
    <div className="min-h-screen bg-surface text-on-surface font-sans selection:bg-primary-container selection:text-on-primary-fixed">
      <ScrollToTop />

      {/* Network Status Pill (Offline / Online Toast) */}
      <NetworkStatusPill />

      {/* Stitch Kinetic Atelier Left Sidebar */}
      <Sidebar 
        isOpen={isSidebarOpen}
        onClose={() => setIsSidebarOpen(false)}
        onOpenAuth={() => setIsAuthOpen(true)}
        user={user}
      />

      {/* Main Content Area Offset for Desktop Sidebar */}
      <div className="pl-0 lg:pl-64 flex flex-col min-h-screen transition-all duration-300">
        {/* Stitch Glassmorphic Header */}
        <Header 
          onToggleSidebar={() => setIsSidebarOpen(prev => !prev)}
          onOpenSearch={() => setIsSearchOpen(true)}
          onOpenAuth={() => setIsAuthOpen(true)}
          user={user}
          weeklyMenu={weeklyMenu}
          macroTargets={dynamicMacroTargets}
          weighInHistory={weighInHistory}
          customWorkoutSchedule={customWorkoutSchedule}
          notificationPreferences={notificationPreferences}
        />

        {/* Routed Page Container */}
        <main className="flex-1 pt-16 bg-surface min-h-[calc(100vh-4rem)]">
          <Suspense fallback={
            <div 
              aria-live="polite" 
              role="status" 
              className="flex items-center justify-center min-h-[50vh] text-secondary text-sm font-medium"
            >
              Loading telemetry data...
            </div>
          }>
            <Routes>
              <Route 
                path="/" 
                element={
                  <Home 
                    user={user} 
                    macroTargets={dynamicMacroTargets} 
                    todayTotals={todayTotals}
                    activeSplitLabel={activeSplitLabel}
                  />
                } 
              />
              <Route 
                path="/workout" 
                element={
                  <WorkoutPage
                    user={user}
                    setUser={setUser}
                    customWorkoutSchedule={customWorkoutSchedule}
                    setCustomWorkoutSchedule={setCustomWorkoutSchedule}
                    customExercises={customExercises}
                    onSaveCustomExercise={handleSaveCustomExercise}
                    onDeleteCustomExercise={handleDeleteCustomExercise}
                  />
                } 
              />
              <Route 
                path="/meals" 
                element={
                  <MessMenuPage 
                    user={user} 
                    setUser={setUser}
                    updateProfile={updateProfile}
                    macroTargets={dynamicMacroTargets}
                    calorieTargetOverride={calorieTargetOverride?.calories ?? null}
                    weeklyMenu={weeklyMenu}
                    setWeeklyMenu={setWeeklyMenu}
                  />
                } 
              />
              <Route 
                path="/hacks" 
                element={
                  <HostelHacksPage
                    user={user}
                    inventory={inventory}
                    setInventory={setInventory}
                  />
                } 
              />
              <Route 
                path="/dashboard" 
                element={
                  <DashboardPage 
                    user={user}
                    setUser={setUser}
                    updateProfile={updateProfile}
                    weighInHistory={weighInHistory}
                    setWeighInHistory={setWeighInHistory}
                    macroTargets={dynamicMacroTargets}
                  />
                } 
              />
              <Route 
                path="*" 
                element={
                  <Home 
                    user={user} 
                    macroTargets={dynamicMacroTargets} 
                    todayTotals={todayTotals}
                    activeSplitLabel={activeSplitLabel}
                  />
                } 
              />
            </Routes>
          </Suspense>
        </main>

        {/* Global Footer */}
        <Footer />
      </div>

      {/* Search Overlay */}
      <SearchOverlay 
        isOpen={isSearchOpen} 
        onClose={() => setIsSearchOpen(false)} 
      />

      {/* Auth / Profile Modal */}
      <AuthModal 
        isOpen={isAuthOpen} 
        onClose={() => setIsAuthOpen(false)}
        user={user}
        setUser={setUser}
      />

      {/* Floating Conversational RationAI Chat Assistant (Lazy Loaded) */}
      <Suspense fallback={null}>
        <RationAIChat
          user={user}
          macroTargets={dynamicMacroTargets}
          proteinGap={dynamicMacroTargets?.protein != null ? Math.max(0, dynamicMacroTargets.protein - todayProtein) : null}
          inventory={inventory}
          weeklyMenu={weeklyMenu}
          weighInHistory={weighInHistory}
          onOpenAuth={() => setIsAuthOpen(true)}
          onDatabaseMutated={handleRationAIDatabaseMutated}
        />
      </Suspense>
    </div>
  );
}
