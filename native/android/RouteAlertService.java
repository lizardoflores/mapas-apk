package com.lizardo.ruta5ns;

import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.app.Service;
import android.content.Context;
import android.content.Intent;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Build;
import android.os.Bundle;
import android.os.IBinder;
import androidx.core.app.NotificationCompat;
import org.json.JSONArray;
import org.json.JSONObject;
import java.util.HashSet;
import java.util.Set;

public class RouteAlertService extends Service implements LocationListener {
    public static final String ACTION_START = "com.lizardo.ruta5ns.ALERT_START";
    public static final String ACTION_UPDATE = "com.lizardo.ruta5ns.ALERT_UPDATE";
    public static final String EXTRA_POIS = "pois_json";
    public static final String EXTRA_RADIUS = "radius_meters";
    private static final String CHANNEL_ID = "ruta5ns_proximity";
    private static final int NOTIFICATION_ID = 5201;
    private LocationManager locationManager;
    private JSONArray pois = new JSONArray();
    private int radiusMeters = 1500;
    private boolean locationStarted = false;
    private final Set<String> notified = new HashSet<>();

    @Override public void onCreate() {
        super.onCreate();
        locationManager = (LocationManager) getSystemService(LOCATION_SERVICE);
        createChannel();
        startForeground(NOTIFICATION_ID, buildStatusNotification("Alertas de proximidad activas"));
        android.content.SharedPreferences prefs = getSharedPreferences("route_alerts", MODE_PRIVATE);
        try { pois = new JSONArray(prefs.getString(EXTRA_POIS, "[]")); radiusMeters = prefs.getInt(EXTRA_RADIUS, 1500); } catch (Exception ignored) { }
    }

    @Override public int onStartCommand(Intent intent, int flags, int startId) {
        if (intent != null) {
            String action = intent.getAction();
            if (ACTION_UPDATE.equals(action) || ACTION_START.equals(action)) {
                try { pois = new JSONArray(intent.getStringExtra(EXTRA_POIS) == null ? "[]" : intent.getStringExtra(EXTRA_POIS)); } catch (Exception ignored) { pois = new JSONArray(); }
                radiusMeters = intent.getIntExtra(EXTRA_RADIUS, 1500);
                getSharedPreferences("route_alerts", MODE_PRIVATE).edit().putString(EXTRA_POIS, pois.toString()).putInt(EXTRA_RADIUS, radiusMeters).apply();
                if (ACTION_START.equals(action) || !locationStarted) requestLocation();
            }
        } else requestLocation();
        return START_STICKY;
    }

    private void requestLocation() {
        try {
            if (checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) != android.content.pm.PackageManager.PERMISSION_GRANTED && checkSelfPermission(android.Manifest.permission.ACCESS_COARSE_LOCATION) != android.content.pm.PackageManager.PERMISSION_GRANTED) return;
            locationManager.removeUpdates(this);
            if (locationManager.isProviderEnabled(LocationManager.GPS_PROVIDER)) locationManager.requestLocationUpdates(LocationManager.GPS_PROVIDER, 10000L, 50f, this);
            else locationManager.requestLocationUpdates(LocationManager.NETWORK_PROVIDER, 15000L, 75f, this);
            locationStarted = true;
        } catch (Exception ignored) { }
    }

    @Override public void onLocationChanged(Location location) {
        for (int i = 0; i < pois.length(); i++) {
            JSONObject poi = pois.optJSONObject(i); if (poi == null) continue;
            double lat = poi.optDouble("lat", Double.NaN), lng = poi.optDouble("lng", Double.NaN);
            if (Double.isNaN(lat) || Double.isNaN(lng)) continue;
            String type = poi.optString("tipoParada", "");
            if (!(type.toLowerCase().contains("servicio") || type.toLowerCase().contains("descanso"))) continue;
            if (Build.VERSION.SDK_INT >= 26 && location.hasBearing()) {
                float bearing = location.getBearing();
                String movingSense = bearing >= 90f && bearing < 270f ? "Norte-Sur" : "Sur-Norte";
                String poiSense = poi.optString("sentido", poi.optString("SENTIDO", ""));
                if (!poiSense.isEmpty() && !poiSense.equals(movingSense)) continue;
            }
            float[] result = new float[1]; Location.distanceBetween(location.getLatitude(), location.getLongitude(), lat, lng, result);
            String id = poi.optString("id", poi.optString("lugar", "poi") + i);
            if (result[0] <= radiusMeters && notified.add(id)) {
                String name = poi.optString("lugar", "Parada cercana");
                NotificationManager manager = (NotificationManager) getSystemService(NOTIFICATION_SERVICE);
                try {
                    manager.notify(6000 + Math.abs(id.hashCode() % 1000), new NotificationCompat.Builder(this, CHANNEL_ID)
                        .setSmallIcon(android.R.drawable.ic_menu_mylocation).setContentTitle("Parada próxima")
                        .setContentText(name + " a " + Math.round(result[0]) + " m")
                        .setPriority(NotificationCompat.PRIORITY_HIGH).setAutoCancel(true).build());
                } catch (SecurityException ignored) { }
            }
            if (result[0] > radiusMeters * 1.5f) notified.remove(id);
        }
    }

    private Notification buildStatusNotification(String text) {
        Intent launch = getPackageManager().getLaunchIntentForPackage(getPackageName());
        PendingIntent pending = launch == null ? null : PendingIntent.getActivity(this, 0, launch, PendingIntent.FLAG_UPDATE_CURRENT | (Build.VERSION.SDK_INT >= 23 ? PendingIntent.FLAG_IMMUTABLE : 0));
        return new NotificationCompat.Builder(this, CHANNEL_ID).setSmallIcon(android.R.drawable.ic_menu_mylocation)
            .setContentTitle("Ruta5-NS").setContentText(text).setOngoing(true).setContentIntent(pending)
            .setPriority(NotificationCompat.PRIORITY_LOW).build();
    }

    private void createChannel() {
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) {
            NotificationChannel channel = new NotificationChannel(CHANNEL_ID, "Alertas de proximidad", NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("Avisos de estaciones de servicio y áreas de descanso cercanas.");
            ((NotificationManager) getSystemService(NOTIFICATION_SERVICE)).createNotificationChannel(channel);
        }
    }

    @Override public void onProviderEnabled(String provider) { }
    @Override public void onProviderDisabled(String provider) { }
    @Override public void onStatusChanged(String provider, int status, Bundle extras) { }
    @Override public void onDestroy() { try { locationManager.removeUpdates(this); } catch (Exception ignored) { } super.onDestroy(); }
    @Override public IBinder onBind(Intent intent) { return null; }
}
