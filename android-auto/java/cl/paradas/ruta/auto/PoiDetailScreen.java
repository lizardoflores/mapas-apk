package cl.paradas.ruta.auto;

import android.content.Intent;
import android.net.Uri;
import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.CarToast;
import androidx.car.app.HostException;
import androidx.car.app.Screen;
import androidx.car.app.model.Action;
import androidx.car.app.model.CarColor;
import androidx.car.app.model.Pane;
import androidx.car.app.model.PaneTemplate;
import androidx.car.app.model.Row;
import androidx.car.app.model.Template;
import java.util.Locale;

public class PoiDetailScreen extends Screen {
    private final PoiItem poi;

    public PoiDetailScreen(@NonNull CarContext carContext, @NonNull PoiItem poi) {
        super(carContext);
        this.poi = poi;
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        String kmLine = "KM " + poi.formattedKm()
                + (poi.sentido.isEmpty() ? "" : " \u00b7 " + poi.sentido);

        Intent navIntent = new Intent(CarContext.ACTION_NAVIGATE)
                .setData(Uri.parse("geo:0,0?q=" + poi.lat + "," + poi.lng + "(" + Uri.encode(poi.lugar) + ")"));

        Action navigateAction = new Action.Builder()
                .setTitle("Navegar")
                .setBackgroundColor(CarColor.BLUE)
                .setOnClickListener(() -> {
                    try {
                        getCarContext().startCarApp(navIntent);
                    } catch (HostException e) {
                        CarToast.makeText(
                                getCarContext(),
                                "No se pudo abrir la navegación",
                                CarToast.LENGTH_SHORT).show();
                    }
                })
                .build();

        Pane pane = new Pane.Builder()
                .addRow(new Row.Builder()
                        .setTitle(poi.tipoParada)
                        .addText(kmLine)
                        .build())
                .addRow(new Row.Builder()
                        .setTitle("Distancia aproximada")
                        .addText(PoiRepository.formatDistance(poi.distanceKm))
                        .build())
                .addRow(new Row.Builder()
                        .setTitle("Coordenadas GPS")
                        .addText(String.format(Locale.US, "%.5f, %.5f", poi.lat, poi.lng))
                        .build())
                .addAction(navigateAction)
                .build();

        return new PaneTemplate.Builder(pane)
                .setTitle(poi.lugar)
                .setHeaderAction(Action.BACK)
                .build();
    }
}
