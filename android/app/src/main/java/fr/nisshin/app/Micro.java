package fr.nisshin.app;

import android.annotation.SuppressLint;
import android.media.AudioFormat;
import android.media.AudioRecord;
import android.media.MediaRecorder;
import android.os.ParcelFileDescriptor;

import java.io.IOException;
import java.io.OutputStream;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;
import java.util.function.DoubleConsumer;

/**
 * Le micro, ouvert une seule fois et tenu par l'app. Le son part dans un tuyau que le service vocal lit : comme il n'ouvre pas le micro
 * lui-même, il ne fait pas entendre son signal à chaque phrase.
 */
class Micro {
    static final int RATE = 16_000;
    /** Un dixième de seconde, en octets. */
    private static final int SLICE = RATE / 10 * 2;
    /** Ce que le service peut laisser attendre avant qu'on en conclue qu'il n'écoute pas : huit secondes. */
    private static final int LATE = 80;

    private final AudioRecord record;
    private final DoubleConsumer level;
    private final BlockingQueue<byte[]> waiting = new LinkedBlockingQueue<>();
    private volatile boolean open = true;
    private ParcelFileDescriptor[] pipe;

    @SuppressLint("MissingPermission")
    Micro(DoubleConsumer level) throws IOException {
        this.level = level;
        int size = AudioRecord.getMinBufferSize(RATE, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        record = new AudioRecord(MediaRecorder.AudioSource.VOICE_RECOGNITION, RATE, AudioFormat.CHANNEL_IN_MONO,
                AudioFormat.ENCODING_PCM_16BIT, Math.max(size, SLICE * 10));
        if (record.getState() != AudioRecord.STATE_INITIALIZED) {
            record.release();
            throw new IOException("micro");
        }
        pipe = ParcelFileDescriptor.createPipe();
        record.startRecording();
        new Thread(this::listen, "micro").start();
        new Thread(this::pour, "micro-tuyau").start();
    }

    /** Le bout du tuyau à donner au service. */
    ParcelFileDescriptor source() {
        return pipe[0];
    }

    /** Vrai si le service ne vide pas le tuyau : il ne sait pas lire un son qu'on lui donne. */
    boolean ignored() {
        return waiting.size() > LATE;
    }

    private void listen() {
        byte[] slice = new byte[SLICE];
        while (open) {
            int n = record.read(slice, 0, SLICE);
            if (n <= 0) break;
            double sum = 0;
            for (int i = 0; i + 1 < n; i += 2) {
                int sample = (short) ((slice[i] & 0xff) | slice[i + 1] << 8);
                sum += (double) sample * sample;
            }
            level.accept(Math.sqrt(sum / (n / 2.0)) / Short.MAX_VALUE);
            waiting.add(java.util.Arrays.copyOf(slice, n));
        }
        open = false;
        record.stop();
        record.release();
    }

    /** À part : un tuyau plein bloque celui qui écrit, et le micro ne doit rien manquer. */
    private void pour() {
        try (OutputStream out = new ParcelFileDescriptor.AutoCloseOutputStream(pipe[1])) {
            while (open || !waiting.isEmpty()) {
                byte[] slice = waiting.poll(200, TimeUnit.MILLISECONDS);
                if (slice != null) out.write(slice);
            }
        } catch (IOException e) {
            // Le service a refermé son bout : il a fini.
        } catch (InterruptedException e) {
            Thread.currentThread().interrupt();
        }
    }

    /** Ferme le micro. Ce qui est déjà dit finit de couler, puis le tuyau se ferme, et le service rend sa dernière phrase. */
    void close() {
        open = false;
    }

    /** Tout lâcher, sans attendre. */
    void drop() {
        open = false;
        waiting.clear();
        try {
            pipe[0].close();
        } catch (IOException e) {
            // Déjà fermé.
        }
    }
}
