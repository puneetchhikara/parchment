/**
 * Parchment Auto-Updater Manager
 * Checks GitHub Releases / fallback manifest for updates, notifies once per release,
 * flushes open boards before upgrade, and drives atomic replacement via launcher.rs.
 */

import { addNotification, getNotifications } from './notificationStore'

export interface UpdateCheckResult {
  ok: boolean
  offline?: boolean
  currentVersion: string
  latestVersion?: string
  updateAvailable: boolean
  pubDate?: string
  breaking?: boolean
  breakingNotice?: string
  notes?: string[]
  platform?: string
  downloadUrl?: string
  sha256?: string
  releaseUrl?: string
  canAutoInstall?: boolean
  checkedAt?: number
  error?: string
}

export type UpdaterInstallState =
  | 'idle'
  | 'checking'
  | 'downloading'
  | 'verifying'
  | 'backing_up'
  | 'installing'
  | 'restarting'
  | 'error'

export interface UpdateInstallStatus {
  state: UpdaterInstallState
  percent: number
  message: string
  targetVersion?: string
  backupPath?: string
  backupCount?: number
  error?: string
}

export interface UpdaterPreferences {
  autoCheck: boolean
  skippedVersion: string
}

const PREFS_KEY = 'parchment_updater_prefs_v1'
const CACHE_KEY = 'parchment_updater_last_check_v1'
const DEFAULT_RELEASE_URL = 'https://github.com/puneetchhikara/parchment/releases/latest'

export function getAppVersion(): string {
  try {
    if (typeof __PARCHMENT_VERSION__ !== 'undefined' && __PARCHMENT_VERSION__) {
      return __PARCHMENT_VERSION__
    }
  } catch {
    // ignore
  }
  return '1.0.0'
}

export function getUpdaterPreferences(): UpdaterPreferences {
  try {
    const raw = localStorage.getItem(PREFS_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      return {
        autoCheck: parsed.autoCheck !== false,
        skippedVersion: typeof parsed.skippedVersion === 'string' ? parsed.skippedVersion : '',
      }
    }
  } catch {
    // ignore
  }
  return { autoCheck: true, skippedVersion: '' }
}

export function saveUpdaterPreferences(prefs: UpdaterPreferences): void {
  try {
    localStorage.setItem(PREFS_KEY, JSON.stringify(prefs))
  } catch {
    // ignore
  }
  emitUpdateStateChanged()
}

export function setAutoCheckUpdates(enabled: boolean): UpdaterPreferences {
  const next = { ...getUpdaterPreferences(), autoCheck: enabled }
  saveUpdaterPreferences(next)
  return next
}

export function skipUpdateVersion(version: string): UpdaterPreferences {
  const next = { ...getUpdaterPreferences(), skippedVersion: version }
  saveUpdaterPreferences(next)
  return next
}

export function clearSkippedVersion(): UpdaterPreferences {
  const next = { ...getUpdaterPreferences(), skippedVersion: '' }
  saveUpdaterPreferences(next)
  return next
}

export function getCachedUpdateState(): UpdateCheckResult | null {
  try {
    const raw = localStorage.getItem(CACHE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw) as UpdateCheckResult
      if (parsed && typeof parsed.currentVersion === 'string') {
        return parsed
      }
    }
  } catch {
    // ignore
  }
  return null
}

function setCachedUpdateState(res: UpdateCheckResult): void {
  try {
    localStorage.setItem(CACHE_KEY, JSON.stringify(res))
  } catch {
    // ignore
  }
  emitUpdateStateChanged(res)
}

function emitUpdateStateChanged(res?: UpdateCheckResult | null): void {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(
      new CustomEvent('parchment:update-state-changed', {
        detail: res ?? getCachedUpdateState(),
      })
    )
  }
}

export function isActionableUpdate(info: UpdateCheckResult | null): boolean {
  if (!info || !info.updateAvailable || !info.latestVersion) return false
  const prefs = getUpdaterPreferences()
  return prefs.skippedVersion !== info.latestVersion
}

export function subscribeUpdater(listener: (info: UpdateCheckResult | null) => void): () => void {
  const handler = () => listener(getCachedUpdateState())
  window.addEventListener('parchment:update-state-changed', handler)
  return () => window.removeEventListener('parchment:update-state-changed', handler)
}

function notifyOnceForUpdate(info: UpdateCheckResult): void {
  if (!info.updateAvailable || !info.latestVersion) return
  const prefs = getUpdaterPreferences()
  if (prefs.skippedVersion === info.latestVersion) return

  const dedupeKey = `update-available-${info.latestVersion}`
  const existing = getNotifications().some((n) => n.metadata?.dedupeKey === dedupeKey)
  if (existing) return

  const firstNote = info.notes && info.notes.length > 0 ? info.notes[0] : 'Click to review release notes and update safely.'
  addNotification({
    title: `Parchment v${info.latestVersion} available`,
    message: info.breaking
      ? `Includes breaking changes: ${info.breakingNotice || firstNote}`
      : `${firstNote} Your boards are backed up automatically before updating.`,
    type: 'update',
    actionLabel: 'Review Update',
    metadata: {
      dedupeKey,
      updateVersion: info.latestVersion,
      breaking: Boolean(info.breaking),
    },
  })
}

export async function checkForUpdates(options?: { force?: boolean; silent?: boolean }): Promise<UpdateCheckResult> {
  const force = Boolean(options?.force)
  const fallback: UpdateCheckResult = {
    ok: false,
    offline: true,
    currentVersion: getAppVersion(),
    updateAvailable: false,
    releaseUrl: DEFAULT_RELEASE_URL,
    checkedAt: Date.now(),
  }

  try {
    const endpoint = force ? '/api/updater/check?force=1' : '/api/updater/check'
    const resp = await fetch(endpoint, { cache: 'no-store' })
    if (!resp.ok) {
      return fallback
    }
    const data = (await resp.json()) as UpdateCheckResult
    setCachedUpdateState(data)
    if (data.updateAvailable) {
      notifyOnceForUpdate(data)
    }
    return data
  } catch (err) {
    const errRes: UpdateCheckResult = {
      ...fallback,
      error: err instanceof Error ? err.message : 'Unable to check for updates',
    }
    if (!options?.silent) {
      setCachedUpdateState(errRes)
    }
    return errRes
  }
}

export async function fetchUpdaterStatus(): Promise<UpdateInstallStatus> {
  const resp = await fetch('/api/updater/status', { cache: 'no-store' })
  if (!resp.ok) {
    throw new Error('Could not read updater progress')
  }
  return (await resp.json()) as UpdateInstallStatus
}

export async function startUpdateInstall(
  info: UpdateCheckResult,
  onProgress?: (status: UpdateInstallStatus) => void
): Promise<UpdateInstallStatus> {
  if (!info.downloadUrl || !info.latestVersion) {
    throw new Error('No update package URL found for this platform.')
  }

  // Ask any open canvas to flush pending edits to disk before backing up & replacing binary
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new CustomEvent('parchment:flush-before-update'))
  }
  await new Promise((resolve) => setTimeout(resolve, 350))

  onProgress?.({
    state: 'downloading',
    percent: 10,
    message: `Starting update to v${info.latestVersion}...`,
    targetVersion: info.latestVersion,
  })

  const startResp = await fetch('/api/updater/install', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({
      url: info.downloadUrl,
      sha256: info.sha256 || '',
      version: info.latestVersion,
    }),
  })
  const startData = await startResp.json().catch(() => ({}))
  if (!startResp.ok || !startData.ok) {
    throw new Error(startData.error || 'Failed to start update installation.')
  }

  while (true) {
    await new Promise((resolve) => setTimeout(resolve, 400))
    const status = await fetchUpdaterStatus()
    onProgress?.(status)
    if (status.state === 'restarting' || status.state === 'error' || status.state === 'idle') {
      return status
    }
  }
}

let startupScheduled = false

export function scheduleStartupUpdateCheck(): void {
  if (startupScheduled || typeof window === 'undefined') return
  startupScheduled = true
  const prefs = getUpdaterPreferences()
  if (!prefs.autoCheck) return

  window.setTimeout(() => {
    void checkForUpdates({ silent: true })
  }, 4000)
}
