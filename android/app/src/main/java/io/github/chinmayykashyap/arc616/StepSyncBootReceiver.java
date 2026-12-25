package io.github.chinmayykashyap.arc616;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

/**
 * Re-schedules WorkManager periodic Health Connect step sync after device reboot
 * or app package update so zero-touch widget updates survive restarts.
 */
public class StepSyncBootReceiver extends BroadcastReceiver {

    @Override
    public void onReceive(Context context, Intent intent) {
        if (context == null || intent == null || intent.getAction() == null) {
            return;
        }
        String action = intent.getAction();
        if (
            Intent.ACTION_BOOT_COMPLETED.equals(action) ||
            Intent.ACTION_MY_PACKAGE_REPLACED.equals(action)
        ) {
            StepSyncWorker.schedulePeriodicSync(context);
            StepSyncWorker.enqueueImmediateSync(context);
            Arc616WidgetProvider.updateAllWidgets(context);
        }
    }
}
