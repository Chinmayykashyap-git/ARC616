package io.github.chinmayykashyap.arc616;

import android.content.Context;
import android.content.SharedPreferences;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

import java.text.SimpleDateFormat;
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
        String timestamp = call.getString(
            "timestamp",
            new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date())
        );

        prefs.edit()
            .putBoolean(Arc616WidgetProvider.KEY_HAS_DATA, true)
            .putInt(Arc616WidgetProvider.KEY_CALORIES_LEFT, Math.max(0, caloriesLeft))
            .putInt(Arc616WidgetProvider.KEY_CALORIE_TARGET, Math.max(0, calorieTarget))
            .putInt(Arc616WidgetProvider.KEY_PROTEIN_LEFT, Math.max(0, proteinLeft))
            .putInt(Arc616WidgetProvider.KEY_PROTEIN_TARGET, Math.max(0, proteinTarget))
            .putInt(Arc616WidgetProvider.KEY_STEPS, Math.max(0, steps))
            .putInt(Arc616WidgetProvider.KEY_DAILY_STEP_GOAL, Math.max(1000, dailyStepGoal))
            .putString(Arc616WidgetProvider.KEY_WORKOUT_SPLIT, workoutSplit)
            .putString(Arc616WidgetProvider.KEY_TIMESTAMP, timestamp)
            .apply();

        Arc616WidgetProvider.updateAllWidgets(context);
        call.resolve();
    }
}
