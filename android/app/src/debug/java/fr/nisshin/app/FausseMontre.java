package fr.nisshin.app;

import android.app.Service;
import android.content.Intent;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.InsertRecordsResponse;
import android.health.connect.datatypes.Metadata;
import android.health.connect.datatypes.NutritionRecord;
import android.health.connect.datatypes.SleepSessionRecord;
import android.health.connect.datatypes.StepsRecord;
import android.health.connect.datatypes.units.Energy;
import android.health.connect.datatypes.units.Mass;
import android.os.IBinder;
import android.os.OutcomeReceiver;
import android.util.Log;

import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalTime;
import java.time.ZoneId;
import java.util.List;

/** Version d'essai seulement : range dans Health Connect une nuit et des pas, hier, comme le ferait l'appli d'une montre. */
public class FausseMontre extends Service {
    @Override
    public int onStartCommand(Intent intent, int flags, int id) {
        LocalDate day = LocalDate.now().minusDays(1);
        Metadata from = new Metadata.Builder().build();
        getSystemService(HealthConnectManager.class).insertRecords(List.of(
                new SleepSessionRecord.Builder(from, at(day.minusDays(1), 23, 10), at(day, 6, 25)).build(),
                new NutritionRecord.Builder(from, at(day, 12, 0), at(day, 13, 0)).setEnergy(Energy.fromCalories(1_850_000))
                        .setProtein(Mass.fromGrams(92.4)).setIron(Mass.fromGrams(0.011)).build(),
                new StepsRecord.Builder(from, at(day, 9, 0), at(day, 10, 0), 8431).build()), getMainExecutor(),
                new OutcomeReceiver<InsertRecordsResponse, HealthConnectException>() {
                    @Override public void onResult(InsertRecordsResponse done) { Log.i("FausseMontre", "RANGE"); }
                    @Override public void onError(HealthConnectException e) { Log.i("FausseMontre", "RATE " + e); }
                });
        return START_NOT_STICKY;
    }

    private static Instant at(LocalDate day, int hour, int minute) {
        return day.atTime(LocalTime.of(hour, minute)).atZone(ZoneId.systemDefault()).toInstant();
    }

    @Override public IBinder onBind(Intent intent) { return null; }
}
