package com.dale.nutri;

import android.app.Activity;
import android.content.ActivityNotFoundException;
import android.content.Intent;
import android.net.Uri;
import android.os.Bundle;
import android.widget.Toast;
import androidx.activity.result.ActivityResult;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.ActivityCallback;
import com.getcapacitor.annotation.CapacitorPlugin;
import java.io.FileNotFoundException;
import java.io.IOException;
import java.io.OutputStream;
import java.nio.charset.StandardCharsets;

/** Saves a JSON file where the user chooses, because WebView ignores downloads. */
@CapacitorPlugin(name = "FileSaver")
public class FileSaver extends Plugin {

    @PluginMethod
    public void save(PluginCall call) {
        Intent intent = new Intent(Intent.ACTION_CREATE_DOCUMENT)
            .addCategory(Intent.CATEGORY_OPENABLE)
            .setType("application/json")
            .putExtra(Intent.EXTRA_TITLE, call.getString("name"));
        try {
            startActivityForResult(call, intent, "write");
        } catch (ActivityNotFoundException e) {
            call.reject("No app can save files", e);
        }
    }

    @ActivityCallback
    private void write(PluginCall call, ActivityResult result) {
        Uri uri = result.getData() == null ? null : result.getData().getData();
        boolean chosen = result.getResultCode() == Activity.RESULT_OK && uri != null;
        if (call == null) {
            if (chosen) Toast.makeText(getContext(), R.string.file_not_saved, Toast.LENGTH_LONG).show();
            return;
        }
        if (!chosen) {
            call.resolve(new JSObject().put("saved", false));
            return;
        }
        String text = call.getString("text", "");
        execute(() -> {
            // "wt" also empties a file that is being replaced.
            try (OutputStream out = getContext().getContentResolver().openOutputStream(uri, "wt")) {
                if (out == null) throw new FileNotFoundException(uri.toString());
                out.write(text.getBytes(StandardCharsets.UTF_8));
            } catch (IOException | RuntimeException e) {
                call.reject("Could not write the file", e);
                return;
            }
            call.resolve(new JSObject().put("saved", true));
        });
    }

    // Capacitor would keep the whole file in the instance state, and Android crashes an app whose state is too large.
    @Override
    protected Bundle saveInstanceState() {
        return null;
    }
}
