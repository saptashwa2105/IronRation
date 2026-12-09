import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { useLocation, useNavigate } from 'react-router-dom';
import {
  Dumbbell,
  Home as HomeIcon,
  BookOpen,
  Layers,
  Sliders,
  Flame,
  Clock,
  Shield,
  CheckCircle2,
  Filter,
  Plus,
  Sparkles,
  Info,
  Calendar,
  Zap,
  RotateCcw,
  FileDown,
  Trash2,
  RefreshCw,
  Edit3,
  X,
  Check,
  Activity,
  Moon,
  Sun,
  Tag,
  ArrowRight,
  ChevronDown,
  Settings2,
  Maximize2
} from 'lucide-react';
import {
  MUSCLE_GROUPS,
  GYM_EXERCISE_DATABASE,
  WORKOUT_TEMPLATES,
  HOME_WORKOUT_ROUTINES,
  HOME_CUSTOM_EXERCISES,
  CUSTOM_MUSCLE_TAGS,
  DEFAULT_CUSTOM_WORKOUT_SCHEDULE
} from '../data/workoutData';
import { exportToPdf } from '../utils/exportUtils';
import { fetchCustomWorkout, syncCustomWorkout, fetchUserPreference, syncUserPreference } from '../lib/supabase';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';
import ExerciseLibraryView from '../components/ExerciseLibraryView';

const DEFAULT_CUSTOM_SLOT_STATE = {
  ppl: {
    0: { slot3: "Incline Dumbbell Press", slot4: "Overhead Rope Cable Extension" },
    1: { slot3: "Chest-Supported T-Bar Row", slot4: "Incline Dumbbell Curl" },
    2: { slot3: "Leg Press (Low & Narrow Footing)", slot4: "Standing Heavy Calf Raises" },
    3: { slot3: "Cable Chest Fly (High-to-Low)", slot4: "Straight Bar Pushdowns" },
    4: { slot3: "Single-Arm Dumbbell Row", slot4: "Cross-Body Hammer Curls" },
    5: { slot3: "Bulgarian Split Squat", slot4: "Hanging Leg / Knee Raises" },
  },
  upper_lower: {
    0: { slot3: "Overhead Barbell Military Press", slot4: "Close-Grip Bench Press" },
    1: { slot3: "Leg Press (Low & Narrow Footing)", slot4: "Standing Heavy Calf Raises" },
    2: { slot3: "Hanging Leg / Knee Raises", slot4: "Behind-the-Back Wrist Curls" },
    3: { slot3: "Egyptian Cable Lateral Raise", slot4: "Incline Dumbbell Curl" },
    4: { slot3: "Bulgarian Split Squat", slot4: "Leg Extension Machine" },
    5: { slot3: "Overhead Rope Cable Extension", slot4: "Cable Woodchoppers" },
  }
};

const DEFAULT_SUNDAY_SLOTS = [
  { muscle: 'Shoulders', exercise: 'Egyptian Cable Lateral Raise' },
  { muscle: 'Biceps', exercise: 'Cross-Body Hammer Curls' },
  { muscle: 'Abs/Core', exercise: 'Ab Wheel Rollouts' },
  { muscle: 'Forearms', exercise: 'Heavy Farmer\'s Walks' }
];

const GYM_IMAGE_MAP = [
  { keywords: ['barbell bench press'], file: 'Barbell Bench Press Form Guide.png' },
  { keywords: ['overhead barbell', 'military press'], file: 'Overhead Barbell Military Press Guide.png' },
  { keywords: ['incline dumbbell press'], file: 'Incline Dumbbell Press Guide.png' },
  { keywords: ['overhead rope', 'tricep extension', 'cable extension'], file: 'Overhead Rope Cable Extension Guide.png' },
  { keywords: ['weighted chest dips', 'chest dips', 'dips'], file: 'Weighted Chest Dips Form Guide.png' },
  { keywords: ['cable chest fly', 'chest fly'], file: 'Cable Chest Fly_ High-to-Low Guide.png' },
  { keywords: ['close-grip bench', 'close grip bench'], file: 'Close-Grip Bench Press Guide.png' },
  { keywords: ['pushdown', 'straight bar pushdown'], file: 'Straight Bar Pushdowns_ Complete Form Guide.png' },
  { keywords: ['lateral raise', 'egyptian'], file: 'Egyptian Cable Lateral Raise Guide.png' },
  { keywords: ['lat pulldown', 'neutral-grip lat'], file: 'Neutral-Grip Lat Pulldown Guide.png' },
  { keywords: ['t-bar row', 'chest-supported'], file: 'Chest-Supported T-Bar Row Guide.png' },
  { keywords: ['single-arm dumbbell row', 'dumbbell row'], file: 'Single-Arm Dumbbell Row Guide.png' },
  { keywords: ['rear delt', 'pec deck', 'reverse pec'], file: 'Rear Delt Reverse Pec Deck Guide.png' },
  { keywords: ['preacher curl', 'ez-bar'], file: 'EZ-Bar Preacher Curl Guide.png' },
  { keywords: ['incline dumbbell curl'], file: 'Incline Dumbbell Curl Guide.png' },
  { keywords: ['hammer curl', 'cross-body'], file: 'Cross-Body Hammer Curl Guide.png' },
  { keywords: ['back squat', 'barbell squat', 'squat'], file: 'Barbell Back Squat Form Guide.png' },
  { keywords: ['romanian deadlift', 'rdl'], file: 'Romanian Deadlift Form Guide.png' },
  { keywords: ['deadlift'], file: 'Deadlift vs Romanian Deadlift Guide.png' },
  { keywords: ['leg press'], file: 'Leg Press_ Low and Narrow Footing Guide.png' },
  { keywords: ['bulgarian split'], file: 'Bulgarian Split Squat Form Guide.png' },
  { keywords: ['leg extension'], file: 'Leg Extension Machine Guide.png' },
  { keywords: ['lying leg curl', 'leg curl'], file: 'Lying Leg Curl Form Guide.png' },
  { keywords: ['hip thrust'], file: 'Barbell Hip Thrust Form Guide.png' },
  { keywords: ['standing', 'calf raise'], file: 'Standing Heavy Calf Raises Infographic.png' },
  { keywords: ['seated calf'], file: 'Seated Calf Raise Exercise Guide.png' },
  { keywords: ['ab wheel', 'rollout'], file: 'Ab Wheel Rollouts_ Complete Guide.png' },
  { keywords: ['hanging leg raise', 'leg raise'], file: 'Hanging Leg Raises Fitness Infographic.png' },
  { keywords: ['woodchopper'], file: 'Cable Woodchoppers Exercise Guide.png' },
  { keywords: ['wrist curl'], file: 'Behind-the-Back Wrist Curls Guide.png' },
  { keywords: ['farmer'], file: "Heavy Farmer's Walk Infographic.png" },
];

function getExerciseImage(exerciseName = '') {
  const lower = exerciseName.toLowerCase();
  const match = GYM_IMAGE_MAP.find(item => item.keywords.some(k => lower.includes(k)));
  const fileName = match ? match.file : 'Barbell Bench Press Form Guide.png';
  return `/assets/excercises/gym/${encodeURIComponent(fileName)}`;
}

const HOME_IMAGE_MAP = [
  { keywords: ['1.5 rep bulgarian', 'bulgarian split squat', 'bulgarian split'], file: '1.5 Rep Bulgarian Split Squat Guide.png' },
  { keywords: ['archer push-up', 'archer push', 'archer'], file: 'Archer_Push_Up.png' },
  { keywords: ['backpack bent-over', 'backpack', 'loaded bag'], file: 'Backpack Bent-Over Row Guide.png' },
  { keywords: ['band bicep curl', 'bicep curl + hammer', 'hammer burnout'], file: 'Band Bicep Curl and Hammer Burnout Infographic.png' },
  { keywords: ['bear crawl hold', 'bear crawl', 'crawl hold'], file: 'Bear Crawl Hold to Plank Guide.png' },
  { keywords: ['bent-over dumbbell', 'bent-over row', 'complete back workout'], file: 'Bent-Over Row_ Complete Back Workout Guide.png' },
  { keywords: ['bicep towel', 'towel iso-curl', 'towel curl'], file: 'Bicep Towel Iso-Curl Guide.png' },
  { keywords: ['decline feet-elevated', 'decline push-up', 'decline push'], file: 'Decline Push-Up Training Infographic.png' },
  { keywords: ['diamond push-ups on floor', 'diamond push-up form'], file: 'Diamond Push-Up Form Guide.png' },
  { keywords: ['diamond push-up', 'diamond push'], file: 'Diamond Push-Ups_ Complete Guide.png' },
  { keywords: ['doorframe iso-pull', 'iso-pull & rows', 'iso pull'], file: 'Doorframe Iso-Pull and Rows Guide.png' },
  { keywords: ['doorframe row', 'doorframe towel', 'towel grip'], file: 'Doorframe Towel Row Guide.png' },
  { keywords: ['dragon flag negatives', 'dragon flag'], file: 'Dragon Flag Negatives_ Core Strength Guide.png' },
  { keywords: ['dumbbell goblet squat', 'goblet squat'], file: 'Dumbbell Goblet Squat Guide.png' },
  { keywords: ['elevated single-leg calf', 'single-leg calf', 'calf raise'], file: 'Elevated Single-Leg Calf Raise Guide.png' },
  { keywords: ['hollow body rock', 'hollow body'], file: 'Hollow Body Rock Hold Guide.png' },
  { keywords: ['hostel pistol squat', 'pistol squat'], file: 'Hostel Pistol Squat Guide.png' },
  { keywords: ['hostel chair tricep dips', 'chair tricep dips', 'chair dips', 'tricep dips'], file: 'Hostel_Chair_Tricep_Dips.png' },
  { keywords: ['pike push-up', 'pike push', 'elevated feet'], file: 'Pike Push-Up Shoulder Training Guide.png' },
  { keywords: ['plank shoulder taps', 'shoulder taps'], file: 'Plank Shoulder Taps with Leg Lift Guide.png' },
  { keywords: ['prisoner jump squat', 'jump squat', 'squarts'], file: 'prisoner Jump squarts.png' },
  { keywords: ['prone y-t-w', 'y-t-w floor', 'floor raises'], file: 'Prone Y-T-W Floor Raises Infographic.png' },
  { keywords: ['resistance band chest press', 'band chest press'], file: 'Resistance Band Chest Press Guide.png' },
  { keywords: ['resistance band overhead press', 'band overhead press'], file: 'Resistance Band Overhead Press Guide.png' },
  { keywords: ['resistance band overhead tricep', 'resistance band tricep', 'triceps extension'], file: 'Resistance Band Triceps Extension Guide.png' },
  { keywords: ['side plank with hip dips', 'side plank hip dips', 'hip dips'], file: 'Side Plank Hip Dips Infographic.png' },
  { keywords: ['single-leg glute bridge', 'glute bridge', 'glute bridges'], file: 'Single-Leg Glute Bridge Guide.png' },
  { keywords: ['bicycle crunches', 'slow 3-count bicycle', '3-count bicycle'], file: 'Slow 3-Count Bicycle Crunches Guide.png' },
  { keywords: ['standard explosive push-up', 'standard explosive push', 'explosive push'], file: 'Standard Explosive Push-Up Infographic.png' },
  { keywords: ['superman', 'lat pulldown motion'], file: 'Superman Lat Pulldown Motion Guide.png' },
  { keywords: ['v-ups / deadbug', 'v-ups', 'deadbug crunch'], file: 'V-Ups and Deadbug Crunch Guide.png' },
];

function getHomeExerciseImage(exerciseName = '') {
  const lower = exerciseName.toLowerCase();
  const match = HOME_IMAGE_MAP.find(item => item.keywords.some(k => lower.includes(k)));
  const fileName = match ? match.file : 'Standard Explosive Push-Up Infographic.png';
  return `/assets/excercises/HOME/${encodeURIComponent(fileName)}`;
}

/**
 * GymVisual — Renders local infographic guide from /assets/excercises/gym/
 * inside the dark visual box with "MOVEMENT PATH / EXECUTION" header.
 * Replaces the custom stick-figure SVG illustration with a real <img> tag.
 */
function GymVisual({ exerciseName, muscleGroup, className = '' }) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const imageSrc = getExerciseImage(exerciseName);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen]);

  return (
    <>
      <div
        className={`relative bg-inverse-surface rounded-xl overflow-hidden border border-outline/30 shadow-sm group cursor-zoom-in transition-all duration-300 hover:border-primary-container/70 ${className}`}
        onClick={() => setLightboxOpen(true)}
        role="button"
        tabIndex={0}
        aria-label={`View ${exerciseName} form guide fullscreen`}
        onKeyDown={(e) => {
          if (e.key === 'Enter' || e.key === ' ') {
            e.preventDefault();
            setLightboxOpen(true);
          }
        }}
      >
        {/* Top Control Header Bar: Movement Path / Execution */}
        <div className="relative z-10 flex items-center justify-between px-3.5 py-2 bg-inverse-surface border-b border-outline/20">
          <div className="flex items-center gap-2">
            <span className="w-1.5 h-1.5 rounded-full bg-primary-container animate-pulse" />
            <span className="font-label-caps-sm text-label-caps-sm uppercase tracking-wider text-inverse-on-surface">
              Movement Path / Execution
            </span>
          </div>
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-surface-container-highest/15 text-[9px] font-label-caps-sm uppercase tracking-wider text-outline-variant group-hover:text-on-primary-fixed group-hover:bg-primary-container transition-colors">
            <Maximize2 className="w-3 h-3" />
            <span>EXPAND</span>
          </div>
        </div>

        {/* Real Infographic Image Container */}
        <div className="relative p-2.5 flex items-center justify-center min-h-[220px] bg-black/45">
          <img
            src={imageSrc}
            alt={`${exerciseName} form guide`}
            className="w-full h-auto max-h-[280px] object-contain rounded-lg relative z-0 transition-transform duration-300 group-hover:scale-[1.02]"
            loading="lazy"
            draggable={false}
          />

          {/* Hover overlay hint */}
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100 pointer-events-none z-10">
            <span className="font-label-caps-sm text-label-caps-sm uppercase tracking-wider text-on-primary-fixed bg-primary-container px-3.5 py-1.5 rounded-lg shadow-lg flex items-center gap-2">
              <Maximize2 className="w-3.5 h-3.5" />
              Click to Enlarge
            </span>
          </div>
        </div>
      </div>

      {lightboxOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/90 backdrop-blur-md animate-fade-in cursor-zoom-out p-4"
          onClick={() => setLightboxOpen(false)}
        >
          <button
            type="button"
            onClick={() => setLightboxOpen(false)}
            className="absolute top-4 right-4 z-10 p-2.5 bg-white/10 hover:bg-white/20 text-white rounded-full transition-colors border border-white/20"
            aria-label="Close fullscreen image"
          >
            <X className="w-6 h-6" />
          </button>

          <img
            src={imageSrc}
            alt={`${exerciseName} form guide — fullscreen`}
            className="max-w-[95vw] max-h-[92vh] object-contain rounded-xl shadow-2xl select-none"
            onClick={(e) => e.stopPropagation()}
            draggable={false}
          />
        </div>,
        document.body
      )}
    </>
  );
}

const ExerciseMotionVisual = GymVisual;

export default function WorkoutPage({
  user,
  setUser,
  customWorkoutSchedule: controlledCustomSchedule,
  setCustomWorkoutSchedule: setControlledCustomSchedule,
  customExercises = [],
  onSaveCustomExercise,
  onDeleteCustomExercise,
}) {
  const location = useLocation();
  const navigate = useNavigate();

  // Main Category: 'gym' | 'home' | 'library'
  const [activeCategory, setActiveCategory] = useState(() => {
    const params = new URLSearchParams(location.search);
    const tab = params.get('tab') || params.get('category');
    if (tab === 'library') return 'library';
    if (tab === 'home') return 'home';
    return 'gym';
  });

  // Synchronize category tab with URL search parameters (e.g. Sidebar Exercise Library link)
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    const tab = params.get('tab') || params.get('category');
    if (tab === 'library') {
      setActiveCategory('library');
    } else if (tab === 'home') {
      setActiveCategory('home');
    } else {
      setActiveCategory((prev) => (prev === 'library' ? 'gym' : prev));
    }
  }, [location.search]);

  const handleCategorySwitch = (cat) => {
    setActiveCategory(cat);
    if (cat === 'library') {
      navigate('/workout?tab=library', { replace: true });
    } else if (location.search.includes('tab=library') || location.search.includes('category=library')) {
      navigate('/workout', { replace: true });
    }
  };

  // Active Gym Template: 'ppl' | 'upper_lower' | 'custom'
  const [activeTemplateKey, setActiveTemplateKey] = useState('ppl');

  // Gym Day Selection Index (0 to 6)
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);

  // Progressive Disclosure: Advanced Split & Custom Builder Controls
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);

  // Custom Workout Routine 7-Day Schedule State (lifted to App.jsx when controlled, with standalone fallback)
  const isControlledSchedule = typeof setControlledCustomSchedule === 'function';
  const [localCustomSchedule, setLocalCustomSchedule] = useState(() => {
    return DEFAULT_CUSTOM_WORKOUT_SCHEDULE;
  });

  const activeUserScopeId = user ? (user.id || (user.isGuest ? 'guest' : user.email?.toLowerCase() || 'guest')) : 'anonymous';

  // When rendered standalone without App.jsx state, clear previous user's workout and load active user's schedule
  useEffect(() => {
    if (isControlledSchedule) return undefined;
    let isMounted = true;
    setLocalCustomSchedule(DEFAULT_CUSTOM_WORKOUT_SCHEDULE);
    async function loadSavedCustomWorkout() {
      const saved = await fetchCustomWorkout(user, DEFAULT_CUSTOM_WORKOUT_SCHEDULE);
      if (isMounted && saved && Array.isArray(saved) && saved.length === 7) {
        setLocalCustomSchedule(saved);
      }
    }
    loadSavedCustomWorkout();
    return () => {
      isMounted = false;
    };
  }, [activeUserScopeId, isControlledSchedule]);

  const customWorkoutSchedule = isControlledSchedule
    ? (Array.isArray(controlledCustomSchedule) && controlledCustomSchedule.length === 7
      ? controlledCustomSchedule
      : DEFAULT_CUSTOM_WORKOUT_SCHEDULE)
    : localCustomSchedule;

  // Helper to update and persist custom workout schedule
  const updateCustomSchedule = (updater) => {
    if (isControlledSchedule) {
      setControlledCustomSchedule(updater);
      return;
    }
    setLocalCustomSchedule(prev => {
      const next = typeof updater === 'function' ? updater(prev) : updater;
      syncCustomWorkout(next, user);
      return next;
    });
  };

  // Add Exercise Modal State
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const {
    dialogRef: addDialogRef,
    handleBackdropClick: handleAddBackdropClick
  } = useAccessibleDialog({
    isOpen: isAddModalOpen,
    onClose: () => setIsAddModalOpen(false)
  });
  const [newExMuscle, setNewExMuscle] = useState('Chest');
  const [newExName, setNewExName] = useState('Barbell Bench Press');
  const [newExCustomName, setNewExCustomName] = useState('');
  const [newExSets, setNewExSets] = useState('4');
  const [newExReps, setNewExReps] = useState('8-12');
  const [newExTip, setNewExTip] = useState('Maintain strict form and controlled eccentric descent.');

  // Swap / Replace Modal State
  const [swapTarget, setSwapTarget] = useState(null); // { dayIdx, exIdx, muscle, currentName }
  const {
    dialogRef: swapDialogRef,
    handleBackdropClick: handleSwapBackdropClick
  } = useAccessibleDialog({
    isOpen: Boolean(swapTarget),
    onClose: () => setSwapTarget(null)
  });
  const [swapSelectedEx, setSwapSelectedEx] = useState('');

  // PDF Export State
  const [isExportingPdf, setIsExportingPdf] = useState(false);

  // Customizable accessory slot state per template & day (for PPL / Upper-Lower)
  const [customSlotState, setCustomSlotState] = useState(() => JSON.parse(JSON.stringify(DEFAULT_CUSTOM_SLOT_STATE)));

  // Sunday Custom 4-Slot State (for PPL & Upper Lower Sunday weak-point mode)
  const [sundaySlots, setSundaySlots] = useState(() => JSON.parse(JSON.stringify(DEFAULT_SUNDAY_SLOTS)));

  // Home Workout State
  const [homeMode, setHomeMode] = useState('preset'); // 'preset' | 'custom'
  const [equipmentFilter, setEquipmentFilter] = useState('all'); // 'all' | 'zero' | 'gear'
  const [selectedHomeMuscle, setSelectedHomeMuscle] = useState('Chest');
  const [selectedRoutineId, setSelectedRoutineId] = useState(HOME_WORKOUT_ROUTINES[0].id);
  const [zoomedImage, setZoomedImage] = useState(null);

  const workoutPrefsSeqRef = React.useRef(0);
  const isLoadingWorkoutPrefsRef = React.useRef(false);

  // Immediately reset and load user-scoped workout preferences on user/account switch
  useEffect(() => {
    let isMounted = true;
    const mySeq = ++workoutPrefsSeqRef.current;
    isLoadingWorkoutPrefsRef.current = true;

    setActiveTemplateKey('ppl');
    setSelectedDayIndex(0);
    setCustomSlotState(JSON.parse(JSON.stringify(DEFAULT_CUSTOM_SLOT_STATE)));
    setSundaySlots(JSON.parse(JSON.stringify(DEFAULT_SUNDAY_SLOTS)));

    async function loadWorkoutPrefs() {
      if (!user) {
        if (isMounted && workoutPrefsSeqRef.current === mySeq) {
          isLoadingWorkoutPrefsRef.current = false;
        }
        return;
      }
      const saved = await fetchUserPreference('workout_preferences', null, user, 'ironration_workout_preferences');
      if (!isMounted || workoutPrefsSeqRef.current !== mySeq) return;
      if (saved && typeof saved === 'object') {
        if (saved.activeTemplateKey && ['ppl', 'upper_lower', 'custom'].includes(saved.activeTemplateKey)) {
          setActiveTemplateKey(saved.activeTemplateKey);
        }
        if (saved.customSlotState && typeof saved.customSlotState === 'object') {
          setCustomSlotState(saved.customSlotState);
        }
        if (Array.isArray(saved.sundaySlots) && saved.sundaySlots.length === 4) {
          setSundaySlots(saved.sundaySlots);
        }
      }
      isLoadingWorkoutPrefsRef.current = false;
    }

    loadWorkoutPrefs();

    return () => {
      isMounted = false;
    };
  }, [activeUserScopeId]);

  const persistWorkoutPreferences = (nextTemplateKey, nextSlotState, nextSundaySlots) => {
    if (!user || isLoadingWorkoutPrefsRef.current) return;
    syncUserPreference(
      'workout_preferences',
      {
        activeTemplateKey: nextTemplateKey,
        customSlotState: nextSlotState,
        sundaySlots: nextSundaySlots,
      },
      user,
      'ironration_workout_preferences'
    );
  };

  const handleSelectTemplate = (templateKey) => {
    setActiveTemplateKey(templateKey);
    setSelectedDayIndex(0);
    persistWorkoutPreferences(templateKey, customSlotState, sundaySlots);
  };

  useEffect(() => {
    if (!zoomedImage) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setZoomedImage(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [zoomedImage]);

  // Active Template Schedule & Day resolution
  const isCustomTemplate = activeTemplateKey === 'custom';
  const activeTemplate = isCustomTemplate
    ? {
      id: 'custom',
      title: 'Custom Routine (Cadet Custom Builder)',
      tag: 'Cadet Dynamic Protocol',
      schedule: customWorkoutSchedule
    }
    : (WORKOUT_TEMPLATES[activeTemplateKey] || WORKOUT_TEMPLATES.ppl);

  const currentGymDay = isCustomTemplate
    ? (customWorkoutSchedule[selectedDayIndex] || DEFAULT_CUSTOM_WORKOUT_SCHEDULE[selectedDayIndex])
    : (activeTemplate.schedule[selectedDayIndex] || activeTemplate.schedule[0]);

  const isSunday = !isCustomTemplate && currentGymDay.isSundayCustom;

  // Filtered Home Routines
  const getFilteredHomeRoutines = (filterValue) =>
    HOME_WORKOUT_ROUTINES.filter(routine => {
      if (filterValue === 'zero') return !routine.gearRequired;
      if (filterValue === 'gear') return routine.gearRequired;
      return true;
    });

  const filteredHomeRoutines = getFilteredHomeRoutines(equipmentFilter);

  const handleEquipmentFilterChange = (nextFilter) => {
    setEquipmentFilter(nextFilter);
    setHomeMode('preset');
    const matchingRoutines = getFilteredHomeRoutines(nextFilter);
    if (matchingRoutines.length > 0 && !matchingRoutines.some(r => r.id === selectedRoutineId)) {
      setSelectedRoutineId(matchingRoutines[0].id);
    }
  };

  const activeRoutine = HOME_WORKOUT_ROUTINES.find(r => r.id === selectedRoutineId) || HOME_WORKOUT_ROUTINES[0];

  const handleAccessoryChange = (slotKey, value) => {
    const nextSlotState = {
      ...customSlotState,
      [activeTemplateKey]: {
        ...customSlotState[activeTemplateKey],
        [selectedDayIndex]: {
          ...customSlotState[activeTemplateKey]?.[selectedDayIndex],
          [slotKey]: value
        }
      }
    };
    setCustomSlotState(nextSlotState);
    persistWorkoutPreferences(activeTemplateKey, nextSlotState, sundaySlots);
  };

  const handleSundaySlotChange = (slotIdx, field, value) => {
    const updated = [...sundaySlots];
    if (field === 'muscle') {
      const availableExercises = GYM_EXERCISE_DATABASE[value] || [];
      const firstExerciseName = availableExercises[0]?.name || "Standard Movement";
      updated[slotIdx] = { muscle: value, exercise: firstExerciseName };
    } else if (field === 'exercise') {
      updated[slotIdx] = { ...updated[slotIdx], exercise: value };
    }
    setSundaySlots(updated);
    persistWorkoutPreferences(activeTemplateKey, customSlotState, updated);
  };

  // ================= CUSTOM BUILDER HANDLERS =================
  const handleToggleMuscleTag = (dayIdx, tag) => {
    updateCustomSchedule(prev => {
      const updated = JSON.parse(JSON.stringify(prev));
      const currentTags = updated[dayIdx]?.targetMuscles || [];
      const exists = currentTags.includes(tag);
      let newTags;
      if (exists) {
        newTags = currentTags.filter(t => t !== tag);
        if (newTags.length === 0) newTags = ['Full Body'];
      } else {
        newTags = [...currentTags.filter(t => t !== 'Rest/Recovery'), tag];
      }
      updated[dayIdx].targetMuscles = newTags;
      updated[dayIdx].focus = newTags.join(' & ') + ' Focus';
      updated[dayIdx].tabLabel = newTags.slice(0, 2).join(' & ');
      return updated;
    });
  };

  const handleToggleRestDay = (dayIdx) => {
    updateCustomSchedule(prev => {
      const updated = JSON.parse(JSON.stringify(prev));
      const isCurrentlyRest = updated[dayIdx].isRest;
      updated[dayIdx].isRest = !isCurrentlyRest;
      if (!isCurrentlyRest) {
        updated[dayIdx].tabLabel = 'Rest / Recovery';
        updated[dayIdx].focus = 'Mobility, Active Recovery & CNS Decompression';
        updated[dayIdx].targetMuscles = ['Rest/Recovery'];
      } else {
        updated[dayIdx].tabLabel = 'Active Training';
        updated[dayIdx].focus = 'Hypertrophy & Strength Drive';
        updated[dayIdx].targetMuscles = ['Chest', 'Triceps'];
      }
      return updated;
    });
  };

  const handleDeleteCustomExercise = (dayIdx, exIdx) => {
    updateCustomSchedule(prev => {
      const updated = JSON.parse(JSON.stringify(prev));
      updated[dayIdx].exercises.splice(exIdx, 1);
      return updated;
    });
  };

  const handleOpenSwapModal = (dayIdx, exIdx) => {
    const ex = customWorkoutSchedule[dayIdx]?.exercises[exIdx];
    if (!ex) return;
    const available = GYM_EXERCISE_DATABASE[ex.muscle] || [];
    setSwapTarget({ dayIdx, exIdx, muscle: ex.muscle, currentName: ex.name });
    setSwapSelectedEx(available[0]?.name || ex.name);
  };

  const handleConfirmSwap = () => {
    if (!swapTarget) return;
    const { dayIdx, exIdx, muscle } = swapTarget;
    const available = GYM_EXERCISE_DATABASE[muscle] || [];
    const matched = available.find(e => e.name === swapSelectedEx) || {
      name: swapSelectedEx,
      muscle,
      sets: '3',
      reps: '8-12',
      tip: 'Controlled eccentric execution.'
    };

    updateCustomSchedule(prev => {
      const updated = JSON.parse(JSON.stringify(prev));
      if (updated[dayIdx]?.exercises[exIdx]) {
        updated[dayIdx].exercises[exIdx] = {
          ...updated[dayIdx].exercises[exIdx],
          name: matched.name,
          muscle: matched.muscle || muscle,
          tip: matched.tip || 'Maintain proper form and posture.'
        };
      }
      return updated;
    });
    setSwapTarget(null);
  };

  const handleAddCustomExercise = (e) => {
    e.preventDefault();
    const finalName = (newExCustomName || newExName || '').trim();
    if (!finalName) return;

    const newEntry = {
      id: `c_ex_${Date.now()}`,
      name: finalName,
      muscle: newExMuscle,
      sets: String(newExSets || '3').trim() || '3',
      reps: String(newExReps || '8-12').trim() || '8-12',
      tip: newExTip.trim() || 'Execute with controlled tempo and solid mind-muscle connection.'
    };

    updateCustomSchedule(prev => {
      const updated = JSON.parse(JSON.stringify(prev));
      if (!Array.isArray(updated[selectedDayIndex].exercises)) {
        updated[selectedDayIndex].exercises = [];
      }
      const alreadyExists = updated[selectedDayIndex].exercises.some(
        (ex) => ex?.name?.trim().toLowerCase() === finalName.toLowerCase()
      );
      if (alreadyExists) {
        return prev;
      }
      updated[selectedDayIndex].exercises.push(newEntry);
      return updated;
    });

    if (newExCustomName.trim() && onSaveCustomExercise) {
      onSaveCustomExercise({
        id: newEntry.id,
        name: newEntry.name,
        muscle: newEntry.muscle,
        sets: newEntry.sets,
        reps: newEntry.reps,
        tip: newEntry.tip,
        environment: 'gym',
        equipment: 'Custom',
      });
    }

    setIsAddModalOpen(false);
    setNewExCustomName('');
  };

  const handleResetCustomSchedule = () => {
    if (window.confirm('Reset custom workout routine back to default cadet recommendations?')) {
      updateCustomSchedule(DEFAULT_CUSTOM_WORKOUT_SCHEDULE);
    }
  };

  const handleExportPdf = async () => {
    setIsExportingPdf(true);
    await exportToPdf('workout-routine-export-card', `IronRation-${activeTemplateKey}-${currentGymDay.day}-Protocol.pdf`);
    setIsExportingPdf(false);
  };

  // Session Rest Timer State
  const [timerSeconds, setTimerSeconds] = useState(60);
  const [isTimerRunning, setIsTimerRunning] = useState(false);
  const [showTimerWidget, setShowTimerWidget] = useState(false);

  // Timer interval effect
  useEffect(() => {
    let interval = null;
    if (isTimerRunning && timerSeconds > 0) {
      interval = setInterval(() => {
        setTimerSeconds(prev => (prev > 0 ? prev - 1 : 0));
      }, 1000);
    } else if (timerSeconds === 0 && isTimerRunning) {
      setIsTimerRunning(false);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [isTimerRunning, timerSeconds]);

  const handleStartTimer = (seconds = 60) => {
    const duration = typeof seconds === 'number' && seconds > 0 ? seconds : 60;
    setTimerSeconds(duration);
    setIsTimerRunning(true);
    setShowTimerWidget(true);
  };

  // Calculate exercise count dynamically for Today's Training Brief
  const getActiveExerciseCountText = () => {
    if (currentGymDay.isRest) {
      return 'Rest & Active Recovery (0 Lifts)';
    }
    if (isCustomTemplate) {
      const len = currentGymDay.exercises?.length || 0;
      return `${len} Custom ${len === 1 ? 'Movement' : 'Movements'}`;
    }
    if (isSunday) {
      return `${sundaySlots.length} Dynamic Weak-Point Slots`;
    }
    const heavyCount = currentGymDay.autoFilled?.length || 0;
    const totalCount = heavyCount + 2;
    return `${totalCount} Tactical Lifts (${heavyCount} Heavy + 2 Accessories)`;
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-space-xl py-space-lg space-y-space-xl animate-fade-in overflow-x-hidden w-full">

      {/* 1. Editorial Page Header */}
      <section className="relative surface-hero p-6 sm:p-space-xl overflow-hidden">
        <div className="absolute -right-8 -top-8 opacity-5 pointer-events-none select-none text-on-surface">
          <span className="material-symbols-outlined text-[180px]">fitness_center</span>
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-space-lg">
          <div className="space-y-2.5 max-w-2xl">
            <div className="inline-flex items-center gap-space-xs px-space-sm py-1 rounded-full bg-secondary-container text-on-secondary-container font-label-caps-sm text-label-caps-sm tracking-wider uppercase select-none">
              <span className="w-1.5 h-1.5 rounded-full bg-primary animate-pulse" />
              <span>Workout Suite • Periodized Architecture</span>
            </div>
            <h1 className="type-page-title">
              Forge Your Iron Training Suite
            </h1>
            <p className="type-body">
              Execute your daily training protocol with biomechanical movement visuals, customizable accessory slots, and tactical interval timers.
            </p>
          </div>

          <div className="shrink-0">
            <a
              href="/IronRation_Exercises_List.pdf"
              download="IronRation_Exercises_List.pdf"
              className="btn-kinetic-primary flex items-center gap-space-xs shadow-sm"
            >
              <FileDown className="w-4 h-4 text-primary-container" />
              <span>Download Exercise Catalog (PDF)</span>
            </a>
          </div>
        </div>
      </section>

      {/* 2. Location / Mode Switcher (Gym vs Hostel & Home vs Exercise Library) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-space-sm max-w-4xl mx-auto p-1.5 bg-surface-container rounded-xl border border-surface-variant">
        <button
          type="button"
          aria-pressed={activeCategory === 'gym'}
          onClick={() => handleCategorySwitch('gym')}
          className={`py-3 px-4 rounded-lg font-label-caps-md text-label-caps-md uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${activeCategory === 'gym'
            ? 'bg-inverse-surface text-inverse-on-surface shadow-sm'
            : 'text-secondary hover:text-on-surface hover:bg-surface-container-high'
            }`}
        >
          <Dumbbell className={`w-4 h-4 ${activeCategory === 'gym' ? 'text-primary-container' : 'text-outline'}`} />
          <span>Gym Execution Hub</span>
        </button>

        <button
          type="button"
          aria-pressed={activeCategory === 'home'}
          onClick={() => handleCategorySwitch('home')}
          className={`py-3 px-4 rounded-lg font-label-caps-md text-label-caps-md uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${activeCategory === 'home'
            ? 'bg-inverse-surface text-inverse-on-surface shadow-sm'
            : 'text-secondary hover:text-on-surface hover:bg-surface-container-high'
            }`}
        >
          <HomeIcon className={`w-4 h-4 ${activeCategory === 'home' ? 'text-primary-container' : 'text-outline'}`} />
          <span>Hostel & Home Command</span>
        </button>

        <button
          type="button"
          aria-pressed={activeCategory === 'library'}
          onClick={() => handleCategorySwitch('library')}
          className={`py-3 px-4 rounded-lg font-label-caps-md text-label-caps-md uppercase tracking-wider transition-all flex items-center justify-center gap-2 ${activeCategory === 'library'
            ? 'bg-inverse-surface text-inverse-on-surface shadow-sm'
            : 'text-secondary hover:text-on-surface hover:bg-surface-container-high'
            }`}
        >
          <BookOpen className={`w-4 h-4 ${activeCategory === 'library' ? 'text-primary-container' : 'text-outline'}`} />
          <span>Exercise Library</span>
        </button>
      </div>

      {/* ================= SECTION A: 7-DAY GYM WORKOUT EXECUTION HUB ================= */}
      {activeCategory === 'gym' && (
        <div className="space-y-space-lg">

          {/* Training Split & Custom Builder Controls */}
          <div className="bg-surface-container-lowest border border-surface-variant hover:border-outline-variant rounded-xl shadow-sm overflow-hidden transition-all">
            {/* Collapsible Header */}
            <button
              type="button"
              onClick={() => setIsAdvancedOpen(!isAdvancedOpen)}
              aria-expanded={isAdvancedOpen}
              aria-controls="advanced-training-settings"
              className="w-full p-4 sm:p-5 flex items-center justify-between text-left hover:bg-surface-container-low transition-colors select-none cursor-pointer group gap-4"
            >
              <div className="flex items-center gap-3.5 min-w-0">
                <div className="w-10 h-10 rounded-lg bg-surface-container border border-surface-variant text-primary flex items-center justify-center shrink-0 group-hover:bg-primary-container group-hover:text-on-primary-fixed transition-colors">
                  <Settings2 className="w-5 h-5" />
                </div>
                <div className="min-w-0">
                  <div className="font-headline-sm text-headline-sm text-on-surface flex flex-wrap items-center gap-2">
                    <span>Training Split & Custom Builder Controls</span>
                    <span className="font-label-caps-sm text-[10px] uppercase tracking-wider text-outline bg-surface-container px-2 py-0.5 rounded border border-surface-variant">
                      Mesocycle Engine
                    </span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span className="font-label-caps-sm text-[10px] uppercase px-2.5 py-0.5 bg-secondary-container text-on-secondary-container rounded-full">
                      Split: {activeTemplate.title.split('(')[0].trim()}
                    </span>
                    <span className="font-label-caps-sm text-[10px] uppercase px-2.5 py-0.5 bg-surface-container text-secondary rounded-full border border-surface-variant">
                      Template: {activeTemplateKey}
                    </span>
                    {isCustomTemplate && (
                      <span className="font-label-caps-sm text-[10px] uppercase px-2.5 py-0.5 bg-primary-container text-on-primary-fixed rounded-full font-bold">
                        Custom Builder Active
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="btn-kinetic-secondary py-2 px-3.5 flex items-center gap-1.5 shrink-0">
                <span>{isAdvancedOpen ? 'Close' : 'Configure Split'}</span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isAdvancedOpen ? 'rotate-180' : ''}`} />
              </div>
            </button>

            {/* Expandable Configuration Content */}
            {isAdvancedOpen && (
              <div
                id="advanced-training-settings"
                className="p-5 sm:p-6 border-t border-surface-variant space-y-6 bg-surface-container-low animate-panel-expand"
              >
                {/* 3-Option Template Selector */}
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="font-label-caps-md text-label-caps-md uppercase tracking-wider text-on-surface flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-primary" />
                      <span>Choose Master Split Template:</span>
                    </span>
                    <span className="font-body-sm text-body-sm text-secondary">
                      Active: <strong className="text-on-surface">{activeTemplate.title}</strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* Option 1: PPL */}
                    <button
                      type="button"
                      aria-pressed={activeTemplateKey === 'ppl'}
                      onClick={() => handleSelectTemplate('ppl')}
                      className={`p-4 rounded-xl text-left border transition-all flex flex-col justify-between gap-2 ${activeTemplateKey === 'ppl'
                        ? 'bg-inverse-surface text-inverse-on-surface border-inverse-surface ring-1 ring-primary-container shadow-sm'
                        : 'bg-surface-container-lowest text-on-surface border-surface-variant hover:border-outline'
                        }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <div className="font-label-caps-sm text-label-caps-sm uppercase tracking-wider opacity-75">Option 01</div>
                        <span className={`font-label-caps-sm text-[9px] uppercase px-2 py-0.5 rounded-full ${activeTemplateKey === 'ppl' ? 'bg-primary-container text-on-primary-fixed font-bold' : 'bg-secondary-container text-on-secondary-container'
                          }`}>
                          Standard Hypertrophy
                        </span>
                      </div>
                      <div className="font-headline-sm text-headline-sm leading-snug">
                        Push / Pull / Legs (PPL)
                      </div>
                    </button>

                    {/* Option 2: Upper / Lower */}
                    <button
                      type="button"
                      aria-pressed={activeTemplateKey === 'upper_lower'}
                      onClick={() => handleSelectTemplate('upper_lower')}
                      className={`p-4 rounded-xl text-left border transition-all flex flex-col justify-between gap-2 ${activeTemplateKey === 'upper_lower'
                        ? 'bg-inverse-surface text-inverse-on-surface border-inverse-surface ring-1 ring-primary-container shadow-sm'
                        : 'bg-surface-container-lowest text-on-surface border-surface-variant hover:border-outline'
                        }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <div className="font-label-caps-sm text-label-caps-sm uppercase tracking-wider opacity-75">Option 02</div>
                        <span className={`font-label-caps-sm text-[9px] uppercase px-2 py-0.5 rounded-full ${activeTemplateKey === 'upper_lower' ? 'bg-primary-container text-on-primary-fixed font-bold' : 'bg-secondary-container text-on-secondary-container'
                          }`}>
                          Power & Density
                        </span>
                      </div>
                      <div className="font-headline-sm text-headline-sm leading-snug">
                        Upper / Lower Split
                      </div>
                    </button>

                    {/* Option 3: Custom Routine */}
                    <button
                      type="button"
                      aria-pressed={activeTemplateKey === 'custom'}
                      onClick={() => handleSelectTemplate('custom')}
                      className={`p-4 rounded-xl text-left border transition-all flex flex-col justify-between gap-2 ${activeTemplateKey === 'custom'
                        ? 'bg-inverse-surface text-inverse-on-surface border-inverse-surface ring-1 ring-primary-container shadow-sm'
                        : 'bg-surface-container-lowest text-on-surface border-surface-variant hover:border-outline'
                        }`}
                    >
                      <div className="flex items-center justify-between w-full">
                        <div className="font-label-caps-sm text-label-caps-sm uppercase tracking-wider flex items-center gap-1 opacity-75">
                          <Sparkles className="w-3.5 h-3.5 text-primary-container" />
                          <span>Option 03</span>
                        </div>
                        <span className={`font-label-caps-sm text-[9px] uppercase px-2 py-0.5 rounded-full ${activeTemplateKey === 'custom' ? 'bg-primary-container text-on-primary-fixed font-bold' : 'bg-tertiary-container text-on-tertiary-container'
                          }`}>
                          Dynamic Builder
                        </span>
                      </div>
                      <div className="font-headline-sm text-headline-sm leading-snug">
                        Custom Routine Builder
                      </div>
                    </button>
                  </div>
                </div>

                {/* Custom Routine Specific Controls: Muscle Focus Tags & Reset */}
                {isCustomTemplate && (
                  <div className="space-y-4 pt-4 border-t border-surface-variant">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="font-label-caps-md text-label-caps-md uppercase tracking-wider text-on-surface flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5 text-primary" />
                        <span>Target Muscle Focus Tags ({currentGymDay.day}):</span>
                      </span>

                      <button
                        type="button"
                        onClick={handleResetCustomSchedule}
                        className="btn-kinetic-secondary py-1.5 px-3 text-[11px] flex items-center gap-1.5 shrink-0"
                        title="Reset all 7 days to recommended presets"
                      >
                        <RotateCcw className="w-3 h-3" />
                        <span>Reset to Default Split</span>
                      </button>
                    </div>

                    <div className="flex flex-wrap gap-2">
                      {CUSTOM_MUSCLE_TAGS.map((tag) => {
                        const isSelected = (currentGymDay.targetMuscles || []).includes(tag);
                        return (
                          <button
                            key={tag}
                            type="button"
                            aria-pressed={isSelected}
                            onClick={() => handleToggleMuscleTag(selectedDayIndex, tag)}
                            className={`px-3 py-1.5 rounded-lg font-label-caps-sm text-label-caps-sm uppercase tracking-wider transition-all flex items-center gap-1.5 border ${isSelected
                              ? 'bg-primary-container text-on-primary-fixed border-primary font-bold shadow-sm'
                              : 'bg-surface-container-lowest text-secondary border-surface-variant hover:border-outline'
                              }`}
                          >
                            {isSelected && <Check className="w-3 h-3" />}
                            <span>{tag}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* 3. Seven-Day Schedule Selector */}
          <div className="space-y-3">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
              <label className="font-label-caps-md text-label-caps-md uppercase tracking-wider text-secondary flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-primary" />
                <span>7-Day Schedule Selector</span>
              </label>
              <div className="font-body-sm text-body-sm text-secondary">
                Active Day: <strong className="text-on-surface">{currentGymDay.day} ({currentGymDay.tabLabel})</strong>
              </div>
            </div>

            <div
              role="tablist"
              aria-label="Select 7-day training schedule"
              className="grid grid-cols-2 sm:grid-cols-4 lg:grid-cols-7 gap-2"
            >
              {activeTemplate.schedule.map((item, idx) => {
                const isSelected = selectedDayIndex === idx;
                const isSun = !isCustomTemplate && item.isSundayCustom;
                const isRest = item.isRest;

                return (
                  <button
                    key={idx}
                    role="tab"
                    id={`gym-day-tab-${idx}`}
                    aria-selected={isSelected}
                    aria-controls={`gym-day-panel-${idx}`}
                    onClick={() => setSelectedDayIndex(idx)}
                    className={`py-3 px-2.5 rounded-xl border transition-all flex flex-col items-center justify-center gap-1 relative select-none ${isSelected
                      ? 'bg-inverse-surface text-inverse-on-surface border-inverse-surface ring-2 ring-primary-container shadow-sm'
                      : isRest
                        ? 'bg-surface-container text-outline border-surface-variant hover:bg-surface-container-high'
                        : isSun
                          ? 'bg-tertiary-fixed/40 text-on-tertiary-fixed border-tertiary-fixed-dim hover:border-tertiary'
                          : 'bg-surface-container-lowest text-on-surface border-surface-variant hover:border-primary/50'
                      }`}
                  >
                    <div className="flex items-center gap-1">
                      <span className={`font-label-caps-sm text-[10px] tracking-wider uppercase ${isSelected ? 'text-primary-container font-bold' : 'opacity-70'}`}>
                        {item.day.slice(0, 3)}
                      </span>
                      {isSelected && (
                        <span className="font-label-caps-sm text-[9px] uppercase px-1.5 py-0.2 bg-primary-container text-on-primary-fixed rounded font-bold">
                          ACTIVE
                        </span>
                      )}
                    </div>

                    <span className="font-headline-sm text-body-sm font-semibold whitespace-nowrap truncate max-w-full">
                      {item.tabLabel}
                    </span>

                    {isCustomTemplate && (
                      <span className={`font-label-caps-sm text-[8px] px-1.5 py-0.2 rounded uppercase ${isSelected
                        ? 'bg-surface-container-highest/20 text-inverse-on-surface'
                        : isRest
                          ? 'bg-surface-container-high text-secondary'
                          : 'bg-secondary-container text-on-secondary-container'
                        }`}>
                        {isRest ? 'Rest' : `${item.exercises?.length || 0} Slots`}
                      </span>
                    )}

                    {isSun && !isSelected && (
                      <span className="font-label-caps-sm text-[9px] px-1.5 py-0.2 rounded bg-tertiary-container text-on-tertiary-container uppercase font-bold">
                        Dynamic
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Compact “Today’s Training Brief” Card */}
          <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-5 sm:p-space-lg shadow-sm space-y-space-md">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-surface-variant pb-4">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-lg flex items-center justify-center shrink-0 border ${currentGymDay.isRest
                  ? 'bg-surface-container border-surface-variant text-secondary'
                  : isSunday
                    ? 'bg-tertiary-container border-tertiary-fixed-dim text-on-tertiary-container'
                    : 'bg-primary-container/30 border-primary/30 text-primary'
                  }`}>
                  {currentGymDay.isRest ? <Moon className="w-5 h-5" /> : <Flame className="w-5 h-5" />}
                </div>
                <div>
                  <div className="type-label">
                    Training Brief // {currentGymDay.day.toUpperCase()}
                  </div>
                  <h2 className="type-section-title mt-0.5">
                    {currentGymDay.name || `${currentGymDay.day} Training Protocol`}
                  </h2>
                </div>
              </div>

              {/* Quick Actions & Status */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-label-caps-sm text-label-caps-sm uppercase px-2.5 py-1 bg-surface-container text-secondary rounded-lg border border-surface-variant">
                  {activeTemplate.title.split('(')[0].trim()}
                </span>
                <button
                  onClick={handleExportPdf}
                  disabled={isExportingPdf}
                  className="btn-kinetic-secondary py-1.5 px-3 text-xs flex items-center gap-1.5"
                  title="Download print-ready A4 routine poster"
                >
                  <FileDown className="w-3.5 h-3.5 text-primary" />
                  <span>{isExportingPdf ? 'Exporting...' : 'PDF Routine'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => handleStartTimer(60)}
                  className="btn-kinetic-accent py-1.5 px-3 text-xs flex items-center gap-1.5 shadow-sm"
                  title="Launch floating rest timer"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>{isTimerRunning ? `Timer: ${timerSeconds}s` : 'Start Rest Timer'}</span>
                </button>
              </div>
            </div>

            {/* Target, Focus, and Volume Brief Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center sm:text-left">
              <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-variant">
                <div className="font-label-caps-sm text-label-caps-sm text-outline uppercase">Selected Day</div>
                <div className="font-headline-sm text-headline-sm text-on-surface mt-0.5 flex items-center gap-1.5 justify-center sm:justify-start">
                  <span>{currentGymDay.day}</span>
                  <span className={`font-label-caps-sm text-[10px] px-2 py-0.5 rounded-full uppercase ${currentGymDay.isRest
                    ? 'bg-surface-container-high text-secondary'
                    : isSunday
                      ? 'bg-tertiary-container text-on-tertiary-container'
                      : 'bg-primary-container text-on-primary-fixed font-bold'
                    }`}>
                    {currentGymDay.tabLabel}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-variant">
                <div className="font-label-caps-sm text-label-caps-sm text-outline uppercase">Session Focus</div>
                <div className="font-headline-sm text-body-md font-semibold text-on-surface mt-0.5 truncate" title={currentGymDay.focus}>
                  {currentGymDay.focus}
                </div>
              </div>

              <div className="p-3.5 rounded-lg bg-surface-container-low border border-surface-variant">
                <div className="font-label-caps-sm text-label-caps-sm text-outline uppercase">Movement Volume</div>
                <div className="font-headline-sm text-body-md font-semibold text-primary mt-0.5">
                  {getActiveExerciseCountText()}
                </div>
              </div>
            </div>

            {/* Next Action Prompt / Guidance */}
            <div className={`p-3 rounded-lg border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 font-body-sm text-body-sm ${currentGymDay.isRest
              ? 'bg-surface-container border-surface-variant text-secondary'
              : isSunday
                ? 'bg-tertiary-fixed/40 border-tertiary-fixed-dim text-on-tertiary-fixed'
                : 'bg-secondary-container/40 border-outline-variant text-on-secondary-container'
              }`}>
              <div className="flex items-center gap-2">
                <Sparkles className="w-4 h-4 shrink-0 text-primary" />
                <span>
                  {currentGymDay.isRest
                    ? 'Active recovery session active: prioritize sleep architecture, leucine intake, and hydration.'
                    : isSunday
                      ? 'Sunday weak-point unlocked: configure 4 dynamic slots below or execute default movements.'
                      : 'Lifts 1 & 2 are core compounds. Use tactical dropdowns on slots 3 & 4 to tailor accessories.'}
                </span>
              </div>

              {isCustomTemplate && (
                <button
                  type="button"
                  onClick={() => handleToggleRestDay(selectedDayIndex)}
                  className={`py-1.5 px-3 font-label-caps-sm text-label-caps-sm uppercase tracking-wider rounded-lg border transition-all shrink-0 ${currentGymDay.isRest
                    ? 'bg-inverse-surface text-inverse-on-surface border-inverse-surface'
                    : 'bg-surface-container-lowest text-on-surface border-surface-variant hover:bg-surface-container'
                    }`}
                >
                  {currentGymDay.isRest ? 'Switch to Active Training' : 'Mark as Rest Day'}
                </button>
              )}
            </div>
          </div>

          {/* 5. Active Workout Details Deck */}
          <div
            id={`gym-day-panel-${selectedDayIndex}`}
            role="tabpanel"
            aria-labelledby={`gym-day-tab-${selectedDayIndex}`}
            className="space-y-space-md"
          >
            <div className="flex items-center justify-between pb-2 border-b border-surface-variant">
              <h3 className="type-section-title flex items-center gap-2">
                <span>{currentGymDay.day} Workout Execution</span>
                <span className="type-label">
                  // {currentGymDay.tabLabel}
                </span>
              </h3>
              <div className="type-label">
                <span>{isCustomTemplate ? 'CADET BUILDER' : activeTemplate.tag}</span>
              </div>
            </div>

            <div id="workout-routine-export-card" className="space-y-space-lg">

              {/* ================= CASE 1: CUSTOM BUILDER ROUTINE VIEW ================= */}
              {isCustomTemplate && (
                <div className="space-y-space-lg">

                  {/* If day is marked as REST DAY */}
                  {currentGymDay.isRest ? (
                    <div className="bg-inverse-surface text-inverse-on-surface rounded-xl p-6 sm:p-space-xl border border-outline/20 shadow-sm space-y-6 text-center sm:text-left">
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-outline/20 pb-5">
                        <div className="flex items-center gap-4">
                          <div className="p-3.5 bg-surface-container-highest/15 rounded-xl border border-outline/20">
                            <Moon className="w-7 h-7 text-primary-container" />
                          </div>
                          <div>
                            <h4 className="font-headline-md text-headline-md text-inverse-on-surface">
                              {currentGymDay.day} • Active Recovery & CNS De-load
                            </h4>
                            <p className="font-body-sm text-body-sm text-outline-variant">
                              Muscles synthesize and rebuild during recovery. Prioritize sleep & hydration.
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleToggleRestDay(selectedDayIndex)}
                          className="btn-kinetic-accent py-2 px-4 text-xs whitespace-nowrap flex items-center gap-1.5"
                        >
                          <Zap className="w-3.5 h-3.5" />
                          <span>Switch to Active Training</span>
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="p-4 bg-surface-container-highest/10 rounded-lg border border-outline/20 space-y-1">
                          <div className="font-label-caps-sm text-label-caps-sm text-primary-container uppercase">Protein Target</div>
                          <div className="font-headline-sm text-headline-sm text-inverse-on-surface">Hit 100% Daily Target</div>
                          <p className="font-body-sm text-[11px] text-outline-variant">Maintain high leucine frequency across meals.</p>
                        </div>
                        <div className="p-4 bg-surface-container-highest/10 rounded-lg border border-outline/20 space-y-1">
                          <div className="font-label-caps-sm text-label-caps-sm text-primary-container uppercase">Hydration</div>
                          <div className="font-headline-sm text-headline-sm text-inverse-on-surface">3.5 - 4.0 Litres Water</div>
                          <p className="font-body-sm text-[11px] text-outline-variant">Flush metabolic waste and restore muscle glycogen.</p>
                        </div>
                        <div className="p-4 bg-surface-container-highest/10 rounded-lg border border-outline/20 space-y-1">
                          <div className="font-label-caps-sm text-label-caps-sm text-primary-container uppercase">Sleep Architecture</div>
                          <div className="font-headline-sm text-headline-sm text-inverse-on-surface">7.5 - 8.5 Hours Deep</div>
                          <p className="font-body-sm text-[11px] text-outline-variant">Peak natural Growth Hormone release window.</p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* If day is an ACTIVE TRAINING DAY */
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-space-lg">
                        {(currentGymDay.exercises || []).map((ex, exIdx) => (
                          <div
                            key={ex.id || exIdx}
                            className="p-5 sm:p-space-lg rounded-xl bg-surface-container-lowest border border-surface-variant shadow-sm space-y-4 hover:border-primary/50 transition-all relative group flex flex-col justify-between"
                          >
                            <div className="space-y-3">
                              {/* Slot Header & Action Controls */}
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span className="font-label-caps-sm text-[10px] uppercase tracking-wider px-2.5 py-1 bg-secondary-container text-on-secondary-container rounded-lg inline-flex items-center gap-1.5">
                                    <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                                    Slot 0{exIdx + 1}
                                  </span>
                                  <span className="font-label-caps-sm text-[10px] uppercase text-secondary bg-surface-container px-2.5 py-1 rounded-full border border-surface-variant">
                                    {ex.muscle}
                                  </span>
                                </div>

                                {/* Action Controls: Swap & Delete */}
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenSwapModal(selectedDayIndex, exIdx)}
                                    className="p-2 bg-surface-container hover:bg-primary-container text-secondary hover:text-on-primary-fixed rounded-lg transition-colors border border-surface-variant"
                                    title="Swap / Replace Exercise from database"
                                    aria-label={`Swap ${ex.name}`}
                                  >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteCustomExercise(selectedDayIndex, exIdx)}
                                    className="p-2 bg-surface-container hover:bg-error-container text-secondary hover:text-error rounded-lg transition-colors border border-surface-variant"
                                    title="Remove this movement from today's routine"
                                    aria-label={`Delete ${ex.name} from ${currentGymDay.day}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              <h4 className="type-card-title group-hover:text-primary transition-colors leading-snug">
                                {ex.name}
                              </h4>
                            </div>

                            {/* Exercise Form Guide Image */}
                            <GymVisual
                              exerciseName={ex.name}
                              muscleGroup={ex.muscle}
                            />

                            <div className="space-y-3">
                              {/* Sets, Reps, and Type Bar */}
                              <div className="grid grid-cols-3 gap-2 p-2.5 surface-inset text-center tabular-nums">
                                <div className="flex flex-col items-center justify-center py-0.5">
                                  <span className="type-label">Sets</span>
                                  <span className="type-stat-md text-on-surface mt-0.5">{ex.sets || '3-4'}</span>
                                </div>
                                <div className="flex flex-col items-center justify-center py-0.5 border-x border-surface-variant">
                                  <span className="type-label">Reps</span>
                                  <span className="type-stat-md text-on-surface mt-0.5">{ex.reps || '8-12'}</span>
                                </div>
                                <div className="flex flex-col items-center justify-center py-0.5">
                                  <span className="type-label text-primary">Tier</span>
                                  <span className="font-body-sm text-[11px] font-semibold text-primary truncate max-w-full px-1 mt-0.5">Custom Slot</span>
                                </div>
                              </div>

                              <div className="p-3 rounded-lg bg-surface-container text-on-surface border border-surface-variant flex items-start gap-2.5 leading-relaxed">
                                <div className="p-1 rounded bg-primary-container/30 text-primary shrink-0 mt-0.5">
                                  <Info className="w-3.5 h-3.5" />
                                </div>
                                <div className="font-body-sm text-[12px] leading-snug">
                                  <strong className="text-on-surface font-semibold block mb-0.5">Tactical Form Cue:</strong>
                                  <span className="text-secondary">{ex.tip || 'Focus on controlled eccentric lowering and solid lockout.'}</span>
                                </div>
                              </div>
                            </div>
                          </div>
                        ))}
                      </div>

                      {/* + Add Custom Movement Slot Button Card */}
                      <div className="pt-2">
                        <button
                          type="button"
                          onClick={() => {
                            const primaryMuscle = (currentGymDay.targetMuscles || [])[0] || 'Chest';
                            const safeMuscle = MUSCLE_GROUPS.includes(primaryMuscle) ? primaryMuscle : 'Chest';
                            const available = GYM_EXERCISE_DATABASE[safeMuscle] || [];
                            setNewExMuscle(safeMuscle);
                            setNewExName(available[0]?.name || 'Barbell Bench Press');
                            setIsAddModalOpen(true);
                          }}
                          className="w-full py-4 border-2 border-dashed border-outline-variant hover:border-primary rounded-xl bg-surface-container-low hover:bg-primary-container/15 text-on-surface font-label-caps-md text-label-caps-md uppercase tracking-wider flex items-center justify-center gap-2 transition-all group"
                        >
                          <div className="p-1 bg-surface-container-high group-hover:bg-primary-container group-hover:text-on-primary-fixed rounded-lg transition-colors">
                            <Plus className="w-4 h-4" />
                          </div>
                          <span>+ Add Custom Movement Slot for {currentGymDay.day}</span>
                        </button>
                      </div>
                    </>
                  )}

                </div>
              )}

              {/* ================= CASE 2: PPL / UPPER-LOWER MON - SAT 4-SLOT VIEW ================= */}
              {!isCustomTemplate && !isSunday && (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-space-lg">

                  {/* Slot 1: Auto-Filled Core Compound */}
                  <div className="p-5 sm:p-space-lg rounded-xl bg-surface-container-lowest border border-surface-variant shadow-sm space-y-4 hover:border-primary/50 transition-all relative group flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-label-caps-sm text-[10px] uppercase tracking-wider px-2.5 py-1 bg-inverse-surface text-inverse-on-surface rounded-lg inline-flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-primary-container" />
                          Slot 01 • Core Compound
                        </span>
                        <span className="font-label-caps-sm text-[10px] uppercase text-secondary bg-surface-container px-2.5 py-1 rounded-full border border-surface-variant inline-flex items-center gap-1">
                          <Dumbbell className="w-3 h-3 text-primary" />
                          {currentGymDay.autoFilled[0].muscle}
                        </span>
                      </div>

                      <h4 className="font-headline-md text-headline-md text-on-surface tracking-tight group-hover:text-primary transition-colors leading-snug">
                        {currentGymDay.autoFilled[0].name}
                      </h4>
                    </div>

                    <GymVisual
                      exerciseName={currentGymDay.autoFilled[0].name}
                      muscleGroup={currentGymDay.autoFilled[0].muscle}
                    />

                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-2 p-2.5 bg-surface-container-low rounded-lg border border-surface-variant text-center tabular-nums">
                        <div className="flex flex-col items-center justify-center py-0.5">
                          <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-outline">Sets</span>
                          <span className="font-headline-sm text-body-md font-bold text-on-surface">{currentGymDay.autoFilled[0].sets}</span>
                        </div>
                        <div className="flex flex-col items-center justify-center py-0.5 border-x border-surface-variant">
                          <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-outline">Reps</span>
                          <span className="font-headline-sm text-body-md font-bold text-on-surface">{currentGymDay.autoFilled[0].reps}</span>
                        </div>
                        <div className="flex flex-col items-center justify-center py-0.5">
                          <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-primary">Protocol</span>
                          <span className="font-body-sm text-[11px] font-semibold text-primary truncate max-w-full px-1">Heavy Compound</span>
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-surface-container text-on-surface border border-surface-variant flex items-start gap-2.5 leading-relaxed">
                        <div className="p-1 rounded bg-primary-container/30 text-primary shrink-0 mt-0.5">
                          <Info className="w-3.5 h-3.5" />
                        </div>
                        <div className="font-body-sm text-[12px] leading-snug">
                          <strong className="text-on-surface font-semibold block mb-0.5">Tactical Form Cue:</strong>
                          <span className="text-secondary">{currentGymDay.autoFilled[0].tip}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Slot 2: Auto-Filled Core Compound */}
                  <div className="p-5 sm:p-space-lg rounded-xl bg-surface-container-lowest border border-surface-variant shadow-sm space-y-4 hover:border-primary/50 transition-all relative group flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-label-caps-sm text-[10px] uppercase tracking-wider px-2.5 py-1 bg-inverse-surface text-inverse-on-surface rounded-lg inline-flex items-center gap-1.5">
                          <span className="w-1.5 h-1.5 rounded-full bg-primary-container" />
                          Slot 02 • Core Compound
                        </span>
                        <span className="font-label-caps-sm text-[10px] uppercase text-secondary bg-surface-container px-2.5 py-1 rounded-full border border-surface-variant inline-flex items-center gap-1">
                          <Dumbbell className="w-3 h-3 text-primary" />
                          {currentGymDay.autoFilled[1].muscle}
                        </span>
                      </div>

                      <h4 className="font-headline-md text-headline-md text-on-surface tracking-tight group-hover:text-primary transition-colors leading-snug">
                        {currentGymDay.autoFilled[1].name}
                      </h4>
                    </div>

                    <GymVisual
                      exerciseName={currentGymDay.autoFilled[1].name}
                      muscleGroup={currentGymDay.autoFilled[1].muscle}
                    />

                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-2 p-2.5 bg-surface-container-low rounded-lg border border-surface-variant text-center tabular-nums">
                        <div className="flex flex-col items-center justify-center py-0.5">
                          <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-outline">Sets</span>
                          <span className="font-headline-sm text-body-md font-bold text-on-surface">{currentGymDay.autoFilled[1].sets}</span>
                        </div>
                        <div className="flex flex-col items-center justify-center py-0.5 border-x border-surface-variant">
                          <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-outline">Reps</span>
                          <span className="font-headline-sm text-body-md font-bold text-on-surface">{currentGymDay.autoFilled[1].reps}</span>
                        </div>
                        <div className="flex flex-col items-center justify-center py-0.5">
                          <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-primary">Protocol</span>
                          <span className="font-body-sm text-[11px] font-semibold text-primary truncate max-w-full px-1">Compound Power</span>
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-surface-container text-on-surface border border-surface-variant flex items-start gap-2.5 leading-relaxed">
                        <div className="p-1 rounded bg-primary-container/30 text-primary shrink-0 mt-0.5">
                          <Info className="w-3.5 h-3.5" />
                        </div>
                        <div className="font-body-sm text-[12px] leading-snug">
                          <strong className="text-on-surface font-semibold block mb-0.5">Tactical Form Cue:</strong>
                          <span className="text-secondary">{currentGymDay.autoFilled[1].tip}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Slot 3: Customizable Tactical Accessory Dropdown */}
                  <div className="p-5 sm:p-space-lg rounded-xl bg-surface-container-lowest border border-surface-variant shadow-sm space-y-4 hover:border-tertiary transition-all relative group flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-label-caps-sm text-[10px] uppercase tracking-wider px-2.5 py-1 bg-tertiary-fixed text-on-tertiary-fixed rounded-lg inline-flex items-center gap-1.5">
                          <Sliders className="w-3 h-3" />
                          Slot 03 • Tactical Accessory
                        </span>
                        <span className="font-label-caps-sm text-[10px] uppercase text-secondary bg-surface-container px-2.5 py-1 rounded-full border border-surface-variant">
                          {currentGymDay.defaultSlot3.muscle}
                        </span>
                      </div>

                      <div>
                        <label className="font-label-caps-sm text-[10px] uppercase tracking-wider text-secondary mb-1.5 flex items-center justify-between">
                          <span>Choose Accessory Movement</span>
                          <span className="text-primary font-bold">Customizable</span>
                        </label>
                        <div className="relative">
                          <select
                            value={customSlotState[activeTemplateKey]?.[selectedDayIndex]?.slot3 || currentGymDay.defaultSlot3.exercise}
                            onChange={(e) => handleAccessoryChange('slot3', e.target.value)}
                            className="w-full h-10 px-3 pr-8 bg-surface-container-low hover:bg-surface-container border border-surface-variant rounded-lg font-body-sm text-body-sm font-semibold text-on-surface focus:outline-none focus:border-on-surface transition-colors appearance-none cursor-pointer"
                            aria-label="Choose accessory movement for slot 3"
                          >
                            {(GYM_EXERCISE_DATABASE[currentGymDay.defaultSlot3.muscle] || []).map((ex, i) => (
                              <option key={i} value={ex.name}>{ex.name} ({ex.target})</option>
                            ))}
                          </select>
                          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-secondary">
                            <ChevronDown className="w-4 h-4" />
                          </div>
                        </div>
                      </div>
                    </div>

                    <GymVisual
                      exerciseName={customSlotState[activeTemplateKey]?.[selectedDayIndex]?.slot3 || currentGymDay.defaultSlot3.exercise}
                      muscleGroup={currentGymDay.defaultSlot3.muscle}
                    />

                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-2 p-2.5 bg-surface-container-low rounded-lg border border-surface-variant text-center tabular-nums">
                        <div className="flex flex-col items-center justify-center py-0.5">
                          <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-outline">Sets</span>
                          <span className="font-headline-sm text-body-md font-bold text-on-surface">3-4</span>
                        </div>
                        <div className="flex flex-col items-center justify-center py-0.5 border-x border-surface-variant">
                          <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-outline">Reps</span>
                          <span className="font-headline-sm text-body-md font-bold text-on-surface">8-12</span>
                        </div>
                        <div className="flex flex-col items-center justify-center py-0.5">
                          <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-tertiary">Focus</span>
                          <span className="font-body-sm text-[11px] font-semibold text-tertiary truncate max-w-full px-1">Hypertrophy</span>
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-surface-container text-on-surface border border-surface-variant flex items-start gap-2.5 leading-relaxed">
                        <div className="p-1 rounded bg-tertiary-fixed text-on-tertiary-fixed shrink-0 mt-0.5">
                          <Sparkles className="w-3.5 h-3.5" />
                        </div>
                        <div className="font-body-sm text-[12px] leading-snug">
                          <strong className="text-on-surface font-semibold block mb-0.5">Volume Strategy:</strong>
                          <span className="text-secondary">Accessory volume programmed to build density without central nervous system burnout.</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Slot 4: Customizable Tactical Accessory Dropdown */}
                  <div className="p-5 sm:p-space-lg rounded-xl bg-surface-container-lowest border border-surface-variant shadow-sm space-y-4 hover:border-tertiary transition-all relative group flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="font-label-caps-sm text-[10px] uppercase tracking-wider px-2.5 py-1 bg-tertiary-fixed text-on-tertiary-fixed rounded-lg inline-flex items-center gap-1.5">
                          <Sliders className="w-3 h-3" />
                          Slot 04 • Finisher / Isolation
                        </span>
                        <span className="font-label-caps-sm text-[10px] uppercase text-secondary bg-surface-container px-2.5 py-1 rounded-full border border-surface-variant">
                          {currentGymDay.defaultSlot4.muscle}
                        </span>
                      </div>

                      <div>
                        <label className="font-label-caps-sm text-[10px] uppercase tracking-wider text-secondary mb-1.5 flex items-center justify-between">
                          <span>Choose Finisher Movement</span>
                          <span className="text-primary font-bold">Customizable</span>
                        </label>
                        <div className="relative">
                          <select
                            value={customSlotState[activeTemplateKey]?.[selectedDayIndex]?.slot4 || currentGymDay.defaultSlot4.exercise}
                            onChange={(e) => handleAccessoryChange('slot4', e.target.value)}
                            className="w-full h-10 px-3 pr-8 bg-surface-container-low hover:bg-surface-container border border-surface-variant rounded-lg font-body-sm text-body-sm font-semibold text-on-surface focus:outline-none focus:border-on-surface transition-colors appearance-none cursor-pointer"
                            aria-label="Choose finisher movement for slot 4"
                          >
                            {(GYM_EXERCISE_DATABASE[currentGymDay.defaultSlot4.muscle] || []).map((ex, i) => (
                              <option key={i} value={ex.name}>{ex.name} ({ex.target})</option>
                            ))}
                          </select>
                          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-secondary">
                            <ChevronDown className="w-4 h-4" />
                          </div>
                        </div>
                      </div>
                    </div>

                    <GymVisual
                      exerciseName={customSlotState[activeTemplateKey]?.[selectedDayIndex]?.slot4 || currentGymDay.defaultSlot4.exercise}
                      muscleGroup={currentGymDay.defaultSlot4.muscle}
                    />

                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-2 p-2.5 bg-surface-container-low rounded-lg border border-surface-variant text-center tabular-nums">
                        <div className="flex flex-col items-center justify-center py-0.5">
                          <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-outline">Sets</span>
                          <span className="font-headline-sm text-body-md font-bold text-on-surface">3</span>
                        </div>
                        <div className="flex flex-col items-center justify-center py-0.5 border-x border-surface-variant">
                          <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-outline">Reps</span>
                          <span className="font-headline-sm text-body-md font-bold text-on-surface">12-15</span>
                        </div>
                        <div className="flex flex-col items-center justify-center py-0.5">
                          <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-tertiary">Focus</span>
                          <span className="font-body-sm text-[11px] font-semibold text-tertiary truncate max-w-full px-1">Blood Flow Pump</span>
                        </div>
                      </div>

                      <div className="p-3 rounded-lg bg-surface-container text-on-surface border border-surface-variant flex items-start gap-2.5 leading-relaxed">
                        <div className="p-1 rounded bg-tertiary-fixed text-on-tertiary-fixed shrink-0 mt-0.5">
                          <Sparkles className="w-3.5 h-3.5" />
                        </div>
                        <div className="font-body-sm text-[12px] leading-snug">
                          <strong className="text-on-surface font-semibold block mb-0.5">Metabolic Stress:</strong>
                          <span className="text-secondary">Isolation finisher ensuring metabolic stress and high nutrient delivery.</span>
                        </div>
                      </div>
                    </div>
                  </div>

                </div>
              )}

              {/* ================= CASE 3: SUNDAY DYNAMIC WEAK-POINT MODE ================= */}
              {!isCustomTemplate && isSunday && (
                <div className="space-y-space-lg">

                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-tertiary-fixed/50 p-4 rounded-xl border border-tertiary-fixed-dim">
                    <div className="font-body-sm text-body-sm text-on-tertiary-fixed font-semibold flex items-center gap-2">
                      <Zap className="w-4 h-4 text-primary shrink-0" />
                      <span>Sunday Weak-Point Special: Choose any 4 target muscle groups to attack lagging areas.</span>
                    </div>
                    <button
                      onClick={() => {
                        const reset = JSON.parse(JSON.stringify(DEFAULT_SUNDAY_SLOTS));
                        setSundaySlots(reset);
                        persistWorkoutPreferences(activeTemplateKey, customSlotState, reset);
                      }}
                      className="btn-kinetic-secondary py-1.5 px-3 text-xs shrink-0"
                    >
                      Reset Sunday Defaults
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-space-lg">
                    {sundaySlots.map((slot, sIdx) => {
                      const availableExercises = GYM_EXERCISE_DATABASE[slot.muscle] || [];
                      const activeExData = availableExercises.find(e => e.name === slot.exercise) || availableExercises[0] || { sets: '3', reps: '10-12', tip: 'Focus on form' };

                      return (
                        <div
                          key={sIdx}
                          className="p-5 sm:p-space-lg rounded-xl bg-surface-container-lowest border border-surface-variant shadow-sm space-y-4 hover:border-primary/50 transition-all relative group flex flex-col justify-between"
                        >
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="font-label-caps-sm text-[10px] uppercase tracking-wider px-2.5 py-1 bg-primary-container text-on-primary-fixed rounded-lg inline-flex items-center gap-1.5 font-bold">
                                <Sparkles className="w-3 h-3" />
                                Sunday Slot 0{sIdx + 1}
                              </span>
                              <span className="font-label-caps-sm text-[10px] uppercase text-secondary bg-surface-container px-2.5 py-1 rounded-full border border-surface-variant">
                                Dynamic Picker
                              </span>
                            </div>

                            {/* Muscle Group Dropdown */}
                            <div>
                              <label className="block font-label-caps-sm text-[10px] uppercase tracking-wider text-secondary mb-1">
                                1. Target Muscle Group
                              </label>
                              <div className="relative">
                                <select
                                  value={slot.muscle}
                                  onChange={(e) => handleSundaySlotChange(sIdx, 'muscle', e.target.value)}
                                  className="w-full h-10 px-3 pr-8 bg-surface-container-low hover:bg-surface-container border border-surface-variant rounded-lg font-body-sm text-body-sm font-semibold text-on-surface focus:outline-none focus:border-on-surface transition-colors appearance-none cursor-pointer"
                                  aria-label={`Sunday slot ${sIdx + 1} muscle group`}
                                >
                                  {MUSCLE_GROUPS.map((mg, i) => (
                                    <option key={i} value={mg}>{mg}</option>
                                  ))}
                                </select>
                                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-secondary">
                                  <ChevronDown className="w-4 h-4" />
                                </div>
                              </div>
                            </div>

                            {/* Movement Dropdown */}
                            <div>
                              <label className="block font-label-caps-sm text-[10px] uppercase tracking-wider text-secondary mb-1">
                                2. Recommended Movement
                              </label>
                              <div className="relative">
                                <select
                                  value={slot.exercise}
                                  onChange={(e) => handleSundaySlotChange(sIdx, 'exercise', e.target.value)}
                                  className="w-full h-10 px-3 pr-8 bg-surface-container-low hover:bg-surface-container border border-surface-variant rounded-lg font-body-sm text-body-sm font-semibold text-on-surface focus:outline-none focus:border-on-surface transition-colors appearance-none cursor-pointer"
                                  aria-label={`Sunday slot ${sIdx + 1} movement`}
                                >
                                  {availableExercises.map((ex, i) => (
                                    <option key={i} value={ex.name}>{ex.name} ({ex.target})</option>
                                  ))}
                                </select>
                                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-secondary">
                                  <ChevronDown className="w-4 h-4" />
                                </div>
                              </div>
                            </div>
                          </div>

                          {/* Form Guide Image */}
                          <GymVisual
                            exerciseName={slot.exercise}
                            muscleGroup={slot.muscle}
                          />

                          <div className="space-y-3">
                            <div className="grid grid-cols-3 gap-2 p-2.5 bg-surface-container-low rounded-lg border border-surface-variant text-center tabular-nums">
                              <div className="flex flex-col items-center justify-center py-0.5">
                                <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-outline">Sets</span>
                                <span className="font-headline-sm text-body-md font-bold text-on-surface">{activeExData.sets || '3'}</span>
                              </div>
                              <div className="flex flex-col items-center justify-center py-0.5 border-x border-surface-variant">
                                <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-outline">Reps</span>
                                <span className="font-headline-sm text-body-md font-bold text-on-surface">{activeExData.reps || '10-12'}</span>
                              </div>
                              <div className="flex flex-col items-center justify-center py-0.5">
                                <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-primary">Tier</span>
                                <span className="font-body-sm text-[11px] font-semibold text-primary truncate max-w-full px-1">Weak Point</span>
                              </div>
                            </div>

                            <div className="p-3 rounded-lg bg-surface-container text-on-surface border border-surface-variant flex items-start gap-2.5 leading-relaxed">
                              <div className="p-1 rounded bg-primary-container/30 text-primary shrink-0 mt-0.5">
                                <Info className="w-3.5 h-3.5" />
                              </div>
                              <div className="font-body-sm text-[12px] leading-snug">
                                <strong className="text-on-surface font-semibold block mb-0.5">Hypertrophy Cue:</strong>
                                <span className="text-secondary">{activeExData.tip || 'Targeted eccentric control for maximum muscle hypertrophy.'}</span>
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                </div>
              )}

            </div>
          </div>

        </div>
      )}

      {/* ================= SECTION B: HOSTEL & HOME WORKOUT COMMAND ================= */}
      {activeCategory === 'home' && (
        <div className="animate-fade-in">
          {/* 1. Primary Routine Selector & Equipment Filters (Top Placement) */}
          <div className="surface-card mb-6 p-5 sm:p-6 space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="font-label-caps-md text-label-caps-md uppercase tracking-wider text-secondary">
                Switch Routine & Gear Filters
              </div>

              {/* Equipment Filter */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="font-label-caps-sm text-label-caps-sm uppercase text-outline flex items-center gap-1">
                  <Filter className="w-3.5 h-3.5 text-primary" />
                  Filter:
                </span>

                <button
                  type="button"
                  aria-pressed={equipmentFilter === 'all'}
                  onClick={() => handleEquipmentFilterChange('all')}
                  className={`px-3 py-1.5 rounded-lg font-label-caps-sm text-label-caps-sm uppercase transition-all ${equipmentFilter === 'all'
                    ? 'bg-inverse-surface text-inverse-on-surface shadow-sm'
                    : 'btn-kinetic-secondary py-1.5 px-3'
                    }`}
                >
                  All ({HOME_WORKOUT_ROUTINES.length})
                </button>

                <button
                  type="button"
                  aria-pressed={equipmentFilter === 'zero'}
                  onClick={() => handleEquipmentFilterChange('zero')}
                  className={`px-3 py-1.5 rounded-lg font-label-caps-sm text-label-caps-sm uppercase transition-all ${equipmentFilter === 'zero'
                    ? 'bg-inverse-surface text-inverse-on-surface shadow-sm'
                    : 'btn-kinetic-secondary py-1.5 px-3'
                    }`}
                >
                  Zero Equipment
                </button>

                <button
                  type="button"
                  aria-pressed={equipmentFilter === 'gear'}
                  onClick={() => handleEquipmentFilterChange('gear')}
                  className={`px-3 py-1.5 rounded-lg font-label-caps-sm text-label-caps-sm uppercase transition-all ${equipmentFilter === 'gear'
                    ? 'bg-inverse-surface text-inverse-on-surface shadow-sm'
                    : 'btn-kinetic-secondary py-1.5 px-3'
                    }`}
                >
                  Gear / Bands
                </button>
              </div>
            </div>

            {/* Routine Selector Cards */}
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {filteredHomeRoutines.map((routine) => {
                const isSelected = selectedRoutineId === routine.id;
                return (
                  <button
                    key={routine.id}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() => {
                      setSelectedRoutineId(routine.id);
                      setHomeMode('preset');
                    }}
                    className={`p-4 rounded-xl text-left border transition-all flex flex-col justify-between ${isSelected
                      ? 'border-primary bg-primary-container/20 shadow-sm ring-1 ring-primary'
                      : 'border-surface-variant bg-surface-container-low hover:border-outline'
                      }`}
                  >
                    <div className="space-y-2 w-full">
                      <div className="flex items-center justify-between w-full">
                        <span className="font-label-caps-sm text-[10px] uppercase tracking-wider px-2 py-0.5 bg-secondary-container text-on-secondary-container rounded">
                          {routine.duration}
                        </span>
                        <span className="font-body-sm text-[11px] text-outline">{routine.level}</span>
                      </div>
                      <h5 className="font-headline-sm text-headline-sm text-on-surface">
                        {routine.name}
                      </h5>
                    </div>

                    <div className="mt-3 pt-2.5 border-t border-surface-variant flex items-center justify-between font-body-sm text-[11px] text-secondary w-full">
                      <span>{routine.exercises.length} Movements</span>
                      <span className={routine.gearRequired ? 'text-tertiary font-semibold' : 'text-primary font-semibold'}>
                        {routine.gearRequired ? 'Gear Req.' : 'Bodyweight'}
                      </span>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-6 sm:p-space-xl shadow-sm space-y-space-lg">

            {/* Top Submode Switcher */}
            <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-surface-variant">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-lg bg-surface-container border border-surface-variant text-primary">
                  <HomeIcon className="w-5 h-5" />
                </div>
                <div>
                  <h3 className="type-section-title">
                    Hostel & Home Training Command
                  </h3>
                  <p className="type-secondary">
                    Calisthenics & Minimal Gear protocols engineered for small dorm spaces
                  </p>
                </div>
              </div>

              <div className="flex p-1 bg-surface-container border border-surface-variant rounded-lg gap-1">
                <button
                  type="button"
                  aria-pressed={homeMode === 'preset'}
                  onClick={() => setHomeMode('preset')}
                  className={`py-2 px-3.5 rounded-md font-label-caps-sm text-label-caps-sm uppercase tracking-wider transition-all flex items-center gap-1.5 ${homeMode === 'preset' ? 'bg-inverse-surface text-inverse-on-surface shadow-sm' : 'text-secondary hover:text-on-surface hover:bg-surface-container-high'
                    }`}
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>Follow-Along Presets</span>
                </button>
                <button
                  type="button"
                  aria-pressed={homeMode === 'custom'}
                  onClick={() => setHomeMode('custom')}
                  className={`py-2 px-3.5 rounded-md font-label-caps-sm text-label-caps-sm uppercase tracking-wider transition-all flex items-center gap-1.5 ${homeMode === 'custom' ? 'bg-inverse-surface text-inverse-on-surface shadow-sm' : 'text-secondary hover:text-on-surface hover:bg-surface-container-high'
                    }`}
                >
                  <Filter className="w-3.5 h-3.5" />
                  <span>Muscle Target Selector</span>
                </button>
              </div>
            </div>

            {/* Home Mode 1: Preset Routines */}
            {homeMode === 'preset' && (
              <div className="space-y-space-xl">

                {/* 1. Selected Routine Detail Deck */}
                <div className="space-y-space-md">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-surface-container p-4 sm:p-5 rounded-xl border border-surface-variant">
                    <div className="space-y-1">
                      <div className="font-label-caps-sm text-label-caps-sm uppercase tracking-wider text-primary font-bold">
                        Active Home Protocol
                      </div>
                      <h4 className="font-headline-md text-headline-md text-on-surface flex items-center gap-2">
                        <Flame className="w-5 h-5 text-primary" />
                        {activeRoutine.name}
                      </h4>
                      <p className="font-body-sm text-body-sm text-secondary">
                        Intensity: <strong className="text-on-surface">{activeRoutine.intensity}</strong> • Duration: <strong className="text-on-surface">{activeRoutine.duration}</strong> • Level: <strong className="text-on-surface">{activeRoutine.level}</strong>
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleStartTimer(60)}
                      className="btn-kinetic-accent text-xs py-2 px-4 flex items-center gap-1.5 shadow-sm shrink-0"
                    >
                      <Clock className="w-4 h-4" />
                      <span>Start Session Timer (60s)</span>
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-space-lg">
                    {activeRoutine.exercises.map((ex, idx) => (
                      <div
                        key={idx}
                        className="p-5 sm:p-space-lg rounded-xl bg-surface-container-lowest border border-surface-variant shadow-sm space-y-4 relative hover:border-primary/50 transition-all group flex flex-col justify-between"
                      >
                        <div className="space-y-3">
                          <div className="flex items-center justify-between">
                            <span className="font-label-caps-sm text-[10px] uppercase px-2.5 py-1 bg-secondary-container text-on-secondary-container rounded-lg inline-flex items-center gap-1.5">
                              <span className="w-1.5 h-1.5 rounded-full bg-primary" />
                              Exercise 0{idx + 1}
                            </span>
                            <span className="font-label-caps-sm text-[10px] uppercase text-secondary bg-surface-container px-2.5 py-1 rounded-full border border-surface-variant">
                              {ex.gear}
                            </span>
                          </div>

                          <h5 className="font-headline-md text-headline-md text-on-surface tracking-tight group-hover:text-primary transition-colors leading-snug">
                            {ex.name}
                          </h5>
                        </div>

                        <div
                          onClick={() => setZoomedImage(getHomeExerciseImage(ex.name))}
                          className="group relative bg-inverse-surface rounded-xl overflow-hidden border border-outline/30 hover:border-primary-container/70 flex items-center justify-center p-2.5 min-h-[240px] cursor-zoom-in transition-all shadow-sm"
                        >
                          <img
                            src={getHomeExerciseImage(ex.name)}
                            alt={ex.name}
                            className="w-full h-auto max-h-[280px] object-contain rounded-lg transition-transform duration-300 group-hover:scale-[1.02]"
                          />
                          <span className="absolute bottom-3 right-3 bg-primary-container text-on-primary-fixed font-label-caps-sm text-[10px] uppercase tracking-wider px-3 py-1 rounded-lg opacity-85 group-hover:opacity-100 transition-all flex items-center gap-1 shadow-md font-bold">
                            <Maximize2 className="w-3 h-3" />
                            Expand Guide
                          </span>
                        </div>

                        <div className="space-y-3">
                          <div className="grid grid-cols-3 gap-2 p-2.5 bg-surface-container-low rounded-lg border border-surface-variant text-center tabular-nums">
                            <div className="flex flex-col items-center justify-center py-0.5">
                              <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-outline">Sets</span>
                              <span className="font-headline-sm text-body-md font-bold text-on-surface">{ex.sets}</span>
                            </div>
                            <div className="flex flex-col items-center justify-center py-0.5 border-x border-surface-variant">
                              <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-outline">Reps</span>
                              <span className="font-headline-sm text-body-md font-bold text-on-surface">{ex.reps}</span>
                            </div>
                            <div className="flex flex-col items-center justify-center py-0.5">
                              <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-primary">Hold</span>
                              <span className="font-body-sm text-[11px] font-semibold text-primary">{ex.isoHold}</span>
                            </div>
                          </div>

                          <div className="p-3 rounded-lg bg-surface-container text-on-surface border border-surface-variant flex items-start gap-2.5 leading-relaxed">
                            <div className="p-1 rounded bg-primary-container/30 text-primary shrink-0 mt-0.5">
                              <Zap className="w-3.5 h-3.5" />
                            </div>
                            <div className="font-body-sm text-[12px] leading-snug">
                              <strong className="text-on-surface font-semibold block mb-0.5">Tactical Form Cue:</strong>
                              <span className="text-secondary">{ex.cues}</span>
                            </div>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>

              </div>
            )}

            {/* Home Mode 2: Custom Muscle Selector */}
            {homeMode === 'custom' && (
              <div className="space-y-space-lg">

                <div className="flex flex-wrap items-center gap-2">
                  <span className="font-label-caps-sm text-label-caps-sm uppercase tracking-wider text-outline mr-1">Target Group:</span>
                  {['Chest', 'Back', 'Legs', 'Core', 'Arms'].map((muscle) => {
                    const isSelected = selectedHomeMuscle === muscle;
                    return (
                      <button
                        key={muscle}
                        type="button"
                        aria-pressed={isSelected}
                        onClick={() => setSelectedHomeMuscle(muscle)}
                        className={`px-4 py-2 rounded-lg font-label-caps-sm text-label-caps-sm uppercase tracking-wider transition-all ${isSelected
                          ? 'bg-inverse-surface text-inverse-on-surface shadow-sm'
                          : 'bg-surface-container-low text-secondary border border-surface-variant hover:border-outline'
                          }`}
                      >
                        {muscle}
                      </button>
                    );
                  })}
                </div>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-space-lg">
                  {(HOME_CUSTOM_EXERCISES[selectedHomeMuscle] || []).map((ex, idx) => (
                    <div
                      key={idx}
                      className="p-5 sm:p-space-lg rounded-xl bg-surface-container-lowest border border-surface-variant shadow-sm space-y-4 relative hover:border-primary/50 transition-all group flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="font-label-caps-sm text-[10px] uppercase px-2.5 py-1 bg-secondary-container text-on-secondary-container rounded-lg">
                            {ex.gear}
                          </span>
                          <span className="font-label-caps-sm text-label-caps-sm text-outline">#0{idx + 1}</span>
                        </div>

                        <h5 className="font-headline-md text-headline-md text-on-surface tracking-tight group-hover:text-primary transition-colors leading-snug">
                          {ex.name}
                        </h5>
                      </div>

                      <div
                        onClick={() => setZoomedImage(getHomeExerciseImage(ex.name))}
                        className="group relative bg-inverse-surface rounded-xl overflow-hidden border border-outline/30 hover:border-primary-container/70 flex items-center justify-center p-2.5 min-h-[240px] cursor-zoom-in transition-all shadow-sm"
                      >
                        <img
                          src={getHomeExerciseImage(ex.name)}
                          alt={ex.name}
                          className="w-full h-auto max-h-[280px] object-contain rounded-lg transition-transform duration-300 group-hover:scale-[1.02]"
                        />
                        <span className="absolute bottom-3 right-3 bg-primary-container text-on-primary-fixed font-label-caps-sm text-[10px] uppercase tracking-wider px-3 py-1 rounded-lg opacity-85 group-hover:opacity-100 transition-all flex items-center gap-1 shadow-md font-bold">
                          <Maximize2 className="w-3 h-3" />
                          Expand Guide
                        </span>
                      </div>

                      <div className="space-y-3">
                        <div className="grid grid-cols-3 gap-2 p-2.5 bg-surface-container-low rounded-lg border border-surface-variant text-center tabular-nums">
                          <div className="flex flex-col items-center justify-center py-0.5">
                            <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-outline">Sets</span>
                            <span className="font-headline-sm text-body-md font-bold text-on-surface">{ex.sets}</span>
                          </div>
                          <div className="flex flex-col items-center justify-center py-0.5 border-x border-surface-variant">
                            <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-outline">Reps</span>
                            <span className="font-headline-sm text-body-md font-bold text-on-surface">{ex.reps}</span>
                          </div>
                          <div className="flex flex-col items-center justify-center py-0.5">
                            <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-primary">Iso</span>
                            <span className="font-body-sm text-[11px] font-semibold text-primary">{ex.iso}</span>
                          </div>
                        </div>

                        <div className="p-3 rounded-lg bg-surface-container text-on-surface border border-surface-variant flex items-start gap-2.5 leading-relaxed">
                          <div className="p-1 rounded bg-primary-container/30 text-primary shrink-0 mt-0.5">
                            <Zap className="w-3.5 h-3.5" />
                          </div>
                          <div className="font-body-sm text-[12px] leading-snug">
                            <strong className="text-on-surface font-semibold block mb-0.5">Execution Cue:</strong>
                            <span className="text-secondary">{ex.cue}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

              </div>
            )}

          </div>
        </div>
      )}

      {/* ================= SECTION C: EXERCISE LIBRARY ================= */}
      {activeCategory === 'library' && (
        <ExerciseLibraryView
          customExercises={customExercises}
          onDeleteCustomExercise={onDeleteCustomExercise}
          onAddToWorkout={(ex) => {
            const safeMuscle = MUSCLE_GROUPS.includes(ex.primaryMuscleForBuilder)
              ? ex.primaryMuscleForBuilder
              : 'Chest';
            const dbList = GYM_EXERCISE_DATABASE[safeMuscle] || [];
            const exactMatch = dbList.find((item) => item.name === ex.name);

            setNewExMuscle(safeMuscle);
            if (exactMatch) {
              setNewExName(exactMatch.name);
              setNewExCustomName('');
            } else {
              setNewExName(dbList[0]?.name || 'Barbell Bench Press');
              setNewExCustomName(ex.name);
            }
            setNewExSets(ex.sets || '3');
            setNewExReps(ex.reps || '8-12');
            setNewExTip(ex.cue || 'Execute with controlled tempo and solid mind-muscle connection.');

            handleSelectTemplate('custom');
            handleCategorySwitch('gym');
            setIsAddModalOpen(true);
          }}
        />
      )}

      {/* ================= MODAL 1: ADD CUSTOM MOVEMENT SLOT ================= */}
      {isAddModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fade-in"
          onClick={handleAddBackdropClick}
        >
          <div
            ref={addDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-custom-slot-title"
            tabIndex={-1}
            className="modal-shell w-full max-w-lg relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-inverse-surface border-b border-outline/20 p-5 text-inverse-on-surface flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-surface-container-highest/15 rounded-lg">
                  <Plus className="w-5 h-5 text-primary-container" />
                </div>
                <div>
                  <h3 id="add-custom-slot-title" className="font-headline-md text-headline-md text-inverse-on-surface">
                    Add Custom Movement Slot
                  </h3>
                  <p className="font-body-sm text-body-sm text-outline-variant">
                    Slot for {currentGymDay.day} training protocol
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-outline-variant hover:text-inverse-on-surface p-1.5 rounded-lg hover:bg-surface-container-highest/15 transition-colors"
                aria-label="Close custom movement modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleAddCustomExercise} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">

              {/* Muscle Group Selector */}
              <div>
                <label className="block font-label-caps-sm text-label-caps-sm text-secondary uppercase mb-1.5">
                  1. Target Muscle Group
                </label>
                <select
                  value={newExMuscle}
                  onChange={(e) => {
                    const chosen = e.target.value;
                    setNewExMuscle(chosen);
                    const list = GYM_EXERCISE_DATABASE[chosen] || [];
                    if (list.length > 0) {
                      setNewExName(list[0].name);
                      setNewExTip(list[0].tip || 'Controlled tempo.');
                    }
                  }}
                  className="w-full h-10 px-3 bg-surface-container-low border border-surface-variant rounded-lg font-body-sm text-body-sm font-semibold text-on-surface focus:outline-none focus:border-on-surface"
                  aria-label="Select target muscle group"
                >
                  {MUSCLE_GROUPS.map((mg) => (
                    <option key={mg} value={mg}>{mg}</option>
                  ))}
                </select>
              </div>

              {/* Movement Picker or Custom Name */}
              <div>
                <label className="block font-label-caps-sm text-label-caps-sm text-secondary uppercase mb-1.5">
                  2. Select Movement From Catalog
                </label>
                <select
                  value={newExName}
                  onChange={(e) => {
                    const sel = e.target.value;
                    setNewExName(sel);
                    const list = GYM_EXERCISE_DATABASE[newExMuscle] || [];
                    const found = list.find(x => x.name === sel);
                    if (found) {
                      setNewExTip(found.tip || 'Maintain proper form.');
                    }
                  }}
                  className="w-full h-10 px-3 bg-surface-container-low border border-surface-variant rounded-lg font-body-sm text-body-sm font-semibold text-on-surface focus:outline-none focus:border-on-surface"
                  aria-label="Select movement from catalog"
                >
                  {(GYM_EXERCISE_DATABASE[newExMuscle] || []).map((ex, i) => (
                    <option key={i} value={ex.name}>{ex.name} ({ex.target})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block font-label-caps-sm text-label-caps-sm text-secondary uppercase mb-1.5">
                  Or Type Custom Exercise Name (Optional Override)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Incline Smith Machine Press / Paused Deficit Deadlift"
                  value={newExCustomName}
                  onChange={(e) => setNewExCustomName(e.target.value)}
                  className="w-full h-10 px-3 bg-surface-container-low border border-surface-variant rounded-lg font-body-sm text-body-sm text-on-surface focus:outline-none focus:border-on-surface"
                  aria-label="Custom exercise name"
                />
              </div>

              {/* Visual Diagram Preview */}
              <div>
                <div className="font-label-caps-sm text-label-caps-sm text-outline uppercase mb-1.5">
                  Movement Form Guide Preview:
                </div>
                <GymVisual
                  exerciseName={newExCustomName || newExName}
                  muscleGroup={newExMuscle}
                  className="w-full h-32"
                />
              </div>

              {/* Sets & Reps */}
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block font-label-caps-sm text-label-caps-sm text-secondary uppercase mb-1.5">
                    Target Sets
                  </label>
                  <input
                    type="text"
                    required
                    value={newExSets}
                    onChange={(e) => setNewExSets(e.target.value)}
                    placeholder="e.g. 4"
                    className="w-full h-10 px-3 bg-surface-container-low border border-surface-variant rounded-lg font-body-sm text-body-sm font-semibold text-on-surface focus:outline-none focus:border-on-surface"
                    aria-label="Target sets"
                  />
                </div>
                <div>
                  <label className="block font-label-caps-sm text-label-caps-sm text-secondary uppercase mb-1.5">
                    Target Reps
                  </label>
                  <input
                    type="text"
                    required
                    value={newExReps}
                    onChange={(e) => setNewExReps(e.target.value)}
                    placeholder="e.g. 8-12"
                    className="w-full h-10 px-3 bg-surface-container-low border border-surface-variant rounded-lg font-body-sm text-body-sm font-semibold text-on-surface focus:outline-none focus:border-on-surface"
                    aria-label="Target reps"
                  />
                </div>
              </div>

              {/* Coaching Tip */}
              <div>
                <label className="block font-label-caps-sm text-label-caps-sm text-secondary uppercase mb-1.5">
                  Coaching Cue / Form Tip
                </label>
                <input
                  type="text"
                  value={newExTip}
                  onChange={(e) => setNewExTip(e.target.value)}
                  placeholder="e.g. Drive through heels and maintain rigid scapular retraction"
                  className="w-full h-10 px-3 bg-surface-container-low border border-surface-variant rounded-lg font-body-sm text-body-sm text-on-surface focus:outline-none focus:border-on-surface"
                  aria-label="Coaching cue"
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="flex-1 btn-kinetic-secondary py-2.5 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 btn-kinetic-accent py-2.5 text-xs flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Add Exercise</span>
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL 2: SWAP / REPLACE EXERCISE ================= */}
      {swapTarget && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fade-in"
          onClick={handleSwapBackdropClick}
        >
          <div
            ref={swapDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="swap-exercise-title"
            tabIndex={-1}
            className="modal-shell w-full max-w-md relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-inverse-surface border-b border-outline/20 p-5 text-inverse-on-surface flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <RefreshCw className="w-5 h-5 text-primary-container" />
                <div>
                  <h3 id="swap-exercise-title" className="font-headline-sm text-headline-sm text-inverse-on-surface">
                    Swap / Replace Exercise
                  </h3>
                  <p className="font-body-sm text-body-sm text-outline-variant">
                    Target Muscle: <strong>{swapTarget.muscle}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSwapTarget(null)}
                className="text-outline-variant hover:text-inverse-on-surface p-1.5 rounded-lg hover:bg-surface-container-highest/15 transition-colors"
                aria-label="Close swap exercise modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="font-body-sm text-body-sm text-secondary">
                Replacing: <strong className="text-on-surface">{swapTarget.currentName}</strong>
              </div>

              <div>
                <label className="block font-label-caps-sm text-label-caps-sm text-secondary uppercase mb-1.5">
                  Choose Replacement Movement
                </label>
                <select
                  value={swapSelectedEx}
                  onChange={(e) => setSwapSelectedEx(e.target.value)}
                  className="w-full h-10 px-3 bg-surface-container-low border border-surface-variant rounded-lg font-body-sm text-body-sm font-semibold text-on-surface focus:outline-none focus:border-on-surface"
                  aria-label="Choose replacement movement"
                >
                  {(GYM_EXERCISE_DATABASE[swapTarget.muscle] || []).map((ex, i) => (
                    <option key={i} value={ex.name}>{ex.name} ({ex.target})</option>
                  ))}
                </select>
              </div>

              {/* Form Guide Image */}
              <GymVisual
                exerciseName={swapSelectedEx || swapTarget.currentName}
                muscleGroup={swapTarget.muscle}
                className="w-full h-32"
              />

              <div className="flex gap-3 pt-2">
                <button
                  type="button"
                  onClick={() => setSwapTarget(null)}
                  className="flex-1 btn-kinetic-secondary py-2.5 text-xs"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSwap}
                  className="flex-1 btn-kinetic-accent py-2.5 text-xs flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  <span>Confirm Swap</span>
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Tactical Rest & Interval Timer Widget (Portaled to document.body to escape animate-fade-in transform containing block) */}
      {showTimerWidget && typeof document !== 'undefined' && createPortal(
        <div
          role="region"
          aria-label="Rest Interval Timer"
          className="fixed bottom-20 sm:bottom-24 right-4 sm:right-6 z-[45] bg-inverse-surface text-inverse-on-surface border border-primary-container/60 rounded-xl p-3.5 sm:p-4 shadow-xl backdrop-blur-md flex items-center gap-3 max-w-[calc(100vw-2rem)] w-auto"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-lg bg-primary-container/20 border border-primary-container/30 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 text-primary-container" />
            </div>
            <div>
              <div className="font-label-caps-sm text-[9px] uppercase tracking-wider text-primary-container">
                {timerSeconds === 0 ? 'REST COMPLETE!' : isTimerRunning ? 'INTERVAL ACTIVE' : 'TIMER PAUSED'}
              </div>
              <div className={`text-xl font-bold font-headline-md tabular-nums tracking-tight ${timerSeconds === 0 ? 'text-primary-fixed' : 'text-inverse-on-surface'}`}>
                {Math.floor(timerSeconds / 60).toString().padStart(2, '0')}:{(timerSeconds % 60).toString().padStart(2, '0')}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 border-l border-outline/20 pl-2.5 shrink-0">
            <button
              type="button"
              onClick={() => {
                if (timerSeconds === 0) {
                  setTimerSeconds(60);
                  setIsTimerRunning(true);
                } else {
                  setIsTimerRunning(prev => !prev);
                }
              }}
              className="px-2.5 py-1.5 bg-primary-container hover:bg-primary-fixed-dim text-on-primary-fixed rounded-lg font-label-caps-sm text-label-caps-sm uppercase font-bold transition-all"
            >
              {isTimerRunning ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => setTimerSeconds(prev => prev + 30)}
              className="px-2 py-1.5 bg-surface-container-highest/15 hover:bg-surface-container-highest/25 text-inverse-on-surface rounded-lg font-label-caps-sm text-label-caps-sm transition-all"
              title="Add 30 seconds"
            >
              +30s
            </button>
            <button
              type="button"
              onClick={() => {
                setTimerSeconds(60);
                setIsTimerRunning(false);
              }}
              className="p-1.5 bg-surface-container-highest/15 hover:bg-surface-container-highest/25 text-inverse-on-surface rounded-lg transition-all"
              title="Reset to 60s"
              aria-label="Reset timer to 60 seconds"
            >
              <RotateCcw className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => {
                setShowTimerWidget(false);
                setIsTimerRunning(false);
              }}
              className="p-1.5 text-outline-variant hover:text-inverse-on-surface transition-colors"
              aria-label="Close timer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>,
        document.body
      )}

      {/* ================= HOME INFOGRAPHIC FULL-SCREEN LIGHTBOX MODAL ================= */}
      {zoomedImage && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/90 backdrop-blur-md animate-fade-in cursor-zoom-out p-4"
          onClick={() => setZoomedImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label="Expanded Exercise Guide"
        >
          <button
            type="button"
            onClick={() => setZoomedImage(null)}
            className="absolute top-4 right-4 z-10 p-2.5 bg-white/10 hover:bg-white/20 text-white rounded-full transition-colors border border-white/20"
            aria-label="Close fullscreen guide"
          >
            <X className="w-6 h-6" />
          </button>
          <img
            src={zoomedImage}
            alt="Expanded Exercise Guide"
            className="max-w-[95vw] max-h-[92vh] object-contain rounded-xl shadow-2xl select-none"
            onClick={(e) => e.stopPropagation()}
            draggable={false}
          />
        </div>,
        document.body
      )}

    </div>
  );
}
