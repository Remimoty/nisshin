package fr.nisshin.app;

import android.content.Context;
import android.content.Intent;
import android.os.Build;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.speech.RecognitionListener;
import android.speech.RecognizerIntent;
import android.speech.SpeechRecognizer;

import java.util.List;

/**
 * Une dictée, du toucher de l'orbe jusqu'à l'arrêt. Le service vocal s'arrête à chaque pause :
 * on le relance tant que la personne n'a pas fini, jusqu'à un long silence.
 */
class Dictee implements RecognitionListener {
    interface Suite {
        void dire(String type, Object value);
    }

    private final Context context;
    private final Intent intent;
    private final Suite suite;
    private final Handler handler = new Handler(Looper.getMainLooper());
    private SpeechRecognizer ear;
    private boolean local;
    private boolean stopping;
    private boolean ended;

    Dictee(Context context, String lang, Suite suite) {
        this.context = context;
        this.suite = suite;
        intent = new Intent(RecognizerIntent.ACTION_RECOGNIZE_SPEECH)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE_MODEL, RecognizerIntent.LANGUAGE_MODEL_FREE_FORM)
                .putExtra(RecognizerIntent.EXTRA_LANGUAGE, lang)
                .putExtra(RecognizerIntent.EXTRA_PARTIAL_RESULTS, true)
                .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_COMPLETE_SILENCE_LENGTH_MILLIS, 3500L)
                .putExtra(RecognizerIntent.EXTRA_SPEECH_INPUT_POSSIBLY_COMPLETE_SILENCE_LENGTH_MILLIS, 3500L);
        if (Build.VERSION.SDK_INT >= 33) {
            // La ponctuation aide à séparer les phrases pour les ranger.
            intent.putExtra(RecognizerIntent.EXTRA_ENABLE_FORMATTING, RecognizerIntent.FORMATTING_OPTIMIZE_QUALITY);
        }
    }

    void start() {
        // De préférence sur le téléphone même, sans envoyer la voix.
        open(Build.VERSION.SDK_INT >= 31 && SpeechRecognizer.isOnDeviceRecognitionAvailable(context));
    }

    private void open(boolean onDevice) {
        local = onDevice;
        if (ear != null) ear.destroy();
        ear = null;
        if (!onDevice && !SpeechRecognizer.isRecognitionAvailable(context)) {
            end("erreur", "absent");
            return;
        }
        ear = onDevice && Build.VERSION.SDK_INT >= 31 ? SpeechRecognizer.createOnDeviceSpeechRecognizer(context)
                : SpeechRecognizer.createSpeechRecognizer(context);
        ear.setRecognitionListener(this);
        ear.startListening(intent);
    }

    /** Fin demandée : on attend la dernière phrase, sans rester bloqué si le service ne répond plus. */
    void stop() {
        if (ended) return;
        stopping = true;
        if (ear != null) ear.stopListening();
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
        if (ear != null) ear.destroy();
        ear = null;
    }

    private static String text(Bundle results) {
        List<String> all = results == null ? null : results.getStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION);
        return all == null || all.isEmpty() || all.get(0) == null ? "" : all.get(0);
    }

    @Override
    public void onResults(Bundle results) {
        if (ended) return;
        suite.dire("texte", text(results));
        if (stopping) end("fin", null);
        else handler.post(() -> {
            if (!ended && !stopping && ear != null) ear.startListening(intent);
            else if (stopping) end("fin", null);
        });
    }

    @Override
    public void onPartialResults(Bundle results) {
        String heard = text(results);
        if (!ended && !heard.isEmpty()) suite.dire("partiel", heard);
    }

    @Override
    public void onRmsChanged(float db) {
        if (!ended) suite.dire("niveau", Math.round(Math.max(0, Math.min(1, (db + 2) / 12)) * 100) / 100.0);
    }

    @Override
    public void onError(int error) {
        if (ended) return;
        boolean silence = error == SpeechRecognizer.ERROR_NO_MATCH || error == SpeechRecognizer.ERROR_SPEECH_TIMEOUT;
        if (stopping || silence) end("fin", null);
        // Langue absente du téléphone, par exemple : on passe au service vocal habituel.
        else if (local) handler.post(() -> {
            if (!ended && !stopping) open(false);
            else end("fin", null);
        });
        else end("erreur", error == SpeechRecognizer.ERROR_NETWORK || error == SpeechRecognizer.ERROR_NETWORK_TIMEOUT
                    || error == SpeechRecognizer.ERROR_SERVER ? "reseau" : "autre");
    }

    @Override public void onReadyForSpeech(Bundle params) { }
    @Override public void onBeginningOfSpeech() { }
    @Override public void onBufferReceived(byte[] buffer) { }
    @Override public void onEndOfSpeech() { }
    @Override public void onEvent(int type, Bundle params) { }
}
