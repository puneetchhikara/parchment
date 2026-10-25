# 📜 Parchment — Spatial Canvas & Visual Knowledge Studio

Parchment is an ultra-fast, local-first infinite visual thinking environment and infinite canvas designed for deep synthesis, research, visual diagrams, and design systems.

---

## 🚀 Quick Start on a New Machine

### Prerequisites
- **Node.js**: v18+ (v20+ recommended)
- **Rust**: `rustc` (optional, for compiling standalone single-binary `Parchment.exe`)
- **Git**

### Installation & Development
```bash
# 1. Clone repository
git clone https://github.com/puneetchhikara/parchment.git
cd parchment

# 2. Install dependencies
npm install

# 3. Start development server
npm run dev

# 4. Run automated test suite (45 tests)
node scripts/test-runner.js
```

### Building Production App & Standalone Executable
```bash
# 1. Build client bundle
npm run build

# 2. Compile native launcher into Parchment.exe
npm run build:exe
```

---

## 🏗️ Architecture & Key Features

* **Infinite Spatial Canvas**: Built on TLDraw v3 with custom shape utils for sticky notes (`ParchmentNoteShapeUtil`), bookmark link cards (`ParchmentBookmarkShapeUtil`), interactive GIF overlays, and Miro-style connectors.
* **Local-First & Offline**: All boards, assets, and metadata are saved locally to `Documents/Parchment` as `.parchment` JSON files.
* **Native Rust Launcher (`launcher.rs`)**: Serves embedded assets, manages multi-space board APIs (`/api/spaces`, `/api/board`), folder pickers, and live backups without third-party dependencies.
* **Studio Dashboard (`ParchmentDashboard.tsx`)**: Folders/Spaces navigation, search with deep shape indexing, 4 sort modes, auto-healing clustered SVG thumbnails, and template library.
* **Automated Verification Suite (`scripts/test-runner.js`)**: 45 end-to-end verification tests covering geometry, connector math, theme systems, persistence, and thumbnail generation.

---

## 💬 Conversation History & Continuity
Full context, prompt transcripts, and architectural decisions from our development sessions are preserved in:
- **[`docs/CONVERSATION_HISTORY.md`](docs/CONVERSATION_HISTORY.md)** — Human-readable digest of all 169+ prompt iterations, features, bug fixes, and designs.
- **[`docs/transcript.jsonl`](docs/transcript.jsonl)** — Full structured JSONL transcript ready for any AI assistant to ingest and pick up seamlessly.

