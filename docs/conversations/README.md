# Parchment Conversation Context & Desktop Handoff

This directory preserves the full development conversation history from the macOS build session (`475f397b-c25e-46ae-99c6-4b1b033f1bfb`) so any Antigravity instance on your Windows desktop (or another machine) can immediately pick up with full context.

## Files in This Directory

- [`session-475f397b-messages.md`](./session-475f397b-messages.md) — Chronological human-readable transcript of every user request and Antigravity response (with any secrets redacted).
- [`session-475f397b.jsonl`](./session-475f397b.jsonl) — Structured JSONL version of all user/assistant turns for fast programmatic search.

## Key Context & Recent Milestones (Up to v1.0.0)

1. **Product & UI Polish:**
   - Removed dark-mode Post-it color darkening; day/night Post-it palette colors are now accurate.
   - Cleaned up all 27 designer templates (removed rotated sticker badges and legacy sticker notes on load).
   - Redesigned the Home Dashboard (`src/components/ParchmentDashboard.tsx`, `src/App.css`) to a crisp cool neutral palette (`#FAFAFA` / `#F4F4F5` / `#E4E4E7`), compact left-aligned greeting header, and removed legacy dropdown/card clutter (`AgyCopilotModal.tsx`, `ParchmentLogo.tsx`, `WindowControls.tsx` deleted).
2. **Auto-Updater & Release Pipeline:**
   - Built `src/utils/updaterManager.ts`, `launcher.rs` updater endpoints (`/api/app/version`, `/api/updater/check`, `/api/updater/status`, `/api/updater/install`), pre-update `.backups/` snapshot, and atomic Mac/Windows binary replacement.
   - Added GitHub Actions release workflow (`.github/workflows/release.yml`) + `scripts/generate-release-manifest.mjs` + `website/latest.json`.
3. **Multi-Page Marketing & Docs Website (`website/`):**
   - Refactored `index.html`, `updates.html`, `pricing.html`, `download.html`, and `website/docs/*.html` (all free-to-try, zero `$19`/payment copy).
4. **Mac & Windows Parity: FTUX Folder Detection & Clean Uninstaller:**
   - Added `GET /api/system/ftux-status` and `POST /api/system/fresh-start` in `launcher.rs` plus `OnboardingModal.tsx` existing-folder detection: if existing `.parchment` boards are found (`~/Parchment` on Mac, `%USERPROFILE%\Documents\Parchment` on Windows), prompts **"Continue with Existing Boards"** vs **"Start Fresh"** (safely archives old boards to `.backups/`).
   - Added native `--uninstall` and `--install` modes in `launcher.rs` (OS dialogs on both macOS and Windows), `Uninstall Parchment.command` inside `Parchment.dmg`, and `Install Parchment.bat` + `Uninstall Parchment.bat` inside `Parchment-windows-x64-installer.zip`.
