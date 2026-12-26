package com.lizardo.ruta5ns;

import android.Manifest;
import android.content.Intent;
import android.content.pm.PackageManager;
import android.os.Build;
import androidx.core.content.ContextCompat;
import com.getcapacitor.JSArray;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;
import org.json.JSONArray;

@CapacitorPlugin(name = "RouteAlerts")
public class RouteAlertsPlugin extends Plugin {
    @PluginMethod
    public void start(PluginCall call) {
        if (ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_FINE_LOCATION) != PackageManager.PERMISSION_GRANTED &&
            ContextCompat.checkSelfPermission(getContext(), Manifest.permission.ACCESS_COARSE_LOCATION) != PackageManager.PERMISSION_GRANTED) {
            call.reject("Se requiere permiso de ubicación para activar alertas en segundo plano.");
            return;
        }
        JSArray pois = call.getArray("pois");
        if (pois == null) pois = new JSArray();
        Integer radiusValue = call.getInt("radiusMeters");
        int radius = radiusValue == null ? 1500 : radiusValue;
        Intent intent = new Intent(getContext(), RouteAlertService.class);
        intent.setAction(RouteAlertService.ACTION_START);
        intent.putExtra(RouteAlertService.EXTRA_POIS, pois.toString());
        intent.putExtra(RouteAlertService.EXTRA_RADIUS, Math.max(100, Math.min(radius, 10000)));
        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.O) ContextCompat.startForegroundService(getContext(), intent);
        else getContext().startService(intent);
        JSObject result = new JSObject(); result.put("started", true); call.resolve(result);
    }

    @PluginMethod
    public void update(PluginCall call) {
        JSArray pois = call.getArray("pois");
        if (pois == null) pois = new JSArray();
        Integer radiusValue = call.getInt("radiusMeters");
        int radius = radiusValue == null ? 1500 : radiusValue;
        Intent intent = new Intent(getContext(), RouteAlertService.class);
        intent.setAction(RouteAlertService.ACTION_UPDATE);
        intent.putExtra(RouteAlertService.EXTRA_POIS, pois.toString());
        intent.putExtra(RouteAlertService.EXTRA_RADIUS, Math.max(100, Math.min(radius, 10000)));
        getContext().startService(intent);
        call.resolve();
    }

    @PluginMethod
    public void stop(PluginCall call) {
        Intent intent = new Intent(getContext(), RouteAlertService.class);
        getContext().stopService(intent);
        call.resolve();
    }
}
