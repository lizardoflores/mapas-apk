package cl.paradas.ruta.auto;

import android.Manifest;
import android.content.Context;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.location.Location;
import android.location.LocationManager;
import android.os.Handler;
import android.os.Looper;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.core.content.ContextCompat;
import java.io.BufferedReader;
import java.io.InputStreamReader;
import java.net.HttpURLConnection;
import java.net.URL;
import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.Iterator;
import java.util.List;
import java.util.Locale;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import org.json.JSONArray;
import org.json.JSONObject;

public final class PoiRepository {
    public static final String PREFS_NAME = "paradas_auto_prefs";
    public static final String KEY_ROOM = "room_code";
    public static final String KEY_SENTIDO = "sentido_filter";
    public static final String KEY_TIPO = "tipo_filter";
    public static final String KEY_POIS_JSON = "pois_json";
    public static final String KEY_LAST_SYNC = "last_sync_ms";

    public static final String DEFAULT_ROOM = "hacia-puerto-montt";
    public static final String ROOM_LA_SERENA = "hacia-la-serena";
    public static final String DEFAULT_SENTIDO = "TODOS";
    public static final String DEFAULT_TIPO = "TODOS";

    public static final double FALLBACK_LAT = -33.495;
    public static final double FALLBACK_LNG = -70.713;

    private static final String FIREBASE_RTDB_BASE =
            "https://mapas-90c5f-default-rtdb.firebaseio.com/rooms/";

    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();
    private static final Handler MAIN_HANDLER = new Handler(Looper.getMainLooper());

    public interface FetchCallback {
        void onComplete(boolean success);
    }

    private PoiRepository() {}

    public static SharedPreferences prefs(Context ctx) {
        return ctx.getApplicationContext().getSharedPreferences(PREFS_NAME, Context.MODE_PRIVATE);
    }

    public static String sanitizeRoomCode(@Nullable String raw) {
        if (raw == null) {
            return DEFAULT_ROOM;
        }
        String cleaned = raw.trim().toLowerCase(Locale.ROOT).replaceAll("[^a-z0-9-_]", "");
        return cleaned.isEmpty() ? DEFAULT_ROOM : cleaned;
    }

    public static String getRoomDisplayName(String roomCode) {
        if (DEFAULT_ROOM.equals(roomCode)) {
            return "Hacia Puerto Montt";
        }
        if (ROOM_LA_SERENA.equals(roomCode)) {
            return "Hacia La Serena";
        }
        return roomCode;
    }

    public static String getRoomCode(Context ctx) {
        return sanitizeRoomCode(prefs(ctx).getString(KEY_ROOM, DEFAULT_ROOM));
    }

    public static String getSentidoFilter(Context ctx) {
        String val = prefs(ctx).getString(KEY_SENTIDO, DEFAULT_SENTIDO);
        return (val == null || val.trim().isEmpty()) ? DEFAULT_SENTIDO : val.trim();
    }

    public static String getTipoFilter(Context ctx) {
        String val = prefs(ctx).getString(KEY_TIPO, DEFAULT_TIPO);
        return (val == null || val.trim().isEmpty()) ? DEFAULT_TIPO : val.trim();
    }

    public static void setRoomCode(Context ctx, String roomCode) {
        String sanitized = sanitizeRoomCode(roomCode);
        String previous = getRoomCode(ctx);
        SharedPreferences.Editor ed = prefs(ctx).edit().putString(KEY_ROOM, sanitized);
        if (!sanitized.equals(previous)) {
            ed.putString(KEY_POIS_JSON, "{}");
            ed.putLong(KEY_LAST_SYNC, 0L);
        }
        ed.apply();
    }

    public static void setSentidoFilter(Context ctx, String sentido) {
        String value = (sentido == null || sentido.trim().isEmpty()) ? DEFAULT_SENTIDO : sentido.trim();
        prefs(ctx).edit().putString(KEY_SENTIDO, value).apply();
    }

    public static void setTipoFilter(Context ctx, String tipo) {
        String value = (tipo == null || tipo.trim().isEmpty()) ? DEFAULT_TIPO : tipo.trim();
        prefs(ctx).edit().putString(KEY_TIPO, value).apply();
    }

    public static void saveFromWeb(
            Context ctx,
            @Nullable String roomCode,
            @Nullable String sentido,
            @Nullable String tipo,
            @Nullable String poisJson) {
        SharedPreferences.Editor ed = prefs(ctx).edit();
        if (roomCode != null && !roomCode.trim().isEmpty()) {
            String nextRoom = sanitizeRoomCode(roomCode);
            String prevRoom = getRoomCode(ctx);
            ed.putString(KEY_ROOM, nextRoom);
            if (!nextRoom.equals(prevRoom) && (poisJson == null || poisJson.trim().isEmpty())) {
                ed.putString(KEY_POIS_JSON, "{}");
                ed.putLong(KEY_LAST_SYNC, 0L);
            }
        }
        if (sentido != null && !sentido.trim().isEmpty()) {
            ed.putString(KEY_SENTIDO, sentido.trim());
        }
        if (tipo != null && !tipo.trim().isEmpty()) {
            ed.putString(KEY_TIPO, tipo.trim());
        }
        if (poisJson != null && !poisJson.trim().isEmpty()) {
            ed.putString(KEY_POIS_JSON, poisJson);
            ed.putLong(KEY_LAST_SYNC, System.currentTimeMillis());
        }
        ed.apply();
    }

    public static boolean hasLocationPermission(Context ctx) {
        return ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_FINE_LOCATION)
                == PackageManager.PERMISSION_GRANTED
                || ContextCompat.checkSelfPermission(ctx, Manifest.permission.ACCESS_COARSE_LOCATION)
                == PackageManager.PERMISSION_GRANTED;
    }

    @Nullable
    public static Location getBestLastKnownLocation(Context ctx) {
        if (!hasLocationPermission(ctx)) {
            return null;
        }
        LocationManager lm = (LocationManager) ctx.getSystemService(Context.LOCATION_SERVICE);
        if (lm == null) {
            return null;
        }
        String[] providers = new String[] {
            LocationManager.GPS_PROVIDER,
            LocationManager.NETWORK_PROVIDER,
            LocationManager.PASSIVE_PROVIDER
        };
        Location best = null;
        for (String provider : providers) {
            try {
                Location loc = lm.getLastKnownLocation(provider);
                if (loc == null) {
                    continue;
                }
                if (best == null || loc.getTime() > best.getTime()) {
                    best = loc;
                }
            } catch (SecurityException | IllegalArgumentException ignored) {
                // Ignora proveedor no disponible o permiso revocado
            }
        }
        return best;
    }

    public static double haversineKm(double lat1, double lng1, double lat2, double lng2) {
        final double R = 6371.0;
        double dLat = Math.toRadians(lat2 - lat1);
        double dLng = Math.toRadians(lng2 - lng1);
        double a = Math.sin(dLat / 2.0) * Math.sin(dLat / 2.0)
                + Math.cos(Math.toRadians(lat1))
                * Math.cos(Math.toRadians(lat2))
                * Math.sin(dLng / 2.0)
                * Math.sin(dLng / 2.0);
        double c = 2.0 * Math.atan2(Math.sqrt(a), Math.sqrt(1.0 - a));
        return R * c;
    }

    public static String formatDistance(double km) {
        if (Double.isNaN(km) || km < 0.0) {
            return "";
        }
        if (km < 1.0) {
            return Math.round(km * 1000.0) + " m";
        }
        if (km < 10.0) {
            return String.format(Locale.US, "%.1f km", km);
        }
        return Math.round(km) + " km";
    }

    public static List<PoiItem> loadFilteredSorted(Context ctx, double refLat, double refLng) {
        String rawJson = prefs(ctx).getString(KEY_POIS_JSON, "{}");
        String sentidoFilter = getSentidoFilter(ctx);
        String tipoFilter = getTipoFilter(ctx);
        List<PoiItem> result = new ArrayList<>();
        if (rawJson == null || rawJson.trim().isEmpty()) {
            return result;
        }
        try {
            String trimmed = rawJson.trim();
            if (trimmed.startsWith("{")) {
                JSONObject root = new JSONObject(trimmed);
                Iterator<String> keys = root.keys();
                while (keys.hasNext()) {
                    String key = keys.next();
                    JSONObject obj = root.optJSONObject(key);
                    if (obj != null) {
                        addIfValid(result, key, obj, sentidoFilter, tipoFilter, refLat, refLng);
                    }
                }
            } else if (trimmed.startsWith("[")) {
                JSONArray arr = new JSONArray(trimmed);
                for (int i = 0; i < arr.length(); i++) {
                    JSONObject obj = arr.optJSONObject(i);
                    if (obj != null) {
                        addIfValid(result, String.valueOf(i), obj, sentidoFilter, tipoFilter, refLat, refLng);
                    }
                }
            }
        } catch (Exception ignored) {
            // Retorna lista vacía si el caché está corrupto
        }

        Collections.sort(result, new Comparator<PoiItem>() {
            @Override
            public int compare(PoiItem a, PoiItem b) {
                return Double.compare(a.distanceKm, b.distanceKm);
            }
        });
        return result;
    }

    private static void addIfValid(
            List<PoiItem> target,
            String fallbackId,
            JSONObject obj,
            String sentidoFilter,
            String tipoFilter,
            double refLat,
            double refLng) {
        double lat = parseDouble(obj, "lat");
        double lng = parseDouble(obj, "lng");
        if (Double.isNaN(lat) || Double.isNaN(lng) || lat < -90.0 || lat > 90.0 || lng < -180.0 || lng > 180.0) {
            return;
        }
        String sentido = obj.optString("sentido", "").trim();
        if (!DEFAULT_SENTIDO.equalsIgnoreCase(sentidoFilter) && !sentido.equalsIgnoreCase(sentidoFilter)) {
            return;
        }
        String tipo = obj.optString("tipoParada", obj.optString("tipo", "Otro")).trim();
        if (tipo.isEmpty()) {
            tipo = "Otro";
        }
        if (!DEFAULT_TIPO.equalsIgnoreCase(tipoFilter) && !tipo.equalsIgnoreCase(tipoFilter)) {
            return;
        }
        String id = obj.optString("id", fallbackId);
        String lugar = obj.optString("lugar", "Parada sin nombre").trim();
        if (lugar.isEmpty()) {
            lugar = "Parada sin nombre";
        }
        double km = parseDouble(obj, "km");
        if (Double.isNaN(km) || km < 0.0) {
            km = 0.0;
        }
        double distKm = haversineKm(refLat, refLng, lat, lng);
        target.add(new PoiItem(id, lugar, tipo, km, lat, lng, sentido, distKm));
    }

    private static double parseDouble(JSONObject obj, String key) {
        if (!obj.has(key) || obj.isNull(key)) {
            return Double.NaN;
        }
        Object val = obj.opt(key);
        if (val instanceof Number) {
            return ((Number) val).doubleValue();
        }
        try {
            return Double.parseDouble(String.valueOf(val).trim().replace(',', '.'));
        } catch (NumberFormatException e) {
            return Double.NaN;
        }
    }

    public static void fetchRoomAsync(Context ctx, String roomCode, @NonNull FetchCallback callback) {
        final Context appCtx = ctx.getApplicationContext();
        final String targetRoom = sanitizeRoomCode(roomCode);
        EXECUTOR.execute(() -> {
            boolean ok = false;
            HttpURLConnection conn = null;
            try {
                String encoded = URLEncoder.encode(targetRoom, "UTF-8");
                URL url = new URL(FIREBASE_RTDB_BASE + encoded + "/paradas.json");
                conn = (HttpURLConnection) url.openConnection();
                conn.setRequestMethod("GET");
                conn.setConnectTimeout(8000);
                conn.setReadTimeout(8000);
                conn.setRequestProperty("Accept", "application/json");
                int code = conn.getResponseCode();
                if (code >= 200 && code < 300) {
                    StringBuilder sb = new StringBuilder();
                    try (BufferedReader br = new BufferedReader(
                            new InputStreamReader(conn.getInputStream(), StandardCharsets.UTF_8))) {
                        String line;
                        while ((line = br.readLine()) != null) {
                            sb.append(line);
                        }
                    }
                    String body = sb.toString().trim();
                    if (body.isEmpty() || "null".equals(body)) {
                        body = "{}";
                    }
                    if (targetRoom.equals(getRoomCode(appCtx))) {
                        prefs(appCtx).edit()
                                .putString(KEY_POIS_JSON, body)
                                .putLong(KEY_LAST_SYNC, System.currentTimeMillis())
                                .apply();
                    }
                    ok = true;
                }
            } catch (Exception ignored) {
                ok = false;
            } finally {
                if (conn != null) {
                    conn.disconnect();
                }
            }
            final boolean result = ok;
            MAIN_HANDLER.post(() -> callback.onComplete(result));
        });
    }
}
