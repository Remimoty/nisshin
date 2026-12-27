package fr.nisshin.app;

import android.content.Intent;
import android.os.Bundle;
import android.os.Handler;
import android.os.Looper;
import android.os.RemoteException;
import android.speech.RecognitionService;
import android.speech.SpeechRecognizer;
import android.util.Log;

import java.util.ArrayList;
import java.util.List;

/** Version d'essai seulement : un service vocal qui « entend » deux phrases, puis attend l'arrêt. */
public class FausseVoix extends RecognitionService {
    private static final String[] PHRASES = {"j'ai couru 20 minutes", "j'ai lu un livre"};
    private static int turn;
    private final Handler handler = new Handler(Looper.getMainLooper());

    private static Bundle said(String text) {
        Bundle b = new Bundle();
        b.putStringArrayList(SpeechRecognizer.RESULTS_RECOGNITION, new ArrayList<>(List.of(text)));
        return b;
    }

    @Override
    protected void onStartListening(Intent intent, Callback to) {
        Log.i("FausseVoix", "ECOUTE " + turn);
        if (turn >= PHRASES.length) return;
        String text = PHRASES[turn++];
        handler.postDelayed(() -> {
            try {
                to.readyForSpeech(new Bundle());
                to.rmsChanged(6);
                to.partialResults(said(text.substring(0, 8)));
                to.results(said(text));
            } catch (RemoteException e) {
                Log.e("FausseVoix", "perdu", e);
            }
        }, 800);
    }

    @Override
    protected void onStopListening(Callback to) {
        Log.i("FausseVoix", "ARRET");
        try {
            to.error(SpeechRecognizer.ERROR_NO_MATCH);
        } catch (RemoteException e) {
            Log.e("FausseVoix", "perdu", e);
        }
    }

    @Override
    protected void onCancel(Callback to) {
        handler.removeCallbacksAndMessages(null);
    }
}
