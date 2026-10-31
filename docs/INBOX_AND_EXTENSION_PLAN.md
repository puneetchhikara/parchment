# Implementation Plan: Parchment Inbox Drawer & Chrome Extension

This plan outlines the architecture, data models, UI components, and browser extension to implement **Step 2: The Core Inbox Drawer** and the **Parchment Chrome Extension**.

---

## 1. System Architecture

```mermaid
flowchart TD
    subgraph Browser ["Google Chrome (Any Device)"]
        EXT["Parchment Extension<br/>(Popup & Web Clipper)"]
        AUTH["Google Identity<br/>(chrome.identity)"]
        QUEUE[("chrome.storage.local<br/>Offline Queue")]

        EXT --> AUTH
        EXT -->|If unreachable| QUEUE
    end

    subgraph Cloud ["Multi-Device Cloud (Optional / Remote)"]
        GDRIVE[("Google Drive<br/>Parchment/Inbox/")]
    end

    subgraph Desktop ["Parchment Desktop App"]
        API["Local HTTP Server<br/>(launcher.rs :28771)"]
        LOCAL_DIR[("Documents/Parchment/Inbox/<br/>• inbox.json<br/>• attachments/")]
        DRAWER["Canvas Inbox Drawer<br/>(Collapsible Tray)"]
        CANVAS["tldraw Canvas<br/>(Native Shapes)"]

        API <--> LOCAL_DIR
        DRAWER <--> API
        DRAWER -->|Drag & Drop| CANVAS
    end

    EXT -->|Local Mode: POST /api/inbox| API
    EXT -->|Remote Mode: Direct Upload| GDRIVE
    GDRIVE -.->|driveSyncManager Pull| LOCAL_DIR
    QUEUE -.->|Auto-flush on connection| API
```

---

## 2. Storage & Data Models

### A. Local Filesystem (`Documents/Parchment/Inbox/`)
- **Manifest:** `%USERPROFILE%\Documents\Parchment\Inbox\inbox.json` (or `~/Documents/Parchment/Inbox/inbox.json` on macOS)
- **Attachments:** `Documents/Parchment/Inbox/attachments/` (stores downloaded images, screenshots, and visual assets).

### B. Inbox Item Schema (`src/types/inbox.ts`)
```typescript
export type InboxItemType = 'note' | 'image' | 'link' | 'code'

export interface InboxItem {
  id: string                   // UUID v4
  type: InboxItemType
  title?: string
  content: string              // text content, code snippet, or /api/inbox/asset?file=...
  sourceUrl?: string           // Origin webpage URL
  sourceTitle?: string         // Origin page <title>
  favicon?: string             // Favicon data URI or URL
  aspect?: '1x' | '2x'         // For sticky notes (square vs widescreen)
  color?: 'yellow' | 'blue' | 'green' | 'rose' | 'orange' | 'purple' | 'gray'
  width?: number               // Original image dimensions
  height?: number
  createdAt: string            // ISO 8601 string
  isPlaced?: boolean           // True once dragged onto canvas
  placedAt?: string
}
```

---

## 3. Desktop Backend API (`launcher.rs`)

The native desktop launcher (`launcher.rs`) will expose lightweight local REST endpoints on standard port `28771`:

1. **`GET /api/inbox`**:
   - Reads `Documents/Parchment/Inbox/inbox.json`.
   - Returns JSON list of items: `{ items: InboxItem[] }`.
2. **`POST /api/inbox`**:
   - Accepts JSON payload for a new inbox item.
   - If payload contains base64 image data (`type === 'image'`), writes binary file to `Inbox/attachments/<uuid>.<ext>` and saves relative path `/api/inbox/asset?file=<uuid>.<ext>` into `content`.
   - Appends to `inbox.json` and returns `{ success: true, item: InboxItem }`.
   - Emits SSE or responds immediately.
3. **`DELETE /api/inbox?id=<id>`**:
   - Removes or archives the item from `inbox.json`.
4. **`GET /api/inbox/asset?file=<filename>`**:
   - Streams media from `Documents/Parchment/Inbox/attachments/<filename>` with CORS (`Access-Control-Allow-Origin: *`).
5. **Fixed / Broadcast Port (`28771`)**:
   - Launcher binds to `127.0.0.1:28771` (or writes dynamic port to `Documents/Parchment/.port`), allowing the extension to find it instantly.

---

## 4. Canvas UI: The Collapsible "Inbox Drawer"

### A. Trigger & Dock Integration (`src/App.tsx`)
- An **Inbox** icon button is placed in the bottom bar / tool dock (alongside Minimap and Zoom controls).
- Displays a prominent unplaced counter pill (e.g., `3` items).
- Tooltip: *"Inbox (3 unplaced items) — Click to open"* (Shortcut: `Ctrl+I` / `Cmd+I`).

### B. Drawer Panel (`src/components/ParchmentInboxDrawer.tsx`)
- **Design:** Slides smoothly from the bottom / side in Parchment’s warm draftsman theme (`#faf9f6`, subtle parchment borders, Fraunces serif headings).
- **Header:**
  - Title: *"Inbox"* + total item count.
  - Filter pills: `All`, `Notes`, `Images`, `Links`, `Code`.
  - Actions: *"Clear All"*, *"Close"*.
- **Card Items:**
  - **Sticky Notes:** Displayed with their selected color card (`yellow`, `blue`, `green`, etc.) and typography.
  - **Images:** Aspect-ratio thumbnail preview with file type badge.
  - **Links / Bookmarks:** Favicon + domain badge + page title preview.
  - **Code:** Monospace syntax-highlighted snippet card.
  - Quick action buttons on each card: Drag handle, "Place on Board", "Delete".

### C. Drag-and-Drop to Canvas
- Users can drag any card directly from the drawer onto the `tldraw` canvas.
- On `drop`:
  - Translates pointer drop coordinates to canvas page coordinates (`editor.screenToPage(point)`).
  - Spawns the appropriate native shape:
    - `type: 'note'` $\rightarrow$ Creates a sticky note with text and matching color.
    - `type: 'image'` $\rightarrow$ Creates an image shape linked to the local asset.
    - `type: 'link'` $\rightarrow$ Creates a native bookmark shape with title and URL.
    - `type: 'code'` $\rightarrow$ Creates a styled text / code card.
  - Calls `DELETE /api/inbox?id=<id>` (or marks `isPlaced: true`), decrements the drawer badge, and triggers a subtle toast: *"Added to board"*.

---

## 5. Google Chrome Extension (`extensions/chrome-parchment/`)

Built with **Manifest V3** for maximum performance and security:

```
extensions/chrome-parchment/
├── manifest.json
├── icons/
│   ├── icon-16.png
│   ├── icon-32.png
│   ├── icon-48.png
│   └── icon-128.png
├── popup/
│   ├── popup.html
│   ├── popup.css
│   └── popup.js
├── scripts/
│   ├── service-worker.js
│   └── content.js
```

### A. Popup Capture Interface (Figma-Inspired Clean Pill/Panel)
When clicked, the extension provides 4 primary capture actions:
1. **Quick Note / Selected Text:**
   - Textarea that automatically fills with any currently highlighted text on the webpage.
   - Sticky note color palette (Yellow, Blue, Green, Rose, Orange).
   - "Add to Inbox" button.
2. **Capture Bookmark / Link:**
   - Automatically extracts `title`, `url`, `favicon`, and OpenGraph `og:description`.
   - Previews the bookmark card before saving.
3. **Capture Screenshot (Visible Area):**
   - Uses `chrome.tabs.captureVisibleTab` (PNG) to capture the viewport cleanly.
4. **Select Element (Visual Element Picker):**
   - Injects `content.js` to highlight DOM elements on hover (images, code blocks, cards).
   - Clicking an element captures its image/text directly into the inbox.

### B. Dual-Mode Dispatch (Local + Google Drive Multi-Device)
1. **Local Mode:**
   - Sends HTTP POST to `http://127.0.0.1:28771/api/inbox`.
   - Instant (< 50ms) round-trip, updates desktop app in real time.
2. **Multi-Device / Remote Mode (Parchment-less PC):**
   - If user is on a different laptop where Parchment isn't installed (or app is closed):
   - Uses 1-Click **"Sign in with Google"** (`chrome.identity.getAuthToken`).
   - Writes directly into the user's `Parchment/Inbox/` folder on Google Drive.
   - When Parchment is opened on the main PC, `driveSyncManager` automatically pulls the new inbox items.
3. **Offline Queue:**
   - If neither network nor local server is reachable, stores in `chrome.storage.local` and flushes automatically on next connection.

---

## 6. Execution Milestones

| Milestone | Deliverables | Verification |
| :--- | :--- | :--- |
| **Milestone 1** | Backend API in `launcher.rs` (`/api/inbox`, `/api/inbox/asset`) & folder setup | Curl/fetch test creating and reading inbox items |
| **Milestone 2** | `ParchmentInboxDrawer.tsx`, dock button, and drag-and-drop to canvas | Dragging notes, images, links onto canvas creates native shapes |
| **Milestone 3** | Chrome Extension (`extensions/chrome-parchment/`) with 4 capture modes | Load unpacked in Chrome, test capture $\rightarrow$ inbox appearance |
| **Milestone 4** | Google Drive / Offline Queue integration | Verify multi-device capture without local desktop running |
| **Milestone 5** | Test Runner Suite & Native Desktop Build | All 48 tests pass, `tsc` 0 errors, `Parchment.exe` / macOS binary compiled |
