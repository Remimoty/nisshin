package fr.nisshin.app;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.hardware.biometrics.BiometricManager.Authenticators;
import android.hardware.biometrics.BiometricPrompt;
import android.os.Build;
import android.os.CancellationSignal;
import android.os.SystemClock;
import android.view.Gravity;
import android.view.View;
import android.view.ViewGroup;
import android.view.WindowManager;
import android.widget.Button;
import android.widget.FrameLayout;

/**
 * Le verrou de l'app : empreinte, visage ou code du téléphone. Android fait la vérification et répond seulement oui ou non :
 * l'app ne voit jamais l'empreinte ni le code.
 */
class Verrou {
    interface Reponse {
        void dire(boolean ok);
    }

    static final int REQUEST = 6;
    private static final long GRACE = 60_000;

    private final Activity activity;
    private final SharedPreferences memory;
    private final KeyguardManager keyguard;
    private final FrameLayout curtain;
    private final Runnable opened;
    private boolean closed;
    private boolean mustAsk;
    private long leftAt;
    private Reponse pending;

    Verrou(Activity activity, FrameLayout root, Runnable opened) {
        this.activity = activity;
        this.opened = opened;
        memory = activity.getSharedPreferences("protection", Activity.MODE_PRIVATE);
        keyguard = activity.getSystemService(KeyguardManager.class);

        // Un rideau opaque posé sur la page. Il prend aussi les touchers.
        curtain = new FrameLayout(activity);
        curtain.setBackgroundColor(activity.getColor(R.color.fond));
        curtain.setClickable(true);
        Button open = new Button(activity);
        open.setText(R.string.deverrouiller);
        open.setOnClickListener(v -> askOpen());
        curtain.addView(open, new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
        root.addView(curtain, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        curtain.setVisibility(View.GONE);
        if (on()) close();
        hide();
    }

    boolean possible() {
        return keyguard.isDeviceSecure();
    }

    /** Sans code sur le téléphone, le verrou ne peut plus rien demander : il ne doit pas enfermer la personne dehors. */
    boolean on() {
        return memory.getBoolean("verrou", false) && possible();
    }

    boolean discreet() {
        return memory.getBoolean("discret", false);
    }

    boolean closed() {
        return closed;
    }

    void set(boolean on) {
        memory.edit().putBoolean("verrou", on).apply();
        hide();
    }

    void setDiscreet(boolean on) {
        memory.edit().putBoolean("discret", on).apply();
        activity.runOnUiThread(this::hide);
    }

    /** Dans les applis récentes, Android 13 et plus sait cacher l'image sans interdire les captures d'écran. */
    private void hide() {
        if (Build.VERSION.SDK_INT >= 33) {
            activity.setRecentsScreenshotEnabled(!discreet() && !on());
        } else if (discreet()) {
            activity.getWindow().addFlags(WindowManager.LayoutParams.FLAG_SECURE);
        } else {
            activity.getWindow().clearFlags(WindowManager.LayoutParams.FLAG_SECURE);
        }
    }

    private void close() {
        closed = true;
        mustAsk = true;
        curtain.setVisibility(View.VISIBLE);
    }

    void away() {
        leftAt = SystemClock.elapsedRealtime();
    }

    void back() {
        if (!closed && leftAt > 0 && on() && SystemClock.elapsedRealtime() - leftAt > GRACE) close();
    }

    void askIfClosed() {
        if (closed && mustAsk) askOpen();
    }

    private void askOpen() {
        mustAsk = false;
        ask(ok -> {
            if (!ok) return;
            closed = false;
            curtain.setVisibility(View.GONE);
            opened.run();
        });
    }

    @SuppressWarnings("deprecation") // Avant Android 11, seul cet écran accepte à la fois l'empreinte et le code.
    void ask(Reponse then) {
        if (!possible()) {
            then.dire(closed);
            return;
        }
        String title = activity.getString(R.string.identite);
        if (Build.VERSION.SDK_INT < 30) {
            Intent screen = keyguard.createConfirmDeviceCredentialIntent(title, null);
            pending = then;
            activity.startActivityForResult(screen, REQUEST);
            return;
        }
        new BiometricPrompt.Builder(activity).setTitle(title)
                .setAllowedAuthenticators(Authenticators.BIOMETRIC_WEAK | Authenticators.DEVICE_CREDENTIAL)
                .build().authenticate(new CancellationSignal(), activity.getMainExecutor(),
                        new BiometricPrompt.AuthenticationCallback() {
                            @Override
                            public void onAuthenticationSucceeded(BiometricPrompt.AuthenticationResult result) {
                                then.dire(true);
                            }

                            @Override
                            public void onAuthenticationError(int code, CharSequence text) {
                                then.dire(false);
                            }
                        });
    }

    void answer(boolean ok) {
        Reponse then = pending;
        pending = null;
        if (then != null) then.dire(ok);
    }
}
