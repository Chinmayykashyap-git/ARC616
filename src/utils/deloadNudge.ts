import { WorkoutSession } from '../types';

export interface DeloadNudgeResult {
  shouldNudge: boolean;
  consecutiveStrongWeeks: number;
  currentWeekKey: string;
  message: string;
}

/**
 * Returns the Monday YYYY-MM-DD key for the week containing `dateObj`.
 */
function getWeekMondayIso(dateObj: Date): string {
  const copy = new Date(dateObj.getFullYear(), dateObj.getMonth(), dateObj.getDate(), 12, 0, 0);
  const monIndex = (copy.getDay() + 6) % 7; // Mon=0 .. Sun=6
  copy.setDate(copy.getDate() - monIndex);
  return `${copy.getFullYear()}-${String(copy.getMonth() + 1).padStart(2, '0')}-${String(
    copy.getDate()
  ).padStart(2, '0')}`;
}

function shiftWeekMonday(mondayIso: string, deltaWeeks: number): string {
  const d = new Date(`${mondayIso}T12:00:00`);
  d.setDate(d.getDate() + deltaWeeks * 7);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(
    d.getDate()
  ).padStart(2, '0')}`;
}

/**
 * Scans the last 6 weeks of logged workouts.
 * If the user has completed consistent high-volume strength training (>= 3 sessions or >= 30 hard sets/week)
 * for 5+ consecutive weeks, returns a calm deload nudge.
 */
export function evaluateDeloadNudge(workouts: WorkoutSession[], now = new Date()): DeloadNudgeResult {
  const currentWeekKey = getWeekMondayIso(now);
  const validStrength = workouts.filter(
    (w) => !w.deleted && !w.isRecoverySession && (w.totalHardSets > 0 || w.totalVolumeKg > 0)
  );

  // Build volume & session counts for the last 6 calendar weeks (offset 0 = this week .. -5 = 5 weeks ago)
  const weekStats = new Map<string, { sessions: number; hardSets: number; volumeKg: number }>();
  for (const w of validStrength) {
    const iso = (w.completedAt || w.startedAt).slice(0, 10);
    const parsed = new Date(`${iso}T12:00:00`);
    if (Number.isNaN(parsed.getTime())) continue;
    const wk = getWeekMondayIso(parsed);
    const cur = weekStats.get(wk) || { sessions: 0, hardSets: 0, volumeKg: 0 };
    cur.sessions += 1;
    cur.hardSets += w.totalHardSets || 0;
    cur.volumeKg += w.totalVolumeKg || 0;
    weekStats.set(wk, cur);
  }

  const isStrongWeek = (wkKey: string): boolean => {
    const s = weekStats.get(wkKey);
    if (!s) return false;
    return s.sessions >= 3 || s.hardSets >= 30;
  };

  // Count consecutive strong weeks working backward from current week (or last week if current week just started)
  let startOffset = 0;
  if (!isStrongWeek(currentWeekKey)) {
    startOffset = -1;
  }

  let streak = 0;
  for (let i = 0; i < 6; i++) {
    const wkKey = shiftWeekMonday(currentWeekKey, startOffset - i);
    if (isStrongWeek(wkKey)) {
      streak++;
    } else {
      break;
    }
  }

  const shouldNudge = streak >= 5;
  return {
    shouldNudge,
    consecutiveStrongWeeks: streak,
    currentWeekKey,
    message:
      '5+ strong weeks logged — consider a lighter deload week (60–70% weight) to lock in recovery.',
  };
}
