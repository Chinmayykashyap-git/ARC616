import {
  ActiveWorkoutState,
  BodyMeasurement,
  BodyMetric,
  Exercise,
  LocalProgressPhoto,
  PersonalRecord,
  ProgressPhoto,
  RecoveryEntry,
  RoutineDay,
  SyncConflict,
  SyncEntity,
  SyncLogEntry,
  SyncQueueItem,
  SyncTableName,
  UserProfile,
  VitalEntry,
  VitalProfile,
  WorkoutSession,
  WorkoutSet,
} from '../types';
import { generateUUID, getDB } from './database';
import { SEED_EXERCISES } from '../data/exerciseLibrary';
import { SEED_ARC616_ROUTINES } from '../data/arc616Program';
import {
  isPersonalPplUser,
  PERSONAL_PPL_EXTRA_EXERCISES,
  PERSONAL_PPL_ROUTINES,
  PERSONAL_PPL_TEMPLATE_KEY,
} from '../data/personalPplProgram';
import { calculateEpley1RM } from '../services/calculations';

export interface HydratedState {
  profile: UserProfile | null;
  needsOnboarding: boolean;
  exercises: Exercise[];
  routines: RoutineDay[];
  workouts: WorkoutSession[];
  sets: WorkoutSet[];
  personalRecords: PersonalRecord[];
  bodyMetrics: BodyMetric[];
  bodyMeasurements: BodyMeasurement[];
  progressPhotos: ProgressPhoto[];
  localProgressPhotos: LocalProgressPhoto[];
  recoveryLog: RecoveryEntry[];
  vitalProfiles: VitalProfile[];
  vitalEntries: VitalEntry[];
  syncLog: SyncLogEntry[];
  syncQueue: SyncQueueItem[];
  syncConflicts: SyncConflict[];
  activeWorkout: ActiveWorkoutState | null;
}

async function enqueueSync(
  table: SyncTableName,
  record: SyncEntity,
  operation: 'upsert' | 'delete' = 'upsert'
): Promise<void> {
  const db = await getDB();
  const existingQueue = await db.getAll('sync_queue');
  const existing = existingQueue.find((q) => q.table === table && q.recordId === record.id);
  const item: SyncQueueItem = {
    queueId: existing ? existing.queueId : generateUUID(),
    table,
    recordId: record.id,
    operation,
    payload: record,
    enqueuedAt: new Date().toISOString(),
    retryCount: 0,
  };
  await db.put('sync_queue', item);
}

/**
 * Seeds ONLY the generic 48-exercise armoury and ARC 616 8-day routine templates.
 * USER_PROFILE and BODY_METRICS remain intentionally blank until the user completes onboarding.
 */
export async function seedIfNeeded(): Promise<void> {
  const db = await getDB();

  const exerciseCount = await db.count('EXERCISE_LIBRARY');
  if (exerciseCount === 0) {
    const tx = db.transaction('EXERCISE_LIBRARY', 'readwrite');
    for (const ex of SEED_EXERCISES) {
      await tx.store.put(ex);
    }
    await tx.done;
  }

  const routineCount = await db.count('ROUTINES');
  if (routineCount === 0) {
    const tx = db.transaction('ROUTINES', 'readwrite');
    for (const r of SEED_ARC616_ROUTINES) {
      await tx.store.put(r);
    }
    await tx.done;
  }
}

/**
 * Strictly email-gated workout plan resolver:
 * - For wrkchinmay@gmail.com: ensures the 8-day 3-1-3-1 "Lethal Shredded Bull" PPL split
 *   and its extra exercises are persisted in IndexedDB & queued for sync, while keeping
 *   all historical sets, workouts, and PRs untouched.
 * - For all other users: leaves existing default/custom routines untouched (and reverts
 *   local routines back to default if wrkchinmay@gmail.com previously signed out on this device).
 */
export async function syncProgramTemplateForEmail(email?: string | null): Promise<boolean> {
  await seedIfNeeded();
  const db = await getDB();
  const isPersonal = isPersonalPplUser(email);
  const meta = await db.get('app_meta', 'activeProgramTemplate');
  const activeTemplate = meta?.value || '';

  if (isPersonal) {
    let changed = false;

    // 1. Merge any missing personal exercises into EXERCISE_LIBRARY without altering existing entries
    for (const extraEx of PERSONAL_PPL_EXTRA_EXERCISES) {
      const existingEx = await db.get('EXERCISE_LIBRARY', extraEx.id);
      if (!existingEx || existingEx.deleted) {
        const record: Exercise = {
          ...extraEx,
          deleted: false,
          version: (existingEx?.version || 0) + 1,
          updatedAt: new Date().toISOString(),
        };
        await db.put('EXERCISE_LIBRARY', record);
        await enqueueSync('EXERCISE_LIBRARY', record, 'upsert');
        changed = true;
      }
    }

    // 2. Apply the 8-day 3-1-3-1 PPL plan if not yet applied or if old default Day 1 was restored
    const existingDay1 = await db.get('ROUTINES', 'arc616-day-1');
    const isStillDefaultDay1 = existingDay1?.title === 'Chest + Triceps';
    if (activeTemplate !== PERSONAL_PPL_TEMPLATE_KEY || isStillDefaultDay1) {
      const now = new Date().toISOString();
      for (const r of PERSONAL_PPL_ROUTINES) {
        const existing = await db.get('ROUTINES', r.id);
        const updated: RoutineDay = {
          ...r,
          deleted: false,
          version: Math.max((existing?.version || 0) + 1, 2),
          updatedAt: now,
        };
        await db.put('ROUTINES', updated);
        await enqueueSync('ROUTINES', updated, 'upsert');
      }
      await db.put('app_meta', { key: 'activeProgramTemplate', value: PERSONAL_PPL_TEMPLATE_KEY });
      changed = true;
    }

    return changed;
  }

  // Non-matching user: only revert if this device previously held the gated personal template
  const currentRoutines = await db.getAll('ROUTINES');
  const hasGatedRoutine = currentRoutines.some((r) =>
    r.exercises.some((ex) => ex.id.startsWith('lsb-'))
  );

  if (activeTemplate === PERSONAL_PPL_TEMPLATE_KEY || hasGatedRoutine) {
    const tx = db.transaction('ROUTINES', 'readwrite');
    for (const r of SEED_ARC616_ROUTINES) {
      await tx.store.put(r);
    }
    await tx.done;
    await db.delete('app_meta', 'activeProgramTemplate');
    return true;
  }

  return false;
}

export async function loadAllLocalData(): Promise<HydratedState> {
  await seedIfNeeded();
  const db = await getDB();

  const [
    profiles,
    exercises,
    routines,
    workouts,
    sets,
    personalRecords,
    bodyMetrics,
    bodyMeasurements,
    progressPhotos,
    localProgressPhotos,
    recoveryLog,
    vitalProfiles,
    vitalEntries,
    syncLog,
    syncQueue,
    syncConflicts,
    activeWorkouts,
  ] = await Promise.all([
    db.getAll('USER_PROFILE'),
    db.getAll('EXERCISE_LIBRARY'),
    db.getAll('ROUTINES'),
    db.getAll('WORKOUT_HISTORY'),
    db.getAll('WORKOUT_SETS'),
    db.getAll('PERSONAL_RECORDS'),
    db.getAll('BODY_METRICS'),
    db.getAll('BODY_MEASUREMENTS'),
    db.getAll('PROGRESS_PHOTOS'),
    db.getAll('progressPhotos'),
    db.getAll('RECOVERY_LOG'),
    db.getAll('VITAL_PROFILES'),
    db.getAll('VITAL_ENTRIES'),
    db.getAll('SYNC_LOG'),
    db.getAll('sync_queue'),
    db.getAll('sync_conflicts'),
    db.getAll('active_workout'),
  ]);

  const activeProfile = profiles.find((p) => !p.deleted) || null;
  const needsOnboarding = !activeProfile || !activeProfile.onboardingCompleted || !activeProfile.athleteName.trim();

  return {
    profile: activeProfile,
    needsOnboarding,
    exercises: exercises.filter((e) => !e.deleted).sort((a, b) => a.name.localeCompare(b.name)),
    routines: routines.filter((r) => !r.deleted).sort((a, b) => a.dayNumber - b.dayNumber),
    workouts: workouts
      .filter((w) => !w.deleted)
      .sort((a, b) => (b.completedAt || b.startedAt).localeCompare(a.completedAt || a.startedAt)),
    sets: sets.filter((s) => !s.deleted),
    personalRecords: personalRecords
      .filter((p) => !p.deleted)
      .sort((a, b) => b.achievedAt.localeCompare(a.achievedAt)),
    bodyMetrics: bodyMetrics
      .filter((m) => !m.deleted)
      .sort((a, b) => a.date.localeCompare(b.date)),
    bodyMeasurements: bodyMeasurements
      .filter((m) => !m.deleted)
      .sort((a, b) => b.date.localeCompare(a.date)),
    progressPhotos: progressPhotos
      .filter((p) => !p.deleted)
      .sort((a, b) => b.date.localeCompare(a.date)),
    localProgressPhotos: localProgressPhotos.sort((a, b) => {
      const dateCmp = b.date.localeCompare(a.date);
      return dateCmp !== 0 ? dateCmp : b.createdAt.localeCompare(a.createdAt);
    }),
    recoveryLog: recoveryLog
      .filter((r) => !r.deleted)
      .sort((a, b) => a.date.localeCompare(b.date)),
    vitalProfiles: vitalProfiles
      .filter((vp) => !vp.deleted)
      .sort((a, b) => {
        if (a.isSelf && !b.isSelf) return -1;
        if (!a.isSelf && b.isSelf) return 1;
        return a.createdAt.localeCompare(b.createdAt);
      }),
    vitalEntries: vitalEntries
      .filter((ve) => !ve.deleted)
      .sort((a, b) => b.recordedAt.localeCompare(a.recordedAt)),
    syncLog: syncLog.sort((a, b) => b.syncedAt.localeCompare(a.syncedAt)).slice(0, 40),
    syncQueue,
    syncConflicts,
    activeWorkout: activeWorkouts[0] || null,
  };
}

export async function saveProfile(profile: UserProfile): Promise<UserProfile> {
  const db = await getDB();
  const updated: UserProfile = {
    ...profile,
    version: (profile.version || 0) + 1,
    updatedAt: new Date().toISOString(),
  };
  await db.put('USER_PROFILE', updated);
  await enqueueSync('USER_PROFILE', updated, 'upsert');
  return updated;
}

export async function completeOnboardingProfile(profile: UserProfile): Promise<UserProfile> {
  const db = await getDB();
  // Ensure clean single primary profile record
  await db.clear('USER_PROFILE');
  const saved = await saveProfile({ ...profile, onboardingCompleted: true });

  // Seed Day-0 body metric from the user's own onboarding current weight
  if (saved.startingWeightKg > 0) {
    await upsertDailyBodyMetric(saved.startDate, {
      weightKg: saved.startingWeightKg,
      notes: 'Starting weight logged during onboarding',
    });
  }
  return saved;
}

export async function resetAllAppData(): Promise<void> {
  const db = await getDB();
  const stores = [
    'USER_PROFILE',
    'WORKOUT_HISTORY',
    'EXERCISE_LIBRARY',
    'WORKOUT_SETS',
    'ROUTINES',
    'PERSONAL_RECORDS',
    'BODY_METRICS',
    'BODY_MEASUREMENTS',
    'PROGRESS_PHOTOS',
    'progressPhotos',
    'RECOVERY_LOG',
    'VITAL_PROFILES',
    'VITAL_ENTRIES',
    'SYNC_LOG',
    'sync_queue',
    'sync_conflicts',
    'active_workout',
    'app_meta',
  ] as const;

  for (const s of stores) {
    await db.clear(s);
  }
  await seedIfNeeded();
}

export async function saveExercise(exercise: Exercise): Promise<Exercise> {
  const db = await getDB();
  const updated: Exercise = {
    ...exercise,
    id: exercise.id || generateUUID(),
    version: (exercise.version || 0) + 1,
    updatedAt: new Date().toISOString(),
  };
  await db.put('EXERCISE_LIBRARY', updated);
  await enqueueSync('EXERCISE_LIBRARY', updated, 'upsert');
  return updated;
}

export async function saveRoutineDay(routine: RoutineDay): Promise<RoutineDay> {
  const db = await getDB();
  const updated: RoutineDay = {
    ...routine,
    version: (routine.version || 0) + 1,
    updatedAt: new Date().toISOString(),
  };
  await db.put('ROUTINES', updated);
  await enqueueSync('ROUTINES', updated, 'upsert');
  return updated;
}

export async function persistActiveWorkout(active: ActiveWorkoutState | null): Promise<void> {
  const db = await getDB();
  await db.clear('active_workout');
  if (active) {
    await db.put('active_workout', active);
  }
}

export async function commitCompletedWorkout(
  active: ActiveWorkoutState,
  profile: UserProfile,
  existingPRs: PersonalRecord[],
  latestReadiness?: number,
  stepsCompleted?: number
): Promise<{
  session: WorkoutSession;
  savedSets: WorkoutSet[];
  newPRs: PersonalRecord[];
  updatedProfile: UserProfile;
}> {
  const db = await getDB();
  const now = new Date().toISOString();
  const durationMinutes = Math.max(
    1,
    Math.round((new Date(now).getTime() - new Date(active.startedAt).getTime()) / 60000)
  );

  const allSets: WorkoutSet[] = [];
  const prBestByExercise = new Map<string, PersonalRecord>();
  existingPRs.forEach((pr) => {
    const cur = prBestByExercise.get(pr.exerciseId);
    if (!cur || pr.estimated1RM > cur.estimated1RM) {
      prBestByExercise.set(pr.exerciseId, pr);
    }
  });

  const newPRs: PersonalRecord[] = [];
  let totalVolumeKg = 0;
  let totalHardSets = 0;
  let rpeSum = 0;
  let rpeCount = 0;

  for (const ex of active.exercises) {
    for (const s of ex.sets) {
      if (!s.completed) continue;
      const e1rm = calculateEpley1RM(s.weightKg, s.reps);
      const vol = Math.round(s.weightKg * s.reps * 10) / 10;
      let isPR = false;

      if (s.setType !== 'warmup' && s.weightKg > 0 && s.reps > 0) {
        totalVolumeKg += vol;
        totalHardSets += 1;
        if (s.rpe > 0) {
          rpeSum += s.rpe;
          rpeCount += 1;
        }

        const prevBest = prBestByExercise.get(ex.exerciseId);
        if (!prevBest || e1rm > prevBest.estimated1RM) {
          isPR = true;
          const prRecord: PersonalRecord = {
            id: generateUUID(),
            version: 1,
            updatedAt: now,
            exerciseId: ex.exerciseId,
            exerciseName: ex.exerciseName,
            weightKg: s.weightKg,
            reps: s.reps,
            estimated1RM: e1rm,
            volumeKg: vol,
            achievedAt: now,
            workoutId: active.workoutId,
            cycleNumber: active.cycleNumber,
          };
          prBestByExercise.set(ex.exerciseId, prRecord);
          const idx = newPRs.findIndex((p) => p.exerciseId === ex.exerciseId);
          if (idx >= 0) newPRs[idx] = prRecord;
          else newPRs.push(prRecord);
        }
      }

      const finalSet: WorkoutSet = {
        ...s,
        workoutId: active.workoutId,
        exerciseId: ex.exerciseId,
        exerciseName: ex.exerciseName,
        estimated1RM: e1rm,
        volumeKg: vol,
        isPR,
        version: (s.version || 0) + 1,
        updatedAt: now,
        completedAt: s.completedAt || now,
      };
      allSets.push(finalSet);
    }
  }

  const session: WorkoutSession = {
    id: active.workoutId,
    version: 1,
    updatedAt: now,
    cycleNumber: active.cycleNumber,
    dayNumber: active.dayNumber,
    routineTitle: active.routineTitle,
    startedAt: active.startedAt,
    completedAt: now,
    durationMinutes,
    totalVolumeKg: Math.round(totalVolumeKg),
    totalHardSets,
    averageRpe: rpeCount > 0 ? Math.round((rpeSum / rpeCount) * 10) / 10 : 0,
    prCount: newPRs.length,
    exerciseCount: active.exercises.length,
    readinessAtStart: latestReadiness,
    notes: active.notes,
    isRecoverySession: active.isRecoverySession,
    stepsCompleted,
  };

  await db.put('WORKOUT_HISTORY', session);
  await enqueueSync('WORKOUT_HISTORY', session, 'upsert');

  for (const s of allSets) {
    await db.put('WORKOUT_SETS', s);
    await enqueueSync('WORKOUT_SETS', s, 'upsert');
  }

  for (const pr of newPRs) {
    await db.put('PERSONAL_RECORDS', pr);
    await enqueueSync('PERSONAL_RECORDS', pr, 'upsert');
  }

  let nextDay = profile.currentCycleDay;
  let nextCycle = profile.currentCycleNumber;
  if (active.dayNumber === profile.currentCycleDay) {
    if (profile.currentCycleDay >= 8) {
      nextDay = 1;
      nextCycle = profile.currentCycleNumber + 1;
    } else {
      nextDay = profile.currentCycleDay + 1;
    }
  }

  const updatedProfile = await saveProfile({
    ...profile,
    currentCycleDay: nextDay,
    currentCycleNumber: nextCycle,
  });

  await db.clear('active_workout');

  return { session, savedSets: allSets, newPRs, updatedProfile };
}

export async function deleteWorkoutSession(workoutId: string): Promise<void> {
  const db = await getDB();
  const workout = await db.get('WORKOUT_HISTORY', workoutId);
  if (workout) {
    const tombstone: WorkoutSession = {
      ...workout,
      deleted: true,
      version: (workout.version || 0) + 1,
      updatedAt: new Date().toISOString(),
    };
    await db.put('WORKOUT_HISTORY', tombstone);
    await enqueueSync('WORKOUT_HISTORY', tombstone, 'delete');
  }

  const allSets = await db.getAllFromIndex('WORKOUT_SETS', 'by-workout', workoutId);
  for (const s of allSets) {
    const t: WorkoutSet = {
      ...s,
      deleted: true,
      version: (s.version || 0) + 1,
      updatedAt: new Date().toISOString(),
    };
    await db.put('WORKOUT_SETS', t);
    await enqueueSync('WORKOUT_SETS', t, 'delete');
  }
}

/**
 * Date-keyed upsert for BODY_METRICS so editing a calendar date NEVER creates duplicate records.
 */
export async function upsertDailyBodyMetric(
  date: string,
  patch: Partial<Omit<BodyMetric, 'id' | 'version' | 'updatedAt' | 'date'>>
): Promise<BodyMetric> {
  const db = await getDB();
  const now = new Date().toISOString();
  const existingForDate = (await db.getAllFromIndex('BODY_METRICS', 'by-date', date)).find((m) => !m.deleted);

  const merged: BodyMetric = {
    id: existingForDate?.id || `metric-date-${date}`,
    version: (existingForDate?.version || 0) + 1,
    updatedAt: now,
    deleted: false,
    date,
    weightKg: patch.weightKg !== undefined ? patch.weightKg : existingForDate?.weightKg ?? 0,
    waistCm: patch.waistCm !== undefined ? patch.waistCm : existingForDate?.waistCm,
    chestCm: patch.chestCm !== undefined ? patch.chestCm : existingForDate?.chestCm,
    armsCm: patch.armsCm !== undefined ? patch.armsCm : existingForDate?.armsCm,
    thighsCm: patch.thighsCm !== undefined ? patch.thighsCm : existingForDate?.thighsCm,
    calvesCm: patch.calvesCm !== undefined ? patch.calvesCm : existingForDate?.calvesCm,
    bodyFatPct: patch.bodyFatPct !== undefined ? patch.bodyFatPct : existingForDate?.bodyFatPct,
    caloriesConsumed:
      patch.caloriesConsumed !== undefined ? patch.caloriesConsumed : existingForDate?.caloriesConsumed,
    proteinGrams: patch.proteinGrams !== undefined ? patch.proteinGrams : existingForDate?.proteinGrams,
    carbsG: patch.carbsG !== undefined ? patch.carbsG : existingForDate?.carbsG,
    fatsG: patch.fatsG !== undefined ? patch.fatsG : existingForDate?.fatsG,
    meals: patch.meals !== undefined ? patch.meals : existingForDate?.meals,
    steps: patch.steps !== undefined ? patch.steps : existingForDate?.steps,
    stepsSource: patch.stepsSource !== undefined ? patch.stepsSource : existingForDate?.stepsSource,
    stepsUpdatedAt:
      patch.stepsUpdatedAt !== undefined ? patch.stepsUpdatedAt : existingForDate?.stepsUpdatedAt,
    sleepStart: patch.sleepStart !== undefined ? patch.sleepStart : existingForDate?.sleepStart,
    sleepEnd: patch.sleepEnd !== undefined ? patch.sleepEnd : existingForDate?.sleepEnd,
    sleepMinutes: patch.sleepMinutes !== undefined ? patch.sleepMinutes : existingForDate?.sleepMinutes,
    verdict: patch.verdict !== undefined ? patch.verdict : existingForDate?.verdict,
    nightLoggedAt: patch.nightLoggedAt !== undefined ? patch.nightLoggedAt : existingForDate?.nightLoggedAt,
    notes: patch.notes !== undefined ? patch.notes : existingForDate?.notes,
  };

  await db.put('BODY_METRICS', merged);
  await enqueueSync('BODY_METRICS', merged, 'upsert');
  return merged;
}

export async function saveBodyMetric(
  metric: Omit<BodyMetric, 'id' | 'version' | 'updatedAt'> & { id?: string; version?: number }
): Promise<BodyMetric> {
  return upsertDailyBodyMetric(metric.date, metric);
}

export async function deleteBodyMetric(id: string): Promise<void> {
  const db = await getDB();
  const existing = await db.get('BODY_METRICS', id);
  if (!existing) return;
  const tombstone: BodyMetric = {
    ...existing,
    deleted: true,
    version: (existing.version || 0) + 1,
    updatedAt: new Date().toISOString(),
  };
  await db.put('BODY_METRICS', tombstone);
  await enqueueSync('BODY_METRICS', tombstone, 'delete');
}

export async function saveRecoveryEntry(
  entry: Omit<RecoveryEntry, 'id' | 'version' | 'updatedAt'> & { id?: string; version?: number }
): Promise<RecoveryEntry> {
  const db = await getDB();
  const now = new Date().toISOString();
  const existing = entry.id
    ? await db.get('RECOVERY_LOG', entry.id)
    : (await db.getAllFromIndex('RECOVERY_LOG', 'by-date', entry.date)).find((r) => !r.deleted);
  const record: RecoveryEntry = {
    ...entry,
    id: existing?.id || entry.id || `recovery-date-${entry.date}`,
    version: (existing?.version || entry.version || 0) + 1,
    updatedAt: now,
  };
  await db.put('RECOVERY_LOG', record);
  await enqueueSync('RECOVERY_LOG', record, 'upsert');
  return record;
}

export async function saveProgressPhoto(
  photo: Omit<ProgressPhoto, 'id' | 'version' | 'updatedAt'> & { id?: string }
): Promise<ProgressPhoto> {
  const db = await getDB();
  const now = new Date().toISOString();
  const record: ProgressPhoto = {
    ...photo,
    id: photo.id || generateUUID(),
    version: 1,
    updatedAt: now,
  };
  await db.put('PROGRESS_PHOTOS', record);
  await enqueueSync('PROGRESS_PHOTOS', record, 'upsert');
  return record;
}

export async function deleteProgressPhoto(id: string): Promise<void> {
  const db = await getDB();
  const existing = await db.get('PROGRESS_PHOTOS', id);
  if (!existing) return;
  const tombstone: ProgressPhoto = {
    ...existing,
    deleted: true,
    version: (existing.version || 0) + 1,
    updatedAt: new Date().toISOString(),
  };
  await db.put('PROGRESS_PHOTOS', tombstone);
  await enqueueSync('PROGRESS_PHOTOS', tombstone, 'delete');
}

/**
 * Local-only private progress photos — strictly IndexedDB `progressPhotos`.
 * NEVER enqueued in `sync_queue` or uploaded to Supabase.
 */
export async function saveLocalProgressPhoto(
  photo: Omit<LocalProgressPhoto, 'id' | 'createdAt'> & { id?: string; createdAt?: string }
): Promise<LocalProgressPhoto> {
  const db = await getDB();
  const record: LocalProgressPhoto = {
    ...photo,
    id: photo.id || generateUUID(),
    createdAt: photo.createdAt || new Date().toISOString(),
  };
  await db.put('progressPhotos', record);
  return record;
}

export async function deleteLocalProgressPhoto(id: string): Promise<void> {
  const db = await getDB();
  await db.delete('progressPhotos', id);
}

/**
 * Periodic Body Measurements — persisted in IndexedDB and synced via `public.arc616_records`.
 */
export async function saveBodyMeasurement(
  measurement: Omit<BodyMeasurement, 'id' | 'version' | 'updatedAt'> & {
    id?: string;
    version?: number;
  }
): Promise<BodyMeasurement> {
  const db = await getDB();
  const now = new Date().toISOString();
  const existing = measurement.id ? await db.get('BODY_MEASUREMENTS', measurement.id) : undefined;
  const record: BodyMeasurement = {
    ...measurement,
    id: existing?.id || measurement.id || generateUUID(),
    version: (existing?.version || measurement.version || 0) + 1,
    updatedAt: now,
    deleted: false,
  };
  await db.put('BODY_MEASUREMENTS', record);
  await enqueueSync('BODY_MEASUREMENTS', record, 'upsert');
  return record;
}

export async function deleteBodyMeasurement(id: string): Promise<void> {
  const db = await getDB();
  const existing = await db.get('BODY_MEASUREMENTS', id);
  if (!existing) return;
  const tombstone: BodyMeasurement = {
    ...existing,
    deleted: true,
    version: (existing.version || 0) + 1,
    updatedAt: new Date().toISOString(),
  };
  await db.put('BODY_MEASUREMENTS', tombstone);
  await enqueueSync('BODY_MEASUREMENTS', tombstone, 'delete');
}

export async function saveVitalProfile(
  profile: Omit<VitalProfile, 'id' | 'version' | 'updatedAt' | 'createdAt'> & {
    id?: string;
    version?: number;
    createdAt?: string;
  }
): Promise<VitalProfile> {
  const db = await getDB();
  const now = new Date().toISOString();
  const existing = profile.id ? await db.get('VITAL_PROFILES', profile.id) : undefined;
  const record: VitalProfile = {
    id: existing?.id || profile.id || generateUUID(),
    version: (existing?.version || profile.version || 0) + 1,
    updatedAt: now,
    deleted: false,
    name: profile.name.trim() || 'Person',
    age: Math.max(1, Math.round(profile.age || 30)),
    weightKg: Math.max(1, Math.round((profile.weightKg || 70) * 10) / 10),
    gender: profile.gender,
    isSelf: profile.isSelf ?? existing?.isSelf,
    createdAt: existing?.createdAt || profile.createdAt || now,
  };
  await db.put('VITAL_PROFILES', record);
  await enqueueSync('VITAL_PROFILES', record, 'upsert');
  return record;
}

export async function deleteVitalProfile(id: string): Promise<void> {
  const db = await getDB();
  const existing = await db.get('VITAL_PROFILES', id);
  if (!existing) return;
  const now = new Date().toISOString();
  const tombstone: VitalProfile = {
    ...existing,
    deleted: true,
    version: (existing.version || 0) + 1,
    updatedAt: now,
  };
  await db.put('VITAL_PROFILES', tombstone);
  await enqueueSync('VITAL_PROFILES', tombstone, 'delete');

  const entries = await db.getAllFromIndex('VITAL_ENTRIES', 'by-profile', id);
  for (const e of entries) {
    if (e.deleted) continue;
    const t: VitalEntry = {
      ...e,
      deleted: true,
      version: (e.version || 0) + 1,
      updatedAt: now,
    };
    await db.put('VITAL_ENTRIES', t);
    await enqueueSync('VITAL_ENTRIES', t, 'delete');
  }
}

export async function saveVitalEntry(
  entry: Omit<VitalEntry, 'id' | 'version' | 'updatedAt'> & { id?: string; version?: number }
): Promise<VitalEntry> {
  const db = await getDB();
  const now = new Date().toISOString();
  const existing = entry.id ? await db.get('VITAL_ENTRIES', entry.id) : undefined;
  const record: VitalEntry = {
    ...entry,
    id: existing?.id || entry.id || generateUUID(),
    version: (existing?.version || entry.version || 0) + 1,
    updatedAt: now,
    deleted: false,
  };
  await db.put('VITAL_ENTRIES', record);
  await enqueueSync('VITAL_ENTRIES', record, 'upsert');
  return record;
}

export async function deleteVitalEntry(id: string): Promise<void> {
  const db = await getDB();
  const existing = await db.get('VITAL_ENTRIES', id);
  if (!existing) return;
  const tombstone: VitalEntry = {
    ...existing,
    deleted: true,
    version: (existing.version || 0) + 1,
    updatedAt: new Date().toISOString(),
  };
  await db.put('VITAL_ENTRIES', tombstone);
  await enqueueSync('VITAL_ENTRIES', tombstone, 'delete');
}

export async function appendSyncLog(entry: Omit<SyncLogEntry, 'id' | 'version' | 'updatedAt'>): Promise<SyncLogEntry> {
  const db = await getDB();
  const now = new Date().toISOString();
  const record: SyncLogEntry = {
    ...entry,
    id: generateUUID(),
    version: 1,
    updatedAt: now,
  };
  await db.put('SYNC_LOG', record);
  return record;
}

export async function getAllTablesForExport() {
  const db = await getDB();
  return {
    exportedAt: new Date().toISOString(),
    app: 'ARC 616',
    schemaVersion: 1,
    tables: {
      USER_PROFILE: await db.getAll('USER_PROFILE'),
      WORKOUT_HISTORY: await db.getAll('WORKOUT_HISTORY'),
      EXERCISE_LIBRARY: await db.getAll('EXERCISE_LIBRARY'),
      WORKOUT_SETS: await db.getAll('WORKOUT_SETS'),
      ROUTINES: await db.getAll('ROUTINES'),
      PERSONAL_RECORDS: await db.getAll('PERSONAL_RECORDS'),
      BODY_METRICS: await db.getAll('BODY_METRICS'),
      BODY_MEASUREMENTS: await db.getAll('BODY_MEASUREMENTS'),
      PROGRESS_PHOTOS: await db.getAll('PROGRESS_PHOTOS'),
      RECOVERY_LOG: await db.getAll('RECOVERY_LOG'),
      VITAL_PROFILES: await db.getAll('VITAL_PROFILES'),
      VITAL_ENTRIES: await db.getAll('VITAL_ENTRIES'),
      SYNC_LOG: await db.getAll('SYNC_LOG'),
    },
  };
}

export async function restoreFromTableBundle(
  tables: Partial<Record<SyncTableName, SyncEntity[]>>,
  clearBeforeRestore = false
): Promise<number> {
  const db = await getDB();
  const tableNames: SyncTableName[] = [
    'USER_PROFILE',
    'WORKOUT_HISTORY',
    'EXERCISE_LIBRARY',
    'WORKOUT_SETS',
    'ROUTINES',
    'PERSONAL_RECORDS',
    'BODY_METRICS',
    'BODY_MEASUREMENTS',
    'PROGRESS_PHOTOS',
    'RECOVERY_LOG',
    'VITAL_PROFILES',
    'VITAL_ENTRIES',
    'SYNC_LOG',
  ];

  let restoredCount = 0;

  for (const table of tableNames) {
    const incoming = tables[table];
    if (!incoming || !Array.isArray(incoming)) continue;
    const tx = db.transaction(table, 'readwrite');
    if (clearBeforeRestore) {
      await tx.store.clear();
    }
    for (const rec of incoming) {
      if (!rec || !rec.id) continue;
      const existing = await tx.store.get(rec.id);
      if (
        !existing ||
        (rec.version || 0) > (existing.version || 0) ||
        ((rec.version || 0) === (existing.version || 0) && (rec.updatedAt || '') >= (existing.updatedAt || ''))
      ) {
        // eslint-disable-next-line @typescript-eslint/no-explicit-any
        await tx.store.put(rec as any);
        restoredCount++;
      }
    }
    await tx.done;
  }

  return restoredCount;
}
