package fr.nisshin.app;

import android.util.Log;

import com.google.android.gms.tasks.Tasks;
import com.google.mlkit.common.model.DownloadConditions;
import com.google.mlkit.common.model.RemoteModelManager;
import com.google.mlkit.nl.translate.TranslateLanguage;
import com.google.mlkit.nl.translate.TranslateRemoteModel;
import com.google.mlkit.nl.translate.Translation;
import com.google.mlkit.nl.translate.Translator;
import com.google.mlkit.nl.translate.TranslatorOptions;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.TimeUnit;

/**
 * Le traducteur de Google, sur le téléphone. Ses langues se téléchargent une fois ; ensuite, aucune phrase ne sort d'ici.
 * Les statistiques d'usage sont coupées dans AndroidManifest.xml, comme celles de l'IA.
 */
class Traducteur {
    interface Answer {
        void say(String type, String value);
    }

    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Answer answer;

    Traducteur(Answer answer) {
        this.answer = answer;
    }

    /** Répond « etat » : prete ou a-telecharger, pour écrire en japonais depuis cette langue. */
    void check(String from) {
        worker.execute(() -> {
            boolean ready = false;
            try {
                // L'anglais est toujours là : il sert de relais.
                ready = has(from) && has(TranslateLanguage.JAPANESE);
            } catch (Exception | LinkageError e) {
                // Pas encore là : la page propose de le chercher.
            }
            answer.say("etat", ready ? "prete" : "a-telecharger");
        });
    }

    private boolean has(String language) throws Exception {
        TranslateRemoteModel model = new TranslateRemoteModel.Builder(language).build();
        return language.equals(TranslateLanguage.ENGLISH)
                || Tasks.await(RemoteModelManager.getInstance().isModelDownloaded(model), 20, TimeUnit.SECONDS);
    }

    /**
     * Répond « reponse:numéro » : le japonais, puis à la ligne ce qu'il redonne dans la langue de départ. Ou « rate:numéro ».
     * Les langues qui manquent se téléchargent d'abord : une soixantaine de mégaoctets.
     */
    void translate(String number, String text, String from) {
        worker.execute(() -> {
            try {
                String japanese = one(text, from, TranslateLanguage.JAPANESE),
                        back = one(japanese, TranslateLanguage.JAPANESE, from);
                answer.say("reponse:" + number, japanese.replace('\n', ' ') + "\n" + back.replace('\n', ' '));
            } catch (Exception | LinkageError e) {
                Log.w("Traducteur", "Pas de traduction", e);
                answer.say("rate:" + number, "");
            }
        });
    }

    private String one(String text, String from, String to) throws Exception {
        try (Translator translator = Translation.getClient(
                new TranslatorOptions.Builder().setSourceLanguage(from).setTargetLanguage(to).build())) {
            Tasks.await(translator.downloadModelIfNeeded(new DownloadConditions.Builder().build()), 5, TimeUnit.MINUTES);
            return Tasks.await(translator.translate(text), 30, TimeUnit.SECONDS);
        }
    }

    void close() {
        worker.shutdownNow();
    }
}
