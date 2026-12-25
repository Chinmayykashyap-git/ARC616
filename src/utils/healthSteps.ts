import { isNativeAndroidPlatform } from './nativePlatform';

export interface StepMetricsEstimate {
  strideLengthM: number;
  distanceKm: number;
  estimatedKcal: number;
}

export interface HealthStepsSyncResult {
  available: boolean;
  granted: boolean;
  steps: number | null;
  distanceKm: number;
  estimatedKcal: number;
  syncedAt: string | null;
  reason?: string;
}

/**
 * Returns true only when running inside a native Capacitor wrapper (Android/iOS).
 * Always returns false cleanly in desktop/mobile Safari, Chrome, and installed PWAs.
 */
export function isNativeCapacitorApp(): boolean {
  return isNativeAndroidPlatform();
}

/**
 * Deterministic step telemetry derived from user height & weight:
 * - strideLengthM = (heightCm * 0.415) / 100
 * - distanceKm = (steps * strideLengthM) / 1000
 * - estimatedKcal = Math.round(distanceKm * weightKg * 0.72)
 */
export function calculateStepMetrics(
  steps: number,
  heightCm?: number,
  weightKg?: number
): StepMetricsEstimate {
  const safeSteps = Math.max(0, Math.round(steps || 0));
  const safeHeight = heightCm && heightCm > 90 ? heightCm : 172;
  const safeWeight = weightKg && weightKg > 25 ? weightKg : 75;
  const strideLengthM = (safeHeight * 0.415) / 100;
  const distanceKm = Math.round(((safeSteps * strideLengthM) / 1000) * 100) / 100;
  const estimatedKcal = Math.round(distanceKm * safeWeight * 0.72);
  return {
    strideLengthM,
    distanceKm,
    estimatedKcal,
  };
}

/**
 * Formats an ISO timestamp as 24h "HH:mm" for quiet "Auto-synced · HH:mm" indicators.
 */
export function formatAutoSyncClockTime(iso?: string | null): string | null {
  if (!iso) return null;
  const dt = new Date(iso);
  if (Number.isNaN(dt.getTime())) return null;
  return `${String(dt.getHours()).padStart(2, '0')}:${String(dt.getMinutes()).padStart(2, '0')}`;
}

/**
 * Human-readable relative timestamp for step sync indicators (e.g. "just now", "4m ago").
 */
export function formatRelativeStepSyncTime(iso?: string | null): string {
  if (!iso) return 'Not synced';
  const ts = new Date(iso).getTime();
  if (Number.isNaN(ts)) return 'Synced';
  const diffSec = Math.max(0, Math.floor((Date.now() - ts) / 1000));
  if (diffSec < 45) return 'just now';
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHrs = Math.floor(diffMin / 60);
  if (diffHrs < 24) return `${diffHrs}h ago`;
  return new Date(ts).toLocaleDateString('en-US', { month: 'short', day: 'numeric' });
}

/**
 * Checks Health Connect availability without prompting for permissions.
 * Silently returns `{ available: false, granted: false, steps: null }` on web / PWA.
 */
export async function checkHealthStepsAvailability(): Promise<HealthStepsSyncResult> {
  if (!isNativeCapacitorApp()) {
    return {
      available: false,
      granted: false,
      steps: null,
      distanceKm: 0,
      estimatedKcal: 0,
      syncedAt: null,
      reason: 'Manual mode on web',
    };
  }

  try {
    const { Health } = await import('@capgo/capacitor-health');
    const availability = await Health.isAvailable();
    if (!availability.available) {
      return {
        available: false,
        granted: false,
        steps: null,
        distanceKm: 0,
        estimatedKcal: 0,
        syncedAt: null,
        reason: availability.reason || 'Health Connect not installed',
      };
    }
    const status = await Health.checkAuthorization({ read: ['steps'] });
    return {
      available: true,
      granted: status.readAuthorized.includes('steps'),
      steps: null,
      distanceKm: 0,
      estimatedKcal: 0,
      syncedAt: null,
    };
  } catch {
    return {
      available: false,
      granted: false,
      steps: null,
      distanceKm: 0,
      estimatedKcal: 0,
      syncedAt: null,
      reason: 'Health Connect unavailable',
    };
  }
}

/**
 * Queries today's steps (00:00 local time -> now) from Google Health Connect on Android.
 * - When `silentOnly: true` (used on app resume), checks permission without prompting (zero popup spam).
 * - When `silentOnly: false` (explicit user tap), requests `READ_STEPS` permission if not yet granted.
 * - Completely safe no-op fallback on Web / iOS Safari / Chrome PWA.
 */
export async function syncTodayStepsFromHealthConnect(options?: {
  heightCm?: number;
  weightKg?: number;
  silentOnly?: boolean;
}): Promise<HealthStepsSyncResult> {
  if (!isNativeCapacitorApp()) {
    return {
      available: false,
      granted: false,
      steps: null,
      distanceKm: 0,
      estimatedKcal: 0,
      syncedAt: null,
      reason: 'Manual mode on web',
    };
  }

  try {
    const { Health } = await import('@capgo/capacitor-health');
    const availability = await Health.isAvailable();
    if (!availability.available) {
      return {
        available: false,
        granted: false,
        steps: null,
        distanceKm: 0,
        estimatedKcal: 0,
        syncedAt: null,
        reason: availability.reason || 'Install Google Health Connect to enable step sync',
      };
    }

    const currentAuth = await Health.checkAuthorization({ read: ['steps'] });
    let granted = currentAuth.readAuthorized.includes('steps');

    if (!granted) {
      if (options?.silentOnly) {
        return {
          available: true,
          granted: false,
          steps: null,
          distanceKm: 0,
          estimatedKcal: 0,
          syncedAt: null,
        };
      }
      const requested = await Health.requestAuthorization({ read: ['steps'] });
      granted = requested.readAuthorized.includes('steps');
    }

    if (!granted) {
      return {
        available: true,
        granted: false,
        steps: null,
        distanceKm: 0,
        estimatedKcal: 0,
        syncedAt: null,
        reason: 'Steps permission not granted in Health Connect',
      };
    }

    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 0, 0, 0, 0);
    const startIso = startOfToday.toISOString();
    const endIso = now.toISOString();
    const syncedAt = now.toISOString();

    let totalSteps: number | null = null;

    // Prefer Health Connect daily aggregation for deduplicated step totals
    try {
      const aggregated = await Health.queryAggregated({
        dataType: 'steps',
        startDate: startIso,
        endDate: endIso,
        bucket: 'day',
        aggregation: 'sum',
      });

      if (aggregated.samples && aggregated.samples.length > 0) {
        totalSteps = Math.max(
          0,
          Math.round(aggregated.samples.reduce((sum, s) => sum + (Number(s.value) || 0), 0))
        );
      }
    } catch {
      // Fallback to raw samples if aggregation is unsupported
    }

    if (totalSteps === null) {
      const raw = await Health.readSamples({
        dataType: 'steps',
        startDate: startIso,
        endDate: endIso,
        limit: 500,
      });
      totalSteps = Math.max(
        0,
        Math.round((raw.samples || []).reduce((sum, s) => sum + (Number(s.value) || 0), 0))
      );
    }

    const metrics = calculateStepMetrics(totalSteps, options?.heightCm, options?.weightKg);
    return {
      available: true,
      granted: true,
      steps: totalSteps,
      distanceKm: metrics.distanceKm,
      estimatedKcal: metrics.estimatedKcal,
      syncedAt,
    };
  } catch (err) {
    return {
      available: false,
      granted: false,
      steps: null,
      distanceKm: 0,
      estimatedKcal: 0,
      syncedAt: null,
      reason: err instanceof Error ? err.message : 'Could not sync Health Connect steps',
    };
  }
}

/**
 * Backward-compatible alias for explicit Health Connect step sync.
 */
export async function syncTodayHealthConnectSteps(options?: {
  heightCm?: number;
  weightKg?: number;
}): Promise<HealthStepsSyncResult> {
  return syncTodayStepsFromHealthConnect({ ...options, silentOnly: false });
}
