package com.dale.nutri;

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
        save(key, value);
    }

    @JavascriptInterface
    public void removeItem(String key) {
        save(key, null);
    }

    /** Null removes the key. The exception reaches the page as a JavaScript error, as it does when localStorage is full. */
    private void save(String key, String value) {
        String old = prefs.getString(key, null);
        if (prefs.edit().putString(key, value).commit()) return;
        // A failed commit still changes what getItem returns, so put the old value back.
        prefs.edit().putString(key, old).apply();
        throw new IllegalStateException("Could not save to the device");
    }
}
