# ORION Mobile (Expo)

Unified customer chat + staff admin app. Design patterns from the Inspect360 Mobile Design Blueprint; colours are ORION navy / brass / alabaster.

The Expo app root is this folder (`Mobile/`). `Inspect360-Mobile-Design-Blueprint/` is the design reference kit only.

## Run

```bash
cd Mobile
cp .env.example .env   # set EXPO_PUBLIC_API_URL to your FastAPI host
npm start
```

Use a device/emulator with network access to the backend (`EXPO_PUBLIC_API_URL`). Physical devices need your LAN IP, not `localhost`.

## Build Android APK (EAS)

Sideloadable APK (not Play Store AAB). Requires an Expo account (`eas login`).

```bash
cd Mobile
npm install
npx eas-cli@latest build:configure   # once: link project, writes projectId into app.json
npx eas-cli@latest build -p android --profile preview
```

When the cloud build finishes, open the build URL → **Download** the `.apk`, or:

```bash
npx eas-cli@latest build:run -p android --latest
```

`eas.json` profile `preview` sets `android.buildType: apk` and bakes in `EXPO_PUBLIC_API_URL` (default Lightsail host). Change that env value in `eas.json` if the API host moves. Cleartext HTTP is enabled via `expo-build-properties` so `http://…` backends work on Android 9+.

## Stack

- Expo SDK 58 / React Native 0.88 / TypeScript
- React Navigation 7 (native stack + bottom tabs) — not Expo Router
- SecureStore for staff tokens; AsyncStorage for guest conversation id, locale, theme

## Voice

The Voice screen is a **disabled UI shell**. There is no LiveKit/SIP backend. Do not present it as working calls.
