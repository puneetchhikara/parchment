# 📜 Parchment — Spatial Canvas & Visual Knowledge Studio (macOS & Windows)

Parchment is an ultra-fast, local-first infinite visual thinking environment and infinite canvas designed for deep synthesis, research, visual diagrams, and design systems — engineered with **1:1 simultaneous feature parity across macOS and Windows**.

---

## 🍎 Quick Start on macOS

```bash
# 1. Clone private repository
git clone https://github.com/puneetchhikara/parchment.git
cd parchment

# 2. Install dependencies
npm install

# 3. Build native macOS App Bundle (Parchment.app) + seed ~/Documents/Parchment
npm run build:mac

# 4. Launch native macOS app
open Parchment.app
```

> **Note:** Running `npm run build:mac` (or `./scripts/build-mac.sh`) automatically unpacks all 35 migrated boards across all 6 Space folders (`Courses`, `D-Bharat`, `Personal`, `Projects`, `The Design Library`, `Work`) from `boards-seed/` into `~/Documents/Parchment`, compiles the zero-dependency Rust launcher (`launcher.rs`), and packages `Parchment.app` (`Contents/MacOS/Parchment`, `Contents/Info.plist`, Retina icon).

---

## 🪟 Quick Start on Windows

```powershell
# 1. Clone private repository
git clone https://github.com/puneetchhikara/parchment.git
cd parchment

# 2. Install dependencies
npm install

# 3. Build native Windows executable (Parchment.exe) + seed %USERPROFILE%\Documents\Parchment
npm run build:win

# 4. Run automated verification suite (46 tests)
npm test
```

---

## 🔄 Syncing Boards Between Mac & Windows

All local boards live in `~/Documents/Parchment` (macOS) or `%USERPROFILE%\Documents\Parchment` (Windows).
To pack your latest board edits into the Git repo before switching machines:

```bash
# Pack ~/Documents/Parchment/*.parchment into compressed boards-seed/*.parchment.gz
npm run pack:boards

# Commit & push
git add boards-seed
git commit -m "Sync boards"
git push
```

On the other machine, pulling and running `npm run seed:boards` (or `npm run build:mac` / `npm run build:win`) unpacks any new boards into `Documents/Parchment`.

---

## 🏗️ Cross-Platform Architecture & Mac-Native Ergonomics

| Capability | Windows (`win32`) | macOS (`darwin`) |
| :--- | :--- | :--- |
| **Native Binary / App** | `Parchment.exe` | `Parchment.app` (`./Parchment`) |
| **Boards Directory** | `%USERPROFILE%\Documents\Parchment` | `~/Documents/Parchment` |
| **Settings Storage** | `%APPDATA%\Parchment\settings.json` | `~/Library/Application Support/Parchment/settings.json` |
| **Native Folder Picker** | PowerShell `FolderBrowserDialog` | AppleScript `osascript` Finder Sheet |
| **Window Controls** | Custom top-right `Minimize / Maximize / Close` + DWM theme | Native macOS top-left Traffic Lights |
| **Primary Shortcuts** | `Ctrl+Z`, `Ctrl+Y`, `Ctrl+C/V`, `Ctrl+D`, `Alt+Left/Right` | `⌘Z`, `⌘⇧Z`, `⌘C/V`, `⌘D`, `⌘[` / `⌘]`, `⌘,` (Settings) |
| **Canvas Gestures** | Mouse Wheel Zoom around cursor + Spacebar Pan | Trackpad Pinch-to-Zoom + Two-Finger 2D Pan + Mouse Wheel Zoom |

---

## 💬 Conversation History & Continuity
Full context, prompt transcripts, and architectural decisions from our development sessions are preserved in:
- **[`docs/CONVERSATION_HISTORY.md`](docs/CONVERSATION_HISTORY.md)** — Human-readable digest of all prompt iterations, features, bug fixes, and designs.
- **[`docs/transcript.jsonl`](docs/transcript.jsonl)** — Full structured JSONL transcript ready for any AI assistant to ingest and pick up seamlessly.
