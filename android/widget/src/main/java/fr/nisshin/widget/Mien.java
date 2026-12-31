package fr.nisshin.widget;

import android.app.AlarmManager;
import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.graphics.Color;
import android.os.Bundle;
import android.util.Base64;
import android.util.TypedValue;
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
import java.util.Iterator;

/**
 * Un widget composé par la personne. L'app a peint une image par jour et les dépose dans miens.json ; ici, on montre celle du jour. L'heure
 * seule est écrite par Android, qui sait la faire avancer. Chaque widget posé retient lequel il montre.
 */
public abstract class Mien extends AppWidgetProvider {
    private static final String REFRESH = "fr.nisshin.WIDGET";
    private static final String LINKS = "miens";

    /** Le prochain widget posé montrera celui-ci. */
    static final String NEXT = "suivant";

    /** L'aperçu passe d'une appli à l'autre : une image trop lourde ferait échouer la demande. */
    private static final int PREVIEW = 520;

    abstract String[] shapes();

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
        JSONArray all = read(context);
        SharedPreferences links = context.getSharedPreferences(LINKS, Context.MODE_PRIVATE);
        for (int id : ids) {
            String wanted = links.getString(String.valueOf(id), null);
            if (wanted == null) {
                wanted = links.getString(NEXT, "");
                links.edit().putString(String.valueOf(id), wanted).remove(NEXT).apply();
            }
            widgets.updateAppWidget(id, view(context, pick(all, wanted)));
        }
        long midnight = LocalDate.now().plusDays(1).atStartOfDay(ZoneId.systemDefault()).toInstant().toEpochMilli();
        PendingIntent refresh = PendingIntent.getBroadcast(context, 0, new Intent(context, getClass()).setAction(REFRESH),
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        context.getSystemService(AlarmManager.class).set(AlarmManager.RTC, midnight + 5_000, refresh);
    }

    @Override
    public void onDeleted(Context context, int[] ids) {
        SharedPreferences.Editor links = context.getSharedPreferences(LINKS, Context.MODE_PRIVATE).edit();
        for (int id : ids) links.remove(String.valueOf(id));
        links.apply();
    }

    /** Le widget tel qu'il sera, pour la fenêtre où Android demande où le poser. null : pas encore peint, Android montre l'exemple. */
    public static Bundle preview(Context context, String wanted) {
        JSONArray all = read(context);
        for (int i = 0; i < all.length(); i++) {
            JSONObject one = all.optJSONObject(i);
            if (one == null || !wanted.equals(one.optString("id")) || today(one.optJSONObject("images")) == null) continue;
            Bundle extras = new Bundle();
            extras.putParcelable(AppWidgetManager.EXTRA_APPWIDGET_PREVIEW, view(context, one, PREVIEW));
            return extras;
        }
        return null;
    }

    private static JSONArray read(Context context) {
        try {
            byte[] file = Files.readAllBytes(context.getFileStreamPath("miens.json").toPath());
            return new JSONArray(new String(file, StandardCharsets.UTF_8));
        } catch (IOException | JSONException e) {
            return new JSONArray();
        }
    }

    /** Celui qu'on voulait ; sinon le premier de cette forme, puis le premier tout court. */
    private JSONObject pick(JSONArray all, String wanted) {
        JSONObject same = null;
        for (int i = 0; i < all.length(); i++) {
            JSONObject one = all.optJSONObject(i);
            if (one == null) continue;
            if (wanted.equals(one.optString("id"))) return one;
            for (String shape : shapes()) if (same == null && shape.equals(one.optString("forme"))) same = one;
        }
        return same != null ? same : all.optJSONObject(0);
    }

    private static RemoteViews view(Context context, JSONObject mine) {
        return view(context, mine, 0);
    }

    /** widest : largeur à ne pas dépasser, ou 0. */
    private static RemoteViews view(Context context, JSONObject mine, int widest) {
        RemoteViews v = new RemoteViews(context.getPackageName(), R.layout.mien);
        String day = mine == null ? null : today(mine.optJSONObject("images"));
        Bitmap picture = day == null ? null : decode(mine.optJSONObject("images").optString(day));
        v.setViewVisibility(R.id.vide, picture == null ? View.VISIBLE : View.GONE);
        v.setViewVisibility(R.id.heure, View.GONE);
        v.setOnClickPendingIntent(android.R.id.background, open(context, mine == null ? "Accueil" : mine.optString("page", "Accueil")));
        boolean micro = picture != null && mine.optBoolean("micro");
        v.setViewVisibility(R.id.micro, micro ? View.VISIBLE : View.GONE);
        if (picture == null) return v;
        if (micro) v.setOnClickPendingIntent(R.id.micro, open(context, "Raconte"));
        if (widest > 0 && picture.getWidth() > widest)
            picture = Bitmap.createScaledBitmap(picture, widest, picture.getHeight() * widest / picture.getWidth(), true);
        v.setImageViewBitmap(R.id.image, picture);
        JSONObject said = mine.optJSONObject("dits");
        v.setContentDescription(R.id.image, said == null ? "" : said.optString(day));
        String clock = mine.optString("heure");
        if (!clock.isEmpty()) {
            v.setViewVisibility(R.id.heure, View.VISIBLE);
            // À gauche, elle laisse sa place au reste ; seule, elle prend tout.
            v.setViewVisibility(R.id.reste, clock.equals("gauche") ? View.VISIBLE : View.GONE);
            boolean low = "bandeau".equals(mine.optString("forme"));
            v.setTextViewTextSize(R.id.horloge, TypedValue.COMPLEX_UNIT_SP, low ? 28 : 38);
            int ink = color(mine.optString("encre"));
            v.setTextColor(R.id.horloge, ink);
            v.setTextColor(R.id.date, ink);
        }
        return v;
    }

    /** Le jour à montrer : aujourd'hui ; l'app pas ouverte depuis longtemps, le dernier préparé. */
    private static String today(JSONObject pictures) {
        if (pictures == null) return null;
        String now = LocalDate.now().toString();
        String best = null;
        for (Iterator<String> days = pictures.keys(); days.hasNext(); ) {
            String day = days.next();
            if (day.compareTo(now) <= 0 && (best == null || day.compareTo(best) > 0)) best = day;
        }
        return best;
    }

    private static Bitmap decode(String picture) {
        byte[] png = Base64.decode(picture, Base64.DEFAULT);
        return BitmapFactory.decodeByteArray(png, 0, png.length);
    }

    private static int color(String name) {
        try {
            return Color.parseColor(name);
        } catch (IllegalArgumentException e) {
            return Color.WHITE;
        }
    }

    private static PendingIntent open(Context context, String page) {
        Intent intent = new Intent(Intent.ACTION_MAIN)
                .setClassName(context, "fr.nisshin.app.MainActivity")
                .putExtra("page", page)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
        return PendingIntent.getActivity(context, ("mien" + page).hashCode(), intent,
                PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
    }
}
