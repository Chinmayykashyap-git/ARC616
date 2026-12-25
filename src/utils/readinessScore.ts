import { BodyMetric, RecoveryEntry, UserProfile, WorkoutSession } from '../types';

export type ReadinessStatus = 'Optimal' | 'Moderate' | 'Recover';

export interface MorningReadinessResult {
  score: number; // 0..100
  status: ReadinessStatus;
  actionLine: string;
  breakdown: {
    sleep: number; // 0..100 (35% weight)
    strain: number; // 0..100 (35% weight)
    fuel: number; // 0..100 (30% weight)
  };
  hasLoggedInputs: boolean;
}

function shiftIsoDate(iso: string, deltaDays: number): string {
  const d = new Date(`${iso}T12:00:00`);
  d.setDate(d.getDate() + deltaDays);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

function clampScore(v: number): number {
  return Math.max(0, Math.min(100, Math.round(v)));
}

/**
 * Zero-hardware deterministic Morning Readiness Score (0-100):
 * - 35% Sleep / Night Log (last night's sleep duration + night verdict)
 * - 35% Recovery / Strain (yesterday's workout volume/strain + days since heavy session)
 * - 30% Fuel / Adherence (yesterday's calories & protein vs daily targets)
 * Gracefully defaults each missing component to neutral so new users get a calm baseline.
 */
export function calculateMorningReadiness(params: {
  bodyMetrics: BodyMetric[];
  workouts: WorkoutSession[];
  recoveryLog: RecoveryEntry[];
  profile: UserProfile;
  dailyCalorieTarget: number;
  todayIso: string;
}): MorningReadinessResult {
  const { bodyMetrics, workouts, recoveryLog, profile, dailyCalorieTarget, todayIso } = params;
  const yesterdayIso = shiftIsoDate(todayIso, -1);

  const validMetrics = bodyMetrics.filter((m) => !m.deleted);
  const validWorkouts = workouts.filter((w) => !w.deleted);
  const validRecovery = recoveryLog.filter((r) => !r.deleted);

  const todayMetric = validMetrics.find((m) => m.date === todayIso);
  const yesterdayMetric = validMetrics.find((m) => m.date === yesterdayIso);
  const recentRecovery =
    validRecovery.find((r) => r.date === todayIso) ||
    validRecovery.find((r) => r.date === yesterdayIso);

  let hasLoggedInputs = false;

  // 1. SLEEP / NIGHT LOG COMPONENT (35%)
  let sleepScore = 76; // neutral baseline when unlogged
  const sleepMinutes =
    todayMetric?.sleepMinutes ??
    yesterdayMetric?.sleepMinutes ??
    (recentRecovery && recentRecovery.sleepHours > 0
      ? Math.round(recentRecovery.sleepHours * 60)
      : undefined);

  const nightVerdictScore = yesterdayMetric?.verdict?.score ?? todayMetric?.verdict?.score;

  if (typeof sleepMinutes === 'number' && sleepMinutes > 0) {
    hasLoggedInputs = true;
    const hrs = sleepMinutes / 60;
    if (hrs >= 7.5 && hrs <= 9.2) {
      sleepScore = 96;
    } else if (hrs >= 7.0) {
      sleepScore = 88;
    } else if (hrs >= 6.25) {
      sleepScore = 74;
    } else if (hrs >= 5.5) {
      sleepScore = 58;
    } else if (hrs >= 4.5) {
      sleepScore = 42;
    } else {
      sleepScore = 30;
    }
    if (typeof nightVerdictScore === 'number') {
      sleepScore = clampScore(sleepScore * 0.78 + nightVerdictScore * 0.22);
    }
  } else if (typeof nightVerdictScore === 'number') {
    hasLoggedInputs = true;
    sleepScore = clampScore(nightVerdictScore);
  }

  // 2. RECOVERY / STRAIN COMPONENT (35%)
  let strainScore = 78; // neutral baseline
  const strengthWorkouts = validWorkouts
    .filter((w) => !w.isRecoverySession && w.totalHardSets > 0)
    .sort((a, b) => (b.completedAt || b.startedAt).localeCompare(a.completedAt || a.startedAt));

  const yesterdayWorkouts = validWorkouts.filter(
    (w) => (w.completedAt || w.startedAt).slice(0, 10) === yesterdayIso
  );

  if (strengthWorkouts.length > 0 || yesterdayWorkouts.length > 0) {
    hasLoggedInputs = true;
    const yesterdayStrength = yesterdayWorkouts.filter((w) => !w.isRecoverySession);
    const yesterdaySets = yesterdayStrength.reduce((s, w) => s + (w.totalHardSets || 0), 0);
    const yesterdayAvgRpe =
      yesterdayStrength.length > 0
        ? yesterdayStrength.reduce((s, w) => s + (w.averageRpe || 7.5), 0) / yesterdayStrength.length
        : 0;

    // Count consecutive strength training days leading into today
    let consecutiveLiftDays = 0;
    for (let offset = 1; offset <= 5; offset++) {
      const dIso = shiftIsoDate(todayIso, -offset);
      const lifted = strengthWorkouts.some((w) => (w.completedAt || w.startedAt).slice(0, 10) === dIso);
      if (lifted) consecutiveLiftDays++;
      else break;
    }

    if (yesterdayStrength.length === 0) {
      // Rest or active recovery yesterday -> fresher today
      const latestHeavy = strengthWorkouts[0];
      const daysSince = latestHeavy
        ? Math.max(
            1,
            Math.round(
              (new Date(`${todayIso}T12:00:00`).getTime() -
                new Date(`${(latestHeavy.completedAt || latestHeavy.startedAt).slice(0, 10)}T12:00:00`).getTime()) /
                86400000
            )
          )
        : 2;
      strainScore = daysSince >= 2 ? 92 : 86;
    } else {
      // Trained yesterday: assess load/strain
      let penalty = 0;
      if (yesterdaySets >= 22) penalty += 24;
      else if (yesterdaySets >= 16) penalty += 15;
      else if (yesterdaySets >= 10) penalty += 9;
      else penalty += 5;

      if (yesterdayAvgRpe >= 9) penalty += 10;
      else if (yesterdayAvgRpe >= 8.2) penalty += 5;

      if (consecutiveLiftDays >= 4) penalty += 16;
      else if (consecutiveLiftDays === 3) penalty += 8;

      strainScore = clampScore(92 - penalty);
    }
  }

  // Blend in subjective recovery check-in if logged recently
  if (recentRecovery) {
    hasLoggedInputs = true;
    if (recentRecovery.painOrSymptoms) {
      strainScore = Math.min(strainScore, 30);
    } else {
      strainScore = clampScore(strainScore * 0.65 + recentRecovery.readinessScore * 0.35);
    }
  }

  // 3. FUEL / ADHERENCE COMPONENT (30%)
  let fuelScore = 75; // neutral baseline
  const fuelMetric =
    yesterdayMetric &&
    ((yesterdayMetric.meals && yesterdayMetric.meals.length > 0) ||
      (yesterdayMetric.caloriesConsumed ?? 0) > 0 ||
      (yesterdayMetric.proteinGrams ?? 0) > 0)
      ? yesterdayMetric
      : todayMetric &&
        ((todayMetric.meals && todayMetric.meals.length > 0) ||
          (todayMetric.caloriesConsumed ?? 0) > 0 ||
          (todayMetric.proteinGrams ?? 0) > 0)
      ? todayMetric
      : undefined;

  if (fuelMetric) {
    const loggedCals =
      fuelMetric.meals && fuelMetric.meals.length > 0
        ? fuelMetric.meals.reduce((s, m) => s + (m.calories || 0), 0)
        : fuelMetric.caloriesConsumed || 0;
    const loggedProt =
      fuelMetric.meals && fuelMetric.meals.length > 0
        ? fuelMetric.meals.reduce((s, m) => s + (m.protein || 0), 0)
        : fuelMetric.proteinGrams || 0;

    const targetCal = dailyCalorieTarget > 0 ? dailyCalorieTarget : profile.dailyCalorieTarget || 2100;
    const targetProt = profile.proteinTargetMin > 0 ? profile.proteinTargetMin : 150;

    if (loggedCals > 0 || loggedProt > 0) {
      hasLoggedInputs = true;

      let calComponent = 75;
      if (loggedCals > 0 && targetCal > 0) {
        const ratio = loggedCals / targetCal;
        if (ratio >= 0.85 && ratio <= 1.1) calComponent = 96;
        else if (ratio >= 0.72 && ratio <= 1.2) calComponent = 82;
        else if (ratio >= 0.55 && ratio <= 1.35) calComponent = 64;
        else calComponent = 45;
      }

      let protComponent = 75;
      if (loggedProt > 0 && targetProt > 0) {
        const pRatio = loggedProt / targetProt;
        if (pRatio >= 0.92) protComponent = 98;
        else if (pRatio >= 0.78) protComponent = 85;
        else if (pRatio >= 0.6) protComponent = 68;
        else protComponent = 48;
      }

      fuelScore = clampScore(calComponent * 0.5 + protComponent * 0.5);
    }
  }

  let totalScore = clampScore(sleepScore * 0.35 + strainScore * 0.35 + fuelScore * 0.3);
  if (recentRecovery?.painOrSymptoms) {
    totalScore = Math.min(totalScore, 42);
  }

  let status: ReadinessStatus = 'Moderate';
  if (totalScore >= 80) status = 'Optimal';
  else if (totalScore < 60) status = 'Recover';

  let actionLine = `Readiness ${totalScore} · Steady baseline — log sleep & fuel tonight`;
  if (recentRecovery?.painOrSymptoms) {
    actionLine = `Readiness ${totalScore} · Rest & address logged symptoms first`;
  } else if (!hasLoggedInputs) {
    actionLine = `Readiness ${totalScore} · Log sleep, meals & training to calibrate`;
  } else if (status === 'Optimal') {
    actionLine = `Readiness ${totalScore} · Push heavy today`;
  } else if (status === 'Moderate') {
    actionLine = `Readiness ${totalScore} · Keep intensity moderate & prioritize 10k steps`;
  } else {
    actionLine = `Readiness ${totalScore} · Favor light mobility, protein & early sleep`;
  }

  return {
    score: totalScore,
    status,
    actionLine,
    breakdown: {
      sleep: sleepScore,
      strain: strainScore,
      fuel: fuelScore,
    },
    hasLoggedInputs,
  };
}
