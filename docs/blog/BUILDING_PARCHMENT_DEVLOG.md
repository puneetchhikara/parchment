# Building Parchment: Engineering an Offline-First Infinite Canvas Studio

> **Living Devlog & Architecture Series** — Compiled directly from the engineering history of **Parchment**, a local-first spatial thinking app built on React, TypeScript, tldraw, and a zero-dependency Rust launcher.

---

## Chapter 1: Why Build an Offline-First Canvas? (Single-Binary Rust Server + Local `.parchment` Files)

Most collaborative whiteboards force a simple trade-off: rich spatial thinking in exchange for cloud lock-in, monthly per-seat subscriptions, latency on large boards, and opaque proprietary storage. **Parchment** started with a different thesis: what if an infinite canvas behaved like a local creative studio — opening instantaneously, storing every board as a human-readable `.parchment` JSON file in your home folder, and running from a single compiled native binary with zero cloud dependency?

### The Single-Binary Architecture (`launcher.rs` + `scripts/build-desktop.mjs`)
Instead of shipping an entire Electron runtime (~150 MB+ duplicate Chromium & Node binary), Parchment's desktop shell is compiled from a single Rust file ([`launcher.rs`](../../launcher.rs)) with `rustc -O`:

1. **Embedded Frontend Assets:** At build time, [`scripts/build-desktop.mjs`](../../scripts/build-desktop.mjs) compiles the Vite/TypeScript bundle (`npm run build`) and injects the exact hashed `dist/assets/index-*.css` and `index-*.js` filenames directly into `include_bytes!` constants inside `launcher.rs`.
2. **Localhost Micro-Server on Port `41732`:** When launched, `launcher.rs` binds `127.0.0.1:41732` (falling back to an ephemeral port if occupied), serves the embedded app assets in-memory, and exposes a local HTTP persistence API (`/api/spaces`, `/api/board`, `/api/boards/save`, `/api/asset`, `/api/settings`). Because OAuth redirect URIs are bound to a stable `127.0.0.1:41732` origin (`540ad22`), optional Google Drive backup works identically across macOS and Windows.
3. **Plain Folder Hierarchy (`~/Parchment`):** Boards live as atomic `.parchment` files inside space folders (defaulting to `~/Parchment/Personal/` on macOS and `Documents\Parchment\Personal\` on Windows). Even if Parchment is uninstalled, your diagrams, sticky notes, tables, and embedded assets remain intact as plain local files.
4. **Native Window App-Mode:** On launch, `launcher.rs` opens a dedicated chromeless browser app window (`--app=http://127.0.0.1:41732/`) with an isolated profile directory, pinch handling tuned for the canvas (`11f9ec1`), and graceful beacon/heartbeat shutdown detection.

![Early thin toolbar and link cards on Parchment's dotted canvas](screenshots/01-early-thin-toolbar-and-links.png)
*Early Parchment build: a narrow edge toolbar, dotted paper grid, and rich link preview cards rendering offline.*

---

## Chapter 2: Zero-Rework Migration — The Universal Miro & Web Clipboard Engine

Adoption stalls if switching tools requires rebuilding years of existing research boards. One of our earliest make-or-break engineering efforts (`68dea70`, `229eb7a`, `ba76d9d`, `4828e28`) was making copy-paste from **Miro** and arbitrary web pages feel lossless.

### What Broke (and What We Learned)
1. **Plain `Cmd+C` vs. "Copy as Image":** Copying nodes in Miro via `Cmd+C` often places Miro's structured HTML/JSON payload onto the clipboard rather than a raw bitmap, or omits fields tldraw's schema validates strictly (such as `parentId` being explicitly `undefined`, which caused validation crashes in `ba76d9d`).
2. **Post-It Color Parity:** Originally, pasted stickies fell back to a single default cream/yellow style. We mapped Miro's clipboard color payloads directly to matching pastel fill tokens so imported workshops keep their visual clustering intact (`229eb7a`).
3. **Rich Link Cards & Border Artifacts:** Early link cards suffered from mask defects around corners and sparse metadata compared to Miro's reference cards (`4828e28`, `ea58a97`).

![Miro reference workspace used for link card layout and visual parity benchmarking](screenshots/02-miro-reference-links.png)
*Miro reference benchmark: link card aspect ratios, favicon + domain hierarchy, and video/article metadata layout.*

Fixing both the clipboard parser (`parentId` sanitization, HTML/SVG/PNG fallback chain, URL metadata extraction) and custom link shape geometry (`ParchmentCustomShapeUtils.ts`) ensured that pasting a frame of sticky notes or a web research board lands cleanly with zero manual re-coloring.

---

## Chapter 3: 60fps Canvas Physics — Eliminating Sticky Note Mount & Drag Flicker

Canvas software lives or dies by **physical trust**. When a user drags a sticky note off a stack onto the board—or pans rapidly across 50 notes—any 1-frame jump, jitter, or flash makes the entire app feel fragile.

As documented in commit history (`78195fd`, `4828e28`, `ea58a97`) and diagnosed further during our tactile dock revamp, three distinct bugs contributed to sticky note flicker:

1. **Mount Layout Race on Drop:** Drag-and-drop creation from the toolbar calculated drop coordinates before tldraw settled pointer-to-page transforms, causing newly dropped notes to appear briefly at an initial offset and snap one frame later.
2. **Unbounded Auto-Height Reflow:** Long note text or font loading triggered layout recalculation during camera pan/zoom, making notes subtly shift or "breathe" under the cursor (`78195fd`).
3. **Overlay & Pointer Event Interference:** Overlays checking `isUIElement` without exempting floating dock popovers or tray boundaries interfered with active drag sessions.

Eliminating render-phase geometry mutations, anchoring drop placement directly through `editor.screenToPage` inside the drop handler, and stabilizing custom shape React rendering turned board opening and panning rock-solid.

---

## Chapter 4: Industrial Design for Software — From a Generic Icon Strip to a Tactile Paper/FigJam Studio Dock

Parchment's early toolbar ([Screenshot 01](screenshots/01-early-thin-toolbar-and-links.png)) worked functionally, but looked like every generic wireframe tool: a thin single-file strip of monochrome icons paired with oversized side panels (`07-legacy-blue-stickers-drawer.jpg`) and legacy SaaS blue (`#3b82f6` / `#4262ff`) modals (`08-legacy-blue-templates-modal.jpg`).

### The Design Shift: Paper Craft + FigJam Tactility + Zero Clutter

We sketched the target spatial workspace on dotted grid paper first—translating physical studio tools directly onto screen real estate:

![Hand-drawn notebook sketch defining Parchment's zone layout](screenshots/03-hand-drawn-dock-architecture-sketch.jpg)
*Notebook architecture sketch: left tactile implement dock, bottom plugin/tray area, top-left board title & history, top-right timer & nature sounds, bottom-right zoom & minimap.*

From that sketch came a dark-mode studio concept exploring three tactile affordances: a **peeling 3D sticky note stack**, **cylindrical ink-shaded drawing implements** nestled in a recessed tray, and a **warm amber Pomodoro & ambient soundscape pod**:

![Visual concept study for tactile sticky stack, recessed pen well, shapes cluster, and focus pod](screenshots/04-tactile-studio-concept.jpg)
*Design study for Parchment's studio language: 3D peeling sticky pad, linear-gradient pens, duo-tone stencils, and amber focus timer.*

### Iterating on Real Usage Friction

Building the first frosted-glass dock revealed subtle UX friction that real testing caught immediately:
- **Iteration 1 (Uncoordinated Dock + Floating Bottom Pill):** An intermediate dock put everything in one left stack while leaving `Templates`, `Ruler`, `Laser`, `Memo`, and `+ Toolbox` stranded in a separate `.parchment-plugin-dock` pill at the bottom (`05-intermediate-dock-before-clustering.jpg`, `06-old-bottom-plugin-bar.jpg`).

| Intermediate Dock (Before Grouping) | Stranded Bottom Utility Pill |
| :---: | :---: |
| ![Intermediate dock with bottom clusters still loose](screenshots/05-intermediate-dock-before-clustering.jpg) | ![Old bottom plugin pill bar duplicating utilities](screenshots/06-old-bottom-plugin-bar.jpg) |

- **Legacy Overlays Break Immersion:** Opening Stickers or Templates still popped up huge, half-screen side drawers (`07-legacy-blue-stickers-drawer.jpg`) or cool SaaS-blue modal headers (`08-legacy-blue-templates-modal.jpg`) that fought against Parchment's warm ivory paper canvas.

| Legacy Oversized Side Drawer | Legacy Blue Templates Modal |
| :---: | :---: |
| ![Old vertical Stickers & Icons side drawer with blue focus ring](screenshots/07-legacy-blue-stickers-drawer.jpg) | ![Legacy blue Templates for Designers modal](screenshots/08-legacy-blue-templates-modal.jpg) |

### The Final Two-Layer Studio Architecture & Right Studio Pod (Nov 18, 2026)

To unify every pixel around one warm Paper/Obsidian visual language:

| Before: Oversized Half-Screen Tray | Inspiration: Ink Doodles & Solo Focus Flows |
| :---: | :---: |
| ![Tall smiley bottom tray occupying nearly half the canvas](screenshots/12-tall-smiley-bottom-tray-before.jpg) | ![Hand-drawn black marker sketch doodles reference](screenshots/11-ink-sketch-doodle-ref.png) |

1. **7-Section Label-Free Left Studio Dock (`118px`, [`src/components/MiroToolbar.tsx`](../../src/components/MiroToolbar.tsx)):**
   - **Section 1:** Draggable 3D peeling sticky pad + `2×4` pastel swatch matrix.
   - **Section 2:** Recessed drawing well with 3D cylindrical Fountain Pen, Graphite Pencil, Chisel Highlighter, and Eraser + floating stroke pill.
   - **Section 3:** `3×2` Duo-tone **Shapes & Connectors** (`Rectangle`, `Circle`, `Diamond`, `Triangle`, `Connector Arrow`, plus `+ More Shapes & Connectors` in slot 6).
   - **Section 4:** `3-up` spatial primitives (**Text**, **Frame**, **Table**).
   - **Section 5:** `2×2` color-illustrated tiles (**Photos & Brand Logos**, **Animated GIFs**, **Smileys & Stickers**, **Templates**).
   - **Section 6:** `4-up` compact utilities row (**Ruler**, **Laser**, **Voice Memo**, **+ Toolbox**), retiring the redundant bottom `.parchment-plugin-dock`.
   - **Section 7:** `2-up` **Select** & **Hand** pills anchored at the bottom for effortless thumb/cursor switching.
2. **Half-Height Layer-2 Bottom Contextual Trays & Categorized Ink Stickers (`.studio-bottom-tray`):**
   - Tightened `.studio-bottom-tray` vertically (`max-height: 178px`) so opening Smileys (`12-tall-smiley-bottom-tray-before.jpg`), GIFs, Photos, Toolbox, or Shapes stays aligned below the left dock's upper tools while leaving >80% of the canvas unobstructed.
   - Added categorized **Sticker Packs** ([`MiroStickersPanel.tsx`](../../src/components/MiroStickersPanel.tsx), [`miroStickerData.ts`](../../src/utils/miroStickerData.ts)): `✏️ Ink Sketch` (24 hand-inked SVG doodles—sunburst rays, star trios, 7 arrow styles, thinker sketch, tape, callouts), `🎨 3D Studio`, `🏷️ Badges`, and `✨ Everyday`.
3. **Upgraded Right Studio Pod: Pomodoro, Web Audio Nature Soundscapes & Quick Stamps ([`MiroTimer.tsx`](../../src/components/MiroTimer.tsx), [`timerAudioEngine.ts`](../../src/utils/timerAudioEngine.ts)):**
   - Guided by collaborative timer/music/voting ergonomics (`10-figjam-timer-music-voting-ref.jpg`) re-imagined for solo offline craft:
     - **Pomodoro & Timer Modes:** `Focus 25m` / `Break 5m` / `Long 15m` phase pills, 4-dot cycle progress, and classic preset timer.
     - **Re-engineered Offline Nature Audio:** Eliminated ocean LFO negative-frequency clipping and harsh sine chirps in favor of dual-layer pink/brown noise beds, stereo panning (`StereoPannerNode`), warm multi-note birdsong, custom multi-color nature SVGs, live waveform visualizer, and master volume slider.
     - **Quick Stamps (`+1`, `❤️`, `🔥`, `⭐`, `👍`, `❓`):** Click with shapes selected to fan stamps neatly on the upper-right corner, toggle click-to-stamp canvas mode, or drag directly onto cards with a subtle tactile wooden stamp thump (`playStampPop()`).
4. **Zero Old Blue & Editorial Identity:**
   - Every `#4262ff` / `#3b82f6` / `#eff6ff` accent across drawers, focus rings, brand cards, and [`TemplatePickerModal.tsx`](../../src/components/TemplatePickerModal.tsx) was replaced with warm amber (`#D97706`), terracotta (`#c2410c`), charcoal ink (`#1c1917`), and `--font-serif` (`'Fraunces'`).
   - Blank canvases now name themselves sequentially: `Untitled Parchment 1`, `Untitled Parchment 2`, etc.

---

## Chapter 5: macOS Native Packaging & TCC Security Internals

Shipping a native `.app` bundle on macOS without Xcode bloat taught two hard-earned lessons about **TCC (Transparency, Consent, and Control)**:

![macOS Privacy & Security notification blocking Parchment from modifying apps](screenshots/09-macos-tcc-app-modification-alert.jpg)
*Real macOS TCC alert triggered during testing: `"Parchment" was prevented from modifying apps on your Mac.`*

### Lesson 1: Why macOS Re-Prompted for `~/Documents` on Every Rebuild (`CDHash` Drift)
Because `Parchment` stored boards inside `~/Documents/Parchment`, macOS treated every read/write as a request to a **TCC-protected folder** (`kTCCServiceSystemPolicyDocumentsFolder`).

During active development, our builder signs `./Parchment.app` and `/Applications/Parchment.app` with an **ad-hoc code signature** (`codesign --force --deep --sign -`). Unlike an Apple Developer ID certificate with a stable Designated Requirement, an ad-hoc signature identifies an app solely by its cryptographic **Code Directory Hash (`CDHash`)**. Whenever we edited React code, rebuilt Vite's JS bundle, and embedded the new bytes into `launcher.rs`, the compiled binary hash changed—causing macOS to treat each rebuild as an untrusted new app and prompt *"Parchment would like to access files in your Documents folder"* all over again.

**Root Fix:**
- Relocated default macOS board persistence in [`launcher.rs`](../../launcher.rs) (`get_default_root_dir()`) from `~/Documents/Parchment` to `~/Parchment` (visible right in the user's Home directory, completely outside TCC's protected `Documents`, `Desktop`, and `Downloads` folders).
- Removed automatic probing of `~/Documents/Obsidian Vault` in `/api/asset`, and removed AppleScript `System Events` calls from macOS builds.
- Added `migrateMacBoardsDir()` in [`scripts/build-desktop.mjs`](../../scripts/build-desktop.mjs) so existing boards in `~/Documents/Parchment` are automatically copied to `~/Parchment` without losing data.

### Lesson 2: Why macOS Said `"Parchment" was prevented from modifying apps on your Mac`
In `spawn_app_window()`, `launcher.rs` previously invoked Chrome's internal Mach-O executable directly via `Command::new("/Applications/Google Chrome.app/Contents/MacOS/Google Chrome")`.

On macOS, spawning another application's executable directly makes the parent binary (`Parchment.app`) the **TCC Responsible Process** for every child process spawned inside that tree. When Chrome's background updater (`GoogleUpdater` / Keystone) woke up and tried to touch files inside `/Applications/Google Chrome.app`, macOS attributed that bundle write to `Parchment.app`, denied it under **App Management** (`kTCCServiceSystemPolicyAppBundles`), and popped the Privacy & Security alert shown above.

- **Root Fix:**
  - Switched `find_mac_browser_path()` in [`launcher.rs`](../../launcher.rs) to resolve `.app` bundle paths (`/Applications/Google Chrome.app`, etc.) and launch via macOS LaunchServices (`open -na <app_bundle> --args --app=... --disable-component-update --disable-background-networking`).
  - Because `open` delegates startup to `launchd`, macOS assigns Chrome its own LaunchServices attribution—completely eliminating false App Management blocks while preserving Parchment's dedicated app-mode window experience.

---

## Chapter 6: Zero-Key Open Content Ecosystem & Offline-First Asset Baking

Expanding from small static icon/photo lists to 200,000+ vectors, brand logos, animated emojis, UX persona cutouts, and museum fine-art archives required solving a subtle architectural tension: **how to browse rich cloud catalogs online without breaking Parchment's zero-cloud-dependency guarantee for saved `.parchment` boards?**

### The "Fetch-and-Bake" Offline Asset Strategy
1. **200k+ Iconify Vectors That Stay Recolorable Offline ([`iconLibrary.ts`](../../src/utils/iconLibrary.ts), [`MiroContextToolbar.tsx`](../../src/components/MiroContextToolbar.tsx)):**
   - Queries `https://api.iconify.design/search` across Lucide, Phosphor, Tabler, Solar, Heroicons, Iconoir, and Remix Icon whenever searching online (falling back instantly to bundled offline Lucide sets when disconnected).
   - Instead of linking remote SVG URLs permanently on the board, `fetchIconifySvgDataUrl()` fetches raw `<svg>` markup on click or drag drop, rewrites `currentColor` to the active ink color, and persists a self-contained `data:image/svg+xml;utf8,...` asset directly inside the `.parchment` file. This also unlocks inline stroke/fill recoloring in the canvas context bar.
2. **Empirical API Hygiene (Verified Endpoints Only):**
   - **Simple Icons Brand Catalog ([`brandfetchData.ts`](../../src/utils/brandfetchData.ts)):** Checked every curated vector slug against `cdn.simpleicons.org`; trademark-removed slugs (`openai`, `canva`, `slack`, `microsoft`, `amazon`, `linkedin`, etc.) bypass 404s cleanly by routing straight to high-res `256px` domain favicons, while monochrome dark marks (`GitHub`, `Apple`, `Vercel`, `Notion`, `Anthropic`, `Rust`) adapt ink contrast automatically in Dark Mode.
   - **Open Museum CC0 / IIIF Archives ([`MiroMediaPanel.tsx`](../../src/components/MiroMediaPanel.tsx)):** Replaced bot-gated museum endpoints with zero-key, open CORS/CC0 APIs (**Cleveland Museum of Art CC0** and **Victoria & Albert Museum London IIIF**), seeded with Hokusai's *Red Fuji* and architectural drawings.
   - **Expressive Workshop Stencils ([`miroStickerData.ts`](../../src/utils/miroStickerData.ts)):** Added 40 verified **Google Noto Animated Emojis** (`fonts.gstatic.com/s/e/notoemoji/latest`), 16 **Personas & Peeps** hand-drawn portrait busts for UX journey maps, and 12 **UI & Wireframe** stamps—all behind compact `SlidersHorizontal` popovers so the 2-row horizontal bottom trays never bloat vertically.
