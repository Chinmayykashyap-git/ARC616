package io.github.chinmayykashyap.arc616;

import android.content.Context;
import android.content.SharedPreferences;
import android.util.Log;

import androidx.annotation.NonNull;
import androidx.health.connect.client.HealthConnectClient;
import androidx.health.connect.client.aggregate.AggregationResult;
import androidx.health.connect.client.records.StepsRecord;
import androidx.health.connect.client.request.AggregateRequest;
import androidx.health.connect.client.time.TimeRangeFilter;
import androidx.work.Data;
import androidx.work.ExistingPeriodicWorkPolicy;
import androidx.work.ExistingWorkPolicy;
import androidx.work.OneTimeWorkRequest;
import androidx.work.PeriodicWorkRequest;
import androidx.work.WorkManager;
import androidx.work.Worker;
import androidx.work.WorkerParameters;

import java.text.SimpleDateFormat;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeFormatter;
import java.util.Collections;
import java.util.Date;
import java.util.Locale;
import java.util.Set;
import java.util.concurrent.TimeUnit;

import kotlin.coroutines.EmptyCoroutineContext;
import kotlinx.coroutines.BuildersKt;

/**
 * Zero-touch background Health Connect step sync worker.
 * Runs every 30 minutes via WorkManager during active hours (06:00 - 23:00),
 * persists today's step count into SharedPreferences, and refreshes all ARC 616
 * home screen widgets without opening the app.
 */
public class StepSyncWorker extends Worker {

    private static final String TAG = "Arc616StepSyncWorker";
    private static final String PERIODIC_WORK_NAME = "arc616_step_sync_periodic";
    private static final String IMMEDIATE_WORK_NAME = "arc616_step_sync_immediate";
    private static final String KEY_FORCE = "force";
    private static final String READ_STEPS_PERMISSION = "android.permission.health.READ_STEPS";

    public StepSyncWorker(@NonNull Context context, @NonNull WorkerParameters workerParams) {
        super(context, workerParams);
    }

    /**
     * Schedules the 30-minute periodic step sync worker (safe to call repeatedly; uses KEEP).
     */
    public static void schedulePeriodicSync(@NonNull Context context) {
        try {
            PeriodicWorkRequest request = new PeriodicWorkRequest.Builder(
                StepSyncWorker.class,
                30,
                TimeUnit.MINUTES
            ).build();

            WorkManager.getInstance(context.getApplicationContext())
                .enqueueUniquePeriodicWork(
                    PERIODIC_WORK_NAME,
                    ExistingPeriodicWorkPolicy.KEEP,
                    request
                );
        } catch (Throwable t) {
            Log.w(TAG, "Unable to schedule periodic step sync", t);
        }
    }

    /**
     * Enqueues a one-off background step sync (e.g., on boot or package update).
     */
    public static void enqueueImmediateSync(@NonNull Context context) {
        try {
            Data input = new Data.Builder().putBoolean(KEY_FORCE, true).build();
            OneTimeWorkRequest request = new OneTimeWorkRequest.Builder(StepSyncWorker.class)
                .setInputData(input)
                .build();

            WorkManager.getInstance(context.getApplicationContext())
                .enqueueUniqueWork(
                    IMMEDIATE_WORK_NAME,
                    ExistingWorkPolicy.REPLACE,
                    request
                );
        } catch (Throwable t) {
            Log.w(TAG, "Unable to enqueue immediate step sync", t);
        }
    }

    @NonNull
    @Override
    public Result doWork() {
        Context context = getApplicationContext();

        // Respect active hours (06:00 - 23:00) for periodic runs to avoid redundant overnight wakeups
        boolean force = getInputData().getBoolean(KEY_FORCE, false);
        int hour = LocalTime.now().getHour();
        if (!force && (hour < 6 || hour >= 23)) {
            return Result.success();
        }

        try {
            // 1. Verify Health Connect SDK availability
            int sdkStatus = HealthConnectClient.getSdkStatus(context);
            if (sdkStatus != HealthConnectClient.SDK_AVAILABLE) {
                return Result.success();
            }

            HealthConnectClient client = HealthConnectClient.getOrCreate(context);

            // 2. Verify READ_STEPS permission silently (never crash or throw if not granted)
            Set<String> granted = BuildersKt.runBlocking(
                EmptyCoroutineContext.INSTANCE,
                (scope, cont) -> client.getPermissionController().getGrantedPermissions(cont)
            );
            if (granted == null || !granted.contains(READ_STEPS_PERMISSION)) {
                return Result.success();
            }

            // 3. Read today's deduplicated total steps (00:00:00 local -> now)
            ZoneId zoneId = ZoneId.systemDefault();
            LocalDate today = LocalDate.now(zoneId);
            Instant startOfToday = today.atStartOfDay(zoneId).toInstant();
            Instant now = Instant.now();

            AggregateRequest request = new AggregateRequest(
                Collections.singleton(StepsRecord.COUNT_TOTAL),
                TimeRangeFilter.between(startOfToday, now),
                Collections.emptySet()
            );

            AggregationResult aggregated = BuildersKt.runBlocking(
                EmptyCoroutineContext.INSTANCE,
                (scope, cont) -> client.aggregate(request, cont)
            );

            Long count = aggregated != null ? aggregated.get(StepsRecord.COUNT_TOTAL) : null;
            int todaySteps = count != null ? (int) Math.max(0L, Math.min(Integer.MAX_VALUE, count)) : 0;

            String formattedTime = new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date());
            String todayDateIso = today.format(DateTimeFormatter.ISO_LOCAL_DATE);
            String nowIso = DateTimeFormatter.ISO_INSTANT.format(now);

            // 4. Persist into SharedPreferences used by both the Home Screen Widget and App startup bridge
            SharedPreferences prefs = context.getSharedPreferences(
                Arc616WidgetProvider.PREFS_NAME,
                Context.MODE_PRIVATE
            );
            prefs.edit()
                .putBoolean(Arc616WidgetProvider.KEY_HAS_DATA, true)
                .putInt(Arc616WidgetProvider.KEY_STEPS, todaySteps)
                .putString(Arc616WidgetProvider.KEY_STEPS_DATE, todayDateIso)
                .putString(Arc616WidgetProvider.KEY_UPDATED_AT, formattedTime)
                .putString(Arc616WidgetProvider.KEY_TIMESTAMP, formattedTime)
                .putString(Arc616WidgetProvider.KEY_STEPS_UPDATED_ISO, nowIso)
                .apply();

            // 5. Refresh all pinned ARC 616 Home Screen Widgets immediately
            Arc616WidgetProvider.updateAllWidgets(context);
            return Result.success();
        } catch (SecurityException se) {
            // Gracefully handle devices where background Health Connect access isn't granted yet
            Log.d(TAG, "Health Connect background step read skipped (permission not granted)");
            return Result.success();
        } catch (Throwable t) {
            Log.w(TAG, "Background step sync skipped", t);
            return Result.success();
        }
    }
}
