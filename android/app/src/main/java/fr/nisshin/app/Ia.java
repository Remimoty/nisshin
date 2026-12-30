package fr.nisshin.app;

import com.google.mlkit.genai.common.DownloadCallback;
import com.google.mlkit.genai.common.FeatureStatus;
import com.google.mlkit.genai.common.GenAiException;
import com.google.mlkit.genai.prompt.Generation;
import com.google.mlkit.genai.prompt.GenerateContentRequest;
import com.google.mlkit.genai.prompt.TextPart;
import com.google.mlkit.genai.prompt.java.GenerativeModelFutures;

import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

/**
 * L'IA du téléphone (Gemini Nano), quand il en a une. Le texte n'en sort pas. Les statistiques d'usage de la bibliothèque sont
 * coupées dans AndroidManifest.xml. Toute panne se dit à la page, qui sait se passer d'elle.
 */
class Ia {
    interface Answer {
        void say(String type, String value);
    }

    private final ExecutorService worker = Executors.newSingleThreadExecutor();
    private final Answer answer;
    private GenerativeModelFutures model;

    Ia(Answer answer) {
        this.answer = answer;
    }

    private GenerativeModelFutures model() {
        if (model == null) model = GenerativeModelFutures.from(Generation.INSTANCE.getClient());
        return model;
    }

    /** Répond « etat » : absente, a-telecharger, telecharge ou prete. */
    void check() {
        worker.execute(this::sayState);
    }

    private void sayState() {
        String state = "absente";
        try {
            int status = model().checkStatus().get();
            state = status == FeatureStatus.AVAILABLE ? "prete"
                    : status == FeatureStatus.DOWNLOADABLE ? "a-telecharger"
                    : status == FeatureStatus.DOWNLOADING ? "telecharge" : "absente";
        } catch (Exception | LinkageError e) {
            // Pas d'IA sur ce téléphone, ou une version d'Android qui ne la connaît pas.
        }
        answer.say("etat", state);
    }

    /** Plusieurs gigaoctets peut-être : seulement quand la personne le demande. Répond « recu », en octets, puis « etat ». */
    void download() {
        worker.execute(() -> {
            try {
                model().download(new DownloadCallback() {
                    @Override public void onDownloadStarted(long bytes) { }
                    @Override public void onDownloadProgress(long bytes) { answer.say("recu", String.valueOf(bytes)); }
                    @Override public void onDownloadCompleted() { }
                    @Override public void onDownloadFailed(GenAiException e) { }
                }).get();
            } catch (Exception | LinkageError e) {
                // L'état, juste après, dit où l'on en est.
            }
            sayState();
        });
    }

    /** Répond « reponse:numéro » avec le texte, ou « rate:numéro ». */
    void ask(String number, String prompt) {
        worker.execute(() -> {
            try {
                GenerateContentRequest.Builder request = new GenerateContentRequest.Builder(new TextPart(prompt));
                // Ranger n'est pas inventer.
                request.setTemperature(0f);
                String text = model().generateContent(request.build()).get().getCandidates().get(0).getText();
                answer.say("reponse:" + number, text);
            } catch (Exception | LinkageError e) {
                answer.say("rate:" + number, "");
            }
        });
    }

    void close() {
        worker.shutdownNow();
    }
}
