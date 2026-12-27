package fr.nisshin.app;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.ComponentName;
import android.content.Intent;
import android.content.pm.ResolveInfo;
import android.graphics.Color;
import android.media.AudioManager;
import android.net.Uri;
import android.os.Build;
import android.os.Bundle;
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

import java.io.ByteArrayInputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.util.Locale;

public class MainActivity extends Activity {
    // Ne jamais changer cette adresse : le journal enregistré y est rattaché.
    private static final String HOST = "appassets.androidplatform.net";
    private static final String HOME = "https://" + HOST + "/index.html";
    private static final int PICK_FILE = 1;

    private WebView web;
    private AudioManager audio;
    private ValueCallback<Uri[]> fileCallback;
    private LocalDate loadedOn;

    @Override
    protected void onCreate(Bundle state) {
        super.onCreate(state);
        FrameLayout root = new FrameLayout(this);
        audio = getSystemService(AudioManager.class);
        web = new WebView(this);
        web.setBackgroundColor(getColor(R.color.fond));
        root.addView(web, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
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
        load();
    }

    /** Seule notre page, livrée avec l'app, est chargée ici : elle peut colorer les barres du téléphone. */
    private class Telephone {
        private final FrameLayout root;

        Telephone(FrameLayout root) {
            this.root = root;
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

    private void load() {
        loadedOn = LocalDate.now();
        web.loadUrl(HOME);
    }

    @Override
    protected void onResume() {
        super.onResume();
        web.onResume();
        // La page fixe la date du jour à son ouverture : on la recharge si la date a changé.
        if (!LocalDate.now().equals(loadedOn)) load();
        else showMediaState();
    }

    @Override
    protected void onPause() {
        web.onPause();
        super.onPause();
    }

    @Override
    protected void onDestroy() {
        web.destroy();
        super.onDestroy();
    }

    @Override
    public void onBackPressed() {
        web.evaluateJavascript("(()=>{const b=document.getElementById('back');"
                + "if(b)b.click();return !!b})()", handled -> {
            if (!"true".equals(handled)) moveTaskToBack(true);
        });
    }

    @Override
    protected void onActivityResult(int request, int result, Intent data) {
        if (request != PICK_FILE || fileCallback == null) return;
        Uri uri = result == RESULT_OK && data != null ? data.getData() : null;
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
        Intent app = host.endsWith("lexu.fr") ? installedApp("lexu")
                : host.endsWith("letterboxd.com") ? installedApp("letterboxd") : null;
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
            if (!HOST.equals(url.getHost()) || url.getPath() == null) return null;
            String path = url.getPath().substring(1);
            String type = path.endsWith(".html") ? "text/html"
                    : path.endsWith(".webp") ? "image/webp"
                    : path.endsWith(".css") ? "text/css"
                    : path.endsWith(".woff2") ? "font/woff2" : "application/octet-stream";
            try {
                return new WebResourceResponse(type, type.startsWith("text") ? "utf-8" : null,
                        getAssets().open(path));
            } catch (IOException e) {
                return new WebResourceResponse("text/plain", "utf-8", 404, "Not Found", null,
                        new ByteArrayInputStream(new byte[0]));
            }
        }

        @Override
        public boolean onRenderProcessGone(WebView view, RenderProcessGoneDetail detail) {
            recreate();
            return true;
        }
    }
}
