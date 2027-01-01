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
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.os.Build;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.io.InputStream;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.LocalTime;
import java.time.ZoneId;
import java.time.format.DateTimeParseException;

/**
 * Les notifications ludiques. La page dépose les questions des jours qui viennent ; chacune s'affiche à son heure avec ses réponses
 * en boutons. En toucher une la referme sans ouvrir l'app, et sans dire si c'était la bonne. Le soir, une dernière donne le résultat.
 */
public class Ludique extends BroadcastReceiver {
    private static final String ASK = "fr.nisshin.QUESTION";
    private static final String ANSWER = "fr.nisshin.REPONSE";
    private static final String RESULT = "fr.nisshin.RESULTAT";
    private static final String TIRED = "fr.nisshin.LASSE";
    private static final String CLOSE = "fr.nisshin.FERMER";
    private static final String CHANNEL = "ludique";
    /** Le même, avec le son du téléphone : Android ne laisse plus changer l'importance d'un canal une fois créé. */
    private static final String CHANNEL_SOUND = "ludique-son";
    private static final int QUESTION = 2, EVENING = 3;
    /** « Continuer » : on ne repose pas la question avant longtemps. */
    private static final int PATIENCE = -40;
    /** Une réponse se garde un mois : la page peut ne pas être ouverte tout de suite. */
    private static final long MONTH = 31L * 24 * 60 * 60 * 1000;
    /** Une alarme en retard de plus que cela n'intéresse plus personne : téléphone éteint, par exemple. */
    private static final long LATE = 2L * 60 * 60 * 1000;

    static void save(Context context, String content) {
        memory(context).edit().putString("contenu", content).apply();
        schedule(context);
        if (!read(context).optBoolean("actif")) context.getSystemService(NotificationManager.class).cancel(QUESTION);
    }

    /** Ce qui a été répondu : [{t, r}]. La page les range, autant de fois qu'elle les lit. */
    static String answers(Context context) {
        return memory(context).getString("reponses", "[]");
    }

    /** Répondu dans l'app : la notification n'a plus rien à demander. */
    static void answered(Context context, String question, int answer) {
        try {
            keep(context, Long.parseLong(question), answer);
        } catch (NumberFormatException e) {
            // Rien à garder.
        }
    }

    /** La notification affichée n'a plus rien à demander : son bouton vient d'ouvrir l'app. */
    static void close(Context context) {
        context.getSystemService(NotificationManager.class).cancel(QUESTION);
    }

    /** Ce qui a été répondu à « On continue ? », une seule fois : « 1 » pour une par jour, « 2 » pour arrêter. */
    static String tiredAnswer(Context context) {
        String answer = memory(context).getString("lasse", "");
        if (!answer.isEmpty()) memory(context).edit().remove("lasse").apply();
        return answer;
    }

    private static SharedPreferences memory(Context context) {
        return context.getSharedPreferences("ludique", Context.MODE_PRIVATE);
    }

    private static JSONObject read(Context context) {
        try {
            return new JSONObject(memory(context).getString("contenu", "{}"));
        } catch (JSONException e) {
            return new JSONObject();
        }
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        String action = intent.getAction();
        if (ASK.equals(action)) ask(context, intent.getLongExtra("t", 0));
        else if (ANSWER.equals(action)) keep(context, intent.getLongExtra("t", 0), intent.getIntExtra("r", -1));
        else if (RESULT.equals(action)) result(context);
        else if (TIRED.equals(action)) tired(context, intent.getIntExtra("r", 0));
        else if (CLOSE.equals(action)) close(context);
        schedule(context);
    }

    /** Pose l'alarme de la prochaine question, et celle du résultat. */
    private static void schedule(Context context) {
        JSONObject content = read(context);
        boolean on = content.optBoolean("actif");
        long now = System.currentTimeMillis(), next = 0;
        JSONArray questions = content.optJSONArray("questions");
        for (int i = 0; on && questions != null && i < questions.length() && next == 0; i++) {
            long t = questions.optJSONObject(i) == null ? 0 : questions.optJSONObject(i).optLong("t");
            if (t > now) next = t;
        }
        ring(context, 10, new Intent(context, Ludique.class).setAction(ASK).putExtra("t", next), next);
        LocalTime evening = on ? parse(content.optString("soir")) : null;
        long time = 0;
        if (evening != null) {
            LocalDateTime at = LocalDate.now().atTime(evening);
            if (!at.isAfter(LocalDateTime.now())) at = at.plusDays(1);
            time = at.atZone(ZoneId.systemDefault()).toInstant().toEpochMilli();
        }
        ring(context, 11, new Intent(context, Ludique.class).setAction(RESULT), time);
    }

    private static void ring(Context context, int code, Intent intent, long time) {
        AlarmManager alarms = context.getSystemService(AlarmManager.class);
        PendingIntent alarm = PendingIntent.getBroadcast(context, code, intent,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        alarms.cancel(alarm);
        if (time == 0) return;
        if (Build.VERSION.SDK_INT < 31 || alarms.canScheduleExactAlarms()) {
            alarms.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, alarm);
        } else {
            alarms.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, time, alarm);
        }
    }

    private static LocalTime parse(String hour) {
        try {
            return LocalTime.parse(hour);
        } catch (DateTimeParseException e) {
            return null;
        }
    }

    private static JSONObject find(JSONObject content, long t) {
        JSONArray questions = content.optJSONArray("questions");
        for (int i = 0; questions != null && i < questions.length(); i++) {
            JSONObject question = questions.optJSONObject(i);
            if (question != null && question.optLong("t") == t) return question;
        }
        return null;
    }

    private static Notification.Builder face(Context context, JSONObject content) {
        NotificationManager notifications = context.getSystemService(NotificationManager.class);
        boolean sound = content.optBoolean("son");
        String channel = sound ? CHANNEL_SOUND : CHANNEL;
        notifications.createNotificationChannel(new NotificationChannel(channel, content.optString("canal", "Nisshin"),
                sound ? NotificationManager.IMPORTANCE_DEFAULT : NotificationManager.IMPORTANCE_LOW));
        notifications.deleteNotificationChannel(sound ? CHANNEL : CHANNEL_SOUND);
        return new Notification.Builder(context, channel)
                .setSmallIcon(R.drawable.rappel)
                // Chacune son groupe : empilées par Android, les toucher ouvrait l'accueil au lieu de ce qu'elles annoncent.
                .setGroup("question")
                .setColor(0xFFEE5A3F)
                // Rien du journal : elle peut se lire et se toucher sur l'écran verrouillé.
                .setVisibility(Notification.VISIBILITY_PUBLIC)
                .setAutoCancel(true);
    }

    private static PendingIntent open(Context context, int code, String page) {
        Intent open = new Intent(context, MainActivity.class).setAction(Intent.ACTION_MAIN).putExtra("page", page)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(context, code, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    private static Notification.Action button(String label, PendingIntent then) {
        return new Notification.Action.Builder(null, label, then).build();
    }

    private static void ask(Context context, long t) {
        JSONObject content = read(context), question = find(content, t);
        if (question == null || !content.optBoolean("actif") || System.currentTimeMillis() - t > LATE) return;
        JSONArray choices = question.optJSONArray("choix");
        if (choices == null) return;
        String page = question.optString("ouvre");
        if (!page.isEmpty()) {
            invite(context, content, question, page);
            return;
        }
        // Coupées ou ralenties depuis la notification, avant que l'app ait été rouverte.
        String slowed = memory(context).getString("lasse", "");
        if (slowed.equals("2") || (slowed.equals("1") && LocalDate.now().toString().equals(memory(context).getString("posee", "")))) return;
        int alone = memory(context).getInt("seules", 0);
        JSONObject enough = content.optJSONObject("lasse");
        if (enough != null && alone >= enough.optInt("apres", Integer.MAX_VALUE)) {
            memory(context).edit().putInt("seules", 0).apply();
            tiredQuestion(context, content, enough);
            return;
        }
        memory(context).edit().putInt("seules", alone + 1).putString("posee", LocalDate.now().toString()).apply();
        String title = question.optString("titre"), text = question.optString("texte");
        Notification.Builder face = face(context, content).setContentTitle(title).setContentText(text)
                .setContentIntent(open(context, 20, "Appris"));
        Bitmap picture = picture(context, question.optString("img"));
        face.setStyle(picture == null ? new Notification.BigTextStyle().bigText(text)
                : new Notification.BigPictureStyle().bigPicture(picture).setBigContentTitle(title).setSummaryText(text));
        for (int i = 0; i < choices.length() && i < 3; i++) {
            Intent answer = new Intent(context, Ludique.class).setAction(ANSWER).putExtra("t", t).putExtra("r", i);
            face.addAction(button(choices.optString(i), PendingIntent.getBroadcast(context, 30 + i, answer,
                    PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT)));
        }
        context.getSystemService(NotificationManager.class).notify(QUESTION, face.build());
    }

    /** L'instant au hasard, ou la quête : toucher ouvre l'app au bon endroit, l'autre bouton referme. */
    private static void invite(Context context, JSONObject content, JSONObject invitation, String page) {
        JSONArray choices = invitation.optJSONArray("choix");
        String text = invitation.optString("texte");
        PendingIntent open = open(context, page.equals("Instant") ? 23 : 24, page);
        Notification.Builder face = face(context, content).setContentTitle(invitation.optString("titre")).setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text)).setContentIntent(open)
                .addAction(button(choices.optString(0), open))
                .addAction(button(choices.optString(1), PendingIntent.getBroadcast(context, 40,
                        new Intent(context, Ludique.class).setAction(CLOSE), PendingIntent.FLAG_IMMUTABLE)));
        // Un instant passé n'est plus « maintenant ».
        if (page.equals("Instant")) face.setTimeoutAfter(30L * 60 * 1000);
        context.getSystemService(NotificationManager.class).notify(QUESTION, face.build());
    }

    private static void tiredQuestion(Context context, JSONObject content, JSONObject asked) {
        JSONArray choices = asked.optJSONArray("choix");
        String text = asked.optString("texte");
        Notification.Builder face = face(context, content).setContentTitle(asked.optString("titre")).setContentText(text)
                .setStyle(new Notification.BigTextStyle().bigText(text));
        for (int i = 0; choices != null && i < choices.length() && i < 3; i++) {
            face.addAction(button(choices.optString(i), PendingIntent.getBroadcast(context, 41 + i,
                    new Intent(context, Ludique.class).setAction(TIRED).putExtra("r", i),
                    PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT)));
        }
        context.getSystemService(NotificationManager.class).notify(QUESTION, face.build());
    }

    private static void tired(Context context, int answer) {
        close(context);
        SharedPreferences.Editor memory = memory(context).edit().putInt("seules", answer == 0 ? PATIENCE : 0);
        if (answer > 0) memory.putString("lasse", String.valueOf(answer));
        memory.commit();
    }

    private static Bitmap picture(Context context, String name) {
        // Le nom vient de la page : rien d'autre qu'un fichier du dossier des tableaux.
        if (!name.matches("[a-z0-9-]+")) return null;
        try (InputStream file = context.getAssets().open("oeuvres/" + name + ".webp")) {
            return BitmapFactory.decodeStream(file);
        } catch (IOException e) {
            return null;
        }
    }

    private static synchronized void keep(Context context, long t, int answer) {
        context.getSystemService(NotificationManager.class).cancel(QUESTION);
        JSONObject question = find(read(context), t);
        JSONArray choices = question == null ? null : question.optJSONArray("choix");
        if (choices == null || answer < 0 || answer >= choices.length()) return;
        try {
            JSONArray before = new JSONArray(answers(context)), after = new JSONArray();
            for (int i = 0; i < before.length(); i++) {
                JSONObject old = before.getJSONObject(i);
                // La première réponse compte ; un second appui n'y change rien.
                if (old.optLong("t") == t) return;
                if (System.currentTimeMillis() - old.optLong("t") < MONTH) after.put(old);
            }
            after.put(new JSONObject().put("t", t).put("r", answer));
            // Tout de suite sur le disque : Android peut arrêter l'app juste après.
            memory(context).edit().putInt("seules", 0).putString("reponses", after.toString()).commit();
        } catch (JSONException e) {
            memory(context).edit().remove("reponses").apply();
        }
    }

    /** Les réponses du jour : combien, combien de bonnes, et ce qu'il y a à en retenir. null s'il n'y en a aucune. */
    private static String[] today(Context context, JSONObject content) {
        int good = 0, all = 0;
        StringBuilder names = new StringBuilder();
        try {
            JSONArray answers = new JSONArray(answers(context));
            for (int i = 0; i < answers.length(); i++) {
                JSONObject answer = answers.getJSONObject(i);
                long t = answer.optLong("t");
                JSONObject question = find(content, t);
                if (question == null || !Instant.ofEpochMilli(t).atZone(ZoneId.systemDefault()).toLocalDate().equals(LocalDate.now())) continue;
                all++;
                if (question.optInt("bonne") == answer.optInt("r")) good++;
                String name = question.optString("nom");
                if (!name.isEmpty()) names.append(names.length() > 0 ? " · " : "").append(name);
            }
        } catch (JSONException e) {
            return null;
        }
        if (all == 0) return null;
        String title = content.optString("resultat", "# / #").replaceFirst("#", String.valueOf(good)).replaceFirst("#", String.valueOf(all));
        return new String[]{title, names.length() == 0 ? "" : content.optString("retenir") + names};
    }

    /** Vrai si le résultat part à cette heure : le rappel de la journée lui laisse la place, pour n'en faire qu'une. */
    static boolean takes(Context context, String hour) {
        JSONObject content = read(context);
        return content.optBoolean("actif") && !hour.isEmpty() && hour.equals(content.optString("soir")) && today(context, content) != null;
    }

    private static void result(Context context) {
        JSONObject content = read(context);
        String[] today = content.optBoolean("actif") ? today(context, content) : null;
        if (today == null) return;
        Notification.Builder face = face(context, content).setContentTitle(today[0]).setContentText(today[1])
                .setStyle(new Notification.BigTextStyle().bigText(today[1]))
                .setGroup("resultat")
                .setContentIntent(open(context, 20, "Appris"))
                .addAction(button(content.optString("voir"), open(context, 21, "Appris")));
        if (!Rappel.doneToday(context)) face.addAction(button(content.optString("raconter"), open(context, 22, "Raconte")));
        context.getSystemService(NotificationManager.class).notify(EVENING, face.build());
    }
}
