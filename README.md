# Food

An offline app for looking up the nutrition of Australian ingredients, dishes and fast food.

```bash
npm install
npm run fetch-data   # download the public source data, once
npm run import       # build public/food.db; rerun after editing data/chains, then reload
npm run dev          # http://localhost:3000
```

`npm run build` writes the static site to `out/`, and `npm start` serves it.

## Android app

The app in `android/` wraps the same build with Capacitor and needs no connection or server.
Building it needs JDK 21 and the Android SDK.

```bash
npm run android:apk        # prints the path of the signed APK
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

Without a cable, copy the APK to the phone, open it, and allow the install.
Your profile, favourites and "My day" stay on the phone and survive updates.
The first build creates a signing key in `~/.config/nutri-android/`.
Back that folder up: an installed app can only be updated by an APK signed with the same key.
The APK contains the food data, so check the FSANZ copyright page before sharing it.
