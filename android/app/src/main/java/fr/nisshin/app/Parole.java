package fr.nisshin.app;

import android.content.Context;
import android.os.Bundle;
import android.speech.tts.TextToSpeech;
import android.speech.tts.UtteranceProgressListener;
import android.util.Base64;

import com.k2fsa.sherpa.onnx.GeneratedAudio;
import com.k2fsa.sherpa.onnx.OfflineTts;
import com.k2fsa.sherpa.onnx.OfflineTtsConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsKittenModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsKokoroModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsMatchaModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsModelConfig;
import com.k2fsa.sherpa.onnx.OfflineTtsVitsModelConfig;

import java.io.ByteArrayOutputStream;
import java.io.File;
import java.io.FileInputStream;
import java.io.FileOutputStream;
import java.io.IOException;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.ByteBuffer;
import java.nio.ByteOrder;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Locale;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.RejectedExecutionException;
import java.util.function.BiConsumer;

/**
 * La voix qui raconte la journée. La page écrit les phrases et joue les sons ; ici, on ne fait que les prononcer, sur le téléphone même :
 * par une voix téléchargée une fois, ou par celle d'Android. Rien de ce qui est dit ne sort d'ici.
 */
class Parole {
    /** Une voix : son dépôt figé, sa taille et son empreinte. Un fichier changé en route serait refusé. */
    private record Voice(String folder, String revision, long size, String sha256) {
        String url() {
            String file = folder.substring("vits-piper-".length());
            return "https://huggingface.co/csukuangfj/" + folder + "/resolve/" + revision + "/" + file + ".onnx";
        }
    }

    private static final Map<String, Voice> VOICES = Map.of(
            "upmc", new Voice("vits-piper-fr_FR-upmc-medium", "282bacef30b429ca30676bdd0eec155ea8d1b402", 76733742,
                    "a2c792f2be60d403f5d2e379b97eff26a32299435e75f9d65c8f59421957fff0"),
            "siwis", new Voice("vits-piper-fr_FR-siwis-medium", "6b956227093bc8f9c05e5549508c4a510e97ef26", 63201421,
                    "830f55d861ce7c8a442fd5593890ff5ee50c9d5efd4c4f42d24d537fe46d2d52"),
            "tom", new Voice("vits-piper-fr_FR-tom-medium", "b06801cef7edce85e3a23acb9cc3526560e7075d", 63511165,
                    "68a48123f8b532974b75cd2bebaaaed190916ee00d00e809ea74b45ea3efabc7"),
            "amy", new Voice("vits-piper-en_US-amy-medium", "79936839cc9409b1a752a45c629fe21639e1c1b2", 63201425,
                    "fbaa8e36d8f26fe6f3ebb65cab461e629d8b37a5b7c5fb78fb64317db73e1c25"),
            "ryan", new Voice("vits-piper-en_US-ryan-medium", "2784cf0f7510312ed567a5d227bcbec28dcd661e", 63201425,
                    "8a4063318faeda9bf67f89d25b29cc4bd5fde8832422aa451a5d5d2647553081"));
    /** Un peu plus lent que d'origine : on l'écoute en faisant autre chose. */
    private static final float SLOW = 1.08f;

    private final Context context;
    private final File home;
    /** La réponse : son type, puis sa valeur. Voir parole() dans la page. */
    private final BiConsumer<String, String> answer;
    /** Une phrase à la fois, dans l'ordre ; les téléchargements à part, pour ne pas les faire attendre. */
    private final ExecutorService speaking = Executors.newSingleThreadExecutor(), fetching = Executors.newSingleThreadExecutor();
    private volatile boolean stopFetching;
    /** Ce qui a été demandé avant ce numéro ne sert plus à rien. */
    private volatile int from;
    private OfflineTts engine;
    private String loaded = "";
    private TextToSpeech phone;

    Parole(Context context, BiConsumer<String, String> answer) {
        this.context = context;
        this.answer = answer;
        home = new File(context.getNoBackupFilesDir(), "parole");
    }

    /** Les voix déjà là, séparées par des virgules. */
    String installed() {
        StringBuilder here = new StringBuilder();
        for (Map.Entry<String, Voice> voice : VOICES.entrySet()) {
            if (model(voice.getKey()).length() == voice.getValue().size) here.append(here.length() == 0 ? "" : ",").append(voice.getKey());
        }
        return here.toString();
    }

    private File model(String id) {
        return new File(home, id + ".onnx");
    }

    void fetch(String id) {
        Voice voice = VOICES.get(id);
        if (voice == null) return;
        stopFetching = false;
        submit(fetching, () -> {
            File part = new File(home, id + ".part");
            try {
                home.mkdirs();
                download(id, voice, part);
                answer.accept("installee", id);
            } catch (IOException | NoSuchAlgorithmException e) {
                part.delete();
                answer.accept(stopFetching ? "annulee" : "echec", id);
            }
        });
    }

    private void download(String id, Voice voice, File part) throws IOException, NoSuchAlgorithmException {
        HttpURLConnection line = (HttpURLConnection) new URL(voice.url()).openConnection();
        line.setConnectTimeout(20000);
        line.setReadTimeout(30000);
        MessageDigest print = MessageDigest.getInstance("SHA-256");
        long read = 0;
        int said = -1;
        try (InputStream in = line.getInputStream(); FileOutputStream out = new FileOutputStream(part)) {
            byte[] piece = new byte[1 << 16];
            for (int n; (n = in.read(piece)) > 0; ) {
                if (stopFetching) throw new IOException("annulé");
                out.write(piece, 0, n);
                print.update(piece, 0, n);
                read += n;
                int percent = (int) (read * 100 / voice.size);
                if (percent != said) answer.accept("avance", id + " " + percent);
                said = percent;
            }
        } finally {
            line.disconnect();
        }
        StringBuilder hex = new StringBuilder();
        for (byte b : print.digest()) hex.append(String.format("%02x", b));
        if (read != voice.size || !hex.toString().equals(voice.sha256) || !part.renameTo(model(id))) throw new IOException("empreinte");
    }

    void stopFetch() {
        stopFetching = true;
    }

    void erase(String id) {
        if (!VOICES.containsKey(id)) return;
        submit(speaking, () -> {
            if (loaded.equals(id)) unload();
            model(id).delete();
            answer.accept("effacee", id);
        });
    }

    /** id : une voix téléchargée, ou vide pour celle d'Android. La réponse est un son WAV, que la page joue. */
    void say(int number, String text, String id, int speaker, String language) {
        submit(speaking, () -> {
            if (number < from) return;
            try {
                if (VOICES.containsKey(id)) {
                    load(id);
                    GeneratedAudio sound = engine.generate(text, speaker, 1f);
                    if (sound.getSamples().length == 0) throw new IOException("vide");
                    send(number, wav(sound.getSamples(), sound.getSampleRate()));
                } else sayWithPhone(number, text, language);
            } catch (IOException | RuntimeException | UnsatisfiedLinkError e) {
                answer.accept("rate", String.valueOf(number));
            }
        });
    }

    /** Ce qui était demandé avant ce numéro s'oublie. */
    void forget(int number) {
        from = number;
    }

    private void send(int number, byte[] sound) {
        answer.accept("son", number + " " + Base64.encodeToString(sound, Base64.NO_WRAP));
    }

    private void load(String id) throws IOException {
        if (loaded.equals(id)) return;
        unload();
        File data = new File(home, "espeak-ng-data"), tokens = new File(home, id + ".txt");
        if (!new File(data, "pret").exists()) {
            copy("parole/espeak-ng-data", data);
            new File(data, "pret").createNewFile();
        }
        if (!tokens.exists()) copy("parole/" + id + ".txt", tokens);
        OfflineTtsVitsModelConfig vits = new OfflineTtsVitsModelConfig();
        vits.setModel(model(id).getPath());
        vits.setTokens(tokens.getPath());
        vits.setDataDir(data.getPath());
        vits.setLengthScale(SLOW);
        OfflineTtsModelConfig model = new OfflineTtsModelConfig(vits, new OfflineTtsMatchaModelConfig(), new OfflineTtsKokoroModelConfig(),
                new OfflineTtsKittenModelConfig(), Math.min(4, Math.max(2, Runtime.getRuntime().availableProcessors() / 2)), false, "cpu");
        OfflineTtsConfig config = new OfflineTtsConfig();
        config.setModel(model);
        engine = new OfflineTts(null, config);
        loaded = id;
    }

    private void unload() {
        if (engine != null) engine.release();
        engine = null;
        loaded = "";
    }

    /** Le moteur lit des fichiers, pas l'intérieur de l'APK. */
    private void copy(String asset, File to) throws IOException {
        String[] inside = context.getAssets().list(asset);
        if (inside != null && inside.length > 0) {
            to.mkdirs();
            for (String name : inside) copy(asset + "/" + name, new File(to, name));
            return;
        }
        try (InputStream in = context.getAssets().open(asset); FileOutputStream out = new FileOutputStream(to)) {
            pour(in, out);
        }
    }

    private static void pour(InputStream in, java.io.OutputStream out) throws IOException {
        byte[] piece = new byte[1 << 14];
        for (int n; (n = in.read(piece)) > 0; ) out.write(piece, 0, n);
    }

    private static byte[] wav(float[] samples, int rate) {
        ByteBuffer out = ByteBuffer.allocate(44 + samples.length * 2).order(ByteOrder.LITTLE_ENDIAN);
        out.put("RIFF".getBytes()).putInt(36 + samples.length * 2).put("WAVEfmt ".getBytes()).putInt(16).putShort((short) 1).putShort((short) 1)
                .putInt(rate).putInt(rate * 2).putShort((short) 2).putShort((short) 16).put("data".getBytes()).putInt(samples.length * 2);
        for (float s : samples) out.putShort((short) (Math.max(-1, Math.min(1, s)) * 32767));
        return out.array();
    }

    private void sayWithPhone(int number, String text, String language) {
        if (phone == null) {
            phone = new TextToSpeech(context, state -> {
                if (state == TextToSpeech.SUCCESS) submit(speaking, () -> write(number, text, language));
                else answer.accept("rate", String.valueOf(number));
            });
        } else write(number, text, language);
    }

    private void write(int number, String text, String language) {
        if (number < from) return;
        File file = new File(context.getCacheDir(), "parole-" + number + ".wav");
        int known = phone.setLanguage("en".equals(language) ? Locale.US : Locale.FRANCE);
        if (known == TextToSpeech.LANG_MISSING_DATA || known == TextToSpeech.LANG_NOT_SUPPORTED) {
            answer.accept("rate", String.valueOf(number));
            return;
        }
        phone.setOnUtteranceProgressListener(new UtteranceProgressListener() {
            @Override
            public void onStart(String id) {
            }

            @Override
            public void onDone(String id) {
                File done = new File(context.getCacheDir(), "parole-" + id + ".wav");
                try (FileInputStream in = new FileInputStream(done)) {
                    ByteArrayOutputStream sound = new ByteArrayOutputStream();
                    pour(in, sound);
                    send(Integer.parseInt(id), sound.toByteArray());
                } catch (IOException e) {
                    answer.accept("rate", id);
                }
                done.delete();
            }

            @Override
            public void onError(String id) {
                answer.accept("rate", id);
            }
        });
        if (phone.synthesizeToFile(text, new Bundle(), file, String.valueOf(number)) != TextToSpeech.SUCCESS) {
            answer.accept("rate", String.valueOf(number));
        }
    }

    /** La lecture est finie : une voix chargée tient soixante mégaoctets de mémoire. */
    void rest() {
        submit(speaking, this::unload);
    }

    void close() {
        stopFetching = true;
        submit(speaking, this::unload);
        speaking.shutdown();
        fetching.shutdown();
        if (phone != null) phone.shutdown();
    }

    private static void submit(ExecutorService queue, Runnable work) {
        try {
            queue.execute(work);
        } catch (RejectedExecutionException e) {
            // L'app se ferme.
        }
    }
}
