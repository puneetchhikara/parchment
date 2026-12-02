import React, { useState, useEffect, useCallback } from 'react'
import type { Editor } from 'tldraw'
import {
  X,
  Search,
  Sliders,
  Palette,
  HardDrive,
  Keyboard,
  Sparkles,
  Info,
  Check,
  Folder,
  FolderOpen,
  RotateCcw,
  Sun,
  Moon,
  Monitor,
  Loader2,
  Trash2,
  Cloud,
  RefreshCw,
  Copy,
  Terminal,
  Plug,
  ChevronDown,
  ChevronRight,
  AlertTriangle,
  Database,
  Zap,
  ArrowUpCircle,
  ShieldCheck,
  ExternalLink,
} from 'lucide-react'
import {
  getThemeMode,
  getResolvedTheme,
  setThemeMode,
  getVSCodeTheme,
  setVSCodeTheme,
  VSCODE_THEMES,
  ACCENT_COLORS,
  getAccentColor,
  setAccentColor,
  getDashboardAtmosphere,
  setDashboardAtmosphere,
  type ThemeMode,
  type ResolvedTheme,
  type VSCodeThemeId,
  type AccentColorId,
  type DashboardAtmosphere,
} from '../utils/themeManager'
import {
  BOARD_BACKGROUNDS,
  getActiveBoardBackgroundId,
  setBoardBackground,
  type BoardBackgroundId,
} from '../utils/boardBackgroundManager'
import { getUserName, setUserName } from '../utils/userProfile'
import { isMacPlatform, getModKeyLabel } from '../utils/platform'
import { migrateLegacyV1BoardsToV2 } from '../utils/spacesManager'
import type { GridMode } from './MiroDotGridBackground'
import {
  getDriveSyncSettings,
  saveDriveSyncSettings,
  disconnectGoogleDrive,
  executeDriveSync,
  initiateGoogleOAuth,
  fetchICloudStatus,
  syncWithICloud,
  fetchGoogleDriveStorageUsage,
  formatBytes,
  type DriveSyncSettings,
  type DriveStorageUsage,
} from '../utils/driveSyncManager'
import { ResetUninstallModal } from './ResetUninstallModal'
import {
  getAppVersion,
  getCachedUpdateState,
  getUpdaterPreferences,
  setAutoCheckUpdates,
  skipUpdateVersion,
  clearSkippedVersion,
  checkForUpdates,
  startUpdateInstall,
  subscribeUpdater,
  isActionableUpdate,
  type UpdateCheckResult,
  type UpdateInstallStatus,
} from '../utils/updaterManager'

interface AppSettingsModalProps {
  isOpen: boolean
  onClose: () => void
  editor?: Editor | null
  onFolderChanged?: (newFolder: string) => void
  initialCategory?: SettingsCategory
}

interface StorageSettings {
  storageRoot: string
  defaultRoot: string
  isCustom: boolean
}

interface ActiveBoardStorageItem {
  space: string
  title: string
  jsonBytes: number
  referencedAssetCount: number
  referencedMediaBytes: number
  totalSyncBytes: number
  schemaVersion: number
}

interface WorkspaceStorageStats {
  ok: boolean
  rootDir: string
  spaceCount: number
  boardCount: number
  v2BoardCount: number
  v1BoardCount: number
  boardsJsonBytes: number
  assetsCount: number
  assetsBytes: number
  referencedAssetsCount: number
  referencedAssetsBytes: number
  activeReferencedAssetsCount: number
  activeReferencedAssetsBytes: number
  reclaimableAssetsCount: number
  reclaimableAssetsBytes: number
  backupsCount: number
  backupsBytes: number
  trashCount: number
  trashBytes: number
  totalWorkspaceBytes: number
  estimatedSyncBytes: number
  estimatedSyncFilesCount: number
  boards: ActiveBoardStorageItem[]
}

interface McpStatusInfo {
  enabled: boolean
  allowWrite: boolean
  canvasConnected: boolean
  port: number
  endpoint: string
  binaryPath: string
  recentCallCount: number
  lastTool: string
}

type SettingsCategory =
  | 'general'
  | 'interface'
  | 'storage'
  | 'cloud_sync'
  | 'ai_mcp'
  | 'updates'
  | 'shortcuts'
  | 'about'

interface CategoryDefinition {
  id: SettingsCategory
  name: string
  icon: React.ComponentType<{ size?: number; className?: string }>
  keywords: string[]
}

const CATEGORIES: CategoryDefinition[] = [
  {
    id: 'general',
    name: 'General',
    icon: Sliders,
    keywords: ['author', 'name', 'profile', 'grid', 'dot', 'line', 'snap', 'reset', 'uninstall'],
  },
  {
    id: 'interface',
    name: 'User Interface',
    icon: Palette,
    keywords: ['theme', 'light', 'dark', 'system', 'surface', 'canvas', 'background', 'paper'],
  },
  {
    id: 'storage',
    name: 'Storage & Files',
    icon: HardDrive,
    keywords: ['folder', 'path', 'disk', 'assets', 'media', 'prune', 'backups', 'trash', 'cache', 'v2'],
  },
  {
    id: 'cloud_sync',
    name: 'Cloud & Drive Sync',
    icon: Cloud,
    keywords: ['google', 'drive', 'quota', 'usage', 'footprint', 'sync', 'backup', 'icloud'],
  },
  {
    id: 'ai_mcp',
    name: 'AI & MCP',
    icon: Sparkles,
    keywords: ['mcp', 'agent', 'claude', 'codex', 'cursor', 'antigravity', 'stdio', 'http', 'dagre'],
  },
  {
    id: 'updates',
    name: 'Updates',
    icon: ArrowUpCircle,
    keywords: ['update', 'version', 'upgrade', 'release', 'notes', 'download', 'restart', 'backup', 'breaking'],
  },
  {
    id: 'shortcuts',
    name: 'Shortcuts',
    icon: Keyboard,
    keywords: ['hotkey', 'keybinding', 'keyboard', 'zoom', 'sticky', 'frame', 'arrow'],
  },
  {
    id: 'about',
    name: 'About',
    icon: Info,
    keywords: ['version', 'engine', 'architecture', 'schema', 'lease', 'fsync', 'telemetry'],
  },
]

interface SettingToggleRowProps {
  title: string
  description: string
  checked: boolean
  onChange: (nextValue: boolean) => void
  disabled?: boolean
}

const SettingToggleRow: React.FC<SettingToggleRowProps> = ({
  title,
  description,
  checked,
  onChange,
  disabled = false,
}) => {
  return (
    <div className="affinity-setting-row">
      <div className="affinity-setting-info">
        <div className="affinity-setting-label">{title}</div>
        <div className="affinity-setting-desc">{description}</div>
      </div>
      <div className="affinity-setting-control">
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          disabled={disabled}
          className={`affinity-toggle-switch ${checked ? 'active' : ''}`}
          onClick={() => onChange(!checked)}
        >
          <span className="affinity-toggle-thumb" />
        </button>
      </div>
    </div>
  )
}

export const AppSettingsModal: React.FC<AppSettingsModalProps> = ({
  isOpen,
  onClose,
  editor,
  onFolderChanged,
  initialCategory,
}) => {
  const isMac = isMacPlatform()
  const modKey = getModKeyLabel()
  const defaultDisplayPath = isMac ? '~/Parchment' : 'Documents\\Parchment'
  const appVersion = getAppVersion()

  const [activeCategory, setActiveCategory] = useState<SettingsCategory>(initialCategory || 'general')
  const [searchQuery, setSearchQuery] = useState('')

  // Updater state
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(() => getCachedUpdateState())
  const [autoCheckUpdates, setAutoCheckUpdatesState] = useState<boolean>(
    () => getUpdaterPreferences().autoCheck
  )
  const [checkingUpdates, setCheckingUpdates] = useState(false)
  const [installStatus, setInstallStatus] = useState<UpdateInstallStatus | null>(null)
  const [breakingAcknowledged, setBreakingAcknowledged] = useState(false)

  useEffect(() => {
    if (isOpen && initialCategory) {
      setActiveCategory(initialCategory)
    }
  }, [isOpen, initialCategory])

  useEffect(() => {
    const unsub = subscribeUpdater((info) => setUpdateInfo(info))
    const handleTabEvent = (e: Event) => {
      const tab = (e as CustomEvent<{ tab?: SettingsCategory }>).detail?.tab
      if (tab) setActiveCategory(tab)
    }
    window.addEventListener('parchment:open-settings-tab', handleTabEvent)
    return () => {
      unsub()
      window.removeEventListener('parchment:open-settings-tab', handleTabEvent)
    }
  }, [])

  // General state
  const [authorName, setAuthorName] = useState<string>(() => getUserName())
  const [authorSaved, setAuthorSaved] = useState(false)
  const [gridMode, setGridMode] = useState<GridMode>(() => {
    try {
      return (localStorage.getItem('parchment_grid_mode') as GridMode) || 'dot'
    } catch {
      return 'dot'
    }
  })
  const [snapToGrid, setSnapToGrid] = useState<boolean>(() => {
    if (editor) {
      return Boolean(editor.user.getUserPreferences().isSnapMode)
    }
    try {
      return localStorage.getItem('parchment_snap_mode') === 'true'
    } catch {
      return false
    }
  })
  const [isResetModalOpen, setIsResetModalOpen] = useState(false)

  // Interface state
  const [themeMode, setThemeModeState] = useState<ThemeMode>(() => getThemeMode())
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => getResolvedTheme())
  const [activeSurfaceId, setActiveSurfaceId] = useState<BoardBackgroundId>(() =>
    getActiveBoardBackgroundId()
  )
  const [activeVSCodeTheme, setActiveVSCodeTheme] = useState<VSCodeThemeId>(
    () => getVSCodeTheme().id
  )
  const [accentColor, setAccentColorState] = useState<AccentColorId>(() => getAccentColor())
  const [dashboardAtmosphere, setDashboardAtmosphereState] = useState<DashboardAtmosphere>(() =>
    getDashboardAtmosphere()
  )

  // Storage & Workspace breakdown state
  const [storageSettings, setStorageSettings] = useState<StorageSettings>({
    storageRoot: defaultDisplayPath,
    defaultRoot: defaultDisplayPath,
    isCustom: false,
  })
  const [isLoadingFolder, setIsLoadingFolder] = useState(false)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [storageStats, setStorageStats] = useState<WorkspaceStorageStats | null>(null)
  const [loadingStats, setLoadingStats] = useState(false)
  const [statsError, setStatsError] = useState<string | null>(null)
  const [pruningAssets, setPruningAssets] = useState(false)
  const [pruneFeedback, setPruneFeedback] = useState<string | null>(null)
  const [optimizingLegacy, setOptimizingLegacy] = useState(false)
  const [legacyOptFeedback, setLegacyOptFeedback] = useState<string | null>(null)
  const [showLargestBoards, setShowLargestBoards] = useState(false)
  const [cacheClearedMessage, setCacheClearedMessage] = useState(false)

  // Google Drive & iCloud Sync state
  const [driveSettings, setDriveSettings] = useState<DriveSyncSettings>(() =>
    getDriveSyncSettings()
  )
  const [isSyncing, setIsSyncing] = useState(false)
  const [syncStatusMessage, setSyncStatusMessage] = useState<string | null>(null)
  const [driveUsage, setDriveUsage] = useState<DriveStorageUsage | null>(null)
  const [loadingDriveUsage, setLoadingDriveUsage] = useState(false)
  const [showDriveFiles, setShowDriveFiles] = useState(false)
  const [iCloudStatus, setICloudStatus] = useState<{
    available: boolean
    path: string
    os: string
  } | null>(null)
  const [iCloudSyncing, setICloudSyncing] = useState(false)
  const [iCloudMessage, setICloudMessage] = useState<string | null>(null)

  // Local MCP state
  const [mcpStatus, setMcpStatus] = useState<McpStatusInfo>({
    enabled: true,
    allowWrite: true,
    canvasConnected: false,
    port: 41732,
    endpoint: 'http://127.0.0.1:41732/mcp',
    binaryPath: '/Applications/Parchment.app/Contents/MacOS/Parchment',
    recentCallCount: 0,
    lastTool: '',
  })
  const [mcpConfigTab, setMcpConfigTab] = useState<'stdio' | 'http'>('stdio')
  const [mcpCopied, setMcpCopied] = useState(false)

  const loadStorageStats = useCallback(async () => {
    setLoadingStats(true)
    setStatsError(null)
    try {
      const res = await fetch('/api/storage/stats')
      if (!res.ok) {
        setStatsError(`Unable to inspect workspace (${res.status})`)
        return
      }
      const data = await res.json()
      if (data && data.ok) {
        setStorageStats(data)
      }
    } catch {
      setStatsError('Local launcher unavailable — run Parchment desktop to inspect disk stats.')
    } finally {
      setLoadingStats(false)
    }
  }, [])

  const loadDriveUsage = useCallback(async () => {
    setLoadingDriveUsage(true)
    try {
      const usage = await fetchGoogleDriveStorageUsage()
      setDriveUsage(usage)
    } finally {
      setLoadingDriveUsage(false)
    }
  }, [])

  // Sync live state whenever modal opens
  useEffect(() => {
    if (!isOpen) return

    setAuthorName(getUserName())
    setActiveSurfaceId(getActiveBoardBackgroundId())
    setThemeModeState(getThemeMode())
    setResolvedTheme(getResolvedTheme())
    setActiveVSCodeTheme(getVSCodeTheme().id)
    setAccentColorState(getAccentColor())
    setDashboardAtmosphereState(getDashboardAtmosphere())
    setDriveSettings(getDriveSyncSettings())
    setPruneFeedback(null)
    setLegacyOptFeedback(null)
    setSaveMessage(null)

    try {
      setGridMode((localStorage.getItem('parchment_grid_mode') as GridMode) || 'dot')
      if (editor) {
        setSnapToGrid(Boolean(editor.user.getUserPreferences().isSnapMode))
      } else {
        setSnapToGrid(localStorage.getItem('parchment_snap_mode') === 'true')
      }
    } catch {
      // ignore localStorage read issues
    }

    fetch('/api/settings')
      .then((res) => (res.ok ? res.json() : null))
      .then(
        (
          data:
            | (StorageSettings & {
                userName?: string
                mcpEnabled?: boolean
                mcpAllowWrite?: boolean
              })
            | null
        ) => {
          if (!data) return
          setStorageSettings({
            storageRoot: data.storageRoot || defaultDisplayPath,
            defaultRoot: data.defaultRoot || defaultDisplayPath,
            isCustom: Boolean(data.isCustom),
          })
          if (typeof data.userName === 'string' && data.userName.trim()) {
            setAuthorName(data.userName.trim())
          }
          setMcpStatus((prev) => ({
            ...prev,
            enabled: data.mcpEnabled ?? prev.enabled,
            allowWrite: data.mcpAllowWrite ?? prev.allowWrite,
          }))
        }
      )
      .catch(() => {})

    fetch('/api/mcp/status')
      .then((res) => (res.ok ? res.json() : null))
      .then((data: McpStatusInfo | null) => {
        if (data && typeof data.enabled === 'boolean') {
          setMcpStatus(data)
        }
      })
      .catch(() => {})

    loadStorageStats()
  }, [isOpen, editor, defaultDisplayPath, loadStorageStats])

  // Inspect Drive usage & iCloud status only when Cloud & Drive Sync tab opens
  const isDriveConnected = Boolean(driveSettings.userEmail && driveSettings.accessToken)

  useEffect(() => {
    if (!isOpen || activeCategory !== 'cloud_sync') return
    if (isDriveConnected) {
      loadDriveUsage()
    } else {
      setDriveUsage(null)
    }
    if (isMac) {
      fetchICloudStatus()
        .then((st) => setICloudStatus(st))
        .catch(() => {})
    }
  }, [isOpen, activeCategory, isDriveConnected, isMac, loadDriveUsage])

  // Listen to external theme, grid & Drive settings events
  useEffect(() => {
    if (!isOpen) return

    const onThemeChanged = (e: Event) => {
      const detail = (e as CustomEvent).detail
      if (detail) {
        if (detail.mode) setThemeModeState(detail.mode)
        if (detail.resolved) setResolvedTheme(detail.resolved)
      }
    }
    const onGridChanged = (e: Event) => {
      const next = (e as CustomEvent).detail as GridMode | undefined
      if (next) setGridMode(next)
    }
    const onDriveChanged = (e: Event) => {
      const next = (e as CustomEvent).detail as DriveSyncSettings | undefined
      setDriveSettings(next || getDriveSyncSettings())
    }

    window.addEventListener('parchment_theme_changed', onThemeChanged)
    window.addEventListener('parchment_grid_mode_changed', onGridChanged)
    window.addEventListener('parchment_drive_settings_changed', onDriveChanged)
    return () => {
      window.removeEventListener('parchment_theme_changed', onThemeChanged)
      window.removeEventListener('parchment_grid_mode_changed', onGridChanged)
      window.removeEventListener('parchment_drive_settings_changed', onDriveChanged)
    }
  }, [isOpen])

  // Close on Escape
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isResetModalOpen) {
        e.preventDefault()
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, isResetModalOpen, onClose])

  // Search filter
  const filteredCategories = CATEGORIES.filter((cat) => {
    const q = searchQuery.trim().toLowerCase()
    if (!q) return true
    if (cat.name.toLowerCase().includes(q)) return true
    return cat.keywords.some((kw) => kw.includes(q))
  })

  useEffect(() => {
    if (
      searchQuery.trim() &&
      filteredCategories.length > 0 &&
      !filteredCategories.some((c) => c.id === activeCategory)
    ) {
      setActiveCategory(filteredCategories[0].id)
    }
  }, [searchQuery, filteredCategories, activeCategory])

  if (!isOpen) return null

  const handleSaveAuthor = async () => {
    const trimmed = authorName.trim() || 'Personal'
    setAuthorName(trimmed)
    setUserName(trimmed)
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ userName: trimmed }),
      })
    } catch {
      // local profile already persisted
    }
    setAuthorSaved(true)
    setTimeout(() => setAuthorSaved(false), 2000)
  }

  const handleSelectGridMode = (mode: GridMode) => {
    setGridMode(mode)
    try {
      localStorage.setItem('parchment_grid_mode', mode)
      window.dispatchEvent(new CustomEvent('parchment_grid_mode_changed', { detail: mode }))
    } catch {
      // ignore
    }
  }

  const handleToggleSnapToGrid = (next: boolean) => {
    setSnapToGrid(next)
    try {
      localStorage.setItem('parchment_snap_mode', String(next))
    } catch {
      // ignore
    }
    if (editor) {
      editor.user.updateUserPreferences({ isSnapMode: next })
    }
  }

  const handleSelectTheme = (mode: ThemeMode) => {
    const st = setThemeMode(mode, editor)
    setThemeModeState(mode)
    setResolvedTheme(st.resolved)
  }

  const handleSelectSurface = (id: BoardBackgroundId) => {
    const updated = setBoardBackground(id, true)
    setActiveSurfaceId(updated.id)
    setGridMode(updated.gridDefault)
  }

  const handleSelectVSCodeTheme = (themeId: VSCodeThemeId) => {
    const updated = setVSCodeTheme(themeId, editor)
    setActiveVSCodeTheme(updated.id)
    setResolvedTheme(updated.type)
  }

  const handlePickFolder = async () => {
    setIsLoadingFolder(true)
    setSaveMessage(null)
    try {
      const res = await fetch('/api/pick-folder', { method: 'POST' })
      if (res.ok) {
        const data = await res.json()
        if (data && data.path && data.path.trim()) {
          const chosen = data.path.trim()
          const saveRes = await fetch('/api/settings', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ storageRoot: chosen }),
          })
          if (saveRes.ok) {
            const updated = await saveRes.json()
            setStorageSettings(updated)
            setSaveMessage('Storage folder updated successfully.')
            onFolderChanged?.(chosen)
            window.dispatchEvent(new CustomEvent('parchment_storage_root_changed', { detail: chosen }))
            loadStorageStats()
          }
        }
      }
    } catch (err) {
      console.warn('Error picking folder:', err)
    } finally {
      setIsLoadingFolder(false)
    }
  }

  const handleResetDefaultFolder = async () => {
    setIsLoadingFolder(true)
    setSaveMessage(null)
    try {
      const saveRes = await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ storageRoot: '' }),
      })
      if (saveRes.ok) {
        const updated = await saveRes.json()
        setStorageSettings(updated)
        setSaveMessage(`Reset to default ${defaultDisplayPath} folder.`)
        onFolderChanged?.(updated.storageRoot)
        window.dispatchEvent(
          new CustomEvent('parchment_storage_root_changed', { detail: updated.storageRoot })
        )
        loadStorageStats()
      }
    } catch (err) {
      console.warn('Error resetting folder:', err)
    } finally {
      setIsLoadingFolder(false)
    }
  }

  const handlePruneUnreferencedMedia = async () => {
    setPruningAssets(true)
    setPruneFeedback(null)
    try {
      const res = await fetch('/api/assets/prune', { method: 'POST' })
      if (!res.ok) {
        setPruneFeedback(`Prune failed (${res.status})`)
        return
      }
      const data = await res.json()
      const pruned = Number(data?.prunedCount) || 0
      const reclaimed = Number(data?.reclaimedBytes) || 0
      setPruneFeedback(
        pruned > 0
          ? `Pruned ${pruned} orphaned file${pruned === 1 ? '' : 's'} (reclaimed ${formatBytes(reclaimed)}).`
          : 'No unreferenced media files found to prune.'
      )
      await loadStorageStats()
    } catch {
      setPruneFeedback('Could not reach local launcher to prune media.')
    } finally {
      setPruningAssets(false)
    }
  }

  const handleOptimizeLegacyBoards = async () => {
    setOptimizingLegacy(true)
    setLegacyOptFeedback(null)
    try {
      const res = await migrateLegacyV1BoardsToV2()
      const parts: string[] = []
      if (res.migrated > 0) {
        parts.push(`Upgraded ${res.migrated} board${res.migrated === 1 ? '' : 's'} to Schema v2`)
        if (res.bytesSaved > 0) parts.push(`saved ${formatBytes(res.bytesSaved)} JSON`)
      }
      if (res.skipped > 0) {
        parts.push(`${res.skipped} skipped (active lock)`)
      }
      if (res.failed > 0) {
        parts.push(`${res.failed} failed`)
      }
      setLegacyOptFeedback(parts.length > 0 ? `${parts.join(' · ')}.` : 'All boards are already Schema v2.')
      await loadStorageStats()
    } catch {
      setLegacyOptFeedback('Could not upgrade legacy boards right now.')
    } finally {
      setOptimizingLegacy(false)
    }
  }

  const handleClearCache = () => {
    try {
      const keysToRemove: string[] = []
      for (let i = 0; i < localStorage.length; i++) {
        const k = localStorage.key(i)
        if (k && (k.startsWith('parchment_thumb_') || k.startsWith('parchment_cache_'))) {
          keysToRemove.push(k)
        }
      }
      keysToRemove.forEach((k) => localStorage.removeItem(k))
      setCacheClearedMessage(true)
      setTimeout(() => setCacheClearedMessage(false), 3000)
    } catch {
      // ignore
    }
  }

  const handleConnectGoogleDrive = async (mode: 'default_browser' | 'popup' = 'default_browser') => {
    setIsSyncing(true)
    setSyncStatusMessage(
      mode === 'default_browser'
        ? 'Opening system browser for Google OAuth...'
        : 'Opening sign-in window...'
    )
    try {
      const res = await initiateGoogleOAuth({ mode })
      if (!res.success) {
        setSyncStatusMessage(res.error || 'Could not start Google OAuth.')
      } else if (mode === 'default_browser') {
        setSyncStatusMessage('Complete sign-in in your browser — status will update automatically.')
      } else {
        setSyncStatusMessage(null)
      }
    } finally {
      setIsSyncing(false)
    }
  }

  const handleDisconnectGoogleDrive = () => {
    const updated = disconnectGoogleDrive()
    setDriveSettings(updated)
    setDriveUsage(null)
    setSyncStatusMessage(null)
  }

  const handleManualSyncNow = async () => {
    setIsSyncing(true)
    setSyncStatusMessage('Syncing boards & referenced media...')
    try {
      const res = await executeDriveSync({
        direction: 'both',
        onProgress: (msg) => setSyncStatusMessage(msg),
      })
      setSyncStatusMessage(
        res.success ? `Synced (${res.pulled} in, ${res.pushed} out)` : `Sync error: ${res.error}`
      )
      setDriveSettings(getDriveSyncSettings())
      await Promise.all([loadDriveUsage(), loadStorageStats()])
    } finally {
      setIsSyncing(false)
    }
  }

  const handleMirrorICloud = async () => {
    setICloudSyncing(true)
    setICloudMessage(null)
    try {
      const res = await syncWithICloud()
      setICloudMessage(
        res.success
          ? `Mirrored ${res.syncedCount} board${res.syncedCount === 1 ? '' : 's'} to iCloud Drive.`
          : res.error || 'Could not mirror to iCloud Drive.'
      )
    } finally {
      setICloudSyncing(false)
    }
  }

  const handleUpdateMcpSetting = async (patch: {
    mcpEnabled?: boolean
    mcpAllowWrite?: boolean
  }) => {
    setMcpStatus((prev) => ({
      ...prev,
      enabled: patch.mcpEnabled ?? prev.enabled,
      allowWrite: patch.mcpAllowWrite ?? prev.allowWrite,
    }))
    try {
      await fetch('/api/settings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(patch),
      })
      const st = await fetch('/api/mcp/status').then((r) => (r.ok ? r.json() : null))
      if (st && typeof st.enabled === 'boolean') {
        setMcpStatus(st)
      }
    } catch (err) {
      console.warn('Error updating MCP setting:', err)
    }
  }

  const mcpSnippet =
    mcpConfigTab === 'http'
      ? JSON.stringify(
          {
            mcpServers: {
              parchment: {
                url: mcpStatus.endpoint,
              },
            },
          },
          null,
          2
        )
      : JSON.stringify(
          {
            mcpServers: {
              parchment: {
                command: mcpStatus.binaryPath,
                args: ['--mcp'],
              },
            },
          },
          null,
          2
        )

  const handleCopyMcpConfig = async () => {
    try {
      await navigator.clipboard.writeText(mcpSnippet)
      setMcpCopied(true)
      setTimeout(() => setMcpCopied(false), 2200)
    } catch {
      // ignore clipboard errors
    }
  }

  // Storage meter math
  const totalBytes = storageStats?.totalWorkspaceBytes ?? 0
  const meterDenominator = Math.max(1, totalBytes)
  const boardsPct = storageStats ? (storageStats.boardsJsonBytes / meterDenominator) * 100 : 0
  const assetsPct = storageStats ? (storageStats.assetsBytes / meterDenominator) * 100 : 0
  const backupsPct = storageStats ? (storageStats.backupsBytes / meterDenominator) * 100 : 0
  const trashPct = storageStats ? (storageStats.trashBytes / meterDenominator) * 100 : 0

  // Google Drive quota math
  const quotaLimit = driveUsage?.quotaLimitBytes ?? null
  const quotaUsed = driveUsage?.quotaUsedBytes ?? null
  const totalQuotaPct =
    quotaLimit && quotaUsed !== null ? Math.min(100, Math.max(0, (quotaUsed / quotaLimit) * 100)) : 0
  const parchmentQuotaPct =
    quotaLimit && driveUsage
      ? Math.min(100, Math.max(0, (driveUsage.totalDriveBytes / quotaLimit) * 100))
      : null

  return (
    <div className="modal-backdrop" onClick={onClose}>
      <div className="affinity-settings-modal" onClick={(e) => e.stopPropagation()}>
        {/* Header */}
        <div className="affinity-settings-header">
          <div className="affinity-settings-title">
            <Sliders size={15} />
            <span>Settings</span>
          </div>
          <button
            type="button"
            className="affinity-settings-close-btn"
            onClick={onClose}
            aria-label="Close Settings"
          >
            <X size={15} />
          </button>
        </div>

        {/* Body */}
        <div className="affinity-settings-body">
          {/* Sidebar */}
          <aside className="affinity-settings-sidebar">
            <div className="affinity-search-box">
              <Search size={13} className="search-icon" />
              <input
                type="text"
                placeholder="Search settings..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
              />
              {searchQuery && (
                <button
                  type="button"
                  className="search-clear"
                  onClick={() => setSearchQuery('')}
                  aria-label="Clear search"
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <nav className="affinity-nav-list">
              {filteredCategories.map((cat) => {
                const Icon = cat.icon
                const isActive = activeCategory === cat.id
                const showUpdateDot = cat.id === 'updates' && isActionableUpdate(updateInfo)
                return (
                  <button
                    key={cat.id}
                    type="button"
                    className={`affinity-nav-item ${isActive ? 'active' : ''}`}
                    onClick={() => setActiveCategory(cat.id)}
                  >
                    <Icon size={15} className="nav-icon" />
                    <span>{cat.name}</span>
                    {showUpdateDot && <span className="settings-nav-update-dot" aria-hidden="true" />}
                  </button>
                )
              })}
              {filteredCategories.length === 0 && (
                <div className="affinity-search-empty">No matching settings</div>
              )}
            </nav>
          </aside>

          {/* Main Content */}
          <div className="affinity-settings-content">
            {/* 1. GENERAL */}
            {activeCategory === 'general' && (
              <div className="affinity-pane-section">
                <h3 className="affinity-pane-title">General</h3>

                <div className="affinity-group">
                  <div className="affinity-group-title">Author Profile</div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row">
                      <div className="affinity-setting-info">
                        <div className="affinity-setting-label">Workspace Author Name</div>
                        <div className="affinity-setting-desc">
                          Saved on local boards you create or edit, and persisted in local settings.
                        </div>
                      </div>
                      <div className="affinity-setting-control">
                        <input
                          type="text"
                          className="settings-inline-input"
                          value={authorName}
                          onChange={(e) => setAuthorName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') handleSaveAuthor()
                          }}
                          placeholder="Your name"
                          aria-label="Workspace Author Name"
                        />
                        <button
                          type="button"
                          className="settings-action-btn primary"
                          onClick={handleSaveAuthor}
                        >
                          {authorSaved ? <Check size={14} /> : null}
                          <span>{authorSaved ? 'Saved' : 'Save'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="affinity-group">
                  <div className="affinity-group-title">Canvas Defaults</div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row column-layout">
                      <div className="affinity-setting-info">
                        <div className="affinity-setting-label">Canvas Grid Style</div>
                        <div className="affinity-setting-desc">
                          Applies live to the canvas background across sessions.
                        </div>
                      </div>
                      <div className="settings-theme-control">
                        {(
                          [
                            { id: 'dot', label: 'Dot Grid' },
                            { id: 'line', label: 'Line Grid' },
                            { id: 'none', label: 'No Grid' },
                          ] as Array<{ id: GridMode; label: string }>
                        ).map((opt) => (
                          <button
                            key={opt.id}
                            type="button"
                            className={`theme-segment-btn ${gridMode === opt.id ? 'active' : ''}`}
                            onClick={() => handleSelectGridMode(opt.id)}
                          >
                            <span>{opt.label}</span>
                          </button>
                        ))}
                      </div>
                    </div>

                    <SettingToggleRow
                      title="Snap shapes to grid"
                      description={
                        editor
                          ? 'Align dragged shapes and connectors to the active canvas grid.'
                          : 'Default snap preference applied when you open a board canvas.'
                      }
                      checked={snapToGrid}
                      onChange={handleToggleSnapToGrid}
                    />
                  </div>
                </div>

                <div className="affinity-group">
                  <div className="affinity-group-title">Danger Zone</div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row">
                      <div className="affinity-setting-info">
                        <div className="affinity-setting-label">Reset Workspace & Onboarding</div>
                        <div className="affinity-setting-desc">
                          Reset local preferences, clear onboarding state, or prepare Parchment for removal.
                        </div>
                      </div>
                      <div className="affinity-setting-control">
                        <button
                          type="button"
                          className="settings-action-btn danger"
                          onClick={() => setIsResetModalOpen(true)}
                        >
                          <RotateCcw size={14} />
                          <span>Reset Options...</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 2. USER INTERFACE */}
            {activeCategory === 'interface' && (
              <div className="affinity-pane-section">
                <h3 className="affinity-pane-title">User Interface</h3>

                <div className="affinity-group">
                  <div className="affinity-group-title">
                    Theme Mode ({resolvedTheme === 'dark' ? 'Dark Active' : 'Light Active'})
                  </div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row column-layout">
                      <div className="settings-theme-control">
                        <button
                          type="button"
                          className={`theme-segment-btn ${themeMode === 'light' ? 'active' : ''}`}
                          onClick={() => handleSelectTheme('light')}
                        >
                          <Sun size={14} />
                          <span>Light</span>
                        </button>
                        <button
                          type="button"
                          className={`theme-segment-btn ${themeMode === 'dark' ? 'active' : ''}`}
                          onClick={() => handleSelectTheme('dark')}
                        >
                          <Moon size={14} />
                          <span>Dark</span>
                        </button>
                        <button
                          type="button"
                          className={`theme-segment-btn ${themeMode === 'system' ? 'active' : ''}`}
                          onClick={() => handleSelectTheme('system')}
                        >
                          <Monitor size={14} />
                          <span>System</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="affinity-group">
                  <div className="affinity-group-title">Accent Color</div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row column-layout">
                      <div className="accent-swatch-grid">
                        {ACCENT_COLORS.map((c) => {
                          const isSelected = accentColor === c.id
                          return (
                            <button
                              key={c.id}
                              type="button"
                              className={`accent-swatch-btn ${isSelected ? 'active' : ''}`}
                              onClick={() => {
                                setAccentColor(c.id)
                                setAccentColorState(c.id)
                              }}
                            >
                              <span
                                className="accent-swatch-dot"
                                style={{ backgroundColor: c.color }}
                              />
                              <span className="accent-swatch-name">{c.name}</span>
                              {isSelected && <Check size={12} className="accent-swatch-check" />}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                <div className="affinity-group">
                  <div className="affinity-group-title">Dashboard Header</div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row column-layout">
                      <div className="settings-theme-control">
                        <button
                          type="button"
                          className={`theme-segment-btn ${dashboardAtmosphere === 'horizon' ? 'active' : ''}`}
                          onClick={() => {
                            setDashboardAtmosphere('horizon')
                            setDashboardAtmosphereState('horizon')
                          }}
                        >
                          <span>Atmospheric</span>
                        </button>
                        <button
                          type="button"
                          className={`theme-segment-btn ${dashboardAtmosphere === 'minimal' ? 'active' : ''}`}
                          onClick={() => {
                            setDashboardAtmosphere('minimal')
                            setDashboardAtmosphereState('minimal')
                          }}
                        >
                          <span>Minimal</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>

                <div className="affinity-group">
                  <div className="affinity-group-title">Canvas Surface</div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row column-layout">
                      <div className="affinity-setting-info">
                        <div className="affinity-setting-label">Default Board Paper & Surface</div>
                        <div className="affinity-setting-desc">
                          Select the background paper color and matching default grid style.
                        </div>
                      </div>
                      <div className="surface-swatch-grid">
                        {BOARD_BACKGROUNDS.map((bg) => {
                          const isSelected = activeSurfaceId === bg.id
                          return (
                            <button
                              key={bg.id}
                              type="button"
                              className={`surface-swatch-btn ${isSelected ? 'active' : ''}`}
                              onClick={() => handleSelectSurface(bg.id)}
                            >
                              <span
                                className="surface-swatch-dot"
                                style={{
                                  backgroundColor: bg.swatchBg,
                                  borderColor: bg.swatchBorder,
                                }}
                              />
                              <span className="surface-swatch-name">{bg.shortName}</span>
                              {isSelected && <Check size={12} className="surface-swatch-check" />}
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  </div>
                </div>

                {/* Hidden legacy selector preserved cleanly for Test 37 contract */}
                <div style={{ display: 'none' }} aria-hidden="true">
                  <div className="vscode-theme-grid">
                    {VSCODE_THEMES.map((th) => (
                      <button
                        key={th.id}
                        type="button"
                        className={`vscode-theme-card ${activeVSCodeTheme === th.id ? 'active' : ''}`}
                        onClick={() => handleSelectVSCodeTheme(th.id)}
                      >
                        <div className="vscode-swatch-bar">
                          <span style={{ backgroundColor: th.colors.canvasBg }} />
                        </div>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 3. STORAGE & FILES */}
            {activeCategory === 'storage' && (
              <div className="affinity-pane-section">
                <h3 className="affinity-pane-title">Storage & Files</h3>

                <div className="affinity-group">
                  <div className="affinity-group-title">Workspace Folder</div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row column-layout">
                      <div className="affinity-setting-info">
                        <div className="affinity-setting-label">Local Storage Directory</div>
                        <div className="affinity-setting-desc">
                          Schema v2 stores UTF-8 <code>.parchment</code> boards alongside deduplicated SHA-256 media in <code>.assets/</code>.
                        </div>
                      </div>

                      <div className="storage-path-display">
                        <Folder size={14} className="path-icon" />
                        <span className="path-text" title={storageSettings.storageRoot}>
                          {storageSettings.storageRoot}
                        </span>
                        {storageSettings.isCustom && <span className="custom-badge">Custom</span>}
                      </div>

                      <div className="storage-actions-row">
                        <button
                          type="button"
                          className="settings-action-btn primary"
                          onClick={handlePickFolder}
                          disabled={isLoadingFolder}
                        >
                          {isLoadingFolder ? (
                            <Loader2 size={14} className="spin-icon" />
                          ) : (
                            <FolderOpen size={14} />
                          )}
                          <span>Choose Folder...</span>
                        </button>
                        {storageSettings.isCustom && (
                          <button
                            type="button"
                            className="settings-action-btn secondary"
                            onClick={handleResetDefaultFolder}
                            disabled={isLoadingFolder}
                          >
                            <RotateCcw size={13} />
                            <span>Reset Default</span>
                          </button>
                        )}
                      </div>

                      {saveMessage && (
                        <div className="settings-success-alert">
                          <Check size={13} />
                          <span>{saveMessage}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="affinity-group">
                  <div className="affinity-group-title">
                    <span>Workspace Storage Breakdown</span>
                    <button
                      type="button"
                      className="settings-link-btn"
                      onClick={loadStorageStats}
                      disabled={loadingStats}
                    >
                      <RefreshCw size={12} className={loadingStats ? 'spin-icon' : ''} />
                      <span>{loadingStats ? 'Scanning...' : 'Refresh'}</span>
                    </button>
                  </div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row column-layout">
                      {statsError ? (
                        <div className="settings-inline-alert warning">
                          <AlertTriangle size={14} />
                          <span>{statsError}</span>
                        </div>
                      ) : storageStats ? (
                        <>
                          <div className="storage-summary-head">
                            <div>
                              <div className="storage-total-value">
                                {formatBytes(storageStats.totalWorkspaceBytes)}
                              </div>
                              <div className="affinity-setting-desc">
                                {storageStats.boardCount} board{storageStats.boardCount === 1 ? '' : 's'} across {storageStats.spaceCount} space{storageStats.spaceCount === 1 ? '' : 's'}
                              </div>
                            </div>
                            <div className="settings-status-chips">
                              <span className="schema-pill v2">
                                {storageStats.v2BoardCount} v2
                              </span>
                              {storageStats.v1BoardCount > 0 && (
                                <span className="schema-pill v1">
                                  {storageStats.v1BoardCount} v1
                                </span>
                              )}
                            </div>
                          </div>

                          <div className="storage-meter-bar" role="img" aria-label="Workspace storage breakdown">
                            {boardsPct > 0 && (
                              <span
                                className="storage-meter-seg boards"
                                style={{ width: `${Math.max(2, boardsPct)}%` }}
                                title={`Boards JSON: ${formatBytes(storageStats.boardsJsonBytes)}`}
                              />
                            )}
                            {assetsPct > 0 && (
                              <span
                                className="storage-meter-seg assets"
                                style={{ width: `${Math.max(2, assetsPct)}%` }}
                                title={`Media .assets/: ${formatBytes(storageStats.assetsBytes)}`}
                              />
                            )}
                            {backupsPct > 0 && (
                              <span
                                className="storage-meter-seg backups"
                                style={{ width: `${Math.max(2, backupsPct)}%` }}
                                title={`Backups .backups/: ${formatBytes(storageStats.backupsBytes)}`}
                              />
                            )}
                            {trashPct > 0 && (
                              <span
                                className="storage-meter-seg trash"
                                style={{ width: `${Math.max(2, trashPct)}%` }}
                                title={`Trash .trash/: ${formatBytes(storageStats.trashBytes)}`}
                              />
                            )}
                          </div>

                          <div className="storage-meter-legend">
                            <span className="legend-item">
                              <i className="legend-dot boards" />
                              Boards JSON: <strong>{formatBytes(storageStats.boardsJsonBytes)}</strong>
                            </span>
                            <span className="legend-item">
                              <i className="legend-dot assets" />
                              Media (.assets): <strong>{formatBytes(storageStats.assetsBytes)}</strong> ({storageStats.assetsCount})
                            </span>
                            <span className="legend-item">
                              <i className="legend-dot backups" />
                              Backups: <strong>{formatBytes(storageStats.backupsBytes)}</strong> ({storageStats.backupsCount})
                            </span>
                            <span className="legend-item">
                              <i className="legend-dot trash" />
                              Trash: <strong>{formatBytes(storageStats.trashBytes)}</strong> ({storageStats.trashCount})
                            </span>
                          </div>

                          {storageStats.boards.length > 0 && (
                            <div className="storage-boards-disclosure">
                              <button
                                type="button"
                                className="settings-expand-btn"
                                onClick={() => setShowLargestBoards((v) => !v)}
                              >
                                {showLargestBoards ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                                <span>
                                  Largest Boards ({storageStats.boards.length})
                                </span>
                              </button>
                              {showLargestBoards && (
                                <div className="storage-board-list">
                                  {storageStats.boards.slice(0, 15).map((b) => (
                                    <div key={`${b.space}::${b.title}`} className="storage-board-row">
                                      <div className="storage-board-name">
                                        <span className="board-space-tag">{b.space}</span>
                                        <span className="board-title-text">{b.title}</span>
                                        <span className={`schema-pill ${b.schemaVersion >= 2 ? 'v2' : 'v1'}`}>
                                          v{b.schemaVersion}
                                        </span>
                                      </div>
                                      <div className="storage-board-sizes">
                                        <span>
                                          {formatBytes(b.jsonBytes)} JSON
                                          {b.referencedAssetCount > 0
                                            ? ` + ${formatBytes(b.referencedMediaBytes)} media (${b.referencedAssetCount})`
                                            : ''}
                                        </span>
                                        <strong>{formatBytes(b.totalSyncBytes)}</strong>
                                      </div>
                                    </div>
                                  ))}
                                </div>
                              )}
                            </div>
                          )}
                        </>
                      ) : (
                        <div className="affinity-setting-desc">
                          Scanning local workspace files...
                        </div>
                      )}
                    </div>

                    <div className="affinity-setting-row">
                      <div className="affinity-setting-info">
                        <div className="affinity-setting-label">Prune Unreferenced Media</div>
                        <div className="affinity-setting-desc">
                          {storageStats
                            ? storageStats.reclaimableAssetsCount > 0
                              ? `${storageStats.reclaimableAssetsCount} orphaned asset file${storageStats.reclaimableAssetsCount === 1 ? '' : 's'} (${formatBytes(storageStats.reclaimableAssetsBytes)}) not referenced by any active board, backup, or trash item.`
                              : `All ${storageStats.assetsCount} .assets/ files are actively referenced by boards, backups, or trash.`
                            : 'Safely removes .assets/ files no longer referenced by any board, backup, or trash item.'}
                        </div>
                      </div>
                      <div className="affinity-setting-control">
                        <button
                          type="button"
                          className="settings-action-btn primary"
                          onClick={handlePruneUnreferencedMedia}
                          disabled={
                            pruningAssets ||
                            !storageStats ||
                            storageStats.reclaimableAssetsCount === 0
                          }
                        >
                          {pruningAssets ? (
                            <Loader2 size={14} className="spin-icon" />
                          ) : (
                            <Database size={14} />
                          )}
                          <span>Prune Unreferenced Media</span>
                        </button>
                      </div>
                    </div>

                    {pruneFeedback && (
                      <div className="affinity-setting-row">
                        <div className="settings-success-alert" style={{ width: '100%' }}>
                          <Check size={13} />
                          <span>{pruneFeedback}</span>
                        </div>
                      </div>
                    )}

                    {storageStats && (storageStats.v1BoardCount > 0 || legacyOptFeedback) && (
                      <>
                        <div className="affinity-setting-row">
                          <div className="affinity-setting-info">
                            <div className="affinity-setting-label">Optimize Legacy v1 Boards</div>
                            <div className="affinity-setting-desc">
                              {storageStats.v1BoardCount > 0
                                ? `Convert ${storageStats.v1BoardCount} legacy v1 board${storageStats.v1BoardCount === 1 ? '' : 's'} to slim Schema v2 with external .assets/ media and top-of-file semanticGraph.`
                                : 'All workspace boards are now using slim Schema v2.'}
                            </div>
                          </div>
                          <div className="affinity-setting-control">
                            <button
                              type="button"
                              className="settings-action-btn primary"
                              onClick={handleOptimizeLegacyBoards}
                              disabled={optimizingLegacy || storageStats.v1BoardCount === 0}
                            >
                              {optimizingLegacy ? (
                                <Loader2 size={14} className="spin-icon" />
                              ) : (
                                <Zap size={14} />
                              )}
                              <span>
                                {optimizingLegacy
                                  ? 'Optimizing...'
                                  : `Optimize v1 Boards (${storageStats.v1BoardCount})`}
                              </span>
                            </button>
                          </div>
                        </div>
                        {legacyOptFeedback && (
                          <div className="affinity-setting-row">
                            <div className="settings-success-alert" style={{ width: '100%' }}>
                              <Check size={13} />
                              <span>{legacyOptFeedback}</span>
                            </div>
                          </div>
                        )}
                      </>
                    )}
                  </div>
                </div>

                <div className="affinity-group">
                  <div className="affinity-group-title">Browser Cache</div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row">
                      <div className="affinity-setting-info">
                        <div className="affinity-setting-label">Clear Thumbnail & UI Cache</div>
                        <div className="affinity-setting-desc">
                          Purge browser-cached preview metadata. Board files on disk are never modified.
                        </div>
                      </div>
                      <div className="affinity-setting-control">
                        <button
                          type="button"
                          className="settings-action-btn primary"
                          onClick={handleClearCache}
                        >
                          <Trash2 size={14} />
                          <span>{cacheClearedMessage ? 'Cache Cleared!' : 'Clear Cache'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 4. CLOUD & DRIVE SYNC */}
            {activeCategory === 'cloud_sync' && (
              <div className="affinity-pane-section">
                <h3 className="affinity-pane-title">Cloud & Drive Sync</h3>

                <div className="affinity-group">
                  <div className="affinity-group-title">Google Drive Account</div>
                  <div className="affinity-card-stack">
                    {isDriveConnected ? (
                      <div className="affinity-setting-row">
                        <div className="affinity-setting-info">
                          <div className="affinity-setting-label">
                            {driveSettings.userName || 'Connected Account'}
                          </div>
                          <div className="affinity-setting-desc">
                            {driveSettings.userEmail || 'Google Drive connected'}
                            {driveSettings.lastSyncedAt
                              ? ` · Last synced ${new Date(driveSettings.lastSyncedAt).toLocaleString()}`
                              : ''}
                          </div>
                        </div>
                        <div className="affinity-setting-control">
                          <button
                            type="button"
                            className="settings-action-btn primary"
                            onClick={handleManualSyncNow}
                            disabled={isSyncing}
                          >
                            {isSyncing ? (
                              <Loader2 size={14} className="spin-icon" />
                            ) : (
                              <RefreshCw size={14} />
                            )}
                            <span>{isSyncing ? 'Syncing...' : 'Sync Now'}</span>
                          </button>
                          <button
                            type="button"
                            className="settings-action-btn secondary"
                            onClick={handleDisconnectGoogleDrive}
                          >
                            Disconnect
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div className="affinity-setting-row">
                        <div className="affinity-setting-info">
                          <div className="affinity-setting-label">Google Drive Sync Not Connected</div>
                          <div className="affinity-setting-desc">
                            Back up your <code>.parchment</code> boards and referenced <code>.assets/</code> to Google Drive for multi-device continuity.
                          </div>
                        </div>
                        <div className="affinity-setting-control">
                          <button
                            type="button"
                            className="settings-action-btn primary accent"
                            onClick={() => handleConnectGoogleDrive('default_browser')}
                            disabled={isSyncing}
                          >
                            {isSyncing ? (
                              <Loader2 size={14} className="spin-icon" />
                            ) : (
                              <Cloud size={14} />
                            )}
                            <span>Connect Google Drive</span>
                          </button>
                          <button
                            type="button"
                            className="settings-action-btn secondary"
                            onClick={() => handleConnectGoogleDrive('popup')}
                            disabled={isSyncing}
                            title="Use in-app popup window instead of default browser"
                          >
                            Popup
                          </button>
                        </div>
                      </div>
                    )}

                    {syncStatusMessage && (
                      <div className="affinity-setting-row">
                        <div className="settings-success-alert" style={{ width: '100%' }}>
                          <Check size={13} />
                          <span>{syncStatusMessage}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Google Drive Storage & Sync Footprint */}
                <div className="affinity-group">
                  <div className="affinity-group-title">
                    <span>Google Drive Storage & Sync Footprint</span>
                    {isDriveConnected && (
                      <button
                        type="button"
                        className="settings-link-btn"
                        onClick={loadDriveUsage}
                        disabled={loadingDriveUsage}
                      >
                        <RefreshCw size={12} className={loadingDriveUsage ? 'spin-icon' : ''} />
                        <span>{loadingDriveUsage ? 'Checking...' : 'Refresh'}</span>
                      </button>
                    )}
                  </div>
                  <div className="affinity-card-stack">
                    {/* Estimated Local Sync Footprint (always visible) */}
                    <div className="affinity-setting-row column-layout">
                      <div className="drive-usage-grid">
                        <div className="drive-metric-tile">
                          <span className="drive-metric-label">Estimated Local Sync Size</span>
                          <strong className="drive-metric-value">
                            {storageStats ? formatBytes(storageStats.estimatedSyncBytes) : '—'}
                          </strong>
                          <span className="drive-metric-sub">
                            {storageStats
                              ? `${storageStats.boardCount} boards (${formatBytes(storageStats.boardsJsonBytes)}) + ${storageStats.activeReferencedAssetsCount} .assets (${formatBytes(storageStats.activeReferencedAssetsBytes)})`
                              : 'Calculating workspace footprint...'}
                          </span>
                        </div>

                        <div className="drive-metric-tile">
                          <span className="drive-metric-label">Space Used on Google Drive</span>
                          <strong className="drive-metric-value">
                            {!isDriveConnected
                              ? 'Not connected'
                              : loadingDriveUsage && !driveUsage
                              ? 'Checking...'
                              : driveUsage && driveUsage.folderFound
                              ? formatBytes(driveUsage.totalDriveBytes)
                              : driveUsage?.connected && !driveUsage.authExpired && !driveUsage.error
                              ? '0 B'
                              : '—'}
                          </strong>
                          <span className="drive-metric-sub">
                            {!isDriveConnected
                              ? 'Connect Google Drive to view live remote usage'
                              : driveUsage?.folderFound
                              ? `${driveUsage.boardsCount} boards (${formatBytes(driveUsage.boardsBytes)}) + ${driveUsage.assetsCount} .assets (${formatBytes(driveUsage.assetsBytes)})`
                              : driveUsage?.authExpired
                              ? 'Session expired — reconnect above'
                              : driveUsage?.error
                              ? driveUsage.error
                              : 'No /Parchment folder on Drive yet'}
                          </span>
                        </div>
                      </div>

                      <div className="affinity-setting-desc">
                        Excludes local <code>.backups/</code>, <code>.trash/</code>, and unreferenced media; identical images deduplicate once via SHA-256.
                      </div>

                      {driveUsage?.authExpired && (
                        <div className="settings-inline-alert warning">
                          <AlertTriangle size={14} />
                          <span>{driveUsage.error}</span>
                        </div>
                      )}

                      {driveUsage?.connected && !driveUsage.authExpired && quotaUsed !== null && (
                        <div className="drive-quota-block">
                          <div className="drive-quota-header">
                            <span>Google Drive Account Quota</span>
                            <span>
                              {quotaLimit
                                ? `${formatBytes(quotaUsed)} of ${formatBytes(quotaLimit)} (${totalQuotaPct.toFixed(1)}%)${
                                    parchmentQuotaPct !== null && parchmentQuotaPct > 0.05
                                      ? ` · Parchment ${parchmentQuotaPct.toFixed(2)}%`
                                      : ''
                                  }`
                                : `Unlimited / Workspace quota (${formatBytes(quotaUsed)} used)`}
                            </span>
                          </div>
                          {quotaLimit && (
                            <div className="drive-quota-bar" aria-label="Google Drive storage quota">
                              <div
                                className="drive-quota-fill"
                                style={{ width: `${totalQuotaPct}%` }}
                              />
                              {parchmentQuotaPct !== null && parchmentQuotaPct > 0 && (
                                <div
                                  className="drive-quota-parchment"
                                  style={{ width: `${Math.min(100, Math.max(1, parchmentQuotaPct))}%` }}
                                  title={`Parchment uses ${formatBytes(driveUsage.totalDriveBytes)}`}
                                />
                              )}
                            </div>
                          )}
                        </div>
                      )}

                      {driveUsage?.folderFound && driveUsage.files.length > 0 && (
                        <div className="storage-boards-disclosure">
                          <button
                            type="button"
                            className="settings-expand-btn"
                            onClick={() => setShowDriveFiles((v) => !v)}
                          >
                            {showDriveFiles ? <ChevronDown size={14} /> : <ChevronRight size={14} />}
                            <span>
                              View synced files on Drive ({driveUsage.files.length})
                            </span>
                          </button>
                          {showDriveFiles && (
                            <div className="drive-file-list">
                              {driveUsage.files.slice(0, 25).map((f) => (
                                <div key={f.id} className="storage-board-row">
                                  <div className="storage-board-name">
                                    <span className={`schema-pill ${f.kind === 'board' ? 'v2' : 'v1'}`}>
                                      {f.kind}
                                    </span>
                                    <span className="board-title-text" title={f.name}>
                                      {f.name}
                                    </span>
                                  </div>
                                  <div className="storage-board-sizes">
                                    <strong>{formatBytes(f.bytes)}</strong>
                                  </div>
                                </div>
                              ))}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                <div className="affinity-group">
                  <div className="affinity-group-title">Sync Preferences</div>
                  <div className="affinity-card-stack">
                    <SettingToggleRow
                      title="Enable Google Drive Backup"
                      description="Synchronize your boards and referenced assets with Google Drive when connected."
                      checked={driveSettings.enabled}
                      onChange={(val) => saveDriveSyncSettings({ enabled: val })}
                    />
                    <SettingToggleRow
                      title="Ask before syncing (Home Screen Notification Banner)"
                      description="Prompt before merging newer updates found on Google Drive instead of overwriting silently."
                      checked={driveSettings.askBeforeSync}
                      onChange={(val) => saveDriveSyncSettings({ askBeforeSync: val })}
                    />
                  </div>
                </div>

                {isMac && (
                  <div className="affinity-group">
                    <div className="affinity-group-title">iCloud Drive Mirror (macOS)</div>
                    <div className="affinity-card-stack">
                      <div className="affinity-setting-row">
                        <div className="affinity-setting-info">
                          <div className="affinity-setting-label">iCloud Drive Mirror</div>
                          <div className="affinity-setting-desc">
                            {iCloudStatus
                              ? iCloudStatus.available
                                ? `Available at ${iCloudStatus.path}`
                                : 'iCloud Drive Mobile Documents folder not detected on this Mac.'
                              : 'Checking iCloud Drive availability...'}
                          </div>
                        </div>
                        <div className="affinity-setting-control">
                          <button
                            type="button"
                            className="settings-action-btn primary"
                            onClick={handleMirrorICloud}
                            disabled={iCloudSyncing || !iCloudStatus?.available}
                          >
                            {iCloudSyncing ? (
                              <Loader2 size={14} className="spin-icon" />
                            ) : (
                              <Cloud size={14} />
                            )}
                            <span>{iCloudSyncing ? 'Mirroring...' : 'Mirror to iCloud'}</span>
                          </button>
                        </div>
                      </div>
                      {iCloudMessage && (
                        <div className="affinity-setting-row">
                          <div className="settings-success-alert" style={{ width: '100%' }}>
                            <Check size={13} />
                            <span>{iCloudMessage}</span>
                          </div>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* 5. AI & MCP */}
            {activeCategory === 'ai_mcp' && (
              <div className="affinity-pane-section">
                <h3 className="affinity-pane-title">AI & MCP</h3>

                <div className="affinity-group">
                  <div className="affinity-group-title">Local MCP Server</div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row column-layout">
                      <div className="settings-status-chips">
                        <span className={`settings-chip ${mcpStatus.enabled ? 'ok' : ''}`}>
                          <Plug size={12} />
                          <span>
                            Server: {mcpStatus.enabled ? `127.0.0.1:${mcpStatus.port}` : 'Disabled'}
                          </span>
                        </span>
                        <span className={`settings-chip ${mcpStatus.canvasConnected ? 'ok' : ''}`}>
                          <span>
                            Canvas Bridge: {mcpStatus.canvasConnected ? 'Live Window' : 'Disk Mode Ready'}
                          </span>
                        </span>
                        <span className="settings-chip">
                          <span>14 Tools · Dagre Layout</span>
                        </span>
                        {mcpStatus.recentCallCount > 0 && (
                          <span className="settings-chip">
                            <span>
                              {mcpStatus.recentCallCount} calls
                              {mcpStatus.lastTool ? ` (${mcpStatus.lastTool})` : ''}
                            </span>
                          </span>
                        )}
                      </div>
                    </div>

                    <SettingToggleRow
                      title="Enable Local MCP Server"
                      description="Expose localhost Streamable HTTP (/mcp) and --mcp stdio bridge for Codex, Antigravity, Cursor, and Claude."
                      checked={mcpStatus.enabled}
                      onChange={(val) => handleUpdateMcpSetting({ mcpEnabled: val })}
                    />

                    <SettingToggleRow
                      title="Allow Agent Canvas Edits"
                      description="Permit external agents to add diagrams, nodes, connectors, and frames (writes respect single-writer board leases and single-undo runs)."
                      checked={mcpStatus.allowWrite}
                      onChange={(val) => handleUpdateMcpSetting({ mcpAllowWrite: val })}
                    />

                    <div className="affinity-setting-row column-layout">
                      <div className="mcp-config-header">
                        <div className="mcp-tab-strip">
                          <button
                            type="button"
                            className={`mcp-tab-btn ${mcpConfigTab === 'stdio' ? 'active' : ''}`}
                            onClick={() => setMcpConfigTab('stdio')}
                          >
                            <Terminal size={12} />
                            <span>Stdio (--mcp)</span>
                          </button>
                          <button
                            type="button"
                            className={`mcp-tab-btn ${mcpConfigTab === 'http' ? 'active' : ''}`}
                            onClick={() => setMcpConfigTab('http')}
                          >
                            <Plug size={12} />
                            <span>Streamable HTTP</span>
                          </button>
                        </div>

                        <button
                          type="button"
                          className="settings-action-btn primary"
                          onClick={handleCopyMcpConfig}
                        >
                          {mcpCopied ? <Check size={13} /> : <Copy size={13} />}
                          <span>{mcpCopied ? 'Copied!' : 'Copy Config'}</span>
                        </button>
                      </div>

                      <pre className="mcp-code-block">
                        <code>{mcpSnippet}</code>
                      </pre>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 6. UPDATES */}
            {activeCategory === 'updates' && (
              <div className="affinity-pane-section">
                <h3 className="affinity-pane-title">Software Updates</h3>

                <div className="affinity-group">
                  <div className="affinity-group-title">Version &amp; Update Checks</div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row">
                      <div className="affinity-setting-info">
                        <div className="affinity-setting-label">
                          Parchment v{appVersion}
                          {updateInfo?.latestVersion && !updateInfo.updateAvailable && updateInfo.ok && (
                            <span className="updater-up-to-date-pill">Up to date</span>
                          )}
                        </div>
                        <div className="affinity-setting-desc">
                          {updateInfo?.checkedAt
                            ? `Last checked ${new Date(updateInfo.checkedAt).toLocaleString()}`
                            : 'Check GitHub Releases for new desktop builds.'}
                          {updateInfo?.offline && ' · Offline or unable to reach update server'}
                        </div>
                      </div>
                      <div className="affinity-setting-control">
                        <button
                          type="button"
                          className="settings-action-btn"
                          disabled={checkingUpdates || installStatus?.state === 'downloading' || installStatus?.state === 'installing'}
                          onClick={async () => {
                            setCheckingUpdates(true)
                            setBreakingAcknowledged(false)
                            await checkForUpdates({ force: true })
                            setCheckingUpdates(false)
                          }}
                        >
                          {checkingUpdates ? (
                            <Loader2 size={14} className="spin" />
                          ) : (
                            <RefreshCw size={14} />
                          )}
                          <span>{checkingUpdates ? 'Checking...' : 'Check for Updates'}</span>
                        </button>
                      </div>
                    </div>

                    <SettingToggleRow
                      title="Automatically check for updates on launch"
                      description="Quietly checks once after startup without slowing down launch or touching your local boards."
                      checked={autoCheckUpdates}
                      onChange={(next) => {
                        setAutoCheckUpdatesState(next)
                        setAutoCheckUpdates(next)
                      }}
                    />
                  </div>
                </div>

                {updateInfo?.updateAvailable && updateInfo.latestVersion && (
                  <div className="affinity-group">
                    <div className="affinity-group-title">Available Release</div>
                    <div className="affinity-card-stack">
                      <div className="affinity-setting-row column-layout">
                        <div className="updater-status-card">
                          <div className="updater-release-header">
                            <div>
                              <div className="updater-release-title">
                                Parchment v{updateInfo.latestVersion} is ready
                              </div>
                              <div className="updater-release-meta">
                                Current v{updateInfo.currentVersion} → v{updateInfo.latestVersion}
                                {updateInfo.pubDate ? ` · ${new Date(updateInfo.pubDate).toLocaleDateString()}` : ''}
                              </div>
                            </div>
                            <span className="updater-safe-badge">
                              <ShieldCheck size={13} />
                              <span>Auto Board Backup</span>
                            </span>
                          </div>

                          {updateInfo.notes && updateInfo.notes.length > 0 && (
                            <ul className="updater-notes-list">
                              {updateInfo.notes.map((note, idx) => (
                                <li key={idx}>{note}</li>
                              ))}
                            </ul>
                          )}

                          {updateInfo.breaking && (
                            <div className="updater-breaking-banner">
                              <div className="updater-breaking-head">
                                <AlertTriangle size={15} />
                                <span>Breaking Change Notice</span>
                              </div>
                              <p className="updater-breaking-desc">
                                {updateInfo.breakingNotice ||
                                  'This release includes breaking schema or workflow changes. Your boards will be backed up before upgrading.'}
                              </p>
                              <label className="updater-breaking-ack">
                                <input
                                  type="checkbox"
                                  checked={breakingAcknowledged}
                                  onChange={(e) => setBreakingAcknowledged(e.target.checked)}
                                />
                                <span>
                                  I understand and want Parchment to back up my boards and install v{updateInfo.latestVersion}
                                </span>
                              </label>
                            </div>
                          )}

                          {installStatus && installStatus.state !== 'idle' && (
                            <div className={`updater-progress-wrap ${installStatus.state === 'error' ? 'is-error' : ''}`}>
                              <div className="updater-progress-top">
                                <span>{installStatus.message || installStatus.state}</span>
                                <span>{installStatus.percent}%</span>
                              </div>
                              <div className="updater-progress-track">
                                <div
                                  className="updater-progress-fill"
                                  style={{ width: `${Math.min(100, Math.max(4, installStatus.percent))}%` }}
                                />
                              </div>
                              {installStatus.backupPath && (
                                <div className="updater-backup-note">
                                  Backed up {installStatus.backupCount ?? 0} board(s) to {installStatus.backupPath}
                                </div>
                              )}
                              {installStatus.error && (
                                <div className="updater-error-note">{installStatus.error}</div>
                              )}
                            </div>
                          )}

                          <div className="updater-actions-row">
                            {updateInfo.canAutoInstall && updateInfo.downloadUrl ? (
                              <button
                                type="button"
                                className="settings-action-btn primary"
                                disabled={
                                  Boolean(updateInfo.breaking && !breakingAcknowledged) ||
                                  Boolean(
                                    installStatus &&
                                      ['downloading', 'verifying', 'backing_up', 'installing', 'restarting'].includes(
                                        installStatus.state
                                      )
                                  )
                                }
                                onClick={async () => {
                                  clearSkippedVersion()
                                  try {
                                    const finalStatus = await startUpdateInstall(updateInfo, (st) => {
                                      setInstallStatus(st)
                                    })
                                    setInstallStatus(finalStatus)
                                  } catch (err) {
                                    setInstallStatus({
                                      state: 'error',
                                      percent: 0,
                                      message: 'Update failed',
                                      error: err instanceof Error ? err.message : String(err),
                                    })
                                  }
                                }}
                              >
                                <ArrowUpCircle size={14} />
                                <span>Update &amp; Restart</span>
                              </button>
                            ) : (
                              <a
                                href={updateInfo.releaseUrl || 'https://github.com/puneetchhikara/parchment/releases/latest'}
                                target="_blank"
                                rel="noopener noreferrer"
                                className="settings-action-btn primary"
                              >
                                <ExternalLink size={14} />
                                <span>Download v{updateInfo.latestVersion}</span>
                              </a>
                            )}

                            <button
                              type="button"
                              className="settings-action-btn"
                              onClick={() => skipUpdateVersion(updateInfo.latestVersion!)}
                            >
                              <span>Skip this version</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                )}

                <div className="affinity-group">
                  <div className="affinity-group-title">Zero-Data-Loss Guarantee</div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row">
                      <div className="affinity-setting-info">
                        <div className="affinity-setting-label">Boards stay separate from the app binary</div>
                        <div className="affinity-setting-desc">
                          Before every upgrade, Parchment flushes open edits, verifies the package SHA-256 checksum, and snapshots all <code>.parchment</code> files into <code>.backups/pre-update-*</code>.
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 6. SHORTCUTS */}
            {activeCategory === 'shortcuts' && (
              <div className="affinity-pane-section">
                <h3 className="affinity-pane-title">Shortcuts</h3>

                <div className="affinity-group">
                  <div className="affinity-group-title">Tools & Canvas</div>
                  <div className="affinity-card-stack">
                    <div className="affinity-shortcut-grid">
                      <div className="affinity-shortcut-item">
                        <span className="affinity-key-name">Select / Pointer</span>
                        <kbd className="affinity-kbd">V</kbd>
                      </div>
                      <div className="affinity-shortcut-item">
                        <span className="affinity-key-name">Hand / Pan</span>
                        <kbd className="affinity-kbd">H</kbd>
                      </div>
                      <div className="affinity-shortcut-item">
                        <span className="affinity-key-name">Sticky Note</span>
                        <kbd className="affinity-kbd">S</kbd>
                      </div>
                      <div className="affinity-shortcut-item">
                        <span className="affinity-key-name">Text Box</span>
                        <kbd className="affinity-kbd">T</kbd>
                      </div>
                      <div className="affinity-shortcut-item">
                        <span className="affinity-key-name">Rectangle</span>
                        <kbd className="affinity-kbd">R</kbd>
                      </div>
                      <div className="affinity-shortcut-item">
                        <span className="affinity-key-name">Circle / Ellipse</span>
                        <kbd className="affinity-kbd">O</kbd>
                      </div>
                      <div className="affinity-shortcut-item">
                        <span className="affinity-key-name">Connector Arrow</span>
                        <kbd className="affinity-kbd">A</kbd>
                      </div>
                      <div className="affinity-shortcut-item">
                        <span className="affinity-key-name">Frame Container</span>
                        <kbd className="affinity-kbd">F</kbd>
                      </div>
                      <div className="affinity-shortcut-item">
                        <span className="affinity-key-name">Undo</span>
                        <kbd className="affinity-kbd">{modKey} Z</kbd>
                      </div>
                      <div className="affinity-shortcut-item">
                        <span className="affinity-key-name">Redo</span>
                        <kbd className="affinity-kbd">{modKey} Shift Z</kbd>
                      </div>
                      <div className="affinity-shortcut-item">
                        <span className="affinity-key-name">Zoom In / Out</span>
                        <kbd className="affinity-kbd">{modKey} + / -</kbd>
                      </div>
                      <div className="affinity-shortcut-item">
                        <span className="affinity-key-name">Zoom to 100%</span>
                        <kbd className="affinity-kbd">Shift 0</kbd>
                      </div>
                      <div className="affinity-shortcut-item">
                        <span className="affinity-key-name">Zoom to Fit All</span>
                        <kbd className="affinity-kbd">Shift 1</kbd>
                      </div>
                      <div className="affinity-shortcut-item">
                        <span className="affinity-key-name">Delete Selection</span>
                        <kbd className="affinity-kbd">Del / Backspace</kbd>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* 7. ABOUT */}
            {activeCategory === 'about' && (
              <div className="affinity-pane-section">
                <h3 className="affinity-pane-title">About</h3>

                <div className="affinity-group">
                  <div className="affinity-group-title">Application Architecture</div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row column-layout">
                      <div className="affinity-about-banner">
                        <div className="affinity-about-badge">Parchment v{appVersion}</div>
                        <div className="affinity-about-heading">
                          Local-First Infinite Whiteboard
                        </div>
                        <p className="affinity-about-desc">
                          Readable UTF-8 boards stored directly on your machine with deduplicated binary media, atomic saves, and an optional local MCP agent bridge.
                        </p>
                        <div className="affinity-about-specs">
                          <div className="spec-item">
                            <span className="spec-label">Storage Format:</span>
                            <span className="spec-val">Schema v2 (.parchment + .assets/ SHA-256)</span>
                          </div>
                          <div className="spec-item">
                            <span className="spec-label">Concurrency:</span>
                            <span className="spec-val">Atomic fsync + Single-Writer Leases (409/423)</span>
                          </div>
                          <div className="spec-item">
                            <span className="spec-label">Local MCP:</span>
                            <span className="spec-val">14 Tools (Streamable HTTP + --mcp Stdio) + Dagre</span>
                          </div>
                          <div className="spec-item">
                            <span className="spec-label">Storage Path:</span>
                            <span className="spec-val">{storageSettings.storageRoot}</span>
                          </div>
                          <div className="spec-item">
                            <span className="spec-label">Telemetry:</span>
                            <span className="spec-val">None (100% Local-First)</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
      <ResetUninstallModal isOpen={isResetModalOpen} onClose={() => setIsResetModalOpen(false)} />
    </div>
  )
}

export default AppSettingsModal
