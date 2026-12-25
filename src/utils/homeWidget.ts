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
}

interface Arc616WidgetPluginInterface {
  updateWidget(options: HomeWidgetPayload): Promise<void>;
}

const Arc616Widget = registerPlugin<Arc616WidgetPluginInterface>('Arc616Widget');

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
    });
  } catch {
    // Gracefully ignore when running on older APK without native widget plugin
  }
}
