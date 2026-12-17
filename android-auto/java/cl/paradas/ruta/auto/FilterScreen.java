package cl.paradas.ruta.auto;

import androidx.annotation.NonNull;
import androidx.car.app.CarContext;
import androidx.car.app.Screen;
import androidx.car.app.model.Action;
import androidx.car.app.model.ItemList;
import androidx.car.app.model.ListTemplate;
import androidx.car.app.model.Row;
import androidx.car.app.model.SectionedItemList;
import androidx.car.app.model.Template;

public class FilterScreen extends Screen {
    private final Runnable onChanged;

    public FilterScreen(@NonNull CarContext carContext, @NonNull Runnable onChanged) {
        super(carContext);
        this.onChanged = onChanged;
    }

    private Row buildOptionRow(String label, boolean selected, Runnable onClick) {
        String title = selected ? "\u25cf " + label : label;
        return new Row.Builder()
                .setTitle(title)
                .setOnClickListener(() -> {
                    onClick.run();
                    onChanged.run();
                    getScreenManager().pop();
                })
                .build();
    }

    @NonNull
    @Override
    public Template onGetTemplate() {
        String activeRoom = PoiRepository.getRoomCode(getCarContext());
        String activeSentido = PoiRepository.getSentidoFilter(getCarContext());

        ItemList.Builder roomList = new ItemList.Builder()
                .addItem(buildOptionRow(
                        "Hacia Puerto Montt",
                        PoiRepository.DEFAULT_ROOM.equals(activeRoom),
                        () -> PoiRepository.setRoomCode(getCarContext(), PoiRepository.DEFAULT_ROOM)))
                .addItem(buildOptionRow(
                        "Hacia La Serena",
                        PoiRepository.ROOM_LA_SERENA.equals(activeRoom),
                        () -> PoiRepository.setRoomCode(getCarContext(), PoiRepository.ROOM_LA_SERENA)));

        if (!PoiRepository.DEFAULT_ROOM.equals(activeRoom)
                && !PoiRepository.ROOM_LA_SERENA.equals(activeRoom)) {
            roomList.addItem(buildOptionRow(
                    activeRoom,
                    true,
                    () -> PoiRepository.setRoomCode(getCarContext(), activeRoom)));
        }

        ItemList sentidoList = new ItemList.Builder()
                .addItem(buildOptionRow(
                        "Todos los sentidos",
                        "TODOS".equalsIgnoreCase(activeSentido),
                        () -> PoiRepository.setSentidoFilter(getCarContext(), "TODOS")))
                .addItem(buildOptionRow(
                        "Norte-Sur",
                        "Norte-Sur".equalsIgnoreCase(activeSentido),
                        () -> PoiRepository.setSentidoFilter(getCarContext(), "Norte-Sur")))
                .addItem(buildOptionRow(
                        "Sur-Norte",
                        "Sur-Norte".equalsIgnoreCase(activeSentido),
                        () -> PoiRepository.setSentidoFilter(getCarContext(), "Sur-Norte")))
                .build();

        return new ListTemplate.Builder()
                .setTitle("Ruta y sentido")
                .setHeaderAction(Action.BACK)
                .addSectionedList(SectionedItemList.create(roomList.build(), "Ruta"))
                .addSectionedList(SectionedItemList.create(sentidoList, "Sentido"))
                .build();
    }
}
