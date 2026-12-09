export const MUSCLE_GROUPS = [
  "Chest",
  "Back",
  "Biceps",
  "Shoulders",
  "Triceps",
  "Quads",
  "Hamstrings",
  "Calves",
  "Glutes",
  "Forearms",
  "Abs/Core",
];

export const GYM_EXERCISE_DATABASE = {
  "Chest": [
    { name: "Barbell Bench Press", target: "Mid & Lower Pectorals", sets: "4", reps: "6-8", tip: "Retract scapula, arch upper back slightly, and drive heels into floor." },
    { name: "Incline Dumbbell Press", target: "Clavicular Upper Chest", sets: "3", reps: "8-12", tip: "Set bench to 30 degrees; lower dumbbells until deep chest stretch." },
    { name: "Cable Chest Fly (High-to-Low)", target: "Inner Pectoral Squeeze", sets: "3", reps: "12-15", tip: "Imagine hugging a massive tree; squeeze pecs 1 sec at peak." },
    { name: "Weighted Chest Dips", target: "Lower Chest & Triceps", sets: "3", reps: "8-10", tip: "Lean torso forward 30 degrees with flared elbows." }
  ],
  "Back": [
    { name: "Barbell Deadlift / RDL", target: "Posterior Chain & Spinal Erectors", sets: "4", reps: "5-6", tip: "Engage lats to pull bar tight against shins; hinge hips back." },
    { name: "Lat Pulldown (Neutral Grip)", target: "Upper Lats & V-Taper", sets: "4", reps: "8-12", tip: "Pull with your elbows, driving them down into your rear pockets." },
    { name: "Chest-Supported T-Bar Row", target: "Mid-Back & Rhomboids", sets: "3", reps: "10-12", tip: "Retract shoulder blades fully at top without bouncing torso." },
    { name: "Single-Arm Dumbbell Row", target: "Lower Lat Insertion", sets: "3", reps: "10 each", tip: "Pull dumbbell toward hip crease to keep tension on lats." }
  ],
  "Biceps": [
    { name: "Incline Dumbbell Curl", target: "Long Head Peak", sets: "3", reps: "10-12", tip: "Full stretch at bottom; keep elbows locked behind your torso." },
    { name: "EZ-Bar Preacher Curl", target: "Short Head & Lower Bicep", sets: "3", reps: "8-10", tip: "Keep upper arms glued to pad; avoid lifting elbows." },
    { name: "Cross-Body Hammer Curls", target: "Brachialis & Forearms", sets: "3", reps: "12-14", tip: "Curl dumbbell across chest to build 3D arm width." }
  ],
  "Shoulders": [
    { name: "Overhead Barbell Military Press", target: "Anterior Deltoids", sets: "4", reps: "6-8", tip: "Brace glutes and core; press in a vertical path clearing nose." },
    { name: "Egyptian Cable Lateral Raise", target: "Lateral Deltoids (Cap Width)", sets: "4", reps: "12-15", tip: "Lean 15 degrees away from cable tower for continuous tension." },
    { name: "Rear Delt Reverse Pec Deck", target: "Posterior Deltoids", sets: "3", reps: "15-20", tip: "Lead with elbows; focus on pulling hands wide." }
  ],
  "Triceps": [
    { name: "Overhead Rope Cable Extension", target: "Tricep Long Head", sets: "3", reps: "12-15", tip: "Keep elbows pinned close to temples; flare rope at full extension." },
    { name: "Close-Grip Bench Press", target: "Medial & Lateral Heads", sets: "3", reps: "8-10", tip: "Hands shoulder-width apart; tuck elbows close to ribs." },
    { name: "Straight Bar Pushdowns", target: "Lateral Head Horseshoe", sets: "3", reps: "10-12", tip: "Squeeze triceps forcefully at bottom lockout." }
  ],
  "Quads": [
    { name: "Barbell Back Squat", target: "Quads & Glute Max", sets: "4", reps: "6-8", tip: "Descend below parallel; maintain knees tracking over middle toes." },
    { name: "Leg Press (Low & Narrow Footing)", target: "Vastus Lateralis Sweep", sets: "4", reps: "10-12", tip: "Avoid locking out knees completely; maintain quad tension." },
    { name: "Leg Extension Machine", target: "Rectus Femoris", sets: "3", reps: "12-15", tip: "Hold 1s pause at peak contraction with toes pointed forward." }
  ],
  "Hamstrings": [
    { name: "Romanian Deadlift (Dumbbell/Bar)", target: "Hamstring Semitendinosus", sets: "4", reps: "8-10", tip: "Soft knee bend; push hips as far back as possible." },
    { name: "Lying Leg Curls", target: "Hamstring Knee Flexion", sets: "3", reps: "10-12", tip: "Dorsiflex ankles to maximize hamstring activation." }
  ],
  "Calves": [
    { name: "Standing Heavy Calf Raises", target: "Gastrocnemius", sets: "4", reps: "12-15", tip: "Pause 2s in full deep stretch at bottom; explosive push onto big toe." },
    { name: "Seated Calf Raise", target: "Soleus (Lower Calf)", sets: "3", reps: "15-20", tip: "Slow 3s eccentric lowering." }
  ],
  "Glutes": [
    { name: "Barbell Hip Thrust", target: "Gluteus Maximus Peak", sets: "4", reps: "8-12", tip: "Tuck chin, maintain posterior pelvic tilt at top lockout." },
    { name: "Bulgarian Split Squat", target: "Unilateral Glutes & Quads", sets: "3", reps: "8-10 each", tip: "Lean torso 20 degrees forward to bias glutes." }
  ],
  "Forearms": [
    { name: "Behind-the-Back Wrist Curls", target: "Forearm Flexors", sets: "3", reps: "15-20", tip: "Roll bar to fingertips, curl wrists upward." },
    { name: "Heavy Farmer's Walks", target: "Grip & Forearm Density", sets: "3", reps: "45 sec carry", tip: "Shoulders back, crush the handles as hard as possible." }
  ],
  "Abs/Core": [
    { name: "Hanging Leg / Knee Raises", target: "Lower Abs & Hip Flexors", sets: "3", reps: "12-15", tip: "Curl pelvis upward toward ribcage without swinging." },
    { name: "Cable Woodchoppers", target: "Obliques & Rotational Core", sets: "3", reps: "12 each side", tip: "Rotate with your torso; keep arms straight." },
    { name: "Ab Wheel Rollouts", target: "Anterior Core Stability", sets: "3", reps: "10-12", tip: "Tuck pelvis and brace core tight throughout motion." }
  ]
};

// 7-DAY TEMPLATES FOR WORKOUT GATEWAY
export const WORKOUT_TEMPLATES = {
  ppl: {
    id: "ppl",
    title: "Push / Pull / Legs (PPL Hypertrophy)",
    tag: "High Volume Hypertrophy",
    schedule: [
      {
        day: "Monday",
        tabLabel: "Push",
        name: "Push Power A",
        focus: "Chest, Front Delts, Triceps",
        isSundayCustom: false,
        autoFilled: [
          { name: "Barbell Bench Press", muscle: "Chest", sets: "4", reps: "6-8", tip: "Heavy compound chest foundation." },
          { name: "Overhead Barbell Military Press", muscle: "Shoulders", sets: "3", reps: "8-10", tip: "Vertical power shoulder drive." }
        ],
        defaultSlot3: { muscle: "Chest", exercise: "Incline Dumbbell Press" },
        defaultSlot4: { muscle: "Triceps", exercise: "Overhead Rope Cable Extension" },
      },
      {
        day: "Tuesday",
        tabLabel: "Pull",
        name: "Pull Power A",
        focus: "Lats, Upper Back, Biceps",
        isSundayCustom: false,
        autoFilled: [
          { name: "Barbell Deadlift / RDL", muscle: "Back", sets: "4", reps: "5-6", tip: "King of posterior chain power." },
          { name: "Lat Pulldown (Neutral Grip)", muscle: "Back", sets: "4", reps: "8-12", tip: "Vertical lat width builder." }
        ],
        defaultSlot3: { muscle: "Back", exercise: "Chest-Supported T-Bar Row" },
        defaultSlot4: { muscle: "Biceps", exercise: "Incline Dumbbell Curl" },
      },
      {
        day: "Wednesday",
        tabLabel: "Legs",
        name: "Legs & Core A",
        focus: "Quads, Hamstrings, Calves",
        isSundayCustom: false,
        autoFilled: [
          { name: "Barbell Back Squat", muscle: "Quads", sets: "4", reps: "6-8", tip: "Deep compound quad and glute driver." },
          { name: "Romanian Deadlift (Dumbbell/Bar)", muscle: "Hamstrings", sets: "3", reps: "8-10", tip: "Hamstring stretch and posterior tension." }
        ],
        defaultSlot3: { muscle: "Quads", exercise: "Leg Press (Low & Narrow Footing)" },
        defaultSlot4: { muscle: "Calves", exercise: "Standing Heavy Calf Raises" },
      },
      {
        day: "Thursday",
        tabLabel: "Push",
        name: "Push Hypertrophy B",
        focus: "Upper Chest, Lateral Delts, Triceps",
        isSundayCustom: false,
        autoFilled: [
          { name: "Incline Dumbbell Press", muscle: "Chest", sets: "4", reps: "8-10", tip: "Upper chest clavicular focus." },
          { name: "Egyptian Cable Lateral Raise", muscle: "Shoulders", sets: "4", reps: "12-15", tip: "Capped 3D lateral deltoid width." }
        ],
        defaultSlot3: { muscle: "Chest", exercise: "Cable Chest Fly (High-to-Low)" },
        defaultSlot4: { muscle: "Triceps", exercise: "Straight Bar Pushdowns" },
      },
      {
        day: "Friday",
        tabLabel: "Pull",
        name: "Pull Hypertrophy B",
        focus: "Rhomboids, Rear Delts, Biceps",
        isSundayCustom: false,
        autoFilled: [
          { name: "Chest-Supported T-Bar Row", muscle: "Back", sets: "4", reps: "8-10", tip: "Mid-back thickness." },
          { name: "Rear Delt Reverse Pec Deck", muscle: "Shoulders", sets: "3", reps: "15-20", tip: "Rear shoulder posture & density." }
        ],
        defaultSlot3: { muscle: "Back", exercise: "Single-Arm Dumbbell Row" },
        defaultSlot4: { muscle: "Biceps", exercise: "Cross-Body Hammer Curls" },
      },
      {
        day: "Saturday",
        tabLabel: "Legs",
        name: "Legs Hypertrophy & Core B",
        focus: "Glutes, Hamstrings, Abs",
        isSundayCustom: false,
        autoFilled: [
          { name: "Barbell Hip Thrust", muscle: "Glutes", sets: "4", reps: "8-12", tip: "High load glute peak recruitment." },
          { name: "Lying Leg Curls", muscle: "Hamstrings", sets: "3", reps: "10-12", tip: "Strict isolated hamstring flexion." }
        ],
        defaultSlot3: { muscle: "Glutes", exercise: "Bulgarian Split Squat" },
        defaultSlot4: { muscle: "Abs/Core", exercise: "Hanging Leg / Knee Raises" },
      },
      {
        day: "Sunday",
        tabLabel: "Custom (Dynamic)",
        name: "Sunday Custom Dynamic Protocol",
        focus: "Weak Point Focus & Lagging Muscle Overdrive",
        isSundayCustom: true,
        autoFilled: [],
        defaultSlot1: { muscle: "Shoulders", exercise: "Egyptian Cable Lateral Raise" },
        defaultSlot2: { muscle: "Biceps", exercise: "Cross-Body Hammer Curls" },
        defaultSlot3: { muscle: "Abs/Core", exercise: "Ab Wheel Rollouts" },
        defaultSlot4: { muscle: "Forearms", exercise: "Heavy Farmer's Walks" },
      }
    ]
  },
  upper_lower: {
    id: "upper_lower",
    title: "Upper / Lower Split (Strength & Density)",
    tag: "High Intensity Power",
    schedule: [
      {
        day: "Monday",
        tabLabel: "Upper A",
        name: "Upper Power A",
        focus: "Chest Heavy, Upper Back, Deltoids",
        isSundayCustom: false,
        autoFilled: [
          { name: "Barbell Bench Press", muscle: "Chest", sets: "4", reps: "5-6", tip: "Max mechanical tension." },
          { name: "Chest-Supported T-Bar Row", muscle: "Back", sets: "4", reps: "6-8", tip: "Strict retracted shoulder drive." }
        ],
        defaultSlot3: { muscle: "Shoulders", exercise: "Overhead Barbell Military Press" },
        defaultSlot4: { muscle: "Triceps", exercise: "Close-Grip Bench Press" },
      },
      {
        day: "Tuesday",
        tabLabel: "Lower A",
        name: "Lower Power A",
        focus: "Quads, Posterior Chain, Calves",
        isSundayCustom: false,
        autoFilled: [
          { name: "Barbell Back Squat", muscle: "Quads", sets: "4", reps: "6-8", tip: "High depth quad recruitment." },
          { name: "Romanian Deadlift (Dumbbell/Bar)", muscle: "Hamstrings", sets: "4", reps: "6-8", tip: "Posterior load." }
        ],
        defaultSlot3: { muscle: "Quads", exercise: "Leg Press (Low & Narrow Footing)" },
        defaultSlot4: { muscle: "Calves", exercise: "Standing Heavy Calf Raises" },
      },
      {
        day: "Wednesday",
        tabLabel: "Rest / Recovery",
        name: "Active Recovery & Mobility",
        focus: "Core Stability, Forearms, Joint Decompression",
        isSundayCustom: false,
        autoFilled: [
          { name: "Ab Wheel Rollouts", muscle: "Abs/Core", sets: "3", reps: "10-12", tip: "Brace anterior core." },
          { name: "Heavy Farmer's Walks", muscle: "Forearms", sets: "3", reps: "45 sec", tip: "Grip and trap stabilization." }
        ],
        defaultSlot3: { muscle: "Abs/Core", exercise: "Hanging Leg / Knee Raises" },
        defaultSlot4: { muscle: "Forearms", exercise: "Behind-the-Back Wrist Curls" },
      },
      {
        day: "Thursday",
        tabLabel: "Upper B",
        name: "Upper Hypertrophy B",
        focus: "Incline Chest, V-Taper Lats, Arms",
        isSundayCustom: false,
        autoFilled: [
          { name: "Incline Dumbbell Press", muscle: "Chest", sets: "4", reps: "8-10", tip: "Clavicular head isolation." },
          { name: "Lat Pulldown (Neutral Grip)", muscle: "Back", sets: "4", reps: "8-12", tip: "Vertical lat pull." }
        ],
        defaultSlot3: { muscle: "Shoulders", exercise: "Egyptian Cable Lateral Raise" },
        defaultSlot4: { muscle: "Biceps", exercise: "Incline Dumbbell Curl" },
      },
      {
        day: "Friday",
        tabLabel: "Lower B",
        name: "Lower Hypertrophy B",
        focus: "Glute Isolation, Hamstring Curls, Quads",
        isSundayCustom: false,
        autoFilled: [
          { name: "Barbell Hip Thrust", muscle: "Glutes", sets: "4", reps: "8-10", tip: "Glute peak lock." },
          { name: "Lying Leg Curls", muscle: "Hamstrings", sets: "3", reps: "10-12", tip: "Isolated hamstring flex." }
        ],
        defaultSlot3: { muscle: "Glutes", exercise: "Bulgarian Split Squat" },
        defaultSlot4: { muscle: "Quads", exercise: "Leg Extension Machine" },
      },
      {
        day: "Saturday",
        tabLabel: "Weak Point / Core",
        name: "Weak Point & Arm Blitz",
        focus: "Deltoid Caps, Arms, Rotary Core",
        isSundayCustom: false,
        autoFilled: [
          { name: "Egyptian Cable Lateral Raise", muscle: "Shoulders", sets: "4", reps: "12-15", tip: "Lateral deltoid cap volume." },
          { name: "Cross-Body Hammer Curls", muscle: "Biceps", sets: "3", reps: "12-14", tip: "Brachialis thickness." }
        ],
        defaultSlot3: { muscle: "Triceps", exercise: "Overhead Rope Cable Extension" },
        defaultSlot4: { muscle: "Abs/Core", exercise: "Cable Woodchoppers" },
      },
      {
        day: "Sunday",
        tabLabel: "Custom (Dynamic)",
        name: "Sunday Custom Dynamic Protocol",
        focus: "Weak Point Focus & Lagging Muscle Overdrive",
        isSundayCustom: true,
        autoFilled: [],
        defaultSlot1: { muscle: "Shoulders", exercise: "Egyptian Cable Lateral Raise" },
        defaultSlot2: { muscle: "Biceps", exercise: "Cross-Body Hammer Curls" },
        defaultSlot3: { muscle: "Abs/Core", exercise: "Ab Wheel Rollouts" },
        defaultSlot4: { muscle: "Forearms", exercise: "Heavy Farmer's Walks" },
      }
    ]
  }
};

export const HOME_WORKOUT_ROUTINES = [
  {
    id: "upper_blast",
    name: "15-Min Quick Upper Body Blast",
    duration: "15 mins",
    level: "All Levels",
    intensity: "High (Minimal Rest)",
    category: "Upper Body",
    gearRequired: false,
    exercises: [
      {
        name: "Diamond Push-ups (or Incline)",
        muscle: "Chest & Triceps",
        sets: "3",
        reps: "12-15",
        isoHold: "2s at bottom",
        gear: "Bodyweight",
        cues: "Thumbs & index fingers forming a diamond; tuck elbows to ribs to torch triceps and chest."
      },
      {
        name: "Pike Push-ups / Elevated Feet",
        muscle: "Shoulders",
        sets: "3",
        reps: "10-12",
        isoHold: "1s at top",
        gear: "Bodyweight / Hostel Bed Edge",
        cues: "Hips high in V-shape; lower crown of head forward past fingers to load front shoulders."
      },
      {
        name: "Doorframe Row / Towel Grip",
        muscle: "Lats & Back",
        sets: "3",
        reps: "12-15",
        isoHold: "3s peak squeeze",
        gear: "Bodyweight / Towel",
        cues: "Wrap towel around hostel door handle or grab frame; pull chest close with locked back."
      },
      {
        name: "Hostel Chair Tricep Dips",
        muscle: "Triceps",
        sets: "3",
        reps: "15-20",
        isoHold: "1s bottom pause",
        gear: "Sturdy Chair / Bed Edge",
        cues: "Back stays inches from chair edge; lower to 90-degree elbow bend, then explode up."
      }
    ]
  },
  {
    id: "full_calisthenics",
    name: "Full Body Calisthenics Mastery",
    duration: "30 mins",
    level: "Intermediate",
    intensity: "Steady State Strength",
    category: "Full Body",
    gearRequired: false,
    exercises: [
      {
        name: "Archer Push-ups (or Wide-to-Close)",
        muscle: "Chest & Shoulders",
        sets: "4",
        reps: "8 each side",
        isoHold: "1s extend",
        gear: "Bodyweight",
        cues: "Shift weight across one working arm while extending the opposite arm straight."
      },
      {
        name: "Prisoner Jump Squats",
        muscle: "Quads & Glutes",
        sets: "4",
        reps: "15",
        isoHold: "2s squat hold on last rep",
        gear: "Bodyweight",
        cues: "Hands behind head, open chest; explode off midfoot and land softly into deep squat."
      },
      {
        name: "Single-Leg Glute Bridges",
        muscle: "Glutes & Hamstrings",
        sets: "3",
        reps: "12 each",
        isoHold: "3s top glute clamp",
        gear: "Bodyweight / Floor Mat",
        cues: "Drive heel into floor, lift hips until straight line from shoulder to knee."
      },
      {
        name: "Supermans with Lat Pulldown Motion",
        muscle: "Posterior Chain & Lats",
        sets: "3",
        reps: "15",
        isoHold: "2s squeeze",
        gear: "Bodyweight",
        cues: "Lie face down, elevate chest and thighs; actively drag elbows into ribs."
      }
    ]
  },
  {
    id: "core_shred",
    name: "Iron Core Shred & Combat Conditioning",
    duration: "18 mins",
    level: "Advanced",
    intensity: "Tabata / High Burn",
    category: "Core",
    gearRequired: false,
    exercises: [
      {
        name: "Hollow Body Rock Hold",
        muscle: "Abs/Core",
        sets: "4",
        reps: "45 seconds",
        isoHold: "Continuous Iso Hold",
        gear: "Bodyweight",
        cues: "Lower back pressed flat against floor; toes pointed, arms locked overhead."
      },
      {
        name: "Bicycle Crunches (Slow 3-Count)",
        muscle: "Obliques & Core",
        sets: "3",
        reps: "20 total",
        isoHold: "1s elbow-to-knee contact",
        gear: "Bodyweight",
        cues: "Do not yank neck; turn ribcage across body, fully extend non-working leg."
      },
      {
        name: "Plank Shoulder Taps with Leg Lift",
        muscle: "Core & Stability",
        sets: "3",
        reps: "16 taps",
        isoHold: "Anti-rotation",
        gear: "Bodyweight",
        cues: "Feet wide, hips completely static; prevent rocking when hand touches opposite shoulder."
      },
      {
        name: "V-Ups / Deadbug Crunch",
        muscle: "Anterior Core",
        sets: "3",
        reps: "12-15",
        isoHold: "1s snap at top",
        gear: "Bodyweight",
        cues: "Simultaneously lift torso and straight legs to touch toes over waistline."
      }
    ]
  },
  {
    id: "minimal_gear_power",
    name: "Hostel Dumbbell / Band Hybrid Power",
    duration: "25 mins",
    level: "All Levels",
    intensity: "Hypertrophy Bias",
    category: "Full Body / Weighted",
    gearRequired: true,
    exercises: [
      {
        name: "Dumbbell Goblet Squat",
        muscle: "Quads & Core",
        sets: "4",
        reps: "12-15",
        isoHold: "2s in bottom hole",
        gear: "1 Dumbbell / Heavy Backpack",
        cues: "Hold weight tight against sternum; elbows touch inside of knees at bottom."
      },
      {
        name: "Resistance Band Overhead Press",
        muscle: "Shoulders",
        sets: "3",
        reps: "15",
        isoHold: "1s lockout",
        gear: "Loop Resistance Band",
        cues: "Stand on band, press palms directly skyward until biceps frame ears."
      },
      {
        name: "Bent-Over Dumbbell / Band Row",
        muscle: "Back & Lats",
        sets: "4",
        reps: "12-14",
        isoHold: "2s top contraction",
        gear: "Dumbbells / Band",
        cues: "Flat back at 45 degrees; pull with back muscles instead of yanking forearms."
      },
      {
        name: "Band Bicep Curl + Hammer Burnout",
        muscle: "Biceps & Forearms",
        sets: "3",
        reps: "20 (10 supinated + 10 hammer)",
        isoHold: "Continuous tension",
        gear: "Resistance Band",
        cues: "Pin elbows to waist; continuous tension at the top peak."
      }
    ]
  }
];

export const CUSTOM_MUSCLE_TAGS = [
  "Chest",
  "Back",
  "Shoulders",
  "Biceps",
  "Triceps",
  "Quads",
  "Hamstrings",
  "Calves",
  "Glutes",
  "Forearms",
  "Abs/Core",
  "Full Body",
  "Rest/Recovery"
];

export const DEFAULT_CUSTOM_WORKOUT_SCHEDULE = [
  {
    day: "Monday",
    tabLabel: "Chest & Tri",
    isRest: false,
    focus: "Chest & Triceps Hypertrophy",
    targetMuscles: ["Chest", "Triceps"],
    exercises: [
      { id: "c_ex_1", name: "Barbell Bench Press", muscle: "Chest", sets: "4", reps: "6-8", tip: "Retract scapula, arch slightly, drive through heels." },
      { id: "c_ex_2", name: "Incline Dumbbell Press", muscle: "Chest", sets: "3", reps: "8-12", tip: "Upper chest clavicular focus at 30 degrees." },
      { id: "c_ex_3", name: "Cable Chest Fly (High-to-Low)", muscle: "Chest", sets: "3", reps: "12-15", tip: "Squeeze pecs for 1 second at full contraction." },
      { id: "c_ex_4", name: "Overhead Rope Cable Extension", muscle: "Triceps", sets: "3", reps: "12-15", tip: "Full overhead tricep long head stretch." },
      { id: "c_ex_5", name: "Straight Bar Pushdowns", muscle: "Triceps", sets: "3", reps: "10-12", tip: "Lock out elbows cleanly at the bottom." }
    ]
  },
  {
    day: "Tuesday",
    tabLabel: "Back & Bi",
    isRest: false,
    focus: "Lats, Upper Back & Biceps",
    targetMuscles: ["Back", "Biceps"],
    exercises: [
      { id: "c_ex_6", name: "Barbell Deadlift / RDL", muscle: "Back", sets: "4", reps: "5-6", tip: "Brace core and lats; hinge hips back smoothly." },
      { id: "c_ex_7", name: "Lat Pulldown (Neutral Grip)", muscle: "Back", sets: "4", reps: "8-12", tip: "Drive elbows down to hip pockets." },
      { id: "c_ex_8", name: "Chest-Supported T-Bar Row", muscle: "Back", sets: "3", reps: "10-12", tip: "Retract shoulder blades fully at peak." },
      { id: "c_ex_9", name: "Incline Dumbbell Curl", muscle: "Biceps", sets: "3", reps: "10-12", tip: "Keep elbows behind torso for maximum bicep stretch." },
      { id: "c_ex_10", name: "Cross-Body Hammer Curls", muscle: "Biceps", sets: "3", reps: "12-14", tip: "Brachialis and forearm thickness." }
    ]
  },
  {
    day: "Wednesday",
    tabLabel: "Legs & Core",
    isRest: false,
    focus: "Quads, Hamstrings & Core",
    targetMuscles: ["Quads", "Hamstrings", "Abs/Core"],
    exercises: [
      { id: "c_ex_11", name: "Barbell Back Squat", muscle: "Quads", sets: "4", reps: "6-8", tip: "Descend below parallel with knees tracking toes." },
      { id: "c_ex_12", name: "Romanian Deadlift (Dumbbell/Bar)", muscle: "Hamstrings", sets: "3", reps: "8-10", tip: "Deep hamstring stretch with soft knee bend." },
      { id: "c_ex_13", name: "Leg Press (Low & Narrow Footing)", muscle: "Quads", sets: "3", reps: "10-12", tip: "Control eccentric phase without locking knees." },
      { id: "c_ex_14", name: "Standing Heavy Calf Raises", muscle: "Calves", sets: "4", reps: "12-15", tip: "2 second pause at bottom stretch." },
      { id: "c_ex_15", name: "Hanging Leg / Knee Raises", muscle: "Abs/Core", sets: "3", reps: "12-15", tip: "Roll pelvis upward without swinging." }
    ]
  },
  {
    day: "Thursday",
    tabLabel: "Shoulders & Arms",
    isRest: false,
    focus: "Deltoids, Biceps & Triceps",
    targetMuscles: ["Shoulders", "Biceps", "Triceps"],
    exercises: [
      { id: "c_ex_16", name: "Overhead Barbell Military Press", muscle: "Shoulders", sets: "4", reps: "6-8", tip: "Strict vertical press with braced glutes." },
      { id: "c_ex_17", name: "Egyptian Cable Lateral Raise", muscle: "Shoulders", sets: "4", reps: "12-15", tip: "3D lateral deltoid capping." },
      { id: "c_ex_18", name: "Rear Delt Reverse Pec Deck", muscle: "Shoulders", sets: "3", reps: "15-20", tip: "Lead with elbows to isolate rear delts." },
      { id: "c_ex_19", name: "Close-Grip Bench Press", muscle: "Triceps", sets: "3", reps: "8-10", tip: "Elbows tucked close to ribcage." },
      { id: "c_ex_20", name: "EZ-Bar Preacher Curl", muscle: "Biceps", sets: "3", reps: "8-10", tip: "Strict short head bicep peak." }
    ]
  },
  {
    day: "Friday",
    tabLabel: "Upper Power",
    isRest: false,
    focus: "Incline Pecs & Lat Thickness",
    targetMuscles: ["Chest", "Back"],
    exercises: [
      { id: "c_ex_21", name: "Incline Dumbbell Press", muscle: "Chest", sets: "4", reps: "8-10", tip: "Upper pectoral clavicular recruitment." },
      { id: "c_ex_22", name: "Single-Arm Dumbbell Row", muscle: "Back", sets: "3", reps: "10 each", tip: "Pull dumbbell toward hip crease." },
      { id: "c_ex_23", name: "Weighted Chest Dips", muscle: "Chest", sets: "3", reps: "8-10", tip: "Lean forward 30 degrees for lower chest bias." },
      { id: "c_ex_24", name: "Lat Pulldown (Neutral Grip)", muscle: "Back", sets: "3", reps: "10-12", tip: "V-taper lat width." }
    ]
  },
  {
    day: "Saturday",
    tabLabel: "Lower & Calves",
    isRest: false,
    focus: "Posterior Chain, Glutes & Calves",
    targetMuscles: ["Glutes", "Hamstrings", "Calves"],
    exercises: [
      { id: "c_ex_25", name: "Barbell Hip Thrust", muscle: "Glutes", sets: "4", reps: "8-12", tip: "Posterior pelvic tilt with 1s lockout." },
      { id: "c_ex_26", name: "Bulgarian Split Squat", muscle: "Glutes", sets: "3", reps: "8-10 each", tip: "Forward torso lean for glute bias." },
      { id: "c_ex_27", name: "Lying Leg Curls", muscle: "Hamstrings", sets: "3", reps: "10-12", tip: "Strict hamstring flexion." },
      { id: "c_ex_28", name: "Standing Heavy Calf Raises", muscle: "Calves", sets: "3", reps: "15-20", tip: "Full stretch and contraction." }
    ]
  },
  {
    day: "Sunday",
    tabLabel: "Rest / Recovery",
    isRest: true,
    focus: "Mobility & Active Recovery",
    targetMuscles: ["Rest/Recovery"],
    exercises: [
      { id: "c_ex_29", name: "Heavy Farmer's Walks", muscle: "Forearms", sets: "3", reps: "45 sec", tip: "Grip strength and trap stabilization." },
      { id: "c_ex_30", name: "Ab Wheel Rollouts", muscle: "Abs/Core", sets: "3", reps: "10-12", tip: "Core anti-extension bracing." }
    ]
  }
];

export const HOME_CUSTOM_EXERCISES = {
  "Chest": [
    { name: "Standard Explosive Push-ups", gear: "None", sets: "4", reps: "15-20", iso: "1s pause", cue: "Lock core, elbows at 45 degrees." },
    { name: "Decline Feet-Elevated Push-ups", gear: "Chair/Bed", sets: "3", reps: "12-15", iso: "2s at bottom", cue: "Targets upper clavicular chest." },
    { name: "Resistance Band Chest Press", gear: "Resistance Band", sets: "3", reps: "15-20", iso: "Peak squeeze", cue: "Band anchored behind back." }
  ],
  "Back": [
    { name: "Doorframe Iso-Pull & Rows", gear: "Towel / Door", sets: "4", reps: "12-15", iso: "3s hold", cue: "Squeeze lats as hard as possible." },
    { name: "Prone Y-T-W Floor Raises", gear: "None", sets: "3", reps: "12 each letter", iso: "2s hold", cue: "Strengthens scapula & upper back." },
    { name: "Backpack Bent-Over Single Row", gear: "Loaded Bag", sets: "3", reps: "12 each", iso: "1s hold", cue: "Fill bag with books for resistance." }
  ],
  "Legs": [
    { name: "Hostel Pistol Squats (Assisted)", gear: "Doorframe/Chair", sets: "3", reps: "6-8 each", iso: "1s at bottom", cue: "Ultimate unilateral bodyweight leg builder." },
    { name: "1.5 Rep Bulgarian Split Squats", gear: "Bed Edge", sets: "3", reps: "10 each", iso: "Half rep at bottom", cue: "Massive quad and glute pump." },
    { name: "Elevated Single-Leg Calf Raises", gear: "Stair Step / Book", sets: "4", reps: "20 each", iso: "2s stretch", cue: "Full range from extreme stretch to tiptoe." }
  ],
  "Core": [
    { name: "Dragon Flag Negatives", gear: "Bedpost / Heavy Object", sets: "3", reps: "6-8", iso: "3s slow lowering", cue: "Torso remains stiff like a wooden plank." },
    { name: "Bear Crawl Hold to Plank", gear: "None", sets: "3", reps: "45 sec", iso: "Static hold", cue: "Knees floating 1 inch above ground." },
    { name: "Side Plank with Hip Dips", gear: "None", sets: "3", reps: "15 each side", iso: "1s top lift", cue: "Keep elbow stacked under shoulder." }
  ],
  "Arms": [
    { name: "Diamond Push-ups on Floor", gear: "None", sets: "3", reps: "12-15", iso: "1s lockout", cue: "Heavy tricep emphasis." },
    { name: "Bicep Towel Iso-Curls with Leg Resist", gear: "Towel", sets: "3", reps: "10 (against leg)", iso: "Dynamic effort", cue: "Use leg pressure to create variable resistance." },
    { name: "Resistance Band Overhead Tricep Ext", gear: "Band", sets: "3", reps: "15-20", iso: "Peak flare", cue: "Step on band, stretch arms high." }
  ]
};


