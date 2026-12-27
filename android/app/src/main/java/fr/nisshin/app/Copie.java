package fr.nisshin.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.UriPermission;
import android.net.Uri;

import java.io.ByteArrayOutputStream;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.InputStream;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * La copie du journal dans un fichier choisi par la personne, en principe sur son Google Drive.
 * Android ne donne accès qu'à ce fichier : l'app ne voit ni le compte Google, ni le reste du Drive.
 */
class Copie {
    interface Suite {
        void dire(String type, Object value);
    }

    private static final int ACCESS = Intent.FLAG_GRANT_READ_URI_PERMISSION | Intent.FLAG_GRANT_WRITE_URI_PERMISSION;
    private static final int MAX_BYTES = 30_000_000;

    private final Context context;
    private final SharedPreferences memory;
    private final Suite suite;
    // Un seul fil : deux écritures ne peuvent pas se mélanger.
    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private volatile Uri waiting;

    Copie(Context context, Suite suite) {
        this.context = context.getApplicationContext();
        this.suite = suite;
        memory = this.context.getSharedPreferences("copie", Context.MODE_PRIVATE);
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
        worker.execute(() -> {
            try (InputStream in = context.getContentResolver().openInputStream(uri)) {
                if (in == null) throw new FileNotFoundException();
                ByteArrayOutputStream all = new ByteArrayOutputStream();
                byte[] part = new byte[16384];
                for (int n; (n = in.read(part)) > 0; ) {
                    all.write(part, 0, n);
                    if (all.size() > MAX_BYTES) throw new IOException("trop gros");
                }
                suite.dire("lu", new String(all.toByteArray(), StandardCharsets.UTF_8));
            } catch (IOException | RuntimeException e) {
                suite.dire("lu", "");
            }
        });
    }

    void adopt() {
        Uri uri = waiting;
        waiting = null;
        if (uri != null && !keep(uri)) suite.dire("rate", null);
    }

    void write(String journal) {
        Uri uri = target();
        if (uri == null) return;
        worker.execute(() -> {
            try (OutputStream out = context.getContentResolver().openOutputStream(uri, "wt")) {
                if (out == null) throw new FileNotFoundException();
                out.write(journal.getBytes(StandardCharsets.UTF_8));
                out.flush();
            } catch (IOException | RuntimeException e) {
                suite.dire("rate", null);
                return;
            }
            suite.dire("ecrit", null);
        });
    }

    void forget() {
        Uri uri = target();
        memory.edit().clear().apply();
        if (uri != null) release(uri);
    }
}
