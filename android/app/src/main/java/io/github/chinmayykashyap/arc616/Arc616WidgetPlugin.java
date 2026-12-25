package io.github.chinmayykashyap.arc616;

import android.content.Context;
import android.content.SharedPreferences;

import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.text.SimpleDateFormat;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.util.Date;
import java.util.Locale;

@CapacitorPlugin(name = "Arc616Widget")
public class Arc616WidgetPlugin extends Plugin {

    @PluginMethod
    public void updateWidget(PluginCall call) {
        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(
            Arc616WidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );

        int caloriesLeft = call.getInt("caloriesLeft", 0);
        int calorieTarget = call.getInt("calorieTarget", 2000);
        int proteinLeft = call.getInt("proteinLeft", 0);
        int proteinTarget = call.getInt("proteinTarget", 150);
        int steps = call.getInt("steps", 0);
        int dailyStepGoal = call.getInt("dailyStepGoal", 10000);
        String workoutSplit = call.getString("workoutSplit", "ARC 616 • Next");
        String defaultTime = new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date());
        String timestamp = call.getString("timestamp", defaultTime);
        String todayIso = LocalDate.now().format(DateTimeFormatter.ISO_LOCAL_DATE);

        SharedPreferences.Editor editor = prefs.edit()
            .putBoolean(Arc616WidgetProvider.KEY_HAS_DATA, true)
            .putInt(Arc616WidgetProvider.KEY_CALORIES_LEFT, Math.max(0, caloriesLeft))
            .putInt(Arc616WidgetProvider.KEY_CALORIE_TARGET, Math.max(0, calorieTarget))
            .putInt(Arc616WidgetProvider.KEY_PROTEIN_LEFT, Math.max(0, proteinLeft))
            .putInt(Arc616WidgetProvider.KEY_PROTEIN_TARGET, Math.max(0, proteinTarget))
            .putInt(Arc616WidgetProvider.KEY_STEPS, Math.max(0, steps))
            .putString(Arc616WidgetProvider.KEY_STEPS_DATE, todayIso)
            .putInt(Arc616WidgetProvider.KEY_DAILY_STEP_GOAL, Math.max(1000, dailyStepGoal))
            .putString(Arc616WidgetProvider.KEY_WORKOUT_SPLIT, workoutSplit)
            .putString(Arc616WidgetProvider.KEY_TIMESTAMP, timestamp)
            .putString(Arc616WidgetProvider.KEY_UPDATED_AT, timestamp);

        String stepsUpdatedIso = call.getString("stepsUpdatedAtIso", null);
        if (stepsUpdatedIso != null && !stepsUpdatedIso.isEmpty()) {
            editor.putString(Arc616WidgetProvider.KEY_STEPS_UPDATED_ISO, stepsUpdatedIso);
        }

        editor.apply();

        Arc616WidgetProvider.updateAllWidgets(context);
        call.resolve();
    }

    /**
     * Reads the latest steps cached by StepSyncWorker or previous syncs from SharedPreferences
     * so the in-app UI matches the Home Screen Widget instantaneously on startup.
     */
    @PluginMethod
    public void getCachedSteps(PluginCall call) {
        Context context = getContext();
        SharedPreferences prefs = context.getSharedPreferences(
            Arc616WidgetProvider.PREFS_NAME,
            Context.MODE_PRIVATE
        );

        String todayIso = LocalDate.now().format(DateTimeFormatter.ISO_LOCAL_DATE);
        String savedDate = prefs.getString(Arc616WidgetProvider.KEY_STEPS_DATE, "");
        boolean isToday = todayIso.equals(savedDate);
        boolean hasData = prefs.getBoolean(Arc616WidgetProvider.KEY_HAS_DATA, false);
        int steps = isToday ? Math.max(0, prefs.getInt(Arc616WidgetProvider.KEY_STEPS, 0)) : 0;
        String updatedAt = prefs.getString(
            Arc616WidgetProvider.KEY_UPDATED_AT,
            prefs.getString(Arc616WidgetProvider.KEY_TIMESTAMP, "")
        );
        String updatedAtIso = prefs.getString(Arc616WidgetProvider.KEY_STEPS_UPDATED_ISO, "");

        JSObject result = new JSObject();
        result.put("hasSteps", hasData && isToday);
        result.put("steps", steps);
        result.put("stepsDate", savedDate);
        result.put("updatedAt", updatedAt);
        result.put("updatedAtIso", updatedAtIso);
        call.resolve(result);
    }
}
