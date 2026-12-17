package cl.paradas.ruta.auto;

import android.content.Intent;
import androidx.annotation.NonNull;
import androidx.car.app.CarAppService;
import androidx.car.app.Session;
import androidx.car.app.validation.HostValidator;

public class ParadasCarAppService extends CarAppService {
    @NonNull
    @Override
    public HostValidator createHostValidator() {
        // Permite pruebas locales en modo desarrollador de Android Auto y Desktop Head Unit.
        // Para publicación en Google Play, restringir mediante allowlist de hosts oficiales.
        return HostValidator.ALLOW_ALL_HOSTS_VALIDATOR;
    }

    @NonNull
    @Override
    public Session onCreateSession() {
        return new ParadasCarSession();
    }
}
