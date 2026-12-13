# ORION Mobile (Expo)

Unified customer chat + staff admin app. Design patterns from the Inspect360 Mobile Design Blueprint; colours are ORION navy / brass / alabaster.

The Expo app root is this folder (`Mobile/`). `Inspect360-Mobile-Design-Blueprint/` is the design reference kit only.

Audit, progress and test notes: [`docs/mobile/`](../docs/mobile/).

## Run

```bash
cd Mobile
cp .env.example .env   # set EXPO_PUBLIC_API_URL to your FastAPI host
npm start
```

Use a device/emulator with network access to the backend (`EXPO_PUBLIC_API_URL`). Physical devices need your LAN IP, not `localhost`.

## App icon

Icons are generated from `frontend/public/logo.png` (emblem only):

```bash
cd Mobile
python scripts/generate_icons.py
```

Then rebuild the APK — launcher icons are baked into the binary; Expo Go / hot reload will not change them.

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

`eas.json` profile `preview` sets `android.buildType: apk`, update `channel: preview`, and bakes in `EXPO_PUBLIC_API_URL` (default Lightsail host). Change that env value in `eas.json` if the API host moves. Cleartext HTTP is enabled via `expo-build-properties` so `http://…` backends work on Android 9+.

## OTA updates (no new APK for JS/UI changes)

EAS Update pushes JavaScript, styles, and most images to installs that already have a matching native build (`runtimeVersion` follows `version` in `app.json`).

**One-time:** install an APK built **after** `expo-updates` was added (versionCode 3+). Older APKs cannot receive OTA.

**Publish after a JS/UI change:**

```bash
cd Mobile
# First time (or when the API URL changes) — store env for the update export:
npx eas-cli@latest env:set preview --name EXPO_PUBLIC_API_URL --value http://3.110.215.59 --visibility plaintext --non-interactive

npx eas-cli@latest update --channel preview --environment preview --message "Describe the change"
# or: npm run update:preview -- --message "Describe the change"
```

On the phone: open ORION (it checks for updates on launch). If an update is waiting, the app reloads once with the new bundle.

**Still needs a new APK** when you change native code, add/remove native modules, or bump Expo SDK / `version` (runtime). Examples: new permissions, icon/splash native assets, `expo-build-properties`.

## Stack

- Expo SDK 58 / React Native 0.88 / TypeScript
- React Navigation 7 (native stack + bottom tabs) — not Expo Router
- SecureStore for staff tokens; AsyncStorage for guest conversation id, locale, theme

## Voice

The Voice screen is a **disabled UI shell**. There is no LiveKit/SIP backend. Do not present it as working calls.
