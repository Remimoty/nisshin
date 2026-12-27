package fr.nisshin.app;

import android.app.Service;
import android.content.Intent;
import android.media.AudioAttributes;
import android.media.AudioFormat;
import android.media.AudioTrack;
import android.media.session.MediaSession;
import android.media.session.PlaybackState;
import android.os.IBinder;
import android.util.Log;

/** Version d'essai seulement : un lecteur de musique minimal, commandé par les touches média. */
public class FausseMusique extends Service {
    private AudioTrack track;
    private MediaSession session;

    @Override
    public void onCreate() {
        short[] tone = new short[44100];
        for (int i = 0; i < tone.length; i++) tone[i] = (short) (3000 * Math.sin(i * 2 * Math.PI * 440 / 44100));
        track = new AudioTrack.Builder()
                .setAudioAttributes(new AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA)
                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
                .setAudioFormat(new AudioFormat.Builder().setSampleRate(44100)
                        .setEncoding(AudioFormat.ENCODING_PCM_16BIT).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
                .setTransferMode(AudioTrack.MODE_STATIC).setBufferSizeInBytes(tone.length * 2).build();
        track.write(tone, 0, tone.length);
        track.setLoopPoints(0, tone.length, -1);
        session = new MediaSession(this, "FausseMusique");
        session.setCallback(new MediaSession.Callback() {
            @Override public void onPlay() { play(true); }
            @Override public void onPause() { play(false); }
            @Override public void onSkipToNext() { Log.i("FausseMusique", "SUIVANT"); }
        });
        play(true);
        session.setActive(true);
    }

    private void play(boolean on) {
        Log.i("FausseMusique", on ? "LECTURE" : "PAUSE");
        if (on) track.play(); else track.pause();
        session.setPlaybackState(new PlaybackState.Builder()
                .setActions(PlaybackState.ACTION_PLAY | PlaybackState.ACTION_PAUSE | PlaybackState.ACTION_SKIP_TO_NEXT)
                .setState(on ? PlaybackState.STATE_PLAYING : PlaybackState.STATE_PAUSED, 0, 1).build());
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
