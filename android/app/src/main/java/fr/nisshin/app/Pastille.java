package fr.nisshin.app;

import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.nfc.FormatException;
import android.nfc.NdefMessage;
import android.nfc.NdefRecord;
import android.nfc.NfcAdapter;
import android.nfc.Tag;
import android.nfc.tech.Ndef;
import android.nfc.tech.NdefFormatable;
import android.os.Bundle;
import android.os.VibrationEffect;
import android.os.Vibrator;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.IOException;

/**
 * Le téléphone vient de toucher une pastille NFC de Nisshin. Rien ne s'ouvre : un mot à l'écran, et ce qui a été touché se retient
 * pour la page, qui le rangera. Une pastille ne porte qu'un numéro ; ce qu'elle fait est sur ce téléphone.
 */
public class Pastille extends Activity {
    private static final String SCHEME = "nisshin", HOST = "pastille";
    private static final long MONTH = 31L * 24 * 60 * 60 * 1000;
    /** Au-delà, le chrono a été oublié : on repart de zéro. */
    private static final long FORGOTTEN = 6L * 60 * 60 * 1000;
    /** Un contact qui tremble compte pour un seul. */
    private static final long TREMBLE = 3000;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        Uri uri = getIntent().getData();
        if (state == null && uri != null && SCHEME.equals(uri.getScheme()) && HOST.equals(uri.getHost())) {
            touch(String.valueOf(uri.getLastPathSegment()));
        }
        finish();
    }

    static void prepare(Context context, String content) {
        memory(context).edit().putString("contenu", content).apply();
    }

    /** Ce qui a été touché : [{t, id, m}]. La page les range, autant de fois qu'elle les lit. */
    static String touches(Context context) {
        return memory(context).getString("touches", "[]");
    }

    private static SharedPreferences memory(Context context) {
        return context.getSharedPreferences("pastilles", Context.MODE_PRIVATE);
    }

    private void touch(String id) {
        SharedPreferences memory = memory(this);
        long now = System.currentTimeMillis();
        if (id.equals(memory.getString("derniere", "")) && now - memory.getLong("quand", 0) < TREMBLE) return;
        memory.edit().putString("derniere", id).putLong("quand", now).apply();
        JSONObject content, mine = null;
        try {
            content = new JSONObject(memory.getString("contenu", "{}"));
        } catch (JSONException e) {
            content = new JSONObject();
        }
        JSONArray all = content.optJSONArray("pastilles");
        for (int i = 0; all != null && i < all.length(); i++) {
            JSONObject one = all.optJSONObject(i);
            if (one != null && id.equals(one.optString("id"))) mine = one;
        }
        if (mine == null) {
            say(content.optString("inconnue", "Nisshin"));
            return;
        }
        if ("raconte".equals(mine.optString("s"))) {
            startActivity(new Intent(this, MainActivity.class).setAction(Intent.ACTION_MAIN).putExtra("page", "Raconte")
                    .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK));
            return;
        }
        long minutes = 0;
        if ("chrono".equals(mine.optString("s"))) {
            long since = memory.getLong("chrono:" + id, 0);
            if (since == 0 || now - since > FORGOTTEN) {
                memory.edit().putLong("chrono:" + id, now).commit();
                say(mine.optString("debut"));
                return;
            }
            minutes = Math.max(1, Math.round((now - since) / 60000.0));
            memory.edit().remove("chrono:" + id).apply();
        }
        keep(memory, id, now, minutes);
        say(mine.optString("dit").replace("#", String.valueOf(minutes)));
    }

    private static void keep(SharedPreferences memory, String id, long now, long minutes) {
        try {
            JSONArray before = new JSONArray(memory.getString("touches", "[]")), after = new JSONArray();
            for (int i = 0; i < before.length(); i++) {
                if (now - before.getJSONObject(i).optLong("t") < MONTH) after.put(before.getJSONObject(i));
            }
            after.put(new JSONObject().put("t", now).put("id", id).put("m", minutes));
            // Tout de suite sur le disque : Android peut arrêter l'app juste après.
            memory.edit().putString("touches", after.toString()).commit();
        } catch (JSONException e) {
            memory.edit().remove("touches").apply();
        }
    }

    private void say(String text) {
        getSystemService(Vibrator.class).vibrate(VibrationEffect.createOneShot(40, VibrationEffect.DEFAULT_AMPLITUDE));
        Toast.makeText(getApplicationContext(), text, Toast.LENGTH_LONG).show();
    }

    /** « absent », « coupe » ou « ok ». */
    static String state(Context context) {
        NfcAdapter nfc = NfcAdapter.getDefaultAdapter(context);
        return nfc == null ? "absent" : nfc.isEnabled() ? "ok" : "coupe";
    }

    /** Écrit son numéro sur la pastille, et dit comment ça s'est passé : « ecrite », « petite », « protegee » ou « erreur ». */
    static String write(Context context, Tag tag, String id) {
        NdefMessage message = new NdefMessage(NdefRecord.createUri(SCHEME + "://" + HOST + "/" + id),
                // Cette app, et aucune autre, répond à la pastille.
                NdefRecord.createApplicationRecord(context.getPackageName()));
        Ndef written = Ndef.get(tag);
        try {
            if (written != null) {
                try (Ndef open = written) {
                    open.connect();
                    if (!open.isWritable()) return "protegee";
                    if (open.getMaxSize() < message.toByteArray().length) return "petite";
                    open.writeNdefMessage(message);
                }
                return "ecrite";
            }
            NdefFormatable blank = NdefFormatable.get(tag);
            if (blank == null) return "petite";
            try (NdefFormatable open = blank) {
                open.connect();
                open.format(message);
            }
            return "ecrite";
        } catch (IOException | FormatException | RuntimeException e) {
            return "erreur";
        }
    }
}
