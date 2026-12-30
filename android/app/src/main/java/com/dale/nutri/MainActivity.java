package com.dale.nutri;

import android.content.res.Configuration;
import android.os.Build;
import android.os.Bundle;
import android.os.Environment;
import android.webkit.WebView;
import androidx.activity.EdgeToEdge;
import androidx.activity.OnBackPressedCallback;
import androidx.annotation.NonNull;
import androidx.core.content.ContextCompat;
import androidx.core.splashscreen.SplashScreen;
import com.getcapacitor.BridgeActivity;
import java.io.File;

public class MainActivity extends BridgeActivity {

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        SplashScreen.installSplashScreen(this);
        registerPlugin(FileSaver.class);
        super.onCreate(savedInstanceState);
        EdgeToEdge.enable(this);
        if (Build.VERSION.SDK_INT >= 29) getWindow().setNavigationBarContrastEnforced(false);
        paintBackground();
        getOnBackPressedDispatcher().addCallback(this, new OnBackPressedCallback(true) {
            @Override
            public void handleOnBackPressed() {
                WebView web = getBridge().getWebView();
                if (web.canGoBack()) web.goBack();
                else moveTaskToBack(true);
            }
        });
    }

    // The bridge loads the page, so the storage has to be attached before it starts.
    @Override
    protected void load() {
        WebView web = findViewById(com.getcapacitor.android.R.id.webview);
        web.addJavascriptInterface(new DeviceStorage(this), "NutriStorage");
        super.load();
    }

    // The manifest handles uiMode changes without recreating the activity, so the colours are reapplied here.
    @Override
    public void onConfigurationChanged(@NonNull Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        paintBackground();
    }

    @Override
    public void onStart() {
        super.onStart();
        deleteOldLabelPhotos();
    }

    // Capacitor leaves every photo it takes for the page in this folder. The newest may still be in use.
    private void deleteOldLabelPhotos() {
        File dir = getExternalFilesDir(Environment.DIRECTORY_PICTURES);
        File[] photos = dir == null ? null : dir.listFiles();
        if (photos == null) return;
        long anHourAgo = System.currentTimeMillis() - 3_600_000;
        for (File photo : photos) {
            if (photo.lastModified() < anHourAgo) photo.delete();
        }
    }

    private void paintBackground() {
        int bg = ContextCompat.getColor(this, R.color.bg);
        getWindow().getDecorView().setBackgroundColor(bg);
        getBridge().getWebView().setBackgroundColor(bg);
    }
}
