# Parchment Engineering Changelog & Evolution Timeline

> **Living Project Log:** Updated continuously as features, visual refinements, and platform fixes ship. Intended as the structured companion ledger to [`BUILDING_PARCHMENT_DEVLOG.md`](./BUILDING_PARCHMENT_DEVLOG.md) and [`screenshots/`](./screenshots/).

---

## How to Append Future Entries (Ongoing Workflow)
Whenever a meaningful UI iteration, performance fix, or native launcher change lands:
1. Capture a screenshot (before/after or new state) into `docs/blog/screenshots/` using sequential numbering (`10-...png`, `11-...png`, etc.).
2. Add a dated entry at the **top** of the timeline below with:
   - **What changed** (files + symbols)
   - **Why** (user feedback or root cause)
   - **Visual/Behavioral impact** + relative link to any captured screenshot.

---

## Timeline

### 2026-11-18 (Part 4) — Zero-Key Open Content Ecosystem: 200k+ Iconify Vectors, Simple Icons Brands, Animated Noto Emojis, Personas & Museum Archives
**Trigger / Feedback:**
- Expanded Parchment's 1-click bottom trays ([`MiroStickersPanel.tsx`](../../src/components/MiroStickersPanel.tsx) & [`MiroMediaPanel.tsx`](../../src/components/MiroMediaPanel.tsx)) with curated zero-API-key open repositories and CORS-safe APIs while preserving instant offline fallback and 100% offline board persistence once placed.
- Audited external APIs empirically before wiring: kept only HTTP-200 verified Simple Icons slugs (avoiding 404 trademark removals with cascading domain fallbacks) and substituted Cloudflare-gated museum endpoints with open CC0/IIIF Museum APIs.

**Implemented Changes:**
- **200,000+ Vector Icons via Iconify Public API ([`src/utils/iconLibrary.ts`](../../src/utils/iconLibrary.ts), [`MiroStickersPanel.tsx`](../../src/components/MiroStickersPanel.tsx), [`MiroContextToolbar.tsx`](../../src/components/MiroContextToolbar.tsx), [`App.tsx`](../../src/App.tsx)):**
  - Added debounced `searchIconifyOnline()` and `ICON_SET_FILTERS` (`All Sets 200k+`, `Lucide`, `Phosphor`, `Tabler`, `Solar`, `Heroicons`, `Iconoir`, `Remix`) to the Icons filter popover while keeping local Lucide icons instant offline.
  - Built `fetchIconifySvgDataUrl()` to bake raw Iconify `<svg>` markup with `currentColor` resolved into standalone `data:image/svg+xml;utf8,...` assets on both click and drag-and-drop, enabling 100% offline boards and multi-step stroke/fill recoloring via `MiroContextToolbar.tsx`.
- **Simple Icons Vector Tech & Brand Catalog ([`src/utils/brandfetchData.ts`](../../src/utils/brandfetchData.ts), [`BrandLogoGrid.tsx`](../../src/components/BrandLogoGrid.tsx), [`MiroMediaPanel.tsx`](../../src/components/MiroMediaPanel.tsx)):**
  - Expanded catalog to ~82 curated brands across `AI & Models`, `Design & Creative`, `Dev & Cloud`, `Productivity`, and `Consumer & Media`, adding `BRAND_CATEGORIES` filter popover on the Brand Logos tab and crisp verified `cdn.simpleicons.org` SVGs with dark-mode monochrome adaptation and automatic Google Favicon -> Unavatar -> DuckDuckGo fallbacks.
- **Google Noto Animated Emojis + `Personas & Peeps` & `UI & Wireframe` Sticker Packs ([`miroStickerData.ts`](../../src/utils/miroStickerData.ts)):**
  - Added 40 verified Google Noto Animated Emojis (`fonts.gstatic.com/s/e/notoemoji/latest/{codepoint}/512.gif`) with `All` / `Animated Noto (40)` / `Classic Vector` filter in the Smileys popover, persisted as animated GIFs with frame-0 play/pause capture.
  - Added 16 Open-Peeps-inspired hand-drawn user persona busts (`🧑 Personas & Peeps`) and 12 UI wireframe/critique stamps (`📐 UI & Wireframe`), all paper-backed in dark mode and recolorable on canvas.
- **Fine Art & Museum Archives ([`MiroMediaPanel.tsx`](../../src/components/MiroMediaPanel.tsx), [`miroStickerData.ts`](../../src/utils/miroStickerData.ts)):**
  - Integrated zero-key **Cleveland Museum of Art CC0 Open Access API** (`openaccess-api.clevelandart.org`) and **Victoria & Albert Museum London Open IIIF API** (`api.vam.ac.uk`) alongside Unsplash, Wikimedia Commons, and Openverse under a `🖼️ Fine Art & Archives` source filter, seeded with 4 curated public-domain Hokusai/Kuniyoshi/V&A works.

---

### 2026-11-18 (Part 3) — Dual Top-Right Capsules, Separated Timer/Music/Reactions Popovers, Unified 2-Row Horizontal Media & Stickers Trays, and Context Stroke Picker
**Trigger / Feedback:**
- Combined Studio Pod (`13-combined-studio-pod-before-split.jpg`) needed separation into independent Timer, Music, and Quick Reactions popovers living in their own top-right pill next to the Downloads & Settings capsule.
- Bottom trays (`14-stickers-tray-filter-clipping-before.png`) showed redundant title bars, permanent filter strips eating height, clipped second rows, and lacked left-to-right scrolling; SVG icons placed on the canvas (`15-svg-icon-context-bar-before.png`) needed inline stroke color editing right inside the floating context bar; and Left Dock's `2×2` media cluster (`16-dock-4up-media-before-3up.png`) could consolidate into 3 icons side-by-side.

**Implemented Changes:**
- **Dual Top-Right Capsules & Split Popovers ([`MiroTopBar.tsx`](../../src/components/MiroTopBar.tsx), [`MiroTimer.tsx`](../../src/components/MiroTimer.tsx)):**
  - Split top-right bar into `.topbar-studio-capsule` (Timer + Music + Quick Reactions toggles) alongside `.topbar-actions-island` (Export/Downloads + Settings).
  - Updated `MiroTimer.tsx` to render dedicated `'timer'` (Pomodoro/Timer), `'music'` (Nature Ambience), and `'stamps'` (Quick Reactions) popovers independently via `parchment:toggle-top-pod` / `parchment:top-pod-state`.
- **1-Row `3-up` Left Dock Media Cluster ([`MiroToolbar.tsx`](../../src/components/MiroToolbar.tsx)):**
  - Consolidated Photos and GIFs under a unified `IllustratedMediaIcon` beside Smileys/Stickers/Icons and Templates in a single `.dock-3col-grid` row.
- **Unified Media Tray & Optimized Stickers Tray with Filter Popover + 2-Row H-Scroll ([`MiroMediaPanel.tsx`](../../src/components/MiroMediaPanel.tsx), [`BrandLogoGrid.tsx`](../../src/components/BrandLogoGrid.tsx), [`MiroStickersPanel.tsx`](../../src/components/MiroStickersPanel.tsx), [`MiroDiagramShapesPanel.tsx`](../../src/components/MiroDiagramShapesPanel.tsx)):**
  - Combined Photos, Animated GIFs, and Brand Logos into a single unified `.media-bottom-tray` with segmented tabs, Search + popover Filter button (`SlidersHorizontal`) + Close `[✕]`.
  - Stripped redundant titles and permanent filter/stroke rows from `.stickers-bottom-tray`; moved pack filtering into a popover button next to Search.
  - Switched Photos, GIFs, Brand Logos, Smileys, Stickers, Icons, and Shapes grids to 2-row horizontal-scrolling tracks (`.tray-hscroll-strip`, `grid-auto-flow: column; grid-template-rows: repeat(2, ...)`) with smooth wheel-to-horizontal scrolling so 2 full rows fit unclipped.
- **Floating SVG Stroke Color Picker ([`MiroContextToolbar.tsx`](../../src/components/MiroContextToolbar.tsx)):**
  - Added inline `Palette` stroke color swatch picker to `.image-context-toolbar` whenever an SVG icon or sketch sticker is selected on the canvas.

---

### 2026-11-18 (Part 2) — Upgraded Studio Pod (Pomodoro, Spatial Nature Audio, Quick Stamps), 24 Ink Sketch Stickers & Half-Height Bottom Trays
**Trigger / Feedback:**
- Upgraded the right-side Focus & Sound pod (inspired cleanly by FigJam's timer/music/voting workflow without copying it): needed Pomodoro phases for solo ideation, genuinely pleasant procedural nature audio + illustrated nature icons + equalizer visualizers, and quick `+1`/`❤️` canvas stamps (`10-figjam-timer-music-voting-ref.jpg`).
- Added categorized sticker packs with 24 rough hand-drawn black ink sketch doodles (sunbursts, triple/rough stars, multi-directional sketch arrows, doodles inspired by `11-ink-sketch-doodle-ref.png`).
- Tightened bottom contextual trays (especially the smiley grid seen in `12-tall-smiley-bottom-tray-before.jpg`) to roughly half height (`max-height: 178px`) aligned near the bottom edge of the left dock.

**Implemented Changes:**
- **Spatial Procedural Nature Audio ([`src/utils/timerAudioEngine.ts`](../../src/utils/timerAudioEngine.ts)):**
  - Rewrote all 6 nature sound generators (`startGentleRain`, `startForestBirds`, `startOceanWaves`, `startFireCrackling`, `startSoftWind`, `startNightCrickets`) using shared stereo pink/brown noise generators with smooth loop crossfades (`createPinkNoiseBuffer`, `createBrownNoiseBuffer`), `StereoPannerNode` panning (`connectPanned`), fixed negative-frequency LFO clipping in Ocean Waves, softened multi-note woodland songbirds, and added warm tactile `playStampPop()` feedback.
- **Studio Pod: Pomodoro, Visual Soundscape & Quick Stamps ([`src/components/MiroTimer.tsx`](../../src/components/MiroTimer.tsx), [`src/App.tsx`](../../src/App.tsx)):**
  - Added `Pomodoro` | `Timer` mode toggle with `Focus` (`25m`), `Break` (`5m`), and `Long` (`15m`) phase buttons + 4-dot cycle indicator (`completedPomos`), animated 5-bar waveform indicator, volume slider, multi-color custom nature SVGs, mini pad equalizers, and 6 Quick Stamps (`+1`, `❤️`, `🔥`, `⭐`, `👍`, `❓`) supporting click-on-selection fanning, interactive canvas stamp mode, double-click viewport drop, and drag-and-drop.
- **Categorized Sticker Packs & 24 Hand-Drawn Ink Sketches ([`src/utils/miroStickerData.ts`](../../src/utils/miroStickerData.ts), [`src/components/MiroStickersPanel.tsx`](../../src/components/MiroStickersPanel.tsx)):**
  - Added `STICKER_PACKS` (`All Packs`, `✏️ Ink Sketch`, `🎨 3D Studio`, `🏷️ Badges`, `✨ Everyday`), 4 workshop stamp badges, and 24 black-marker SVG sketch doodles (`sketch_sunburst`, `sketch_star_cluster`, directional sketch arrows, callouts, thinker profile, crown, tape strip).
- **Half-Height Bottom Trays & Pod Styling ([`src/App.css`](../../src/App.css)):**
  - Reduced `.studio-bottom-tray` to `max-height: 178px` (`bottom: 14px`) with `max-height: 112px` scroll viewport, ultra-compact 30px emoji tiles, 8-column sticker grid (with warm ivory paper backing on dark mode ink sketches), 5-column photo/GIF cards, and removed browser focus rings.

---

### 2026-11-18 — macOS TCC Prompt Elimination, Tactile 7-Section Studio Dock, Bottom Contextual Trays & Living Devlog
**Trigger / Feedback:**
- macOS prompted `"Parchment" would like to access files in your Documents folder` on rebuilds and threw `"Parchment" was prevented from modifying apps on your Mac`.
- Needed tighter grouping in the Left Studio Dock, replacement of legacy blue oversized side drawers with compact bottom-center trays, warm studio styling in `Templates for Designers`, and sequential `Untitled Parchment 1, 2...` naming.
- Requested ongoing changelog/screenshot documentation for compiling a blog on building an offline canvas tool.

**Implemented Changes:**
- **macOS Native TCC Fixes ([`launcher.rs`](../../launcher.rs), [`scripts/build-desktop.mjs`](../../scripts/build-desktop.mjs)):**
  - Changed macOS `get_default_root_dir()` from `~/Documents/Parchment` to `~/Parchment` (outside TCC Documents protection so ad-hoc `CDHash` changes across rebuilds never re-prompt).
  - Removed automatic `~/Documents/Obsidian Vault` path probe in `/api/asset` and made `set_titlebar_theme` / `set_window_action` no-ops on macOS (avoiding `System Events` Automation prompts).
  - Updated `find_mac_browser_path()` + `spawn_app_window()` to launch browser `.app` bundles via LaunchServices (`open -na <app> --args ... --disable-component-update --disable-background-networking`), preventing Chrome updater activity from being attributed to `Parchment.app` under App Management TCC.
  - Added automatic `migrateMacBoardsDir()` migration from `~/Documents/Parchment` to `~/Parchment` plus automatic `/Applications/Parchment.app` sync & ad-hoc `codesign` inside `build-desktop.mjs`.
- **7-Section Left Studio Dock ([`src/components/MiroToolbar.tsx`](../../src/components/MiroToolbar.tsx), [`src/App.css`](../../src/App.css)):**
  - Reorganized into Sticky Stack + `2×4` dots, 3D Drawing Implements tray, `3×2` Duo-tone Shapes & Connectors (with `+ More Shapes & Connectors` in slot 6), `3-up` Text/Frame/Table, `2×2` Media/Templates, `4-up` Utilities (`Ruler`, `Laser`, `Voice Memo`, `+ Toolbox`), and bottom `2-up` `Select`/`Hand` pills. Removed bottom `.parchment-plugin-dock`.
- **Layer-2 Compact Bottom-Center Contextual Trays:**
  - [`MiroDiagramShapesPanel.tsx`](../../src/components/MiroDiagramShapesPanel.tsx) (`.shapes-bottom-tray`), [`MiroMediaPanel.tsx`](../../src/components/MiroMediaPanel.tsx) (split into `.media-photos-tray` and `.media-gifs-tray`), [`MiroStickersPanel.tsx`](../../src/components/MiroStickersPanel.tsx) (`.stickers-bottom-tray`), [`ToolboxModal.tsx`](../../src/components/ToolboxModal.tsx) (`.toolbox-bottom-tray`) with outside-click & `Escape` dismissal.
- **Warm Studio Theme & Sequential Naming:**
  - Restyled [`TemplatePickerModal.tsx`](../../src/components/TemplatePickerModal.tsx) and `.template-modal-designer` / `.brand-logo-card` CSS with warm amber `#D97706`, terracotta `#c2410c`, charcoal `#1c1917`, and `'Fraunces'` serif headers (replacing `#4262ff` / `#3b82f6` / `#eff6ff`).
  - Updated [`spacesManager.ts`](../../src/utils/spacesManager.ts), [`localPersistence.ts`](../../src/utils/localPersistence.ts), and [`App.tsx`](../../src/App.tsx) to create `Untitled Parchment 1`, `Untitled Parchment 2`, etc.
- **Blog & Devlog Archive (`docs/blog/`):**
  - Created [`BUILDING_PARCHMENT_DEVLOG.md`](./BUILDING_PARCHMENT_DEVLOG.md), `CHANGELOG_TIMELINE.md`, and archived evolution screenshots `01` through `09` in `docs/blog/screenshots/`.

---

### 2026-11-06 — Dashboard Grid & Subtle Template Surfaces (`caf0b3e` -> `fcdf9c8`)
- Adjusted board grid column width for clean 5-column layout on desktop (`fcdf9c8`).
- Softened template preview card surfaces, refined button contrast, and supported nav automation (`5296d38`).
- Removed redundant clean-workspace explanatory banner on the dashboard (`caf0b3e`).

---

### 2026-11-03 — Sticky Physics, Universal Miro Paste, Modular Toolbox & macOS DMG Installer (`25f02eb` -> `ea58a97`)
- **Zero-Flicker Sticky Notes & Link Cards (`4828e28`, `ea58a97`):** Fixed drag-and-drop mounting coordinates, eliminated link card border mask defects, and resolved URL paste crashes.
- **Universal Miro Paste Engine (`68dea70`, `229eb7a`, `ba76d9d`):** Added clipboard parsing for Miro images (`Cmd+C` + `Copy as image`), boards, links, tables, exact pastel sticky color parity, and eliminated `parentId: undefined` validation errors.
- **Interactive Tables & Modular Toolbox (`c7a9747`, `eabd602`, `2b84389`, `5ede84e`):** Added inline cell editing, row/col controls, bottom-middle tool HUD, aligned Laser Pointer, Ruler & Calipers, and Voice Memo utilities.
- **macOS Distribution Polish (`25f02eb`, `d468099`, `eb5a701`, `11f9ec1`, `2ec22f1`):** Apple squircle icon geometry, polished `680×450` DMG installer, global trackpad pinch interception routed cleanly to the canvas, and first-run onboarding wizard.

---

### 2026-11-02 — Brand Identity, Clean First-Run State & 2D Trackpad Navigation (`19f7189` -> `2372411`)
- Redesigned product website around local-first value proposition (`19f7189`, `b1f63c2`) and updated icon to folded parchment mark (`e5ef71f`).
- Implemented natural 2D two-finger trackpad panning and automatic Google Drive sync on connect (`2372411`).

---

### 2026-10-29 to 2026-10-31 — OAuth Stabilization, High-Fidelity Thumbnails & Canvas Performance (`9f834fa` -> `05eafd2`)
- Locked embedded Rust server to port `41732` so Google OAuth `/auth/callback` works identically out of a local binary (`9f834fa`, `a6e36eb`, `540ad22`), streamlined backup to Google Drive (`ad399d7`).
- Built Unified Notification Center (`73b79f3`, `9705ad2`), eliminated canvas transform lag & dot-grid flicker (`78195fd`), shipped fast Win32 foreground launch (`e81dbfc`), and added inline SVG / WebP board thumbnail generation (`48c342e`, `c8dcf6a`, `633a83e`).
