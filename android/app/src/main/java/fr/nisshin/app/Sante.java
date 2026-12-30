package fr.nisshin.app;

import android.annotation.TargetApi;
import android.app.Activity;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.health.connect.AggregateRecordsGroupedByPeriodResponse;
import android.health.connect.AggregateRecordsRequest;
import android.health.connect.HealthConnectException;
import android.health.connect.HealthConnectManager;
import android.health.connect.HealthPermissions;
import android.health.connect.LocalTimeRangeFilter;
import android.health.connect.ReadRecordsRequestUsingFilters;
import android.health.connect.ReadRecordsResponse;
import android.health.connect.TimeInstantRangeFilter;
import android.health.connect.datatypes.SleepSessionRecord;
import android.health.connect.datatypes.StepsRecord;
import android.os.Build;
import android.os.OutcomeReceiver;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.time.Instant;
import java.time.LocalDate;
import java.time.Period;
import java.time.ZoneId;
import java.time.temporal.ChronoUnit;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.function.Consumer;

/** Le sommeil et les pas gardés par Health Connect, quelle que soit la montre. Lus sur le téléphone, jamais modifiés. */
class Sante {
    private static final int DAYS = 7;
    private static final int PAGE = 5000;

    private final Activity app;
    private final Consumer<String> answer;
    private final ExecutorService worker = Executors.newSingleThreadExecutor();

    Sante(Activity app, Consumer<String> answer) {
        this.app = app;
        this.answer = answer;
    }

    /** Health Connect fait partie d'Android depuis la version 14 ; avant, il faudrait une bibliothèque de plus. */
    static boolean possible() {
        return Build.VERSION.SDK_INT >= 34;
    }

    @TargetApi(34)
    static String[] permissions() {
        return new String[]{HealthPermissions.READ_SLEEP, HealthPermissions.READ_STEPS};
    }

    private boolean allowed(String permission) {
        return app.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }

    String state() {
        if (!possible() || app.getSystemService(HealthConnectManager.class) == null) return "absent";
        for (String permission : permissions()) if (allowed(permission)) return "ok";
        return "permission";
    }

    /** La page d'Android où accorder l'accès, quand il ne pose plus la question. */
    @TargetApi(34)
    static Intent settings(String app) {
        return new Intent(HealthConnectManager.ACTION_MANAGE_HEALTH_PERMISSIONS).putExtra(Intent.EXTRA_PACKAGE_NAME, app);
    }

    void close() {
        worker.shutdown();
    }

    /** Répond {"nuits": [{"d": début, "f": fin}], "pas": {"2026-01-31": 8431}} ; une partie refusée ou en panne manque. */
    void read() {
        if (!state().equals("ok")) return;
        try {
            sleep(new JSONObject());
        } catch (RuntimeException e) {
            fail(e);
        }
    }

    private void fail(Exception e) {
        answer.accept("{\"erreur\":" + JSONObject.quote(e.getClass().getSimpleName()) + "}");
    }

    @TargetApi(34)
    private void sleep(JSONObject found) {
        if (!allowed(HealthPermissions.READ_SLEEP)) {
            steps(found);
            return;
        }
        Instant now = Instant.now();
        ReadRecordsRequestUsingFilters<SleepSessionRecord> request =
                new ReadRecordsRequestUsingFilters.Builder<>(SleepSessionRecord.class)
                        .setTimeRangeFilter(new TimeInstantRangeFilter.Builder()
                                .setStartTime(now.minus(DAYS + 1, ChronoUnit.DAYS)).setEndTime(now).build())
                        .build();
        app.getSystemService(HealthConnectManager.class).readRecords(request, worker,
                new Then<ReadRecordsResponse<SleepSessionRecord>>(found) {
                    @Override
                    void add(ReadRecordsResponse<SleepSessionRecord> response) throws JSONException {
                        JSONArray nights = new JSONArray();
                        for (SleepSessionRecord night : response.getRecords()) {
                            nights.put(new JSONObject().put("d", night.getStartTime().toEpochMilli())
                                    .put("f", night.getEndTime().toEpochMilli()));
                        }
                        found.put("nuits", nights);
                    }

                    @Override
                    void next() {
                        steps(found);
                    }
                });
    }

    /** Le total de chaque jour : Android y écarte lui-même les pas comptés deux fois, par la montre et par le téléphone. */
    @TargetApi(34)
    private void steps(JSONObject found) {
        if (!allowed(HealthPermissions.READ_STEPS)) {
            answer.accept(found.toString());
            return;
        }
        LocalDate today = LocalDate.now();
        AggregateRecordsRequest<Long> request = new AggregateRecordsRequest.Builder<Long>(new LocalTimeRangeFilter.Builder()
                .setStartTime(today.minusDays(DAYS - 1).atStartOfDay()).setEndTime(today.plusDays(1).atStartOfDay()).build())
                .addAggregationType(StepsRecord.STEPS_COUNT_TOTAL).build();
        app.getSystemService(HealthConnectManager.class).aggregateGroupByPeriod(request, Period.ofDays(1), worker,
                new Then<List<AggregateRecordsGroupedByPeriodResponse<Long>>>(found) {
                    @Override
                    void add(List<AggregateRecordsGroupedByPeriodResponse<Long>> days) throws JSONException {
                        JSONObject steps = new JSONObject();
                        for (AggregateRecordsGroupedByPeriodResponse<Long> day : days) {
                            Long total = day.get(StepsRecord.STEPS_COUNT_TOTAL);
                            if (total != null) steps.put(day.getStartTime().toLocalDate().toString(), (long) total);
                        }
                        found.put("pas", steps);
                    }

                    @Override
                    void next() {
                        JSONObject steps = found.optJSONObject("pas");
                        if (steps == null || steps.length() == 0) records(found, new HashMap<>(), 0);
                        else answer.accept(found.toString());
                    }
                });
    }

    /**
     * Sans total : Android ne compte que les applis de sa liste de priorité, et la montre peut ne pas y être. On relit alors
     * chaque relevé. Entre plusieurs applis, on garde la plus complète : les additionner compterait deux fois les mêmes pas.
     */
    @TargetApi(34)
    private void records(JSONObject found, Map<String, Map<String, Long>> byDay, long page) {
        Instant now = Instant.now();
        ReadRecordsRequestUsingFilters.Builder<StepsRecord> request =
                new ReadRecordsRequestUsingFilters.Builder<>(StepsRecord.class)
                        .setTimeRangeFilter(new TimeInstantRangeFilter.Builder()
                                .setStartTime(LocalDate.now().minusDays(DAYS - 1).atStartOfDay(ZoneId.systemDefault()).toInstant())
                                .setEndTime(now).build())
                        .setPageSize(PAGE);
        // Android refuse l'ordre et la page à la fois : la page suivante garde l'ordre de la première.
        if (page > 0) request.setPageToken(page);
        long[] following = {-1};
        app.getSystemService(HealthConnectManager.class).readRecords(request.build(), worker,
                new Then<ReadRecordsResponse<StepsRecord>>(found) {
                    @Override
                    void add(ReadRecordsResponse<StepsRecord> response) throws JSONException {
                        for (StepsRecord walk : response.getRecords()) {
                            String day = walk.getStartTime().atZone(ZoneId.systemDefault()).toLocalDate().toString();
                            byDay.computeIfAbsent(day, d -> new HashMap<>())
                                    .merge(String.valueOf(walk.getMetadata().getDataOrigin().getPackageName()), walk.getCount(), Long::sum);
                        }
                        following[0] = response.getNextPageToken();
                        JSONObject steps = new JSONObject();
                        for (Map.Entry<String, Map<String, Long>> day : byDay.entrySet()) {
                            steps.put(day.getKey(), (long) Collections.max(day.getValue().values()));
                        }
                        found.put("pas", steps);
                    }

                    @Override
                    void next() {
                        if (following[0] > 0) records(found, byDay, following[0]);
                        else answer.accept(found.toString());
                    }
                });
    }

    /** Une lecture, puis la suite : une panne de l'une n'empêche pas l'autre. */
    @TargetApi(34)
    private abstract class Then<T> implements OutcomeReceiver<T, HealthConnectException> {
        private final JSONObject found;

        Then(JSONObject found) {
            this.found = found;
        }

        abstract void add(T response) throws JSONException;

        abstract void next();

        @Override
        public void onResult(T response) {
            try {
                add(response);
                next();
            } catch (JSONException | RuntimeException e) {
                fail(e);
            }
        }

        @Override
        public void onError(HealthConnectException e) {
            try {
                found.put("erreur", "code " + e.getErrorCode());
                next();
            } catch (JSONException | RuntimeException other) {
                fail(other);
            }
        }
    }
}
