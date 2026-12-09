import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Maximize2 } from 'lucide-react';

export const GYM_IMAGE_MAP = [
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

export const HOME_IMAGE_MAP = [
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

export function getExerciseImage(exerciseName = '') {
  const lower = exerciseName.toLowerCase();
  const match = GYM_IMAGE_MAP.find(item => item.keywords.some(k => lower.includes(k)));
  const fileName = match ? match.file : 'Barbell Bench Press Form Guide.png';
  return `/assets/excercises/gym/${encodeURIComponent(fileName)}`;
}

export function getHomeExerciseImage(exerciseName = '') {
  const lower = exerciseName.toLowerCase();
  const match = HOME_IMAGE_MAP.find(item => item.keywords.some(k => lower.includes(k)));
  const fileName = match ? match.file : 'Standard Explosive Push-Up Infographic.png';
  return `/assets/excercises/HOME/${encodeURIComponent(fileName)}`;
}

/**
 * ExerciseMotionVisual — Renders official gym infographic guide from /assets/excercises/gym/
 * inside the Stitch Kinetic Atelier telemetry viewport.
 */
export function ExerciseMotionVisual({ exerciseName = "Exercise", muscleGroup = "General", className = "w-full h-44" }) {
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
        className={`relative bg-inverse-surface rounded-xl overflow-hidden p-3 flex items-center justify-center border border-outline/30 shadow-sm group cursor-zoom-in transition-all duration-300 hover:border-primary-container/70 ${className}`}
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
        {/* Top Left Badge: Movement Path / Execution */}
        <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5 z-10 pointer-events-none">
          <span className="w-1.5 h-1.5 rounded-full bg-primary-container animate-pulse" />
          <span className="font-label-caps-sm text-[9px] uppercase tracking-widest text-inverse-on-surface bg-inverse-surface/90 backdrop-blur-md px-2 py-0.5 rounded border border-outline/30">
            Movement Path / Execution
          </span>
        </div>

        {/* Top Right Zoom Pill */}
        <div className="absolute top-2.5 right-2.5 z-10 hidden sm:flex items-center gap-1 px-2 py-0.5 rounded bg-surface-container-highest/15 text-[9px] font-label-caps-sm uppercase tracking-wider text-outline-variant group-hover:text-on-primary-fixed group-hover:bg-primary-container transition-colors pointer-events-none">
          <Maximize2 className="w-2.5 h-2.5" />
          <span>EXPAND</span>
        </div>

        {/* Bottom Right Badge: Exercise Name */}
        <div className="absolute bottom-2.5 right-2.5 font-label-caps-sm text-[9px] text-inverse-on-surface bg-inverse-surface/90 backdrop-blur-md px-2.5 py-1 rounded border border-outline/30 flex items-center gap-1.5 shadow-sm z-10 pointer-events-none">
          <span className="w-1.5 h-1.5 rounded-full bg-primary-container" />
          <span className="truncate max-w-[180px]">{exerciseName}</span>
        </div>

        {/* Real Infographic Image */}
        <img
          src={imageSrc}
          alt={`${exerciseName} form guide`}
          className="w-full h-auto max-h-[260px] object-contain rounded-lg relative z-0 transition-transform duration-300 group-hover:scale-[1.02]"
          loading="lazy"
          draggable={false}
        />

        {/* Hover overlay hint */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/25 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100 pointer-events-none z-10">
          <span className="font-label-caps-sm text-label-caps-sm uppercase tracking-wider text-on-primary-fixed bg-primary-container px-3 py-1.5 rounded-lg shadow-lg flex items-center gap-1.5 font-bold">
            <Maximize2 className="w-3 h-3" />
            Click to Enlarge
          </span>
        </div>
      </div>

      {lightboxOpen && typeof document !== 'undefined' && createPortal(
        <div
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/90 backdrop-blur-md animate-fade-in cursor-zoom-out p-4"
          onClick={() => setLightboxOpen(false)}
          role="dialog"
          aria-modal="true"
          aria-label={`${exerciseName} form guide fullscreen`}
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

export default ExerciseMotionVisual;
