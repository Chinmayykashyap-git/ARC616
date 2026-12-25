import { Capacitor } from '@capacitor/core';

export interface HealthStepsSyncResult {
  available: boolean;
  steps: number | null;
  reason?: string;
}

/**
 * Returns true only when running inside a native Capacitor wrapper (Android/iOS).
 * Always returns false cleanly in desktop/mobile Safari, Chrome, and installed PWAs.
 */
export function isNativeCapacitorApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

/**
 * Checks Health Connect availability without prompting for permissions.
 * Silently returns `{ available: false, steps: null }` on web / PWA.
 */
export async function checkHealthStepsAvailability(): Promise<HealthStepsSyncResult> {
  if (!isNativeCapacitorApp()) {
    return { available: false, steps: null, reason: 'Manual mode on web' };
  }

  try {
    const { Health } = await import('@capgo/capacitor-health');
    const availability = await Health.isAvailable();
    if (!availability.available) {
      return {
        available: false,
        steps: null,
        reason: availability.reason || 'Health Connect not installed',
      };
    }
    return { available: true, steps: null };
  } catch {
    return { available: false, steps: null, reason: 'Health Connect unavailable' };
  }
}

/**
 * Requests READ_STEPS permission ONLY when triggered by a user tap,
 * then queries today's total steps from 00:00 local time to now.
 * Completely safe no-op fallback on web / iOS Safari / Chrome PWA.
 */
export async function syncTodayHealthConnectSteps(): Promise<HealthStepsSyncResult> {
  if (!isNativeCapacitorApp()) {
    return { available: false, steps: null, reason: 'Manual mode on web' };
  }

  try {
    const { Health } = await import('@capgo/capacitor-health');
    const availability = await Health.isAvailable();
    if (!availability.available) {
      return {
        available: false,
        steps: null,
        reason: availability.reason || 'Install Google Health Connect to enable step sync',
      };
    }

    // Request READ_STEPS permission explicitly on user tap
    const auth = await Health.requestAuthorization({
      read: ['steps'],
    });

    if (!auth.readAuthorized.includes('steps')) {
      return {
        available: true,
        steps: null,
        reason: 'Steps permission not granted in Health Connect',
      };
    }

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const startIso = startOfToday.toISOString();
    const endIso = now.toISOString();

    // Prefer Health Connect daily aggregation for accuracy (deduplicates overlapping sources)
    try {
      const aggregated = await Health.queryAggregated({
        dataType: 'steps',
        startDate: startIso,
        endDate: endIso,
        bucket: 'day',
        aggregation: 'sum',
      });

      if (aggregated.samples && aggregated.samples.length > 0) {
        const total = aggregated.samples.reduce((sum, s) => sum + (Number(s.value) || 0), 0);
        return {
          available: true,
          steps: Math.max(0, Math.round(total)),
        };
      }
    } catch {
      // Fall back to raw step samples if aggregated query is unsupported on a device
    }

    const raw = await Health.readSamples({
      dataType: 'steps',
      startDate: startIso,
      endDate: endIso,
      limit: 500,
    });

    const total = (raw.samples || []).reduce((sum, s) => sum + (Number(s.value) || 0), 0);
    return {
      available: true,
      steps: Math.max(0, Math.round(total)),
    };
  } catch (err) {
    return {
      available: false,
      steps: null,
      reason: err instanceof Error ? err.message : 'Could not sync Health Connect steps',
    };
  }
}
