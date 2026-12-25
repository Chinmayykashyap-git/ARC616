package io.github.chinmayykashyap.arc616;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.widget.RemoteViews;

import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

public class Arc616WidgetProvider extends AppWidgetProvider {

    public static final String PREFS_NAME = "arc616_widget_prefs";
    public static final String KEY_HAS_DATA = "hasData";
    public static final String KEY_CALORIES_LEFT = "caloriesLeft";
    public static final String KEY_CALORIE_TARGET = "calorieTarget";
    public static final String KEY_PROTEIN_LEFT = "proteinLeft";
    public static final String KEY_PROTEIN_TARGET = "proteinTarget";
    public static final String KEY_STEPS = "steps";
    public static final String KEY_DAILY_STEP_GOAL = "dailyStepGoal";
    public static final String KEY_WORKOUT_SPLIT = "workoutSplit";
    public static final String KEY_TIMESTAMP = "timestamp";

    @Override
    public void onUpdate(Context context, AppWidgetManager appWidgetManager, int[] appWidgetIds) {
        for (int appWidgetId : appWidgetIds) {
            updateSingleWidget(context, appWidgetManager, appWidgetId);
        }
    }

    public static void updateAllWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName component = new ComponentName(context, Arc616WidgetProvider.class);
        int[] ids = manager.getAppWidgetIds(component);
        if (ids != null && ids.length > 0) {
            for (int id : ids) {
                updateSingleWidget(context, manager, id);
            }
            Intent broadcast = new Intent(context, Arc616WidgetProvider.class);
            broadcast.setAction(AppWidgetManager.ACTION_APPWIDGET_UPDATE);
            broadcast.putExtra(AppWidgetManager.EXTRA_APPWIDGET_IDS, ids);
            context.sendBroadcast(broadcast);
        }
    }

    private static String formatStepGoalShort(int goal) {
        if (goal <= 0) return "10k";
        if (goal % 1000 == 0) {
            return (goal / 1000) + "k";
        }
        return String.format(Locale.US, "%.1fk", goal / 1000.0);
    }

    private static void updateSingleWidget(Context context, AppWidgetManager appWidgetManager, int appWidgetId) {
        SharedPreferences prefs = context.getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
        NumberFormat intFmt = NumberFormat.getIntegerInstance(Locale.US);

        boolean hasData = prefs.getBoolean(KEY_HAS_DATA, false);
        int caloriesLeft = prefs.getInt(KEY_CALORIES_LEFT, 2000);
        int calorieTarget = prefs.getInt(KEY_CALORIE_TARGET, 2000);
        int proteinLeft = prefs.getInt(KEY_PROTEIN_LEFT, 150);
        int proteinTarget = prefs.getInt(KEY_PROTEIN_TARGET, 150);
        int steps = prefs.getInt(KEY_STEPS, 0);
        int dailyStepGoal = prefs.getInt(KEY_DAILY_STEP_GOAL, 10000);
        String workoutSplit = prefs.getString(KEY_WORKOUT_SPLIT, "ARC 616 • Next");
        String timestamp = prefs.getString(
            KEY_TIMESTAMP,
            new SimpleDateFormat("HH:mm", Locale.getDefault()).format(new Date())
        );

        RemoteViews views = new RemoteViews(context.getPackageName(), R.layout.arc616_widget);

        if (hasData) {
            views.setTextViewText(R.id.widget_calories_left, intFmt.format(Math.max(0, caloriesLeft)) + " kcal left");
            views.setTextViewText(R.id.widget_calorie_target, "Target " + intFmt.format(Math.max(0, calorieTarget)) + " kcal");

            int eaten = Math.max(0, calorieTarget - caloriesLeft);
            int calPct = calorieTarget > 0 ? Math.min(100, Math.round((eaten * 100f) / calorieTarget)) : 0;
            views.setProgressBar(R.id.widget_calorie_progress, 100, calPct, false);

            views.setTextViewText(
                R.id.widget_protein_left,
                proteinLeft <= 0 ? "Goal hit" : intFmt.format(proteinLeft) + "g left"
            );
            views.setTextViewText(R.id.widget_protein_target, intFmt.format(Math.max(0, proteinTarget)) + "g target");

            views.setTextViewText(
                R.id.widget_steps_text,
                intFmt.format(Math.max(0, steps)) + " / " + formatStepGoalShort(dailyStepGoal)
            );
            int stepPct = dailyStepGoal > 0 ? Math.min(100, Math.round((steps * 100f) / dailyStepGoal)) : 0;
            views.setProgressBar(R.id.widget_steps_progress, 100, stepPct, false);

            views.setTextViewText(R.id.widget_workout_pill, workoutSplit != null && !workoutSplit.isEmpty() ? workoutSplit : "Push • Next");
            views.setTextViewText(R.id.widget_updated, "Updated " + timestamp);
        } else {
            views.setTextViewText(R.id.widget_calories_left, "Open ARC 616");
            views.setTextViewText(R.id.widget_calorie_target, "Tap to sync");
            views.setProgressBar(R.id.widget_calorie_progress, 100, 0, false);
            views.setTextViewText(R.id.widget_protein_left, "--g left");
            views.setTextViewText(R.id.widget_protein_target, "--g target");
            views.setTextViewText(R.id.widget_steps_text, "0 / 10k");
            views.setProgressBar(R.id.widget_steps_progress, 100, 0, false);
            views.setTextViewText(R.id.widget_workout_pill, "Ready");
            views.setTextViewText(R.id.widget_updated, "Tap to sync");
        }

        int pendingFlags = PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE;

        // 1. Tapping the widget body opens MainActivity
        Intent openAppIntent = new Intent(context, MainActivity.class);
        openAppIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_CLEAR_TOP);
        PendingIntent openAppPending = PendingIntent.getActivity(context, 100, openAppIntent, pendingFlags);
        views.setOnClickPendingIntent(R.id.widget_root, openAppPending);

        // 2. Circular "+" quick action deep-links directly into Meals logging
        Intent logMealIntent = new Intent(Intent.ACTION_VIEW, Uri.parse("arc616://log-meal"), context, MainActivity.class);
        logMealIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent logMealPending = PendingIntent.getActivity(context, 101, logMealIntent, pendingFlags);
        views.setOnClickPendingIntent(R.id.widget_btn_log_meal, logMealPending);

        // 3. Circular "↻" quick action triggers Health Connect steps refresh
        Intent refreshStepsIntent = new Intent(Intent.ACTION_VIEW, Uri.parse("arc616://refresh-steps"), context, MainActivity.class);
        refreshStepsIntent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent refreshStepsPending = PendingIntent.getActivity(context, 102, refreshStepsIntent, pendingFlags);
        views.setOnClickPendingIntent(R.id.widget_btn_refresh_steps, refreshStepsPending);

        appWidgetManager.updateAppWidget(appWidgetId, views);
    }
}
