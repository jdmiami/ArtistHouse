package com.makeartisthousegreatagain.app;

import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.Context;
import android.content.Intent;
import android.net.Uri;
import androidx.core.app.NotificationCompat;
import androidx.core.app.NotificationManagerCompat;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONObject;

/** The web app hands the home screen widget a small snapshot (and a read-only token) through this. */
@CapacitorPlugin(name = "WidgetBridge")
public class WidgetBridgePlugin extends Plugin {

    @PluginMethod
    public void update(PluginCall call) {
        String json = call.getString("json");
        if (json == null || json.length() > 8000) {
            call.reject("bad snapshot");
            return;
        }
        try {
            new JSONObject(json); // must parse
        } catch (Exception e) {
            call.reject("bad snapshot");
            return;
        }
        Context c = getContext();
        HouseWidgetProvider.save(c, json);
        HouseWidgetProvider.refreshAll(c);
        call.resolve();
    }

    @PluginMethod
    public void clear(PluginCall call) {
        Context c = getContext();
        HouseWidgetProvider.clear(c);
        HouseWidgetProvider.refreshAll(c);
        call.resolve();
    }

    // ---- Work timer on the lock screen: an ongoing notification with a live chronometer ----

    private static final String TIMER_CHANNEL = "work_timer";
    private static final int TIMER_ID = 4207;

    @PluginMethod
    public void timerStart(PluginCall call) {
        Long startedAt = call.getLong("startedAt");
        String title = call.getString("title", "House work");
        if (startedAt == null || startedAt <= 0) {
            call.reject("missing startedAt");
            return;
        }
        Context c = getContext();
        NotificationManager nm = (NotificationManager) c.getSystemService(Context.NOTIFICATION_SERVICE);
        if (nm.getNotificationChannel(TIMER_CHANNEL) == null) {
            NotificationChannel ch = new NotificationChannel(TIMER_CHANNEL, "Work timer", NotificationManager.IMPORTANCE_LOW);
            ch.setDescription("Shows your running work timer");
            ch.setShowBadge(false);
            nm.createNotificationChannel(ch);
        }
        Intent open = new Intent(c, MainActivity.class);
        open.setAction(Intent.ACTION_VIEW);
        open.setData(Uri.parse("artisthouse://go/timer"));
        open.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(c, 42, open, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        NotificationCompat.Builder b = new NotificationCompat.Builder(c, TIMER_CHANNEL)
            .setSmallIcon(R.drawable.ic_stat_timer)
            .setContentTitle("⏱ Working: " + (title.length() > 80 ? title.substring(0, 80) : title))
            .setContentText("Tap to stop and log your hours")
            .setUsesChronometer(true)
            .setWhen(startedAt)
            .setShowWhen(true)
            .setOngoing(true)
            .setOnlyAlertOnce(true)
            .setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(pi)
            .addAction(0, "Stop & log", pi);
        try {
            NotificationManagerCompat.from(c).notify(TIMER_ID, b.build());
        } catch (SecurityException e) {
            // Notifications are off for the app: the in-app timer bar still works.
        }
        call.resolve();
    }

    @PluginMethod
    public void timerStop(PluginCall call) {
        NotificationManagerCompat.from(getContext()).cancel(TIMER_ID);
        call.resolve();
    }
}
