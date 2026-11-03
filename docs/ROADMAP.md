# Parchment Product Roadmap & Feature Tracker

> **Vision**: An offline-first, distraction-free spatial thinking studio where your data remains 100% yours. Fast, beautiful, and forever-licensed without subscriptions or telemetry.

This document serves as our persistent master tracker for feature development, architectural decisions, and upcoming milestones.

---

## Strategic Status Matrix

| Feature | Category | Location | Status | Target Phase |
| :--- | :--- | :--- | :--- | :--- |
| **Interactive Tables** | Core Canvas | Primary Toolbar | **Phase 1 (In Progress)** | Core Built-in |
| **The Modular Toolbox** | Studio Extensibility | Toolbar `[+]` Drawer | **Phase 1 (In Progress)** | Core Built-in |
| **Laser Pointer Tool** | Presentation / Walkthrough | Toolbox App | **Phase 1 (In Progress)** | Toolbox Item |
| **Measure & Calipers Tool** | Design Utility | Toolbox App | **Phase 1 (In Progress)** | Toolbox Item |
| **PDF Drop & Page Explosion** | Document Ingestion | Toolbox / Native Drop | **Phase 2** | Toolbox Item |
| **Audio Voice Memos & Transcription** | Media & Capture | Toolbox App | **Phase 3** | Toolbox Item |
| **Video & Screen Recording** | Media & Capture | Toolbox App | **Phase 4** | Toolbox Item |
| **Spatial Kanban Grids** | Organization & Tasks | Toolbox App | **Phase 5** | Toolbox Item |
| **Private Local LLM Studio** | Spatial Intelligence | Toolbox / On-Device | **Phase 6** | Toolbox Item |
| **Slide / Linear Presentation Mode** | Storytelling | — | *Deferred / On Hold* | Post-v1 Evaluation |
| **P2P Real-Time Collaboration** | Multiplayer | — | *Deferred / On Hold* | Post-v1 Evaluation |

---

## Detailed Milestone Breakdown

### Milestone 1: The Modular Toolbox & Core Interactive Tables
- [ ] **Interactive Tables (Core Feature)**:
  - First-class tool on primary toolbar (not hidden in the toolbox).
  - Hover `+` handles to add rows and columns.
  - Cell formatting, inline editing, and column resizing.
  - High-performance tldraw custom shape (`TableShapeUtil`).
- [ ] **Parchment Toolbox (`ToolboxModal` / Drawer)**:
  - Accessible via a dedicated Toolbox `[+]` button on the primary toolbar.
  - Browse available tools with descriptions, badges, and toggle switches (`Add to Toolbar` / `Remove`).
  - Persisted in `localStorage` (`parchment_toolbox_enabled_tools`).
  - Active toolbox items dynamically dock onto the toolbar or active tool strip.
- [ ] **Seed Tool 1: Laser Pointer**:
  - Trail-based pointer for live walkthroughs and screen sharing.
  - Smoothly dissolves after 1.5s with zero canvas residue.
- [ ] **Seed Tool 2: Measure & Calipers**:
  - Interactive distance measurement across points and shapes (pixels, angles, \(\Delta X / \Delta Y\)).

---

### Milestone 2: PDF Ingestion & Multi-Page Explosion
- [ ] Drag-and-drop `.pdf` files onto the canvas.
- [ ] Default compact view: Flip through pages with pagination controls.
- [ ] **"Explode Pages"**: Burst all pages into individual spatial cards in a horizontal line or grid for spatial markup.
- [ ] Preserves vector clarity and stores assets in `Documents/Parchment/spaces/.../assets`.

---

### Milestone 3: Audio & Voice Memos (with Local Speech Transcription)
- [ ] One-click recording pill in the canvas (`[ ● Record ]`).
- [ ] Live waveform visualization and local Opus/WebM audio asset storage.
- [ ] **Local Speech-to-Text**: Transcribes speech in real time via Web Speech API or local whisper into an editable text field below the waveform.
- [ ] Full-text search indexing across all voice notes on the board.

---

### Milestone 4: Video & Screen Memos (Spatial Loom)
- [ ] Screen capture (`getDisplayMedia`) + Optional circular webcam overlay (`getUserMedia`).
- [ ] 3-2-1 countdown HUD with pause, finish, and cancel.
- [ ] Native hardware-accelerated video card on canvas with scrub bar, picture-in-picture, and volume control.

---

### Milestone 5: Spatial Kanban Grids
- [ ] Multi-column board shape on canvas (To Do, In Progress, Done).
- [ ] Interactive card drag-and-drop between columns.
- [ ] Tagging, priority indicators, and shape linking.

---

### Milestone 6: Private Local AI Studio
- [ ] On-device LLM bridge via Ollama (`http://localhost:11434`) or WebLLM.
- [ ] 100% private, zero cloud tokens, completely offline.
- [ ] **Spatial Summaries**: Lasso stickies -> generate actionable summaries.
- [ ] **Auto-Diagrammer**: Natural language prompt -> structured flowcharts and mindmaps.

---

*Last Updated: November 3, 2026*
