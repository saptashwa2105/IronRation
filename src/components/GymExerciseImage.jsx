import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { X, Maximize2 } from 'lucide-react';

/**
 * Maps gym exercise names (as used in workoutData.js) to local image filenames
 * under /assets/excercises/gym/
 */
const EXERCISE_IMAGE_MAP = {
  // Chest
  "Barbell Bench Press":                    "Barbell Bench Press Form Guide.png",
  "Incline Dumbbell Press":                 "Incline Dumbbell Press Guide.png",
  "Cable Chest Fly (High-to-Low)":          "Cable Chest Fly_ High-to-Low Guide.png",
  "Weighted Chest Dips":                    "Weighted Chest Dips Form Guide.png",

  // Back
  "Barbell Deadlift / RDL":                "Deadlift vs Romanian Deadlift Guide.png",
  "Lat Pulldown (Neutral Grip)":            "Neutral-Grip Lat Pulldown Guide.png",
  "Chest-Supported T-Bar Row":              "Chest-Supported T-Bar Row Guide.png",
  "Single-Arm Dumbbell Row":                "Single-Arm Dumbbell Row Guide.png",

  // Biceps
  "Incline Dumbbell Curl":                  "Incline Dumbbell Curl Guide.png",
  "EZ-Bar Preacher Curl":                   "EZ-Bar Preacher Curl Guide.png",
  "Cross-Body Hammer Curls":                "Cross-Body Hammer Curl Guide.png",

  // Shoulders
  "Overhead Barbell Military Press":        "Overhead Barbell Military Press Guide.png",
  "Egyptian Cable Lateral Raise":           "Egyptian Cable Lateral Raise Guide.png",
  "Rear Delt Reverse Pec Deck":             "Rear Delt Reverse Pec Deck Guide.png",

  // Triceps
  "Overhead Rope Cable Extension":          "Overhead Rope Cable Extension Guide.png",
  "Close-Grip Bench Press":                 "Close-Grip Bench Press Guide.png",
  "Straight Bar Pushdowns":                 "Straight Bar Pushdowns_ Complete Form Guide.png",

  // Quads
  "Barbell Back Squat":                     "Barbell Back Squat Form Guide.png",
  "Leg Press (Low & Narrow Footing)":       "Leg Press_ Low and Narrow Footing Guide.png",
  "Leg Extension Machine":                  "Leg Extension Machine Guide.png",

  // Hamstrings
  "Romanian Deadlift (Dumbbell/Bar)":       "Romanian Deadlift Form Guide.png",
  "Lying Leg Curls":                        "Lying Leg Curl Form Guide.png",

  // Calves
  "Standing Heavy Calf Raises":             "Standing Heavy Calf Raises Infographic.png",
  "Seated Calf Raise":                      "Seated Calf Raise Exercise Guide.png",

  // Glutes
  "Barbell Hip Thrust":                     "Barbell Hip Thrust Form Guide.png",
  "Bulgarian Split Squat":                  "Bulgarian Split Squat Form Guide.png",

  // Forearms
  "Behind-the-Back Wrist Curls":            "Behind-the-Back Wrist Curls Guide.png",
  "Heavy Farmer's Walks":                   "Heavy Farmer's Walk Infographic.png",

  // Abs/Core
  "Hanging Leg / Knee Raises":              "Hanging Leg Raises Fitness Infographic.png",
  "Cable Woodchoppers":                     "Cable Woodchoppers Exercise Guide.png",
  "Ab Wheel Rollouts":                      "Ab Wheel Rollouts_ Complete Guide.png",
};

/**
 * Resolve an exercise name to its local image path.
 * Returns null if no mapping exists.
 */
export function getGymExerciseImagePath(exerciseName) {
  const filename = EXERCISE_IMAGE_MAP[exerciseName];
  if (!filename) return null;
  return `/assets/excercises/gym/${filename}`;
}

/**
 * Full-screen lightbox overlay for click-to-zoom.
 */
function ImageLightbox({ src, alt, onClose }) {
  return (
    <div
      className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/85 backdrop-blur-sm animate-fade-in cursor-zoom-out"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        className="absolute top-4 right-4 z-10 p-2 bg-white/10 hover:bg-white/20 text-white rounded-full transition-colors"
        aria-label="Close fullscreen image"
      >
        <X className="w-6 h-6" />
      </button>

      <img
        src={src}
        alt={alt}
        className="max-w-[95vw] max-h-[92vh] object-contain rounded-xl shadow-2xl select-none"
        onClick={(e) => e.stopPropagation()}
        draggable={false}
      />
    </div>
  );
}

/**
 * GymExerciseImage — Renders a local gym exercise image inside a dark container.
 * If no image is mapped for the exercise, renders nothing (caller should
 * fall back to ExerciseMotionVisual or any other placeholder).
 *
 * Clicking the image opens a full-screen lightbox modal.
 *
 * @param {{ exerciseName: string }} props
 */
export default function GymExerciseImage({ exerciseName }) {
  const [lightboxOpen, setLightboxOpen] = useState(false);
  const [imgError, setImgError] = useState(false);

  const src = getGymExerciseImagePath(exerciseName);

  useEffect(() => {
    if (!lightboxOpen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setLightboxOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [lightboxOpen]);

  if (!src || imgError) return null;

  return (
    <>
      <div
        className="relative bg-inverse-surface rounded-xl overflow-hidden border border-outline/30 shadow-sm cursor-zoom-in group hover:border-primary-container/70 transition-all"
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
        <img
          src={src}
          alt={`${exerciseName} form guide`}
          className="object-contain w-full max-h-[260px] rounded-lg"
          loading="lazy"
          decoding="async"
          onError={() => setImgError(true)}
          draggable={false}
        />
        {/* Hover overlay hint */}
        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors flex items-center justify-center opacity-0 group-hover:opacity-100 pointer-events-none">
          <span className="font-label-caps-sm text-[10px] uppercase tracking-wider text-on-primary-fixed bg-primary-container px-3 py-1 rounded-lg shadow-lg flex items-center gap-1.5 font-bold">
            <Maximize2 className="w-3 h-3" />
            Expand Guide
          </span>
        </div>
      </div>

      {lightboxOpen && typeof document !== 'undefined' && createPortal(
        <ImageLightbox
          src={src}
          alt={`${exerciseName} form guide — fullscreen`}
          onClose={() => setLightboxOpen(false)}
        />,
        document.body
      )}
    </>
  );
}

