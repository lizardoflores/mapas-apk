package cl.paradas.ruta;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;
import cl.paradas.ruta.auto.ParadasSyncPlugin;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        registerPlugin(ParadasSyncPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
