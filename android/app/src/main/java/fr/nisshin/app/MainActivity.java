package fr.nisshin.app;

import android.Manifest;
import android.app.Activity;
import android.app.NotificationManager;
import android.appwidget.AppWidgetManager;
import android.content.ActivityNotFoundException;
import android.content.ClipData;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.content.pm.ResolveInfo;
import android.database.Cursor;
import android.graphics.Color;
import android.media.AudioManager;
import android.net.Uri;
import android.nfc.NfcAdapter;
import android.os.Build;
import android.os.Bundle;
import android.os.SystemClock;
import android.print.PrintAttributes;
import android.print.PrintManager;
import android.provider.CalendarContract;
import android.provider.Settings;
import android.view.KeyEvent;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowInsets;
import android.webkit.JavascriptInterface;
import android.webkit.RenderProcessGoneDetail;
import android.webkit.ValueCallback;
import android.view.accessibility.AccessibilityManager;
import android.webkit.PermissionRequest;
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

import fr.nisshin.widget.Mien;

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.format.DateTimeParseException;
import java.time.temporal.JulianFields;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

public class MainActivity extends Activity {
    // Ne jamais changer cette adresse : le journal enregistré y est rattaché.
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    /** La météo, et les affiches de films si la personne les a demandées. */
    private static final Set<String> REACHABLE = Set.of("api.open-meteo.com", "geocoding-api.open-meteo.com",
            "en.wikipedia.org", "fr.wikipedia.org", "upload.wikimedia.org", "api.themoviedb.org", "image.tmdb.org", "api.tvmaze.com",
            "static.tvmaze.com", "openlibrary.org", "covers.openlibrary.org", "musicbrainz.org", "coverartarchive.org");
    // Même si un texte piégé arrivait dans la page, elle ne pourrait parler qu'à ces adresses.
    private static final String CSP = "default-src 'none'; script-src 'self'; "
            + "style-src 'self' 'unsafe-inline'; font-src 'self'; media-src blob:; img-src 'self' data: https://upload.wikimedia.org "
            // Open Library et MusicBrainz rangent leurs images chez Internet Archive.
            + "https://image.tmdb.org https://static.tvmaze.com https://covers.openlibrary.org https://coverartarchive.org https://archive.org https://*.archive.org; "
            + "connect-src 'self' https://api.open-meteo.com https://geocoding-api.open-meteo.com https://en.wikipedia.org https://fr.wikipedia.org "
            + "https://api.themoviedb.org https://api.tvmaze.com https://openlibrary.org https://musicbrainz.org; "
            + "base-uri 'none'; form-action 'none'";
    private static final int PICK_FILE = 1;
    private static final int ASK_CALENDAR = 2;
    private static final int ASK_MIC = 3;
    private static final int NEW_COPY = 4;
    private static final int OLD_COPY = 5;
    private static final int ASK_REMIND = 6;
    private static final int EXPORT = 7;
    private static final int ASK_HEALTH = 8;
    private static final int ASK_VOICE = 9;
    private static final int ASK_CAMERA = 10;

    private WebView web;
    private AudioManager audio;
    private ValueCallback<Uri[]> fileCallback;
    private LocalDate loadedOn;
    private long askedAt;
    /** La page veut le micro, ou la caméra ; elle attend la réponse de la personne. */
    private PermissionRequest micro, camera;
    private Dictee dictee;
    private Copie copie;
    private Sante sante;
    private Video video;
    private Ia ia;
    private Traducteur traducteur;
    private Parole parole;
    /** Le fichier à écrire dès que la personne aura choisi où. */
    private String toExport;
    private Verrou verrou;
    private volatile String margins = "";
    private String dicteeLang;
    /** La pastille NFC à écrire dès que le téléphone en touche une. */
    private volatile String tagToWrite;
    /** Page demandée par le widget, à ouvrir dès que l'app est prête. */
    private String askedPage;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        if (state == null) askedPage = pageOf(getIntent());
        FrameLayout root = new FrameLayout(this);
        audio = getSystemService(AudioManager.class);
        copie = new Copie(this, (type, value) -> tell("copie", type, value));
        sante = new Sante(this, found -> tell("sante", found, null));
        video = new Video(this);
        ia = new Ia((type, value) -> tell("ia", type, value));
        traducteur = new Traducteur((type, value) -> tell("traducteur", type, value));
        parole = new Parole(this, (type, value) -> tell("parole", type, value));
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.fond));
        root.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        verrou = new Verrou(this, root, () -> {
            if (loadedOn == null) load();
        });
        setContentView(root);

        // Le fond de la page passe derrière les barres du téléphone ; elle y laisse la place, et reste au-dessus du clavier.
        if (Build.VERSION.SDK_INT >= 30) {
            getWindow().setDecorFitsSystemWindows(false);
            // Sans quoi Android pose son propre voile derrière les trois boutons.
            getWindow().setNavigationBarContrastEnforced(false);
            getWindow().setStatusBarContrastEnforced(false);
            root.setOnApplyWindowInsetsListener((v, insets) -> {
                android.graphics.Insets bars = insets.getInsets(WindowInsets.Type.systemBars()
                        | WindowInsets.Type.displayCutout());
                int keyboard = insets.getInsets(WindowInsets.Type.ime()).bottom;
                v.setPadding(bars.left, 0, bars.right, keyboard);
                float dp = getResources().getDisplayMetrics().density;
                String now = Math.ceil(bars.top / dp) + "," + (keyboard > 0 ? 0 : Math.ceil(bars.bottom / dp));
                if (!now.equals(margins)) {
                    margins = now;
                    tell("marges", now, null);
                }
                return WindowInsets.CONSUMED;
            });
        }

        web.getSettings().setJavaScriptEnabled(true);
        web.getSettings().setDomStorageEnabled(true);
        web.getSettings().setSupportZoom(false);
        // Le son de l'ouverture se joue avant tout toucher ; la page le tait en silencieux.
        web.getSettings().setMediaPlaybackRequiresUserGesture(false);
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
    protected void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        // Rappelée sans page pendant qu'elle se recharge, l'app n'oublie pas celle qu'une notification vient de demander.
        String page = pageOf(intent);
        if (page != null) askedPage = page;
        // Sinon, onPageFinished s'en charge : la page n'est pas encore là, ou va être rechargée.
        if (loadedOn != null && web.getProgress() == 100 && LocalDate.now().equals(loadedOn)) openAskedPage();
    }

    /** La page voulue par le widget ou un rappel ; ou par Android, quand on y demande pourquoi l'app lit la santé. */
    private static String pageOf(Intent intent) {
        return Intent.ACTION_VIEW_PERMISSION_USAGE.equals(intent.getAction()) ? "Sante" : intent.getStringExtra("page");
    }

    /** La page n'accepte que les noms qu'elle connaît. */
    private void openAskedPage() {
        // Touchée par son bouton, une notification ne s'en va pas toute seule.
        if ("Instant".equals(askedPage) || "Quete".equals(askedPage)) Ludique.close(this);
        if (askedPage != null) tell("ouvrirPage", askedPage, null);
        askedPage = null;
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

        @JavascriptInterface
        public String agenda() {
            return events(LocalDate.now(), LocalDate.now());
        }

        @JavascriptInterface
        public String agendaDu(String day) {
            try {
                return events(LocalDate.parse(day), LocalDate.parse(day));
            } catch (DateTimeParseException e) {
                return "{\"etat\":\"erreur\"}";
            }
        }

        /** Une période, un an au plus : pour reconnaître les rendez-vous de santé. */
        @JavascriptInterface
        public String agendaEntre(String from, String to) {
            try {
                LocalDate first = LocalDate.parse(from), last = LocalDate.parse(to), limit = first.plusDays(366);
                return events(first, last.isAfter(limit) ? limit : last);
            } catch (DateTimeParseException e) {
                return "{\"etat\":\"erreur\"}";
            }
        }

        /** Ouvre l'appli d'agenda sur un événement déjà rempli. C'est la personne qui l'enregistre : l'app n'écrit jamais dedans. */
        @JavascriptInterface
        public void agendaAjouter(String title, long begin, long end, boolean allDay) {
            runOnUiThread(() -> {
                try {
                    startActivity(new Intent(Intent.ACTION_INSERT).setData(CalendarContract.Events.CONTENT_URI)
                            .putExtra(CalendarContract.Events.TITLE, title)
                            .putExtra(CalendarContract.EXTRA_EVENT_BEGIN_TIME, begin)
                            .putExtra(CalendarContract.EXTRA_EVENT_END_TIME, end)
                            .putExtra(CalendarContract.EXTRA_EVENT_ALL_DAY, allDay));
                } catch (ActivityNotFoundException e) {
                    Toast.makeText(MainActivity.this, "Aucune appli d'agenda sur ce téléphone.", Toast.LENGTH_LONG).show();
                }
            });
        }

        /** Événements de ces jours, des agendas Google visibles sur ce téléphone, sans ceux que l'on a refusés. */
        private String events(LocalDate first, LocalDate last) {
            JSONObject answer = new JSONObject();
            try {
                if (checkSelfPermission(Manifest.permission.READ_CALENDAR) != PackageManager.PERMISSION_GRANTED) {
                    return answer.put("etat", "permission").toString();
                }
                String google = googleCalendars();
                if (google.isEmpty()) return answer.put("etat", "aucun").toString();
                JSONArray events = new JSONArray();
                Uri uri = CalendarContract.Instances.CONTENT_BY_DAY_URI.buildUpon()
                        .appendPath(String.valueOf(first.getLong(JulianFields.JULIAN_DAY)))
                        .appendPath(String.valueOf(last.getLong(JulianFields.JULIAN_DAY))).build();
                String[] columns = {CalendarContract.Instances.TITLE, CalendarContract.Instances.BEGIN,
                        CalendarContract.Instances.END, CalendarContract.Instances.ALL_DAY,
                        CalendarContract.Instances.EVENT_ID, CalendarContract.Instances.RRULE};
                String shown = CalendarContract.Instances.CALENDAR_ID + " IN (" + google + ") AND ("
                        + CalendarContract.Instances.SELF_ATTENDEE_STATUS + " IS NULL OR "
                        + CalendarContract.Instances.SELF_ATTENDEE_STATUS + "!="
                        + CalendarContract.Attendees.ATTENDEE_STATUS_DECLINED + ")";
                try (Cursor c = getContentResolver().query(uri, columns, shown, null,
                        CalendarContract.Instances.ALL_DAY + " DESC, " + CalendarContract.Instances.BEGIN)) {
                    while (c != null && c.moveToNext()) {
                        events.put(new JSONObject().put("titre", c.getString(0)).put("debut", c.getLong(1))
                                .put("fin", c.getLong(2)).put("jour", c.getInt(3) == 1)
                                .put("id", c.getString(4)).put("rep", c.getString(5) != null));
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

        /** L'IA du téléphone : chaque réponse arrive plus tard, par ia() dans la page. */
        @JavascriptInterface
        public void iaVerifier() {
            ia.check();
        }

        @JavascriptInterface
        public void iaTelecharger() {
            ia.download();
        }

        @JavascriptInterface
        public void iaDemander(String number, String prompt) {
            ia.ask(number, prompt);
        }

        /** Le japonais d'une phrase : chaque réponse arrive plus tard, par traducteur() dans la page. */
        @JavascriptInterface
        public void traduireVerifier(String from) {
            traducteur.check(from);
        }

        @JavascriptInterface
        public void traduire(String number, String text, String from) {
            traducteur.translate(number, text, from);
        }

        @JavascriptInterface
        public boolean videoMorceau(String step, String content, String type) {
            return video.step(step, content, type);
        }

        /** Temps d'écran : « absent », « permission » ou « ok ». */
        @JavascriptInterface
        public String ecranEtat() {
            return Ecran.state(MainActivity.this);
        }

        /** La réponse arrive plus tard, par ecran() dans la page. */
        @JavascriptInterface
        public void ecranLire() {
            Ecran.read(MainActivity.this, found -> tell("ecran", found, null));
        }

        @JavascriptInterface
        public void ecranAutoriser() {
            runOnUiThread(() -> {
                for (Intent page : Ecran.settings(MainActivity.this)) if (start(page)) return;
                openAppSettings();
            });
        }

        /** TalkBack est allumé : la page laisse alors tomber ce qui ne se regarde qu'avec les yeux. */
        @JavascriptInterface
        public boolean lecteurDEcran() {
            AccessibilityManager reader = getSystemService(AccessibilityManager.class);
            return reader != null && reader.isTouchExplorationEnabled();
        }

        /** La fiche de l'app dans les réglages d'Android. */
        @JavascriptInterface
        public void ouvrirSesReglages() {
            runOnUiThread(MainActivity.this::openAppSettings);
        }

        /** Vrai si Health Connect laisse aussi lire l'alimentation, arrivée après le sommeil et les pas. */
        @JavascriptInterface
        public boolean santeRepas() {
            return sante.meals();
        }

        /** « absent », « permission » ou « ok ». */
        @JavascriptInterface
        public String santeEtat() {
            return sante.state();
        }

        /** La réponse arrive plus tard, par sante() dans la page. */
        @JavascriptInterface
        public void santeLire() {
            sante.read();
        }

        @JavascriptInterface
        public void santeAutoriser() {
            runOnUiThread(() -> {
                if (!Sante.possible()) return;
                askedAt = SystemClock.elapsedRealtime();
                requestPermissions(Sante.permissions(), ASK_HEALTH);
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
        public void copieRelire(String password) {
            copie.reread(password);
        }

        @JavascriptInterface
        public void copieEnvoyer(String journal) {
            copie.attach(journal, () -> runOnUiThread(MainActivity.this::mail));
        }

        /** Android propose lui-même « Enregistrer au format PDF ». */
        @JavascriptInterface
        public void imprimer(String name) {
            runOnUiThread(() -> getSystemService(PrintManager.class)
                    .print(name, web.createPrintDocumentAdapter(name), new PrintAttributes.Builder().build()));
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

        /** Un fichier CSV ou texte à emporter dans une autre appli, rangé là où la personne le choisit. */
        @JavascriptInterface
        public void exporter(String name, String content) {
            runOnUiThread(() -> {
                toExport = content;
                try {
                    startActivityForResult(new Intent(Intent.ACTION_CREATE_DOCUMENT)
                            .addCategory(Intent.CATEGORY_OPENABLE)
                            .setType(name.endsWith(".txt") ? "text/plain" : "text/csv")
                            .putExtra(Intent.EXTRA_TITLE, name), EXPORT);
                } catch (ActivityNotFoundException e) {
                    toExport = null;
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

        /** De quoi dessiner le widget de l'écran d'accueil : une image et le mot du jour, rien du journal. */
        @JavascriptInterface
        public void widget(String content) {
            try (OutputStream out = openFileOutput("widget.json", MODE_PRIVATE)) {
                out.write(content.getBytes(StandardCharsets.UTF_8));
            } catch (IOException e) {
                return;
            }
            sendBroadcast(new Intent("fr.nisshin.WIDGET").setPackage(getPackageName()));
        }

        /** Android propose lui-même de poser le widget ; faux si l'écran d'accueil ne sait pas le faire. */
        @JavascriptInterface
        public boolean widgetPoser(boolean large) {
            AppWidgetManager widgets = getSystemService(AppWidgetManager.class);
            return widgets != null && widgets.isRequestPinAppWidgetSupported() && widgets.requestPinAppWidget(
                    new ComponentName(MainActivity.this, large ? "fr.nisshin.widget.Grand" : "fr.nisshin.widget.Petit"), null, null);
        }

        /** Les widgets que la personne a composés : une image par jour pour chacun. */
        @JavascriptInterface
        public void widgetMiens(String content) {
            try (OutputStream out = openFileOutput("miens.json", MODE_PRIVATE)) {
                out.write(content.getBytes(StandardCharsets.UTF_8));
            } catch (IOException e) {
                return;
            }
            sendBroadcast(new Intent("fr.nisshin.WIDGET").setPackage(getPackageName()));
        }

        /** Propose de poser celui-ci ; le widget qui arrivera saura lequel il montre. */
        @JavascriptInterface
        public boolean widgetPoserMien(String id, String shape) {
            AppWidgetManager widgets = getSystemService(AppWidgetManager.class);
            if (widgets == null || !widgets.isRequestPinAppWidgetSupported()) return false;
            getSharedPreferences("miens", MODE_PRIVATE).edit().putString("suivant", id).commit();
            String kind = shape.equals("bandeau") ? "MienBandeau" : shape.equals("large") ? "MienLarge" : "MienPetit";
            return widgets.requestPinAppWidget(new ComponentName(MainActivity.this, "fr.nisshin.widget." + kind), Mien.preview(MainActivity.this, id), null);
        }

        /** Les heures des rappels et leurs textes ; rien du journal. */
        @JavascriptInterface
        public void rappels(String content) {
            Rappel.save(MainActivity.this, content);
        }

        /** Les questions des notifications ludiques, et ce qui a été répondu sans ouvrir l'app. */
        @JavascriptInterface
        public void ludique(String content) {
            Ludique.save(MainActivity.this, content);
        }

        @JavascriptInterface
        public String ludiqueReponses() {
            return Ludique.answers(MainActivity.this);
        }

        /** « On continue les questions ? » : ce qui a été répondu sur la notification, une seule fois. */
        @JavascriptInterface
        public String ludiqueLasse() {
            return Ludique.tiredAnswer(MainActivity.this);
        }

        @JavascriptInterface
        public void ludiqueRepondre(String question, int answer) {
            Ludique.answered(MainActivity.this, question, answer);
        }

        /** La voix qui raconte la journée : voir Parole.java. Les réponses arrivent plus tard, par parole() dans la page. */
        @JavascriptInterface
        public String paroleVoix() {
            return parole.installed();
        }

        @JavascriptInterface
        public void paroleTelecharger(String voice) {
            parole.fetch(voice);
        }

        @JavascriptInterface
        public void paroleAnnuler() {
            parole.stopFetch();
        }

        @JavascriptInterface
        public void paroleEffacer(String voice) {
            parole.erase(voice);
        }

        @JavascriptInterface
        public void paroleDire(int number, String text, String voice, int speaker, String language) {
            parole.say(number, text, voice, speaker, language);
        }

        @JavascriptInterface
        public void paroleOublier(int number) {
            parole.forget(number);
        }

        @JavascriptInterface
        public void paroleFinie() {
            parole.rest();
        }

        /** Les pastilles NFC : voir Pastille.java. */
        @JavascriptInterface
        public String nfcEtat() {
            return Pastille.state(MainActivity.this);
        }

        @JavascriptInterface
        public void nfcReglages() {
            runOnUiThread(() -> start(new Intent(Settings.ACTION_NFC_SETTINGS)));
        }

        @JavascriptInterface
        public void nfcPreparer(String content) {
            Pastille.prepare(MainActivity.this, content);
        }

        @JavascriptInterface
        public String nfcTouches() {
            return Pastille.touches(MainActivity.this);
        }

        /** Attend une pastille. La réponse arrive plus tard, par pastille() dans la page. */
        @JavascriptInterface
        public void nfcEcrire(String id) {
            tagToWrite = id.matches("[a-z0-9]{1,24}") ? id : null;
            runOnUiThread(MainActivity.this::waitForTag);
        }

        @JavascriptInterface
        public void nfcAnnuler() {
            tagToWrite = null;
            runOnUiThread(MainActivity.this::waitForTag);
        }

        @JavascriptInterface
        public boolean rappelsPermis() {
            return getSystemService(NotificationManager.class).areNotificationsEnabled();
        }

        @JavascriptInterface
        public void rappelsAutoriser() {
            runOnUiThread(() -> {
                if (Build.VERSION.SDK_INT < 33) {
                    openAppSettings();
                    return;
                }
                askedAt = SystemClock.elapsedRealtime();
                requestPermissions(new String[]{Manifest.permission.POST_NOTIFICATIONS}, ASK_REMIND);
            });
        }

        /** Téléphone en silencieux ou en vibreur : les petits sons au toucher se taisent aussi. */
        @JavascriptInterface
        public boolean silencieux() {
            return audio.getRingerMode() != AudioManager.RINGER_MODE_NORMAL;
        }

        /** Place des barres du haut et du bas, en pixels de la page. */
        @JavascriptInterface
        public String marges() {
            return margins;
        }

        @JavascriptInterface
        public void barres(int red, int green, int blue, boolean light) {
            runOnUiThread(() -> {
                int color = Color.rgb(red, green, blue);
                root.setBackgroundColor(color);
                web.setBackgroundColor(color);
                int behind = Build.VERSION.SDK_INT >= 30 ? Color.TRANSPARENT : color;
                getWindow().setStatusBarColor(behind);
                getWindow().setNavigationBarColor(behind);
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

    /** Tant qu'une pastille est à écrire, l'app prend pour elle celles que le téléphone touche ; ensuite, elle les rend à Android. */
    private void waitForTag() {
        NfcAdapter nfc = NfcAdapter.getDefaultAdapter(this);
        if (nfc == null || isDestroyed()) return;
        if (tagToWrite == null) {
            nfc.disableReaderMode(this);
            return;
        }
        nfc.enableReaderMode(this, tag -> {
            String id = tagToWrite;
            if (id == null) return;
            String done = Pastille.write(this, tag, id);
            // Écrite, elle reste prise un instant : sans quoi Android la lirait aussitôt, comme si on venait de la toucher.
            if (done.equals("ecrite")) tagToWrite = null;
            tell("pastille", done, null);
        }, NfcAdapter.FLAG_READER_NFC_A | NfcAdapter.FLAG_READER_NFC_B | NfcAdapter.FLAG_READER_NFC_F | NfcAdapter.FLAG_READER_NFC_V, null);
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
        // Android l'oublie quand l'app passe derrière.
        if (tagToWrite != null) waitForTag();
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
        sante.close();
        ia.close();
        traducteur.close();
        parole.close();
        web.destroy();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        if (verrou.closed()) {
            moveTaskToBack(true);
            return;
        }
        // Le dernier : une fenêtre ouverte vient après la page, dont le bouton Retour existe aussi.
        web.evaluateJavascript("(()=>{const b=[...document.querySelectorAll('#back')].pop();"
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
        if (request == EXPORT) export(uri);
        if (request != PICK_FILE || fileCallback == null) return;
        fileCallback.onReceiveValue(uri == null ? null : new Uri[]{uri});
        fileCallback = null;
    }

    /** Un message tout prêt, la copie en pièce jointe. Seules les applis de mail sont proposées ; à défaut, toutes. */
    private void mail() {
        Uri file = PieceJointe.uri(this);
        Intent send = new Intent(Intent.ACTION_SEND).setType("application/json")
                .putExtra(Intent.EXTRA_SUBJECT, getString(R.string.copie_objet, LocalDate.now().toString()))
                .putExtra(Intent.EXTRA_STREAM, file)
                .addFlags(Intent.FLAG_GRANT_READ_URI_PERMISSION);
        send.setClipData(ClipData.newRawUri("", file));
        try {
            Intent mail = new Intent(send);
            mail.setSelector(new Intent(Intent.ACTION_SENDTO, Uri.parse("mailto:")));
            startActivity(mail);
        } catch (ActivityNotFoundException e) {
            startActivity(Intent.createChooser(send, null));
        }
        tell("copie", "envoye", null);
    }

    private void export(Uri uri) {
        String content = toExport;
        toExport = null;
        if (uri == null || content == null) return;
        new Thread(() -> {
            boolean done = true;
            try (OutputStream out = getContentResolver().openOutputStream(uri, "wt")) {
                out.write(content.getBytes(StandardCharsets.UTF_8));
            } catch (IOException | RuntimeException e) {
                done = false;
            }
            int said = done ? R.string.fichier_range : R.string.fichier_rate;
            runOnUiThread(() -> Toast.makeText(this, said, Toast.LENGTH_LONG).show());
        }).start();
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
                : ("." + host).endsWith(".letterboxd.com") && String.valueOf(url.getPath()).length() < 2 ? installedApp("letterboxd") : null;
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

    private void openAppSettings() {
        start(new Intent(Settings.ACTION_APPLICATION_DETAILS_SETTINGS, Uri.fromParts("package", getPackageName(), null)));
    }

    @Override
    public void onRequestPermissionsResult(int request, String[] permissions, int[] results) {
        if (request != ASK_CALENDAR && request != ASK_MIC && request != ASK_REMIND && request != ASK_HEALTH && request != ASK_VOICE
                && request != ASK_CAMERA) return;
        boolean granted = results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED;
        // Après deux refus, Android ne pose plus la question : on ouvre la page de réglages de l'app.
        if (!granted && SystemClock.elapsedRealtime() - askedAt < 500) {
            if (request != ASK_HEALTH || !start(Sante.settings(getPackageName()))) openAppSettings();
        }
        if (request == ASK_VOICE) {
            if (micro != null) answer(micro, PermissionRequest.RESOURCE_AUDIO_CAPTURE, granted);
            micro = null;
            return;
        }
        if (request == ASK_CAMERA) {
            if (camera != null) answer(camera, PermissionRequest.RESOURCE_VIDEO_CAPTURE, granted);
            camera = null;
            return;
        }
        if (request != ASK_MIC) web.evaluateJavascript("window.revenir&&revenir()", null);
        else if (granted) listen();
        else tell("voix", "erreur", "permission");
    }

    private static void answer(PermissionRequest request, String what, boolean yes) {
        if (yes) request.grant(new String[]{what});
        else request.deny();
    }

    private class Chrome extends WebChromeClient {
        /** Le micro pour une voix, la caméra pour une seconde filmée : l'un ou l'autre, et seulement pour notre page. */
        @Override
        public void onPermissionRequest(PermissionRequest request) {
            String[] wanted = request.getResources();
            String what = wanted.length == 1 ? wanted[0] : "";
            boolean voice = PermissionRequest.RESOURCE_AUDIO_CAPTURE.equals(what);
            if (!HOST.equals(request.getOrigin().getHost()) || (!voice && !PermissionRequest.RESOURCE_VIDEO_CAPTURE.equals(what))) {
                request.deny();
                return;
            }
            String permission = voice ? Manifest.permission.RECORD_AUDIO : Manifest.permission.CAMERA;
            if (checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED) {
                answer(request, what, true);
                return;
            }
            if (voice) micro = request;
            else camera = request;
            askedAt = SystemClock.elapsedRealtime();
            requestPermissions(new String[]{permission}, voice ? ASK_VOICE : ASK_CAMERA);
        }

        @Override
        public void onPermissionRequestCanceled(PermissionRequest request) {
            if (request == micro) micro = null;
            if (request == camera) camera = null;
        }

        @Override
        public boolean onShowFileChooser(WebView view, ValueCallback<Uri[]> callback, FileChooserParams params) {
            if (fileCallback != null) fileCallback.onReceiveValue(null);
            fileCallback = callback;
            String accepted = String.join(",", params.getAcceptTypes());
            Intent pick = new Intent(Intent.ACTION_GET_CONTENT)
                    .addCategory(Intent.CATEGORY_OPENABLE)
                    .setType(accepted.contains("image") ? "image/*" : accepted.contains("video") ? "video/*" : "*/*");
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
            openAskedPage();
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
            // Seules ces adresses sont joignables ; null laisse passer la requête.
            if (REACHABLE.contains(String.valueOf(url.getHost())) && "https".equals(url.getScheme())) return null;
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
