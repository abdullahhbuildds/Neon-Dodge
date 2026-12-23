<div align="center">

<img src="www/icons/icon-512.png" width="128" alt="Neon Dodge icon" />

# NEON DODGE

**Drag. Dodge. Auto-fire. Survive the neon storm.**

A fast, one-finger neon arcade dodger — playable in the browser, installable as a PWA, and available as an Android app.

[![HTML5 Canvas](https://img.shields.io/badge/HTML5-Canvas-orange?logo=html5&logoColor=white)](#tech-stack)
[![Vanilla JavaScript](https://img.shields.io/badge/JavaScript-Vanilla-yellow?logo=javascript&logoColor=black)](#tech-stack)
[![Capacitor 7](https://img.shields.io/badge/Capacitor-7-119EFF)](#tech-stack)
[![Android](https://img.shields.io/badge/Android-APK-3DDC84?logo=android&logoColor=white)](#build-the-android-apk)
[![PWA](https://img.shields.io/badge/PWA-Offline-5A0FC8)](#host-the-web-version)
[![No Ads](https://img.shields.io/badge/Ads-None-ff3d86)](#privacy)

[**Play in browser**](http://neondodge.gamer.free/) · [**Download APK**](https://drive.google.com/file/d/1MeKodnGZ9m3KC32c9dYJ2R2VP-JvZF8_/view?usp=sharing)) · [**Report a bug**](../../issues)

<!-- Replace the Play link with your hosted website URL and publish an APK in GitHub Releases. -->

</div>

---

## Screenshots

<p align="center">
  <img src="preview/02-game.png" width="270" alt="Neon Dodge gameplay" />
  <img src="preview/07-overdrive.png" width="270" alt="Neon Dodge Overdrive banner" />
  <img src="preview/08-game-over.png" width="270" alt="Neon Dodge game over screen" />
</p>

---

## What is Neon Dodge?

Neon Dodge is a complete, dependency-free arcade game built with **HTML5 Canvas and vanilla JavaScript**, wrapped as a native Android app with **Capacitor 7**.

You pilot a neon ship through an endless storm of armoured asteroids. **Drag anywhere** to fly freely in every direction while your ship **auto-fires straight up**. Line up under rocks, shatter them, grab gold cores, and stay alive while the pace keeps climbing.

The first minute is gentle. **After 1:00, the game gets hard.**

- No ads
- No in-app purchases
- No accounts or login
- No backend or network calls
- Works offline

---

## Features

| | |
| --- | --- |
| **Free 2D movement** | Drag anywhere on the playfield to fly up, down, left and right. On desktop use **Arrow keys** or **WASD**. |
| **Always-on auto-fire** | Your ship fires straight up automatically — shots never aim or home, so positioning is everything. |
| **5 shot styles** | **Pulse** (4 shots/s), **Spread** (3-way fan), **Twin** (parallel bolts), **Rail** (piercing heavy slug), and **Nova** (5-bolt plasma fan). Collect shot-style pods for 5–7 seconds of a new style. |
| **Rock levels 1–6** | Every asteroid shows its lives as a number and colour: white → pink → gold → violet → cyan → ember red. More armour appears as the run goes on. |
| **Scoring that rewards precision** | Breaking rocks gives **no points and no coins**. Score comes from gold cores (+25), prism cores (+75), combos and survival time. |
| **No coin magnets** | Gold cores never fly toward your ship — fly into them to collect. Core Brake, Stasis Coil and Stasis Hull only slow their fall. |
| **OVERDRIVE at 1:00** | Blasts the field, drops four bonus cores, grants brief invulnerability, adds tougher rocks and multiplies all score gains by **×1.5**. |
| **Hard mode after 1 minute** | Speed ramps hard from 1:00 (about 0.44 → 0.65 at 2:00 → 0.86 at 3:00 → 1.12 at 5:00, capping around 1.55), and rocks roll extra armour. |
| **In-run upgrade capsules** | Violet capsules grant one of 18 random upgrades for the rest of that run. Green hexagons refill your shield. |
| **80 unlockables** | 28 ship skins, 24 engine trails, 14 arenas and 14 single-run boosts — all bought with credits earned by playing. |
| **Run timer & records** | Live run timer, best time, best score, combo counter, cores and credits — all saved on your device. |
| **Offline PWA + Android** | Install the website to a home screen or play offline; the Android build packages the exact same game. |

---

## How to play

1. Tap **PLAY**.
2. Drag anywhere on the screen to move the ship in any direction.
3. Keep your ship lined up under rocks to shoot them down before they reach you.
4. Collect **gold cores** for points, credits and combos.
5. Survive **OVERDRIVE** at 1:00 and see how long you can last as the pace ramps up.

### Controls

| Action | Touch / Mouse | Desktop |
| --- | --- | --- |
| Fly the ship | Drag anywhere on the playfield | Arrow keys / WASD (or drag) |
| Fire | Automatic | Automatic |
| Pause / back | Pause button | `P` / `Esc` |
| Confirm | Tap | `Space` / `Enter` |

---

## Difficulty & Overdrive

| Time | Base speed (screen-heights/s) | What changes |
| ---: | ---: | --- |
| 0:00 | 0.36 | Gentle opening; easy to learn |
| 1:00 | 0.44 | **OVERDRIVE**: field clear, bonus cores, ×1.5 score, extra rock armour from 1:00 |
| 2:00 | 0.65 | Hard ramp is well underway |
| 3:00 | 0.86 | Faster rocks + 30% chance of extra armour per rock |
| 5:00 | 1.12 | True bullet-hell arcade pace |
| 6:35+ | ~1.55 cap | Maximum chaos; kept fair by ~290 px spacing between rocks |

- **Overdrive** triggers at 1:00 (0:30 with the Early Overdrive boost).
- Spawn gaps shrink as speed rises so rocks keep roughly 290 px of space on screen.
- Several store boosts and in-run upgrades can slow rocks, thin the field, or reset a bad run.

---

## Store & progression

Credits are **only earned by playing** — there is nothing to buy with real money.

- **28 ships**, **24 trails**, **14 arenas**, **14 boosts**
- Starter items (Striker, Standard Wake, Void Sector) are free
- Every paid item starts at 1,000 credits
- Armed boosts are consumed when a run starts and can be disarmed for a full refund before playing

---

## Host the web version

The website is a plain static site — no server, database or build step is required on the host.

### 1. Build the website files

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build-web.ps1
```

Outputs:

- `dist\web\` — upload the **contents** of this folder (`index.html` at the root)
- `dist\NeonDodge-Web.zip` — the same files zipped for drag-and-drop hosts

The web build adds `sw.js` and `js/pwa.js` on top of `www/`, caching the whole game for offline play and home-screen installation over HTTPS. All paths are relative, so it works at a domain root or in a subfolder.

### 2. Host it

- **Netlify Drop / Cloudflare Pages / Vercel / any static host:** upload `dist\web` or the zip
- **GitHub Pages:** copy the contents of `dist\web` to the repo root (or `docs/`) and enable Pages
- **Local preview:**

  ```powershell
  node scripts\serve.js 4173
  # open http://localhost:4173
  ```

---

## Build the Android APK

Requirements: Node.js, JDK 21, and Android SDK (platform 35 + build-tools 35.0.0).

### One command (Windows)

```powershell
powershell -ExecutionPolicy Bypass -File scripts\build-android.ps1
```

Output: `dist\NeonDodge.apk` (release build, version **1.4.8**, versionCode **13**).

### Manual build

```powershell
npm install
npx cap sync android
cd android
.\gradlew.bat assembleRelease
```

The APK is written to `android\app\build\outputs\apk\release\app-release.apk`.

For a Play Store upload, build an Android App Bundle:

```powershell
cd android
.\gradlew.bat bundleRelease
```

---

## Tech stack

- **Language:** Vanilla JavaScript (ES5-friendly), HTML5 Canvas, CSS3
- **Rendering:** Canvas 2D with pre-rendered sprites, adaptive quality, DPR scaling and capped resolution
- **Audio:** 100% synthesized WebAudio — SFX and procedural music, no audio files
- **Storage:** `localStorage` for best score, best time, credits, unlocks and settings
- **Web/PWA:** Web App Manifest + service worker (web build only)
- **Android:** Capacitor 7 native wrapper, portrait locked, haptics via `navigator.vibrate`
- **Zero runtime dependencies in the game itself**

---

## Project structure

```text
neon-dodge/
├─ www/                     # The game source (Capacitor webDir)
│  ├─ index.html            # HUD, menu, game over, pause, store and settings screens
│  ├─ styles.css            # Neon UI, safe-area and compact-phone rules
│  ├─ js/
│  │  ├─ audio.js           # WebAudio synth: SFX + procedural music
│  │  ├─ data.js            # Store catalog, upgrades, weapons, profile & save logic
│  │  ├─ game.js            # Game loop, input, physics, rendering, difficulty
│  │  └─ ui.js              # Store tabs, purchases, boost arming, settings UI
│  ├─ icons/                # App icons
│  └─ manifest.webmanifest  # PWA manifest
├─ web/                     # Website-only overlay (sw.js, js/pwa.js)
├─ preview/                 # Screenshots used in this README
├─ scripts/
│  ├─ build-web.ps1         # Builds dist/web + dist/NeonDodge-Web.zip
│  ├─ build-android.ps1     # Syncs www and builds the release APK
│  ├─ serve.js              # Tiny local static server
│  └─ get-toolchain.ps1     # Portable Node + JDK + Android SDK helper
├─ android/                 # Capacitor 7 Android project
├─ dist/                    # Build outputs (web/, zip, APK)
├─ capacitor.config.json
└─ package.json
```

---

## Privacy

Neon Dodge is completely offline.

- No analytics, no ads, no trackers, no accounts
- No network requests are needed to play
- Best scores, best time, credits, purchases and settings stay in your browser/app's `localStorage`
- The Android manifest only declares Capacitor's default `INTERNET` permission (unused by the game) and `VIBRATE` for optional haptics

---

## Customising

- **Difficulty:** `baseSpeed()`, `speedNow()`, `gapNow()`, `diff()` in `www/js/game.js`
- **Rock tiers:** `spawnObstacleNow()`, `rockTierColor()` in `www/js/game.js`
- **Weapons:** `WEAPON_SPEC` / `WEAPON_IDS` in `www/js/game.js` and `WEAPONS` in `www/js/data.js`
- **Store catalog & prices:** `SKINS`, `TRAILS`, `ARENAS`, `BOOSTS` in `www/js/data.js`
- **Upgrade capsules:** `UPGRADES` in `www/js/data.js`
- **Overdrive:** `triggerOverdrive()` and `overdriveAt` in `www/js/game.js`

After changing `www/`, rebuild the web files and/or APK with the commands above.

---

## Author

Built by **Muhammad Abdullah**.

- GitHub: [@your-username](https://github.com/abdullahhbuildds)
- Email: abdullahbz8899@gmail.com

<!-- Replace the placeholders above with your real links. -->

---

## License

© Muhammad Abdullah. All rights reserved.

<!-- Add a LICENSE file (for example MIT) if you want others to reuse the code. -->

---

<div align="center">

**If you enjoy Neon Dodge, give the repo a ⭐ and share your best time!**

</div>
