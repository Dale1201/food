package com.dale.nutri;

import android.annotation.SuppressLint;
import android.content.Context;
import android.content.SharedPreferences;
import android.webkit.JavascriptInterface;

/**
 * Saved data for the web app, as window.NutriStorage. WebView writes localStorage to disk seconds late,
 * so an entry made just before the app is swiped away would be lost.
 */
final class DeviceStorage {

    private final SharedPreferences prefs;

    DeviceStorage(Context context) {
        prefs = context.getSharedPreferences("nutri", Context.MODE_PRIVATE);
    }

    @JavascriptInterface
    public String getItem(String key) {
        return prefs.getString(key, null);
    }

    @JavascriptInterface
    public void setItem(String key, String value) {
        save(prefs.edit().putString(key, value));
    }

    @JavascriptInterface
    public void removeItem(String key) {
        save(prefs.edit().remove(key));
    }

    // The exception reaches the page as a JavaScript error, as it does when localStorage is full.
    @SuppressLint("ApplySharedPref")
    private static void save(SharedPreferences.Editor editor) {
        if (!editor.commit()) throw new IllegalStateException("Could not save to the device");
    }
}
