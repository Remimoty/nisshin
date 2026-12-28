package fr.nisshin.app;

import android.app.Activity;
import android.app.KeyguardManager;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Typeface;
import android.graphics.drawable.GradientDrawable;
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
import android.widget.ImageView;
import android.widget.LinearLayout;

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
        curtain.addView(door(), new FrameLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT,
                ViewGroup.LayoutParams.WRAP_CONTENT, Gravity.CENTER));
        root.addView(curtain, new FrameLayout.LayoutParams(
                ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT));
        curtain.setVisibility(View.GONE);
        if (on()) close();
        hide();
    }

    /** Le logo, et un bouton cerclé dans l'esprit de l'app. */
    private View door() {
        float dp = activity.getResources().getDisplayMetrics().density;
        LinearLayout door = new LinearLayout(activity);
        door.setOrientation(LinearLayout.VERTICAL);
        door.setGravity(Gravity.CENTER_HORIZONTAL);
        ImageView logo = new ImageView(activity);
        logo.setImageResource(R.drawable.logo);
        door.addView(logo, new LinearLayout.LayoutParams((int) (200 * dp), (int) (200 * dp)));

        GradientDrawable ring = new GradientDrawable();
        ring.setCornerRadius(24 * dp);
        ring.setStroke((int) dp, 0x66C3E4FF);
        Button open = new Button(activity);
        open.setText(R.string.deverrouiller);
        open.setAllCaps(false);
        open.setTextSize(17);
        open.setTextColor(0xFFF4F9FF);
        open.setTypeface(Typeface.create("sans-serif-light", Typeface.NORMAL));
        open.setBackground(ring);
        open.setStateListAnimator(null);
        open.setPadding((int) (28 * dp), 0, (int) (28 * dp), 0);
        open.setOnClickListener(v -> askOpen());
        door.addView(open, new LinearLayout.LayoutParams(ViewGroup.LayoutParams.WRAP_CONTENT, (int) (48 * dp)));
        return door;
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
