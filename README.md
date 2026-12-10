# Merge Fight

A mobile game for Android, designed as a family project and built with
[Phaser](https://phaser.io) (game engine) and [Capacitor](https://capacitorjs.com)
(wraps the web game as an Android app).

The game is written in **TypeScript** (compiled to JavaScript by Vite). The **same code** runs in a phone's browser
during development and inside the installed Android app.

> Status: holding page (v0.0.1): title screen with two blobs you can tap to make jump.

---

## Quick start

Requirements: **Node.js 24+** (Capacitor 9 needs it). Java 21 and the Android SDK
are only needed to build the APK.

```bash
npm install
npm run dev        # starts a dev server; open the printed URL in a browser
```

`npm run dev` listens on your local network (`--host`), so a phone on the same
Wi-Fi can open the "Network" URL it prints.

## Getting it onto an Android phone

### Option A: browser link (fastest, for quick checks)

The current build is published as a private claude.ai page:
https://claude.ai/artifact/2AY5jpHfb5rbcCqPdWSC5f. Open it on the phone (signed in
to claude.ai) and play. You can also open the dev server URL in Chrome on the same Wi-Fi.

To update the published page, run `npm run build:preview`. It writes a single
self-contained file, `dist-preview/merge-fight.html` (Phaser loads from cdnjs),
and that file is what gets published.

It's the same game, with these differences:

- the address bar or claude.ai's interface may show around it
- saved progress is stored separately from the installed app
- portrait lock and the Android back button only work in the app

### Option B: installed app via Firebase App Distribution (main route)

Every push to `main` makes GitHub Actions build the APK and send it to
[Firebase App Distribution](https://firebase.google.com/docs/app-distribution).
Testers in the `family` group get an email, and the **Firebase App Tester** app
on the phone offers the new build to install.

First time on a phone:

1. Open the invite email from Firebase on the phone and accept it.
2. Install Firebase App Tester when prompted, sign in with the invited Google account.
3. Tap Merge Fight → **Download**, then install. Allow "install unknown apps" for
   App Tester once. If Play Protect warns, choose **More details → Install anyway**.

After that, open App Tester (or tap the notification) and install each new build.
The in-game corner label shows the build number, e.g. `v0.0.1 (build 12)`.

Updates install over the old version because every build is signed with the same
key (`android/app/merge-fight-debug.keystore`, a debug-only key) and the build
number becomes Android's `versionCode`. An APK signed with a different key (for
example, an earlier one built elsewhere) must be uninstalled first.

Each run also keeps the APK on the run's page in the GitHub **Actions** tab
(as a zip) as a fallback.

#### Firebase setup (one-time)

- Firebase project with an Android app whose package name is `com.mergefight.game`
- App Distribution: a tester group with alias `family`
- Workflow `env.FIREBASE_APP_ID` in `.github/workflows/build-apk.yml` set to the
  Android app ID (`1:…:android:…`)
- Repo secret `FIREBASE_SERVICE_ACCOUNT`: JSON key of a Google Cloud service
  account with the **Firebase App Distribution Admin** role

Without the secret or app ID, the workflow still builds and just skips distribution.

## Building the APK

```bash
# one-time: install the Android SDK (Linux), skip if you have Android Studio
ANDROID_HOME=/opt/android-sdk ./scripts/setup-android-sdk.sh
export ANDROID_HOME=/opt/android-sdk

npm run android:apk
# → android/app/build/outputs/apk/debug/app-debug.apk
```

`npm run android:apk` builds the web game into `dist/`, copies it into the
Android project (`cap sync`), and runs Gradle.

With Android Studio installed you can instead run `npm run android:open` and
press Run with a phone plugged in by USB (USB debugging enabled).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run typecheck` | Type-check with `tsc` (no output files) |
| `npm run build` | Type-check, then production web build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run build:preview` | Single-file browser build for the shareable link (`dist-preview/merge-fight.html`) |
| `npm run android:sync` | Web build + copy into the Android project |
| `npm run android:apk` | Web build + sync + build debug APK |
| `npm run android:open` | Open the Android project in Android Studio |

## Project layout

```
index.html               page that hosts the game canvas
src/main.ts              Phaser game config (720×1280 portrait, scaled to fit)
src/scenes/              one file per screen/scene
src/sound.ts             sound effects generated in code (Web Audio, no files)
src/env.d.ts             global type declarations (e.g. __APP_VERSION__)
src/phaser-global.ts     lets the browser-preview build use Phaser from a CDN
vite.preview.config.ts   config for the browser-preview build
tsconfig.json            TypeScript settings (strict)
public/                  static files copied as-is (future images, music)
capacitor.config.json    app id (com.mergefight.game), name, web dir
android/                 native Android project generated by Capacitor
scripts/                 helper scripts (Android SDK setup, preview inlining)
.github/workflows/       CI: builds the debug APK on every push
```

## Art and sound

- Current graphics are drawn in code (shapes and generated textures), so there are no image files yet.
- Hand-drawn art: photograph drawings, cut them out (transparent PNG),
  and put them in `public/assets/`. Load them in a scene's `preload()`.
- Free CC0 asset packs from [Kenney](https://kenney.nl/assets) work well too.
- Sound effects are synthesised in `src/sound.js`.

## Notes

- Game coordinates are a fixed 720×1280 portrait canvas. Phaser scales it to the
  screen, so positions work the same on every phone.
- The app is locked to portrait in `android/app/src/main/AndroidManifest.xml`.
- The in-game version label comes from `package.json` `version` plus the CI
  build number. Bump `version` in `package.json` for milestones.
- Debug APKs only. Publishing to the Play Store would need a release signing key.
