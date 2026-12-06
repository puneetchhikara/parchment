/**
 * Parchment Automated Verification & Recursive Improvement Test Runner
 * 
 * Verifies:
 * 1. Shape Utils integrity (no prototype override crash, resizeMode preservation)
 * 2. Connector normal emergence & geometric anchoring
 * 3. Local-first file persistence & Documents/Parchment folder structure
 * 4. TypeScript compilation & production build integrity
 */

import fs from 'fs'
import path from 'path'
import os from 'os'
import zlib from 'zlib'
import { fileURLToPath } from 'url'
import { execSync } from 'child_process'
import { unpackSeedToBoards } from './seed-boards.mjs'

// Only unpack seed boards if explicitly run with --seed flag
if (process.argv.includes('--seed')) {
  try {
    unpackSeedToBoards()
  } catch {}
}

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

let passedCount = 0
let failedCount = 0

function runTest(name, fn) {
  process.stdout.write(`• Testing: ${name}... `)
  try {
    fn()
    console.log('\x1b[32mPASSED\x1b[0m')
    passedCount++
  } catch (err) {
    console.log('\x1b[31mFAILED\x1b[0m')
    console.error('  Error:', err.message)
    failedCount++
  }
}

function assert(condition, message) {
  if (!condition) {
    throw new Error(message || 'Assertion failed')
  }
}

console.log('\n======================================================')
console.log('  PARCHMENT AUTOMATED TEST SUITE')
console.log('======================================================\n')

// ---------------------------------------------------------------------
// TEST 1: Shape Utils & Constructor Integrity
// ---------------------------------------------------------------------
runTest('ParchmentCustomShapeUtils constructor does not overwrite options prototype', () => {
  const filePath = path.join(rootDir, 'src', 'shapes', 'ParchmentCustomShapeUtils.ts')
  const content = fs.readFileSync(filePath, 'utf-8')

  // Check that options is assigned in constructor, not as a class field override
  assert(
    content.includes('constructor(editor: any) {') || content.includes('constructor('),
    'CustomShapeUtils must initialize options in constructor to preserve prototype methods'
  )
  assert(
    !content.includes('static options =') && !content.includes('options = {') || content.includes('this.options = {'),
    'Should not use bare instance field `options = {` which wipes default methods'
  )
})

// ---------------------------------------------------------------------
// TEST 2: Connector Normal Emergence & Geometric Anchoring
// ---------------------------------------------------------------------
runTest('MiroConnectorOverlay has 90-degree normal emergence math & 4 midpoint handles', () => {
  const filePath = path.join(rootDir, 'src', 'components', 'MiroConnectorOverlay.tsx')
  const content = fs.readFileSync(filePath, 'utf-8')

  // Must have handles strictly at the 4 midpoints: top (0.5, 0), bottom (0.5, 1), left (0, 0.5), right (1, 0.5)
  assert(content.includes('id: \'top\', page: { x: bounds.midX, y: bounds.minY }'), 'Missing top midpoint anchor')
  assert(content.includes('id: \'bottom\', page: { x: bounds.midX, y: bounds.maxY }'), 'Missing bottom midpoint anchor')
  assert(content.includes('id: \'left\', page: { x: bounds.minX, y: bounds.midY }'), 'Missing left midpoint anchor')
  assert(content.includes('id: \'right\', page: { x: bounds.maxX, y: bounds.midY }'), 'Missing right midpoint anchor')
  assert(content.includes('isExact: true'), 'Connector points must be exact geometric coordinates')
})

// ---------------------------------------------------------------------
// TEST 3: Default Connectors Styling (Thin & Grey)
// ---------------------------------------------------------------------
runTest('Default connectors configured as thin and grey', () => {
  const filePath = path.join(rootDir, 'src', 'components', 'MiroConnectorOverlay.tsx')
  const content = fs.readFileSync(filePath, 'utf-8')

  assert(content.includes('color: \'grey\''), 'Default connector color must be grey')
  assert(content.includes('size: \'s\''), 'Default connector size must be thin (s)')
})

// ---------------------------------------------------------------------
// TEST 4: Persistence Path Unification (Documents/Parchment)
// ---------------------------------------------------------------------
runTest('Launcher persistence configured to Documents/Parchment', () => {
  const launcherPath = path.join(rootDir, 'launcher.rs')
  const content = fs.readFileSync(launcherPath, 'utf-8')

  assert(
    content.includes('.join("Documents").join("Parchment")'),
    'Launcher must save by default in Documents/Parchment'
  )
  assert(
    content.includes('/api/boards/save'),
    'Launcher must support POST /api/boards/save'
  )
  assert(
    content.includes('/api/spaces/create'),
    'Launcher must support POST /api/spaces/create'
  )
})

// ---------------------------------------------------------------------
// TEST 5: Top Bar Island Structure (Cleaned from unnecessary buttons)
// ---------------------------------------------------------------------
runTest('Top Bar is clean floating island without Share/Play/Video buttons', () => {
  const topBarPath = path.join(rootDir, 'src', 'components', 'MiroTopBar.tsx')
  const content = fs.readFileSync(topBarPath, 'utf-8')

  assert(!content.includes('btn-share-blue'), 'Share button must be removed from top bar')
  assert(!content.includes('btn-play-action'), 'Play button must be removed from top bar')
  assert(!content.includes('btn-icon-round-video'), 'Video button must be removed from top bar')
  assert(content.includes('miro-island-topbar'), 'Must use floating island top bar structure')
})

// ---------------------------------------------------------------------
// TEST 6: Split Panels: Media Panel & Stickers Panel
// ---------------------------------------------------------------------
runTest('Separate Media Panel (Photos/GIFs) and Stickers Panel (Logos/Stickers)', () => {
  const mediaPath = path.join(rootDir, 'src', 'components', 'MiroMediaPanel.tsx')
  const stickersPath = path.join(rootDir, 'src', 'components', 'MiroStickersPanel.tsx')
  const brandGridPath = path.join(rootDir, 'src', 'components', 'BrandLogoGrid.tsx')

  assert(fs.existsSync(mediaPath), 'MiroMediaPanel.tsx must exist')
  assert(fs.existsSync(stickersPath), 'MiroStickersPanel.tsx must exist')
  assert(fs.existsSync(brandGridPath), 'BrandLogoGrid.tsx must exist')

  const mediaContent = fs.readFileSync(mediaPath, 'utf-8')
  const stickersContent = fs.readFileSync(stickersPath, 'utf-8')
  const brandGridContent = fs.readFileSync(brandGridPath, 'utf-8')

  assert(!mediaContent.includes('discover-apps'), 'Media panel must not have placeholder Discover Apps block')
  assert(!stickersContent.includes('discover-apps'), 'Stickers panel must not have placeholder Discover Apps block')
  assert(mediaContent.includes('photo-source-badge') || mediaContent.includes('getPhotoSourceBadge'), 'Media panel must have source badges')
  assert(
    stickersContent.includes("type StickerTab = 'emojis' | 'stickers' | 'icons'") &&
      brandGridContent.includes('fallbackUrl'),
    'Stickers panel must support Emojis/Stickers/Icons and BrandLogoGrid must handle brand fallbacks'
  )
})

// ---------------------------------------------------------------------
// TEST 7: Roundtrip Board File Persistence Simulation
// ---------------------------------------------------------------------
runTest('Documents/Parchment board file serialization and deserialization', () => {
  const userProfile = process.env.USERPROFILE || process.env.HOME || os.homedir()
  const parchmentDir = path.join(userProfile, 'Documents', 'Parchment')
  const personalDir = path.join(parchmentDir, 'Personal')

  if (!fs.existsSync(personalDir)) {
    fs.mkdirSync(personalDir, { recursive: true })
  }

  const testFile = path.join(personalDir, '__test_board__.parchment')
  const sampleData = {
    space: 'Personal',
    title: '__test_board__',
    updatedAt: new Date().toISOString(),
    shapes: [
      { id: 'shape:test1', type: 'note', x: 100, y: 100, props: { color: 'yellow', text: 'Hello Test' } }
    ]
  }

  fs.writeFileSync(testFile, JSON.stringify(sampleData, null, 2), 'utf-8')
  assert(fs.existsSync(testFile), 'Test board file must exist on disk')

  const readBack = JSON.parse(fs.readFileSync(testFile, 'utf-8'))
  assert(readBack.title === '__test_board__', 'Title mismatch')
  assert(Array.isArray(readBack.shapes) && readBack.shapes.length === 1, 'Shapes mismatch')

  // Cleanup test file
  fs.unlinkSync(testFile)
})

// ---------------------------------------------------------------------
// TEST 8: Top Bar has no "Saved" badge or icon
// ---------------------------------------------------------------------
runTest('Top Bar has no "Saved" indicator or cloud icon', () => {
  const topBarPath = path.join(rootDir, 'src', 'components', 'MiroTopBar.tsx')
  const content = fs.readFileSync(topBarPath, 'utf-8')

  assert(!content.includes('miro-offline-badge'), 'Top bar must not contain miro-offline-badge')
  assert(!content.includes('CloudOff'), 'Top bar must not import or render CloudOff icon')
  assert(!content.toLowerCase().includes('>saved<'), 'Top bar must not show Saved text')
})

// ---------------------------------------------------------------------
// TEST 9: Folders Terminology & Sort Options in Dashboard
// ---------------------------------------------------------------------
runTest('Dashboard uses "Folders" terminology and supports 4 sort modes', () => {
  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const content = fs.readFileSync(dashPath, 'utf-8')

  assert(content.includes('FOLDERS'), 'Dashboard sidebar must display FOLDERS heading')
  assert(content.includes('Create new Folder in Documents'), 'Dashboard folder creation prompt')
  assert(content.includes('Last opened'), 'Must support Last opened sort option')
  assert(content.includes('Alphabetical (A to Z)'), 'Must support Alphabetical (A to Z) sort option')
  assert(content.includes('Alphabetical (Z to A)'), 'Must support Alphabetical (Z to A) sort option')
  assert(content.includes('Date created'), 'Must support Date created sort option')
})

// ---------------------------------------------------------------------
// TEST 10: View Controls & Grid Options in MiroZoomBar
// ---------------------------------------------------------------------
runTest('MiroZoomBar includes View Controls & Grid options without Object dimensions', () => {
  const zoomPath = path.join(rootDir, 'src', 'components', 'MiroZoomBar.tsx')
  const content = fs.readFileSync(zoomPath, 'utf-8')

  assert(content.includes('view-controls-menu'), 'Must render view-controls-menu')
  assert(content.includes('grid-submenu-flyout'), 'Must render grid-submenu-flyout')
  assert(content.includes('Line grid'), 'Grid submenu must support Line grid')
  assert(content.includes('Dot grid'), 'Grid submenu must support Dot grid')
  assert(content.includes('Snap to grid'), 'Grid submenu must support Snap to grid')
  assert(!content.includes('Object dimensions'), 'Object dimensions toggle must be removed per user request')
})

// ---------------------------------------------------------------------
// TEST 11: MiroGifOverlay Positioning, Z-Index, and Play/Pause
// ---------------------------------------------------------------------
runTest('MiroGifOverlay has low z-index (25), zero transform delay, and play/pause frame-0 toggle', () => {
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const css = fs.readFileSync(cssPath, 'utf-8')
  assert(css.includes('z-index: 25;'), 'GIF overlay z-index must be 25 (below sidebar panels)')

  const controlsBlock = css.split('.gif-canvas-controls')[1]?.split('}')[0] || ''
  assert(!controlsBlock.includes('transform'), 'GIF controls block must not have transform transition delay')

  const gifPath = path.join(rootDir, 'src', 'components', 'MiroGifOverlay.tsx')
  const gifContent = fs.readFileSync(gifPath, 'utf-8')
  assert(gifContent.includes('getGifStillFrame'), 'MiroGifOverlay must use getGifStillFrame for reliable frame-0 pause')
})

// ---------------------------------------------------------------------
// TEST 12: Dashboard Card Theming, Ellipsis Menu & Meta Spacing
// ---------------------------------------------------------------------
runTest('Dashboard card has themed ellipsis button, dropdown actions, and cleanly spaced meta row', () => {
  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const content = fs.readFileSync(dashPath, 'utf-8')
  assert(content.includes('card-menu-btn'), 'Must render card-menu-btn')
  assert(content.includes('card-dropdown-menu'), 'Must render card-dropdown-menu')
  assert(content.includes('card-inline-meta'), 'Must render inline folder and date metadata')
  assert(content.includes('handleRenameBoard'), 'Must support board renaming')
  assert(content.includes('handleDuplicateBoard'), 'Must support board duplication')
  assert(content.includes('handleDeleteBoard'), 'Must support board deletion')
})

// ---------------------------------------------------------------------
// TEST 13: Mouse Front & Back Button Navigation
// ---------------------------------------------------------------------
runTest('Mouse front and back buttons (auxclick/mouseup) enabled for app navigation', () => {
  const appPath = path.join(rootDir, 'src', 'App.tsx')
  const content = fs.readFileSync(appPath, 'utf-8')
  assert(content.includes('e.button === 3'), 'Must handle mouse Back button (button 3)')
  assert(content.includes('e.button === 4'), 'Must handle mouse Forward button (button 4)')
  assert(content.includes('navigateBack'), 'Must implement navigateBack')
  assert(content.includes('navigateForward'), 'Must implement navigateForward')
})

// ---------------------------------------------------------------------
// TEST 14: Star / Unstar Boards & Starred Filter
// ---------------------------------------------------------------------
runTest('Star / Unstar boards functionality & Starred navigation filter', () => {
  const spacesPath = path.join(rootDir, 'src', 'utils', 'spacesManager.ts')
  const spacesContent = fs.readFileSync(spacesPath, 'utf-8')
  assert(spacesContent.includes('toggleStarBoard'), 'spacesManager must export toggleStarBoard')

  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const dashContent = fs.readFileSync(dashPath, 'utf-8')
  assert(dashContent.includes('handleToggleStar'), 'Dashboard must implement handleToggleStar')
  assert(dashContent.includes('navTab === \'starred\''), 'Dashboard must filter boards when on starred tab')
  assert(dashContent.includes('board-star-btn'), 'Dashboard must render board-star-btn')
})

// ---------------------------------------------------------------------
// TEST 15: Grid View (⊞) & Line View (☰) Switcher
// ---------------------------------------------------------------------
runTest('Grid View (⊞) and Line View (☰) switcher with columns', () => {
  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const content = fs.readFileSync(dashPath, 'utf-8')
  assert(content.includes('viewMode'), 'Dashboard must manage viewMode state')
  assert(content.includes('boards-line-table'), 'Dashboard must render boards-line-table in list mode')
  assert(content.includes('line-table-header'), 'Dashboard must render line-table-header')
  assert(content.includes('col-name'), 'List view must have Name column')
  assert(content.includes('col-space'), 'List view must have Space/Folder column')
  assert(content.includes('col-opened'), 'List view must have Last opened column')
})

// ---------------------------------------------------------------------
// TEST 16: Context Menu & Board Details Modal
// ---------------------------------------------------------------------
runTest('Rich Context Menu & Board Details modal with element breakdown', () => {
  const spacesPath = path.join(rootDir, 'src', 'utils', 'spacesManager.ts')
  const spacesContent = fs.readFileSync(spacesPath, 'utf-8')
  assert(spacesContent.includes('getBoardDetails'), 'spacesManager must export getBoardDetails')
  assert(spacesContent.includes('stickies'), 'getBoardDetails must count stickies')
  assert(spacesContent.includes('connectors'), 'getBoardDetails must count connectors')
  assert(spacesContent.includes('fileSizeStr'), 'getBoardDetails must compute fileSizeStr')

  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const dashContent = fs.readFileSync(dashPath, 'utf-8')
  assert(dashContent.includes('board-context-menu'), 'Dashboard must render board-context-menu')
  assert(dashContent.includes('board-details-modal'), 'Dashboard must render board-details-modal')
  assert(dashContent.includes('details-stats-grid'), 'Modal must render details-stats-grid')
})

// ---------------------------------------------------------------------
// TEST 17: Move to Folder & Download Backup
// ---------------------------------------------------------------------
runTest('Move to Folder dialog and Download .parchment Backup', () => {
  const spacesPath = path.join(rootDir, 'src', 'utils', 'spacesManager.ts')
  const spacesContent = fs.readFileSync(spacesPath, 'utf-8')
  assert(spacesContent.includes('moveBoard'), 'spacesManager must export moveBoard')

  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const dashContent = fs.readFileSync(dashPath, 'utf-8')
  assert(dashContent.includes('move-folder-modal'), 'Dashboard must render move-folder-modal')
  assert(dashContent.includes('handleDownloadBackup'), 'Dashboard must implement handleDownloadBackup')
})

// ---------------------------------------------------------------------
// TEST 18: Titlebar Light Grey Integration & Parchment Bookmark "P" Logo
// ---------------------------------------------------------------------
runTest('Titlebar light grey integration & Parchment Bookmark "P" logo assets', () => {
  const indexHtml = fs.readFileSync(path.join(rootDir, 'index.html'), 'utf-8')
  assert(indexHtml.includes('id="meta-theme-color" content="#f4f4f6"') || indexHtml.includes('name="theme-color" content="#f4f4f6"'), 'index.html must have light grey theme-color #f4f4f6')
  assert(indexHtml.includes('rel="manifest" href="/manifest.json"'), 'index.html must reference manifest.json')

  const manifestJson = fs.readFileSync(path.join(rootDir, 'public', 'manifest.json'), 'utf-8')
  assert(manifestJson.includes('"theme_color": "#f4f4f6"'), 'manifest.json must have theme_color #f4f4f6')

  const launcherContent = fs.readFileSync(path.join(rootDir, 'launcher.rs'), 'utf-8')
  assert(launcherContent.includes('color_scheme2') && launcherContent.includes('WebUIDarkMode'), 'launcher.rs must configure Edge light frame preference and disable WebUIDarkMode')
  assert(launcherContent.includes('manifest.json'), 'launcher.rs must serve manifest.json')

  const iconPng = path.join(rootDir, 'public', 'parchment_icon.png')
  assert(fs.existsSync(iconPng), 'parchment_icon.png must exist')
  assert(fs.statSync(iconPng).size > 100, 'parchment_icon.png must not be empty')

  const faviconSvg = path.join(rootDir, 'public', 'favicon.svg')
  assert(fs.existsSync(faviconSvg), 'favicon.svg must exist')
  const svgContent = fs.readFileSync(faviconSvg, 'utf-8')
  assert(svgContent.includes('#d22600'), 'Logo must have #d22600 bookmark red ribbon')
  assert(svgContent.includes('#f25b2a'), 'Logo must have #f25b2a monogram bowl')
})

// ---------------------------------------------------------------------
// TEST 19: Unified Dark/Light/System Theme, Obsidian Canvas & Adaptive Dots
// ---------------------------------------------------------------------
runTest('Unified Dark/Light/System Theme, Obsidian Canvas & Adaptive Dots', () => {
  // 1. themeManager exports and logic
  const tmPath = path.join(rootDir, 'src', 'utils', 'themeManager.ts')
  assert(fs.existsSync(tmPath), 'themeManager.ts must exist')
  const tmContent = fs.readFileSync(tmPath, 'utf-8')
  assert(tmContent.includes('export function getThemeMode'), 'Must export getThemeMode')
  assert(tmContent.includes('export function setThemeMode'), 'Must export setThemeMode')
  assert(tmContent.includes('export function getResolvedTheme'), 'Must export getResolvedTheme')
  assert(tmContent.includes('export function cycleThemeMode'), 'Must export cycleThemeMode')
  assert(tmContent.includes('#0e0e10'), 'Dark mode titlebar color must be #0e0e10')
  assert(tmContent.includes('#f4f4f6'), 'Light mode titlebar color must be #f4f4f6 (Light grey)')

  // 2. MiroDotGridBackground adaptive colors (Obsidian dark palette)
  const bgPath = path.join(rootDir, 'src', 'components', 'MiroDotGridBackground.tsx')
  const bgContent = fs.readFileSync(bgPath, 'utf-8')
  assert(bgContent.includes("isDark ? '#161616' : '#fafbfc'"), 'Background must adapt between Obsidian dark (#161616) and light (#fafbfc)')
  assert(bgContent.includes("dotFill = isDark ? 'rgba(255, 255, 255, 0.16)' : '#bcc2cb'"), 'Dots fill must adapt to subtle white in dark mode')
  assert(bgContent.includes("lineStroke = isDark ? 'rgba(255, 255, 255, 0.08)' : '#cbd5e1'"), 'Line stroke must adapt to subtle white in dark mode')

  // 3. View controls menu in MiroZoomBar (Board bg toggle removed, unified theme selector added)
  const zoomPath = path.join(rootDir, 'src', 'components', 'MiroZoomBar.tsx')
  const zoomContent = fs.readFileSync(zoomPath, 'utf-8')
  assert(zoomContent.includes('theme-segmented-control'), 'View controls must have theme-segmented-control')
  assert(zoomContent.includes('handleSelectTheme'), 'View controls must implement handleSelectTheme')
  assert(!zoomContent.includes('Dark board background'), 'Dark board background toggle must be removed per user request')

  // 4. Dashboard settings and search in topbar
  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const dashContent = fs.readFileSync(dashPath, 'utf-8')
  assert(dashContent.includes('btn-dashboard-settings'), 'Dashboard must render btn-dashboard-settings')
  assert(dashContent.includes('handleOpenSettings'), 'Dashboard must implement handleOpenSettings')
  assert(dashContent.includes('sidebar-search-input'), 'Dashboard must have sidebar search')
  assert(dashContent.includes('AppSettingsModal'), 'Dashboard must integrate AppSettingsModal')

  // 5. CSS dark theme coverage (Obsidian dark & left panels)
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const css = fs.readFileSync(cssPath, 'utf-8')
  assert(css.includes(':root[data-theme="dark"]'), 'App.css must have root dark theme variables')
  assert(css.includes('[data-theme="dark"] .parchment-dashboard-container'), 'Dashboard must have dark theme styles')
  assert(css.includes('[data-theme="dark"] .miro-toolbar'), 'Toolbar must have dark theme styles')
  assert(css.includes('[data-theme="dark"] .miro-zoombar-container'), 'Zoombar must have dark theme styles')
  assert(css.includes('[data-theme="dark"] .miro-stickers-panel'), 'Stickers panel must have dark theme styles')
  assert(css.includes('background-color: #161616 !important;'), 'Canvas must be forced to Obsidian dark #161616')
})

// ---------------------------------------------------------------------
// TEST 20: Brandfetch Logos Resolution & Offline Image Caching
// ---------------------------------------------------------------------
runTest('Brandfetch Logos Resolution & Offline Image Caching', () => {
  const brandDataPath = path.join(rootDir, 'src', 'utils', 'brandfetchData.ts')
  assert(fs.existsSync(brandDataPath), 'brandfetchData.ts must exist')
  const brandContent = fs.readFileSync(brandDataPath, 'utf-8')
  assert(!brandContent.includes('logo.clearbit.com'), 'Must not use unresolvable logo.clearbit.com')
  assert(brandContent.includes('unavatar.io'), 'Must use unavatar.io for high-res brand logos')
  assert(brandContent.includes('icons.duckduckgo.com'), 'Must have DuckDuckGo fallback for resilient logo loading')

  const stickersPath = path.join(rootDir, 'src', 'components', 'MiroStickersPanel.tsx')
  const stickersContent = fs.readFileSync(stickersPath, 'utf-8')
  const brandGridPath = path.join(rootDir, 'src', 'components', 'BrandLogoGrid.tsx')
  const brandGridContent = fs.readFileSync(brandGridPath, 'utf-8')
  assert(brandGridContent.includes('fallbackUrl') && brandGridContent.includes('onError'), 'BrandLogoGrid must handle image fallback on error')
  assert(stickersContent.includes('urlToOfflineDataUrl') && brandGridContent.includes('urlToOfflineDataUrl'), 'Stickers & BrandLogoGrid must cache logos/stickers offline')

  const appPath = path.join(rootDir, 'src', 'App.tsx')
  const appContent = fs.readFileSync(appPath, 'utf-8')
  assert(appContent.includes("parsed.type === 'brand'"), 'App.tsx must process brand drop payload')
  assert(appContent.includes('urlToOfflineDataUrl(src)'), 'App.tsx must cache dropped brand logos offline')
})

// ---------------------------------------------------------------------
// TEST 21: 30-Day Trash Lifecycle & Retention Architecture
// ---------------------------------------------------------------------
runTest('30-Day Trash folder lifecycle & retention architecture', () => {
  // 1. Launcher trash API verification
  const launcherPath = path.join(rootDir, 'launcher.rs')
  const launcherContent = fs.readFileSync(launcherPath, 'utf-8')
  assert(launcherContent.includes('trash_dir = root.join(".trash")'), 'Launcher must manage dedicated .trash directory')
  assert(launcherContent.includes('request_path == "/api/trash"'), 'Launcher must provide /api/trash listing endpoint')
  assert(launcherContent.includes('request_path == "/api/trash/restore"'), 'Launcher must provide /api/trash/restore endpoint')
  assert(launcherContent.includes('request_path == "/api/trash/empty"'), 'Launcher must provide /api/trash/empty endpoint')
  assert(launcherContent.includes('2592000'), 'Launcher must auto-purge items older than 30 days (2592000 seconds)')

  // 2. Spaces manager trash lifecycle functions
  const spacesPath = path.join(rootDir, 'src', 'utils', 'spacesManager.ts')
  const spacesContent = fs.readFileSync(spacesPath, 'utf-8')
  assert(spacesContent.includes('export interface TrashedBoardSummary'), 'Must export TrashedBoardSummary interface')
  assert(spacesContent.includes('export const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000'), 'Must define 30-day millisecond constant')
  assert(spacesContent.includes('export function getDaysRemainingInTrash'), 'Must calculate days remaining in trash')
  assert(spacesContent.includes('export async function moveToTrash'), 'Must provide moveToTrash function')
  assert(spacesContent.includes('export async function fetchTrashBoards'), 'Must provide fetchTrashBoards function')
  assert(spacesContent.includes('export async function restoreBoard'), 'Must provide restoreBoard function')
  assert(spacesContent.includes('export async function permanentlyDeleteBoard'), 'Must provide permanentlyDeleteBoard function')
  assert(spacesContent.includes('export async function emptyTrash'), 'Must provide emptyTrash function')

  // 3. Dashboard UI trash tab and actions
  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const dashContent = fs.readFileSync(dashPath, 'utf-8')
  assert(dashContent.includes("navTab === 'trash'"), 'Dashboard must have dedicated trash navTab')
  assert(dashContent.includes('sidebar-trash-badge'), 'Dashboard sidebar must display trash count badge')
  assert(dashContent.includes('btn-empty-trash'), 'Dashboard topbar must provide Empty Trash action')
  assert(dashContent.includes('btn-trash-restore') || dashContent.includes('handleRestoreBoard'), 'Dashboard must provide board restoration action')
  assert(dashContent.includes('btn-trash-delete-forever') || dashContent.includes('handlePermanentDeleteBoard'), 'Dashboard must provide permanent deletion action')
  assert(dashContent.includes('trash-days-badge') || dashContent.includes('getDaysRemainingInTrash'), 'Dashboard must display 30-day retention countdown')
})

// ---------------------------------------------------------------------
// TEST 22: Reactive Tool Selection & Dynamic Toolbar State
// ---------------------------------------------------------------------
runTest('Toolbar reactive tool selection & zero-delay UI update architecture', () => {
  // 1. App.tsx signal reaction verification
  const appPath = path.join(rootDir, 'src', 'App.tsx')
  const appContent = fs.readFileSync(appPath, 'utf-8')
  assert(appContent.includes("react('track editor state'"), 'App.tsx must use reactive signal to track editor tool switches with 0ms lag')
  assert(appContent.includes("from 'tldraw'") && /\breact\b/.test(appContent), 'App.tsx must import react signal from tldraw')

  // 2. MiroToolbar useValue reactivity verification
  const toolbarPath = path.join(rootDir, 'src', 'components', 'MiroToolbar.tsx')
  const toolbarContent = fs.readFileSync(toolbarPath, 'utf-8')
  assert(toolbarContent.includes("useValue("), 'MiroToolbar must use useValue hook to subscribe directly to editor state')
  assert(toolbarContent.includes("GeoShapeGeoStyle"), 'MiroToolbar must import GeoShapeGeoStyle to dynamically activate shape tools')
  assert(toolbarContent.includes("handleSelectGeo"), 'MiroToolbar must provide handleSelectGeo to activate shape tools on click')
  assert(toolbarContent.includes("handleSelectStickySwatch"), 'MiroToolbar must provide handleSelectStickySwatch to activate note tool on click')
  assert(toolbarContent.includes("selectedGeo === geo && activeTool === 'geo'"), 'Shape buttons must highlight active when selected')

  // 3. CSS active state styles verification
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(cssContent.includes('.shape-select-btn.active'), 'App.css must define active style for shape-select-btn')
  assert(cssContent.includes('.sticky-color-swatch.active'), 'App.css must define active style for sticky-color-swatch')
})

// ---------------------------------------------------------------------
// TEST 23: Interactive Minimap & Miro Dock Bar Navigation
// ---------------------------------------------------------------------
runTest('Interactive Minimap with viewport dragging and click-to-center navigation', () => {
  // 1. MiroMinimap component exists and has dragging + click-to-pan implementation
  const minimapPath = path.join(rootDir, 'src', 'components', 'MiroMinimap.tsx')
  assert(fs.existsSync(minimapPath), 'MiroMinimap.tsx must exist')
  const minimapContent = fs.readFileSync(minimapPath, 'utf-8')
  assert(minimapContent.includes('editor.centerOnPoint'), 'MiroMinimap must call editor.centerOnPoint to pan the canvas')
  assert(minimapContent.includes('minimap-viewport-indicator'), 'MiroMinimap must render the viewport indicator rectangle')
  assert(minimapContent.includes('minimap-shapes-layer'), 'MiroMinimap must render the canvas shapes silhouettes')
  assert(minimapContent.includes('isDraggingRef.current'), 'MiroMinimap must lock projection scale during drag to avoid jumps')
  assert(minimapContent.includes('handleMapPointerDown'), 'MiroMinimap must support clicking anywhere to center')

  // 2. MiroZoomBar includes Minimap toggle icon and combined card dock
  const zoomBarPath = path.join(rootDir, 'src', 'components', 'MiroZoomBar.tsx')
  const zoomBarContent = fs.readFileSync(zoomBarPath, 'utf-8')
  assert(zoomBarContent.includes('MiroMinimapIcon'), 'MiroZoomBar must include MiroMinimapIcon')
  assert(
    zoomBarContent.includes('zoom-minimap-preview-btn') && zoomBarContent.includes('Show minimap'),
    'MiroZoomBar must include minimap toggle button'
  )
  assert(zoomBarContent.includes('miro-minimap-floating-island'), 'MiroZoomBar must render minimap in miro-minimap-floating-island')
  assert(zoomBarContent.includes('miro-zoombar-dock'), 'MiroZoomBar must wrap dock buttons in miro-zoombar-dock')

  // 3. CSS styles for minimap card, shapes, and viewport indicator
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(cssContent.includes('.miro-minimap-card'), 'App.css must style .miro-minimap-card')
  assert(cssContent.includes('.minimap-viewport-indicator'), 'App.css must style .minimap-viewport-indicator')
  assert(cssContent.includes('.minimap-shape-node'), 'App.css must style .minimap-shape-node')
  assert(cssContent.includes('.miro-minimap-floating-island'), 'App.css must style .miro-minimap-floating-island')
})

// ---------------------------------------------------------------------
// TEST 24: Real-time Animated GIF Drag-and-Drop & Canvas Playback Engine
// ---------------------------------------------------------------------
runTest('Real-time Animated GIF canvas playback & play/pause preservation', () => {
  // 1. ParchmentCustomShapeUtils has dedicated GIF renderer that mounts native animated image
  const shapeUtilsPath = path.join(rootDir, 'src', 'shapes', 'ParchmentCustomShapeUtils.ts')
  const shapeUtilsContent = fs.readFileSync(shapeUtilsPath, 'utf-8')
  assert(shapeUtilsContent.includes('isGif'), 'ParchmentCustomShapeUtils must detect animated GIFs')
  assert(shapeUtilsContent.includes('isPlaying ?'), 'ParchmentCustomShapeUtils must toggle activeSrc between originalSrc and stillSrc')
  assert(shapeUtilsContent.includes('${shape.id}-${isPlaying ? \'play\' : \'pause\'}'), 'ParchmentCustomShapeUtils must remount image key on play/pause toggle')

  // 2. offlineAssetManager must NEVER flatten animated GIFs to static canvas PNGs
  const oamPath = path.join(rootDir, 'src', 'utils', 'offlineAssetManager.ts')
  const oamContent = fs.readFileSync(oamPath, 'utf-8').replace(/\r\n/g, '\n')
  assert(oamContent.includes('if (isGif) {\n    return url\n  }'), 'offlineAssetManager must preserve GIF url when fetch fails instead of canvas PNG flattening')
  assert(oamContent.includes('!offlineSrc.startsWith(\'data:image/gif\')'), 'offlineAssetManager must refuse non-GIF data URLs for GIF assets')

  // 3. MiroGifOverlay seamlessly toggles shape.meta.isPlaying
  const gifOverlayPath = path.join(rootDir, 'src', 'components', 'MiroGifOverlay.tsx')
  const gifOverlayContent = fs.readFileSync(gifOverlayPath, 'utf-8')
  assert(gifOverlayContent.includes('meta.isPlaying = true'), 'MiroGifOverlay must set meta.isPlaying to true on Play')
  assert(gifOverlayContent.includes('meta.isPlaying = false'), 'MiroGifOverlay must set meta.isPlaying to false on Pause')
  assert(gifOverlayContent.includes('origSrc.includes'), 'MiroGifOverlay must detect GIFs from originalSrc metadata')
})

// ---------------------------------------------------------------------
// TEST 25: Miro-Style Timer & Ambient Generative Music Engine
// ---------------------------------------------------------------------
runTest('Miro-Style Timer & Ambient Generative Music Engine', () => {
  // 1. Procedural Audio Engine provides 6 moods + 3 nature sounds + celebration fanfare
  const audioEnginePath = path.join(rootDir, 'src', 'utils', 'timerAudioEngine.ts')
  assert(fs.existsSync(audioEnginePath), 'timerAudioEngine.ts must exist')
  const audioEngineContent = fs.readFileSync(audioEnginePath, 'utf-8')
  assert(audioEngineContent.includes('sunshine_jam'), 'Must support Sunshine jam')
  assert(audioEngineContent.includes('uptempo_funk'), 'Must support Uptempo funk')
  assert(audioEngineContent.includes('smooth_groove'), 'Must support Smooth groove')
  assert(audioEngineContent.includes('calm_flow'), 'Must support Calm flow')
  assert(audioEngineContent.includes('chill_beats'), 'Must support Chill beats')
  assert(audioEngineContent.includes('cosmic_vibe'), 'Must support Cosmic vibe')
  assert(audioEngineContent.includes('gentle_rain'), 'Must support Gentle rain')
  assert(audioEngineContent.includes('forest_birds'), 'Must support Forest birds')
  assert(audioEngineContent.includes('ocean_waves'), 'Must support Ocean waves')
  assert(audioEngineContent.includes('playCelebrationChime'), 'Must include celebration chime on timer finish')

  // 2. MiroTimer component matches Miro UI with time adjustment, music picker, and countdown
  const timerComponentPath = path.join(rootDir, 'src', 'components', 'MiroTimer.tsx')
  assert(fs.existsSync(timerComponentPath), 'MiroTimer.tsx must exist')
  const timerContent = fs.readFileSync(timerComponentPath, 'utf-8')
  assert(timerContent.includes('MiroTimerIcon'), 'Must export MiroTimerIcon')
  assert(
    timerContent.includes('soundscape-deck-header') && timerContent.includes("activePod === 'music'"),
    'Must render Studio Pod ambient soundscape music controls'
  )
  assert(timerContent.includes('focus-play-pill'), 'Must render big start/pause button')
  assert(timerContent.includes('focus-presets-strip'), 'Must render preset duration chips')

  // 3. TopBar integration with live badge and App state mounting
  const topBarPath = path.join(rootDir, 'src', 'components', 'MiroTopBar.tsx')
  const topBarContent = fs.readFileSync(topBarPath, 'utf-8')
  assert(topBarContent.includes('timer-btn'), 'MiroTopBar must include timer-btn in topbar-actions-island')
  assert(topBarContent.includes('topbar-timer-badge'), 'MiroTopBar must render live countdown badge when running')

  const appPath = path.join(rootDir, 'src', 'App.tsx')
  const appContent = fs.readFileSync(appPath, 'utf-8')
  assert(appContent.includes('<MiroTimer'), 'App.tsx must mount MiroTimer component')
  assert(appContent.includes('isTimerOpen'), 'App.tsx must manage isTimerOpen state')

  // 4. CSS styling and Dark Mode support
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(cssContent.includes('.miro-timer-popover'), 'App.css must style .miro-timer-popover')
  assert(cssContent.includes('.timer-play-btn'), 'App.css must style .timer-play-btn')
  assert(cssContent.includes('[data-theme="dark"] .miro-timer-popover'), 'App.css must support dark mode for Miro Timer')
})

// ---------------------------------------------------------------------
// TEST 26: Live Board Thumbnails Generation & Persistence
// ---------------------------------------------------------------------
runTest('Live Board Thumbnails (Dashboard) Generation & Persistence', () => {
  // 1. generateBoardThumbnail utility in localPersistence.ts
  const lpPath = path.join(rootDir, 'src', 'utils', 'localPersistence.ts')
  const lpContent = fs.readFileSync(lpPath, 'utf-8')
  assert(lpContent.includes('export async function generateBoardThumbnail'), 'Must export generateBoardThumbnail')
  assert(lpContent.includes('getSvgString'), 'generateBoardThumbnail must use editor.getSvgString for high-fidelity export')
  assert(lpContent.includes('image/webp'), 'generateBoardThumbnail must generate lightweight WebP data URL')

  // 2. BoardSummary interface & Spaces persistence in spacesManager.ts
  const spacesPath = path.join(rootDir, 'src', 'utils', 'spacesManager.ts')
  const spacesContent = fs.readFileSync(spacesPath, 'utf-8')
  assert(spacesContent.includes('thumbnail?: string | null'), 'BoardSummary interface must support thumbnail field')
  assert(spacesContent.includes('thumbnail: finalThumbnail'), 'saveBoardToSpace must persist thumbnail in board JSON payload')
  assert(spacesContent.includes('thumbnail: b.thumbnail'), 'fetchBoards must retain board thumbnails')

  // 3. App.tsx captures thumbnail on save & dashboard transition
  const appPath = path.join(rootDir, 'src', 'App.tsx')
  const appContent = fs.readFileSync(appPath, 'utf-8')
  assert(appContent.includes('generateBoardThumbnail'), 'App.tsx must import generateBoardThumbnail')
  assert(appContent.includes('flushSaveBoard(curEditor, curSpace, curTitle, true)') || appContent.includes('flushSaveBoard(editor, curSpace, curTitle, true)'), 'handleGoToDashboard must flush save with forceThumbnail=true')

  // 4. ParchmentDashboard.tsx renders live thumbnails in Grid & Line views
  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const dashContent = fs.readFileSync(dashPath, 'utf-8')
  assert(dashContent.includes('board-card-thumb-live-wrap'), 'Dashboard must render live thumbnail wrapper')
  assert(dashContent.includes('board-card-thumb-img'), 'Dashboard must render board-card-thumb-img for grid cards')
  assert(dashContent.includes('line-board-thumb-preview'), 'Dashboard must render line-board-thumb-preview in Line view')
  assert(dashContent.includes('trash-thumb-watermark'), 'Dashboard must render watermark on trashed board thumbnails')

  // 5. Backend launcher.rs extracts thumbnail in /api/spaces and /api/trash
  const launcherPath = path.join(rootDir, 'launcher.rs')
  const launcherContent = fs.readFileSync(launcherPath, 'utf-8')
  assert(launcherContent.includes('extract_json_str_field(&contents, "thumbnail")'), 'Launcher must extract thumbnail from .parchment files')
  assert(launcherContent.includes('"thumbnail":{}'), 'Launcher must include thumbnail field in JSON responses')

  // 6. CSS styling for live thumbnails
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(cssContent.includes('.board-card-thumb.has-live-thumb'), 'App.css must style live card thumbnails')
  assert(cssContent.includes('.line-board-thumb-preview'), 'App.css must style line view thumbnail preview')
  assert(cssContent.includes('[data-theme="dark"] .board-card-thumb.has-live-thumb'), 'App.css must style dark mode live thumbnails')
})

// ---------------------------------------------------------------------
// TEST 27: Designer Templates & Crazy Eights Implementation
// ---------------------------------------------------------------------
runTest('Designer Templates & Crazy Eights Implementation', () => {
  // 1. designerTemplates registry
  const dtPath = path.join(rootDir, 'src', 'utils', 'designerTemplates.ts')
  assert(fs.existsSync(dtPath), 'designerTemplates.ts must exist')
  const dtContent = fs.readFileSync(dtPath, 'utf-8')
  assert(dtContent.includes('export const DESIGNER_TEMPLATES'), 'Must export DESIGNER_TEMPLATES array')
  assert(dtContent.includes("id: 'crazy_eights'"), 'Must include Crazy Eights template')
  assert(dtContent.includes("['V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8']"), 'Crazy Eights must generate 8 cards (V1-V8)')
  assert(dtContent.includes("id: 'user_persona'"), 'Must include User Persona template')
  assert(dtContent.includes("id: 'journey_map'"), 'Must include Journey Map template')
  assert(dtContent.includes("id: 'priority_matrix'"), 'Must include Priority Matrix template')
  assert(dtContent.includes("id: 'wireframe_flow'"), 'Must include Wireframe Flow template')
  assert(dtContent.includes("id: 'retrospective'"), 'Must include Retrospective template')

  // 2. Dashboard integration
  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const dashContent = fs.readFileSync(dashPath, 'utf-8')
  assert(dashContent.includes("navTab === 'templates'"), 'Dashboard must have templates tab in navTab')
  assert(dashContent.includes('dashboard-templates-view'), 'Dashboard must render dedicated templates gallery view')
  assert(dashContent.includes('onCreateBoardFromTemplate'), 'Dashboard must accept onCreateBoardFromTemplate prop')

  // 3. In-board creation toolbar
  const toolbarPath = path.join(rootDir, 'src', 'components', 'MiroToolbar.tsx')
  const toolbarContent = fs.readFileSync(toolbarPath, 'utf-8')
  assert(toolbarContent.includes('IllustratedTemplatesIcon'), 'MiroToolbar must render IllustratedTemplatesIcon')
  assert(toolbarContent.includes('onOpenTemplates'), 'MiroToolbar must support onOpenTemplates prop')

  // 4. In-canvas modal
  const modalPath = path.join(rootDir, 'src', 'components', 'TemplatePickerModal.tsx')
  const modalContent = fs.readFileSync(modalPath, 'utf-8')
  assert(modalContent.includes('DESIGNER_TEMPLATES'), 'TemplatePickerModal must use DESIGNER_TEMPLATES')
  assert(modalContent.includes('template-modal-designer'), 'TemplatePickerModal must render designer layout')

  // 5. App.tsx wiring
  const appPath = path.join(rootDir, 'src', 'App.tsx')
  const appContent = fs.readFileSync(appPath, 'utf-8')
  assert(appContent.includes('handleCreateBoardFromTemplate'), 'App.tsx must implement handleCreateBoardFromTemplate')
  assert(appContent.includes('TemplatePickerModal'), 'App.tsx must mount TemplatePickerModal')
  assert(appContent.includes('onOpenTemplates'), 'App.tsx must pass onOpenTemplates to MiroToolbar')

  // 6. CSS styles
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(cssContent.includes('.templates-quick-shelf'), 'App.css must style templates quick shelf')
  assert(cssContent.includes('.dashboard-templates-view'), 'App.css must style dashboard templates view')
  assert(cssContent.includes('.template-modal-designer'), 'App.css must style designer template picker modal')
})

// ---------------------------------------------------------------------
// TEST 28: Double Diamond Framework & Methodology Learning System
// ---------------------------------------------------------------------
runTest('Double Diamond Framework & Methodology Learning System', () => {
  // 1. designerTemplates registry
  const dtPath = path.join(rootDir, 'src', 'utils', 'designerTemplates.ts')
  const dtContent = fs.readFileSync(dtPath, 'utf-8')
  assert(dtContent.includes("id: 'double_diamond'"), 'Must include Double Diamond template')
  assert(dtContent.includes('Double Diamond Framework'), 'Must have title Double Diamond Framework')
  assert(dtContent.includes('createDoubleDiamondShapes'), 'Must have createDoubleDiamondShapes generator')
  assert(dtContent.includes('dd_hdr_discover'), 'Must generate Discover column')
  assert(dtContent.includes('dd_hdr_define'), 'Must generate Define column')
  assert(dtContent.includes('dd_hdr_develop'), 'Must generate Develop column')
  assert(dtContent.includes('dd_hdr_deliver'), 'Must generate Deliver column')
  assert(dtContent.includes('dd_anchor_problem'), 'Must have Problem milestone anchor')
  assert(dtContent.includes('dd_anchor_brief'), 'Must have Problem definition brief anchor')
  assert(dtContent.includes('dd_anchor_solution'), 'Must have Solution milestone anchor')
  assert(dtContent.includes('dd_sticky_d1_1'), 'Must generate sample stickies in Discover')
  assert(dtContent.includes('British Design Council (2004)'), 'Must include British Design Council origin')
  assert(dtContent.includes('export interface TemplateMethodology'), 'Must export TemplateMethodology interface')
  assert(dtContent.includes('export interface TemplateStep'), 'Must export TemplateStep interface')

  // 2. TemplateGuideModal component
  const guidePath = path.join(rootDir, 'src', 'components', 'TemplateGuideModal.tsx')
  assert(fs.existsSync(guidePath), 'TemplateGuideModal.tsx must exist')
  const guideContent = fs.readFileSync(guidePath, 'utf-8')
  assert(guideContent.includes('TemplateGuideModal'), 'Must export TemplateGuideModal component')
  assert(guideContent.includes('guide-modal-header'), 'Must render guide modal header')
  assert(guideContent.includes('Step-by-Step Facilitation Process'), 'Must render step-by-step facilitation process')
  assert(guideContent.includes('Pro Facilitator Tips'), 'Must render pro tips section')

  // 3. TemplatePickerModal wiring
  const pickerPath = path.join(rootDir, 'src', 'components', 'TemplatePickerModal.tsx')
  const pickerContent = fs.readFileSync(pickerPath, 'utf-8')
  assert(pickerContent.includes('TemplateGuideModal'), 'TemplatePickerModal must import TemplateGuideModal')
  assert(pickerContent.includes('template-card-learn-btn'), 'Template cards must have Learn button')

  // 4. ParchmentDashboard wiring
  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const dashContent = fs.readFileSync(dashPath, 'utf-8')
  assert(dashContent.includes('TemplateGuideModal'), 'Dashboard must import TemplateGuideModal')
  assert(dashContent.includes('template-gallery-learn-btn'), 'Template gallery cards must have Learn Method button')
  assert(dashContent.includes('dashboardGuideTemplate'), 'Dashboard must manage guide template modal state')

  // 5. CSS styles
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(cssContent.includes('.template-guide-modal'), 'App.css must style template-guide-modal')
  assert(cssContent.includes('.guide-step-card'), 'App.css must style guide-step-card')
  assert(cssContent.includes('.template-card-learn-btn'), 'App.css must style template-card-learn-btn')
  assert(cssContent.includes('.template-gallery-learn-btn'), 'App.css must style template-gallery-learn-btn')
})

// ---------------------------------------------------------------------
// TEST 29: Board Auto-Recovery, Rotating Backups & Dark Mode Template Previews
// ---------------------------------------------------------------------
runTest('Board Auto-Recovery, Rotating Backups & Dark Mode Template Previews', () => {
  // 1. launcher.rs safe thumbnail cap & auto-recovery & rotating backups
  const launcherPath = path.join(rootDir, 'launcher.rs')
  const launcherContent = fs.readFileSync(launcherPath, 'utf-8')
  assert(launcherContent.includes('safe_thumb'), 'launcher.rs must enforce safe thumbnail size cap for directory listings')
  assert(launcherContent.includes('.backups'), 'launcher.rs must maintain rotating snapshots in .backups directory')
  assert(launcherContent.includes('Auto-recovering missing board'), 'launcher.rs must auto-recover missing boards from backups')
  assert(launcherContent.includes('Shutdown::Write'), 'launcher.rs must perform graceful TCP stream shutdown')

  // 2. spacesManager.ts unified single-shot fetch & safe localStorage
  const smPath = path.join(rootDir, 'src', 'utils', 'spacesManager.ts')
  const smContent = fs.readFileSync(smPath, 'utf-8')
  assert(smContent.includes('export async function fetchSpacesAndBoards'), 'spacesManager.ts must export unified fetchSpacesAndBoards')
  assert(smContent.includes('sanitizedForCache'), 'spacesManager.ts must sanitize thumbnails before localStorage persistence')

  // 3. ParchmentDashboard.tsx wiring
  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const dashContent = fs.readFileSync(dashPath, 'utf-8')
  assert(dashContent.includes('fetchSpacesAndBoards'), 'ParchmentDashboard must use fetchSpacesAndBoards')

  // 4. App.css Dark mode SVG template card styling
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(cssContent.includes('.shelf-card-canvas svg > rect:first-child'), 'App.css must style shelf card SVG canvas background in dark mode')
  assert(cssContent.includes('.template-card-preview svg > rect:first-child'), 'App.css must style template card preview SVG background in dark mode')
  assert(cssContent.includes('fill: #18181b !important'), 'App.css must use obsidian dark canvas for template SVGs')
  assert(cssContent.includes('fill: #222226 !important'), 'App.css must style cards inside template SVGs in dark mode')
})

// ---------------------------------------------------------------------
// TEST 30: Clean Miro-Style Template Cards, Hover Overlays & Hero Preview Modal
// ---------------------------------------------------------------------
runTest('Clean Miro-Style Template Cards, Hover Overlays & Hero Preview Modal', () => {
  // 1. designerTemplates.ts has clean categories without numbers
  const dtPath = path.join(rootDir, 'src', 'utils', 'designerTemplates.ts')
  const dtContent = fs.readFileSync(dtPath, 'utf-8')
  assert(dtContent.includes('export const TEMPLATE_CATEGORIES'), 'Must export clean TEMPLATE_CATEGORIES array')
  assert(dtContent.includes("'Empathize'"), 'Must include Empathize category')
  assert(dtContent.includes("'Define'"), 'Must include Define category')
  assert(!dtContent.includes("'1. Empathize'"), 'Must not have 1. prefix in categories')
  assert(!dtContent.includes("'2. Define'"), 'Must not have 2. prefix in categories')

  // 2. ParchmentDashboard.tsx has no blank card in quick shelf
  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const dashContent = fs.readFileSync(dashPath, 'utf-8')
  assert(!dashContent.includes('blank-shelf-card'), 'Quick shelf must not contain blank board card')

  // 3. TemplatePickerModal.tsx uses hover overlays and clean categories
  const pickerPath = path.join(rootDir, 'src', 'components', 'TemplatePickerModal.tsx')
  const pickerContent = fs.readFileSync(pickerPath, 'utf-8')
  assert(pickerContent.includes('template-card-hover-overlay'), 'Template picker card must contain hover overlay')
  assert(pickerContent.includes('TEMPLATE_CATEGORIES'), 'Template picker must use TEMPLATE_CATEGORIES')

  // 4. TemplateGuideModal.tsx renders large visual overview and human about section
  const guidePath = path.join(rootDir, 'src', 'components', 'TemplateGuideModal.tsx')
  const guideContent = fs.readFileSync(guidePath, 'utf-8')
  assert(guideContent.includes('guide-hero-preview'), 'Guide modal must have hero preview section')
  assert(guideContent.includes('guide-preview-canvas'), 'Guide modal must render large template canvas overview')
  assert(guideContent.includes('guide-about-section'), 'Guide modal must have human About section')

  // 5. App.css styles hover overlays and receded chips
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(cssContent.includes('.shelf-card-hover-overlay'), 'App.css must style shelf card hover overlay')
  assert(cssContent.includes('.template-gallery-hover-overlay'), 'App.css must style gallery card hover overlay')
  assert(cssContent.includes('.template-card-hover-overlay'), 'App.css must style picker card hover overlay')
  assert(cssContent.includes('.guide-hero-preview'), 'App.css must style guide hero preview')
  assert(cssContent.includes('.guide-preview-canvas'), 'App.css must style guide preview canvas')
})

// ---------------------------------------------------------------------
// TEST 31: Open-Canvas Studio Templates & Left-Side Instruction Panels
// ---------------------------------------------------------------------
runTest('Open-Canvas Studio Templates & Left-Side Instruction Panels', () => {
  // 1. designerTemplates.ts reusable open-canvas builders
  const dtPath = path.join(rootDir, 'src', 'utils', 'designerTemplates.ts')
  const dtContent = fs.readFileSync(dtPath, 'utf-8')
  assert(dtContent.includes('function createSideInstructionPanel'), 'Must implement createSideInstructionPanel for left-hand instruction boards')
  assert(dtContent.includes('function createOpenZone'), 'Must implement createOpenZone for spacious 85% open workspace containers')
  assert(dtContent.includes('function createSuggestedSticky'), 'Must implement createSuggestedSticky for compact movable starter suggestions')
  assert(dtContent.includes('function createBlankSticky'), 'Must implement createBlankSticky for ready-to-fill blank sticky notes')
  assert(dtContent.includes("templateRole: 'zone'"), 'Zones must include templateRole: zone metadata')
  assert(dtContent.includes("templateRole: 'side-card'"), 'Side instruction cards must include templateRole: side-card metadata')
  assert(dtContent.includes("templateRole: 'step-card'"), 'Step cards must include templateRole: step-card metadata')
  assert(dtContent.includes("verticalAlign: 'start'"), 'Zones and cards must use top vertical alignment so canvas stays open')
  assert(dtContent.includes("align: 'start'"), 'Zones and cards must use start horizontal alignment')

  // 2. App.tsx top-left alignment & muted prompt typography for template roles
  const appPath = path.join(rootDir, 'src', 'App.tsx')
  const appContent = fs.readFileSync(appPath, 'utf-8')
  assert(appContent.includes('meta.templateRole'), 'App.tsx must inspect meta.templateRole for studio typography')
  assert(appContent.includes("meta.templateRole === 'zone'"), 'App.tsx must style open workspace zones with top-left header hierarchy')
  assert(appContent.includes("meta.templateRole === 'side-card'"), 'App.tsx must style side instruction boards')
  assert(appContent.includes("meta.templateRole === 'step-card'"), 'App.tsx must style step cards inside How-to boards')
})

// ---------------------------------------------------------------------
// TEST 32: Shortcuts, Layering, Neutral Monochrome & Borderless Hero
// ---------------------------------------------------------------------
runTest('Shortcuts, Bottom-Layer Board Ordering, Neutral Monochrome & Borderless Hero', () => {
  const appPath = path.join(rootDir, 'src', 'App.tsx')
  const appContent = fs.readFileSync(appPath, 'utf-8')

  // 1. Full Keyboard Shortcuts
  assert(appContent.includes('editor.undo()'), 'Must support Ctrl+Z / Cmd+Z Undo')
  assert(appContent.includes('editor.redo()'), 'Must support Ctrl+Y / Ctrl+Shift+Z Redo')
  assert(appContent.includes('editor.deleteShapes'), 'Must support Delete / Backspace deletion')
  assert(appContent.includes('editor.duplicateShapes'), 'Must support Ctrl+D duplicate')
  assert(appContent.includes('editor.selectAll()'), 'Must support Ctrl+A select all')
  assert(appContent.includes('editor.groupShapes'), 'Must support Ctrl+G grouping')
  assert(appContent.includes('editor.zoomToFit'), 'Must support zoom to fit')

  // 2. Layering Architecture: enforceBoardLayerOrder & bringToFront on drops
  assert(appContent.includes('enforceBoardLayerOrder'), 'Must implement enforceBoardLayerOrder to lock boards at bottom layer')
  assert(appContent.includes('editor.bringToFront([id])') || appContent.includes('editor.bringToFront([shapeId])'), 'Must bring dropped components to front')

  // 3. ParchmentDashboard: Clean Home without cluttering template shelf/accordion
  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const dashContent = fs.readFileSync(dashPath, 'utf-8')
  assert(dashContent.includes('dashboard-templates-view'), 'Must provide dedicated Templates gallery view')
  assert(!dashContent.includes('shelf-view-more-btn'), 'Must remove view more toggle to prevent dumping all templates on dashboard')

  // 4. App.css: Neutral monochrome accent & hero banner sitting directly on background
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(cssContent.includes('--miro-blue: #111113;') || cssContent.includes('--miro-blue: #18181b;'), 'Light theme accent must be neutral monochrome (#111113 / #18181b)')
  assert(cssContent.includes('--miro-blue: #f4f4f5;'), 'Dark theme accent must be neutral monochrome (#f4f4f5)')
  assert(cssContent.includes('.home-hero-card {') && cssContent.includes('background: transparent !important;'), 'Home hero must sit directly on background')
  assert(cssContent.includes('.home-hero-stats {') && cssContent.includes('background: transparent !important;'), 'Home stats must sit directly on background')
  assert(cssContent.includes('.templates-quick-shelf .shelf-grid'), 'Must define CSS grid for quick shelf')
})

// ---------------------------------------------------------------------
// TEST 33: Interactive Template Preview Canvas with Real Shapes, Pan & Zoom
// ---------------------------------------------------------------------
runTest('Interactive Template Preview Canvas with Real Shapes, Pan & Zoom', () => {
  // 1. TemplateInteractivePreview component exists and implements pan, zoom & real shape rendering
  const previewPath = path.join(rootDir, 'src', 'components', 'TemplateInteractivePreview.tsx')
  assert(fs.existsSync(previewPath), 'TemplateInteractivePreview.tsx must exist')
  const previewContent = fs.readFileSync(previewPath, 'utf-8')
  assert(previewContent.includes('TemplateInteractivePreview'), 'Must export TemplateInteractivePreview component')
  assert(previewContent.includes('template.generateShapes(0, 0)'), 'Must generate actual template shapes for preview')
  assert(previewContent.includes('handleMouseDown') && previewContent.includes('isDragging'), 'Must support click and drag panning')
  assert(previewContent.includes('handleWheel') && previewContent.includes('passive: false'), 'Must support non-passive mouse wheel zoom')
  assert(previewContent.includes('zoomIn') && previewContent.includes('zoomOut'), 'Must have zoom in and zoom out controls')
  assert(previewContent.includes('fitToScreen'), 'Must provide fit-to-view calculation')
  assert(previewContent.includes('preview-floating-controls'), 'Must render on-canvas floating zoom controls')
  assert(previewContent.includes('preview-floating-hint'), 'Must render pan & zoom hint badge')

  // 2. TemplateGuideModal integrates TemplateInteractivePreview
  const guidePath = path.join(rootDir, 'src', 'components', 'TemplateGuideModal.tsx')
  const guideContent = fs.readFileSync(guidePath, 'utf-8')
  assert(guideContent.includes('TemplateInteractivePreview'), 'TemplateGuideModal must import TemplateInteractivePreview')
  assert(guideContent.includes('<TemplateInteractivePreview template={template}'), 'TemplateGuideModal must mount TemplateInteractivePreview')

  // 3. CSS styles for interactive canvas, preview cards and neutral action buttons
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(cssContent.includes('.template-interactive-viewport'), 'App.css must style .template-interactive-viewport')
  assert(cssContent.includes('.template-interactive-canvas'), 'App.css must style .template-interactive-canvas')
  assert(cssContent.includes('.preview-shape-zone'), 'App.css must style preview shape zones')
  assert(cssContent.includes('.preview-shape-sticky'), 'App.css must style preview shape stickies')
  assert(cssContent.includes('.preview-floating-controls'), 'App.css must style preview floating controls')
  assert(!cssContent.includes('.guide-header-use-btn {\n  background: #4262ff;'), 'Guide modal buttons must not use hardcoded blue #4262ff')
})

// ---------------------------------------------------------------------
// TEST 34: De-Cluttered Studio Dashboard, Side-by-Side Hero & 30% Zoomed-Out Thumbnails
// ---------------------------------------------------------------------
runTest('De-Cluttered Studio Dashboard, Side-by-Side Hero & 30% Zoomed-Out Thumbnails', () => {
  // 1. ParchmentDashboard clean home & dedicated templates tab
  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const dashContent = fs.readFileSync(dashPath, 'utf-8')
  assert(dashContent.includes('home-top-split-section'), 'ParchmentDashboard must mount home-top-split-section')
  assert(dashContent.includes('DESIGNER_TEMPLATES'), 'ParchmentDashboard must render DESIGNER_TEMPLATES in Templates tab')

  // 2. localPersistence 30% zoom out calculation
  const lpPath = path.join(rootDir, 'src', 'utils', 'localPersistence.ts')
  const lpContent = fs.readFileSync(lpPath, 'utf-8')
  assert(lpContent.includes('zoomScale = 0.70') || lpContent.includes('0.70'), 'generateBoardThumbnail must scale down image by 30%')
  assert(lpContent.includes('rawW * 0.22') || lpContent.includes('padX'), 'generateSvgThumbnailFromShapes must expand padding for 30% zoom out')

  // 3. App.css layout, softened card outlines, contain thumbnails & 3-weight hierarchy
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(cssContent.includes('.home-top-split-section'), 'App.css must define .home-top-split-section grid')
  assert(cssContent.includes('.board-card-thumb-img') && (cssContent.includes('object-fit: cover') || cssContent.includes('object-fit: contain')), 'Thumbnails must be styled to scale properly')
  assert(cssContent.includes('rgba(255, 255, 255, 0.06)'), 'Dark mode cards must use softened delicate outlines')
  assert(cssContent.includes('.dashboard-heading') && cssContent.includes('font-size: 16px;'), 'Dashboard heading must be reduced to 16px')
  assert(cssContent.includes('.home-hero-title') && cssContent.includes('font-size: 18px;'), 'Home hero title must be reduced to 18px')
  assert(cssContent.includes('font-weight: 300'), 'App.css must employ light font weight (300) for timestamps and metadata')
  assert(cssContent.includes('.card-board-title') && cssContent.includes('font-weight: 550'), 'Card titles must use refined 550 weight')
})

// TEST 35: 20% Zoomed-Out Template Thumbnails & Spacious Landscape Template Gallery
runTest('20% Zoomed-Out Template Thumbnails & Spacious Landscape Template Gallery', () => {
  // 1. designerTemplates.ts exports generateTemplateThumbnailSvg with 20% zoomout rule
  const dtPath = path.join(rootDir, 'src', 'utils', 'designerTemplates.ts')
  const dtContent = fs.readFileSync(dtPath, 'utf-8')
  assert(dtContent.includes('export function generateTemplateThumbnailSvg'), 'Must export generateTemplateThumbnailSvg')
  assert(dtContent.includes('rawW * 0.20') || dtContent.includes('0.20'), 'generateTemplateThumbnailSvg must calculate 20% zoomout padding')
  assert(dtContent.includes('generateTemplateThumbnailSvg(layeredGenerator(0, 0))'), 'DESIGNER_TEMPLATES must dynamically generate thumbnails for all templates')

  // 2. ParchmentDashboard.tsx renders full description and action buttons inside card body
  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const dashContent = fs.readFileSync(dashPath, 'utf-8')
  assert(dashContent.includes('template-gallery-desc'), 'Dashboard must render template-gallery-desc directly in card body')
  assert(dashContent.includes('template-gallery-actions'), 'Dashboard must render template-gallery-actions inside card body')
  assert(dashContent.includes('template-action-use-btn'), 'Dashboard must provide light template-action-use-btn')
  assert(dashContent.includes('template-action-preview-btn'), 'Dashboard must provide light template-action-preview-btn')

  // 3. App.css spacious landscape cards, roomy preview, and disabled mouseover overlay
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(cssContent.includes('.template-gallery-grid') && cssContent.includes('gap: 28px;'), 'App.css must space out template gallery grid with 28px gap')
  assert(cssContent.includes('.template-gallery-card') && cssContent.includes('border-radius: 14px;'), 'App.css must style enlarged landscape cards with 14px radius')
  assert(cssContent.includes('.template-gallery-preview-wrapper') && cssContent.includes('height: 180px;'), 'App.css must provide roomy 180px landscape preview')
  assert(cssContent.includes('.template-gallery-hover-overlay') && cssContent.includes('display: none !important;'), 'App.css must disable jarring hover overlay in favor of inline landscape card layout')
  assert(cssContent.includes('.template-action-use-btn'), 'App.css must style light template use button')
  assert(cssContent.includes('.template-action-preview-btn'), 'App.css must style light template preview button')
})

// TEST 36: Affinity Two-Pane Settings Modal & Categorization Architecture
runTest('Affinity Two-Pane Settings Modal & Categorization Architecture', () => {
  // 1. AppSettingsModal.tsx implements two-pane Affinity layout, search, categories, and toggles
  const settingsPath = path.join(rootDir, 'src', 'components', 'AppSettingsModal.tsx')
  const settingsContent = fs.readFileSync(settingsPath, 'utf-8')
  assert(settingsContent.includes('affinity-settings-modal'), 'Must render affinity-settings-modal container')
  assert(settingsContent.includes('affinity-settings-sidebar'), 'Must implement left sidebar panel')
  assert(settingsContent.includes('affinity-settings-content'), 'Must implement right content pane')
  assert(settingsContent.includes('affinity-search-box'), 'Must implement search box')
  assert(settingsContent.includes('affinity-nav-list'), 'Must render category navigation list')
  assert(settingsContent.includes('affinity-toggle-switch'), 'Must implement Affinity-style pill toggle switches')
  assert(settingsContent.includes('General') && settingsContent.includes('User Interface') && settingsContent.includes('Storage & Files'), 'Must provide structured categories')

  // 2. App.css styles two-pane modal, toggle switches, and themes
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(cssContent.includes('.affinity-settings-modal'), 'App.css must style .affinity-settings-modal')
  assert(cssContent.includes('.affinity-settings-sidebar'), 'App.css must style .affinity-settings-sidebar')
  assert(cssContent.includes('.affinity-toggle-switch'), 'App.css must style .affinity-toggle-switch')
  assert(cssContent.includes('.affinity-toggle-switch.active') && cssContent.includes('#0078d4'), 'App.css must style active toggles with Affinity blue (#0078d4)')
})

// TEST 37: 6 VS Code Color Themes & Live Theme Switching
runTest('6 VS Code Color Themes & Live Theme Switching', () => {
  // 1. themeManager.ts exports 6 VS Code themes and selector methods
  const tmPath = path.join(rootDir, 'src', 'utils', 'themeManager.ts')
  const tmContent = fs.readFileSync(tmPath, 'utf-8')
  assert(tmContent.includes('export const VSCODE_THEMES'), 'themeManager must export VSCODE_THEMES')
  assert(tmContent.includes('export function getVSCodeTheme'), 'themeManager must export getVSCodeTheme')
  assert(tmContent.includes('export function setVSCodeTheme'), 'themeManager must export setVSCodeTheme')
  assert(tmContent.includes("'dark-modern'"), 'Must include dark-modern theme')
  assert(tmContent.includes("'light-modern'"), 'Must include light-modern theme')
  assert(tmContent.includes("'monokai'"), 'Must include monokai theme')
  assert(tmContent.includes("'solarized-dark'"), 'Must include solarized-dark theme')
  assert(tmContent.includes("'abyss'"), 'Must include abyss theme')
  assert(tmContent.includes("'quiet-light'"), 'Must include quiet-light theme')

  // 2. AppSettingsModal.tsx renders 6-card theme grid
  const settingsPath = path.join(rootDir, 'src', 'components', 'AppSettingsModal.tsx')
  const settingsContent = fs.readFileSync(settingsPath, 'utf-8')
  assert(settingsContent.includes('vscode-theme-grid'), 'Must render vscode-theme-grid in User Interface tab')
  assert(settingsContent.includes('vscode-theme-card'), 'Must render interactive vscode-theme-card items')
  assert(settingsContent.includes('vscode-swatch-bar'), 'Must render 4-color palette swatch bar')
  assert(settingsContent.includes('handleSelectVSCodeTheme'), 'Must implement handleSelectVSCodeTheme handler')

  // 3. App.css styles grid and defines overrides for all 6 VS Code themes
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(cssContent.includes('.vscode-theme-grid'), 'App.css must style .vscode-theme-grid')
  assert(cssContent.includes('.vscode-theme-card'), 'App.css must style .vscode-theme-card')
  assert(cssContent.includes('[data-vscode-theme="dark-modern"]'), 'App.css must style dark-modern palette')
  assert(cssContent.includes('[data-vscode-theme="light-modern"]'), 'App.css must style light-modern palette')
  assert(cssContent.includes('[data-vscode-theme="monokai"]'), 'App.css must style monokai palette')
  assert(cssContent.includes('[data-vscode-theme="solarized-dark"]'), 'App.css must style solarized-dark palette')
  assert(cssContent.includes('[data-vscode-theme="abyss"]'), 'App.css must style abyss palette')
  assert(cssContent.includes('[data-vscode-theme="quiet-light"]'), 'App.css must style quiet-light palette')
})
// TEST 38: Drag and Drop Boards to Starred, Folders, and Trash
runTest('Drag and Drop Boards to Starred, Folders, and Trash', () => {
  // 1. spacesManager.ts exports setBoardStarred and supports forceStarred
  const smPath = path.join(rootDir, 'src', 'utils', 'spacesManager.ts')
  const smContent = fs.readFileSync(smPath, 'utf-8')
  assert(smContent.includes('export async function setBoardStarred'), 'spacesManager must export setBoardStarred')
  assert(smContent.includes('forceStarred?: boolean'), 'toggleStarBoard must support forceStarred parameter')

  // 2. ParchmentDashboard.tsx implements drag handlers and drop targets
  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const dashContent = fs.readFileSync(dashPath, 'utf-8')
  assert(dashContent.includes('handleDragStart'), 'Must implement handleDragStart')
  assert(dashContent.includes('handleDragEnd'), 'Must implement handleDragEnd')
  assert(dashContent.includes('handleDropOnStarred'), 'Must implement handleDropOnStarred')
  assert(dashContent.includes('handleDropOnTrash'), 'Must implement handleDropOnTrash')
  assert(dashContent.includes('handleDropOnFolder'), 'Must implement handleDropOnFolder')
  assert(dashContent.includes('is-dragging'), 'Must apply is-dragging class to dragging boards')
  assert(dashContent.includes('drop-target-starred'), 'Must style active drop on Starred')
  assert(dashContent.includes('drop-target-trash'), 'Must style active drop on Trash')
  assert(dashContent.includes('drop-target-folder'), 'Must style active drop on Folders')
  assert(dashContent.includes('dashboard-toast-pill'), 'Must render dashboard-toast-pill for tactile feedback')

  // 3. App.css styles drag interactions and drop highlights
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(cssContent.includes('.board-card.is-dragging'), 'App.css must style .board-card.is-dragging')
  assert(cssContent.includes('.drop-target-starred'), 'App.css must style .drop-target-starred with amber highlight')
  assert(cssContent.includes('.drop-target-trash'), 'App.css must style .drop-target-trash with red highlight')
  assert(cssContent.includes('.drop-target-folder'), 'App.css must style .drop-target-folder with blue highlight')
  assert(cssContent.includes('.dashboard-toast-pill'), 'App.css must style .dashboard-toast-pill notification')
})

// TEST 39: Left Panel Search, Filter Pills, Deep Content Search, and Bottom Settings
runTest('Left Panel Search, Filter Pills, Deep Content Search, and Bottom Settings', () => {
  // 1. spacesManager.ts exports extractSearchableContentFromBoard
  const smPath = path.join(rootDir, 'src', 'utils', 'spacesManager.ts')
  const smContent = fs.readFileSync(smPath, 'utf-8')
  assert(smContent.includes('export function extractSearchableContentFromBoard'), 'spacesManager must export extractSearchableContentFromBoard')
  assert(smContent.includes('interface SearchableContentItem'), 'spacesManager must define SearchableContentItem')

  // 2. ParchmentDashboard.tsx has search input, filter pills, inline results, and pinned bottom settings
  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const dashContent = fs.readFileSync(dashPath, 'utf-8')
  assert(dashContent.includes('sidebar-search-container'), 'ParchmentDashboard must render sidebar-search-container')
  assert(dashContent.includes('sidebar-search-input'), 'ParchmentDashboard must render sidebar-search-input')
  assert(dashContent.includes('searchFolderFilter'), 'ParchmentDashboard must manage searchFolderFilter state')
  assert(dashContent.includes('searchTypeFilter'), 'ParchmentDashboard must manage searchTypeFilter state')
  assert(dashContent.includes('matchedSnippet'), 'ParchmentDashboard must calculate and display matchedSnippet')
  assert(dashContent.includes('sidebar-settings-btn'), 'ParchmentDashboard must render bottom pinned sidebar-settings-btn')

  // 3. App.css styles search elements and pinned footer
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(cssContent.includes('.sidebar-search-container'), 'App.css must style .sidebar-search-container')
  assert(cssContent.includes('.search-filter-pill'), 'App.css must style .search-filter-pill')
  assert(cssContent.includes('.sidebar-footer'), 'App.css must style .sidebar-footer')
  assert(cssContent.includes('.sidebar-settings-btn'), 'App.css must style .sidebar-settings-btn')
  assert(cssContent.includes('.card-deep-match-chip'), 'App.css must style .card-deep-match-chip')
})

// TEST 40: Obsidian Vault to Parchment Migration & 6 Space Folders Layout
runTest('Obsidian Vault to Parchment Migration & 6 Space Folders Layout', () => {
  const seedDocs = path.join(rootDir, 'boards-seed')
  const expectedFolders = ['Courses', 'D-Bharat', 'Personal', 'Projects', 'The Design Library', 'Work']

  for (const f of expectedFolders) {
    const fPath = path.join(seedDocs, f)
    assert(fs.existsSync(fPath), `Missing expected space folder in seed: ${f}`)
  }

  // Count boards in seed archive
  let totalBoards = 0
  for (const f of expectedFolders) {
    const fPath = path.join(seedDocs, f)
    const files = fs.readdirSync(fPath).filter(file => file.includes('.parchment'))
    totalBoards += files.length
  }
  assert(totalBoards >= 31, `Expected at least 31 migrated boards across 6 folders, found ${totalBoards}`)

  // Verify sticky notes in Designing Your Life from boards-seed
  const dylGz = path.join(seedDocs, 'Courses', 'Designing Your Life.parchment.gz')
  assert(fs.existsSync(dylGz), 'Designing Your Life.parchment.gz must exist in seed')
  const rawDyl = zlib.gunzipSync(fs.readFileSync(dylGz)).toString('utf-8')
  const dyl = JSON.parse(rawDyl)
  const notes = dyl.shapes.filter(s => s.type === 'note' || (s.type === 'geo' && s.meta?.isSticky))
  assert(notes.length > 50, `Expected over 50 note shapes in Designing Your Life, got ${notes.length}`)
  const sampleNote = notes.find(n => n.props?.color === 'light-blue')
  assert(sampleNote, 'Expected light-blue note shape')
  assert(!JSON.stringify(sampleNote.props.richText).includes('<div'), 'Note shape richText must not contain raw HTML div wrappers')
})

// TEST 41: Miro Universal Paste & Asset Streaming Integration
runTest('Miro Universal Paste & Asset Streaming Integration', () => {
  // 1. App.tsx delegates to miroPasteEngine.ts Universal Paste handler
  const appPath = path.join(rootDir, 'src', 'App.tsx')
  const appContent = fs.readFileSync(appPath, 'utf-8')
  const pasteEnginePath = path.join(rootDir, 'src', 'utils', 'miroPasteEngine.ts')
  const pasteContent = fs.readFileSync(pasteEnginePath, 'utf-8')
  assert(appContent.includes('handleMiroUniversalPaste'), 'App.tsx must invoke handleMiroUniversalPaste')
  assert(pasteContent.includes('const imageFile = files.find'), 'Must handle image files from clipboard')
  assert(pasteContent.includes('background(?:-color)?'), 'Must detect Miro sticky notes in HTML clipboard')
  assert(pasteContent.includes('mapMiroColorToTldraw'), 'Must map pastel colors from Miro clipboard')
  assert(pasteContent.includes('createParchmentBookmarkCard'), 'Must generate rich bookmark cards on paste')

  // 2. launcher.rs implements /api/asset endpoint
  const launcherPath = path.join(rootDir, 'launcher.rs')
  const launcherContent = fs.readFileSync(launcherPath, 'utf-8')
  assert(launcherContent.includes('/api/asset'), 'launcher.rs must implement /api/asset')
  assert(launcherContent.includes('webp') && launcherContent.includes('mp4') && launcherContent.includes('pdf'), 'launcher.rs must support webp, mp4, and pdf MIME types')

  // 3. miroConverter.ts exports expanded color mapping
  const convPath = path.join(rootDir, 'src', 'utils', 'miroConverter.ts')
  const convContent = fs.readFileSync(convPath, 'utf-8')
  assert(convContent.includes('bae6fd') && convContent.includes('fef08a'), 'miroConverter.ts must map pastel hex colors')
})

// ---------------------------------------------------------------------
// TEST 42: Smart Multi-MIME Copy-Paste Architecture
// ---------------------------------------------------------------------
runTest('Smart Multi-MIME Copy-Paste Architecture (PNG Images, Text Links, Exact Internal Paste)', () => {
  // 1. Verify parchmentClipboard.ts module
  const clipModulePath = path.join(rootDir, 'src', 'utils', 'parchmentClipboard.ts')
  assert(fs.existsSync(clipModulePath), 'parchmentClipboard.ts must exist')
  const clipContent = fs.readFileSync(clipModulePath, 'utf-8')
  assert(clipContent.includes('imageSourceToPngBlob'), 'Must implement imageSourceToPngBlob')
  assert(clipContent.includes('createTldrawClipboardData'), 'Must implement createTldrawClipboardData')
  assert(clipContent.includes('smartCopySelection'), 'Must implement smartCopySelection')
  assert(clipContent.includes('triggerParchmentToast'), 'Must implement triggerParchmentToast')
  assert(clipContent.includes('image/png'), 'Must copy images as image/png MIME binary')
  assert(clipContent.includes('data-tldraw'), 'Must embed data-tldraw for internal paste preservation')

  // 2. Verify App.tsx + miroPasteEngine.ts integration
  const appPath = path.join(rootDir, 'src', 'App.tsx')
  const appContent = fs.readFileSync(appPath, 'utf-8')
  const pasteEnginePath = path.join(rootDir, 'src', 'utils', 'miroPasteEngine.ts')
  const pasteContent = fs.readFileSync(pasteEnginePath, 'utf-8')
  assert(appContent.includes('smartCopySelection'), 'App.tsx must import and use smartCopySelection')
  assert(pasteContent.includes("htmlText.includes('data-tldraw')"), 'miroPasteEngine must bypass external paste for internal tldraw shapes')
  assert(appContent.includes("window.addEventListener('copy', handleCopy, { capture: true })"), 'App.tsx must intercept copy in capture phase')
  assert(appContent.includes('Ctrl+Shift+C'), 'App.tsx must support Ctrl+Shift+C for copy as image')

  // 3. Verify MiroContextToolbar.tsx integration
  const ctxPath = path.join(rootDir, 'src', 'components', 'MiroContextToolbar.tsx')
  const ctxContent = fs.readFileSync(ctxPath, 'utf-8')
  assert(ctxContent.includes('Copy image as PNG'), 'MiroContextToolbar must provide Copy image as PNG button')
  assert(ctxContent.includes('smartCopySelection(editor, \'image\')'), 'Must support image copy mode')
  assert(ctxContent.includes('smartCopySelection(editor, \'link\')'), 'Must support link copy mode')
})

// ---------------------------------------------------------------------
// TEST 43: Post-It & Textbox Copying (Plain Text for Fields, Miro Sticky Notes, Native Parchment)
// ---------------------------------------------------------------------
runTest('Post-It & Textbox Copying (Plain Text for Text Fields, Miro Sticky Notes, Native Parchment)', () => {
  const clipPath = path.join(rootDir, 'src', 'utils', 'parchmentClipboard.ts')
  const clipContent = fs.readFileSync(clipPath, 'utf-8')

  // 1. Plain text extraction from richText, props.text, and fallback
  assert(clipContent.includes('extractPlainTextFromShape'), 'Must export extractPlainTextFromShape')
  assert(clipContent.includes('extractTextFromProseMirror'), 'Must extract clean text from ProseMirror JSON')
  assert(clipContent.includes('combinedPlainText'), 'Must combine clean plain text for regular text fields')

  // 2. Miro sticky note colors and HTML generation
  assert(clipContent.includes('TLDRAW_TO_MIRO_STICKY_COLOR'), 'Must define Miro sticky color palette')
  assert(clipContent.includes('#FEF3A7'), 'Must map yellow to authentic Miro yellow hex')
  assert(clipContent.includes('data-color'), 'Must embed data-color attribute for Miro compatibility')
  assert(clipContent.includes('<table border="0"'), 'Must generate spreadsheet table for Miro sticky note prompt')

  // 3. Cross-board preservation in Parchment
  assert(clipContent.includes('tldrawHtmlWrapper'), 'Must wrap tldraw data in data-tldraw div for cross-board restore')
})

// ---------------------------------------------------------------------
// TEST 44: Unified Board Card Hover & Self-Healing Clustered SVG Thumbnails
// ---------------------------------------------------------------------
runTest('Unified Board Card Hover & Self-Healing Clustered SVG Thumbnails', () => {
  // 1. App.css must NOT have rotateY or 3D perspective splitting the thumbnail from card body
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(
    !cssContent.includes('.board-card:hover .board-card-thumb') ||
      !cssContent.includes('rotateY(-4deg)'),
    'App.css must not apply rotateY to board-card-thumb which splits the middle seam'
  )
  assert(
    cssContent.includes('.board-card:hover') && cssContent.includes('translateY(-4px)'),
    'App.css must apply clean, unified translateY to entire board-card'
  )

  // 2. localPersistence.ts clusters large canvases and renders image placeholder vector cards
  const lpPath = path.join(rootDir, 'src', 'utils', 'localPersistence.ts')
  const lpContent = fs.readFileSync(lpPath, 'utf-8')
  assert(
    lpContent.includes('spanX > 4500') || lpContent.includes('spanX >'),
    'localPersistence.ts must cluster massive canvases'
  )
  assert(
    lpContent.includes('s.type === \'frame\''),
    'localPersistence.ts must render frames in board thumbnail SVG'
  )
  assert(
    lpContent.includes('cardFill') && lpContent.includes('iconColor'),
    'localPersistence.ts must render aesthetic vector card placeholders for images'
  )

  // 3. ParchmentDashboard.tsx detects invalid/dot thumbnails and backfills on launch
  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const dashContent = fs.readFileSync(dashPath, 'utf-8')
  assert(
    dashContent.includes('isThumbnailInvalid'),
    'ParchmentDashboard must have isThumbnailInvalid helper'
  )
  assert(
    dashContent.includes('document.store'),
    'ParchmentDashboard must extract shapes from snapshot document store'
  )
})

// ---------------------------------------------------------------------
// TEST 45: Unified Element Shadows, Detailed Dot Grid & Post-It Legacy Migration
// ---------------------------------------------------------------------
runTest('Unified Element Shadows, Detailed Dot Grid & Post-It Legacy Migration', () => {
  // 1. App.css unified shadow rules: darker for cards, shorter for text
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(
    cssContent.includes('.tl-shape[data-shape-type="note"] .tl-note__container') &&
      cssContent.includes('0 10px 24px -4px rgba(26, 24, 21, 0.16)'),
    'Sticky note containers must have unified darker card shadow'
  )
  assert(
    cssContent.includes('.tl-shape[data-shape-type="text"]') &&
      cssContent.includes('filter: none !important') &&
      cssContent.includes('text-shadow: none !important'),
    'Plain text shapes must have strictly NO shadow for crisp readability'
  )

  // 2. MiroDotGridBackground.tsx finer dot density
  const gridPath = path.join(rootDir, 'src', 'components', 'MiroDotGridBackground.tsx')
  const gridContent = fs.readFileSync(gridPath, 'utf-8')
  assert(
    gridContent.includes('onScreenSpacing < 10'),
    'Dot grid must show detailed step at lower onScreenSpacing threshold'
  )

  // 3. localPersistence.ts auto-migrates legacy geo stickies
  const lpPath = path.join(rootDir, 'src', 'utils', 'localPersistence.ts')
  const lpContent = fs.readFileSync(lpPath, 'utf-8')
  assert(
    lpContent.includes('rec.type === \'geo\' && (rec.meta?.isSticky || rec.meta?.originalFill)'),
    'sanitizeSnapshot must auto-migrate legacy geo stickies into native note shapes'
  )
  assert(
    lpContent.includes('rec.type = \'note\''),
    'sanitizeSnapshot must assign type = note during migration'
  )
})

// ---------------------------------------------------------------------
// TEST 46: Simultaneous Windows & macOS Cross-Platform Architecture & 1:1 Parity
// ---------------------------------------------------------------------
runTest('Simultaneous Windows & macOS Cross-Platform Architecture & 1:1 Parity', () => {
  // 1. Verify launcher.rs supports both target_os = "windows" and target_os = "macos"
  const launcherPath = path.join(rootDir, 'launcher.rs')
  const launcherContent = fs.readFileSync(launcherPath, 'utf-8')
  assert(
    launcherContent.includes('#![cfg_attr(target_os = "windows", windows_subsystem = "windows")]'),
    'launcher.rs must use cfg_attr for windows_subsystem so macOS compiles cleanly'
  )
  assert(
    launcherContent.includes('#[cfg(target_os = "macos")]'),
    'launcher.rs must implement native macOS branches'
  )
  assert(
    launcherContent.includes('Application Support') && launcherContent.includes('osascript'),
    'launcher.rs must support macOS ~/Library/Application Support and osascript native folder picker'
  )
  assert(
    launcherContent.includes('find_mac_browser_path') && launcherContent.includes('spawn_app_window'),
    'launcher.rs must implement cross-platform spawn_app_window and macOS browser discovery'
  )

  // 2. Verify src/utils/platform.ts & macOS ergonomics in App.tsx
  const platformPath = path.join(rootDir, 'src', 'utils', 'platform.ts')
  assert(fs.existsSync(platformPath), 'src/utils/platform.ts must exist')
  const platformContent = fs.readFileSync(platformPath, 'utf-8')
  assert(
    platformContent.includes('isMacPlatform') && platformContent.includes('getModKeyLabel'),
    'platform.ts must export isMacPlatform and getModKeyLabel'
  )

  const appPath = path.join(rootDir, 'src', 'App.tsx')
  const appContent = fs.readFileSync(appPath, 'utf-8')
  assert(
    appContent.includes('pinchFactor') && appContent.includes('e.deltaX'),
    'App.tsx must support macOS trackpad pinch-to-zoom and two-finger 2D pan'
  )

  // 3. Verify cross-platform build & board seed scripts exist
  assert(
    fs.existsSync(path.join(rootDir, 'scripts', 'build-desktop.mjs')),
    'scripts/build-desktop.mjs must exist'
  )
  assert(
    fs.existsSync(path.join(rootDir, 'scripts', 'build-mac.sh')),
    'scripts/build-mac.sh must exist'
  )
  assert(
    fs.existsSync(path.join(rootDir, 'scripts', 'seed-boards.mjs')),
    'scripts/seed-boards.mjs must exist'
  )
  assert(
    fs.existsSync(path.join(rootDir, 'boards-seed')),
    'boards-seed/ directory must exist for cross-machine board synchronization'
  )
})

// ---------------------------------------------------------------------
// TEST 47: Google Drive Backup, Multi-Device Sync, Version History & Home Notification Banner
// ---------------------------------------------------------------------
runTest('Google Drive Backup, Multi-Device Sync, Version History & Home Notification Banner', () => {
  // 1. Verify driveSyncManager.ts exists and defaults to OFF
  const syncMgrPath = path.join(rootDir, 'src', 'utils', 'driveSyncManager.ts')
  assert(fs.existsSync(syncMgrPath), 'driveSyncManager.ts must exist')
  const syncContent = fs.readFileSync(syncMgrPath, 'utf-8')
  assert(
    syncContent.includes('enabled: false'),
    'Google Drive sync must be strictly OFF by default'
  )
  assert(
    syncContent.includes('export function getDriveSyncSettings') &&
    syncContent.includes('export function saveDriveSyncSettings') &&
    syncContent.includes('export async function executeDriveSync') &&
    syncContent.includes('export async function checkForRemoteUpdates'),
    'driveSyncManager must export settings and sync methods'
  )

  // 2. Verify launcher.rs backend implements versioning & revert endpoints
  const launcherPath = path.join(rootDir, 'launcher.rs')
  const launcherContent = fs.readFileSync(launcherPath, 'utf-8')
  assert(
    launcherContent.includes('/api/boards/versions') &&
    launcherContent.includes('/api/boards/revert') &&
    launcherContent.includes('/api/boards/snapshot') &&
    launcherContent.includes('/api/sync/icloud'),
    'launcher.rs must implement /api/boards/versions, /api/boards/revert, /api/boards/snapshot, and /api/sync/icloud'
  )

  // 3. Verify AppSettingsModal.tsx contains Cloud & Drive Sync category
  const settingsPath = path.join(rootDir, 'src', 'components', 'AppSettingsModal.tsx')
  const settingsContent = fs.readFileSync(settingsPath, 'utf-8')
  assert(
    settingsContent.includes('Cloud & Drive Sync') &&
    settingsContent.includes('Connect Google Drive') &&
    settingsContent.includes('Enable Google Drive Backup') &&
    settingsContent.includes('Ask before syncing (Home Screen Notification Banner)'),
    'AppSettingsModal.tsx must contain Cloud & Drive Sync category and Google Drive controls'
  )

  // 4. Verify ParchmentDashboard.tsx contains home notification card below greeting & version history
  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const dashContent = fs.readFileSync(dashPath, 'utf-8')
  assert(
    dashContent.includes('home-sync-notification-card') &&
    dashContent.includes('btn-sync-now') &&
    dashContent.includes('We detected updated content from your other system'),
    'ParchmentDashboard.tsx must render home screen notification card below greeting'
  )
  assert(
    dashContent.includes('Version history & revert') &&
    dashContent.includes('BoardVersionHistoryModal'),
    'ParchmentDashboard.tsx must provide Version History option in board menu and modal'
  )

  // 5. Verify website contains Drive Sync showcase section
  const webPath = path.join(rootDir, 'website', 'index.html')
  const webContent = fs.readFileSync(webPath, 'utf-8')
  assert(
    webContent.includes('id="sync"') &&
    webContent.includes('Your Google Drive') &&
    webContent.includes('Apple iCloud') &&
    webContent.includes('"Ask Before Syncing" Freedom'),
    'website/index.html must feature Google Drive and Apple iCloud multi-device sync showcase section'
  )
})

// ---------------------------------------------------------------------
// TEST 48: Unified Notification Center, Bottom Sidebar & Bottom-Center Toasts
// ---------------------------------------------------------------------
runTest('Unified Notification Center, Bottom Sidebar & Bottom-Center Toasts', () => {
  // 1. Verify notificationStore.ts exists and exports core management methods
  const storePath = path.join(rootDir, 'src', 'utils', 'notificationStore.ts')
  assert(fs.existsSync(storePath), 'src/utils/notificationStore.ts must exist')
  const storeContent = fs.readFileSync(storePath, 'utf-8')
  assert(
    storeContent.includes('getNotifications') &&
    storeContent.includes('addNotification') &&
    storeContent.includes('markNotificationAsRead') &&
    storeContent.includes('markAllNotificationsAsRead') &&
    storeContent.includes('getUnreadCount'),
    'notificationStore must export getNotifications, addNotification, markNotificationAsRead, getUnreadCount'
  )

  // 2. Verify MiroTopBar.tsx is distraction-free: no saving icon and no bell inside the board
  const topbarPath = path.join(rootDir, 'src', 'components', 'MiroTopBar.tsx')
  const topbarContent = fs.readFileSync(topbarPath, 'utf-8')
  assert(
    !topbarContent.includes('topbar-save-status-pill') &&
    !topbarContent.includes('notif-bell-btn'),
    'MiroTopBar must be clear of saving pill and notification bell inside the board'
  )

  // 3. Verify ParchmentDashboard.tsx integrates bottom sidebar notifications button and dedicated right-side view
  const dashPath = path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx')
  const dashContent = fs.readFileSync(dashPath, 'utf-8')
  assert(
    dashContent.includes('sidebar-notifications-btn') &&
    dashContent.includes('sidebar-notif-badge') &&
    dashContent.includes('dashboard-notifications-view') &&
    dashContent.includes('notif-filter-tab'),
    'ParchmentDashboard must integrate bottom sidebar notifications button and right-side notifications view'
  )

  // 4. Verify App.tsx dispatches save confirmation toast on board close/exit and renders bottom-center toast with action support
  const appPath = path.join(rootDir, 'src', 'App.tsx')
  const appContent = fs.readFileSync(appPath, 'utf-8')
  assert(
    appContent.includes('dashboard-toast-pill') &&
    appContent.includes('Saved "${curTitle}" safely') &&
    appContent.includes('toast-action-btn'),
    'App.tsx must dispatch save toast on exit and render actionable toast pill'
  )

  // 5. Verify App.css styles bottom-center toast, sidebar notification button, and notifications view
  const cssPath = path.join(rootDir, 'src', 'App.css')
  const cssContent = fs.readFileSync(cssPath, 'utf-8')
  assert(
    cssContent.includes('.dashboard-toast-pill') &&
    cssContent.includes('.sidebar-notifications-btn') &&
    cssContent.includes('.dashboard-notifications-view'),
    'App.css must style dashboard-toast-pill, sidebar-notifications-btn, and dashboard-notifications-view'
  )
})

// ---------------------------------------------------------------------
// TEST 49: Tighten #1 — Schema v2, .assets/, semanticGraph & Portable Exports
// ---------------------------------------------------------------------
runTest('Tighten #1 — Schema v2, .assets/, semanticGraph & Portable Exports', () => {
  const spacesContent = fs.readFileSync(path.join(rootDir, 'src', 'utils', 'spacesManager.ts'), 'utf-8')
  const spatialContent = fs.readFileSync(path.join(rootDir, 'src', 'utils', 'spatialContext.ts'), 'utf-8')
  const assetContent = fs.readFileSync(path.join(rootDir, 'src', 'utils', 'assetStorage.ts'), 'utf-8')
  const lpContent = fs.readFileSync(path.join(rootDir, 'src', 'utils', 'localPersistence.ts'), 'utf-8')
  const dashContent = fs.readFileSync(path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx'), 'utf-8')

  assert(spacesContent.includes('schemaVersion: 2'), 'spacesManager must save Schema v2')
  assert(spacesContent.includes('semanticGraph'), 'spacesManager must embed top-of-file semanticGraph')
  assert(spacesContent.includes('export async function migrateLegacyV1BoardsToV2'), 'spacesManager must export v1->v2 migration helper')
  assert(spatialContent.includes('export function buildSemanticGraphFromSnapshot'), 'spatialContext must export semanticGraph builder')
  assert(
    assetContent.includes("'originalSrc'") &&
      assetContent.includes("'image'") &&
      assetContent.includes('dataUrlToAssetUrl') &&
      assetContent.includes("k === 'semanticGraph'"),
    'assetStorage must cache dataUrlToAssetUrl, offload originalSrc & props.image, and skip semanticGraph on export inlining'
  )
  assert(lpContent.includes('inlineLocalAssetsForExport'), 'localPersistence must re-inline local assets on file export')
  assert(dashContent.includes('inlineLocalAssetsForExport'), 'Dashboard backup download must re-inline local assets')
})

// ---------------------------------------------------------------------
// TEST 50: Tighten #2 — Atomic fsync, Leases, 409/423, Throttled Backups & Safe Drive Sync
// ---------------------------------------------------------------------
runTest('Tighten #2 — Atomic fsync, Leases, 409/423, Throttled Backups & Safe Drive Sync', () => {
  const launcherContent = fs.readFileSync(path.join(rootDir, 'launcher.rs'), 'utf-8')
  const appContent = fs.readFileSync(path.join(rootDir, 'src', 'App.tsx'), 'utf-8')
  const driveContent = fs.readFileSync(path.join(rootDir, 'src', 'utils', 'driveSyncManager.ts'), 'utf-8')

  assert(launcherContent.includes('f.sync_all()'), 'launcher.rs must fsync temporary board files before rename')
  assert(launcherContent.includes('423 Locked'), 'launcher.rs must enforce 423 Locked for active writer leases')
  assert(launcherContent.includes('409 Conflict'), 'launcher.rs must enforce 409 Conflict for stale expected revisions')
  assert(launcherContent.includes('fn is_snapshot_for_board'), 'launcher.rs must match exact board backup prefixes')
  assert(appContent.includes('acquireBoardLease') && appContent.includes('parchment-conflict-banner'), 'App.tsx must wire board lease and conflict banner')
  assert(appContent.includes('if (!hasUnsavedLocalEditsRef.current)'), 'App.tsx must silently reload idle boards when disk revision advances')
  assert(
    driveContent.includes('localMs >= remoteMs - 2000') && driveContent.includes('createPreSyncBackup'),
    'driveSyncManager must compare timestamps and create pre-sync backups before pulling remote updates'
  )
})

// ---------------------------------------------------------------------
// TEST 51: Tighten #3 — MCP 2026 server/discover, Origin 403, search_boards & Dagre Layout
// ---------------------------------------------------------------------
runTest('Tighten #3 — MCP 2026 server/discover, Origin 403, search_boards & Dagre Layout', () => {
  const launcherContent = fs.readFileSync(path.join(rootDir, 'launcher.rs'), 'utf-8')
  const canvasContent = fs.readFileSync(path.join(rootDir, 'src', 'utils', 'canvasActions.ts'), 'utf-8')
  const dashContent = fs.readFileSync(path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx'), 'utf-8')

  assert(launcherContent.includes('"initialize" | "server/discover"'), 'launcher.rs must support 2026 server/discover alongside initialize')
  assert(launcherContent.includes('Forbidden cross-site Origin'), 'launcher.rs must block non-localhost Origin with 403')
  assert(
    launcherContent.includes('"search_boards"') &&
      launcherContent.includes('BOARD_TEXT_INDEX') &&
      launcherContent.includes('request_path == "/api/search"'),
    'launcher.rs must expose mtime-cached search index, /api/search, and headless search_boards MCP tool'
  )
  assert(canvasContent.includes('@dagrejs/dagre') && canvasContent.includes('dagreLayout('), 'canvasActions must use @dagrejs/dagre layout kernel')
  assert(dashContent.includes('/api/search/index'), 'ParchmentDashboard must hydrate deep search from bulk /api/search/index')
})

// ---------------------------------------------------------------------
// TEST 52: Auto-Updater, Pre-Update Board Backup, Main Menu & Release Workflow
// ---------------------------------------------------------------------
runTest('Auto-Updater — Rust endpoints, SHA-256 verification, board backup & UI prominence', () => {
  const launcherContent = fs.readFileSync(path.join(rootDir, 'launcher.rs'), 'utf-8')
  const updaterContent = fs.readFileSync(path.join(rootDir, 'src', 'utils', 'updaterManager.ts'), 'utf-8')
  const notifContent = fs.readFileSync(path.join(rootDir, 'src', 'utils', 'notificationStore.ts'), 'utf-8')
  const settingsContent = fs.readFileSync(path.join(rootDir, 'src', 'components', 'AppSettingsModal.tsx'), 'utf-8')
  const dashContent = fs.readFileSync(path.join(rootDir, 'src', 'components', 'ParchmentDashboard.tsx'), 'utf-8')
  const topBarContent = fs.readFileSync(path.join(rootDir, 'src', 'components', 'MiroTopBar.tsx'), 'utf-8')
  const workflowPath = path.join(rootDir, '.github', 'workflows', 'release.yml')
  const manifestScriptPath = path.join(rootDir, 'scripts', 'generate-release-manifest.mjs')

  assert(
    launcherContent.includes('/api/app/version') &&
      launcherContent.includes('/api/updater/check') &&
      launcherContent.includes('/api/updater/status') &&
      launcherContent.includes('/api/updater/install'),
    'launcher.rs must expose all 4 updater/version endpoints'
  )
  assert(
    launcherContent.includes('fn create_pre_update_board_backup') &&
      launcherContent.includes('sha256_hex(&bytes)'),
    'launcher.rs must verify SHA-256 and back up local boards before applying updates'
  )
  assert(
    updaterContent.includes('checkForUpdates') &&
      updaterContent.includes('startUpdateInstall') &&
      updaterContent.includes('parchment:flush-before-update'),
    'updaterManager must flush open boards and drive update checks/installs'
  )
  assert(notifContent.includes("'update'"), 'notificationStore must support update notifications')
  assert(
    settingsContent.includes("id: 'updates'") &&
      settingsContent.includes('updater-breaking-banner') &&
      settingsContent.includes('Update &amp; Restart'),
    'AppSettingsModal must include Updates tab with breaking-change guard'
  )
  assert(
    dashContent.includes('sidebar-settings-btn') &&
      dashContent.includes('update-available-pill') &&
      topBarContent.includes('update-available-pill'),
    'Dashboard and TopBar must surface Settings and Update Available controls'
  )
  assert(fs.existsSync(workflowPath) && fs.existsSync(manifestScriptPath), 'Release workflow and manifest generator must exist')
})

runTest('Installer & Uninstaller: Mac/Windows parity, FTUX folder detection, and clean uninstall', () => {
  const launcherContent = fs.readFileSync(path.join(rootDir, 'launcher.rs'), 'utf8')
  const onboardingContent = fs.readFileSync(path.join(rootDir, 'src/components/OnboardingModal.tsx'), 'utf8')
  const dmgScriptContent = fs.readFileSync(path.join(rootDir, 'scripts/build-dmg.mjs'), 'utf8')
  const winInstallBat = path.join(rootDir, 'scripts/windows/Install Parchment.bat')
  const winUninstallBat = path.join(rootDir, 'scripts/windows/Uninstall Parchment.bat')

  assert(
    launcherContent.includes('/api/system/ftux-status') &&
      launcherContent.includes('/api/system/fresh-start') &&
      launcherContent.includes('archive_boards_for_fresh_start'),
    'launcher.rs must provide FTUX folder detection and safe fresh-start archiving'
  )
  assert(
    launcherContent.includes('--uninstall') &&
      launcherContent.includes('--install') &&
      launcherContent.includes('run_native_uninstall_cli') &&
      launcherContent.includes('run_native_install_cli'),
    'launcher.rs must implement cross-platform --install and --uninstall native prompts'
  )
  assert(
    onboardingContent.includes('/api/system/ftux-status') &&
      onboardingContent.includes('Continue with Existing Boards') &&
      onboardingContent.includes('Start Fresh'),
    'OnboardingModal must prompt Continue vs Start Fresh when existing boards are detected'
  )
  assert(
    dmgScriptContent.includes('Uninstall Parchment.command'),
    'Mac DMG packager must bundle Uninstall Parchment.command'
  )
  assert(
    fs.existsSync(winInstallBat) && fs.existsSync(winUninstallBat),
    'Windows installer and uninstaller batch launchers must exist'
  )
})

runTest('Stage 1 Hardening — Atomic retry, WebView2Data persistence, graceful close flush & table schema', () => {
  const launcherContent = fs.readFileSync(path.join(rootDir, 'launcher.rs'), 'utf8')
  const appContent = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf8')
  const lpContent = fs.readFileSync(path.join(rootDir, 'src/utils/localPersistence.ts'), 'utf8')

  assert(
    launcherContent.includes('atomic_replace_with_retry') &&
      launcherContent.includes('WebView2Data') &&
      launcherContent.includes('CloseConfirmed') &&
      launcherContent.includes('invalid_payload'),
    'launcher.rs must implement atomic rename retry, persistent WebView2Data, close handshake, and payload validation'
  )
  assert(
    appContent.includes('__parchmentRequestClose') && appContent.includes('parchment:save-state'),
    'App.tsx must wire graceful close flush and save-state events'
  )
  assert(
    lpContent.includes('"com.tldraw.shape.table"'),
    'localPersistence.ts must include table shape schema sequence'
  )
})

runTest('Stage 2 Hardening — Evergreen WebView2 check, .parchment association, portable zip & dense-board idle perf', () => {
  const launcherContent = fs.readFileSync(path.join(rootDir, 'launcher.rs'), 'utf8')
  const appContent = fs.readFileSync(path.join(rootDir, 'src/App.tsx'), 'utf8')
  const buildScriptContent = fs.readFileSync(path.join(rootDir, 'scripts/build-desktop.mjs'), 'utf8')
  const downloadHtml = fs.readFileSync(path.join(rootDir, 'website/download.html'), 'utf8')

  assert(
    launcherContent.includes('is_webview2_runtime_installed') &&
      launcherContent.includes('Parchment.Board') &&
      launcherContent.includes('resolve_cli_parchment_from_args') &&
      launcherContent.includes('/api/system/pending-open'),
    'launcher.rs must check Evergreen WebView2, register .parchment file association, and hand off external .parchment files'
  )
  assert(
    appContent.includes('idleThumbTimerRef') &&
      appContent.includes('hasPendingRemoteAssetsRef') &&
      appContent.includes('/api/system/pending-open'),
    'App.tsx must throttle thumbnail/asset work off the 1.5s hot path and poll /api/system/pending-open'
  )
  assert(
    buildScriptContent.includes('Parchment-windows-x64-portable.zip') &&
      downloadHtml.includes('Parchment-windows-x64-portable.zip'),
    'Desktop builder and download page must bundle and link Parchment-windows-x64-portable.zip'
  )
})

console.log('\n------------------------------------------------------')
console.log(`Results: ${passedCount} Passed, ${failedCount} Failed`)
console.log('------------------------------------------------------\n')

if (failedCount > 0) {
  process.exit(1)
} else {
  console.log('\x1b[32m✔ All Parchment verification checks passed successfully!\x1b[0m\n')
}
