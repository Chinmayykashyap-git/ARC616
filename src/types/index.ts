export type MuscleGroup =
  | 'chest'
  | 'front_delts'
  | 'lateral_delts'
  | 'rear_delts'
  | 'biceps'
  | 'brachialis'
  | 'triceps'
  | 'forearms'
  | 'abs'
  | 'obliques'
  | 'quads'
  | 'hamstrings'
  | 'glutes'
  | 'calves'
  | 'back';

export type EquipmentType =
  | 'Barbell'
  | 'Dumbbell'
  | 'Cable'
  | 'Machine'
  | 'Bodyweight'
  | 'EZ Bar'
  | 'Kettlebell'
  | 'Cardio';

export type SyncTableName =
  | 'USER_PROFILE'
  | 'WORKOUT_HISTORY'
  | 'EXERCISE_LIBRARY'
  | 'WORKOUT_SETS'
  | 'ROUTINES'
  | 'PERSONAL_RECORDS'
  | 'BODY_METRICS'
  | 'BODY_MEASUREMENTS'
  | 'PROGRESS_PHOTOS'
  | 'RECOVERY_LOG'
  | 'SYNC_LOG'
  | 'VITAL_PROFILES'
  | 'VITAL_ENTRIES';

export interface SyncEntity {
  id: string;
  version: number;
  updatedAt: string;
  deleted?: boolean;
}

export interface DietMeal {
  id: string;
  name: string;
  items: string;
  calories: number;
  proteinGrams: number;
  carbsGrams: number;
  fatGrams: number;
}

export interface DietSwapOption {
  id: string;
  label: string;
  description: string;
  proteinDelta: number;
  calorieDelta: number;
  enabled: boolean;
}

export type ActivityLevel = 'sedentary' | 'light' | 'moderate' | 'high';

export interface UserProfile extends SyncEntity {
  athleteName: string;
  avatarInitials?: string;
  avatarDataUrl?: string;
  onboardingCompleted: boolean;
  age?: number;
  sex?: 'Male' | 'Female';
  activityLevel?: ActivityLevel;
  heightCm: number;
  startingWeightKg: number;
  targetWeightKg: number;
  startDate: string; // YYYY-MM-DD
  targetDate: string; // YYYY-MM-DD
  dailyCalorieTarget: number;
  useCustomCalorieTarget?: boolean;
  autoAdjustCalories: boolean;
  proteinTargetMin: number;
  proteinTargetMax: number;
  dailyStepGoal?: number;
  weekdayStepTarget: number;
  weekendStepTarget: number;
  stepModeOverride: 'auto' | 'weekday' | 'weekend';
  plateauStepBonus: number;
  currentCycleNumber: number;
  currentCycleDay: number; // 1..8
  barbellWeightKg: number;
  defaultUnit: 'kg' | 'lb';
  dietTemplate: DietMeal[];
  dietSwaps: DietSwapOption[];
  appsScriptUrl: string;
  appsScriptToken: string;
}

export interface Exercise extends SyncEntity {
  name: string;
  primaryMuscles: MuscleGroup[];
  secondaryMuscles: MuscleGroup[];
  equipment: EquipmentType;
  armSpecializationTag?: 'triceps_long' | 'triceps_lateral' | 'biceps_peak' | 'biceps_thickness' | 'brachialis' | 'forearms' | 'lateral_delts' | null;
  cues: string[];
  substitutions: string[]; // exercise IDs
  isCustom?: boolean;
  isCompound: boolean;
  elbowFriendly: boolean;
}

export interface RoutineExerciseConfig {
  id: string;
  exerciseId: string;
  targetSets: number;
  repRangeMin: number;
  repRangeMax: number;
  restSeconds: number;
  rpeTarget: number;
  rirTarget: number;
  progressionRule: string;
  notes?: string;
}

export interface RoutineDay extends SyncEntity {
  dayNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  code: string; // e.g., "D1"
  title: string;
  shortTitle: string;
  category: 'strength' | 'arm_priority' | 'posterior' | 'active_recovery' | 'complete_recovery';
  focusSummary: string;
  colorHex: string;
  exercises: RoutineExerciseConfig[];
  recoveryChecklist?: string[];
  estimatedMinutes: number;
}

export type SetType = 'working' | 'warmup' | 'dropset' | 'failure';

export interface WorkoutSet extends SyncEntity {
  workoutId: string;
  exerciseId: string;
  exerciseName: string;
  setNumber: number;
  weightKg: number;
  reps: number;
  rpe: number;
  rir: number;
  setType: SetType;
  completed: boolean;
  isPR?: boolean;
  estimated1RM: number;
  volumeKg: number;
  completedAt?: string;
  notes?: string;
}

export interface WorkoutSession extends SyncEntity {
  cycleNumber: number;
  dayNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  routineTitle: string;
  startedAt: string;
  completedAt: string;
  durationMinutes: number;
  totalVolumeKg: number;
  totalHardSets: number;
  averageRpe: number;
  prCount: number;
  exerciseCount: number;
  readinessAtStart?: number;
  notes?: string;
  isRecoverySession?: boolean;
  stepsCompleted?: number;
}

export interface ActiveWorkoutExercise {
  configId: string;
  exerciseId: string;
  exerciseName: string;
  targetSets: number;
  repRangeMin: number;
  repRangeMax: number;
  restSeconds: number;
  rpeTarget: number;
  rirTarget: number;
  progressionRule: string;
  sets: WorkoutSet[];
  isLightMachine?: boolean;
  prescription?: string;
  bodyweightFallback?: {
    name: string;
    prescription: string;
    targetSets: number;
    repRangeMin: number;
    repRangeMax: number;
    cue: string;
  };
  usingBodyweightFallback?: boolean;
  originalMachineName?: string;
  originalPrescription?: string;
  originalDefaultWeightKg?: number;
}

export interface ActiveWorkoutState {
  workoutId: string;
  cycleNumber: number;
  dayNumber: 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;
  routineTitle: string;
  startedAt: string;
  exercises: ActiveWorkoutExercise[];
  notes: string;
  isRecoverySession: boolean;
  recoveryChecksDone: string[];
  programMode?: 'arc616' | 'light_tone';
  pacingReminder?: string;
}

export interface PersonalRecord extends SyncEntity {
  exerciseId: string;
  exerciseName: string;
  weightKg: number;
  reps: number;
  estimated1RM: number;
  volumeKg: number;
  achievedAt: string;
  workoutId: string;
  cycleNumber: number;
}

export type DayVerdictLabel =
  | 'Locked In'
  | 'Solid Day'
  | 'Recovery Debt'
  | 'Partial Log'
  | 'Reset Tomorrow';

export interface DayVerdict {
  label: DayVerdictLabel;
  score: number; // 0..100
  summary: string;
}

export interface LoggedMeal {
  id: string;
  mealNumber: number; // 1, 2, 3... auto-numbered & re-indexed on delete
  name: string;       // e.g. "2 Aloo Paratha + Curd" or "Meal 1"
  calories: number;
  protein: number;
  carbs: number;
  fat: number;
  loggedAt: string;   // ISO timestamp
}

export interface BodyMetric extends SyncEntity {
  date: string; // YYYY-MM-DD
  weightKg: number;
  waistCm?: number;
  chestCm?: number;
  armsCm?: number;
  thighsCm?: number;
  calvesCm?: number;
  bodyFatPct?: number;
  caloriesConsumed?: number;
  proteinGrams?: number;
  carbsG?: number;
  fatsG?: number;
  meals?: LoggedMeal[];
  steps?: number;
  stepsSource?: 'health_connect' | 'manual';
  stepsUpdatedAt?: string;
  sleepStart?: string; // 24h "HH:mm"
  sleepEnd?: string; // 24h "HH:mm"
  sleepMinutes?: number;
  verdict?: DayVerdict;
  nightLoggedAt?: string;
  notes?: string;
}

export interface BodyMeasurement extends SyncEntity {
  date: string; // YYYY-MM-DD
  waistCm?: number;
  chestCm?: number;
  armsCm?: number;
  thighsCm?: number;
  hipsCm?: number;
  notes?: string;
}

export type PhotoTag = 'Front' | 'Side' | 'Back';

/**
 * 100% Local-only private progress photo stored strictly in IndexedDB `progressPhotos`.
 * Never synced to Supabase or any external server.
 */
export interface LocalProgressPhoto {
  id: string;
  date: string; // YYYY-MM-DD
  weightKg?: number;
  tag: PhotoTag;
  note?: string;
  dataUrl: string; // Compressed JPEG (max 1080px wide, quality 0.8)
  createdAt: string;
}

export interface ProgressPhoto extends SyncEntity {
  date: string;
  pose: 'front' | 'side' | 'back' | 'arms_double_bicep';
  weightKg?: number;
  driveFileId: string;
  driveUrl: string;
  notes?: string;
}

export interface RecoveryEntry extends SyncEntity {
  date: string;
  sleepHours: number;
  soreness: number; // 1 (fresh) to 10 (severe)
  fatigue: number; // 1 (low) to 10 (exhausted)
  stress: number; // 1 (calm) to 10 (high)
  motivation: number; // 1 to 10
  elbowJointComfort: number; // 1 (painful) to 10 (bulletproof)
  readinessScore: number; // 0..100 computed
  steps: number;
  proteinGrams: number;
  caloriesKcal: number;
  painOrSymptoms: boolean;
  symptomNotes?: string;
  deloadRecommended: boolean;
}

export interface SyncLogEntry extends SyncEntity {
  syncedAt: string;
  direction: 'push' | 'pull' | 'full_restore';
  recordsPushed: number;
  recordsPulled: number;
  conflictsDetected: number;
  status: 'success' | 'partial' | 'error';
  message: string;
}

export interface SyncQueueItem {
  queueId: string;
  table: SyncTableName;
  recordId: string;
  operation: 'upsert' | 'delete';
  payload: SyncEntity;
  enqueuedAt: string;
  retryCount: number;
  lastError?: string;
  nextRetryAt?: string;
}

export interface SyncConflict {
  id: string;
  table: SyncTableName;
  recordId: string;
  localRecord: SyncEntity;
  remoteRecord: SyncEntity;
  detectedAt: string;
}

export type SyncStatus = 'ONLINE' | 'OFFLINE (LOCAL)' | 'SYNCING' | 'SYNCED' | 'SYNC ERROR';

export type NavTab = 'home' | 'train' | 'arc616' | 'analytics' | 'more';

export interface VitalProfile extends SyncEntity {
  name: string;         // e.g. "Me", "Dad", "Mom"
  age: number;
  weightKg: number;
  gender: 'male' | 'female' | 'other';
  isSelf?: boolean;     // "Me" reads defaults from main profile once on creation, never mutating it back
  createdAt: string;
}

export type SugarReadingType = 'fasting' | 'pp_2hr' | 'pp_1hr' | 'random';
export type SweetsFrequency = 'none' | '1-2' | '3-4' | 'daily';

export interface VitalEntry extends SyncEntity {
  profileId: string;
  recordedAt: string;   // ISO timestamp
  sugarMgDl?: number;
  sugarType?: SugarReadingType;
  systolic?: number;    // mmHg
  diastolic?: number;   // mmHg
  pulseBpm?: number;
  sweetsWeek?: SweetsFrequency; // sweets, halwa, kheer, mithai this week
  notes?: string;
  verdictSummary: string;
}

export type SecondaryView =
  | null
  | 'anatomy'
  | 'armoury'
  | 'meals'
  | 'vitals'
  | 'photos'
  | 'measurements'
  | 'recovery'
  | 'profile'
  | 'plates';
