import React, { useState, useMemo, useEffect } from 'react';
import { createPortal } from 'react-dom';
import {
  Search,
  X,
  Dumbbell,
  Home as HomeIcon,
  Maximize2,
  Plus,
  Info,
  Filter,
  RotateCcw,
  Layers,
  Zap,
  CheckCircle2,
  BookOpen,
  Trash2,
} from 'lucide-react';
import {
  MUSCLE_GROUPS,
  GYM_EXERCISE_DATABASE,
  HOME_CUSTOM_EXERCISES,
  HOME_WORKOUT_ROUTINES,
} from '../data/workoutData';
import { getExerciseImage, getHomeExerciseImage } from '../assets/exerciseVisuals';
import { useAccessibleDialog } from '../hooks/useAccessibleDialog';

function inferGymEquipment(name = '') {
  const lower = name.toLowerCase();
  if (lower.includes('barbell') || lower.includes('deadlift') || lower.includes('squat') || lower.includes('hip thrust') || lower.includes('wrist curl') || lower.includes('close-grip bench')) {
    return 'Barbell';
  }
  if (lower.includes('ez-bar')) return 'EZ-Bar';
  if (lower.includes('dumbbell')) return 'Dumbbells';
  if (lower.includes('cable') || lower.includes('pulldown') || lower.includes('pushdown') || lower.includes('woodchopper')) return 'Cable Rig';
  if (lower.includes('t-bar')) return 'T-Bar Machine';
  if (lower.includes('pec deck') || lower.includes('leg press') || lower.includes('leg extension') || lower.includes('leg curl') || lower.includes('calf')) {
    return 'Machine';
  }
  if (lower.includes('dips') || lower.includes('hanging leg')) return 'Bodyweight / Rack';
  if (lower.includes('ab wheel')) return 'Ab Wheel';
  if (lower.includes('farmer')) return 'Dumbbells / Handles';
  return 'Gym Rig';
}

function inferGymClassification(name = '') {
  const lower = name.toLowerCase();
  if (
    lower.includes('bench press') ||
    lower.includes('squat') ||
    lower.includes('deadlift') ||
    lower.includes('military press') ||
    lower.includes('row') ||
    lower.includes('pulldown') ||
    lower.includes('dips') ||
    lower.includes('hip thrust') ||
    lower.includes('leg press')
  ) {
    return 'Compound';
  }
  return 'Isolation';
}

function mapHomeMuscleToFilters(muscleLabel = '') {
  const lower = muscleLabel.toLowerCase();
  const matches = new Set();
  if (lower.includes('chest')) matches.add('Chest');
  if (lower.includes('back') || lower.includes('lat') || lower.includes('posterior')) matches.add('Back');
  if (lower.includes('shoulder')) matches.add('Shoulders');
  if (lower.includes('bicep')) matches.add('Biceps');
  if (lower.includes('tricep')) matches.add('Triceps');
  if (lower.includes('arm')) {
    matches.add('Biceps');
    matches.add('Triceps');
    matches.add('Forearms');
  }
  if (lower.includes('quad') || lower.includes('leg')) {
    matches.add('Quads');
    matches.add('Hamstrings');
    matches.add('Glutes');
    matches.add('Calves');
  }
  if (lower.includes('hamstring')) matches.add('Hamstrings');
  if (lower.includes('glute')) matches.add('Glutes');
  if (lower.includes('calf')) matches.add('Calves');
  if (lower.includes('forearm')) matches.add('Forearms');
  if (lower.includes('core') || lower.includes('abs') || lower.includes('oblique')) matches.add('Abs/Core');
  if (matches.size === 0) matches.add('Chest');
  return Array.from(matches);
}

export default function ExerciseLibraryView({
  onAddToWorkout,
  customExercises = [],
  onDeleteCustomExercise,
}) {
  const [searchQuery, setSearchQuery] = useState('');
  const [envFilter, setEnvFilter] = useState('all'); // 'all' | 'gym' | 'home'
  const [gearFilter, setGearFilter] = useState('all'); // 'all' | 'gym_rig' | 'zero' | 'minimal'
  const [muscleFilter, setMuscleFilter] = useState('All');
  const [selectedExercise, setSelectedExercise] = useState(null);
  const [fullscreenImage, setFullscreenImage] = useState(null);

  const {
    dialogRef: detailDialogRef,
    handleBackdropClick: handleDetailBackdropClick,
  } = useAccessibleDialog({
    isOpen: Boolean(selectedExercise),
    onClose: () => setSelectedExercise(null),
  });

  useEffect(() => {
    if (!fullscreenImage) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setFullscreenImage(null);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [fullscreenImage]);

  // Build unified exercise catalog from static workoutData.js + user-scoped customExercises
  const catalog = useMemo(() => {
    const items = [];

    // 0. User-created custom exercises (strictly isolated to active user)
    if (Array.isArray(customExercises)) {
      customExercises.forEach((ex, idx) => {
        if (!ex?.name) return;
        const safeMuscle = MUSCLE_GROUPS.includes(ex.muscle) ? ex.muscle : 'Chest';
        const env = ex.environment === 'home' ? 'home' : 'gym';
        items.push({
          id: ex.id || `user_custom_${idx}`,
          name: ex.name,
          environment: env,
          displayMuscle: safeMuscle,
          primaryMuscleForBuilder: safeMuscle,
          filterMuscles: [safeMuscle],
          target: 'Personal Custom Exercise',
          sets: ex.sets || '3',
          reps: ex.reps || '8-12',
          iso: null,
          equipment: ex.equipment || 'Custom',
          equipmentTier: env === 'home' ? 'minimal' : 'gym_rig',
          classification: 'User Custom',
          cue: ex.tip || 'Custom movement added to your personal library.',
          sourceLabel: 'My Custom Library',
          imageSrc: env === 'home' ? getHomeExerciseImage(ex.name) : getExerciseImage(ex.name),
          isUserCustom: true,
        });
      });
    }

    // 1. Gym Exercise Database (11 Muscle Groups, 31 exercises)
    MUSCLE_GROUPS.forEach((muscle) => {
      const list = GYM_EXERCISE_DATABASE[muscle] || [];
      list.forEach((ex, idx) => {
        items.push({
          id: `gym_${muscle}_${idx}`,
          name: ex.name,
          environment: 'gym',
          displayMuscle: muscle,
          primaryMuscleForBuilder: muscle,
          filterMuscles: [muscle],
          target: ex.target,
          sets: ex.sets,
          reps: ex.reps,
          iso: null,
          equipment: inferGymEquipment(ex.name),
          equipmentTier: 'gym_rig',
          classification: inferGymClassification(ex.name),
          cue: ex.tip,
          sourceLabel: 'Gym Execution Database',
          imageSrc: getExerciseImage(ex.name),
        });
      });
    });

    // 2. Home Custom Exercises (5 groups, 15 exercises)
    Object.entries(HOME_CUSTOM_EXERCISES).forEach(([group, list]) => {
      list.forEach((ex, idx) => {
        const mappedMuscles = mapHomeMuscleToFilters(group);
        const gearText = ex.gear || 'None';
        const isZeroGear = gearText.toLowerCase() === 'none' || gearText.toLowerCase() === 'bodyweight';
        items.push({
          id: `home_custom_${group}_${idx}`,
          name: ex.name,
          environment: 'home',
          displayMuscle: group === 'Core' ? 'Abs/Core' : group,
          primaryMuscleForBuilder: mappedMuscles[0],
          filterMuscles: mappedMuscles,
          target: `${group} • Hostel Protocol`,
          sets: ex.sets,
          reps: ex.reps,
          iso: ex.iso,
          equipment: gearText === 'None' ? 'Bodyweight (No Gear)' : gearText,
          equipmentTier: isZeroGear ? 'zero' : 'minimal',
          classification: isZeroGear ? 'Bodyweight' : 'Minimal Gear',
          cue: ex.cue,
          sourceLabel: 'Hostel Custom Library',
          imageSrc: getHomeExerciseImage(ex.name),
        });
      });
    });

    // 3. Home Preset Routine Exercises (16 exercises across 4 routines)
    HOME_WORKOUT_ROUTINES.forEach((routine) => {
      (routine.exercises || []).forEach((ex, idx) => {
        const mappedMuscles = mapHomeMuscleToFilters(ex.muscle);
        const gearText = ex.gear || 'Bodyweight';
        const isZeroGear =
          gearText.toLowerCase() === 'bodyweight' ||
          gearText.toLowerCase().includes('bodyweight / floor');
        items.push({
          id: `home_routine_${routine.id}_${idx}`,
          name: ex.name,
          environment: 'home',
          displayMuscle: ex.muscle,
          primaryMuscleForBuilder: mappedMuscles[0],
          filterMuscles: mappedMuscles,
          target: `${routine.name} (${routine.level})`,
          sets: ex.sets,
          reps: ex.reps,
          iso: ex.isoHold,
          equipment: gearText,
          equipmentTier: isZeroGear ? 'zero' : 'minimal',
          classification: routine.level,
          cue: ex.cues,
          sourceLabel: routine.name,
          imageSrc: getHomeExerciseImage(ex.name),
        });
      });
    });

    return items;
  }, [customExercises]);

  const gymTotal = useMemo(() => catalog.filter((e) => e.environment === 'gym').length, [catalog]);
  const homeTotal = useMemo(() => catalog.filter((e) => e.environment === 'home').length, [catalog]);

  // Apply Search, Environment, Gear & Muscle Group Filters
  const filteredExercises = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return catalog.filter((ex) => {
      if (envFilter !== 'all' && ex.environment !== envFilter) return false;
      if (gearFilter !== 'all' && ex.equipmentTier !== gearFilter) return false;
      if (muscleFilter !== 'All' && !ex.filterMuscles.includes(muscleFilter)) return false;

      if (q) {
        const searchable = [
          ex.name,
          ex.displayMuscle,
          ex.target,
          ex.equipment,
          ex.classification,
          ex.cue,
          ex.sourceLabel,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!searchable.includes(q)) return false;
      }

      return true;
    });
  }, [catalog, envFilter, gearFilter, muscleFilter, searchQuery]);

  // Compute live counts per muscle group within current environment + gear filters
  const muscleCounts = useMemo(() => {
    const counts = { All: 0 };
    MUSCLE_GROUPS.forEach((m) => {
      counts[m] = 0;
    });
    catalog.forEach((ex) => {
      if (envFilter !== 'all' && ex.environment !== envFilter) return;
      if (gearFilter !== 'all' && ex.equipmentTier !== gearFilter) return;
      counts.All += 1;
      ex.filterMuscles.forEach((m) => {
        if (counts[m] !== undefined) counts[m] += 1;
      });
    });
    return counts;
  }, [catalog, envFilter, gearFilter]);

  const hasActiveFilters =
    searchQuery.trim() !== '' || envFilter !== 'all' || gearFilter !== 'all' || muscleFilter !== 'All';

  const handleResetFilters = () => {
    setSearchQuery('');
    setEnvFilter('all');
    setGearFilter('all');
    setMuscleFilter('All');
  };

  return (
    <div className="space-y-space-lg animate-fade-in">
      {/* ================= 1. EXERCISE LIBRARY DOSSIER HEADER ================= */}
      <section className="relative surface-hero p-5 sm:p-space-lg overflow-hidden">
        <div className="absolute -right-8 -top-8 opacity-5 pointer-events-none select-none text-on-surface">
          <span className="material-symbols-outlined text-[180px]">menu_book</span>
        </div>

        <div className="relative z-10 flex flex-col lg:flex-row lg:items-center justify-between gap-space-lg">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-space-xs px-space-sm py-1 rounded-full bg-secondary-container text-on-secondary-container font-label-caps-sm text-label-caps-sm tracking-wider uppercase">
              <span className="w-1.5 h-1.5 rounded-full bg-primary" />
              <span>Biomechanical Atlas • {catalog.length} Verified Movements</span>
            </div>
            <h2 className="type-section-title">
              Exercise & Movement Library
            </h2>
            <p className="type-body">
              Browse every cataloged gym compound, cable isolation, and hostel bodyweight exercise with visual form guides, target anatomy, and instant custom split integration.
            </p>
          </div>

          {/* Real Catalog Telemetry Readouts */}
          <div className="grid grid-cols-3 gap-2.5 shrink-0">
            <div className="p-3 surface-inset text-center">
              <div className="type-label">Total</div>
              <div className="type-stat-lg text-on-surface mt-0.5">{catalog.length}</div>
            </div>
            <div className="p-3 surface-inset text-center">
              <div className="type-label">Gym Rig</div>
              <div className="type-stat-lg text-primary mt-0.5">{gymTotal}</div>
            </div>
            <div className="p-3 surface-inset text-center">
              <div className="type-label">Hostel</div>
              <div className="type-stat-lg text-tertiary mt-0.5">{homeTotal}</div>
            </div>
          </div>
        </div>
      </section>

      {/* ================= 2. SEARCH, ENVIRONMENT & MUSCLE GROUP FILTERS ================= */}
      <section className="surface-card p-5 sm:p-space-lg space-y-space-md">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-space-md">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-outline absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Search exercises, muscle target, equipment, or form cue..."
              aria-label="Search exercises in library"
              className="w-full h-11 pl-10 pr-10 bg-surface-container-low border border-surface-variant rounded-lg font-body-md text-body-md text-on-surface placeholder:text-outline focus:outline-none focus:bg-surface-container-lowest focus:border-on-surface transition-colors"
            />
            {searchQuery && (
              <button
                type="button"
                onClick={() => setSearchQuery('')}
                aria-label="Clear search query"
                className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-outline hover:text-on-surface rounded-md hover:bg-surface-container transition-colors"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Environment Tabs */}
          <div
            role="group"
            aria-label="Filter by training environment"
            className="flex flex-wrap sm:flex-nowrap p-1 bg-surface-container border border-surface-variant rounded-lg gap-1 shrink-0"
          >
            <button
              type="button"
              aria-pressed={envFilter === 'all'}
              onClick={() => setEnvFilter('all')}
              className={`px-3.5 py-2 rounded-md font-label-caps-sm text-label-caps-sm uppercase tracking-wider transition-all ${
                envFilter === 'all'
                  ? 'bg-inverse-surface text-inverse-on-surface shadow-sm'
                  : 'text-secondary hover:text-on-surface hover:bg-surface-container-high'
              }`}
            >
              All ({catalog.length})
            </button>
            <button
              type="button"
              aria-pressed={envFilter === 'gym'}
              onClick={() => {
                setEnvFilter('gym');
                if (gearFilter === 'zero' || gearFilter === 'minimal') setGearFilter('all');
              }}
              className={`px-3.5 py-2 rounded-md font-label-caps-sm text-label-caps-sm uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                envFilter === 'gym'
                  ? 'bg-inverse-surface text-inverse-on-surface shadow-sm'
                  : 'text-secondary hover:text-on-surface hover:bg-surface-container-high'
              }`}
            >
              <Dumbbell className="w-3.5 h-3.5" />
              <span>Gym ({gymTotal})</span>
            </button>
            <button
              type="button"
              aria-pressed={envFilter === 'home'}
              onClick={() => {
                setEnvFilter('home');
                if (gearFilter === 'gym_rig') setGearFilter('all');
              }}
              className={`px-3.5 py-2 rounded-md font-label-caps-sm text-label-caps-sm uppercase tracking-wider transition-all flex items-center gap-1.5 ${
                envFilter === 'home'
                  ? 'bg-inverse-surface text-inverse-on-surface shadow-sm'
                  : 'text-secondary hover:text-on-surface hover:bg-surface-container-high'
              }`}
            >
              <HomeIcon className="w-3.5 h-3.5" />
              <span>Hostel & Home ({homeTotal})</span>
            </button>
          </div>
        </div>

        {/* Equipment Filter Row */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2 border-t border-surface-variant">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-label-caps-sm text-label-caps-sm uppercase tracking-wider text-outline flex items-center gap-1 mr-1">
              <Filter className="w-3.5 h-3.5 text-primary" />
              Equipment:
            </span>
            {[
              { id: 'all', label: 'All Gear' },
              { id: 'gym_rig', label: 'Gym Rigs & Free Weights' },
              { id: 'zero', label: 'Zero Equipment' },
              { id: 'minimal', label: 'Minimal Dorm Gear' },
            ].map((opt) => (
              <button
                key={opt.id}
                type="button"
                aria-pressed={gearFilter === opt.id}
                onClick={() => setGearFilter(opt.id)}
                className={`px-3 py-1.5 rounded-lg font-label-caps-sm text-[10px] uppercase tracking-wider transition-all border ${
                  gearFilter === opt.id
                    ? 'bg-primary-container text-on-primary-fixed border-primary font-bold'
                    : 'bg-surface-container-low text-secondary border-surface-variant hover:border-outline'
                }`}
              >
                {opt.label}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-3">
            <span className="font-body-sm text-body-sm text-secondary tabular-nums">
              Showing <strong className="text-on-surface">{filteredExercises.length}</strong> of {catalog.length} movements
            </span>
            {hasActiveFilters && (
              <button
                type="button"
                onClick={handleResetFilters}
                className="btn-kinetic-ghost py-1 px-2.5 text-[11px] flex items-center gap-1"
              >
                <RotateCcw className="w-3 h-3" />
                <span>Reset</span>
              </button>
            )}
          </div>
        </div>

        {/* Muscle Group Filter Chips */}
        <div className="space-y-2 pt-2 border-t border-surface-variant">
          <div className="font-label-caps-sm text-label-caps-sm uppercase tracking-wider text-outline flex items-center gap-1.5">
            <Layers className="w-3.5 h-3.5 text-primary" />
            <span>Target Muscle Group Filter</span>
          </div>
          <div className="flex flex-wrap gap-1.5">
            {['All', ...MUSCLE_GROUPS].map((muscle) => {
              const isSelected = muscleFilter === muscle;
              const count = muscleCounts[muscle] ?? 0;
              return (
                <button
                  key={muscle}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setMuscleFilter(muscle)}
                  className={`px-3 py-1.5 rounded-full font-label-caps-sm text-[10px] uppercase tracking-wider transition-all border flex items-center gap-1.5 ${
                    isSelected
                      ? 'bg-inverse-surface text-inverse-on-surface border-inverse-surface shadow-sm'
                      : 'bg-surface-container-low text-secondary border-surface-variant hover:border-outline hover:text-on-surface'
                  }`}
                >
                  <span>{muscle}</span>
                  <span
                    className={`px-1.5 py-0.2 rounded-full text-[9px] tabular-nums ${
                      isSelected ? 'bg-primary-container text-on-primary-fixed font-bold' : 'bg-surface-container text-outline'
                    }`}
                  >
                    {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* ================= 3. EXERCISE CARDS GRID ================= */}
      {filteredExercises.length === 0 ? (
        <div className="bg-surface-container-lowest border border-surface-variant rounded-xl p-10 text-center space-y-4">
          <div className="w-12 h-12 rounded-xl bg-surface-container border border-surface-variant text-outline flex items-center justify-center mx-auto">
            <BookOpen className="w-6 h-6" />
          </div>
          <div className="space-y-1">
            <h3 className="font-headline-md text-headline-md text-on-surface">No Matching Movements Found</h3>
            <p className="font-body-md text-body-md text-secondary max-w-md mx-auto">
              No exercises matched your current search or muscle/equipment filter combination.
            </p>
          </div>
          <button
            type="button"
            onClick={handleResetFilters}
            className="btn-kinetic-primary py-2 px-4 text-xs inline-flex items-center gap-1.5"
          >
            <RotateCcw className="w-3.5 h-3.5 text-primary-container" />
            <span>Reset All Filters</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-space-lg">
          {filteredExercises.map((ex) => (
            <article
              key={ex.id}
              className="surface-card-interactive p-5 flex flex-col justify-between space-y-4 group"
            >
              {/* Card Header: Environment & Muscle Badges */}
              <div className="space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <span
                    className={`font-label-caps-sm text-[9px] uppercase tracking-wider px-2.5 py-1 rounded-lg inline-flex items-center gap-1.5 ${
                      ex.environment === 'gym'
                        ? 'bg-inverse-surface text-inverse-on-surface'
                        : 'bg-tertiary-fixed text-on-tertiary-fixed font-semibold'
                    }`}
                  >
                    {ex.environment === 'gym' ? (
                      <Dumbbell className="w-3 h-3 text-primary-container" />
                    ) : (
                      <HomeIcon className="w-3 h-3" />
                    )}
                    <span>{ex.environment === 'gym' ? 'Gym Rig' : 'Hostel / Home'}</span>
                  </span>

                  <span className="font-label-caps-sm text-[10px] uppercase px-2.5 py-1 rounded-full bg-secondary-container text-on-secondary-container truncate max-w-[150px]">
                    {ex.displayMuscle}
                  </span>
                </div>

                <div>
                  <h3 className="type-card-title group-hover:text-primary transition-colors leading-snug">
                    {ex.name}
                  </h3>
                  <p className="type-secondary mt-0.5 truncate" title={ex.target}>
                    {ex.target}
                  </p>
                </div>
              </div>

              {/* Exercise Demonstration Infographic Viewport */}
              <div
                onClick={() => setFullscreenImage({ src: ex.imageSrc, alt: ex.name })}
                role="button"
                tabIndex={0}
                aria-label={`View ${ex.name} demonstration guide fullscreen`}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setFullscreenImage({ src: ex.imageSrc, alt: ex.name });
                  }
                }}
                className="relative bg-inverse-surface rounded-xl overflow-hidden border border-outline/30 hover:border-primary-container/70 cursor-zoom-in transition-all group/img"
              >
                <div className="flex items-center justify-between px-3 py-1.5 border-b border-outline/20 bg-inverse-surface">
                  <span className="font-label-caps-sm text-[9px] uppercase tracking-widest text-outline-variant flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-primary-container" />
                    Movement Guide
                  </span>
                  <span className="font-label-caps-sm text-[9px] uppercase tracking-wider text-outline-variant group-hover/img:text-primary-container flex items-center gap-1 transition-colors">
                    <Maximize2 className="w-2.5 h-2.5" />
                    Zoom
                  </span>
                </div>

                <div className="p-2.5 flex items-center justify-center min-h-[190px] bg-black/45">
                  <img
                    src={ex.imageSrc}
                    alt={`${ex.name} form guide`}
                    className="w-full h-auto max-h-[210px] object-contain rounded-lg transition-transform duration-300 group-hover/img:scale-[1.02]"
                    loading="lazy"
                    draggable={false}
                  />
                </div>
              </div>

              {/* Telemetry Metrics & Cue */}
              <div className="space-y-3">
                <div className="grid grid-cols-3 gap-2 p-2.5 surface-inset text-center tabular-nums">
                  <div className="flex flex-col items-center justify-center">
                    <span className="type-label">Sets</span>
                    <span className="type-stat-md text-on-surface mt-0.5">{ex.sets}</span>
                  </div>
                  <div className="flex flex-col items-center justify-center border-x border-surface-variant px-1">
                    <span className="type-label">Reps</span>
                    <span className="type-stat-md text-on-surface truncate max-w-full mt-0.5">{ex.reps}</span>
                  </div>
                  <div className="flex flex-col items-center justify-center px-1">
                    <span className="type-label text-primary">Gear</span>
                    <span className="font-body-sm text-[11px] font-semibold text-primary truncate max-w-full mt-0.5" title={ex.equipment}>
                      {ex.equipment}
                    </span>
                  </div>
                </div>

                <div className="flex items-center justify-between font-label-caps-sm text-[10px] uppercase tracking-wider text-outline">
                  <span>Type: <strong className="text-on-surface">{ex.classification}</strong></span>
                  {ex.iso && <span className="text-secondary truncate max-w-[140px]">Tempo: {ex.iso}</span>}
                </div>

                <p className="font-body-sm text-[12px] text-secondary leading-snug line-clamp-2">
                  {ex.cue}
                </p>

                {/* Card Action Buttons */}
                <div className="pt-2 border-t border-surface-variant flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setSelectedExercise(ex)}
                    className="flex-1 btn-kinetic-secondary py-2 px-3 text-[11px] flex items-center justify-center gap-1.5"
                  >
                    <Info className="w-3.5 h-3.5 text-primary" />
                    <span>Details</span>
                  </button>
                  {onAddToWorkout && (
                    <button
                      type="button"
                      onClick={() => onAddToWorkout(ex)}
                      className="flex-1 btn-kinetic-accent py-2 px-3 text-[11px] flex items-center justify-center gap-1.5"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Add to Split</span>
                    </button>
                  )}
                  {ex.isUserCustom && onDeleteCustomExercise && (
                    <button
                      type="button"
                      onClick={() => onDeleteCustomExercise(ex.name, ex.displayMuscle)}
                      className="p-2 rounded-lg bg-surface-container hover:bg-error-container text-secondary hover:text-error border border-surface-variant transition-colors shrink-0"
                      title={`Remove custom exercise ${ex.name}`}
                      aria-label={`Remove custom exercise ${ex.name}`}
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  )}
                </div>
              </div>
            </article>
          ))}
        </div>
      )}

      {/* ================= 4. EXERCISE DETAIL MODAL ================= */}
      {selectedExercise && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/65 backdrop-blur-sm animate-fade-in"
          onClick={handleDetailBackdropClick}
        >
          <div
            ref={detailDialogRef}
            role="dialog"
            aria-modal="true"
            aria-labelledby="exercise-detail-modal-title"
            tabIndex={-1}
            className="modal-shell w-full max-w-2xl relative max-h-[90vh] flex flex-col"
            onClick={(e) => e.stopPropagation()}
          >
            {/* Modal Header */}
            <div className="bg-inverse-surface border-b border-outline/20 p-5 text-inverse-on-surface flex items-center justify-between shrink-0">
              <div className="flex items-center gap-3 min-w-0">
                <div className="p-2 bg-primary-container/20 rounded-lg text-primary-container shrink-0">
                  {selectedExercise.environment === 'gym' ? (
                    <Dumbbell className="w-5 h-5" />
                  ) : (
                    <HomeIcon className="w-5 h-5" />
                  )}
                </div>
                <div className="min-w-0">
                  <div className="font-label-caps-sm text-[10px] uppercase tracking-widest text-primary-container">
                    {selectedExercise.environment === 'gym' ? 'Gym Execution Atlas' : 'Hostel / Home Protocol'} // {selectedExercise.displayMuscle}
                  </div>
                  <h3 id="exercise-detail-modal-title" className="font-headline-md text-headline-md text-inverse-on-surface truncate">
                    {selectedExercise.name}
                  </h3>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSelectedExercise(null)}
                className="text-outline-variant hover:text-inverse-on-surface p-1.5 rounded-lg hover:bg-surface-container-highest/15 transition-colors shrink-0"
                aria-label="Close exercise details"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-5 overflow-y-auto">
              {/* Demonstration Visual */}
              <div
                onClick={() => setFullscreenImage({ src: selectedExercise.imageSrc, alt: selectedExercise.name })}
                className="relative bg-inverse-surface rounded-xl overflow-hidden border border-outline/30 cursor-zoom-in group"
              >
                <div className="p-3 flex items-center justify-center bg-black/45">
                  <img
                    src={selectedExercise.imageSrc}
                    alt={`${selectedExercise.name} demonstration guide`}
                    className="w-full h-auto max-h-[300px] object-contain rounded-lg"
                  />
                </div>
                <span className="absolute bottom-3 right-3 bg-primary-container text-on-primary-fixed font-label-caps-sm text-[10px] uppercase tracking-wider px-3 py-1 rounded-lg font-bold shadow flex items-center gap-1">
                  <Maximize2 className="w-3 h-3" />
                  Fullscreen
                </span>
              </div>

              {/* Specifications Grid */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 tabular-nums">
                <div className="p-3 rounded-lg bg-surface-container-low border border-surface-variant">
                  <div className="font-label-caps-sm text-[9px] uppercase text-outline">Sets</div>
                  <div className="font-headline-sm text-headline-sm text-on-surface mt-0.5">{selectedExercise.sets}</div>
                </div>
                <div className="p-3 rounded-lg bg-surface-container-low border border-surface-variant">
                  <div className="font-label-caps-sm text-[9px] uppercase text-outline">Reps</div>
                  <div className="font-headline-sm text-headline-sm text-on-surface mt-0.5">{selectedExercise.reps}</div>
                </div>
                <div className="p-3 rounded-lg bg-surface-container-low border border-surface-variant">
                  <div className="font-label-caps-sm text-[9px] uppercase text-outline">Equipment</div>
                  <div className="font-body-sm text-body-sm font-semibold text-on-surface mt-0.5">{selectedExercise.equipment}</div>
                </div>
                <div className="p-3 rounded-lg bg-surface-container-low border border-surface-variant">
                  <div className="font-label-caps-sm text-[9px] uppercase text-outline">Classification</div>
                  <div className="font-body-sm text-body-sm font-semibold text-primary mt-0.5">{selectedExercise.classification}</div>
                </div>
              </div>

              {/* Target & Tempo Metadata */}
              <div className="p-4 rounded-lg bg-surface-container-low border border-surface-variant space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="font-label-caps-sm text-label-caps-sm uppercase text-secondary">
                    Target Anatomy: <strong className="text-on-surface">{selectedExercise.target}</strong>
                  </span>
                  {selectedExercise.iso && (
                    <span className="px-2.5 py-0.5 rounded-full bg-secondary-container text-on-secondary-container font-label-caps-sm text-[10px] uppercase">
                      Tempo / Hold: {selectedExercise.iso}
                    </span>
                  )}
                </div>
              </div>

              {/* Complete Form Cue */}
              <div className="p-4 rounded-lg bg-surface-container border border-surface-variant flex items-start gap-3">
                <div className="p-1.5 rounded bg-primary-container/30 text-primary shrink-0 mt-0.5">
                  <Zap className="w-4 h-4" />
                </div>
                <div className="space-y-1">
                  <div className="font-label-caps-sm text-label-caps-sm uppercase tracking-wider text-on-surface">
                    Execution & Coaching Protocol
                  </div>
                  <p className="font-body-md text-body-md text-secondary leading-relaxed">
                    {selectedExercise.cue}
                  </p>
                </div>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="p-4 sm:p-5 border-t border-surface-variant bg-surface-container-low flex items-center justify-end gap-3 shrink-0">
              <button
                type="button"
                onClick={() => setSelectedExercise(null)}
                className="btn-kinetic-secondary py-2 px-4 text-xs"
              >
                Close
              </button>
              {onAddToWorkout && (
                <button
                  type="button"
                  onClick={() => {
                    const exToAdd = selectedExercise;
                    setSelectedExercise(null);
                    onAddToWorkout(exToAdd);
                  }}
                  className="btn-kinetic-accent py-2 px-4 text-xs flex items-center gap-1.5"
                >
                  <CheckCircle2 className="w-4 h-4" />
                  <span>Add to Custom Split</span>
                </button>
              )}
            </div>
          </div>
        </div>,
        document.body
      )}

      {/* ================= 5. FULLSCREEN FORM GUIDE LIGHTBOX ================= */}
      {fullscreenImage && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/90 backdrop-blur-md animate-fade-in cursor-zoom-out p-4"
          onClick={() => setFullscreenImage(null)}
          role="dialog"
          aria-modal="true"
          aria-label={`Fullscreen form guide for ${fullscreenImage.alt}`}
        >
          <button
            type="button"
            onClick={() => setFullscreenImage(null)}
            className="absolute top-4 right-4 z-10 p-2.5 bg-white/10 hover:bg-white/20 text-white rounded-full transition-colors border border-white/20"
            aria-label="Close fullscreen image"
          >
            <X className="w-6 h-6" />
          </button>

          <img
            src={fullscreenImage.src}
            alt={`${fullscreenImage.alt} form guide — fullscreen`}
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
