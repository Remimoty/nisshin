package fr.nisshin.app;

import android.Manifest;
import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.database.Cursor;
import android.graphics.Color;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.provider.CalendarContract;
import android.provider.Settings;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.webkit.WebChromeClient;
import android.webkit.WebResourceRequest;
import android.webkit.WebResourceResponse;
import android.webkit.WebView;
import android.webkit.WebViewClient;
import android.widget.FrameLayout;
import android.widget.Toast;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.time.temporal.JulianFields;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

public class MainActivity extends Activity {
    // Ne jamais changer cette adresse : le journal enregistré y est rattaché.
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final Set<String> METEO = Set.of("api.open-meteo.com", "geocoding-api.open-meteo.com");
    // Même si un texte piégé arrivait dans la page, elle ne pourrait parler qu'à la météo.
    private static final String CSP = "default-src 'none'; script-src " + BuildConfig.SCRIPTS + "; "
            + "style-src 'self' 'unsafe-inline'; font-src 'self'; img-src 'self' data:; "
            + "connect-src https://api.open-meteo.com https://geocoding-api.open-meteo.com; "
            + "base-uri 'none'; form-action 'none'";
    private static final int PICK_FILE = 1;
    private static final int ASK_CALENDAR = 2;
    private static final int ASK_MIC = 3;
    private static final int NEW_COPY = 4;
    private static final int OLD_COPY = 5;

    private WebView web;
    private AudioManager audio;
    private ValueCallback<Uri[]> fileCallback;
    private LocalDate loadedOn;
    private long askedAt;
    private Dictee dictee;
    private Copie copie;
    private Verrou verrou;
    private String dicteeLang;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        audio = getSystemService(AudioManager.class);
        copie = new Copie(this, (type, value) -> tell("copie", type, value));
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.fond));
        root.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        verrou = new Verrou(this, root, () -> {
            if (loadedOn == null) load();
        });
        setContentView(root);

        // Garde la page hors des barres système et au-dessus du clavier.
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets i = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout() | WindowInsets.Type.ime());
                v.setPadding(i.left, i.top, i.right, i.bottom);
                return WindowInsets.CONSUMED;
            });
        }

        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setAllowFileAccess(false);
        web.getSettings().setAllowContentAccess(false);
        web.getSettings().setUserAgentString(web.getSettings().getUserAgentString() + " NisshinApp");
        web.addJavascriptInterface(new Telephone(root), "Telephone");
        web.setWebViewClient(new Client());
        web.setWebChromeClient(new Chrome());
        // Verrou mis : la page n'est même pas chargée avant que la personne soit reconnue.
        if (!verrou.closed()) load();
    }

    @Override
    protected void onStart() {
        super.onStart();
        verrou.back();
    }

    @Override
    protected void onStop() {
        verrou.away();
        super.onStop();
    }

    /** Seule notre page, livrée avec l'app, est chargée ici : elle peut colorer les barres du téléphone. */
    private class Telephone {
        private final FrameLayout root;

        Telephone(FrameLayout root) {
            this.root = root;
        }

        @JavascriptInterface
        public String copieChiffree() {
            return copie.secrecy();
        }

        @JavascriptInterface
        public void copieChiffrer(String password) {
            copie.protect(password);
        }

        @JavascriptInterface
        public void copieOuvrir(String password) {
            copie.open(password);
        }

        @JavascriptInterface
        public String protection() {
            return "{\"possible\":" + verrou.possible() + ",\"verrou\":" + verrou.on() + ",\"discret\":" + verrou.discreet()
                    + ",\"captures\":" + (Build.VERSION.SDK_INT >= 33) + "}";
        }

        /** Mettre ou ôter le verrou demande de prouver qui on est. */
        @JavascriptInterface
        public void verrouiller(boolean on) {
            runOnUiThread(() -> verrou.ask(ok -> {
                if (ok) verrou.set(on);
                tell("verrou", ok ? "regle" : "non", null);
            }));
        }

        @JavascriptInterface
        public void identite() {
            runOnUiThread(() -> verrou.ask(ok -> tell("verrou", ok ? "ok" : "non", null)));
        }

        @JavascriptInterface
        public void discretion(boolean on) {
            verrou.setDiscreet(on);
        }

        /** Événements du jour des agendas Google visibles sur ce téléphone, sans ceux que l'on a refusés. */
        @JavascriptInterface
        public String agenda() {
            JSONObject answer = new JSONObject();
            try {
                if (checkSelfPermission(Manifest.permission.READ_CALENDAR) != PackageManager.PERMISSION_GRANTED) {
                    return answer.put("etat", "permission").toString();
                }
                String google = googleCalendars();
                if (google.isEmpty()) return answer.put("etat", "aucun").toString();
                JSONArray events = new JSONArray();
                long today = LocalDate.now().getLong(JulianFields.JULIAN_DAY);
                Uri uri = CalendarContract.Instances.CONTENT_BY_DAY_URI.buildUpon()
                        .appendPath(String.valueOf(today)).appendPath(String.valueOf(today)).build();
                String[] columns = {CalendarContract.Instances.TITLE, CalendarContract.Instances.BEGIN,
                        CalendarContract.Instances.END, CalendarContract.Instances.ALL_DAY};
                String shown = CalendarContract.Instances.CALENDAR_ID + " IN (" + google + ") AND ("
                        + CalendarContract.Instances.SELF_ATTENDEE_STATUS + " IS NULL OR "
                        + CalendarContract.Instances.SELF_ATTENDEE_STATUS + "!="
                        + CalendarContract.Attendees.ATTENDEE_STATUS_DECLINED + ")";
                try (Cursor c = getContentResolver().query(uri, columns, shown, null,
                        CalendarContract.Instances.ALL_DAY + " DESC, " + CalendarContract.Instances.BEGIN)) {
                    while (c != null && c.moveToNext()) {
                        events.put(new JSONObject().put("titre", c.getString(0)).put("debut", c.getLong(1))
                                .put("fin", c.getLong(2)).put("jour", c.getInt(3) == 1));
                    }
                }
                return answer.put("etat", "ok").put("evenements", events).toString();
            } catch (JSONException | RuntimeException e) {
                return "{\"etat\":\"erreur\"}";
            }
        }

        /** Numéros des agendas affichés d'un compte Google, séparés par des virgules. Les autres (Samsung, téléphone…) sont ignorés. */
        private String googleCalendars() {
            StringBuilder ids = new StringBuilder();
            String shown = CalendarContract.Calendars.ACCOUNT_TYPE + "='com.google' AND "
                    + CalendarContract.Calendars.VISIBLE + "=1";
            try (Cursor c = getContentResolver().query(CalendarContract.Calendars.CONTENT_URI,
                    new String[]{CalendarContract.Calendars._ID}, shown, null, null)) {
                while (c != null && c.moveToNext()) ids.append(ids.length() == 0 ? "" : ",").append(c.getLong(0));
            }
            return ids.toString();
        }

        @JavascriptInterface
        public void autoriserAgenda() {
            runOnUiThread(() -> {
                askedAt = SystemClock.elapsedRealtime();
                requestPermissions(new String[]{Manifest.permission.READ_CALENDAR}, ASK_CALENDAR);
            });
        }

        @JavascriptInterface
        public void ecouter(String lang) {
            runOnUiThread(() -> {
                dicteeLang = lang;
                if (checkSelfPermission(Manifest.permission.RECORD_AUDIO) == PackageManager.PERMISSION_GRANTED) {
                    listen();
                    return;
                }
                askedAt = SystemClock.elapsedRealtime();
                requestPermissions(new String[]{Manifest.permission.RECORD_AUDIO}, ASK_MIC);
            });
        }

        @JavascriptInterface
        public void arreter(boolean cancel) {
            runOnUiThread(() -> {
                if (dictee == null) return;
                if (cancel) dictee.cancel(); else dictee.stop();
            });
        }

        @JavascriptInterface
        public String copieLieu() {
            return copie.place();
        }

        @JavascriptInterface
        public void copieEcrire(String journal) {
            copie.write(journal);
        }

        @JavascriptInterface
        public void copieChoisir(boolean existing) {
            runOnUiThread(() -> {
                try {
                    startActivityForResult(Copie.picker(existing), existing ? OLD_COPY : NEW_COPY);
                } catch (ActivityNotFoundException e) {
                    tell("copie", "rate", null);
                }
            });
        }

        @JavascriptInterface
        public void copieAdopter() {
            copie.adopt();
        }

        @JavascriptInterface
        public void copieOublier() {
            copie.forget();
        }

        @JavascriptInterface
        public void barres(int red, int green, int blue, boolean light) {
            runOnUiThread(() -> {
                int color = Color.rgb(red, green, blue);
                root.setBackgroundColor(color);
                web.setBackgroundColor(color);
                getWindow().setStatusBarColor(color);
                getWindow().setNavigationBarColor(color);
                int flags = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR | View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
                View decor = getWindow().getDecorView();
                int now = decor.getSystemUiVisibility();
                decor.setSystemUiVisibility(light ? now | flags : now & ~flags);
            });
        }
    }

    /** Appelle une fonction de la page. Le texte passe par JSONObject.quote : il ne peut pas devenir du code. */
    private void tell(String function, String type, Object value) {
        runOnUiThread(() -> {
            if (isDestroyed()) return;
            web.evaluateJavascript("window." + function + "&&" + function + "(" + JSONObject.quote(type) + ","
                    + (value instanceof String ? JSONObject.quote((String) value) : String.valueOf(value)) + ")", null);
        });
    }

    private void listen() {
        if (dictee != null) dictee.cancel();
        dictee = new Dictee(this, dicteeLang, (type, value) -> tell("voix", type, value));
        dictee.start();
    }

    private void load() {
        loadedOn = LocalDate.now();
        web.loadUrl(HOME);
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        verrou.askIfClosed();
        if (loadedOn == null) return;
        // La page fixe la date du jour à son ouverture : on la recharge si la date a changé.
        if (!LocalDate.now().equals(loadedOn)) load();
        else {
            showMediaState();
            web.evaluateJavascript("window.revenir&&revenir()", null);
        }
    }

    @Override
    protected void onPause() {
        // Le micro ne reste jamais ouvert quand l'app n'est plus devant.
        if (dictee != null) dictee.leave();
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        if (dictee != null) dictee.cancel();
        web.destroy();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (verrou.closed()) {
            moveTaskToBack(true);
            return;
        }
        web.evaluateJavascript("(()=>{const b=document.getElementById('back');"
                + "if(b)b.click();return !!b})()", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request == Verrou.REQUEST) {
            verrou.answer(result == RESULT_OK);
            return;
        }
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
        // Un sélecteur piégé pourrait désigner un fichier interne de l'app : seuls les documents partagés sont acceptés.
        if (uri != null && !"content".equals(uri.getScheme())) uri = null;
        if (uri != null && request == NEW_COPY) copie.create(uri);
        if (uri != null && request == OLD_COPY) copie.read(uri);
        if (request != PICK_FILE || fileCallback == null) return;
        fileCallback.onReceiveValue(uri == null ? null : new Uri[]{uri});
        fileCallback = null;
    }

    private void openOutside(Uri url) {
        String scheme = url.getScheme();
        if ("nisshin".equals(scheme)) {
            media(String.valueOf(url.getLastPathSegment()), url.getQueryParameter("rien"));
            return;
        }
        if (!"https".equals(scheme) && !"http".equals(scheme)) return;
        String host = String.valueOf(url.getHost());
        Intent app = ("." + host).endsWith(".lexu.fr") ? installedApp("lexu")
                : ("." + host).endsWith(".letterboxd.com") ? installedApp("letterboxd") : null;
        if (app == null || !start(app)) start(new Intent(Intent.ACTION_VIEW, url));
    }

    /** Même signal qu'une touche de casque : Android le remet à la dernière appli de musique utilisée. */
    private void media(String action, String nothingToPlay) {
        int key = "pause".equals(action) ? KeyEvent.KEYCODE_MEDIA_PAUSE
                : "next".equals(action) ? KeyEvent.KEYCODE_MEDIA_NEXT : KeyEvent.KEYCODE_MEDIA_PLAY;
        audio.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_DOWN, key));
        audio.dispatchMediaKeyEvent(new KeyEvent(KeyEvent.ACTION_UP, key));
        web.postDelayed(this::showMediaState, 800);
        web.postDelayed(this::showMediaState, 2500);
        // Une appli de musique fermée peut mettre quelques secondes à redémarrer.
        web.postDelayed(() -> {
            showMediaState();
            if (key == KeyEvent.KEYCODE_MEDIA_PLAY && !audio.isMusicActive() && nothingToPlay != null && hasWindowFocus()) {
                Toast.makeText(this, nothingToPlay, Toast.LENGTH_LONG).show();
            }
        }, 6000);
    }

    private void showMediaState() {
        if (isDestroyed()) return;
        web.evaluateJavascript("window.mediaState&&mediaState(" + audio.isMusicActive() + ")", null);
    }

    private boolean start(Intent intent) {
        try {
            startActivity(intent);
            return true;
        } catch (ActivityNotFoundException | SecurityException e) {
            return false;
        }
    }

    /** Cherche une appli par le nom affiché sous son icône, y compris une appli web installée. */
    private Intent installedApp(String name) {
        Intent launchers = new Intent(Intent.ACTION_MAIN).addCategory(Intent.CATEGORY_LAUNCHER);
        for (ResolveInfo info : getPackageManager().queryIntentActivities(launchers, 0)) {
            String label = info.loadLabel(getPackageManager()).toString().toLowerCase(Locale.ROOT);
            if (label.contains(name)) {
                return new Intent(launchers)
                        .setComponent(new ComponentName(info.activityInfo.packageName, info.activityInfo.name))
                        .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK);
            }
        }
        return null;
    }

    @Override
    public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        if (request != ASK_CALENDAR && request != ASK_MIC) return;
        boolean granted = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
        // Après deux refus, Android ne pose plus la question : on ouvre la page de réglages de l'app.
        if (!granted && SystemClock.elapsedRealtime() - askedAt < 500) {
            start(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null)));
        }
        if (request == ASK_CALENDAR) web.evaluateJavascript("window.revenir&&revenir()", null);
        else if (granted) listen();
        else tell("voix", "erreur", "permission");
    }

    private class Chrome extends WebChromeClient {
        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = callback;
            boolean image = String.join(",", params.getAcceptTypes()).contains("image");
            Intent pick = new Intent(Intent.ACTION_GET_CONTENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(image ? "image/*" : "*/*");
            try {
                startActivityForResult(pick, PICK_FILE);
                return true;
            } catch (ActivityNotFoundException e) {
                fileCallback = null;
                return false;
            }
        }
    }

    private class Client extends WebViewClient {
        @Override
        public void onPageFinished(WebView view, String url) {
            showMediaState();
        }

        @Override
        public boolean shouldOverrideUrlLoading(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            if (HOST.equals(url.getHost())) return false;
            openOutside(url);
            return true;
        }

        @Override
        public WebResourceResponse shouldInterceptRequest(WebView view, WebResourceRequest request) {
            Uri url = request.getUrl();
            // Seules les adresses de la météo sont joignables ; null laisse passer la requête.
            if (METEO.contains(String.valueOf(url.getHost())) && "https".equals(url.getScheme())) return null;
            if (!HOST.equals(url.getHost()) || url.getPath() == null) return refused();
            String path = url.getPath().substring(1);
            String type = path.endsWith(".html") ? "text/html"
                    : path.endsWith(".webp") ? "image/webp"
                    : path.endsWith(".css") ? "text/css"
                    : path.endsWith(".js") ? "text/javascript"
                    : path.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
            try {
                WebResourceResponse file = new WebResourceResponse(type, type.startsWith("text") ? "utf-8" : null,
                        getAssets().open(path));
                file.setResponseHeaders(Map.of("Content-Security-Policy", CSP));
                return file;
            } catch (IOException e) {
                return refused();
            }
        }

        private WebResourceResponse refused() {
            return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null,
                    new ByteArrayInputStream(new byte[0]));
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            recreate();
            return true;
        }
    }
}
