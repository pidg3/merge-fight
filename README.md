# Merge Fight

A mobile game for Android, designed as a family project and built with
[Phaser](https://phaser.io) (game engine) and [Capacitor](https://capacitorjs.com)
(wraps the web game as an Android app).

The game is written in **TypeScript** (compiled to JavaScript by Vite). The **same code** runs in a phone's browser
during development and inside the installed Android app.

> Status: **playable prototype** (v0.2.0). Three sectors (15 stages, 3 mini-bosses,
> 3 sector bosses), all menus, local save. Art is drawn in code (SVG) as a stand-in.

## The game

A sci-fi rogue brawler. Fight through space-pirate corridors, bring the loot
home, merge it into better gear and take on Overlord Malakor, then the Frost
Warden on the Frost Moon and the Hive Queen in the Xeno Hive.

**The loop:** Sector map → pick a stage → fight → collect credits and parts →
back in the backpack: merge, buy, craft and upgrade → next stage.

| Screen | What you do |
|---|---|
| **Sector map** | Three sectors, switched with the arrows at the top. Each has three stages, a mini-boss and a sector boss; beating a boss opens the next sector. Finished stages can be replayed for half the reward. The **MENU** button (bottom left) has sound on/off, **Restart levels** (back to 1-1, keep your gear) and **New game** (wipe everything). |
| **Battle** | Top-down corridor brawler. Clear each room's wave to open the gate to the next. |
| **Sectors** | **1 Scrap Belt**: space pirates, gunners, drones; Scrapjaw; Overlord Malakor. **2 Frost Moon**: snow bombers (grenades), ice bots (ice shards that slow you); Frostjaw (ice spikes); Frost Warden (ice breath, spike lines, shard volleys). **3 Xeno Hive**: swarmers (fast bugs), acid spitters; Toxijaw (acid trail); Hive Queen (acid rain, tail sweep, charge, calls swarms). |
| **Inventory** | 6×6 backpack (20 cells open at the start; buy the locked border cells with credits). Drag two identical items together to merge (Lv1 + Lv1 → Lv2, up to Lv4). Drop a Mystery Wildcard on Lv1–2 gear for +1 level, or tap it to open. Shop: ammo packs (always), 3 slots that restock after every fight, and wildcards for crystals. Drag an item onto the shop to sell it. |
| **Getting gear to merge** | The first shop slot is always a copy of gear you own ("merge bait"; Lv1 in Sector 1, can be Lv2 from Sector 2), and any card that would merge with something in your backpack shows a green **MERGE!** badge. Mini-bosses drop a copy of your equipped weapon (up to Lv2), crates have a small chance of gear, and if a gear drop doesn't fit it merges straight into a matching item instead of being sold. A new game starts with 300 credits, enough for a second sword. |
| **Craft & upgrade** | 3×3 shaped recipes (see RECIPES), e.g. Plasma Axe = 3 alloy plates on top, a laser coil in the middle, energy cores in the bottom corners. Spend credits on +1 heart, Melee ATK, Shield and Speed. |

**Battle controls**

| Touch | Keyboard | Action |
|---|---|---|
| Joystick (left half of the screen) | WASD / arrows | Move |
| ATTACK (hold) | J / Space | 3-hit melee combo, auto-aims at the nearest enemy |
| BLOCK (hold) | K | Energy shield, blocks everything until the shield meter runs out |
| DASH | L / Shift | Quick dodge, invulnerable while dashing |
| BLAST (hold) | I / E | Ranged laser shots (uses ammo, the number on the button) |
| II | Esc / P | Pause |

- Your **best** melee weapon, gun and shield in the backpack are equipped automatically (marked **E**).
- Gold (+1) and cyan (+5) **energy cells** appear for a few seconds. Fill the 10-segment SUPER meter and your next attack is a spin blast.
- **Ammo:** blaster shots come from **Ammo Packs** in the backpack (15 shots each; a new game starts with 2). Shots used are gone; ammo found in a fight (crates, sometimes gunners) is only kept if you win. Buy more packs in the shop. Drop a pack onto a part-used one to combine them.
- Hit **crates** for coins, parts, hearts, crystals and ammo.
- Enemies flash a yellow **!** before they attack; bosses paint **red zones** on the floor before they hit. Block or get out of the way.
- Losing a fight only loses that fight's loot. Clearing a room gives back a heart.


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

## Testing

```bash
npm test           # unit tests for the game rules (grid, merging, shop, crafting, stages)
npm run typecheck
```

For automated play-testing, the battle scene has a simple autoplayer: open the
game with `?bot` (and `?god` to make the hero unbeatable) and start a stage.
Scripts can reach the game through `window.__mf` (`game` = save state,
`phaser` = the Phaser game, `battle` = the running battle scene).

## Scripts

| Command | What it does |
|---|---|
| `npm run dev` | Dev server with hot reload |
| `npm run typecheck` | Type-check with `tsc` (no output files) |
| `npm test` | Unit tests (Vitest) |
| `npm run build` | Type-check, then production web build into `dist/` |
| `npm run preview` | Serve the production build locally |
| `npm run build:preview` | Single-file browser build for the shareable link (`dist-preview/merge-fight.html`) |
| `npm run android:sync` | Web build + copy into the Android project |
| `npm run android:apk` | Web build + sync + build debug APK |
| `npm run android:open` | Open the Android project in Android Studio |

## Project layout

```
index.html               page that hosts the game canvas
src/main.ts              Phaser game config (720 wide portrait, scaled to fit)
src/data/                game content: items, recipes, stages/enemies, types
src/state/               game rules with no Phaser code (grid, crafting, save) – unit tested
src/art/                 sprites as SVG strings (sprites.ts, sprites-worlds.ts for sectors 2-3) + palette
src/ui/                  shared UI pieces (buttons, panels, header, dialogs)
src/scenes/              one file per screen: Boot, Title, Map, Inventory, Craft, Battle
src/scenes/battle/       touch + keyboard controls for the battle
src/sound.ts             sound effects generated in code (Web Audio, no files)
tests/                   Vitest unit tests
src/env.d.ts             global type declarations (e.g. __APP_VERSION__)
src/phaser-global.ts     lets the browser-preview build use Phaser from a CDN
vite.preview.config.ts   config for the browser-preview build
tsconfig.json            TypeScript settings (strict)
public/                  static files copied as-is (future images, music)
capacitor.config.json    app id (com.mergefight.game), name, web dir
android/                 native Android project generated by Capacitor
scripts/                 helper scripts (Android SDK setup, preview inlining, art contact sheet)
.github/workflows/       CI: builds the debug APK on every push
```

## Art and sound

- All graphics are SVG drawn in code (`src/art/sprites.ts`), turned into textures
  when the game boots. `node scripts/art-sheet.ts > sheet.html` renders every
  sprite on one page for review.
- To swap in real art, keep the texture key and size: e.g. replace `enemy_brute`
  (240×250, feet at the bottom centre) with a PNG loaded in `BootScene` under
  the same key. Item sprites are 100 px per backpack cell (a 2×2 item is 200×200).
- Hand-drawn art: photograph drawings, cut them out (transparent PNG),
  and put them in `public/assets/`.
- Free CC0 asset packs from [Kenney](https://kenney.nl/assets) work well too.
- Sound effects are synthesised in `src/sound.ts`.

## Notes

- Game coordinates are 720 wide; the height follows the phone's shape (16:9 up to
  21:9) so tall phones get more play area instead of black bars.
- Progress is saved in the browser's local storage (`merge-fight-save`, save
  version 2; version-1 saves are upgraded on load and get two ammo packs). The
  MENU button on the title and map screens can restart the levels or wipe the save.
- The app is locked to portrait in `android/app/src/main/AndroidManifest.xml`.
- The in-game version label comes from `package.json` `version` plus the CI
  build number. Bump `version` in `package.json` for milestones.
- Debug APKs only. Publishing to the Play Store would need a release signing key.
