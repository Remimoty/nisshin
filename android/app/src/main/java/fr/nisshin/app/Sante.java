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
import android.health.connect.datatypes.NutritionRecord;
import android.health.connect.datatypes.SleepSessionRecord;
import android.health.connect.datatypes.StepsRecord;
import android.health.connect.datatypes.units.Mass;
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
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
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
        return new String[]{HealthPermissions.READ_SLEEP, HealthPermissions.READ_STEPS, HealthPermissions.READ_NUTRITION};
    }

    private boolean allowed(String permission) {
        return app.checkSelfPermission(permission) == PackageManager.PERMISSION_GRANTED;
    }

    boolean meals() {
        return possible() && allowed(HealthPermissions.READ_NUTRITION);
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
            meals(new JSONObject());
        } catch (RuntimeException e) {
            fail(e);
        }
    }

    private void fail(Exception e) {
        answer.accept("{\"erreur\":" + JSONObject.quote(e.getClass().getSimpleName()) + "}");
    }

    /** Ce que contient un repas : nos noms, et comment Health Connect donne la valeur, en kilocalories, grammes ou milligrammes. */
    @TargetApi(34)
    private static Map<String, Double> contents(NutritionRecord meal) {
        Map<String, Double> all = new LinkedHashMap<>();
        if (meal.getEnergy() != null) all.put("kcal", meal.getEnergy().getInCalories() / 1000);
        put(all, "prot", meal.getProtein(), 1);
        put(all, "gluc", meal.getTotalCarbohydrate(), 1);
        put(all, "sucr", meal.getSugar(), 1);
        put(all, "lip", meal.getTotalFat(), 1);
        put(all, "sat", meal.getSaturatedFat(), 1);
        put(all, "fib", meal.getDietaryFiber(), 1);
        // Un gramme de sodium vient de deux grammes et demi de sel.
        put(all, "sel", meal.getSodium(), 2.5);
        put(all, "vitc", meal.getVitaminC(), 1000);
        put(all, "vitd", meal.getVitaminD(), 1_000_000);
        put(all, "vitb12", meal.getVitaminB12(), 1_000_000);
        put(all, "fer", meal.getIron(), 1000);
        put(all, "calc", meal.getCalcium(), 1000);
        put(all, "magn", meal.getMagnesium(), 1000);
        put(all, "pota", meal.getPotassium(), 1000);
        put(all, "zinc", meal.getZinc(), 1000);
        return all;
    }

    @TargetApi(34)
    private static void put(Map<String, Double> all, String name, Mass mass, double times) {
        if (mass != null) all.put(name, mass.getInGrams() * times);
    }

    /** Le total de chaque jour. Deux applis de repas compteraient deux fois : on garde celle qui en dit le plus. */
    @TargetApi(34)
    private void meals(JSONObject found) {
        if (!allowed(HealthPermissions.READ_NUTRITION)) {
            sleep(found);
            return;
        }
        ReadRecordsRequestUsingFilters<NutritionRecord> request =
                new ReadRecordsRequestUsingFilters.Builder<>(NutritionRecord.class)
                        .setTimeRangeFilter(new TimeInstantRangeFilter.Builder()
                                .setStartTime(LocalDate.now().minusDays(DAYS - 1).atStartOfDay(ZoneId.systemDefault()).toInstant())
                                .setEndTime(Instant.now()).build())
                        .setPageSize(PAGE).build();
        app.getSystemService(HealthConnectManager.class).readRecords(request, worker,
                new Then<ReadRecordsResponse<NutritionRecord>>(found) {
                    @Override
                    void add(ReadRecordsResponse<NutritionRecord> response) throws JSONException {
                        Map<String, Map<String, Map<String, Double>>> byDay = new HashMap<>();
                        for (NutritionRecord meal : response.getRecords()) {
                            String day = meal.getStartTime().atZone(ZoneId.systemDefault()).toLocalDate().toString();
                            Map<String, Double> total = byDay.computeIfAbsent(day, d -> new HashMap<>())
                                    .computeIfAbsent(String.valueOf(meal.getMetadata().getDataOrigin().getPackageName()), p -> new LinkedHashMap<>());
                            contents(meal).forEach((name, n) -> total.merge(name, n, Double::sum));
                        }
                        JSONObject meals = new JSONObject();
                        for (Map.Entry<String, Map<String, Map<String, Double>>> day : byDay.entrySet()) {
                            Map<String, Double> best = Collections.max(day.getValue().values(),
                                    Comparator.comparingDouble(m -> m.getOrDefault("kcal", 0.0)));
                            JSONObject one = new JSONObject();
                            for (Map.Entry<String, Double> n : best.entrySet()) one.put(n.getKey(), Math.round(n.getValue() * 10) / 10.0);
                            meals.put(day.getKey(), one);
                        }
                        found.put("repas", meals);
                    }

                    @Override
                    void next() {
                        sleep(found);
                    }
                });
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
