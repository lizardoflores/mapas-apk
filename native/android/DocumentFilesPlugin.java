package com.lizardo.ruta5ns;

import android.app.Activity;
import android.content.Intent;
import android.net.Uri;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;

@CapacitorPlugin(name = "DocumentFiles")
public class DocumentFilesPlugin extends Plugin {
    @PluginMethod
    public void saveText(PluginCall call) {
        String filename = call.getString("filename");
        if (filename == null || filename.trim().isEmpty()) filename = "ruta5ns-export.json";
        String mime = call.getString("mimeType");
        if (mime == null || mime.trim().isEmpty()) mime = "application/json";
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT);
        intent.addCategory(Intent.CATEGORY_OPENABLE);
        intent.setType(mime);
        intent.putExtra(Intent.EXTRA_TITLE, filename);
        startActivityForResult(call, intent, "saveDocumentResult");
    }

    @ActivityCallback
    private void saveDocumentResult(PluginCall call, ActivityResult result) {
        if (call == null) return;
        if (result.getResultCode() != Activity.RESULT_OK || result.getData() == null || result.getData().getData() == null) {
            call.reject("Exportación cancelada."); return;
        }
        Uri uri = result.getData().getData();
        try (OutputStream output = getContext().getContentResolver().openOutputStream(uri)) {
            if (output == null) throw new IllegalStateException("No se pudo abrir el destino elegido.");
            String content = call.getString("content");
            if (content == null) content = "";
            output.write(content.getBytes(StandardCharsets.UTF_8));
            JSObject resultData = new JSObject(); resultData.put("uri", uri.toString()); resultData.put("saved", true);
            call.resolve(resultData);
        } catch (Exception ex) { call.reject("No se pudo guardar el archivo: " + ex.getMessage()); }
    }
}
