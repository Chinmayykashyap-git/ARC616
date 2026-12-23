import { BodyMetric, PersonalRecord, RecoveryEntry, WorkoutSession, WorkoutSet } from '../types';
import { SEED_ARC616_ROUTINES } from './arc616Program';
import { SEED_EXERCISES } from './exerciseLibrary';
import { calculateEstimated1RM, computeReadinessScore } from '../services/calculations';
import { getDB } from '../db/database';

/**
 * Optional 2-cycle sample telemetry generator derived dynamically from the active user's own profile.
 * Contains zero hardcoded personal numbers.
 */
export async function seedSampleTwoCycles(): Promise<number> {
  const db = await getDB();
  const profiles = await db.getAll('USER_PROFILE');
  const activeProfile = profiles.find((p) => !p.deleted);
  if (!activeProfile) return 0;

  const startWeight = activeProfile.startingWeightKg > 0 ? activeProfile.startingWeightKg : 80;
  const targetWeight = activeProfile.targetWeightKg > 0 ? activeProfile.targetWeightKg : startWeight - 5;
  const direction = targetWeight <= startWeight ? -1 : 1;
  const baseCalories = activeProfile.dailyCalorieTarget > 0 ? activeProfile.dailyCalorieTarget : 2000;
  const baseProtein = activeProfile.proteinTargetMin > 0 ? activeProfile.proteinTargetMin : 150;
  const weekdaySteps = activeProfile.weekdayStepTarget > 0 ? activeProfile.weekdayStepTarget : 7000;
  const weekendSteps = activeProfile.weekendStepTarget > 0 ? activeProfile.weekendStepTarget : 10000;

  const exMap = new Map(SEED_EXERCISES.map((e) => [e.id, e]));
  const now = Date.now();
  let created = 0;

  const baseLoads: Record<string, number> = {
    'ex-incline-db-press': 25,
    'ex-machine-chest-press': 65,
    'ex-cable-fly-high-low': 15,
    'ex-overhead-cable-triceps': 22.5,
    'ex-cable-triceps-pushdown': 27.5,
    'ex-lat-pulldown-wide': 60,
    'ex-chest-supported-row': 55,
    'ex-straight-arm-pulldown': 22.5,
    'ex-ez-bar-curl': 30,
    'ex-hammer-curl': 14,
    'ex-hack-squat': 90,
    'ex-leg-press': 160,
    'ex-seated-leg-curl': 50,
    'ex-leg-extension': 55,
    'ex-standing-calf-raise': 75,
    'ex-cable-lateral-raise': 10,
    'ex-reverse-pec-deck': 40,
    'ex-behind-back-cable-curl': 15,
    'ex-single-arm-pushdown': 15,
    'ex-preacher-curl': 32.5,
    'ex-reverse-ez-curl': 20,
    'ex-rdl-barbell': 90,
    'ex-hip-thrust': 100,
    'ex-back-extension': 15,
    'ex-cable-crunch': 40,
    'ex-hanging-leg-raise': 10,
    'ex-machine-incline-press': 65,
    'ex-seated-cable-row': 60,
    'ex-db-lateral-raise': 12.5,
    'ex-incline-db-curl': 12.5,
    'ex-wrist-curl-cable': 17.5,
  };

  const prMap = new Map<string, PersonalRecord>();

  for (let cycle = 1; cycle <= 2; cycle++) {
    for (const routine of SEED_ARC616_ROUTINES) {
      const daysAgo = (2 - cycle) * 8 + (8 - routine.dayNumber) + 1;
      const sessionDate = new Date(now - daysAgo * 86400000);
      const isoDate = sessionDate.toISOString().slice(0, 10);
      const startedAt = new Date(sessionDate.getTime() - routine.estimatedMinutes * 60000).toISOString();
      const completedAt = sessionDate.toISOString();

      const workoutId = `demo-c${cycle}-d${routine.dayNumber}`;
      const isRec = routine.exercises.length === 0;
      let totalVol = 0;
      let hardSets = 0;
      let rpeSum = 0;
      let prCount = 0;

      for (const cfg of routine.exercises) {
        const ex = exMap.get(cfg.exerciseId);
        if (!ex) continue;
        const base = baseLoads[cfg.exerciseId] || 30;
        const cycleBonus = cycle === 2 ? (base >= 60 ? 5 : 2.5) : 0;

        for (let s = 1; s <= cfg.targetSets; s++) {
          const weight = base + cycleBonus;
          const reps = Math.min(cfg.repRangeMax, cfg.repRangeMin + (cycle === 2 ? 2 : 1) - (s === cfg.targetSets ? 1 : 0));
          const rpe = Math.min(9.5, cfg.rpeTarget + (s === cfg.targetSets ? 0.5 : 0));
          const e1rm = calculateEstimated1RM(weight, reps);
          const vol = Math.round(weight * reps * 10) / 10;

          let isPR = false;
          const prevPR = prMap.get(ex.id);
          if (!prevPR || e1rm > prevPR.estimated1RM) {
            isPR = true;
            if (cycle === 2 && s === 1) prCount++;
            prMap.set(ex.id, {
              id: `demo-pr-${ex.id}-c${cycle}`,
              version: 1,
              updatedAt: completedAt,
              exerciseId: ex.id,
              exerciseName: ex.name,
              weightKg: weight,
              reps,
              estimated1RM: e1rm,
              volumeKg: vol,
              achievedAt: completedAt,
              workoutId,
              cycleNumber: cycle,
            });
          }

          const setRec: WorkoutSet = {
            id: `${workoutId}-${cfg.id}-s${s}`,
            version: 1,
            updatedAt: completedAt,
            workoutId,
            exerciseId: ex.id,
            exerciseName: ex.name,
            setNumber: s,
            weightKg: weight,
            reps,
            rpe,
            rir: Math.max(0, 10 - rpe),
            setType: 'working',
            completed: true,
            isPR,
            estimated1RM: e1rm,
            volumeKg: vol,
            completedAt,
          };

          await db.put('WORKOUT_SETS', setRec);
          totalVol += vol;
          hardSets++;
          rpeSum += rpe;
        }
      }

      const session: WorkoutSession = {
        id: workoutId,
        version: 1,
        updatedAt: completedAt,
        cycleNumber: cycle,
        dayNumber: routine.dayNumber,
        routineTitle: routine.title,
        startedAt,
        completedAt,
        durationMinutes: routine.estimatedMinutes + (cycle === 2 ? -3 : 2),
        totalVolumeKg: Math.round(totalVol),
        totalHardSets: hardSets,
        averageRpe: hardSets > 0 ? Math.round((rpeSum / hardSets) * 10) / 10 : 0,
        prCount,
        exerciseCount: routine.exercises.length,
        readinessAtStart: 78 + (cycle === 2 ? 4 : 0),
        isRecoverySession: isRec,
        stepsCompleted: isRec ? weekendSteps : weekdaySteps,
        notes: cycle === 2 ? 'Steady progression across all working sets.' : 'Initial ARC 616 calibration cycle.',
      };
      await db.put('WORKOUT_HISTORY', session);
      created++;

      const progressDay = (cycle - 1) * 8 + routine.dayNumber;
      const weightKg = Math.round((startWeight + direction * progressDay * 0.12 + Math.sin(progressDay) * 0.2) * 10) / 10;
      const isWeekend = sessionDate.getDay() === 0 || sessionDate.getDay() === 6;
      const steps = (isWeekend ? weekendSteps : weekdaySteps) + (progressDay % 3) * 350;
      const proteinGrams = Math.round(baseProtein * (0.94 + (progressDay % 4) * 0.03));
      const caloriesKcal = Math.round(baseCalories - 90 + (progressDay % 3) * 40);

      const metric: BodyMetric = {
        id: `metric-date-${isoDate}`,
        version: 1,
        updatedAt: completedAt,
        date: isoDate,
        weightKg,
        caloriesConsumed: caloriesKcal,
        proteinGrams,
        steps,
      };
      await db.put('BODY_METRICS', metric);

      const sleepHours = 7.2 + (progressDay % 4) * 0.3;
      const soreness = routine.dayNumber === 4 || routine.dayNumber === 8 ? 5 : 3 + (progressDay % 3);
      const fatigue = routine.dayNumber === 3 || routine.dayNumber === 7 ? 5 : 3 + (progressDay % 2);
      const { score, deloadRecommended } = computeReadinessScore({
        sleepHours,
        soreness,
        fatigue,
        stress: 3,
        motivation: 8,
        elbowJointComfort: 9,
        painOrSymptoms: false,
      });

      const recEntry: RecoveryEntry = {
        id: `recovery-date-${isoDate}`,
        version: 1,
        updatedAt: completedAt,
        date: isoDate,
        sleepHours: Math.round(sleepHours * 10) / 10,
        soreness,
        fatigue,
        stress: 3,
        motivation: 8,
        elbowJointComfort: 9,
        readinessScore: score,
        steps,
        proteinGrams,
        caloriesKcal,
        painOrSymptoms: false,
        deloadRecommended,
      };
      await db.put('RECOVERY_LOG', recEntry);
    }
  }

  for (const pr of prMap.values()) {
    await db.put('PERSONAL_RECORDS', pr);
  }

  const start17DaysAgo = new Date(now - 17 * 86400000).toISOString().slice(0, 10);
  await db.put('USER_PROFILE', {
    ...activeProfile,
    startDate: start17DaysAgo,
    currentCycleNumber: 3,
    currentCycleDay: 1,
    version: (activeProfile.version || 1) + 1,
    updatedAt: new Date().toISOString(),
  });

  return created;
}
