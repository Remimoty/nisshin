package fr.nisshin.app;

import android.app.Activity;
import android.app.AppOpsManager;
import android.app.usage.UsageEvents;
import android.app.usage.UsageStatsManager;
import android.content.Intent;
import android.net.Uri;
import android.os.Process;
import android.provider.Settings;

import org.json.JSONException;
import org.json.JSONObject;

import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.HashMap;
import java.util.HashSet;
import java.util.Map;
import java.util.Set;
import java.util.function.Consumer;

/** Le temps passé sur le téléphone, jour par jour. Aucun nom d'appli n'est lu ni gardé : seulement des minutes. */
class Ecran {
    private static final int DAYS = 7;
    /** Un oubli d'Android ne doit pas compter une nuit entière. */
    private static final long LONGEST = 4 * 3_600_000L;

    static String state(Activity app) {
        if (app.getSystemService(UsageStatsManager.class) == null) return "absent";
        AppOpsManager ops = app.getSystemService(AppOpsManager.class);
        int mode = ops.checkOpNoThrow(AppOpsManager.OPSTR_GET_USAGE_STATS, Process.myUid(), app.getPackageName());
        return mode == AppOpsManager.MODE_ALLOWED ? "ok" : "permission";
    }

    /** Android n'accorde cet accès que depuis sa propre page de réglages. */
    static Intent[] settings(Activity app) {
        Uri self = Uri.fromParts("package", app.getPackageName(), null);
        return new Intent[]{new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS, self), new Intent(Settings.ACTION_USAGE_ACCESS_SETTINGS)};
    }

    /** Répond {"2026-01-31": 182} : les minutes où une appli était devant, écran allumé. */
    static void read(Activity app, Consumer<String> answer) {
        if (!state(app).equals("ok")) return;
        new Thread(() -> {
            try {
                answer.accept(minutes(app).toString());
            } catch (JSONException | RuntimeException e) {
                answer.accept("{}");
            }
        }).start();
    }

    private static JSONObject minutes(Activity app) throws JSONException {
        long now = System.currentTimeMillis();
        long start = LocalDate.now().minusDays(DAYS - 1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli();
        UsageEvents events = app.getSystemService(UsageStatsManager.class).queryEvents(start, now);
        Map<LocalDate, Long> total = new HashMap<>();
        Set<String> front = new HashSet<>();
        long since = 0;
        UsageEvents.Event e = new UsageEvents.Event();
        while (events != null && events.getNextEvent(e)) {
            String screen = e.getPackageName() + "/" + e.getClassName();
            int type = e.getEventType();
            boolean before = !front.isEmpty();
            if (type == UsageEvents.Event.MOVE_TO_FOREGROUND) front.add(screen);
            // 23 : écran d'appli arrêté. 16 et 26 : téléphone en veille, puis éteint.
            else if (type == UsageEvents.Event.MOVE_TO_BACKGROUND || type == 23) front.remove(screen);
            else if (type == 16 || type == 26) front.clear();
            else continue;
            if (!before && !front.isEmpty()) since = e.getTimeStamp();
            if (before && front.isEmpty()) add(total, since, e.getTimeStamp());
        }
        if (!front.isEmpty()) add(total, since, now);
        JSONObject found = new JSONObject();
        for (Map.Entry<LocalDate, Long> day : total.entrySet()) found.put(day.getKey().toString(), Math.round(day.getValue() / 60_000.0));
        return found;
    }

    /** Une séance à cheval sur minuit compte pour les deux jours. */
    private static void add(Map<LocalDate, Long> total, long from, long to) {
        ZoneId zone = ZoneId.systemDefault();
        to = Math.min(to, from + LONGEST);
        while (from < to) {
            LocalDate day = Instant.ofEpochMilli(from).atZone(zone).toLocalDate();
            long end = Math.min(to, day.plusDays(1).atStartOfDay(zone).toInstant().toEpochMilli());
            total.merge(day, end - from, Long::sum);
            from = end;
        }
    }
}
