package fr.nisshin.app;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.media.AudioFormat;
import android.media.AudioManager;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.SystemClock;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import java.io.IOException;
import java.util.ArrayDeque;
import java.util.Deque;
import java.util.List;

/**
 * Une dictée, du toucher de l'orbe jusqu'à l'arrêt : une pause dans la voix ne la ferme pas.
 * Depuis Android 13, l'app tient le micro et donne le son au service vocal, qui reste ouvert et ne fait aucun bruit. Avant, ou si le
 * service ne sait pas faire, il ouvre le micro lui-même et s'arrête à chaque phrase : on le relance, en coupant le son de ses signaux.
 */
class Dictee implements RecognitionListener {
    interface Suite {
        void dire(String type, Object value);
    }

    /** Une façon d'écouter : sur le téléphone même ou non, avec notre micro ou le sien. */
    private static class Way {
        final boolean local;
        final boolean ours;

        Way(boolean local, boolean ours) {
            this.local = local;
            this.ours = ours;
        }

        @Override
        public String toString() {
            return local + "-" + ours;
        }
    }

    /** Personne ne parle plus : le micro ne reste pas ouvert toute la nuit. */
    private static final long SILENCE = 120_000;
    /** On parle depuis tout ce temps, et le service n'a rien rendu : il n'entend pas ce qu'on lui donne. */
    private static final int DEAF = 60;
    private static final double VOICE = 0.015;
    private static final int[] SIGNALS = {AudioManager.STREAM_MUSIC, AudioManager.STREAM_SYSTEM};

    private final Context context;
    private final String lang;
    private final Suite suite;
    private final AudioManager audio;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private final Deque<Way> ways = new ArrayDeque<>();
    private SpeechRecognizer ear;
    private Micro micro;
    private Way way;
    private long heardAt;
    private boolean heard;
    /** Dixièmes de seconde de voix sans un mot rendu. */
    private int unanswered;
    private boolean muted;
    private boolean stopping;
    private boolean ended;

    Dictee(Context context, String lang, Suite suite) {
        this.context = context;
        this.lang = lang;
        this.suite = suite;
        audio = context.getSystemService(AudioManager.class);
    }

    void start() {
        // De préférence sur le téléphone même, sans envoyer la voix.
        boolean local = Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(context);
        boolean distant = SpeechRecognizer.isRecognitionAvailable(context);
        for (boolean ours : new boolean[]{true, false}) {
            if (ours && Build.VERSION.SDK_INT < 33) continue;
            if (local) ways.add(new Way(true, ours));
            if (distant) ways.add(new Way(false, ours));
        }
        // Celle qui a marché la dernière fois passe devant : les essais ratés coûtent les premiers mots.
        String known = memory().getString("facon", "");
        ways.stream().filter(w -> w.toString().equals(known)).findFirst().ifPresent(w -> {
            ways.remove(w);
            ways.addFirst(w);
        });
        heardAt = SystemClock.elapsedRealtime();
        next("absent");
    }

    private SharedPreferences memory() {
        return context.getSharedPreferences("dictee", Context.MODE_PRIVATE);
    }

    /** Passe à la façon suivante ; plus aucune, on dit pourquoi. */
    private void next(String why) {
        unanswered = 0;
        way = ways.poll();
        if (way == null) end("erreur", why);
        else open();
    }

    private void open() {
        drop();
        try {
            if (way.ours) micro = new Micro(volume -> handler.post(() -> measure(volume)));
        } catch (IOException e) {
            next("autre");
            return;
        }
        ear = way.local && Build.VERSION.SDK_INT >= 31 ? SpeechRecognizer.createOnDeviceSpeechRecognizer(context)
                : SpeechRecognizer.createSpeechRecognizer(context);
        ear.setRecognitionListener(this);
        ear.startListening(intent());
    }

    private Intent intent() {
        Intent intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true);
        if (Build.VERSION.SDK_INT >= 33) {
            // La ponctuation aide à séparer les phrases pour les ranger.
            intent.putExtra(RecognizerIntent.EXTRA_ENABLE_FORMATTING, RecognizerIntent.FORMATTING_OPTIMIZE_QUALITY);
            if (way.ours) return intent.putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE, micro.source())
                    .putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_CHANNEL_COUNT, 1)
                    .putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_ENCODING, AudioFormat.ENCODING_PCM_16BIT)
                    .putExtra(RecognizerIntent.EXTRA_AUDIO_SOURCE_SAMPLING_RATE, Micro.RATE)
                    // La séance ne finit que quand on ferme le tuyau.
                    .putExtra(RecognizerIntent.EXTRA_SEGMENTED_SESSION, RecognizerIntent.EXTRA_AUDIO_SOURCE);
        }
        return intent.putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 3500L)
                .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 3500L);
    }

    /** La force de la voix, dix fois par seconde, quand le micro est à nous. */
    private void measure(double volume) {
        if (ended || micro == null) return;
        suite.dire("niveau", Math.round(Math.min(1, volume * 7) * 100) / 100.0);
        if (volume > VOICE) unanswered++;
        if (stopping) return;
        if (micro.ignored() || !heard && unanswered > DEAF) next("autre");
        else if (quiet()) stop();
    }

    private boolean quiet() {
        return SystemClock.elapsedRealtime() - heardAt > SILENCE;
    }

    /** Fin demandée : on attend la dernière phrase, sans rester bloqué si le service ne répond plus. */
    void stop() {
        if (ended || stopping) return;
        stopping = true;
        if (micro != null) micro.close();
        else if (ear != null) ear.stopListening();
        handler.postDelayed(() -> end("fin", null), 4000);
    }

    /** Arrêt immédiat et silencieux : la page a déjà repris le texte. */
    void cancel() {
        ended = true;
        close();
    }

    /** L'app passe en arrière-plan. */
    void leave() {
        end("fin", null);
    }

    private void end(String type, String value) {
        if (ended) return;
        ended = true;
        close();
        suite.dire(type, value);
    }

    private void close() {
        handler.removeCallbacksAndMessages(null);
        drop();
        // Le dernier signal du service part un peu après l'arrêt.
        if (muted) handler.postDelayed(() -> mute(false), 700);
    }

    private void drop() {
        if (ear != null) ear.destroy();
        ear = null;
        if (micro != null) micro.drop();
        micro = null;
    }

    /** Entre deux phrases, le service sonne comme si le micro se fermait : ce serait faux. */
    private void mute(boolean on) {
        if (muted == on) return;
        muted = on;
        for (int stream : SIGNALS) {
            try {
                audio.adjustStreamVolume(stream, on ? AudioManager.ADJUST_MUTE : AudioManager.ADJUST_UNMUTE, 0);
            } catch (SecurityException e) {
                // « Ne pas déranger » interdit d'y toucher.
            }
        }
    }

    private static String text(Bundle results) {
        List<String> all = results == null ? null : results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return all == null || all.isEmpty() || all.get(0) == null ? "" : all.get(0);
    }

    private void said(String type, String words) {
        if (words.isEmpty()) return;
        if (!heard) memory().edit().putString("facon", way.toString()).apply();
        heard = true;
        unanswered = 0;
        heardAt = SystemClock.elapsedRealtime();
        suite.dire(type, words);
    }

    /** Une phrase de plus, sans que la séance s'arrête. */
    @Override
    public void onSegmentResults(Bundle results) {
        if (!ended) said("texte", text(results));
    }

    @Override
    public void onEndOfSegmentedSession() {
        again();
    }

    @Override
    public void onResults(Bundle results) {
        if (ended) return;
        said("texte", text(results));
        again();
    }

    /** Le service a refermé, pas la personne : on rouvre. */
    private void again() {
        if (ended) return;
        if (stopping || quiet()) {
            end("fin", null);
            return;
        }
        // Un souffle : un service qui refuse tout de suite tournerait sinon à vide.
        handler.postDelayed(() -> {
            if (ended) return;
            if (stopping) end("fin", null);
            else if (way.ours) open();
            else if (ear != null) ear.startListening(intent());
        }, 150);
    }

    @Override
    public void onPartialResults(Bundle results) {
        if (!ended) said("partiel", text(results));
    }

    @Override
    public void onRmsChanged(float db) {
        if (!ended && micro == null) suite.dire("niveau", Math.round(Math.max(0, Math.min(1, (db + 2) / 12)) * 100) / 100.0);
    }

    @Override
    public void onError(int error) {
        if (ended) return;
        boolean silence = error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT;
        if (stopping) end("fin", null);
        else if (silence) again();
        else {
            String why = error == SpeechRecognizer.ERROR_NETWORK || error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT
                    || error == SpeechRecognizer.ERROR_SERVER ? "reseau" : "autre";
            // Langue absente du téléphone, service qui ne lit pas notre micro : on essaie autrement.
            handler.post(() -> {
                if (!ended && !stopping) next(why);
                else end("fin", null);
            });
        }
    }

    /** Le premier signal dit que l'écoute commence : on le laisse. Les suivants mentiraient. */
    @Override
    public void onReadyForSpeech(Bundle params) {
        if (micro == null) handler.postDelayed(() -> mute(true), 300);
    }

    @Override public void onBeginningOfSpeech() { }
    @Override public void onBufferReceived(byte[] buffer) { }
    @Override public void onEndOfSpeech() { }
    @Override public void onEvent(int type, Bundle params) { }
}
