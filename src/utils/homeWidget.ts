import { registerPlugin } from '@capacitor/core';
import { isNativeAndroidPlatform } from './nativePlatform';

export interface HomeWidgetPayload {
  caloriesLeft: number;
  calorieTarget: number;
  proteinLeft: number;
  proteinTarget: number;
  steps: number;
  dailyStepGoal: number;
  workoutSplit: string;
  timestamp: string;
  stepsUpdatedAtIso?: string;
}

export interface CachedWidgetSteps {
  hasSteps: boolean;
  steps: number;
  stepsDate: string;
  updatedAt: string;
  updatedAtIso: string;
}

interface Arc616WidgetPluginInterface {
  updateWidget(options: HomeWidgetPayload): Promise<void>;
  getCachedSteps(): Promise<CachedWidgetSteps>;
}

const Arc616Widget = registerPlugin<Arc616WidgetPluginInterface>('Arc616Widget');

/**
 * Reads the latest cached step count persisted in Android SharedPreferences
 * by StepSyncWorker so the in-app UI matches the widget instantaneously on startup.
 * Returns null cleanly on Web / iOS PWA.
 */
export async function getCachedWidgetSteps(): Promise<CachedWidgetSteps | null> {
  if (!isNativeAndroidPlatform()) return null;
  try {
    const res = await Arc616Widget.getCachedSteps();
    if (!res || !res.hasSteps) return null;
    return {
      hasSteps: Boolean(res.hasSteps),
      steps: Math.max(0, Math.round(Number(res.steps) || 0)),
      stepsDate: res.stepsDate || '',
      updatedAt: res.updatedAt || '',
      updatedAtIso: res.updatedAtIso || '',
    };
  } catch {
    return null;
  }
}

/**
 * Syncs live ARC 616 biometric metrics to the native Android 4x2 home screen widget
 * via SharedPreferences + AppWidgetManager broadcast.
 * Gracefully no-ops on Web / iOS PWA.
 */
export async function syncHomeWidget(data: HomeWidgetPayload): Promise<void> {
  if (!isNativeAndroidPlatform()) return;
  try {
    await Arc616Widget.updateWidget({
      caloriesLeft: Math.max(0, Math.round(data.caloriesLeft)),
      calorieTarget: Math.max(0, Math.round(data.calorieTarget)),
      proteinLeft: Math.max(0, Math.round(data.proteinLeft)),
      proteinTarget: Math.max(0, Math.round(data.proteinTarget)),
      steps: Math.max(0, Math.round(data.steps)),
      dailyStepGoal: Math.max(1000, Math.round(data.dailyStepGoal)),
      workoutSplit: data.workoutSplit || 'ARC 616 • Next',
      timestamp: data.timestamp,
      stepsUpdatedAtIso: data.stepsUpdatedAtIso,
    });
  } catch {
    // Gracefully ignore when running on older APK without native widget plugin
  }
}
