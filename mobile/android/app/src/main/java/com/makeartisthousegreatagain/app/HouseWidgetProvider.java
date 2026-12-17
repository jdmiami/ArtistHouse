package com.makeartisthousegreatagain.app;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.view.View;
import android.widget.RemoteViews;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.util.Locale;
import org.json.JSONObject;

/**
 * Home screen widget: your hours this week, your next quest and the Entropy Beast.
 * The app pushes fresh numbers whenever you use it; between visits the widget asks the server
 * itself (about every 30 minutes) with a read-only token that cannot sign anyone in.
 */
public class HouseWidgetProvider extends AppWidgetProvider {

    static final String PREFS = "ah_widget";
    static final String BASE = "https://artist-house-work-exchange.vercel.app";

    static void save(Context c, String json) {
        prefs(c).edit().putString("snapshot", json).apply();
    }

    static void clear(Context c) {
        prefs(c).edit().clear().apply();
    }

    static SharedPreferences prefs(Context c) {
        return c.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
    }

    static void refreshAll(Context c) {
        AppWidgetManager m = AppWidgetManager.getInstance(c);
        int[] ids = m.getAppWidgetIds(new ComponentName(c, HouseWidgetProvider.class));
        for (int id : ids) m.updateAppWidget(id, build(c));
    }

    @Override
    public void onUpdate(Context c, AppWidgetManager m, int[] ids) {
        for (int id : ids) m.updateAppWidget(id, build(c)); // show what we have right away
        final PendingResult pending = goAsync();
        final Context app = c.getApplicationContext();
        new Thread(() -> {
            try {
                if (fetch(app)) refreshAll(app);
            } finally {
                pending.finish();
            }
        }).start();
    }

    /** Pull a fresh snapshot with the stored widget token. Keeps the token, which the server doesn't resend. */
    private static boolean fetch(Context c) {
        HttpURLConnection con = null;
        try {
            String saved = prefs(c).getString("snapshot", null);
            if (saved == null) return false;
            JSONObject old = new JSONObject(saved);
            String token = old.optString("token", "");
            if (token.isEmpty()) return false;
            con = (HttpURLConnection) new URL(BASE + "/api/widget").openConnection();
            con.setConnectTimeout(6000);
            con.setReadTimeout(6000);
            con.setRequestProperty("Authorization", "Bearer " + token);
            con.setRequestProperty("Accept", "application/json");
            int status = con.getResponseCode();
            if (status == 401) {
                clear(c); // signed out or removed: forget everything
                return true;
            }
            if (status != 200) return false;
            InputStream in = con.getInputStream();
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            byte[] buf = new byte[4096];
            int n;
            while ((n = in.read(buf)) > 0 && out.size() < 16000) out.write(buf, 0, n);
            JSONObject fresh = new JSONObject(out.toString("UTF-8"));
            fresh.put("token", token);
            save(c, fresh.toString());
            return true;
        } catch (Exception e) {
            return false;
        } finally {
            if (con != null) con.disconnect();
        }
    }

    private static PendingIntent open(Context c, String url, int code) {
        Intent i = new Intent(c, MainActivity.class);
        i.setAction(Intent.ACTION_VIEW);
        i.setData(Uri.parse(url));
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, code, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    static RemoteViews build(Context c) {
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.house_widget);
        JSONObject s = null;
        try {
            String raw = prefs(c).getString("snapshot", null);
            if (raw != null) s = new JSONObject(raw);
        } catch (Exception ignored) {}

        if (s == null) {
            v.setTextViewText(R.id.w_label, c.getString(R.string.app_name));
            v.setTextViewText(R.id.w_hours, "Sign in");
            v.setTextViewText(R.id.w_hours_of, "Open the app to see your week");
            v.setProgressBar(R.id.w_bar, 100, 0, false);
            v.setViewVisibility(R.id.w_next_row, View.GONE);
            v.setViewVisibility(R.id.w_beast, View.GONE);
            v.setOnClickPendingIntent(R.id.w_root, open(c, BASE + "/", 0));
            return v;
        }

        int minutes = s.optInt("minutes", 0);
        int target = s.optInt("target", 0);
        v.setTextViewText(R.id.w_label, s.optString("house", "Artist House"));
        v.setTextViewText(R.id.w_hours, hours(minutes));
        v.setTextViewText(R.id.w_hours_of, target > 0
            ? (minutes >= target ? "Week met · goal " + hours(target) : "of " + hours(target) + " this week")
            : "logged this week");
        v.setProgressBar(R.id.w_bar, 100, target > 0 ? Math.min(100, minutes * 100 / target) : 0, false);

        JSONObject next = s.optJSONObject("next");
        v.setViewVisibility(R.id.w_next_row, View.VISIBLE);
        if (next != null) {
            boolean late = next.optBoolean("late", false);
            String head = late ? "Overdue" : next.optBoolean("mine", false) ? "Your next quest" : "Up for grabs";
            v.setTextViewText(R.id.w_next_head, head);
            v.setTextColor(R.id.w_next_head, late ? 0xFFFF4F6D : 0xFF9A96B3);
            v.setTextViewText(R.id.w_next, next.optString("title", ""));
            v.setOnClickPendingIntent(R.id.w_next_row, open(c, BASE + "/quests/" + Uri.encode(next.optString("id", "")), 1));
        } else {
            v.setTextViewText(R.id.w_next_head, "Next quest");
            v.setTextColor(R.id.w_next_head, 0xFF9A96B3);
            v.setTextViewText(R.id.w_next, "All clear. Post one?");
            v.setOnClickPendingIntent(R.id.w_next_row, open(c, "artisthouse://go/quest", 1));
        }

        int hp = s.optInt("beastHp", 0);
        int health = s.optInt("health", 100);
        v.setViewVisibility(R.id.w_beast, View.VISIBLE);
        v.setTextViewText(R.id.w_beast, hp > 0
            ? "👾 Entropy Beast " + hp + " HP · house " + health + "%"
            : "👾 Beast asleep · house " + health + "%");
        v.setTextColor(R.id.w_beast, hp > 0 ? 0xFFFF4F6D : 0xFFC6FF3D);

        v.setOnClickPendingIntent(R.id.w_root, open(c, "artisthouse://go/log", 2));
        return v;
    }

    private static String hours(int minutes) {
        if (minutes % 60 == 0) return (minutes / 60) + "h";
        return String.format(Locale.US, "%.1fh", minutes / 60.0);
    }
}
