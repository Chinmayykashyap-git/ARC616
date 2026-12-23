import { Exercise, MuscleGroup } from '../types';

export interface BodyweightFallbackOption {
  name: string;
  prescription: string;
  targetSets: number;
  repRangeMin: number;
  repRangeMax: number;
  cue: string;
}

export interface LightToneExercise {
  id: string;
  exerciseId: string;
  name: string;
  isMachine: boolean;
  prescription: string;
  targetSets: number;
  repRangeMin: number;
  repRangeMax: number;
  restSeconds: number; // 45–60s steady pacing
  defaultWeightKg: number;
  cue: string;
  primaryMuscles: MuscleGroup[];
  secondaryMuscles: MuscleGroup[];
  bodyweightFallback?: BodyweightFallbackOption;
}

export interface LightToneDay {
  dayNumber: 1 | 2 | 3 | 4;
  code: string;
  title: string;
  shortTitle: string;
  estimatedMinutes: number;
  estimatedMet: number;
  focusSummary: string;
  exercises: LightToneExercise[];
}

export const LIGHT_TONE_PACING_REMINDER =
  'Keep weight light enough that the last 2 reps still feel smooth and steady.';

export const FEMALE_LIGHT_TONE_DAYS: LightToneDay[] = [
  {
    dayNumber: 1,
    code: 'L1',
    title: 'Gentle Full Body Burn',
    shortTitle: 'Full Body Burn',
    estimatedMinutes: 28,
    estimatedMet: 3.8,
    focusSummary:
      'Low-impact incline walk followed by beginner-friendly full-body pin machines at a smooth, burnout-free pace.',
    exercises: [
      {
        id: 'lt-d1-e1',
        exerciseId: 'lt-treadmill-incline-walk',
        name: 'Treadmill Easy Incline Walk',
        isMachine: true,
        prescription: '5 min · 4.0–4.5 km/h · 2–3% incline',
        targetSets: 1,
        repRangeMin: 5,
        repRangeMax: 5,
        restSeconds: 45,
        defaultWeightKg: 0,
        cue: 'Conversational pace, relaxed shoulders, steady nasal breathing.',
        primaryMuscles: ['quads', 'glutes', 'calves'],
        secondaryMuscles: ['hamstrings'],
        bodyweightFallback: {
          name: 'Marching in Place',
          prescription: '5 min · smooth easy tempo',
          targetSets: 1,
          repRangeMin: 5,
          repRangeMax: 5,
          cue: 'Soft footfalls, light arm swing, zero jumping.',
        },
      },
      {
        id: 'lt-d1-e2',
        exerciseId: 'ex-machine-chest-press',
        name: 'Chest Press Machine (Light)',
        isMachine: true,
        prescription: '2 × 12 · light pin',
        targetSets: 2,
        repRangeMin: 12,
        repRangeMax: 12,
        restSeconds: 60,
        defaultWeightKg: 10,
        cue: 'Keep shoulder blades resting on the pad; press smoothly without locking elbows.',
        primaryMuscles: ['chest'],
        secondaryMuscles: ['front_delts', 'triceps'],
        bodyweightFallback: {
          name: 'Wall / Incline Push-Ups',
          prescription: '2 × 12 · controlled tempo',
          targetSets: 2,
          repRangeMin: 12,
          repRangeMax: 12,
          cue: 'Hands on a wall or sturdy bench; lower chest calmly and press back.',
        },
      },
      {
        id: 'lt-d1-e3',
        exerciseId: 'ex-seated-cable-row',
        name: 'Seated Cable Row (Light)',
        isMachine: true,
        prescription: '2 × 12 · light pin',
        targetSets: 2,
        repRangeMin: 12,
        repRangeMax: 12,
        restSeconds: 60,
        defaultWeightKg: 12.5,
        cue: 'Sit tall, draw elbows gently toward ribs, pause softly at the squeeze.',
        primaryMuscles: ['back'],
        secondaryMuscles: ['biceps', 'rear_delts'],
        bodyweightFallback: {
          name: 'Band or Doorway Rows',
          prescription: '2 × 12 · smooth pull',
          targetSets: 2,
          repRangeMin: 12,
          repRangeMax: 12,
          cue: 'Lean slightly back holding a band or doorframe and draw shoulder blades together.',
        },
      },
      {
        id: 'lt-d1-e4',
        exerciseId: 'ex-leg-press',
        name: 'Leg Press Machine (Light)',
        isMachine: true,
        prescription: '2 × 12 · feet high & wide',
        targetSets: 2,
        repRangeMin: 12,
        repRangeMax: 12,
        restSeconds: 60,
        defaultWeightKg: 25,
        cue: 'Feet high and wide on the sled; press through mid-foot with soft knees at top.',
        primaryMuscles: ['quads', 'glutes'],
        secondaryMuscles: ['hamstrings'],
        bodyweightFallback: {
          name: 'Bodyweight Squats to Chair',
          prescription: '2 × 12 · light tap',
          targetSets: 2,
          repRangeMin: 12,
          repRangeMax: 12,
          cue: 'Sit hips back gently until tapping the chair, then stand smoothly.',
        },
      },
      {
        id: 'lt-d1-e5',
        exerciseId: 'lt-arm-circles-cooldown',
        name: 'Seated Arm Circles / Cool-Down Stretch',
        isMachine: false,
        prescription: '60s · calm cool-down',
        targetSets: 1,
        repRangeMin: 60,
        repRangeMax: 60,
        restSeconds: 45,
        defaultWeightKg: 0,
        cue: 'Slow shoulder circles forward and back, followed by deep slow exhalations.',
        primaryMuscles: ['front_delts', 'lateral_delts'],
        secondaryMuscles: ['back'],
      },
    ],
  },
  {
    dayNumber: 2,
    code: 'L2',
    title: 'Core, Back & Posture',
    shortTitle: 'Core & Posture',
    estimatedMinutes: 26,
    estimatedMet: 3.6,
    focusSummary:
      'Joint-friendly elliptical warm-up paired with light back, core, and hip stability machines for posture.',
    exercises: [
      {
        id: 'lt-d2-e1',
        exerciseId: 'lt-elliptical-easy',
        name: 'Elliptical / Cross-Trainer (Easy Resistance)',
        isMachine: true,
        prescription: '5 min · level 2–3',
        targetSets: 1,
        repRangeMin: 5,
        repRangeMax: 5,
        restSeconds: 45,
        defaultWeightKg: 0,
        cue: 'Glide smoothly at level 2–3 with upright posture and light grip.',
        primaryMuscles: ['quads', 'glutes'],
        secondaryMuscles: ['hamstrings', 'calves'],
        bodyweightFallback: {
          name: 'Side-Step Touches',
          prescription: '5 min · light rhythmic step',
          targetSets: 1,
          repRangeMin: 5,
          repRangeMax: 5,
          cue: 'Step side-to-side smoothly at a comfortable conversational rhythm.',
        },
      },
      {
        id: 'lt-d2-e2',
        exerciseId: 'ex-lat-pulldown-wide',
        name: 'Lat Pulldown Machine (Light)',
        isMachine: true,
        prescription: '2 × 12 · slow controlled pull',
        targetSets: 2,
        repRangeMin: 12,
        repRangeMax: 12,
        restSeconds: 60,
        defaultWeightKg: 15,
        cue: 'Pull bar smoothly to upper chest, keep ribs stacked and shoulders away from ears.',
        primaryMuscles: ['back'],
        secondaryMuscles: ['biceps', 'rear_delts'],
        bodyweightFallback: {
          name: 'Bird-Dog',
          prescription: '2 × 8/side · slow hold',
          targetSets: 2,
          repRangeMin: 8,
          repRangeMax: 8,
          cue: 'On hands and knees, reach opposite arm and leg gently without arching lower back.',
        },
      },
      {
        id: 'lt-d2-e3',
        exerciseId: 'ex-cable-crunch',
        name: 'Ab Crunch Machine OR Seated Torso Twist',
        isMachine: true,
        prescription: '2 × 12 · very light',
        targetSets: 2,
        repRangeMin: 12,
        repRangeMax: 12,
        restSeconds: 45,
        defaultWeightKg: 10,
        cue: 'Exhale gently as you brace core; move slowly through a comfortable range.',
        primaryMuscles: ['abs', 'obliques'],
        secondaryMuscles: [],
        bodyweightFallback: {
          name: 'Standing Knee Raises',
          prescription: '2 × 12 · controlled lift',
          targetSets: 2,
          repRangeMin: 12,
          repRangeMax: 12,
          cue: 'Stand tall, lightly brace abs, and alternate slow knee raises.',
        },
      },
      {
        id: 'lt-d2-e4',
        exerciseId: 'lt-hip-abductor',
        name: 'Seated Hip Abductor Machine (Light)',
        isMachine: true,
        prescription: '2 × 15 · light pin',
        targetSets: 2,
        repRangeMin: 15,
        repRangeMax: 15,
        restSeconds: 45,
        defaultWeightKg: 15,
        cue: 'Press knees gently outward with a 1-second pause; return slowly.',
        primaryMuscles: ['glutes'],
        secondaryMuscles: ['obliques'],
        bodyweightFallback: {
          name: 'Standing Side Leg Lifts',
          prescription: '2 × 15 · hold support',
          targetSets: 2,
          repRangeMin: 15,
          repRangeMax: 15,
          cue: 'Hold a chair or wall and lift leg smoothly to the side without leaning.',
        },
      },
      {
        id: 'lt-d2-e5',
        exerciseId: 'lt-cat-cow-stretch',
        name: 'Cat-Cow & Gentle Spinal Stretch',
        isMachine: false,
        prescription: '60s · fluid breathing',
        targetSets: 1,
        repRangeMin: 60,
        repRangeMax: 60,
        restSeconds: 45,
        defaultWeightKg: 0,
        cue: 'Inhale to soften belly and lift chest; exhale to gently round upper back.',
        primaryMuscles: ['back', 'abs'],
        secondaryMuscles: [],
      },
    ],
  },
  {
    dayNumber: 3,
    code: 'L3',
    title: 'Lower Body Tone (Zero Jumping)',
    shortTitle: 'Lower Tone',
    estimatedMinutes: 28,
    estimatedMet: 3.9,
    focusSummary:
      'Zero-impact bike spin and seated lower-body pin machines targeting quads, hamstrings, glutes, and calves.',
    exercises: [
      {
        id: 'lt-d3-e1',
        exerciseId: 'lt-stationary-bike',
        name: 'Stationary / Recumbent Bike (Easy Spin)',
        isMachine: true,
        prescription: '5 min · light resistance',
        targetSets: 1,
        repRangeMin: 5,
        repRangeMax: 5,
        restSeconds: 45,
        defaultWeightKg: 0,
        cue: 'Smooth cadence with minimal resistance to warm knees and hips.',
        primaryMuscles: ['quads', 'calves'],
        secondaryMuscles: ['hamstrings', 'glutes'],
        bodyweightFallback: {
          name: 'Slow Marching',
          prescription: '5 min · easy pace',
          targetSets: 1,
          repRangeMin: 5,
          repRangeMax: 5,
          cue: 'Steady, quiet steps in place with relaxed shoulders.',
        },
      },
      {
        id: 'lt-d3-e2',
        exerciseId: 'ex-leg-extension',
        name: 'Leg Extension Machine (Light)',
        isMachine: true,
        prescription: '2 × 12 · light pin',
        targetSets: 2,
        repRangeMin: 12,
        repRangeMax: 12,
        restSeconds: 60,
        defaultWeightKg: 12.5,
        cue: 'Extend knees smoothly without snapping; lower with calm control.',
        primaryMuscles: ['quads'],
        secondaryMuscles: [],
        bodyweightFallback: {
          name: 'Seated Leg Lifts',
          prescription: '2 × 12 · pause at top',
          targetSets: 2,
          repRangeMin: 12,
          repRangeMax: 12,
          cue: 'Sit tall on a chair and straighten one knee smoothly at a time.',
        },
      },
      {
        id: 'lt-d3-e3',
        exerciseId: 'ex-seated-leg-curl',
        name: 'Seated Leg Curl Machine (Light)',
        isMachine: true,
        prescription: '2 × 12 · light pin',
        targetSets: 2,
        repRangeMin: 12,
        repRangeMax: 12,
        restSeconds: 60,
        defaultWeightKg: 12.5,
        cue: 'Curl heels smoothly under the seat; keep hips steady against the backrest.',
        primaryMuscles: ['hamstrings'],
        secondaryMuscles: ['calves'],
        bodyweightFallback: {
          name: 'Glute Bridges',
          prescription: '2 × 12 · gentle squeeze',
          targetSets: 2,
          repRangeMin: 12,
          repRangeMax: 12,
          cue: 'Lie on back with knees bent, lift hips smoothly, pause 1s, and lower slowly.',
        },
      },
      {
        id: 'lt-d3-e4',
        exerciseId: 'lt-hip-adductor',
        name: 'Seated Hip Adductor Machine (Light)',
        isMachine: true,
        prescription: '2 × 15 · light pin',
        targetSets: 2,
        repRangeMin: 15,
        repRangeMax: 15,
        restSeconds: 45,
        defaultWeightKg: 15,
        cue: 'Set a comfortable starting width; squeeze pads smoothly together without rushing.',
        primaryMuscles: ['quads', 'glutes'],
        secondaryMuscles: ['hamstrings'],
        bodyweightFallback: {
          name: 'Side-Lying Inner Thigh Lifts',
          prescription: '2 × 15 · slow lift',
          targetSets: 2,
          repRangeMin: 15,
          repRangeMax: 15,
          cue: 'Lie on side, top foot resting comfortably, lift bottom leg smoothly.',
        },
      },
      {
        id: 'lt-d3-e5',
        exerciseId: 'ex-standing-calf-raise',
        name: 'Standing Calf Raises (Holding Support)',
        isMachine: false,
        prescription: '2 × 15 · slow tempo',
        targetSets: 2,
        repRangeMin: 15,
        repRangeMax: 15,
        restSeconds: 45,
        defaultWeightKg: 0,
        cue: 'Hold a rail or wall lightly, rise onto toes smoothly, lower slowly.',
        primaryMuscles: ['calves'],
        secondaryMuscles: [],
      },
      {
        id: 'lt-d3-e6',
        exerciseId: 'lt-lower-body-stretch',
        name: 'Gentle Hamstring & Quad Stretch',
        isMachine: false,
        prescription: '60s · calm hold',
        targetSets: 1,
        repRangeMin: 60,
        repRangeMax: 60,
        restSeconds: 45,
        defaultWeightKg: 0,
        cue: '30s light hamstring hinge + 30s supported quad stretch per side.',
        primaryMuscles: ['hamstrings', 'quads'],
        secondaryMuscles: ['calves'],
      },
    ],
  },
  {
    dayNumber: 4,
    code: 'L4',
    title: 'Recovery Mobility & Light Burn',
    shortTitle: 'Mobility & Burn',
    estimatedMinutes: 25,
    estimatedMet: 3.5,
    focusSummary:
      'Relaxed flat walk, feather-light cable posture openers, and restorative breathing to reset nervous system tone.',
    exercises: [
      {
        id: 'lt-d4-e1',
        exerciseId: 'lt-treadmill-flat-walk',
        name: 'Treadmill Casual Flat Walk',
        isMachine: true,
        prescription: '6 min · comfortable conversational pace',
        targetSets: 1,
        repRangeMin: 6,
        repRangeMax: 6,
        restSeconds: 45,
        defaultWeightKg: 0,
        cue: 'Zero incline, relaxed cadence where you can speak in full sentences easily.',
        primaryMuscles: ['quads', 'calves'],
        secondaryMuscles: ['glutes'],
        bodyweightFallback: {
          name: 'Easy Indoor Walk',
          prescription: '6 min · relaxed stride',
          targetSets: 1,
          repRangeMin: 6,
          repRangeMax: 6,
          cue: 'Casual room-to-room walk with loose arms and easy breathing.',
        },
      },
      {
        id: 'lt-d4-e2',
        exerciseId: 'ex-cable-fly-high-low',
        name: 'Assisted Chest/Shoulder Opener (Light Cable Fly or Pec Deck)',
        isMachine: true,
        prescription: '2 × 12 · minimal pin',
        targetSets: 2,
        repRangeMin: 12,
        repRangeMax: 12,
        restSeconds: 45,
        defaultWeightKg: 5,
        cue: 'Use minimal weight to gently open the chest and mobilize shoulders without strain.',
        primaryMuscles: ['chest', 'front_delts'],
        secondaryMuscles: [],
        bodyweightFallback: {
          name: 'Shoulder Rolls & Chest Opener',
          prescription: '2 × 12 · slow sweeps',
          targetSets: 2,
          repRangeMin: 12,
          repRangeMax: 12,
          cue: 'Roll shoulders back smoothly and open arms wide on each inhale.',
        },
      },
      {
        id: 'lt-d4-e3',
        exerciseId: 'ex-face-pull',
        name: 'Face Pulls / Rope Pull (Light Cable)',
        isMachine: true,
        prescription: '2 × 12 · light cable',
        targetSets: 2,
        repRangeMin: 12,
        repRangeMax: 12,
        restSeconds: 45,
        defaultWeightKg: 7.5,
        cue: 'Draw rope gently toward forehead with thumbs back; feel upper back awaken.',
        primaryMuscles: ['rear_delts', 'back'],
        secondaryMuscles: ['lateral_delts'],
        bodyweightFallback: {
          name: 'Wall Angels',
          prescription: '2 × 12 · smooth glide',
          targetSets: 2,
          repRangeMin: 12,
          repRangeMax: 12,
          cue: 'Stand with back near wall and glide arms slowly overhead and down.',
        },
      },
      {
        id: 'lt-d4-e4',
        exerciseId: 'lt-figure4-box-breathing',
        name: 'Supine Figure-4 Stretch & Deep Box Breathing',
        isMachine: false,
        prescription: '2 min · 4s in · 4s hold · 4s out',
        targetSets: 1,
        repRangeMin: 2,
        repRangeMax: 2,
        restSeconds: 45,
        defaultWeightKg: 0,
        cue: 'Cross ankle over opposite knee to ease glutes, pairing with slow box breathing.',
        primaryMuscles: ['glutes', 'hamstrings'],
        secondaryMuscles: ['back'],
      },
    ],
  },
];

const LIGHT_TONE_EXERCISE_LOOKUP = new Map<string, LightToneExercise>();
FEMALE_LIGHT_TONE_DAYS.forEach((d) => {
  d.exercises.forEach((ex) => {
    LIGHT_TONE_EXERCISE_LOOKUP.set(ex.id, ex);
  });
});

export function getLightToneExerciseByConfigId(configId: string): LightToneExercise | undefined {
  return LIGHT_TONE_EXERCISE_LOOKUP.get(configId);
}

/**
 * Lightweight Exercise descriptors so Front & Rear muscle maps illuminate accurately
 * during Light Tone & Burn sessions without mutating IndexedDB EXERCISE_LIBRARY.
 */
export const LIGHT_TONE_EXERCISE_DESCRIPTORS: Exercise[] = FEMALE_LIGHT_TONE_DAYS.flatMap((d) =>
  d.exercises.map((item) => ({
    id: item.exerciseId,
    version: 1,
    updatedAt: '2026-12-24T00:00:00.000Z',
    name: item.name,
    primaryMuscles: item.primaryMuscles,
    secondaryMuscles: item.secondaryMuscles,
    equipment: item.isMachine ? 'Machine' : 'Bodyweight',
    cues: [item.cue],
    substitutions: [],
    isCompound: item.primaryMuscles.length > 1,
    elbowFriendly: true,
  }))
);
