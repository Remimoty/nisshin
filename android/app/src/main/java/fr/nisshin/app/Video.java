package fr.nisshin.app;

import android.content.ContentResolver;
import android.content.ContentValues;
import android.content.Context;
import android.net.Uri;
import android.os.Build;
import android.os.Environment;
import android.provider.MediaStore;
import android.util.Base64;

import java.io.IOException;
import java.io.OutputStream;

/** Le film d'une saison ou une affiche, rangés dans la galerie. Il arrive de la page par morceaux ; inachevé, il disparaît. */
class Video {
    private final ContentResolver resolver;
    private Uri file;
    private OutputStream out;

    Video(Context context) {
        resolver = context.getContentResolver();
    }

    /** Avant Android 10, ranger dans la galerie demanderait l'accès à tous les fichiers. */
    static boolean possible() {
        return Build.VERSION.SDK_INT >= 29;
    }

    synchronized boolean step(String step, String content, String type) {
        try {
            switch (step) {
                case "debut":
                    drop();
                    if (!possible() || !type.matches("(video|image)/[a-z0-9]+")) return false;
                    boolean film = type.startsWith("video/");
                    ContentValues v = new ContentValues();
                    v.put(MediaStore.MediaColumns.DISPLAY_NAME, content.replaceAll("[/\\\\:*?\"<>|]", "-"));
                    v.put(MediaStore.MediaColumns.MIME_TYPE, type);
                    v.put(MediaStore.MediaColumns.RELATIVE_PATH, (film ? Environment.DIRECTORY_MOVIES : Environment.DIRECTORY_PICTURES) + "/Nisshin");
                    v.put(MediaStore.MediaColumns.IS_PENDING, 1);
                    file = resolver.insert(film ? MediaStore.Video.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY)
                            : MediaStore.Images.Media.getContentUri(MediaStore.VOLUME_EXTERNAL_PRIMARY), v);
                    out = file == null ? null : resolver.openOutputStream(file, "w");
                    return out != null;
                case "suite":
                    if (out == null) return false;
                    out.write(Base64.decode(content, Base64.DEFAULT));
                    return true;
                case "fin":
                    if (out == null) return false;
                    out.close();
                    out = null;
                    ContentValues done = new ContentValues();
                    done.put(MediaStore.MediaColumns.IS_PENDING, 0);
                    resolver.update(file, done, null, null);
                    file = null;
                    return true;
                default:
                    return false;
            }
        } catch (IOException | RuntimeException e) {
            drop();
            return false;
        }
    }

    private void drop() {
        try {
            if (out != null) out.close();
        } catch (IOException ignored) {
            // Il s'efface juste après.
        }
        out = null;
        if (file != null) resolver.delete(file, null, null);
        file = null;
    }
}
