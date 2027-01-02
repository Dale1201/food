# Yolk

An offline app for looking up the nutrition of Australian ingredients, dishes and fast food.

```bash
npm install
npm run fetch-data   # download the public source data, once
npm run import       # build public/food.db; rerun after editing data/chains, then reload
npm run dev          # http://localhost:3000
```

`npm run build` writes the static site to `out/`, and `npm start` serves it.

## Android app

On an Android phone, download [Yolk.apk](https://github.com/Dale1201/food/releases/latest/download/Yolk.apk), open it, and allow the install.
Every push to `master` publishes a new release, which installs over the previous one and keeps your data.
Only the newest 3 releases are kept.

### Build it yourself

The app in `android/` wraps the same build with Capacitor and needs no connection or server.
Building it needs JDK 21 and the Android SDK.

```bash
npm run android:apk        # prints the path of the signed APK
adb install -r android/app/build/outputs/apk/release/app-release.apk
```

Your profile, goals, favourites, saved meals, own foods and "My day" are saved on the phone and survive updates.
If phone backup is on, Android may also keep a copy in your Google account.
Uninstalling the app deletes them, so save a backup from the Profile page first.
The app was once called Nutri, and the package ID, signing key and backup format keep that name so updates and old backups still work.
The first build creates a signing key in `~/.config/nutri-android/`.
Back that folder up: an installed app can only be updated by an APK signed with the same key.

### Signing on GitHub

The `Android` workflow signs with two repository secrets, which hold the same key:

```bash
base64 < ~/.config/nutri-android/release.p12 | gh secret set ANDROID_KEYSTORE
sed -n 's/^storePassword=//p' ~/.config/nutri-android/keystore.properties | gh secret set ANDROID_KEYSTORE_PASSWORD
```

## Food data

Australian foods come from the Australian Food Composition Database Release 3 and AUSNUT 2023, © Food Standards Australia New Zealand, used under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/).
Some values are converted, combined or left out, and FSANZ does not endorse this app.
US foods come from USDA FoodData Central, SR Legacy (2018).
Fast food menus come from each chain's own nutrition guide or from CalorieKing, and every item in `data/chains/` links to its source.

## Label photos

"Add a food" can read a Nutrition Information Panel from a photo, on the device.
`public/ocr/` holds the two models: PP-OCRv6 tiny finds the text and PP-OCRv5 mobile (English) reads it.
Both are by [PaddlePaddle](https://github.com/PaddlePaddle/PaddleOCR) under the Apache License 2.0, converted for ONNX Runtime by [ppu-paddle-ocr-models](https://huggingface.co/snowfluke/ppu-paddle-ocr-models/tree/b703cc4d45acb2fd6efa0f1de1abc2c6d2938730).
`src/lib/ocr/panel.ts` turns the text into label values.

## Food photos

`public/photos/` holds one small example photo per type of food, all from Wikimedia Commons under a public domain, CC0 or CC BY licence.
`src/lib/photo-credits.ts` records the source, author and licence of each, and the app shows them under Profile, Photo credits.
`src/lib/photo.ts` decides which foods get which photo.
After adding a credit, run `npx tsx scripts/photos.ts` to make the missing files.
After changing one, name its type, such as `npx tsx scripts/photos.ts egg`, because files that exist are otherwise skipped.
