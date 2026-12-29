package fr.nisshin.widget;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.os.Build;
import android.os.Bundle;
import android.util.Base64;
import android.util.SizeF;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.nio.file.Files;
import java.time.LocalDate;
import java.time.ZoneId;
import java.util.Map;

/**
 * Widget de l'écran d'accueil. L'app dessine elle-même l'anneau du jour, à son style, et le dépose dans widget.json avec
 * les mots des prochains jours : ici, on ne fait que les afficher. Le lendemain, l'anneau vide prend le relais tout seul.
 */
abstract class Widget extends AppWidgetProvider {
    private static final String REFRESH = "fr.nisshin.WIDGET";

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (!REFRESH.equals(intent.getAction())) return;
        AppWidgetManager widgets = AppWidgetManager.getInstance(context);
        int[] ids = widgets.getAppWidgetIds(new ComponentName(context, getClass()));
        if (ids.length > 0) onUpdate(context, widgets, ids);
    }

    @Override
    public void onUpdate(Context context, AppWidgetManager widgets, int[] ids) {
        Content content = Content.read(context);
        for (int id : ids) widgets.updateAppWidget(id, views(context, content, widgets.getAppWidgetOptions(id)));
        refreshAtMidnight(context);
    }

    @Override
    public void onAppWidgetOptionsChanged(Context context, AppWidgetManager widgets, int id, Bundle options) {
        onUpdate(context, widgets, new int[]{id});
    }

    /** Après minuit, au prochain réveil du téléphone : aucune raison de le réveiller exprès. */
    private void refreshAtMidnight(Context context) {
        long midnight = LocalDate.now().plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli();
        PendingIntent refresh = PendingIntent.getBroadcast(context, 0, new Intent(context, getClass()).setAction(REFRESH),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        context.getSystemService(AlarmManager.class).set(AlarmManager.RTC, midnight + 5_000, refresh);
    }

    /** Une présentation par taille : Android 12 et plus choisit lui-même la bonne. */
    private static RemoteViews views(Context context, Content content, Bundle options) {
        if (Build.VERSION.SDK_INT >= 31) {
            return new RemoteViews(Map.of(
                    new SizeF(100, 100), small(context, content),
                    new SizeF(230, 100), large(context, content, false),
                    new SizeF(230, 150), large(context, content, true)));
        }
        boolean wide = options.getInt(AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH) >= 230;
        return wide ? large(context, content, options.getInt(AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT) >= 150)
                : small(context, content);
    }

    private static RemoteViews small(Context context, Content content) {
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.petit);
        v.setViewVisibility(R.id.vide, content == null ? View.VISIBLE : View.GONE);
        dress(context, v, content);
        return v;
    }

    private static RemoteViews large(Context context, Content content, boolean example) {
        // Rien à montrer tant que l'app n'a pas été ouverte, ou si elle ne l'a pas été depuis deux semaines.
        if (content == null || content.word == null) return small(context, content);
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.grand);
        dress(context, v, content);
        text(v, R.id.titre, content.json.optString("titre"), content.soft);
        text(v, R.id.mot, content.word.optString("mot"), content.ink);
        text(v, R.id.sens, content.word.optString("sens"), content.ink);
        text(v, R.id.exemple, content.word.optString("exemple"), content.soft);
        v.setViewVisibility(R.id.exemple, example ? View.VISIBLE : View.GONE);
        v.setOnClickPendingIntent(R.id.texte, open(context, "Accueil"));
        return v;
    }

    private static void text(RemoteViews v, int id, String text, int color) {
        v.setTextViewText(id, text);
        v.setTextColor(id, color);
    }

    /** Ce qui est commun aux deux : le fond, l'anneau et le micro. */
    private static void dress(Context context, RemoteViews v, Content content) {
        v.setOnClickPendingIntent(android.R.id.background, open(context, "Tuiles"));
        v.setOnClickPendingIntent(R.id.micro, open(context, "Raconte"));
        if (content == null) {
            v.setInt(R.id.fond, "setColorFilter", 0xFF04070C);
            v.setViewVisibility(R.id.micro, View.GONE);
            return;
        }
        v.setInt(R.id.fond, "setColorFilter", content.color("fond"));
        v.setImageViewBitmap(R.id.decor, content.picture("decor"));
        v.setImageViewBitmap(R.id.anneau, content.picture(content.today ? "anneau" : "anneauVide"));
        v.setContentDescription(R.id.anneau, content.json.optString(content.today ? "etat" : "etatVide"));
        v.setInt(R.id.micro_fond, "setColorFilter", content.color("accent"));
        v.setInt(R.id.micro_icone, "setColorFilter", content.color("surAccent"));
        v.setContentDescription(R.id.micro, content.json.optString("micro"));
    }

    private static PendingIntent open(Context context, String page) {
        Intent intent = new Intent(Intent.ACTION_MAIN)
                .setClassName(context, "fr.nisshin.app.MainActivity")
                .putExtra("page", page)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        // Un numéro par page : sans lui, Android confondrait les trois.
        return PendingIntent.getActivity(context, page.hashCode(), intent,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }

    /** Ce que l'app a déposé pour le widget. */
    private static class Content {
        final JSONObject json;
        final boolean today;
        final JSONObject word;
        final int ink;
        final int soft;

        private Content(JSONObject json) {
            this.json = json;
            String now = LocalDate.now().toString();
            today = now.equals(json.optString("jour"));
            JSONObject found = null;
            JSONArray words = json.optJSONArray("mots");
            for (int i = 0; words != null && i < words.length(); i++) {
                JSONObject candidate = words.optJSONObject(i);
                if (candidate != null && now.equals(candidate.optString("jour"))) found = candidate;
            }
            word = found;
            ink = color("encre");
            soft = color("doux");
        }

        static Content read(Context context) {
            try {
                byte[] file = Files.readAllBytes(context.getFileStreamPath("widget.json").toPath());
                return new Content(new JSONObject(new String(file, StandardCharsets.UTF_8)));
            } catch (IOException | JSONException e) {
                return null;
            }
        }

        int color(String name) {
            try {
                return Color.parseColor(json.optString(name));
            } catch (IllegalArgumentException e) {
                return Color.WHITE;
            }
        }

        Bitmap picture(String name) {
            byte[] png = Base64.decode(json.optString(name), Base64.DEFAULT);
            return BitmapFactory.decodeByteArray(png, 0, png.length);
        }
    }
}
