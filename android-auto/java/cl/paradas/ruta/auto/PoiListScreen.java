package cl.paradas.ruta.auto;

import android.content.Context;
import android.location.Location;
import android.location.LocationListener;
import android.location.LocationManager;
import android.os.Bundle;
import android.os.Looper;
import android.text.SpannableString;
import android.text.Spanned;
import androidx.annotation.NonNull;
import androidx.annotation.Nullable;
import androidx.car.app.CarContext;
import androidx.car.app.CarToast;
import androidx.car.app.Screen;
import androidx.car.app.constraints.ConstraintManager;
import androidx.car.app.model.Action;
import androidx.car.app.model.ActionStrip;
import androidx.car.app.model.CarColor;
import androidx.car.app.model.CarIcon;
import androidx.car.app.model.CarLocation;
import androidx.car.app.model.Distance;
import androidx.car.app.model.DistanceSpan;
import androidx.car.app.model.ItemList;
import androidx.car.app.model.Metadata;
import androidx.car.app.model.Place;
import androidx.car.app.model.PlaceListMapTemplate;
import androidx.car.app.model.PlaceMarker;
import androidx.car.app.model.Row;
import androidx.car.app.model.Template;
import androidx.car.app.versioning.CarAppApiLevels;
import androidx.core.graphics.drawable.IconCompat;
import androidx.lifecycle.DefaultLifecycleObserver;
import androidx.lifecycle.LifecycleOwner;
import cl.paradas.ruta.R;
import java.util.List;

public class PoiListScreen extends Screen implements DefaultLifecycleObserver {
    private static final int DEFAULT_MAX_ITEMS = 6;
    private static final int MAX_ITEMS_CAP = 12;

    @Nullable
    private Location currentLocation;
    private boolean isFetching = false;

    private final LocationListener locationListener = new LocationListener() {
        @Override
        public void onLocationChanged(@NonNull Location location) {
            boolean shouldInvalidate = currentLocation == null
                    || location.distanceTo(currentLocation) >= 150f;
            currentLocation = location;
            if (shouldInvalidate) {
                invalidate();
            }
        }

        @Override
        public void onStatusChanged(String provider, int status, Bundle extras) {}

        @Override
        public void onProviderEnabled(@NonNull String provider) {}

        @Override
        public void onProviderDisabled(@NonNull String provider) {}
    };

    public PoiListScreen(@NonNull CarContext carContext) {
        super(carContext);
        this.currentLocation = PoiRepository.getBestLastKnownLocation(carContext);
        getLifecycle().addObserver(this);
    }

    @Override
    public void onStart(@NonNull LifecycleOwner owner) {
        startLocationUpdates();
        refreshFromCloud(false);
    }

    @Override
    public void onStop(@NonNull LifecycleOwner owner) {
        stopLocationUpdates();
    }

    private void startLocationUpdates() {
        if (!PoiRepository.hasLocationPermission(getCarContext())) {
            return;
        }
        LocationManager lm = (LocationManager) getCarContext().getSystemService(Context.LOCATION_SERVICE);
        if (lm == null) {
            return;
        }
        try {
            if (lm.isProviderEnabled(LocationManager.GPS_PROVIDER)) {
                lm.requestLocationUpdates(
                        LocationManager.GPS_PROVIDER, 15000L, 100f, locationListener, Looper.getMainLooper());
            } else if (lm.isProviderEnabled(LocationManager.NETWORK_PROVIDER)) {
                lm.requestLocationUpdates(
                        LocationManager.NETWORK_PROVIDER, 15000L, 100f, locationListener, Looper.getMainLooper());
            }
        } catch (SecurityException | IllegalArgumentException ignored) {
            // Permiso revocado o proveedor no disponible
        }
    }

    private void stopLocationUpdates() {
        LocationManager lm = (LocationManager) getCarContext().getSystemService(Context.LOCATION_SERVICE);
        if (lm == null) {
            return;
        }
        try {
            lm.removeUpdates(locationListener);
        } catch (SecurityException ignored) {
            // Sin acción
        }
    }

    private void refreshFromCloud(boolean showToast) {
        String room = PoiRepository.getRoomCode(getCarContext());
        isFetching = true;
        invalidate();
        PoiRepository.fetchRoomAsync(getCarContext(), room, success -> {
            isFetching = false;
            if (showToast) {
                String msg = success ? "Paradas actualizadas" : "Sin conexión (usando caché)";
                CarToast.makeText(getCarContext(), msg, CarToast.LENGTH_SHORT).show();
            }
            invalidate();
        });
    }

    private int resolveMaxItems() {
        int limit = DEFAULT_MAX_ITEMS;
        if (getCarContext().getCarAppApiLevel() >= CarAppApiLevels.LEVEL_2) {
            ConstraintManager cm = getCarContext().getCarService(ConstraintManager.class);
            if (cm != null) {
                int hostLimit = cm.getContentLimit(ConstraintManager.CONTENT_LIMIT_TYPE_PLACE_LIST);
                if (hostLimit > 0) {
                    limit = Math.min(hostLimit, MAX_ITEMS_CAP);
                }
            }
        }
        return limit;
    }

    private static CarColor markerColorForTipo(String tipo) {
        if ("Área de descanso".equalsIgnoreCase(tipo)) {
            return CarColor.GREEN;
        }
        if ("Estación de servicio".equalsIgnoreCase(tipo)) {
            return CarColor.BLUE;
        }
        if ("Peaje".equalsIgnoreCase(tipo)) {
            return CarColor.RED;
        }
        if ("Restaurante / Comida".equalsIgnoreCase(tipo)) {
            return CarColor.YELLOW;
        }
        if ("Mirador / Turístico".equalsIgnoreCase(tipo)) {
            return CarColor.PRIMARY;
        }
        return CarColor.DEFAULT;
    }

    private static Distance toCarDistance(double km) {
        if (km < 1.0) {
            return Distance.create(Math.round(km * 1000.0), Distance.UNIT_METERS);
        }
        if (km < 10.0) {
            return Distance.create(Math.round(km * 10.0) / 10.0, Distance.UNIT_KILOMETERS_P1);
        }
        return Distance.create(Math.round(km), Distance.UNIT_KILOMETERS);
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        String roomCode = PoiRepository.getRoomCode(getCarContext());
        String roomTitle = PoiRepository.getRoomDisplayName(roomCode);
        boolean hasLocPerm = PoiRepository.hasLocationPermission(getCarContext());
        if (hasLocPerm && currentLocation == null) {
            currentLocation = PoiRepository.getBestLastKnownLocation(getCarContext());
        }

        double refLat = currentLocation != null ? currentLocation.getLatitude() : PoiRepository.FALLBACK_LAT;
        double refLng = currentLocation != null ? currentLocation.getLongitude() : PoiRepository.FALLBACK_LNG;

        List<PoiItem> pois = PoiRepository.loadFilteredSorted(getCarContext(), refLat, refLng);

        CarIcon refreshIcon = new CarIcon.Builder(
                IconCompat.createWithResource(getCarContext(), R.drawable.ic_car_refresh))
                .build();

        ActionStrip actionStrip = new ActionStrip.Builder()
                .addAction(new Action.Builder()
                        .setTitle("Filtro")
                        .setOnClickListener(() ->
                                getScreenManager().push(new FilterScreen(getCarContext(), () -> refreshFromCloud(false))))
                        .build())
                .addAction(new Action.Builder()
                        .setIcon(refreshIcon)
                        .setOnClickListener(() -> refreshFromCloud(true))
                        .build())
                .build();

        PlaceListMapTemplate.Builder builder = new PlaceListMapTemplate.Builder()
                .setTitle(roomTitle)
                .setHeaderAction(Action.APP_ICON)
                .setActionStrip(actionStrip)
                .setCurrentLocationEnabled(hasLocPerm);

        if (isFetching && pois.isEmpty()) {
            builder.setLoading(true);
            return builder.build();
        }

        ItemList.Builder listBuilder = new ItemList.Builder();
        if (pois.isEmpty()) {
            listBuilder.setNoItemsMessage("Sin paradas para el filtro actual");
        } else {
            int maxItems = Math.min(pois.size(), resolveMaxItems());
            for (int i = 0; i < maxItems; i++) {
                final PoiItem poi = pois.get(i);
                CarColor markerColor = markerColorForTipo(poi.tipoParada);
                PlaceMarker marker = new PlaceMarker.Builder()
                        .setColor(markerColor)
                        .build();
                Place place = new Place.Builder(CarLocation.create(poi.lat, poi.lng))
                        .setMarker(marker)
                        .build();

                String line1Text = "   \u00b7 " + poi.tipoParada + " \u00b7 KM " + poi.formattedKm();
                SpannableString line1 = new SpannableString(line1Text);
                line1.setSpan(
                        DistanceSpan.create(toCarDistance(poi.distanceKm)),
                        0,
                        1,
                        Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);

                Row.Builder rowBuilder = new Row.Builder()
                        .setTitle(poi.lugar)
                        .addText(line1)
                        .setMetadata(new Metadata.Builder().setPlace(place).build())
                        .setOnClickListener(() ->
                                getScreenManager().push(new PoiDetailScreen(getCarContext(), poi)));

                if (!poi.sentido.isEmpty()) {
                    rowBuilder.addText(poi.sentido);
                }

                listBuilder.addItem(rowBuilder.build());
            }
        }

        builder.setItemList(listBuilder.build());
        builder.setAnchor(new Place.Builder(CarLocation.create(refLat, refLng)).build());
        return builder.build();
    }
}
