import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { 
  Dumbbell, 
  Home as HomeIcon, 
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
import { fetchCustomWorkout, syncCustomWorkout } from '../lib/supabase';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';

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
        className={`relative bg-gradient-to-br from-slate-950 via-[#0d1222] to-slate-950 rounded-2xl overflow-hidden border border-purple-500/20 shadow-inner group cursor-zoom-in transition-all duration-300 hover:border-purple-400/50 hover:shadow-[0_0_20px_rgba(139,92,246,0.2)] ${className}`}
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
        {/* Subtle Matrix Grid Texture */}
        <div className="absolute inset-0 bg-[radial-gradient(#8b5cf6_1px,transparent_1px)] [background-size:14px_14px] opacity-20 pointer-events-none" />

        {/* Top Control Header Bar: Movement Path / Execution */}
        <div className="relative z-10 flex items-center justify-between px-3.5 py-2 bg-slate-900/90 border-b border-purple-500/20 backdrop-blur-sm">
          <div className="flex items-center gap-2">
            <span className="w-2 h-2 rounded-full bg-orange-500 animate-ping" />
            <span className="text-[10px] font-mono font-bold uppercase tracking-wider text-purple-200">
              Movement Path / Execution
            </span>
          </div>
          <div className="flex items-center gap-1.5 px-2 py-0.5 rounded-md bg-white/10 text-[9px] font-mono font-semibold text-slate-300 group-hover:text-white group-hover:bg-purple-600/40 transition-colors">
            <Maximize2 className="w-3 h-3 text-purple-400" />
            <span>CLICK TO ZOOM</span>
          </div>
        </div>

        {/* Real Infographic Image Container */}
        <div className="relative p-2.5 flex items-center justify-center min-h-[220px]">
          <img
            src={imageSrc}
            alt={`${exerciseName} form guide`}
            className="w-full h-auto max-h-[280px] object-contain rounded-xl relative z-0 transition-transform duration-300 group-hover:scale-[1.02]"
            loading="lazy"
            draggable={false}
          />

          {/* Hover overlay hint */}
          <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100 pointer-events-none z-10">
            <span className="text-[11px] font-mono font-bold uppercase tracking-wider text-white bg-black/80 backdrop-blur px-3.5 py-1.5 rounded-xl border border-white/20 shadow-2xl flex items-center gap-2">
              <Maximize2 className="w-3.5 h-3.5 text-orange-400" />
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

export default function WorkoutPage({ user, setUser }) {
  // Main Category: 'gym' | 'home'
  const [activeCategory, setActiveCategory] = useState('gym');

  // Active Gym Template: 'ppl' | 'upper_lower' | 'custom'
  const [activeTemplateKey, setActiveTemplateKey] = useState('ppl');

  // Gym Day Selection Index (0 to 6)
  const [selectedDayIndex, setSelectedDayIndex] = useState(0);

  // Progressive Disclosure: Advanced Split & Custom Builder Controls
  const [isAdvancedOpen, setIsAdvancedOpen] = useState(false);

  // Custom Workout Routine 7-Day Schedule State
  const [customWorkoutSchedule, setCustomWorkoutSchedule] = useState(() => {
    return DEFAULT_CUSTOM_WORKOUT_SCHEDULE;
  });

  // Load user's saved custom workout on mount or user change
  useEffect(() => {
    let isMounted = true;
    async function loadSavedCustomWorkout() {
      const saved = await fetchCustomWorkout(user, DEFAULT_CUSTOM_WORKOUT_SCHEDULE);
      if (isMounted && saved && Array.isArray(saved) && saved.length === 7) {
        setCustomWorkoutSchedule(saved);
      }
    }
    loadSavedCustomWorkout();
    return () => {
      isMounted = false;
    };
  }, [user]);

  // Helper to update and persist custom workout schedule
  const updateCustomSchedule = (updater) => {
    setCustomWorkoutSchedule(prev => {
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
  const [customSlotState, setCustomSlotState] = useState({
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
  });

  // Sunday Custom 4-Slot State (for PPL & Upper Lower Sunday weak-point mode)
  const [sundaySlots, setSundaySlots] = useState([
    { muscle: 'Shoulders', exercise: 'Egyptian Cable Lateral Raise' },
    { muscle: 'Biceps', exercise: 'Cross-Body Hammer Curls' },
    { muscle: 'Abs/Core', exercise: 'Ab Wheel Rollouts' },
    { muscle: 'Forearms', exercise: 'Heavy Farmer\'s Walks' }
  ]);

  // Home Workout State
  const [homeMode, setHomeMode] = useState('preset'); // 'preset' | 'custom'
  const [equipmentFilter, setEquipmentFilter] = useState('all'); // 'all' | 'zero' | 'gear'
  const [selectedHomeMuscle, setSelectedHomeMuscle] = useState('Chest');
  const [selectedRoutineId, setSelectedRoutineId] = useState(HOME_WORKOUT_ROUTINES[0].id);
  const [zoomedImage, setZoomedImage] = useState(null);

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
  const filteredHomeRoutines = HOME_WORKOUT_ROUTINES.filter(routine => {
    if (equipmentFilter === 'zero') return !routine.gearRequired;
    if (equipmentFilter === 'gear') return routine.gearRequired;
    return true;
  });

  const activeRoutine = HOME_WORKOUT_ROUTINES.find(r => r.id === selectedRoutineId) || HOME_WORKOUT_ROUTINES[0];

  const handleAccessoryChange = (slotKey, value) => {
    setCustomSlotState(prev => ({
      ...prev,
      [activeTemplateKey]: {
        ...prev[activeTemplateKey],
        [selectedDayIndex]: {
          ...prev[activeTemplateKey]?.[selectedDayIndex],
          [slotKey]: value
        }
      }
    }));
  };

  const handleSundaySlotChange = (slotIdx, field, value) => {
    setSundaySlots(prev => {
      const updated = [...prev];
      if (field === 'muscle') {
        const availableExercises = GYM_EXERCISE_DATABASE[value] || [];
        const firstExerciseName = availableExercises[0]?.name || "Standard Movement";
        updated[slotIdx] = { muscle: value, exercise: firstExerciseName };
      } else if (field === 'exercise') {
        updated[slotIdx] = { ...updated[slotIdx], exercise: value };
      }
      return updated;
    });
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
      sets: newExSets || '3',
      reps: newExReps || '8-12',
      tip: newExTip.trim() || 'Execute with controlled tempo and solid mind-muscle connection.'
    };

    updateCustomSchedule(prev => {
      const updated = JSON.parse(JSON.stringify(prev));
      if (!Array.isArray(updated[selectedDayIndex].exercises)) {
        updated[selectedDayIndex].exercises = [];
      }
      updated[selectedDayIndex].exercises.push(newEntry);
      return updated;
    });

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
        setTimerSeconds(prev => prev - 1);
      }, 1000);
    } else if (timerSeconds === 0) {
      setIsTimerRunning(false);
    }
    return () => clearInterval(interval);
  }, [isTimerRunning, timerSeconds]);

  const handleStartTimer = (seconds = 60) => {
    setTimerSeconds(seconds);
    setIsTimerRunning(true);
    setShowTimerWidget(true);
  };

  // Calculate exercise count for Today's Training Brief
  const getActiveExerciseCountText = () => {
    if (currentGymDay.isRest) {
      return 'Rest & Active Recovery (0 Lifts)';
    }
    if (isCustomTemplate) {
      const len = currentGymDay.exercises?.length || 0;
      return `${len} Custom ${len === 1 ? 'Movement' : 'Movements'}`;
    }
    if (isSunday) {
      return '4 Dynamic Weak-Point Slots';
    }
    return '4 Tactical Lifts (2 Heavy + 2 Accessories)';
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 md:py-12 space-y-8 animate-fade-in overflow-x-hidden w-full max-w-full">
      
      {/* 1. Page Heading */}
      <div className="text-center space-y-2.5 max-w-3xl mx-auto">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-mono font-bold uppercase tracking-wider text-slate-700 bg-slate-100 border border-slate-200">
          <Dumbbell className="w-3.5 h-3.5 text-orange-500" />
          <span>Tactical Workout Suite • Master Architecture</span>
        </div>
        <h1 className="text-3xl sm:text-4xl md:text-5xl font-black text-slate-900 font-heading tracking-tight">
          Forge Your Iron Training Suite
        </h1>
        <p className="text-sm sm:text-base text-slate-600 max-w-2xl mx-auto leading-relaxed font-normal">
          Execute your daily training protocol with biomechanical visuals, accessory customization, and tactical interval timers.
        </p>

        {/* Direct Download Master Exercises Catalog PDF */}
        <div className="pt-1 flex justify-center">
          <a
            href="/IronRation_Exercises_List.pdf"
            download="IronRation_Exercises_List.pdf"
            className="inline-flex items-center gap-2 px-3.5 py-1.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs font-bold shadow-sm transition-all border border-slate-700"
          >
            <FileDown className="w-3.5 h-3.5 text-orange-400" />
            <span>Download All Exercises Catalog (PDF)</span>
          </a>
        </div>
      </div>

      {/* 2. Gym / Home Mode Switcher */}
      <div className="flex flex-col sm:flex-row items-center justify-center gap-3 max-w-2xl mx-auto">
        <button
          type="button"
          aria-pressed={activeCategory === 'gym'}
          onClick={() => setActiveCategory('gym')}
          className={`w-full sm:w-1/2 py-3 px-4 rounded-2xl text-xs font-extrabold border-2 transition-all flex items-center justify-center gap-2.5 shadow-sm ${
            activeCategory === 'gym'
              ? 'btn-3d-purple text-white border-purple-700 ring-2 ring-purple-400/40'
              : 'btn-3d-white text-slate-700 border-slate-200 hover:border-purple-300'
          }`}
        >
          <Dumbbell className="w-4 h-4 text-orange-400" />
          <span>Gym Execution Hub (7-Day Split)</span>
        </button>

        <button
          type="button"
          aria-pressed={activeCategory === 'home'}
          onClick={() => setActiveCategory('home')}
          className={`w-full sm:w-1/2 py-3 px-4 rounded-2xl text-xs font-extrabold border-2 transition-all flex items-center justify-center gap-2.5 shadow-sm ${
            activeCategory === 'home'
              ? 'btn-3d-orange text-white border-orange-700 ring-2 ring-orange-400/40'
              : 'btn-3d-white text-slate-700 border-slate-200 hover:border-orange-300'
          }`}
        >
          <HomeIcon className="w-4 h-4 text-orange-500" />
          <span>Hostel & Home Command</span>
        </button>
      </div>

      {/* ================= SECTION A: 7-DAY GYM WORKOUT EXECUTION HUB ================= */}
      {activeCategory === 'gym' && (
        <div className="space-y-6">
          
          {/* Training Split & Custom Builder Controls (Top Placement directly below Mode Switcher) */}
          <div className="bg-white border-2 border-slate-200/90 hover:border-purple-300 rounded-2xl shadow-sm overflow-hidden transition-all duration-200">
            {/* Collapsible Header */}
            <button
              type="button"
              onClick={() => setIsAdvancedOpen(!isAdvancedOpen)}
              aria-expanded={isAdvancedOpen}
              aria-controls="advanced-training-settings"
              className="w-full p-4 sm:p-5 flex items-center justify-between text-left hover:bg-slate-50/80 transition-colors select-none cursor-pointer group"
            >
              <div className="flex items-center gap-3.5">
                <div className="w-10 h-10 rounded-xl bg-purple-50 border border-purple-200 text-purple-700 flex items-center justify-center shrink-0 shadow-2xs group-hover:bg-purple-100 transition-colors">
                  <Settings2 className="w-5 h-5" />
                </div>
                <div>
                  <div className="text-sm font-bold text-slate-900 font-heading flex flex-wrap items-center gap-2">
                    <span>Training Split & Custom Builder Controls</span>
                    <span className="text-[10px] font-mono font-medium text-slate-500 bg-slate-100 px-2 py-0.5 rounded border border-slate-200">
                      Advanced Architecture
                    </span>
                  </div>
                  {/* Active template summary badges displayed even when collapsed */}
                  <div className="flex flex-wrap items-center gap-1.5 mt-1.5">
                    <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 bg-purple-50 text-purple-700 rounded-md border border-purple-200/80 shadow-2xs">
                      Split: {activeTemplate.title.split('(')[0].trim()}
                    </span>
                    <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 bg-slate-100 text-slate-700 rounded-md border border-slate-200 shadow-2xs">
                      Template: {activeTemplateKey.toUpperCase()}
                    </span>
                    {isCustomTemplate && (
                      <span className="text-[11px] font-mono font-bold px-2.5 py-0.5 bg-amber-50 text-amber-800 rounded-md border border-amber-200 shadow-2xs">
                        Custom Builder Active
                      </span>
                    )}
                  </div>
                </div>
              </div>

              <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-purple-50 group-hover:bg-purple-100 text-purple-700 border border-purple-200 text-xs font-bold transition-all shadow-2xs shrink-0">
                <span>{isAdvancedOpen ? 'Close Settings' : 'Configure Split'}</span>
                <ChevronDown className={`w-4 h-4 transition-transform duration-200 ${isAdvancedOpen ? 'rotate-180' : ''}`} />
              </div>
            </button>

            {/* Expandable Configuration Content */}
            {isAdvancedOpen && (
              <div 
                id="advanced-training-settings"
                className="p-5 sm:p-6 border-t border-slate-100 space-y-6 bg-slate-50/50"
              >
                {/* 3-Option Template Selector */}
                <div className="space-y-3">
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-1">
                    <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                      <Layers className="w-4 h-4 text-purple-600" />
                      <span>Choose Master Split Template:</span>
                    </span>
                    <span className="text-[11px] font-medium text-slate-500">
                      Active: <strong className="text-purple-700">{activeTemplate.title}</strong>
                    </span>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    {/* Option 1: PPL */}
                    <button
                      type="button"
                      aria-pressed={activeTemplateKey === 'ppl'}
                      onClick={() => {
                        setActiveTemplateKey('ppl');
                        setSelectedDayIndex(0);
                      }}
                      className={`p-4 rounded-xl text-left border-2 transition-all flex flex-col justify-between gap-2 ${
                        activeTemplateKey === 'ppl'
                          ? 'btn-3d-purple text-white border-purple-600 shadow-md ring-2 ring-purple-400/40'
                          : 'btn-3d-white text-slate-800 border-slate-200 hover:border-purple-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-extrabold uppercase tracking-wider">Option 1</div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          activeTemplateKey === 'ppl' ? 'bg-white/20 text-white' : 'bg-purple-100 text-purple-800'
                        }`}>
                          Default Standard
                        </span>
                      </div>
                      <div className="text-sm font-bold font-heading leading-snug">
                        Push / Pull / Legs (PPL Hypertrophy)
                      </div>
                    </button>

                    {/* Option 2: Upper / Lower */}
                    <button
                      type="button"
                      aria-pressed={activeTemplateKey === 'upper_lower'}
                      onClick={() => {
                        setActiveTemplateKey('upper_lower');
                        setSelectedDayIndex(0);
                      }}
                      className={`p-4 rounded-xl text-left border-2 transition-all flex flex-col justify-between gap-2 ${
                        activeTemplateKey === 'upper_lower'
                          ? 'btn-3d-purple text-white border-purple-600 shadow-md ring-2 ring-purple-400/40'
                          : 'btn-3d-white text-slate-800 border-slate-200 hover:border-purple-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-extrabold uppercase tracking-wider">Option 2</div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          activeTemplateKey === 'upper_lower' ? 'bg-white/20 text-white' : 'bg-purple-100 text-purple-800'
                        }`}>
                          Power & Recovery
                        </span>
                      </div>
                      <div className="text-sm font-bold font-heading leading-snug">
                        Upper / Lower Split (Strength & Density)
                      </div>
                    </button>

                    {/* Option 3: Custom Routine */}
                    <button
                      type="button"
                      aria-pressed={activeTemplateKey === 'custom'}
                      onClick={() => {
                        setActiveTemplateKey('custom');
                        setSelectedDayIndex(0);
                      }}
                      className={`p-4 rounded-xl text-left border-2 transition-all flex flex-col justify-between gap-2 ${
                        activeTemplateKey === 'custom'
                          ? 'btn-3d-purple text-white border-purple-600 shadow-md ring-2 ring-purple-400/50'
                          : 'btn-3d-white text-slate-800 border-slate-200 hover:border-purple-300'
                      }`}
                    >
                      <div className="flex items-center justify-between">
                        <div className="text-xs font-extrabold uppercase tracking-wider flex items-center gap-1.5">
                          <Sparkles className="w-3.5 h-3.5 text-amber-300" />
                          <span>Option 3</span>
                        </div>
                        <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${
                          activeTemplateKey === 'custom' ? 'bg-amber-400 text-slate-950 font-black' : 'bg-amber-100 text-amber-900'
                        }`}>
                          Dynamic & Editable
                        </span>
                      </div>
                      <div className="text-sm font-bold font-heading leading-snug">
                        Custom Routine (Cadet Custom Builder)
                      </div>
                    </button>
                  </div>
                </div>

                {/* Custom Routine Specific Controls: Muscle Focus Tags & Reset */}
                {isCustomTemplate && (
                  <div className="space-y-4 pt-2 border-t border-slate-200">
                    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                      <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-700 flex items-center gap-1.5">
                        <Tag className="w-3.5 h-3.5 text-purple-600" />
                        <span>Target Muscle Focus Tags ({currentGymDay.day}):</span>
                      </span>

                      <button
                        type="button"
                        onClick={handleResetCustomSchedule}
                        className="text-[11px] font-bold text-slate-600 hover:text-purple-700 bg-white hover:bg-purple-50 px-2.5 py-1 rounded-lg border border-slate-200 transition-colors flex items-center gap-1 shrink-0"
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
                            className={`px-3 py-1.5 rounded-xl text-xs font-extrabold transition-all flex items-center gap-1.5 ${
                              isSelected
                                ? 'bg-purple-600 text-white shadow-sm ring-2 ring-purple-400/50'
                                : 'bg-white text-slate-700 border border-slate-200 hover:border-purple-300 hover:bg-purple-50/50'
                            }`}
                          >
                            {isSelected && <Check className="w-3 h-3 text-white" />}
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
              <label className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500 flex items-center gap-1.5">
                <Calendar className="w-3.5 h-3.5 text-purple-600" />
                <span>7-Day Schedule Selector</span>
              </label>
              <div className="text-xs text-slate-500 font-medium">
                Active Training Day: <strong className="text-purple-700">{currentGymDay.day} ({currentGymDay.tabLabel})</strong>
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
                    className={`py-3 px-2 rounded-2xl text-xs font-extrabold border-2 transition-all flex flex-col items-center justify-center gap-1 relative select-none ${
                      isSelected
                        ? 'bg-slate-900 text-white border-slate-900 shadow-md ring-2 ring-orange-500'
                        : isRest
                          ? 'bg-slate-100 text-slate-600 border-slate-300 hover:bg-slate-200'
                          : isSun
                            ? 'bg-orange-50 text-orange-800 border-orange-200 hover:border-orange-400'
                            : 'bg-white text-slate-700 border-slate-200 hover:border-purple-300'
                    }`}
                  >
                    {/* Unmistakable text-based active day indicator */}
                    <div className="flex items-center gap-1">
                      <span className={`text-[10px] tracking-wider uppercase font-mono ${isSelected ? 'text-orange-400 font-bold' : 'opacity-70'}`}>
                        {item.day.slice(0, 3)}
                      </span>
                      {isSelected && (
                        <span className="text-[9px] font-mono font-black uppercase px-1 py-0.2 bg-orange-600 text-white rounded">
                          ACTIVE
                        </span>
                      )}
                    </div>

                    <span className="font-heading text-sm whitespace-nowrap truncate max-w-full">
                      {item.tabLabel}
                    </span>

                    {isCustomTemplate && (
                      <span className={`text-[8px] px-1.5 py-0.2 rounded font-bold uppercase ${
                        isSelected 
                          ? 'bg-white/20 text-white' 
                          : isRest 
                            ? 'bg-slate-700 text-slate-200' 
                            : 'bg-purple-100 text-purple-800'
                      }`}>
                        {isRest ? 'Rest' : `${item.exercises?.length || 0} Slots`}
                      </span>
                    )}

                    {isSun && !isSelected && (
                      <span className="text-[9px] px-1.5 py-0.2 rounded bg-orange-100 text-orange-900 font-bold uppercase">
                        Dynamic
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>

          {/* 4. Compact “Today’s Training Brief” Area */}
          <div className="bg-white border-2 border-slate-200/90 rounded-2xl p-5 sm:p-6 shadow-sm space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-slate-100 pb-3.5">
              <div className="flex items-center gap-3">
                <div className={`w-10 h-10 rounded-xl flex items-center justify-center shrink-0 border ${
                  currentGymDay.isRest
                    ? 'bg-slate-100 border-slate-300 text-slate-700'
                    : isSunday
                      ? 'bg-orange-500/15 border-orange-500/30 text-orange-600'
                      : 'bg-purple-500/15 border-purple-500/30 text-purple-700'
                }`}>
                  {currentGymDay.isRest ? <Moon className="w-5 h-5" /> : <Flame className="w-5 h-5" />}
                </div>
                <div>
                  <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-slate-400">
                    Today’s Training Brief // {currentGymDay.day.toUpperCase()}
                  </div>
                  <h2 className="text-base sm:text-lg font-bold text-slate-900 font-heading">
                    {currentGymDay.name || `${currentGymDay.day} Training Protocol`}
                  </h2>
                </div>
              </div>

              {/* Quick Actions & Status */}
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono font-bold px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg border border-slate-200">
                  {activeTemplate.title.split('(')[0].trim()}
                </span>
                <button
                  onClick={handleExportPdf}
                  disabled={isExportingPdf}
                  className="btn-3d-white py-1.5 px-3 text-xs font-bold flex items-center gap-1.5 text-purple-700 border-slate-200 hover:border-purple-300"
                  title="Download print-ready A4 routine poster"
                >
                  <FileDown className="w-3.5 h-3.5 text-purple-600" />
                  <span>{isExportingPdf ? 'Exporting...' : 'PDF Routine'}</span>
                </button>
                <button
                  onClick={() => handleStartTimer(60)}
                  className="btn-3d-orange py-1.5 px-3 text-xs font-bold flex items-center gap-1.5 text-white shadow-sm"
                  title="Launch floating rest timer"
                >
                  <Clock className="w-3.5 h-3.5" />
                  <span>{isTimerRunning ? `Timer: ${timerSeconds}s` : 'Start Rest Timer'}</span>
                </button>
              </div>
            </div>

            {/* Target, Focus, and Volume Brief Grid */}
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-center sm:text-left">
              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[10px] font-mono font-bold text-slate-500 uppercase">Selected Day</div>
                <div className="text-base font-bold text-slate-900 font-heading mt-0.5 flex items-center gap-1.5 justify-center sm:justify-start">
                  <span>{currentGymDay.day}</span>
                  <span className={`text-[10px] font-mono font-extrabold px-1.5 py-0.5 rounded ${
                    currentGymDay.isRest 
                      ? 'bg-slate-200 text-slate-800' 
                      : isSunday 
                        ? 'bg-orange-100 text-orange-900' 
                        : 'bg-purple-100 text-purple-900'
                  }`}>
                    {currentGymDay.tabLabel}
                  </span>
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[10px] font-mono font-bold text-slate-500 uppercase">Session Focus</div>
                <div className="text-sm sm:text-base font-bold text-slate-800 font-heading mt-0.5 truncate" title={currentGymDay.focus}>
                  {currentGymDay.focus}
                </div>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-200">
                <div className="text-[10px] font-mono font-bold text-slate-500 uppercase">Movement Volume</div>
                <div className="text-sm sm:text-base font-bold text-purple-800 font-heading mt-0.5">
                  {getActiveExerciseCountText()}
                </div>
              </div>
            </div>

            {/* Next Action Prompt / Guidance */}
            <div className={`p-3 rounded-xl border flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs ${
              currentGymDay.isRest
                ? 'bg-slate-50 border-slate-300 text-slate-700'
                : isSunday
                  ? 'bg-orange-50/80 border-orange-200 text-orange-950'
                  : 'bg-purple-50/70 border-purple-200 text-purple-950'
            }`}>
              <div className="flex items-center gap-2">
                <Sparkles className={`w-4 h-4 shrink-0 ${currentGymDay.isRest ? 'text-slate-600' : 'text-orange-500'}`} />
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
                  className={`py-1 px-3 text-xs font-bold rounded-lg border transition-all shrink-0 ${
                    currentGymDay.isRest
                      ? 'bg-purple-700 text-white border-purple-700 shadow-xs'
                      : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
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
            className="space-y-4"
          >
            <div className="flex items-center justify-between">
              <h3 className="text-lg font-bold font-heading text-slate-900 flex items-center gap-2">
                <span>{currentGymDay.day} Workout Execution</span>
                <span className="text-xs font-mono font-normal text-slate-400">
                  // {currentGymDay.tabLabel}
                </span>
              </h3>
              <div className="flex items-center gap-2 text-xs font-mono text-slate-400">
                <span>{isCustomTemplate ? 'CADET BUILDER' : activeTemplate.tag}</span>
              </div>
            </div>

            <div id="workout-routine-export-card" className="space-y-6">

              {/* ================= CASE 1: CUSTOM BUILDER ROUTINE VIEW ================= */}
              {isCustomTemplate && (
                <div className="space-y-6">

                  {/* If day is marked as REST DAY */}
                  {currentGymDay.isRest ? (
                    <div className="bg-slate-900 rounded-3xl p-6 sm:p-8 text-white border-2 border-slate-800 shadow-sm space-y-6 text-center sm:text-left">
                      <div className="flex flex-col sm:flex-row items-center justify-between gap-4 border-b border-slate-800 pb-5">
                        <div className="flex items-center gap-4">
                          <div className="p-3.5 bg-slate-800 rounded-2xl border border-slate-700">
                            <Moon className="w-8 h-8 text-orange-400" />
                          </div>
                          <div>
                            <h4 className="text-xl font-bold font-heading text-white">
                              {currentGymDay.day} • Active Recovery & CNS De-load
                            </h4>
                            <p className="text-xs text-slate-400">
                              Muscles synthesize and rebuild during recovery. Prioritize sleep & hydration.
                            </p>
                          </div>
                        </div>
                        <button
                          onClick={() => handleToggleRestDay(selectedDayIndex)}
                          className="btn-command-primary py-2 px-4 text-xs font-extrabold whitespace-nowrap"
                        >
                          <Zap className="w-3.5 h-3.5 mr-1" />
                          Switch to Active Training
                        </button>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                        <div className="p-4 bg-slate-800/60 rounded-2xl border border-slate-700/80 space-y-1">
                          <div className="text-[10px] font-mono font-bold text-orange-400 uppercase">Protein Target</div>
                          <div className="text-base font-bold text-white font-heading">Hit 100% Daily Target</div>
                          <p className="text-[11px] text-slate-400">Maintain high leucine frequency across meals.</p>
                        </div>
                        <div className="p-4 bg-slate-800/60 rounded-2xl border border-slate-700/80 space-y-1">
                          <div className="text-[10px] font-mono font-bold text-cyan-400 uppercase">Hydration</div>
                          <div className="text-base font-bold text-white font-heading">3.5 - 4.0 Litres Water</div>
                          <p className="text-[11px] text-slate-400">Flush metabolic waste and restore muscle glycogen.</p>
                        </div>
                        <div className="p-4 bg-slate-800/60 rounded-2xl border border-slate-700/80 space-y-1">
                          <div className="text-[10px] font-mono font-bold text-emerald-400 uppercase">Sleep Architecture</div>
                          <div className="text-base font-bold text-white font-heading">7.5 - 8.5 Hours Deep</div>
                          <p className="text-[11px] text-slate-400">Peak natural Growth Hormone release window.</p>
                        </div>
                      </div>
                    </div>
                  ) : (
                    /* If day is an ACTIVE TRAINING DAY */
                    <>
                      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                        {(currentGymDay.exercises || []).map((ex, exIdx) => (
                          <div 
                            key={ex.id || exIdx}
                            className="p-5 sm:p-6 rounded-2xl bg-white border-2 border-slate-200/90 shadow-xs space-y-4 hover:border-purple-400 hover:shadow-xl transition-all duration-300 relative group flex flex-col justify-between"
                          >
                            <div className="space-y-3">
                              {/* Slot Header & Action Controls */}
                              <div className="flex items-center justify-between">
                                <div className="flex items-center gap-2">
                                  <span className="text-[10px] font-mono font-extrabold uppercase tracking-wider px-2.5 py-1 bg-purple-100/90 text-purple-900 rounded-lg border border-purple-200/80 inline-flex items-center gap-1.5 shadow-2xs">
                                    <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
                                    Slot 0{exIdx + 1}
                                  </span>
                                  <span className="text-xs font-bold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-full border border-purple-200/80 shadow-2xs">
                                    {ex.muscle}
                                  </span>
                                </div>

                                {/* Action Controls: Swap & Delete */}
                                <div className="flex items-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => handleOpenSwapModal(selectedDayIndex, exIdx)}
                                    className="p-2 bg-slate-100 hover:bg-purple-100 text-slate-600 hover:text-purple-700 rounded-xl transition-all duration-200 border border-slate-200 hover:scale-105 active:scale-95 shadow-2xs"
                                    title="Swap / Replace Exercise from database"
                                    aria-label={`Swap ${ex.name}`}
                                  >
                                    <RefreshCw className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => handleDeleteCustomExercise(selectedDayIndex, exIdx)}
                                    className="p-2 bg-slate-100 hover:bg-rose-100 text-slate-600 hover:text-rose-700 rounded-xl transition-all duration-200 border border-slate-200 hover:scale-105 active:scale-95 shadow-2xs"
                                    title="Remove this movement from today's routine"
                                    aria-label={`Delete ${ex.name} from ${currentGymDay.day}`}
                                  >
                                    <Trash2 className="w-3.5 h-3.5" />
                                  </button>
                                </div>
                              </div>

                              <h4 className="text-lg font-black text-slate-900 font-heading tracking-tight group-hover:text-purple-900 transition-colors leading-snug">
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
                              <div className="grid grid-cols-3 gap-2 p-2.5 bg-slate-50/90 rounded-xl border border-slate-200/70 text-center shadow-2xs">
                                <div className="flex flex-col items-center justify-center py-0.5">
                                  <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-slate-400">Sets</span>
                                  <span className="text-sm font-mono font-black text-slate-900">{ex.sets || '3-4'}</span>
                                </div>
                                <div className="flex flex-col items-center justify-center py-0.5 border-x border-slate-200/70">
                                  <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-slate-400">Reps</span>
                                  <span className="text-sm font-mono font-black text-slate-900">{ex.reps || '8-12'}</span>
                                </div>
                                <div className="flex flex-col items-center justify-center py-0.5">
                                  <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-purple-500">Tier</span>
                                  <span className="text-[11px] font-extrabold text-purple-700 truncate max-w-full px-1">Custom Slot</span>
                                </div>
                              </div>

                              <div className="p-3 rounded-xl bg-purple-50/50 text-slate-700 border border-purple-100/80 flex items-start gap-2.5 leading-relaxed text-xs">
                                <div className="p-1 rounded-md bg-purple-100 text-purple-700 shrink-0 mt-0.5">
                                  <Info className="w-3.5 h-3.5" />
                                </div>
                                <div className="text-[11.5px] leading-snug">
                                  <strong className="text-purple-950 font-bold block mb-0.5 font-heading">Tactical Form Cue:</strong>
                                  <span className="text-slate-700">{ex.tip || 'Focus on controlled eccentric lowering and solid lockout.'}</span>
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
                          className="w-full py-4 border-2 border-dashed border-purple-300 hover:border-purple-600 rounded-2xl bg-purple-50/40 hover:bg-purple-50 text-purple-800 font-extrabold text-sm flex items-center justify-center gap-2 transition-all shadow-xs group"
                        >
                          <div className="p-1 bg-purple-200 group-hover:bg-purple-600 group-hover:text-white rounded-lg transition-colors">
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
                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  
                  {/* Slot 1: Auto-Filled Core Compound */}
                  <div className="p-5 sm:p-6 rounded-2xl bg-white border-2 border-slate-200/90 shadow-xs space-y-4 hover:border-purple-400 hover:shadow-xl transition-all duration-300 relative group flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono font-extrabold uppercase tracking-wider px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg border border-slate-200/80 inline-flex items-center gap-1.5 shadow-2xs">
                          <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
                          Slot 01 • Core Compound
                        </span>
                        <span className="text-xs font-bold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-full border border-purple-200/80 shadow-2xs inline-flex items-center gap-1">
                          <Dumbbell className="w-3 h-3 text-purple-500" />
                          {currentGymDay.autoFilled[0].muscle}
                        </span>
                      </div>

                      <h4 className="text-lg font-black text-slate-900 font-heading tracking-tight group-hover:text-purple-900 transition-colors leading-snug">
                        {currentGymDay.autoFilled[0].name}
                      </h4>
                    </div>

                    <GymVisual 
                      exerciseName={currentGymDay.autoFilled[0].name} 
                      muscleGroup={currentGymDay.autoFilled[0].muscle} 
                    />

                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-2 p-2.5 bg-slate-50/90 rounded-xl border border-slate-200/70 text-center shadow-2xs">
                        <div className="flex flex-col items-center justify-center py-0.5">
                          <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-slate-400">Sets</span>
                          <span className="text-sm font-mono font-black text-slate-900">{currentGymDay.autoFilled[0].sets}</span>
                        </div>
                        <div className="flex flex-col items-center justify-center py-0.5 border-x border-slate-200/70">
                          <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-slate-400">Reps</span>
                          <span className="text-sm font-mono font-black text-slate-900">{currentGymDay.autoFilled[0].reps}</span>
                        </div>
                        <div className="flex flex-col items-center justify-center py-0.5">
                          <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-purple-500">Protocol</span>
                          <span className="text-[11px] font-extrabold text-purple-700 truncate max-w-full px-1">Heavy Compound</span>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-purple-50/50 text-slate-700 border border-purple-100/80 flex items-start gap-2.5 leading-relaxed text-xs">
                        <div className="p-1 rounded-md bg-purple-100 text-purple-700 shrink-0 mt-0.5">
                          <Info className="w-3.5 h-3.5" />
                        </div>
                        <div className="text-[11.5px] leading-snug">
                          <strong className="text-purple-950 font-bold block mb-0.5 font-heading">Tactical Form Cue:</strong>
                          <span className="text-slate-700">{currentGymDay.autoFilled[0].tip}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Slot 2: Auto-Filled Core Compound */}
                  <div className="p-5 sm:p-6 rounded-2xl bg-white border-2 border-slate-200/90 shadow-xs space-y-4 hover:border-purple-400 hover:shadow-xl transition-all duration-300 relative group flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono font-extrabold uppercase tracking-wider px-2.5 py-1 bg-slate-100 text-slate-700 rounded-lg border border-slate-200/80 inline-flex items-center gap-1.5 shadow-2xs">
                          <span className="w-1.5 h-1.5 rounded-full bg-purple-600" />
                          Slot 02 • Core Compound
                        </span>
                        <span className="text-xs font-bold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-full border border-purple-200/80 shadow-2xs inline-flex items-center gap-1">
                          <Dumbbell className="w-3 h-3 text-purple-500" />
                          {currentGymDay.autoFilled[1].muscle}
                        </span>
                      </div>

                      <h4 className="text-lg font-black text-slate-900 font-heading tracking-tight group-hover:text-purple-900 transition-colors leading-snug">
                        {currentGymDay.autoFilled[1].name}
                      </h4>
                    </div>

                    <GymVisual 
                      exerciseName={currentGymDay.autoFilled[1].name} 
                      muscleGroup={currentGymDay.autoFilled[1].muscle} 
                    />

                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-2 p-2.5 bg-slate-50/90 rounded-xl border border-slate-200/70 text-center shadow-2xs">
                        <div className="flex flex-col items-center justify-center py-0.5">
                          <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-slate-400">Sets</span>
                          <span className="text-sm font-mono font-black text-slate-900">{currentGymDay.autoFilled[1].sets}</span>
                        </div>
                        <div className="flex flex-col items-center justify-center py-0.5 border-x border-slate-200/70">
                          <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-slate-400">Reps</span>
                          <span className="text-sm font-mono font-black text-slate-900">{currentGymDay.autoFilled[1].reps}</span>
                        </div>
                        <div className="flex flex-col items-center justify-center py-0.5">
                          <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-purple-500">Protocol</span>
                          <span className="text-[11px] font-extrabold text-purple-700 truncate max-w-full px-1">Compound Power</span>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-purple-50/50 text-slate-700 border border-purple-100/80 flex items-start gap-2.5 leading-relaxed text-xs">
                        <div className="p-1 rounded-md bg-purple-100 text-purple-700 shrink-0 mt-0.5">
                          <Info className="w-3.5 h-3.5" />
                        </div>
                        <div className="text-[11.5px] leading-snug">
                          <strong className="text-purple-950 font-bold block mb-0.5 font-heading">Tactical Form Cue:</strong>
                          <span className="text-slate-700">{currentGymDay.autoFilled[1].tip}</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Slot 3: Customizable Tactical Accessory Dropdown */}
                  <div className="p-5 sm:p-6 rounded-2xl bg-white border-2 border-orange-200/90 shadow-xs space-y-4 hover:border-orange-400 hover:shadow-xl transition-all duration-300 relative group flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono font-extrabold uppercase tracking-wider px-2.5 py-1 bg-orange-100 text-orange-900 rounded-lg border border-orange-200/80 inline-flex items-center gap-1.5 shadow-2xs">
                          <Sliders className="w-3 h-3 text-orange-600" />
                          Slot 03 • Tactical Accessory
                        </span>
                        <span className="text-xs font-bold text-orange-700 bg-orange-50 px-2.5 py-1 rounded-full border border-orange-200/80 shadow-2xs">
                          {currentGymDay.defaultSlot3.muscle}
                        </span>
                      </div>

                      <div>
                        <label className="block text-[11px] font-mono font-bold text-slate-500 mb-1 flex items-center justify-between">
                          <span>CHOOSE ACCESSORY MOVEMENT</span>
                          <span className="text-[10px] text-orange-600 font-semibold">Customizable</span>
                        </label>
                        <div className="relative">
                          <select
                            value={customSlotState[activeTemplateKey]?.[selectedDayIndex]?.slot3 || currentGymDay.defaultSlot3.exercise}
                            onChange={(e) => handleAccessoryChange('slot3', e.target.value)}
                            className="w-full p-2.5 pr-8 bg-slate-50 hover:bg-slate-100/70 border border-orange-200/80 hover:border-orange-400 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all appearance-none cursor-pointer"
                            aria-label="Choose accessory movement for slot 3"
                          >
                            {(GYM_EXERCISE_DATABASE[currentGymDay.defaultSlot3.muscle] || []).map((ex, i) => (
                              <option key={i} value={ex.name}>{ex.name} ({ex.target})</option>
                            ))}
                          </select>
                          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                            <ChevronDown className="w-4 h-4 text-orange-600" />
                          </div>
                        </div>
                      </div>
                    </div>

                    <GymVisual 
                      exerciseName={customSlotState[activeTemplateKey]?.[selectedDayIndex]?.slot3 || currentGymDay.defaultSlot3.exercise} 
                      muscleGroup={currentGymDay.defaultSlot3.muscle} 
                    />

                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-2 p-2.5 bg-orange-50/50 rounded-xl border border-orange-200/60 text-center shadow-2xs">
                        <div className="flex flex-col items-center justify-center py-0.5">
                          <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-slate-400">Sets</span>
                          <span className="text-sm font-mono font-black text-slate-900">3-4</span>
                        </div>
                        <div className="flex flex-col items-center justify-center py-0.5 border-x border-orange-200/60">
                          <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-slate-400">Reps</span>
                          <span className="text-sm font-mono font-black text-slate-900">8-12</span>
                        </div>
                        <div className="flex flex-col items-center justify-center py-0.5">
                          <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-orange-500">Focus</span>
                          <span className="text-[11px] font-extrabold text-orange-700 truncate max-w-full px-1">Hypertrophy</span>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-orange-50/60 text-slate-700 border border-orange-200/70 flex items-start gap-2.5 leading-relaxed text-xs">
                        <div className="p-1 rounded-md bg-orange-100 text-orange-700 shrink-0 mt-0.5">
                          <Sparkles className="w-3.5 h-3.5" />
                        </div>
                        <div className="text-[11.5px] leading-snug">
                          <strong className="text-orange-950 font-bold block mb-0.5 font-heading">Volume Strategy:</strong>
                          <span className="text-slate-700">Accessory volume programmed to build density without central nervous system burnout.</span>
                        </div>
                      </div>
                    </div>
                  </div>

                  {/* Slot 4: Customizable Tactical Accessory Dropdown */}
                  <div className="p-5 sm:p-6 rounded-2xl bg-white border-2 border-orange-200/90 shadow-xs space-y-4 hover:border-orange-400 hover:shadow-xl transition-all duration-300 relative group flex flex-col justify-between">
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono font-extrabold uppercase tracking-wider px-2.5 py-1 bg-orange-100 text-orange-900 rounded-lg border border-orange-200/80 inline-flex items-center gap-1.5 shadow-2xs">
                          <Sliders className="w-3 h-3 text-orange-600" />
                          Slot 04 • Finisher / Isolation
                        </span>
                        <span className="text-xs font-bold text-orange-700 bg-orange-50 px-2.5 py-1 rounded-full border border-orange-200/80 shadow-2xs">
                          {currentGymDay.defaultSlot4.muscle}
                        </span>
                      </div>

                      <div>
                        <label className="block text-[11px] font-mono font-bold text-slate-500 mb-1 flex items-center justify-between">
                          <span>CHOOSE FINISHER MOVEMENT</span>
                          <span className="text-[10px] text-orange-600 font-semibold">Customizable</span>
                        </label>
                        <div className="relative">
                          <select
                            value={customSlotState[activeTemplateKey]?.[selectedDayIndex]?.slot4 || currentGymDay.defaultSlot4.exercise}
                            onChange={(e) => handleAccessoryChange('slot4', e.target.value)}
                            className="w-full p-2.5 pr-8 bg-slate-50 hover:bg-slate-100/70 border border-orange-200/80 hover:border-orange-400 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all appearance-none cursor-pointer"
                            aria-label="Choose finisher movement for slot 4"
                          >
                            {(GYM_EXERCISE_DATABASE[currentGymDay.defaultSlot4.muscle] || []).map((ex, i) => (
                              <option key={i} value={ex.name}>{ex.name} ({ex.target})</option>
                            ))}
                          </select>
                          <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                            <ChevronDown className="w-4 h-4 text-orange-600" />
                          </div>
                        </div>
                      </div>
                    </div>

                    <GymVisual 
                      exerciseName={customSlotState[activeTemplateKey]?.[selectedDayIndex]?.slot4 || currentGymDay.defaultSlot4.exercise} 
                      muscleGroup={currentGymDay.defaultSlot4.muscle} 
                    />

                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-2 p-2.5 bg-orange-50/50 rounded-xl border border-orange-200/60 text-center shadow-2xs">
                        <div className="flex flex-col items-center justify-center py-0.5">
                          <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-slate-400">Sets</span>
                          <span className="text-sm font-mono font-black text-slate-900">3</span>
                        </div>
                        <div className="flex flex-col items-center justify-center py-0.5 border-x border-orange-200/60">
                          <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-slate-400">Reps</span>
                          <span className="text-sm font-mono font-black text-slate-900">12-15</span>
                        </div>
                        <div className="flex flex-col items-center justify-center py-0.5">
                          <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-orange-500">Focus</span>
                          <span className="text-[11px] font-extrabold text-orange-700 truncate max-w-full px-1">Blood Flow Pump</span>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-orange-50/60 text-slate-700 border border-orange-200/70 flex items-start gap-2.5 leading-relaxed text-xs">
                        <div className="p-1 rounded-md bg-orange-100 text-orange-700 shrink-0 mt-0.5">
                          <Sparkles className="w-3.5 h-3.5" />
                        </div>
                        <div className="text-[11.5px] leading-snug">
                          <strong className="text-orange-950 font-bold block mb-0.5 font-heading">Metabolic Stress:</strong>
                          <span className="text-slate-700">Isolation finisher ensuring metabolic stress and high nutrient delivery.</span>
                        </div>
                      </div>
                    </div>
                  </div>

                </div>
              )}

              {/* ================= CASE 3: SUNDAY DYNAMIC WEAK-POINT MODE ================= */}
              {!isCustomTemplate && isSunday && (
                <div className="space-y-6">
                  
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-orange-50 p-4 rounded-2xl border border-orange-200">
                    <div className="text-xs text-orange-950 font-bold">
                      ⚡ Sunday Weak-Point Special: Choose any 4 target muscle groups to attack lagging areas.
                    </div>
                    <button
                      onClick={() => setSundaySlots([
                        { muscle: 'Shoulders', exercise: 'Egyptian Cable Lateral Raise' },
                        { muscle: 'Biceps', exercise: 'Cross-Body Hammer Curls' },
                        { muscle: 'Abs/Core', exercise: 'Ab Wheel Rollouts' },
                        { muscle: 'Forearms', exercise: 'Heavy Farmer\'s Walks' }
                      ])}
                      className="px-3 py-1.5 bg-white hover:bg-orange-100 border border-orange-300 rounded-lg text-xs font-bold text-orange-800 transition-colors shrink-0"
                    >
                      Reset Sunday Defaults
                    </button>
                  </div>

                  <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                    {sundaySlots.map((slot, sIdx) => {
                      const availableExercises = GYM_EXERCISE_DATABASE[slot.muscle] || [];
                      const activeExData = availableExercises.find(e => e.name === slot.exercise) || availableExercises[0] || { sets: '3', reps: '10-12', tip: 'Focus on form' };

                      return (
                        <div 
                          key={sIdx}
                          className="p-5 sm:p-6 rounded-2xl bg-white border-2 border-orange-200/90 shadow-xs space-y-4 hover:border-orange-400 hover:shadow-xl transition-all duration-300 relative group flex flex-col justify-between"
                        >
                          <div className="space-y-3">
                            <div className="flex items-center justify-between">
                              <span className="text-[10px] font-mono font-extrabold uppercase tracking-wider px-2.5 py-1 bg-orange-100 text-orange-900 rounded-lg border border-orange-200/80 inline-flex items-center gap-1.5 shadow-2xs">
                                <Sparkles className="w-3 h-3 text-orange-600" />
                                Sunday Slot 0{sIdx + 1}
                              </span>
                              <span className="text-xs font-bold text-orange-700 bg-orange-50 px-2.5 py-1 rounded-full border border-orange-200/80 shadow-2xs">
                                Dynamic Picker
                              </span>
                            </div>

                            {/* Muscle Group Dropdown */}
                            <div>
                              <label className="block text-[11px] font-mono font-bold text-slate-500 mb-1">
                                1. TARGET MUSCLE GROUP
                              </label>
                              <div className="relative">
                                <select
                                  value={slot.muscle}
                                  onChange={(e) => handleSundaySlotChange(sIdx, 'muscle', e.target.value)}
                                  className="w-full p-2.5 pr-8 bg-slate-50 hover:bg-slate-100/70 border border-orange-200/80 hover:border-orange-400 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all appearance-none cursor-pointer"
                                  aria-label={`Sunday slot ${sIdx + 1} muscle group`}
                                >
                                  {MUSCLE_GROUPS.map((mg, i) => (
                                    <option key={i} value={mg}>{mg}</option>
                                  ))}
                                </select>
                                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                  <ChevronDown className="w-4 h-4 text-orange-600" />
                                </div>
                              </div>
                            </div>

                            {/* Movement Dropdown */}
                            <div>
                              <label className="block text-[11px] font-mono font-bold text-slate-500 mb-1">
                                2. RECOMMENDED MOVEMENT
                              </label>
                              <div className="relative">
                                <select
                                  value={slot.exercise}
                                  onChange={(e) => handleSundaySlotChange(sIdx, 'exercise', e.target.value)}
                                  className="w-full p-2.5 pr-8 bg-slate-50 hover:bg-slate-100/70 border border-orange-200/80 hover:border-orange-400 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:ring-2 focus:ring-orange-500/20 focus:border-orange-500 transition-all appearance-none cursor-pointer"
                                  aria-label={`Sunday slot ${sIdx + 1} movement`}
                                >
                                  {availableExercises.map((ex, i) => (
                                    <option key={i} value={ex.name}>{ex.name} ({ex.target})</option>
                                  ))}
                                </select>
                                <div className="absolute right-2.5 top-1/2 -translate-y-1/2 pointer-events-none text-slate-400">
                                  <ChevronDown className="w-4 h-4 text-orange-600" />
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
                            <div className="grid grid-cols-3 gap-2 p-2.5 bg-orange-50/50 rounded-xl border border-orange-200/60 text-center shadow-2xs">
                              <div className="flex flex-col items-center justify-center py-0.5">
                                <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-slate-400">Sets</span>
                                <span className="text-sm font-mono font-black text-slate-900">{activeExData.sets || '3'}</span>
                              </div>
                              <div className="flex flex-col items-center justify-center py-0.5 border-x border-orange-200/60">
                                <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-slate-400">Reps</span>
                                <span className="text-sm font-mono font-black text-slate-900">{activeExData.reps || '10-12'}</span>
                              </div>
                              <div className="flex flex-col items-center justify-center py-0.5">
                                <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-orange-500">Tier</span>
                                <span className="text-[11px] font-extrabold text-orange-700 truncate max-w-full px-1">Weak Point Focus</span>
                              </div>
                            </div>

                            <div className="p-3 rounded-xl bg-orange-50/60 text-slate-700 border border-orange-200/70 flex items-start gap-2.5 leading-relaxed text-xs">
                              <div className="p-1 rounded-md bg-orange-100 text-orange-700 shrink-0 mt-0.5">
                                <Info className="w-3.5 h-3.5" />
                              </div>
                              <div className="text-[11.5px] leading-snug">
                                <strong className="text-orange-950 font-bold block mb-0.5 font-heading">Hypertrophy Cue:</strong>
                                <span className="text-slate-700">{activeExData.tip || 'Targeted eccentric control for maximum muscle hypertrophy.'}</span>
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
        <div className="bg-white border-2 border-orange-200/90 rounded-3xl p-6 sm:p-8 shadow-sm space-y-8 animate-fade-in">
          
          {/* Top Submode Switcher */}
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4 pb-6 border-b border-orange-100">
            <div className="flex items-center gap-3">
              <div className="p-2.5 rounded-2xl bg-orange-100 text-orange-700">
                <HomeIcon className="w-5 h-5" />
              </div>
              <div>
                <h3 className="text-lg font-bold text-slate-900 font-heading">
                  Hostel & Home Training Command
                </h3>
                <p className="text-xs text-slate-500">
                  Calisthenics & Minimal Gear protocols engineered for small dorm spaces
                </p>
              </div>
            </div>

            <div className="flex p-1 bg-slate-100 rounded-2xl gap-1.5">
              <button
                type="button"
                aria-pressed={homeMode === 'preset'}
                onClick={() => setHomeMode('preset')}
                className={`py-2 px-3.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  homeMode === 'preset' ? 'bg-orange-600 text-white shadow-sm' : 'bg-white text-slate-700 border border-slate-200 hover:bg-orange-50'
                }`}
              >
                <Clock className="w-4 h-4" />
                <span>Mode 1: Follow-Along Presets</span>
              </button>
              <button
                type="button"
                aria-pressed={homeMode === 'custom'}
                onClick={() => setHomeMode('custom')}
                className={`py-2 px-3.5 rounded-xl text-xs font-bold transition-all flex items-center gap-1.5 ${
                  homeMode === 'custom' ? 'bg-orange-600 text-white shadow-sm' : 'bg-white text-slate-700 border border-slate-200 hover:bg-orange-50'
                }`}
              >
                <Filter className="w-4 h-4" />
                <span>Mode 2: Muscle Target Selector</span>
              </button>
            </div>
          </div>

          {/* Home Mode 1: Preset Routines (Selected Routine FIRST) */}
          {homeMode === 'preset' && (
            <div className="space-y-8">
              
              {/* 1. Selected Routine Detail Deck First */}
              <div className="space-y-5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 bg-orange-50/70 p-4 rounded-2xl border border-orange-200">
                  <div className="space-y-1">
                    <div className="text-[10px] font-mono font-bold uppercase tracking-wider text-orange-700">
                      Active Home Protocol
                    </div>
                    <h4 className="text-xl font-bold text-slate-900 font-heading flex items-center gap-2">
                      <Flame className="w-5 h-5 text-orange-500" />
                      {activeRoutine.name}
                    </h4>
                    <p className="text-xs text-slate-600">
                      Intensity: <strong className="text-slate-900">{activeRoutine.intensity}</strong> • Duration: <strong className="text-slate-900">{activeRoutine.duration}</strong> • Level: <strong className="text-slate-900">{activeRoutine.level}</strong>
                    </p>
                  </div>
                  <button 
                    onClick={() => handleStartTimer(60)}
                    className="btn-3d-orange text-xs py-2 px-4 flex items-center gap-1.5 shadow-sm shrink-0"
                  >
                    <Clock className="w-4 h-4" />
                    <span>Start Session Timer (60s)</span>
                  </button>
                </div>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                  {activeRoutine.exercises.map((ex, idx) => (
                    <div 
                      key={idx}
                      className="p-5 sm:p-6 rounded-2xl bg-white border-2 border-orange-100/90 shadow-xs space-y-4 relative hover:border-orange-400 hover:shadow-xl transition-all duration-300 group flex flex-col justify-between"
                    >
                      <div className="space-y-3">
                        <div className="flex items-center justify-between">
                          <span className="text-[10px] font-mono font-extrabold uppercase px-2.5 py-1 bg-orange-100 text-orange-900 rounded-lg border border-orange-200/80 inline-flex items-center gap-1.5 shadow-2xs">
                            <span className="w-1.5 h-1.5 rounded-full bg-orange-600" />
                            Exercise 0{idx + 1}
                          </span>
                          <span className="text-xs font-bold text-purple-700 bg-purple-50 px-2.5 py-1 rounded-full border border-purple-200/80 shadow-2xs">
                            {ex.gear}
                          </span>
                        </div>

                        <h5 className="text-lg font-black text-slate-900 font-heading tracking-tight group-hover:text-orange-900 transition-colors leading-snug">
                          {ex.name}
                        </h5>
                      </div>

                      <div 
                        onClick={() => setZoomedImage(getHomeExerciseImage(ex.name))}
                        className="group relative bg-[#090d16] rounded-2xl overflow-hidden border border-slate-800 hover:border-amber-500/60 flex items-center justify-center p-2 min-h-[250px] cursor-zoom-in transition-all duration-300 shadow-inner"
                      >
                        <img
                          src={getHomeExerciseImage(ex.name)}
                          alt={ex.name}
                          className="w-full h-auto max-h-[280px] object-contain rounded-xl transition-transform duration-300 group-hover:scale-[1.03]"
                        />
                        <span className="absolute bottom-3 right-3 bg-black/80 backdrop-blur-md text-white text-xs font-bold px-3 py-1.5 rounded-lg border border-white/15 opacity-80 group-hover:opacity-100 group-hover:bg-amber-600 transition-all">
                          🔍 Click to Expand Guide
                        </span>
                      </div>

                      <div className="space-y-3">
                        <div className="grid grid-cols-3 gap-2 p-2.5 bg-slate-50/90 rounded-xl border border-slate-200/70 text-center shadow-2xs">
                          <div className="flex flex-col items-center justify-center py-0.5">
                            <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-slate-400">Sets</span>
                            <span className="text-sm font-mono font-black text-slate-900">{ex.sets}</span>
                          </div>
                          <div className="flex flex-col items-center justify-center py-0.5 border-x border-slate-200/70">
                            <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-slate-400">Reps</span>
                            <span className="text-sm font-mono font-black text-slate-900">{ex.reps}</span>
                          </div>
                          <div className="flex flex-col items-center justify-center py-0.5">
                            <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-orange-500">Hold</span>
                            <span className="text-[11px] font-mono font-extrabold text-orange-600">{ex.isoHold}</span>
                          </div>
                        </div>

                        <div className="p-3 rounded-xl bg-orange-50/60 text-slate-700 border border-orange-100/90 flex items-start gap-2.5 leading-relaxed text-xs">
                          <div className="p-1 rounded-md bg-orange-100 text-orange-700 shrink-0 mt-0.5">
                            <Zap className="w-3.5 h-3.5" />
                          </div>
                          <div className="text-[11.5px] leading-snug">
                            <strong className="text-orange-950 font-bold block mb-0.5 font-heading">Tactical Form Cue:</strong>
                            <span className="text-slate-700">{ex.cues}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* 2. Secondary: Routine Selector Cards and Equipment Filter */}
              <div className="space-y-4 pt-4 border-t border-slate-100">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                  <div className="text-xs font-mono font-bold uppercase tracking-wider text-slate-500">
                    Switch Routine & Gear Filters
                  </div>

                  {/* Equipment Filter */}
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-xs font-bold text-slate-600 flex items-center gap-1">
                      <Filter className="w-3.5 h-3.5 text-orange-600" />
                      Filter:
                    </span>
                    
                    <button
                      type="button"
                      aria-pressed={equipmentFilter === 'all'}
                      onClick={() => setEquipmentFilter('all')}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                        equipmentFilter === 'all'
                          ? 'bg-orange-600 text-white shadow-xs'
                          : 'btn-3d-white text-slate-700'
                      }`}
                    >
                      All ({HOME_WORKOUT_ROUTINES.length})
                    </button>

                    <button
                      type="button"
                      aria-pressed={equipmentFilter === 'zero'}
                      onClick={() => setEquipmentFilter('zero')}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                        equipmentFilter === 'zero'
                          ? 'bg-orange-600 text-white shadow-xs'
                          : 'btn-3d-white text-slate-700'
                      }`}
                    >
                      Zero Equipment
                    </button>

                    <button
                      type="button"
                      aria-pressed={equipmentFilter === 'gear'}
                      onClick={() => setEquipmentFilter('gear')}
                      className={`px-3 py-1 rounded-xl text-xs font-bold transition-all ${
                        equipmentFilter === 'gear'
                          ? 'bg-orange-600 text-white shadow-xs'
                          : 'btn-3d-white text-slate-700'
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
                        onClick={() => setSelectedRoutineId(routine.id)}
                        className={`p-4 rounded-2xl text-left border-2 transition-all flex flex-col justify-between ${
                          isSelected
                            ? 'border-orange-500 bg-orange-50/60 shadow-md ring-2 ring-orange-400'
                            : 'border-slate-200 bg-white hover:border-orange-300'
                        }`}
                      >
                        <div className="space-y-2">
                          <div className="flex items-center justify-between">
                            <span className="text-[10px] font-extrabold uppercase tracking-wider px-2 py-0.5 bg-orange-100 text-orange-800 rounded">
                              {routine.duration}
                            </span>
                            <span className="text-[10px] font-bold text-slate-500">{routine.level}</span>
                          </div>
                          <h5 className="text-sm font-bold text-slate-900 font-heading">
                            {routine.name}
                          </h5>
                        </div>

                        <div className="mt-3 pt-2 border-t border-orange-100 flex items-center justify-between text-[11px] font-semibold text-slate-500">
                          <span>{routine.exercises.length} Movements</span>
                          <span className={routine.gearRequired ? 'text-purple-600 font-bold' : 'text-green-600 font-bold'}>
                            {routine.gearRequired ? 'Gear Req.' : '100% Bodyweight'}
                          </span>
                        </div>
                      </button>
                    );
                  })}
                </div>
              </div>

            </div>
          )}

          {/* Home Mode 2: Custom Muscle Selector */}
          {homeMode === 'custom' && (
            <div className="space-y-6">
              
              <div className="flex flex-wrap items-center gap-2">
                <span className="text-xs font-mono font-bold uppercase tracking-wider text-slate-400">Target Group:</span>
                {['Chest', 'Back', 'Legs', 'Core', 'Arms'].map((muscle) => {
                  const isSelected = selectedHomeMuscle === muscle;
                  return (
                    <button
                      key={muscle}
                      type="button"
                      aria-pressed={isSelected}
                      onClick={() => setSelectedHomeMuscle(muscle)}
                      className={`px-4 py-2 rounded-xl text-xs font-bold transition-all ${
                        isSelected
                          ? 'bg-orange-600 text-white shadow-xs'
                          : 'btn-3d-white text-slate-700'
                      }`}
                    >
                      {muscle}
                    </button>
                  );
                })}
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
                {(HOME_CUSTOM_EXERCISES[selectedHomeMuscle] || []).map((ex, idx) => (
                  <div 
                    key={idx}
                    className="p-5 sm:p-6 rounded-2xl bg-white border-2 border-orange-100/90 shadow-xs space-y-4 relative hover:border-orange-400 hover:shadow-xl transition-all duration-300 group flex flex-col justify-between"
                  >
                    <div className="space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-[10px] font-mono font-extrabold uppercase px-2.5 py-1 bg-orange-100 text-orange-900 rounded-lg border border-orange-200/80 inline-flex items-center gap-1.5 shadow-2xs">
                          {ex.gear}
                        </span>
                        <span className="text-xs font-bold text-slate-400 font-mono">#0{idx + 1}</span>
                      </div>

                      <h5 className="text-lg font-black text-slate-900 font-heading tracking-tight group-hover:text-orange-900 transition-colors leading-snug">
                        {ex.name}
                      </h5>
                    </div>

                    <div 
                      onClick={() => setZoomedImage(getHomeExerciseImage(ex.name))}
                      className="group relative bg-[#090d16] rounded-2xl overflow-hidden border border-slate-800 hover:border-amber-500/60 flex items-center justify-center p-2 min-h-[250px] cursor-zoom-in transition-all duration-300 shadow-inner"
                    >
                      <img
                        src={getHomeExerciseImage(ex.name)}
                        alt={ex.name}
                        className="w-full h-auto max-h-[280px] object-contain rounded-xl transition-transform duration-300 group-hover:scale-[1.03]"
                      />
                      <span className="absolute bottom-3 right-3 bg-black/80 backdrop-blur-md text-white text-xs font-bold px-3 py-1.5 rounded-lg border border-white/15 opacity-80 group-hover:opacity-100 group-hover:bg-amber-600 transition-all">
                        🔍 Click to Expand Guide
                      </span>
                    </div>

                    <div className="space-y-3">
                      <div className="grid grid-cols-3 gap-2 p-2.5 bg-slate-50/90 rounded-xl border border-slate-200/70 text-center shadow-2xs">
                        <div className="flex flex-col items-center justify-center py-0.5">
                          <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-slate-400">Sets</span>
                          <span className="text-sm font-mono font-black text-slate-900">{ex.sets}</span>
                        </div>
                        <div className="flex flex-col items-center justify-center py-0.5 border-x border-slate-200/70">
                          <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-slate-400">Reps</span>
                          <span className="text-sm font-mono font-black text-slate-900">{ex.reps}</span>
                        </div>
                        <div className="flex flex-col items-center justify-center py-0.5">
                          <span className="text-[9.5px] font-mono font-bold uppercase tracking-wider text-orange-500">Iso</span>
                          <span className="text-[11px] font-mono font-extrabold text-orange-600">{ex.iso}</span>
                        </div>
                      </div>

                      <div className="p-3 rounded-xl bg-orange-50/60 text-slate-700 border border-orange-100/90 flex items-start gap-2.5 leading-relaxed text-xs">
                        <div className="p-1 rounded-md bg-orange-100 text-orange-700 shrink-0 mt-0.5">
                          <Zap className="w-3.5 h-3.5" />
                        </div>
                        <div className="text-[11.5px] leading-snug">
                          <strong className="text-orange-950 font-bold block mb-0.5 font-heading">Execution Cue:</strong>
                          <span className="text-slate-700">{ex.cue}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

            </div>
          )}

        </div>
      )}

      {/* ================= MODAL 1: ADD CUSTOM MOVEMENT SLOT ================= */}
      {isAddModalOpen && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
          onClick={handleAddBackdropClick}
        >
          <div 
            ref={addDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="add-custom-slot-title"
            tabIndex={-1}
            className="bg-white border-2 border-slate-200 w-full max-w-lg rounded-3xl shadow-2xl overflow-hidden relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-slate-900 border-b border-slate-800 p-5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="p-2 bg-slate-800 rounded-xl">
                  <Plus className="w-5 h-5 text-orange-400" />
                </div>
                <div>
                  <h3 id="add-custom-slot-title" className="text-lg font-bold font-heading text-white">
                    Add Custom Movement Slot
                  </h3>
                  <p className="text-xs text-slate-400">
                    Slot for {currentGymDay.day} training protocol
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsAddModalOpen(false)}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 transition-colors"
                aria-label="Close custom movement modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleAddCustomExercise} className="p-6 space-y-4 max-h-[80vh] overflow-y-auto">
              
              {/* Muscle Group Selector */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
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
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-purple-500"
                  aria-label="Select target muscle group"
                >
                  {MUSCLE_GROUPS.map((mg) => (
                    <option key={mg} value={mg}>{mg}</option>
                  ))}
                </select>
              </div>

              {/* Movement Picker or Custom Name */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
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
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-purple-500"
                  aria-label="Select movement from catalog"
                >
                  {(GYM_EXERCISE_DATABASE[newExMuscle] || []).map((ex, i) => (
                    <option key={i} value={ex.name}>{ex.name} ({ex.target})</option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Or Type Custom Exercise Name (Optional Override)
                </label>
                <input
                  type="text"
                  placeholder="e.g. Incline Smith Machine Press / Paused Deficit Deadlift"
                  value={newExCustomName}
                  onChange={(e) => setNewExCustomName(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:border-purple-500"
                  aria-label="Custom exercise name"
                />
              </div>

              {/* Visual Diagram Preview */}
              <div>
                <div className="text-[11px] font-bold text-slate-500 uppercase mb-1">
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
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Target Sets
                  </label>
                  <input
                    type="text"
                    required
                    value={newExSets}
                    onChange={(e) => setNewExSets(e.target.value)}
                    placeholder="e.g. 4"
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-purple-500"
                    aria-label="Target sets"
                  />
                </div>
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                    Target Reps
                  </label>
                  <input
                    type="text"
                    required
                    value={newExReps}
                    onChange={(e) => setNewExReps(e.target.value)}
                    placeholder="e.g. 8-12"
                    className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-purple-500"
                    aria-label="Target reps"
                  />
                </div>
              </div>

              {/* Coaching Tip */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Coaching Cue / Form Tip
                </label>
                <input
                  type="text"
                  value={newExTip}
                  onChange={(e) => setNewExTip(e.target.value)}
                  placeholder="e.g. Drive through heels and maintain rigid scapular retraction"
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-medium text-slate-800 focus:outline-none focus:border-purple-500"
                  aria-label="Coaching cue"
                />
              </div>

              {/* Action Buttons */}
              <div className="pt-2 flex gap-3">
                <button
                  type="button"
                  onClick={() => setIsAddModalOpen(false)}
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="flex-1 btn-command-primary py-2.5 text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  Add Exercise to Routine
                </button>
              </div>

            </form>
          </div>
        </div>
      )}

      {/* ================= MODAL 2: SWAP / REPLACE EXERCISE ================= */}
      {swapTarget && (
        <div 
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-900/60 backdrop-blur-sm animate-fade-in"
          onClick={handleSwapBackdropClick}
        >
          <div 
            ref={swapDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="swap-exercise-title"
            tabIndex={-1}
            className="bg-white border-2 border-slate-200 w-full max-w-md rounded-3xl shadow-2xl overflow-hidden relative"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Header */}
            <div className="bg-slate-900 border-b border-slate-800 p-5 text-white flex items-center justify-between">
              <div className="flex items-center gap-2">
                <RefreshCw className="w-5 h-5 text-orange-400" />
                <div>
                  <h3 id="swap-exercise-title" className="text-base font-bold font-heading text-white">
                    Swap / Replace Exercise
                  </h3>
                  <p className="text-xs text-slate-400">
                    Target Muscle: <strong>{swapTarget.muscle}</strong>
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSwapTarget(null)}
                className="text-slate-400 hover:text-white p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 transition-colors"
                aria-label="Close swap exercise modal"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="text-xs text-slate-600">
                Replacing: <strong className="text-slate-900">{swapTarget.currentName}</strong>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase mb-1">
                  Choose Replacement Movement
                </label>
                <select
                  value={swapSelectedEx}
                  onChange={(e) => setSwapSelectedEx(e.target.value)}
                  className="w-full p-2.5 bg-slate-50 border border-slate-300 rounded-xl text-xs font-bold text-slate-800 focus:outline-none focus:border-purple-500"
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
                  className="flex-1 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 rounded-xl text-xs font-bold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="button"
                  onClick={handleConfirmSwap}
                  className="flex-1 btn-command-primary py-2.5 text-xs font-extrabold uppercase tracking-wider flex items-center justify-center gap-1.5"
                >
                  <Check className="w-4 h-4" />
                  Confirm Swap
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Floating Tactical Rest & Interval Timer Widget */}
      {showTimerWidget && (
        <div 
          role="region"
          aria-label="Rest Interval Timer"
          className="fixed bottom-4 sm:bottom-6 right-4 sm:right-6 z-40 bg-slate-950 text-white border-2 border-orange-500 rounded-2xl p-3.5 sm:p-4 shadow-2xl backdrop-blur-md flex items-center gap-3 animate-fade-in max-w-[calc(100vw-2rem)] w-auto"
        >
          <div className="flex items-center gap-2.5">
            <div className="w-10 h-10 rounded-xl bg-orange-600/20 border border-orange-500/40 flex items-center justify-center shrink-0">
              <Clock className="w-5 h-5 text-orange-400" />
            </div>
            <div>
              <div className="text-[9px] font-mono font-bold uppercase tracking-wider text-orange-400">
                {timerSeconds === 0 ? 'REST COMPLETE!' : isTimerRunning ? 'INTERVAL ACTIVE' : 'TIMER PAUSED'}
              </div>
              <div className={`text-xl font-black font-mono tracking-tight ${timerSeconds === 0 ? 'text-green-400' : 'text-white'}`}>
                {Math.floor(timerSeconds / 60).toString().padStart(2, '0')}:{(timerSeconds % 60).toString().padStart(2, '0')}
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1.5 border-l border-white/10 pl-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setIsTimerRunning(!isTimerRunning)}
              className="px-2.5 py-1.5 bg-orange-600 hover:bg-orange-500 text-white rounded-lg text-xs font-bold transition-all shadow-xs"
            >
              {isTimerRunning ? 'Pause' : 'Start'}
            </button>
            <button
              type="button"
              onClick={() => setTimerSeconds(prev => prev + 30)}
              className="px-2 py-1.5 bg-white/10 hover:bg-white/20 text-slate-300 rounded-lg text-xs font-bold transition-all"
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
              className="p-1.5 bg-white/10 hover:bg-white/20 text-slate-300 rounded-lg text-xs font-bold transition-all"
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
              className="p-1.5 text-slate-400 hover:text-white transition-colors"
              aria-label="Close timer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>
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
