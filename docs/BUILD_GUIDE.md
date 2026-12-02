# DEATH RACE X — Build, Firebase, AdMob & Play Store Guide

## 1. Android Package & Play Store Target API
- **Package Name:** `com.deathracex.game`
- **Minimum SDK:** `24` (Android 7.0)
- **Target SDK:** `35` (Android 15 — fully satisfies Android 13+ / API 33–35 Play Store requirements)
- **Architectures:** `arm64-v8a`
- **Export Presets:**
  - `Windows Desktop`: `build/windows/DEATH_RACE_X.exe`
  - `Android Test APK`: `build/android/DEATH_RACE_X_test.apk`
  - `Android Release AAB`: `build/android/DEATH_RACE_X_release.aab` (Google Play Store upload format)

## 2. Google AdMob & Android 13+ Configuration
- **AdMob App ID:** `ca-app-pub-3286584236618316~4277478626`
- **Test Ad Unit IDs:** Used automatically in debug builds (`AdMobService.gd`).
- **Production Ad Unit IDs:** `ca-app-pub-3286584236618316/1651315281` and `ca-app-pub-3286584236618316/9949229824` (enabled in signed release builds via `AdMobService.use_production_ids = true`).
- **app-ads.txt:** Served at `/app-ads.txt` on Firebase Hosting (`google.com, pub-3286584236618316, DIRECT, f08c47fec0942fa0`).
- **Android 13+ Manifest:** Merge `docs/AndroidManifest_admob_reference.xml` (includes `com.google.android.gms.permission.AD_ID` and `com.google.android.gms.ads.APPLICATION_ID`).
- **Windows PC:** Uses a separate ethical desktop Supply Drop cooldown system; never calls Android AdMob SDK.

## 3. Firebase Hosting, Firestore & Cloud Functions
1. Sign in to Firebase CLI:
   ```powershell
   firebase login
   ```
2. Deploy Hosting (`death-race-x-48e09`), Firestore Rules, and Cloud Functions:
   ```powershell
   cd "d:\DEATH RACE X"
   firebase deploy --only hosting:death-race-x-48e09
   firebase deploy --only firestore:rules
   cd "d:\DEATH RACE X\backend\firebase\functions"; npm install; cd "d:\DEATH RACE X"
   firebase deploy --only functions
   ```
   > **Note on Java:** `firebase-tools` requires **JDK 21+**. On this machine, JDK 21 is available at `C:\Program Files\Microsoft\jdk-21.0.11.10-hotspot\bin`.

## 4. Security & Secrets Hygiene (Never Commit Keys)
- `.env.local`, `*.keystore`, `*.jks`, `*serviceAccount*.json`, and `backend/firebase/firebase_client_config.local.json` are strictly excluded by `.gitignore`.
- Never place Firebase Admin SDK credentials or release keystore passwords inside tracked repository files.

## 5. Running the Game & Admin Panel
- **Game:** Run `run_game.bat` or `godot --path "d:\DEATH RACE X"`. Press **`F3`** to toggle live FPS telemetry.
- **Admin Panel:** Set `ADMIN_PASSWORD` in your environment and run `run_admin_panel.bat` (`http://localhost:4090`).
- **Build Binaries (.exe / .apk / .aab):** Run `.\build_exports.ps1`.
