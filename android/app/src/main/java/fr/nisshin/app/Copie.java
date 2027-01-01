package fr.nisshin.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.UriPermission;
import android.database.Cursor;
import android.net.Uri;
import android.provider.DocumentsContract;

import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayOutputStream;
import java.io.FileNotFoundException;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.security.GeneralSecurityException;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

import javax.crypto.SecretKey;

/**
 * La copie du journal dans un fichier choisi par la personne, en principe sur son Google Drive.
 * Android ne donne accès qu'à ce fichier : l'app ne voit ni le compte Google, ni le reste du Drive.
 */
class Copie {
    interface Suite {
        void dire(String type, Object value);
    }

    private static final int ACCESS = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
    private static final int MAX_BYTES = 60_000_000;

    private final Context context;
    private final SharedPreferences memory;
    private final Suite suite;
    // Un seul fil : deux écritures ne peuvent pas se mélanger.
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private volatile Uri waiting;
    // Sauvegarde chiffrée en attente de son mot de passe, puis la clé qui l'a ouverte.
    private volatile JSONObject closed;
    private volatile byte[] openedWith;

    Copie(Context context, Suite suite) {
        this.context = context.getApplicationContext();
        this.suite = suite;
        memory = this.context.getSharedPreferences("copie", Context.MODE_PRIVATE);
        // Celle d'un envoi passé n'a plus à rester là.
        PieceJointe.file(this.context).delete();
    }

    static Intent picker(boolean existing) {
        Intent pick = new Intent(existing ? Intent.ACTION_OPEN_DOCUMENT : Intent.ACTION_CREATE_DOCUMENT)
                .addCategory(Intent.CATEGORY_OPENABLE)
                .setType(existing ? "*/*" : "application/json");
        return existing ? pick : pick.putExtra(Intent.EXTRA_TITLE, "nisshin-sauvegarde.json");
    }

    /** Le fichier retenu, seulement si Android nous y donne toujours accès. */
    private Uri target() {
        String saved = memory.getString("fichier", null);
        if (saved == null) return null;
        for (UriPermission p : context.getContentResolver().getPersistedUriPermissions()) {
            if (p.isWritePermission() && p.getUri().toString().equals(saved)) return p.getUri();
        }
        return null;
    }

    String place() {
        Uri uri = target();
        if (uri == null) return null;
        String owner = String.valueOf(uri.getAuthority());
        return owner.startsWith("com.google.android.apps.docs") ? "Google Drive" : "fichier hors de Google Drive";
    }

    private boolean keep(Uri uri) {
        try {
            context.getContentResolver().takePersistableUriPermission(uri, ACCESS);
        } catch (SecurityException e) {
            return false;
        }
        Uri before = target();
        memory.edit().putString("fichier", uri.toString()).apply();
        if (before != null && !before.equals(uri)) release(before);
        return true;
    }

    private void release(Uri uri) {
        try {
            context.getContentResolver().releasePersistableUriPermission(uri, ACCESS);
        } catch (SecurityException ignored) {
            // Accès déjà retiré.
        }
    }

    void create(Uri uri) {
        suite.dire(keep(uri) ? "choisi" : "rate", null);
    }

    /** Lit une sauvegarde existante. Elle ne sera réécrite qu'après adopt(), quand la personne aura confirmé. */
    void read(Uri uri) {
        waiting = uri;
        closed = null;
        openedWith = null;
        worker.execute(() -> {
            try {
                String file = content(uri);
                closed = Coffre.closed(file);
                if (closed == null) suite.dire("lu", file);
                else suite.dire("cle", null);
            } catch (IOException | RuntimeException e) {
                suite.dire("lu", "");
            }
        });
    }

    private String content(Uri uri) throws IOException {
        try (InputStream in = context.getContentResolver().openInputStream(uri)) {
            if (in == null) throw new FileNotFoundException();
            ByteArrayOutputStream all = new ByteArrayOutputStream();
            byte[] part = new byte[16384];
            for (int n; (n = in.read(part)) > 0; ) {
                all.write(part, 0, n);
                if (all.size() > MAX_BYTES) throw new IOException("trop gros");
            }
            return new String(all.toByteArray(), StandardCharsets.UTF_8);
        }
    }

    /** La date du fichier, d'après Drive ; 0 s'il ne la dit pas. */
    private long changedAt(Uri uri) {
        try (Cursor c = context.getContentResolver().query(uri,
                new String[]{DocumentsContract.Document.COLUMN_LAST_MODIFIED}, null, null, null)) {
            return c != null && c.moveToFirst() && !c.isNull(0) ? c.getLong(0) : 0;
        } catch (RuntimeException e) {
            return 0;
        }
    }

    /**
     * Relit notre propre copie : l'ordinateur a pu y écrire. « pareil » si elle n'a pas bougé, sans la télécharger. password : vide, sauf
     * quand la clé gardée ici ne sait pas encore relire.
     */
    void reread(String password) {
        Uri uri = target();
        if (uri == null) return;
        worker.execute(() -> {
            try {
                // Drive ne regarde pas de lui-même s'il y a du neuf.
                context.getContentResolver().refresh(uri, null, null);
                long date = changedAt(uri);
                if (date != 0 && date == memory.getLong("relue", 0) && password.isEmpty()) {
                    suite.dire("pareil", null);
                    return;
                }
                String file = content(uri);
                JSONObject closed = Coffre.closed(file);
                if (closed != null) file = unseal(closed, password);
                if (file == null) return;
                memory.edit().putLong("relue", date).apply();
                suite.dire("relu", file);
            } catch (IOException | RuntimeException e) {
                suite.dire("relireRate", null);
            }
        });
    }

    /** null, après l'avoir dit, si la clé manque ou ne convient pas. */
    private String unseal(JSONObject file, String password) {
        try {
            String salt = file.getString("sel");
            if (password.isEmpty()) {
                SecretKey key = salt.equals(memory.getString("sel", null)) ? Coffre.key() : null;
                if (key == null) throw new GeneralSecurityException();
                return Coffre.open(file, key);
            }
            byte[] key = Coffre.derive(password, Coffre.bytes(salt));
            String journal = Coffre.open(file, key);
            Coffre.keep(key);
            memory.edit().putString("sel", salt).commit();
            return journal;
        } catch (GeneralSecurityException | IOException | JSONException | RuntimeException e) {
            suite.dire("relireCle", password.isEmpty() ? null : "faux");
            return null;
        }
    }

    void adopt() {
        Uri uri = waiting;
        waiting = null;
        if (uri == null) return;
        byte[] key = openedWith;
        JSONObject file = closed;
        openedWith = null;
        closed = null;
        // La copie reprise reste chiffrée avec le même mot de passe. Passé par le même fil : fait avant la prochaine écriture.
        if (key != null && file != null) {
            worker.execute(() -> {
                try {
                    Coffre.keep(key);
                    memory.edit().putString("sel", file.optString("sel")).commit();
                } catch (GeneralSecurityException | IOException | RuntimeException e) {
                    suite.dire("rate", null);
                }
            });
        }
        if (!keep(uri)) suite.dire("rate", null);
    }

    void open(String password) {
        worker.execute(() -> {
            JSONObject file = closed;
            if (file == null) return;
            try {
                byte[] key = Coffre.derive(password, Coffre.bytes(file.getString("sel")));
                String journal = Coffre.open(file, key);
                openedWith = key;
                suite.dire("lu", journal);
            } catch (GeneralSecurityException | JSONException | RuntimeException e) {
                suite.dire("cle", "faux");
            }
        });
    }

    /** oui : la copie est chiffrée ; perdue : elle doit l'être mais ce téléphone n'a pas la clé ; non : en clair. */
    String secrecy() {
        if (memory.getString("sel", null) == null) return "non";
        try {
            return Coffre.key() == null ? "perdue" : "oui";
        } catch (GeneralSecurityException | IOException | RuntimeException e) {
            return "perdue";
        }
    }

    /** Un mot de passe vide revient à une copie en clair. */
    void protect(String password) {
        worker.execute(() -> {
            try {
                if (password.isEmpty()) {
                    memory.edit().remove("sel").commit();
                    Coffre.forget();
                } else {
                    byte[] salt = Coffre.newSalt();
                    Coffre.keep(Coffre.derive(password, salt));
                    memory.edit().putString("sel", Coffre.text(salt)).commit();
                }
                suite.dire("chiffre", null);
            } catch (GeneralSecurityException | IOException | RuntimeException e) {
                suite.dire("rate", null);
            }
        });
    }

    void write(String journal) {
        Uri uri = target();
        if (uri == null) return;
        worker.execute(() -> {
            String text = sealed(journal);
            if (text == null) return;
            try (OutputStream out = context.getContentResolver().openOutputStream(uri, "wt")) {
                put(text, out);
            } catch (IOException | RuntimeException e) {
                suite.dire("rate", null);
                return;
            }
            suite.dire("ecrit", null);
        });
    }

    /** Prépare la pièce jointe, puis laisse la suite ouvrir l'appli de mail. */
    void attach(String journal, Runnable then) {
        worker.execute(() -> {
            String text = sealed(journal);
            if (text == null) return;
            try (OutputStream out = new FileOutputStream(PieceJointe.file(context))) {
                put(text, out);
            } catch (IOException | RuntimeException e) {
                suite.dire("rate", null);
                return;
            }
            then.run();
        });
    }

    /** Le texte à écrire, chiffré si la copie a un mot de passe ; null, après l'avoir dit, si on ne peut pas. */
    private String sealed(String journal) {
        String salt = memory.getString("sel", null);
        if (salt == null) return journal;
        try {
            SecretKey key = Coffre.key();
            if (key != null) return Coffre.close(journal, key, salt);
            // Clé perdue : on n'écrit rien plutôt que d'écrire en clair.
            suite.dire("perdue", null);
        } catch (GeneralSecurityException | IOException | JSONException | RuntimeException e) {
            suite.dire("rate", null);
        }
        return null;
    }

    private static void put(String text, OutputStream out) throws IOException {
        if (out == null) throw new FileNotFoundException();
        out.write(text.getBytes(StandardCharsets.UTF_8));
        out.flush();
    }

    void forget() {
        Uri uri = target();
        memory.edit().remove("fichier").apply();
        if (uri != null) release(uri);
    }
}
