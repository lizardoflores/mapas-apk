package cl.paradas.ruta.auto;

import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "ParadasSync")
public class ParadasSyncPlugin extends Plugin {
    @PluginMethod
    public void syncState(PluginCall call) {
        String roomCode = call.getString("roomCode");
        String sentido = call.getString("sentido");
        String tipo = call.getString("tipo");
        String poisJson = call.getString("poisJson");
        PoiRepository.saveFromWeb(getContext(), roomCode, sentido, tipo, poisJson);
        call.resolve();
    }
}
