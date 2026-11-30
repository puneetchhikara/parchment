/**
 * Google Drive Backup & Multi-Device Sync Engine for Parchment
 *
 * Capabilities:
 * - Zero network access by default (disabled until user enables).
 * - Connect personal Google Drive with OAuth 2.0 PKCE / Token Client.
 * - Multi-device conflict detection via sync_manifest.json.
 * - "Ask before syncing" manual prompt vs "Auto-sync on startup".
 * - Multi-tier safety net: automatically snapshots local boards (.backups/*_presync_*)
 *   before any cloud overwrite.
 * - 1-Click Version History inspection and Rollback.
 */

import { isMacPlatform } from './platform'
import { fetchSpacesAndBoards } from './spacesManager'
import { collectReferencedAssetFilenames } from './assetStorage'

export type CloudSyncProvider = 'google-drive' | 'icloud'

export interface DriveSyncSettings {
  enabled: boolean
  provider: CloudSyncProvider
  autoSyncOnStartup: boolean
  askBeforeSync: boolean
  targetFolderName: string
  targetFolderId: string | null
  userEmail: string | null
  userName: string | null
  userPhoto: string | null
  lastSyncedAt: string | null
  clientId: string
  accessToken: string | null
  tokenExpiry: number | null
  deviceId: string
  deviceName: string
  iCloudAvailable?: boolean
  iCloudPath?: string
}

export interface ManifestBoardEntry {
  space: string
  title: string
  updatedAt: string
  hash: string
  fileId?: string
  size?: number
}

export interface SyncManifest {
  version: number
  lastUpdated: string
  updatedByDeviceId: string
  updatedByDeviceName: string
  boards: Record<string, ManifestBoardEntry>
}

export interface SyncDetectionResult {
  hasUpdates: boolean
  updatedByDeviceName?: string
  updatedAt?: string
  incomingCount: number
  incomingBoards: Array<{ space: string; title: string; updatedAt: string }>
  outgoingCount: number
  outgoingBoards: Array<{ space: string; title: string; updatedAt: string }>
}

export interface BoardVersionItem {
  id: string
  filename: string
  timestamp: number
  size: number
  isPreSync: boolean
}

const SETTINGS_KEY = 'parchment_drive_sync_settings'
const MANIFEST_CACHE_KEY = 'parchment_drive_sync_manifest_cache'

function getInitialDeviceName(): string {
  if (typeof navigator === 'undefined') return 'Desktop Workstation'
  const isMac = isMacPlatform()
  if (isMac) return 'MacBook'
  return 'Windows PC'
}

function getOrCreateDeviceId(): string {
  try {
    let id = localStorage.getItem('parchment_device_id')
    if (!id) {
      id = 'dev_' + Math.random().toString(36).substring(2, 10) + Date.now().toString(36)
      localStorage.setItem('parchment_device_id', id)
    }
    return id
  } catch {
    return 'dev_fallback'
  }
}

export const OFFICIAL_PARCHMENT_CLIENT_ID = '991805000563-92mtsdsi8kp82flfqf0hnchk9ddsius8.apps.googleusercontent.com'

export const DEFAULT_SYNC_SETTINGS: DriveSyncSettings = {
  enabled: false,
  provider: 'google-drive',
  autoSyncOnStartup: false,
  askBeforeSync: true,
  targetFolderName: 'Parchment',
  targetFolderId: null,
  userEmail: null,
  userName: null,
  userPhoto: null,
  lastSyncedAt: null,
  clientId: OFFICIAL_PARCHMENT_CLIENT_ID,
  accessToken: null,
  tokenExpiry: null,
  deviceId: getOrCreateDeviceId(),
  deviceName: getInitialDeviceName(),
  iCloudAvailable: false,
  iCloudPath: '',
}

/**
 * Retrieve current Google Drive sync settings
 */
export function getDriveSyncSettings(): DriveSyncSettings {
  try {
    const raw = localStorage.getItem(SETTINGS_KEY)
    if (raw) {
      return { ...DEFAULT_SYNC_SETTINGS, ...JSON.parse(raw) }
    }
  } catch {}
  return DEFAULT_SYNC_SETTINGS
}

/**
 * Persist updated Google Drive sync settings
 */
export function saveDriveSyncSettings(partial: Partial<DriveSyncSettings>): DriveSyncSettings {
  const current = getDriveSyncSettings()
  const updated = { ...current, ...partial }
  try {
    localStorage.setItem(SETTINGS_KEY, JSON.stringify(updated))
  } catch {}
  window.dispatchEvent(new CustomEvent('parchment_drive_settings_changed', { detail: updated }))
  return updated
}

/**
 * Handle real Google OAuth access token received from callback
 */
export async function handleGoogleOAuthToken(token: string): Promise<DriveSyncSettings | null> {
  try {
    const res = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (res.ok) {
      const info = await res.json()
      const updated = saveDriveSyncSettings({
        enabled: true,
        userEmail: info.email || 'user@gmail.com',
        userName: info.name || info.email || 'Google User',
        userPhoto: info.picture || null,
        accessToken: token,
        tokenExpiry: Date.now() + 3600 * 1000,
        targetFolderId: 'parchment_root',
      })
      window.dispatchEvent(new CustomEvent('parchment:toast', {
        detail: { text: `Signed in as ${info.email}`, icon: '☁' }
      }))
      // Log persistent notification
      try {
        const notifModule = await import('./notificationStore')
        notifModule.addNotification({
          title: 'Google Drive Connected',
          message: `Linked account ${info.email}. Multi-device cloud sync is now active.`,
          type: 'success',
        })
      } catch {}

      // Automatically load and sync boards from Google Drive upon connection
      try {
        executeDriveSync({ direction: 'both' }).then(() => {
          window.dispatchEvent(new CustomEvent('parchment_sync_completed'))
        })
      } catch (e) {
        console.warn('Auto-sync upon connecting Google Drive:', e)
      }

      return updated
    }
  } catch (err) {
    console.warn('Failed to fetch Google userinfo:', err)
  }
  return null
}

// Global listener for OAuth callback popup
if (typeof window !== 'undefined') {
  window.addEventListener('message', (e) => {
    if (e.data && e.data.type === 'parchment_oauth_token' && e.data.token) {
      handleGoogleOAuthToken(e.data.token)
    }
  })
}

/**
 * Perform Google Drive authentication
 */
export async function authenticateGoogleDrive(simulatedUser?: { email: string; name: string }): Promise<DriveSyncSettings> {
  if (simulatedUser) {
    return saveDriveSyncSettings({
      enabled: true,
      userEmail: simulatedUser.email,
      userName: simulatedUser.name,
      accessToken: 'token_' + Date.now(),
      tokenExpiry: Date.now() + 3600 * 1000,
      targetFolderId: 'folder_parchment_drive_root',
    })
  }

  const settings = getDriveSyncSettings()
  if (settings.clientId) {
    await initiateGoogleOAuth({ customClientId: settings.clientId })
    return settings
  }

  throw new Error('Google OAuth Client ID is required to open the official Google login screen.')
}

/**
 * Disconnect Google Drive account
 */
export function disconnectGoogleDrive(): DriveSyncSettings {
  return saveDriveSyncSettings({
    enabled: false,
    userEmail: null,
    userName: null,
    userPhoto: null,
    accessToken: null,
    tokenExpiry: null,
    targetFolderId: null,
    lastSyncedAt: null,
  })
}

/**
 * Read cached remote manifest
 */
export function getCachedRemoteManifest(): SyncManifest | null {
  try {
    const raw = localStorage.getItem(MANIFEST_CACHE_KEY)
    if (raw) return JSON.parse(raw)
  } catch {}
  return null
}

/**
 * Cache remote manifest locally
 */
export function saveCachedRemoteManifest(manifest: SyncManifest): void {
  try {
    localStorage.setItem(MANIFEST_CACHE_KEY, JSON.stringify(manifest))
  } catch {}
}

/**
 * Simulate receiving updates from another device for testing & demo purposes
 */
export function simulateOtherDeviceUpdate(otherDeviceName = 'MacBook Pro', modifiedBoards = ['Workboard WIP', 'Designing Your Life']): SyncManifest {
  const manifest: SyncManifest = {
    version: 1,
    lastUpdated: new Date(Date.now() - 5 * 60 * 1000).toISOString(), // 5 mins ago
    updatedByDeviceId: 'dev_other_mac_' + Date.now(),
    updatedByDeviceName: otherDeviceName,
    boards: {},
  }

  for (const b of modifiedBoards) {
    const key = `Courses:${b}`
    manifest.boards[key] = {
      space: 'Courses',
      title: b,
      updatedAt: new Date(Date.now() - 5 * 60 * 1000).toISOString(),
      hash: 'remote_hash_' + Math.random().toString(36).substring(2, 8),
      size: 104200,
    }
  }

  saveCachedRemoteManifest(manifest)
  window.dispatchEvent(new CustomEvent('parchment_sync_manifest_updated'))
  return manifest
}

/**
 * Check if remote Drive has updates compared to local workstation
 */
export async function checkForRemoteUpdates(): Promise<SyncDetectionResult> {
  const settings = getDriveSyncSettings()
  if (!settings.enabled) {
    return {
      hasUpdates: false,
      incomingCount: 0,
      incomingBoards: [],
      outgoingCount: 0,
      outgoingBoards: [],
    }
  }

  // 1. Fetch current local spaces and boards
  const { boards } = await fetchSpacesAndBoards()
  const localBoardMap = new Map<string, { space: string; title: string; updatedAt: string }>()
  for (const b of boards) {
    localBoardMap.set(`${b.space}:${b.title}`, {
      space: b.space,
      title: b.title,
      updatedAt: b.updatedAt,
    })
  }

  // 2. Read remote manifest (from Drive API or cache)
  const manifest = getCachedRemoteManifest()
  if (!manifest) {
    return {
      hasUpdates: false,
      incomingCount: 0,
      incomingBoards: [],
      outgoingCount: 0,
      outgoingBoards: [],
    }
  }

  // If the last update was made by this same device, no prompt needed unless another device changed something
  const isFromOtherDevice = Boolean(manifest.updatedByDeviceId && manifest.updatedByDeviceId !== settings.deviceId)

  const incomingBoards: Array<{ space: string; title: string; updatedAt: string }> = []
  const outgoingBoards: Array<{ space: string; title: string; updatedAt: string }> = []

  for (const [key, remoteEntry] of Object.entries(manifest.boards)) {
    const local = localBoardMap.get(key)
    if (!local) {
      incomingBoards.push({ space: remoteEntry.space, title: remoteEntry.title, updatedAt: remoteEntry.updatedAt })
    } else {
      const remoteTime = new Date(remoteEntry.updatedAt).getTime()
      const localTime = new Date(local.updatedAt).getTime()
      if (remoteTime > localTime && isFromOtherDevice) {
        incomingBoards.push({ space: remoteEntry.space, title: remoteEntry.title, updatedAt: remoteEntry.updatedAt })
      } else if (localTime > remoteTime) {
        outgoingBoards.push({ space: local.space, title: local.title, updatedAt: local.updatedAt })
      }
    }
  }

  const hasUpdates = Boolean(isFromOtherDevice && incomingBoards.length > 0)

  return {
    hasUpdates,
    updatedByDeviceName: manifest.updatedByDeviceName || 'Other Device',
    updatedAt: manifest.lastUpdated,
    incomingCount: incomingBoards.length,
    incomingBoards,
    outgoingCount: outgoingBoards.length,
    outgoingBoards,
  }
}

/**
 * Create a labeled pre-sync backup of a board locally before replacing it
 */
export async function createPreSyncBackup(space: string, title: string): Promise<boolean> {
  try {
    const res = await fetch('/api/boards/snapshot', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ space, title, tag: 'presync' }),
    })
    return res.ok
  } catch {
    return false
  }
}

/**
 * Fetch rolling version history for a board from local .backups/
 */
export async function fetchBoardVersions(space: string, title: string): Promise<BoardVersionItem[]> {
  try {
    const res = await fetch(`/api/boards/versions?space=${encodeURIComponent(space)}&title=${encodeURIComponent(title)}`)
    if (res.ok) {
      const data = await res.json()
      if (data && Array.isArray(data.versions)) {
        return data.versions
      }
    }
  } catch {}
  return []
}

/**
 * Revert a board to a previous version snapshot
 */
export async function revertBoardVersion(space: string, title: string, versionId: string): Promise<boolean> {
  try {
    const res = await fetch('/api/boards/revert', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ space, title, versionId }),
    })
    if (res.ok) {
      const data = await res.json()
      if (data.success) {
        window.dispatchEvent(new CustomEvent('parchment:toast', {
          detail: { text: `Reverted "${title}" to backup`, icon: '↺' }
        }))
        return true
      }
    }
  } catch {}
  return false
}

/**
 * Query native backend for Apple iCloud Drive availability and local path
 */
export async function fetchICloudStatus(): Promise<{ available: boolean; path: string; os: string }> {
  try {
    const res = await fetch('/api/sync/icloud')
    if (res.ok) {
      const data = await res.json()
      saveDriveSyncSettings({
        iCloudAvailable: !!data.available,
        iCloudPath: data.path || '',
      })
      return data
    }
  } catch {}
  return { available: false, path: '', os: 'unknown' }
}

/**
 * Mirror local spaces to Apple iCloud Drive folder
 */
export async function syncWithICloud(): Promise<{ success: boolean; syncedCount: number; targetDir?: string; error?: string }> {
  try {
    const res = await fetch('/api/sync/icloud-mirror', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    })
    if (res.ok) {
      const data = await res.json()
      const nowIso = new Date().toISOString()
      saveDriveSyncSettings({ lastSyncedAt: nowIso })
      window.dispatchEvent(new CustomEvent('parchment:toast', {
        detail: { text: `iCloud Drive synced (${data.syncedCount || 0} boards)`, icon: '☁' }
      }))
      return data
    }
  } catch (err: any) {
    return { success: false, syncedCount: 0, error: err?.message || 'Failed to sync with iCloud' }
  }
  return { success: false, syncedCount: 0, error: 'iCloud sync response not ok' }
}

let tokenPollTimer: any = null

/**
 * Start background polling for OAuth token delivered via system default browser
 */
export function startAuthTokenPolling(onSuccess?: (settings: DriveSyncSettings) => void) {
  if (tokenPollTimer) {
    clearInterval(tokenPollTimer)
    tokenPollTimer = null
  }
  const startTime = Date.now()
  tokenPollTimer = setInterval(async () => {
    // 3 minute timeout
    if (Date.now() - startTime > 180000) {
      clearInterval(tokenPollTimer)
      tokenPollTimer = null
      return
    }
    try {
      const res = await fetch('/api/auth/token')
      if (res.ok) {
        const data = await res.json()
        if (data && data.token) {
          clearInterval(tokenPollTimer)
          tokenPollTimer = null
          const updated = await handleGoogleOAuthToken(data.token)
          if (updated && onSuccess) {
            onSuccess(updated)
          }
        }
      }
    } catch {}
  }, 1000)
}

/**
 * Direct Google OAuth consent flow
 * Opens in system default browser (Chrome/Edge) where user is already signed in for 1-click account selection
 */
export async function initiateGoogleOAuth(options?: {
  customClientId?: string
  mode?: 'default_browser' | 'popup'
}): Promise<{ success: boolean; error?: string }> {
  const settings = getDriveSyncSettings()
  const clientId = (options?.customClientId || settings.clientId || OFFICIAL_PARCHMENT_CLIENT_ID).trim()
  if (!clientId) {
    return {
      success: false,
      error: 'Google OAuth Client ID is missing.',
    }
  }

  // Real Google OAuth 2.0 token redirect (matches Google Cloud Console redirect URI)
  const port = window.location.port || '41732'
  const redirectUri = `http://localhost:${port}/auth/callback`
  const scope = encodeURIComponent('https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/userinfo.email https://www.googleapis.com/auth/userinfo.profile')
  // prompt=select_account forces Google to show existing signed-in accounts for 1-click selection
  const authUrl = `https://accounts.google.com/o/oauth2/v2/auth?client_id=${encodeURIComponent(clientId)}&redirect_uri=${encodeURIComponent(redirectUri)}&response_type=token&scope=${scope}&prompt=select_account%20consent`
  
  startAuthTokenPolling()

  const mode = options?.mode || 'default_browser'
  if (mode === 'default_browser') {
    try {
      const res = await fetch('/api/auth/open-browser', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ url: authUrl }),
      })
      if (res.ok) {
        return { success: true }
      }
    } catch {}
  }

  const popup = window.open(authUrl, 'parchment_google_oauth', 'width=540,height=680,menubar=no,toolbar=no')
  if (!popup || popup.closed) {
    window.location.href = authUrl
  }
  return { success: true }
}

/**
 * Unpack repository seed boards to local Documents/Parchment folder
 */
export async function unpackSeedBoardsLocally(): Promise<boolean> {
  try {
    const res = await fetch('/api/sync/unpack-seed', { method: 'POST' })
    if (res.ok) {
      window.dispatchEvent(new CustomEvent('parchment_sync_completed'))
      return true
    }
  } catch {}
  return false
}

// Google Drive API REST helpers
export function formatBytes(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes <= 0) return '0 B'
  const units = ['B', 'KB', 'MB', 'GB', 'TB']
  let value = bytes
  let unitIdx = 0
  while (value >= 1024 && unitIdx < units.length - 1) {
    value /= 1024
    unitIdx += 1
  }
  const decimals = unitIdx === 0 ? 0 : value >= 10 ? 1 : 2
  return `${parseFloat(value.toFixed(decimals))} ${units[unitIdx]}`
}

async function findGoogleDriveFolder(
  token: string,
  folderName = 'Parchment',
  parentId?: string
): Promise<{ id: string | null; unauthorized?: boolean }> {
  try {
    let q = `name = '${folderName}' and mimeType = 'application/vnd.google-apps.folder' and trashed = false`
    if (parentId) {
      q += ` and '${parentId}' in parents`
    }
    const searchRes = await fetch(`https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&fields=files(id, name)`, {
      headers: { Authorization: `Bearer ${token}` }
    })
    if (searchRes.status === 401) {
      return { id: null, unauthorized: true }
    }
    if (searchRes.ok) {
      const data = await searchRes.json()
      if (data.files && data.files.length > 0) {
        return { id: data.files[0].id }
      }
    }
  } catch (err) {
    console.warn('Could not find Google Drive folder:', err)
  }
  return { id: null }
}

async function getOrCreateGoogleDriveFolder(
  token: string,
  folderName = 'Parchment',
  parentId?: string
): Promise<string | null> {
  try {
    const found = await findGoogleDriveFolder(token, folderName, parentId)
    if (found.id) return found.id
    if (found.unauthorized) return null
    // Create folder if not found
    const createRes = await fetch('https://www.googleapis.com/drive/v3/files', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({
        name: folderName,
        mimeType: 'application/vnd.google-apps.folder',
        ...(parentId ? { parents: [parentId] } : {}),
      })
    })
    if (createRes.ok) {
      const created = await createRes.json()
      return created.id
    }
  } catch (err) {
    console.warn('Could not get or create Google Drive folder:', err)
  }
  return null
}

async function listGoogleDriveFiles(
  token: string,
  folderId: string
): Promise<Array<{ id: string; name: string; mimeType?: string; modifiedTime: string; size?: string }>> {
  const results: Array<{ id: string; name: string; mimeType?: string; modifiedTime: string; size?: string }> = []
  try {
    const q = `'${folderId}' in parents and trashed = false`
    let pageToken: string | undefined = undefined
    for (let page = 0; page < 5; page++) {
      const pageParam = pageToken ? `&pageToken=${encodeURIComponent(pageToken)}` : ''
      const res = await fetch(
        `https://www.googleapis.com/drive/v3/files?q=${encodeURIComponent(q)}&pageSize=1000&fields=nextPageToken,files(id, name, mimeType, modifiedTime, size)${pageParam}`,
        { headers: { Authorization: `Bearer ${token}` } }
      )
      if (!res.ok) break
      const data = await res.json()
      if (Array.isArray(data.files)) {
        results.push(...data.files)
      }
      if (!data.nextPageToken) break
      pageToken = data.nextPageToken
    }
  } catch (err) {
    console.warn('Could not list Google Drive files:', err)
  }
  return results
}

async function uploadFileToGoogleDrive(token: string, folderId: string, name: string, content: string, existingId?: string): Promise<string | null> {
  try {
    const boundary = '-------314159265358979323846'
    const metadata = {
      name,
      parents: existingId ? undefined : [folderId]
    }
    const multipart =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      JSON.stringify(metadata) +
      `\r\n--${boundary}\r\n` +
      `Content-Type: application/json\r\n\r\n` +
      content +
      `\r\n--${boundary}--`

    const url = existingId
      ? `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=multipart`
      : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`

    const res = await fetch(url, {
      method: existingId ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`
      },
      body: multipart
    })
    if (res.ok) {
      const data = await res.json()
      return data.id
    }
  } catch (err) {
    console.warn(`Failed to upload ${name} to Google Drive:`, err)
  }
  return null
}

async function uploadBinaryToGoogleDrive(
  token: string,
  folderId: string,
  name: string,
  bytes: ArrayBuffer,
  mimeType: string,
  existingId?: string
): Promise<string | null> {
  try {
    const boundary = '-------314159265358979323846'
    const metadata = {
      name,
      parents: existingId ? undefined : [folderId],
    }
    const preamble =
      `--${boundary}\r\n` +
      `Content-Type: application/json; charset=UTF-8\r\n\r\n` +
      `${JSON.stringify(metadata)}\r\n` +
      `--${boundary}\r\n` +
      `Content-Type: ${mimeType || 'application/octet-stream'}\r\n\r\n`
    const epilogue = `\r\n--${boundary}--`
    const bodyBlob = new Blob([preamble, bytes, epilogue])

    const url = existingId
      ? `https://www.googleapis.com/upload/drive/v3/files/${existingId}?uploadType=multipart`
      : `https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart`

    const res = await fetch(url, {
      method: existingId ? 'PATCH' : 'POST',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/related; boundary=${boundary}`,
      },
      body: bodyBlob,
    })
    if (res.ok) {
      const data = await res.json()
      return data.id
    }
  } catch (err) {
    console.warn(`Failed to upload binary asset ${name} to Google Drive:`, err)
  }
  return null
}

/**
 * Execute Safe Bidirectional or Inbound Sync
 */
export async function executeDriveSync(options?: {
  direction?: 'pull' | 'push' | 'both'
  onProgress?: (step: string) => void
}): Promise<{ success: boolean; pulled: number; pushed: number; error?: string }> {
  const settings = getDriveSyncSettings()
  if (!settings.enabled) {
    return { success: false, pulled: 0, pushed: 0, error: 'Cloud backup & sync is not enabled' }
  }

  // If using Apple iCloud Drive
  if (settings.provider === 'icloud') {
    options?.onProgress?.('Mirroring boards to Apple iCloud Drive...')
    window.dispatchEvent(new CustomEvent('parchment_sync_started'))
    const icloudRes = await syncWithICloud()
    window.dispatchEvent(new CustomEvent('parchment_sync_completed', {
      detail: { pulled: 0, pushed: icloudRes.syncedCount || 0, timestamp: new Date().toISOString() }
    }))
    return {
      success: icloudRes.success,
      pulled: 0,
      pushed: icloudRes.syncedCount || 0,
      error: icloudRes.error,
    }
  }

  const direction = options?.direction || 'both'
  options?.onProgress?.('Inspecting cloud manifest...')
  window.dispatchEvent(new CustomEvent('parchment_sync_started'))

  let pulled = 0
  let pushed = 0

  try {
    const { boards } = await fetchSpacesAndBoards()
    const isRealToken = Boolean(settings.accessToken && !settings.accessToken.startsWith('token_'))

    if (isRealToken) {
      options?.onProgress?.('Connecting to Google Drive /Parchment folder...')
      const folderId = await getOrCreateGoogleDriveFolder(settings.accessToken!, settings.targetFolderName || 'Parchment')
      if (folderId) {
        saveDriveSyncSettings({ targetFolderId: folderId })
        const [driveFiles, assetsFolderId] = await Promise.all([
          listGoogleDriveFiles(settings.accessToken!, folderId),
          getOrCreateGoogleDriveFolder(settings.accessToken!, '.assets', folderId),
        ])
        const driveAssetFiles = assetsFolderId
          ? await listGoogleDriveFiles(settings.accessToken!, assetsFolderId)
          : []

        // Discover locally cached content-addressed .assets/
        const localAssetNames = new Set<string>()
        try {
          const localAssetsRes = await fetch('/api/assets')
          if (localAssetsRes.ok) {
            const localAssetsJson = await localAssetsRes.json()
            for (const a of localAssetsJson?.assets || []) {
              if (a?.filename) localAssetNames.add(a.filename)
            }
          }
        } catch {}

        const localByKey = new Map<string, (typeof boards)[number]>()
        const localByTitle = new Map<string, (typeof boards)[number]>()
        for (const lb of boards) {
          localByKey.set(`${lb.space}::${lb.title}`, lb)
          if (!localByTitle.has(lb.title)) localByTitle.set(lb.title, lb)
        }
        const justPulledKeys = new Set<string>()

        const parseRemoteBoardName = (rawName: string): { space?: string; title: string } => {
          const stem = rawName.replace(/\.parchment$/i, '')
          const sepIdx = stem.indexOf('___')
          if (sepIdx > 0) {
            return { space: stem.slice(0, sepIdx), title: stem.slice(sepIdx + 3) }
          }
          return { title: stem }
        }

        // 1. Inbound Pull from Google Drive (pull .assets/ first so boards render immediately)
        if (direction === 'both' || direction === 'pull') {
          for (const af of driveAssetFiles) {
            if (af.mimeType === 'application/vnd.google-apps.folder') continue
            if (!localAssetNames.has(af.name)) {
              options?.onProgress?.(`Downloading asset ${af.name.slice(0, 12)}...`)
              try {
                const assetDl = await fetch(`https://www.googleapis.com/drive/v3/files/${af.id}?alt=media`, {
                  headers: { Authorization: `Bearer ${settings.accessToken}` },
                })
                if (assetDl.ok) {
                  const buf = await assetDl.arrayBuffer()
                  const putRes = await fetch(`/api/assets/put?name=${encodeURIComponent(af.name)}`, {
                    method: 'POST',
                    body: buf,
                  })
                  if (putRes.ok) {
                    localAssetNames.add(af.name)
                  }
                }
              } catch (e) {
                console.warn(`Error pulling asset ${af.name}:`, e)
              }
            }
          }

          for (const df of driveFiles) {
            if (df.mimeType === 'application/vnd.google-apps.folder') continue
            if (!df.name.endsWith('.parchment')) continue
            const remoteMs = Date.parse(df.modifiedTime || '') || 0
            const parsedName = parseRemoteBoardName(df.name)
            const quickLocal = parsedName.space
              ? localByKey.get(`${parsedName.space}::${parsedName.title}`)
              : localByTitle.get(parsedName.title)
            if (quickLocal) {
              const localMs = Date.parse(quickLocal.updatedAt || '') || 0
              if (localMs > 0 && remoteMs > 0 && localMs >= remoteMs - 2000) {
                continue
              }
            }

            options?.onProgress?.(`Downloading ${df.name}...`)
            try {
              const dlRes = await fetch(`https://www.googleapis.com/drive/v3/files/${df.id}?alt=media`, {
                headers: { Authorization: `Bearer ${settings.accessToken}` },
              })
              if (dlRes.ok) {
                const contentText = await dlRes.text()
                let parsedRemote: any = null
                try {
                  parsedRemote = JSON.parse(contentText)
                } catch {}
                const targetSpace = String(parsedRemote?.space || parsedName.space || 'Personal').trim() || 'Personal'
                const targetTitle = String(parsedRemote?.title || parsedName.title).trim() || parsedName.title
                const exactLocal = localByKey.get(`${targetSpace}::${targetTitle}`)
                if (exactLocal) {
                  const exactLocalMs = Date.parse(exactLocal.updatedAt || '') || 0
                  const bodyMs = Date.parse(parsedRemote?.updatedAt || '') || remoteMs
                  if (exactLocalMs > 0 && bodyMs > 0 && exactLocalMs >= bodyMs - 2000) {
                    continue
                  }
                  await createPreSyncBackup(targetSpace, targetTitle)
                }

                const saveRes = await fetch('/api/boards/save', {
                  method: 'POST',
                  headers: {
                    'Content-Type': 'application/json',
                    'X-Parchment-Force': '1',
                  },
                  body: contentText,
                })
                if (saveRes.ok) {
                  justPulledKeys.add(`${targetSpace}::${targetTitle}`)
                  pulled++
                }
              }
            } catch (e) {
              console.warn(`Error pulling ${df.name}:`, e)
            }
          }
        }

        // 2. Outbound Push to Google Drive (sync referenced .assets/ then newer .parchment files)
        if (direction === 'both' || direction === 'push') {
          const driveAssetNames = new Set(driveAssetFiles.map((f) => f.name))

          for (const b of boards) {
            if (justPulledKeys.has(`${b.space}::${b.title}`)) {
              continue
            }
            const canonicalName = `${b.space}___${b.title}.parchment`
            const legacyName = `${b.title}.parchment`
            const existingDf = driveFiles.find((f) => f.name === canonicalName || f.name === legacyName)
            const uploadName = existingDf?.name || canonicalName

            options?.onProgress?.(`Checking ${b.space}/${b.title}...`)
            try {
              const bRes = await fetch(
                `/api/board?space=${encodeURIComponent(b.space)}&title=${encodeURIComponent(b.title)}`
              )
              if (bRes.ok) {
                const bContent = await bRes.text()
                let assetUploaded = false

                if (assetsFolderId) {
                  try {
                    const parsedBoard = JSON.parse(bContent)
                    const referencedAssets = collectReferencedAssetFilenames(parsedBoard)
                    for (const assetName of referencedAssets) {
                      if (!driveAssetNames.has(assetName)) {
                        options?.onProgress?.(`Syncing media ${assetName.slice(0, 12)}...`)
                        const localRes = await fetch(`/api/assets/${encodeURIComponent(assetName)}`)
                        if (localRes.ok) {
                          const buf = await localRes.arrayBuffer()
                          const mime = localRes.headers.get('Content-Type') || 'application/octet-stream'
                          const uploadedId = await uploadBinaryToGoogleDrive(
                            settings.accessToken!,
                            assetsFolderId,
                            assetName,
                            buf,
                            mime
                          )
                          if (uploadedId) {
                            driveAssetNames.add(assetName)
                            assetUploaded = true
                          }
                        }
                      }
                    }
                  } catch {}
                }

                const localMs = Date.parse(b.updatedAt || '') || 0
                const remoteMs = existingDf ? Date.parse(existingDf.modifiedTime || '') || 0 : 0
                const shouldUploadBoard =
                  !existingDf || remoteMs === 0 || (localMs > 0 && localMs > remoteMs + 2000)

                if (shouldUploadBoard) {
                  options?.onProgress?.(`Uploading ${b.title}...`)
                  const uploadedBoardId = await uploadFileToGoogleDrive(
                    settings.accessToken!,
                    folderId,
                    uploadName,
                    bContent,
                    existingDf?.id
                  )
                  if (uploadedBoardId || assetUploaded) {
                    pushed++
                  }
                } else if (assetUploaded) {
                  pushed++
                }
              }
            } catch (e) {
              console.warn(`Error pushing ${b.title}:`, e)
            }
          }
        }
      }
    } else {
      // Offline / Simulated Test Sync
      const manifest = getCachedRemoteManifest() || {
        version: 1,
        lastUpdated: new Date().toISOString(),
        updatedByDeviceId: settings.deviceId,
        updatedByDeviceName: settings.deviceName,
        boards: {},
      }

      if (direction === 'both' || direction === 'pull') {
        for (const remoteEntry of Object.values(manifest.boards)) {
          if (manifest.updatedByDeviceId === settings.deviceId) continue
          options?.onProgress?.(`Archiving safety snapshot for ${remoteEntry.title}...`)
          await createPreSyncBackup(remoteEntry.space, remoteEntry.title)
          pulled++
        }
      }

      if (direction === 'both' || direction === 'push') {
        options?.onProgress?.('Uploading board state...')
        for (const b of boards) {
          const key = `${b.space}:${b.title}`
          manifest.boards[key] = {
            space: b.space,
            title: b.title,
            updatedAt: b.updatedAt,
            hash: 'hash_' + Date.now().toString(36),
            size: 50000,
          }
          pushed++
        }
      }

      manifest.lastUpdated = new Date().toISOString()
      manifest.updatedByDeviceId = settings.deviceId
      manifest.updatedByDeviceName = settings.deviceName
      saveCachedRemoteManifest(manifest)
    }

    const nowIso = new Date().toISOString()
    saveDriveSyncSettings({ lastSyncedAt: nowIso })

    options?.onProgress?.('Sync complete!')
    window.dispatchEvent(new CustomEvent('parchment_sync_completed', {
      detail: { pulled, pushed, timestamp: nowIso }
    }))

    window.dispatchEvent(new CustomEvent('parchment:toast', {
      detail: { text: `Google Drive sync complete (${pulled} in, ${pushed} out)`, icon: '☁' }
    }))

    try {
      const notifModule = await import('./notificationStore')
      notifModule.addNotification({
        title: 'Google Drive Synced',
        message: `Successfully synchronized ${pulled} inbound and ${pushed} outbound boards.`,
        type: 'sync',
      })
    } catch {}

    return { success: true, pulled, pushed }
  } catch (err: any) {
    const errorMsg = err?.message || 'Sync failed'
    window.dispatchEvent(new CustomEvent('parchment:toast', {
      detail: { text: `Sync error: ${errorMsg}`, icon: '⚠️' }
    }))
    try {
      const notifModule = await import('./notificationStore')
      notifModule.addNotification({
        title: 'Sync Warning',
        message: `Could not sync with Google Drive: ${errorMsg}`,
        type: 'warning',
      })
    } catch {}
    return { success: false, pulled, pushed, error: errorMsg }
  }
}

export interface DriveStorageFileEntry {
  id: string
  name: string
  bytes: number
  modifiedTime: string
  kind: 'board' | 'asset' | 'other'
}

export interface DriveStorageUsage {
  connected: boolean
  authExpired?: boolean
  folderFound: boolean
  folderName: string
  folderId: string | null
  totalDriveBytes: number
  boardsBytes: number
  boardsCount: number
  assetsBytes: number
  assetsCount: number
  quotaLimitBytes: number | null
  quotaUsedBytes: number | null
  quotaUsedInDriveBytes: number | null
  files: DriveStorageFileEntry[]
  checkedAt: string
  error?: string
}

/**
 * Read-only inspection of how much space Parchment boards and .assets/ occupy on Google Drive,
 * plus the user's overall Google Drive quota (via `/drive/v3/about`). Never creates folders.
 */
export async function fetchGoogleDriveStorageUsage(): Promise<DriveStorageUsage> {
  const settings = getDriveSyncSettings()
  const folderName = settings.targetFolderName || 'Parchment'
  const checkedAt = new Date().toISOString()
  const isConnectedAccount = Boolean(settings.userEmail || settings.accessToken)
  const isRealToken = Boolean(settings.accessToken && !settings.accessToken.startsWith('token_'))

  if (!settings.accessToken || !isRealToken) {
    return {
      connected: false,
      folderFound: false,
      folderName,
      folderId: null,
      totalDriveBytes: 0,
      boardsBytes: 0,
      boardsCount: 0,
      assetsBytes: 0,
      assetsCount: 0,
      quotaLimitBytes: null,
      quotaUsedBytes: null,
      quotaUsedInDriveBytes: null,
      files: [],
      checkedAt,
      error: isConnectedAccount && !isRealToken
        ? 'Reconnect with Google OAuth to inspect live Drive storage.'
        : undefined,
    }
  }

  const token = settings.accessToken
  let quotaLimitBytes: number | null = null
  let quotaUsedBytes: number | null = null
  let quotaUsedInDriveBytes: number | null = null

  try {
    const aboutRes = await fetch('https://www.googleapis.com/drive/v3/about?fields=storageQuota', {
      headers: { Authorization: `Bearer ${token}` },
    })
    if (aboutRes.status === 401) {
      return {
        connected: true,
        authExpired: true,
        folderFound: false,
        folderName,
        folderId: null,
        totalDriveBytes: 0,
        boardsBytes: 0,
        boardsCount: 0,
        assetsBytes: 0,
        assetsCount: 0,
        quotaLimitBytes: null,
        quotaUsedBytes: null,
        quotaUsedInDriveBytes: null,
        files: [],
        checkedAt,
        error: 'Google Drive session expired (401). Please reconnect Google Drive.',
      }
    }
    if (aboutRes.ok) {
      const aboutData = await aboutRes.json()
      const q = aboutData?.storageQuota
      if (q) {
        const limitNum = Number(q.limit)
        const usageNum = Number(q.usage)
        const inDriveNum = Number(q.usageInDrive)
        if (Number.isFinite(limitNum) && limitNum > 0) quotaLimitBytes = limitNum
        if (Number.isFinite(usageNum) && usageNum >= 0) quotaUsedBytes = usageNum
        if (Number.isFinite(inDriveNum) && inDriveNum >= 0) quotaUsedInDriveBytes = inDriveNum
      }
    }

    const rootFolder = await findGoogleDriveFolder(token, folderName)
    if (rootFolder.unauthorized) {
      return {
        connected: true,
        authExpired: true,
        folderFound: false,
        folderName,
        folderId: null,
        totalDriveBytes: 0,
        boardsBytes: 0,
        boardsCount: 0,
        assetsBytes: 0,
        assetsCount: 0,
        quotaLimitBytes,
        quotaUsedBytes,
        quotaUsedInDriveBytes,
        files: [],
        checkedAt,
        error: 'Google Drive session expired (401). Please reconnect Google Drive.',
      }
    }

    if (!rootFolder.id) {
      return {
        connected: true,
        folderFound: false,
        folderName,
        folderId: null,
        totalDriveBytes: 0,
        boardsBytes: 0,
        boardsCount: 0,
        assetsBytes: 0,
        assetsCount: 0,
        quotaLimitBytes,
        quotaUsedBytes,
        quotaUsedInDriveBytes,
        files: [],
        checkedAt,
      }
    }

    const folderId = rootFolder.id
    const [rootFiles, assetsFolder] = await Promise.all([
      listGoogleDriveFiles(token, folderId),
      findGoogleDriveFolder(token, '.assets', folderId),
    ])
    const assetFiles = assetsFolder.id
      ? await listGoogleDriveFiles(token, assetsFolder.id)
      : []

    let boardsBytes = 0
    let boardsCount = 0
    let otherBytes = 0
    let assetsBytes = 0
    let assetsCount = 0
    const files: DriveStorageFileEntry[] = []

    for (const f of rootFiles) {
      if (f.mimeType === 'application/vnd.google-apps.folder') continue
      const bytes = Math.max(0, Number(f.size) || 0)
      const isManifest = f.name === 'parchment_sync_manifest.json'
      const isBoard = !isManifest && (f.name.endsWith('.parchment') || f.name.endsWith('.json'))
      if (isBoard) {
        boardsCount += 1
        boardsBytes += bytes
        files.push({
          id: f.id,
          name: f.name,
          bytes,
          modifiedTime: f.modifiedTime || '',
          kind: 'board',
        })
      } else {
        otherBytes += bytes
        files.push({
          id: f.id,
          name: f.name,
          bytes,
          modifiedTime: f.modifiedTime || '',
          kind: 'other',
        })
      }
    }

    for (const af of assetFiles) {
      if (af.mimeType === 'application/vnd.google-apps.folder') continue
      const bytes = Math.max(0, Number(af.size) || 0)
      assetsCount += 1
      assetsBytes += bytes
      files.push({
        id: af.id,
        name: `.assets/${af.name}`,
        bytes,
        modifiedTime: af.modifiedTime || '',
        kind: 'asset',
      })
    }

    files.sort((a, b) => b.bytes - a.bytes || a.name.localeCompare(b.name))
    const totalDriveBytes = boardsBytes + assetsBytes + otherBytes

    return {
      connected: true,
      folderFound: true,
      folderName,
      folderId,
      totalDriveBytes,
      boardsBytes,
      boardsCount,
      assetsBytes,
      assetsCount,
      quotaLimitBytes,
      quotaUsedBytes,
      quotaUsedInDriveBytes,
      files,
      checkedAt,
    }
  } catch (err: any) {
    return {
      connected: true,
      folderFound: false,
      folderName,
      folderId: null,
      totalDriveBytes: 0,
      boardsBytes: 0,
      boardsCount: 0,
      assetsBytes: 0,
      assetsCount: 0,
      quotaLimitBytes,
      quotaUsedBytes,
      quotaUsedInDriveBytes,
      files: [],
      checkedAt,
      error: err?.message || 'Failed to inspect Google Drive usage',
    }
  }
}
