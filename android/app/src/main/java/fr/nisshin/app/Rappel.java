package fr.nisshin.app;

import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.BitmapFactory;
import android.os.Build;
import android.util.Base64;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;

/**
 * Les rappels du jour, trois au plus. La page dépose les heures, les textes, et la date du jour s'il est déjà rempli : dans
 * ce cas, on se tait (sauf anniversaire ou bilan). Elle peut aussi déposer des phrases personnelles, si la personne les a demandées.
 */
public class Rappel extends BroadcastReceiver {
    private static final String RING = "fr.nisshin.RAPPEL";
    private static final String CHANNEL = "rappels";
    /** Le même, qui vibre : Android ne laisse plus changer la vibration d'un canal une fois créé. */
    private static final String CHANNEL_VIBRATING = "rappels-vibre";
    private static final long[] PATTERN = {0, 400, 200, 400, 200, 600};
    private static final int MAX = 3;
    private static final int NOTIFICATION = 1;

    static void save(Context context, String content) {
        memory(context).edit().putString("contenu", content).apply();
        schedule(context, content);
        if (doneToday(content)) context.getSystemService(NotificationManager.class).cancel(NOTIFICATION);
    }

    private static SharedPreferences memory(Context context) {
        return context.getSharedPreferences("rappels", Context.MODE_PRIVATE);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        String content = memory(context).getString("contenu", "{}");
        if (RING.equals(intent.getAction())) show(context, content, intent.getIntExtra("rang", 0));
        schedule(context, content);
    }

    /** La journée est déjà remplie, d'après la page. */
    static boolean doneToday(Context context) {
        return doneToday(memory(context).getString("contenu", "{}"));
    }

    private static boolean doneToday(String content) {
        try {
            return LocalDate.now().toString().equals(new JSONObject(content).optString("faite"));
        } catch (JSONException e) {
            return false;
        }
    }

    /** Pose la prochaine alarme de chaque heure, et ôte celles qui ne servent plus. */
    private static void schedule(Context context, String content) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        JSONArray hours = null;
        try {
            hours = new JSONObject(content).optJSONArray("heures");
        } catch (JSONException e) {
            // Illisible : aucune alarme.
        }
        for (int i = 0; i < MAX; i++) {
            PendingIntent alarm = PendingIntent.getBroadcast(context, i, new Intent(context, Rappel.class).setAction(RING).putExtra("rang", i),
                    PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
            alarms.cancel(alarm);
            LocalTime hour = hours == null ? null : parse(hours.optString(i));
            if (hour == null) continue;
            LocalDateTime next = LocalDate.now().atTime(hour);
            if (!next.isAfter(LocalDateTime.now())) next = next.plusDays(1);
            long time = next.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
            if (Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms()) {
                alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, alarm);
            } else {
                alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, alarm);
            }
        }
    }

    private static LocalTime parse(String hour) {
        try {
            return LocalTime.parse(hour);
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    private static Notification.Builder face(Context context, String channel, String text) {
        return new Notification.Builder(context, channel)
                .setSmallIcon(R.drawable.rappel)
                .setColor(0xFFEE5A3F)
                .setContentTitle("Nisshin")
                .setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text));
    }

    private static void show(Context context, String content, int rank) {
        String neutral = "", text, page, picture, name = "Nisshin";
        boolean vibrate;
        try {
            JSONObject json = new JSONObject(content);
            JSONArray texts = json.optJSONArray("textes");
            // Un texte différent chaque jour.
            if (texts != null && texts.length() > 0) neutral = texts.optString((int) (LocalDate.now().toEpochDay() % texts.length()));
            name = json.optString("canal", name);
            vibrate = json.optBoolean("vibre");
            JSONObject messages = json.optJSONObject("messages");
            JSONArray today = messages == null ? null : messages.optJSONArray(LocalDate.now().toString());
            JSONObject message = today == null ? null : today.optJSONObject(rank);
            // Seul le carnet de santé rappelle : sans rien à refaire, silence.
            if (message == null && json.optBoolean("seul")) return;
            // Journée déjà remplie : on se tait, sauf pour un anniversaire ou le bilan de la semaine.
            if (doneToday(content) && (message == null || !message.optBoolean("toujours"))) return;
            // Le résultat des notifications ludiques part à la même heure, et propose aussi de raconter sa journée : une seule suffit.
            JSONArray hours = json.optJSONArray("heures");
            if ((message == null || !message.optBoolean("toujours")) && hours != null && Ludique.takes(context, hours.optString(rank))) return;
            text = message == null ? neutral : message.optString("texte", neutral);
            page = message == null ? "Tuiles" : message.optString("page", "Tuiles");
            JSONObject pictures = json.optJSONObject("images");
            picture = message == null || pictures == null ? "" : pictures.optString(message.optString("famille"));
        } catch (JSONException e) {
            return;
        }
        NotificationManager notifications = context.getSystemService(NotificationManager.class);
        String channel = vibrate ? CHANNEL_VIBRATING : CHANNEL;
        NotificationChannel wanted = new NotificationChannel(channel, name, NotificationManager.IMPORTANCE_DEFAULT);
        if (vibrate) {
            wanted.enableVibration(true);
            wanted.setVibrationPattern(PATTERN);
        }
        notifications.createNotificationChannel(wanted);
        // Un seul des deux dans les réglages d'Android ; l'autre y retrouve ses choix s'il revient.
        notifications.deleteNotificationChannel(vibrate ? CHANNEL : CHANNEL_VIBRATING);
        Intent open = new Intent(context, MainActivity.class).setAction(Intent.ACTION_MAIN).putExtra("page", page)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        byte[] png = Base64.decode(picture, Base64.DEFAULT);
        notifications.notify(NOTIFICATION, face(context, channel, text)
                .setLargeIcon(BitmapFactory.decodeByteArray(png, 0, png.length))
                // Si Android cache le contenu sensible sur l'écran verrouillé, seule la phrase neutre s'y voit.
                .setVisibility(Notification.VISIBILITY_PRIVATE)
                .setPublicVersion(face(context, channel, neutral).build())
                .setContentIntent(PendingIntent.getActivity(context, 0, open,
                        PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT))
                .setAutoCancel(true)
                .build());
    }
}
