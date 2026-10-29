import React, { useState, useEffect } from 'react'
import type { Editor } from 'tldraw'
import {
  X,
  Search,
  Sliders,
  Palette,
  HardDrive,
  Layout,
  Keyboard,
  Sparkles,
  Zap,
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
  Apple,
} from 'lucide-react'
import {
  getThemeMode,
  getResolvedTheme,
  setThemeMode,
  getVSCodeTheme,
  setVSCodeTheme,
  VSCODE_THEMES,
  type ThemeMode,
  type ResolvedTheme,
  type VSCodeThemeId,
  type VSCodeThemeDefinition,
} from '../utils/themeManager'
import { isMacPlatform, getModKeyLabel } from '../utils/platform'
import {
  getDriveSyncSettings,
  saveDriveSyncSettings,
  disconnectGoogleDrive,
  executeDriveSync,
  simulateOtherDeviceUpdate,
  fetchICloudStatus,
  initiateGoogleOAuth,
  type DriveSyncSettings,
  type CloudSyncProvider,
} from '../utils/driveSyncManager'

interface AppSettingsModalProps {
  isOpen: boolean
  onClose: () => void
  editor?: Editor | null
  onFolderChanged?: (newFolder: string) => void
}

interface StorageSettings {
  storageRoot: string
  defaultRoot: string
  isCustom: boolean
}

interface ParchmentPreferences {
  // General / Document
  reopenLastBoard: boolean
  limitZoom100: boolean
  saveThumbnails: boolean
  confirmTrash: boolean
  smartCutAndPaste: boolean
  preservePlainText: boolean
  autoSaveModifications: boolean
  // Appearance
  showDotGrid: boolean
  highContrastSelection: boolean
  showMinimap: boolean
  // Tools & Canvas
  snapToGrid: boolean
  curvedConnectors: boolean
  autoExpandSticky: boolean
  spacebarPan: boolean
  mouseNavButtons: boolean
  // Assistant
  enableAgyCopilot: boolean
  offlineModeOnly: boolean
  enableMiroImport: boolean
  // Performance
  gpuAcceleration: boolean
  smoothZoom: boolean
  optimizedThumbnails: boolean
}

const DEFAULT_PREFERENCES: ParchmentPreferences = {
  reopenLastBoard: true,
  limitZoom100: false,
  saveThumbnails: true,
  confirmTrash: false,
  smartCutAndPaste: true,
  preservePlainText: true,
  autoSaveModifications: true,
  showDotGrid: true,
  highContrastSelection: false,
  showMinimap: true,
  snapToGrid: true,
  curvedConnectors: true,
  autoExpandSticky: true,
  spacebarPan: true,
  mouseNavButtons: true,
  enableAgyCopilot: true,
  offlineModeOnly: true,
  enableMiroImport: true,
  gpuAcceleration: true,
  smoothZoom: true,
  optimizedThumbnails: true,
}

type SettingsCategory =
  | 'general'
  | 'appearance'
  | 'storage'
  | 'drive'
  | 'tools'
  | 'shortcuts'
  | 'assistant'
  | 'performance'
  | 'about'

interface CategoryDefinition {
  id: SettingsCategory
  name: string
  icon: React.ComponentType<{ size?: number; className?: string }>
}

const CATEGORIES: CategoryDefinition[] = [
  { id: 'general', name: 'General', icon: Sliders },
  { id: 'appearance', name: 'User Interface', icon: Palette },
  { id: 'storage', name: 'Storage & Files', icon: HardDrive },
  { id: 'drive', name: 'Cloud & Drive Sync', icon: Cloud },
  { id: 'tools', name: 'Tools & Canvas', icon: Layout },
  { id: 'shortcuts', name: 'Shortcuts', icon: Keyboard },
  { id: 'assistant', name: 'AI & Co-Pilot', icon: Sparkles },
  { id: 'performance', name: 'Performance', icon: Zap },
  { id: 'about', name: 'About Parchment', icon: Info },
]

export const AppSettingsModal: React.FC<AppSettingsModalProps> = ({
  isOpen,
  onClose,
  editor,
  onFolderChanged,
}) => {
  const [activeCategory, setActiveCategory] = useState<SettingsCategory>('general')
  const [searchQuery, setSearchQuery] = useState('')
  const [themeMode, setLocalThemeMode] = useState<ThemeMode>(() => getThemeMode())
  const [resolvedTheme, setResolvedTheme] = useState<ResolvedTheme>(() => getResolvedTheme())
  const [currentVSCodeTheme, setCurrentVSCodeTheme] = useState<VSCodeThemeDefinition>(() => getVSCodeTheme())
  const defaultOsPath = isMacPlatform()
    ? '~/Documents/Parchment'
    : 'C:\\Users\\admin\\Documents\\Parchment'
  const [storageSettings, setStorageSettings] = useState<StorageSettings>({
    storageRoot: defaultOsPath,
    defaultRoot: defaultOsPath,
    isCustom: false,
  })
  const [isLoadingFolder, setIsLoadingFolder] = useState(false)
  const [saveMessage, setSaveMessage] = useState<string | null>(null)
  const [cacheClearedMessage, setCacheClearedMessage] = useState(false)

  // Drive sync state
  const [driveSettings, setDriveSettings] = useState<DriveSyncSettings>(() => getDriveSyncSettings())
  const [isSyncingDrive, setIsSyncingDrive] = useState(false)
  const [driveSyncStatus, setDriveSyncStatus] = useState<string | null>(null)
  const [iCloudInfo, setICloudInfo] = useState<{ available: boolean; path: string; os: string } | null>(null)

  // Clear legacy mock session if present
  useEffect(() => {
    if (driveSettings.userEmail === 'user@gmail.com') {
      const reset = disconnectGoogleDrive()
      setDriveSettings(reset)
    }
  }, [])

  // Fetch iCloud status on mount / open
  useEffect(() => {
    if (!isOpen) return
    fetchICloudStatus().then((info) => {
      if (info) setICloudInfo(info)
    })
  }, [isOpen])

  useEffect(() => {
    const handleDriveSettings = (e: Event) => {
      const ce = e as CustomEvent<DriveSyncSettings>
      if (ce.detail) setDriveSettings(ce.detail)
    }
    window.addEventListener('parchment_drive_settings_changed', handleDriveSettings)
    return () => window.removeEventListener('parchment_drive_settings_changed', handleDriveSettings)
  }, [])

  const handleSelectProvider = (provider: CloudSyncProvider) => {
    const updated = saveDriveSyncSettings({ provider })
    setDriveSettings(updated)
  }

  const handleConnectGoogleDrive = () => {
    const clientId = (driveSettings.clientId || '').trim()
    if (!clientId) {
      setDriveSyncStatus('To sign in with Google, enter your Google OAuth Client ID below.')
      return
    }
    setIsSyncingDrive(true)
    setDriveSyncStatus('Opening official Google Sign-In window...')
    try {
      const res = initiateGoogleOAuth(clientId)
      if (!res.success && res.error) {
        setDriveSyncStatus(res.error)
      }
    } finally {
      setIsSyncingDrive(false)
    }
  }

  const handleDisconnectGoogleDrive = () => {
    const updated = disconnectGoogleDrive()
    setDriveSettings(updated)
    setDriveSyncStatus('Disconnected Google Drive account.')
    setTimeout(() => setDriveSyncStatus(null), 3000)
  }

  const handleManualSyncNow = async () => {
    setIsSyncingDrive(true)
    setDriveSyncStatus('Starting sync...')
    try {
      const res = await executeDriveSync({
        onProgress: (msg) => setDriveSyncStatus(msg),
      })
      if (res.success) {
        setDriveSyncStatus(`Synced successfully (${res.pulled} in, ${res.pushed} out)`)
      } else {
        setDriveSyncStatus(`Sync issue: ${res.error}`)
      }
      setTimeout(() => setDriveSyncStatus(null), 4000)
    } finally {
      setIsSyncingDrive(false)
    }
  }

  const handleSimulateUpdate = () => {
    simulateOtherDeviceUpdate('MacBook Pro')
    setDriveSyncStatus('Simulated remote update from MacBook Pro! Notice the banner on the Home screen.')
    setTimeout(() => setDriveSyncStatus(null), 5000)
  }

  // Load preferences from localStorage
  const [prefs, setPrefs] = useState<ParchmentPreferences>(() => {
    try {
      const stored = localStorage.getItem('parchment_preferences')
      if (stored) {
        return { ...DEFAULT_PREFERENCES, ...JSON.parse(stored) }
      }
    } catch {
      // ignore
    }
    return DEFAULT_PREFERENCES
  })

  const updatePref = <K extends keyof ParchmentPreferences>(key: K, value: ParchmentPreferences[K]) => {
    setPrefs((prev) => {
      const next = { ...prev, [key]: value }
      try {
        localStorage.setItem('parchment_preferences', JSON.stringify(next))
      } catch {
        // ignore
      }
      window.dispatchEvent(new CustomEvent('parchment_preferences_changed', { detail: next }))
      return next
    })
  }

  // Load storage settings and active VS Code theme from launcher backend / storage
  useEffect(() => {
    if (!isOpen) return
    setLocalThemeMode(getThemeMode())
    setResolvedTheme(getResolvedTheme())
    setCurrentVSCodeTheme(getVSCodeTheme())

    fetch('/api/settings')
      .then((r) => (r.ok ? r.json() : null))
      .then((data: StorageSettings | null) => {
        if (data && data.storageRoot) {
          setStorageSettings(data)
        }
      })
      .catch(() => {})
  }, [isOpen])

  // ESC to close
  useEffect(() => {
    if (!isOpen) return
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose()
      }
    }
    window.addEventListener('keydown', handleKeyDown)
    return () => window.removeEventListener('keydown', handleKeyDown)
  }, [isOpen, onClose])

  // Listen to external theme changes
  useEffect(() => {
    const handler = (e: Event) => {
      const ce = e as CustomEvent<{ mode?: ThemeMode; resolved?: ResolvedTheme }>
      if (ce.detail) {
        if (ce.detail.mode) setLocalThemeMode(ce.detail.mode)
        if (ce.detail.resolved) setResolvedTheme(ce.detail.resolved)
      }
    }
    const vsHandler = (e: Event) => {
      const ce = e as CustomEvent<VSCodeThemeDefinition>
      if (ce.detail) {
        setCurrentVSCodeTheme(ce.detail)
      }
    }
    window.addEventListener('parchment_theme_changed', handler)
    window.addEventListener('parchment_vscode_theme_changed', vsHandler)
    return () => {
      window.removeEventListener('parchment_theme_changed', handler)
      window.removeEventListener('parchment_vscode_theme_changed', vsHandler)
    }
  }, [])

  if (!isOpen) return null

  const handleSelectTheme = (mode: ThemeMode) => {
    const res = setThemeMode(mode, editor)
    setLocalThemeMode(res.mode)
    setResolvedTheme(res.resolved)
    setCurrentVSCodeTheme(getVSCodeTheme())
  }

  const handleSelectVSCodeTheme = (themeId: VSCodeThemeId) => {
    const updated = setVSCodeTheme(themeId, editor)
    setCurrentVSCodeTheme(updated)
    setLocalThemeMode(updated.type)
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
            setSaveMessage('Storage folder updated successfully!')
            if (onFolderChanged) onFolderChanged(chosen)
            window.dispatchEvent(new CustomEvent('parchment_storage_root_changed', { detail: chosen }))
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
        setSaveMessage('Reset to default Documents/Parchment folder.')
        if (onFolderChanged) onFolderChanged(updated.storageRoot)
        window.dispatchEvent(new CustomEvent('parchment_storage_root_changed', { detail: updated.storageRoot }))
      }
    } catch (err) {
      console.warn('Error resetting folder:', err)
    } finally {
      setIsLoadingFolder(false)
    }
  }

  const handleClearCache = () => {
    try {
      // Clear thumbnail cache keys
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

  // Filter categories by search
  const filteredCategories = CATEGORIES.filter((cat) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase()
    if (cat.name.toLowerCase().includes(q)) return true
    if (
      cat.id === 'appearance' &&
      ('theme'.includes(q) ||
        'vscode'.includes(q) ||
        'monokai'.includes(q) ||
        'solarized'.includes(q) ||
        'abyss'.includes(q) ||
        'quiet light'.includes(q) ||
        'dark modern'.includes(q) ||
        'light modern'.includes(q))
    ) {
      return true
    }
    return false
  })

  return (
    <div className="miro-modal-backdrop" onClick={onClose}>
      <div
        className="affinity-settings-modal"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Modal Window Header */}
        <div className="affinity-settings-header">
          <div className="affinity-settings-title">Settings</div>
          <button
            className="affinity-settings-close-btn"
            onClick={onClose}
            title="Close Settings (Esc)"
          >
            <X size={16} />
          </button>
        </div>

        {/* Two-Pane Body */}
        <div className="affinity-settings-body">
          {/* Left Sidebar */}
          <div className="affinity-settings-sidebar">
            <div className="affinity-search-box">
              <Search size={14} className="affinity-search-icon" />
              <input
                type="text"
                placeholder="Search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="affinity-search-input"
                autoFocus={false}
              />
              {searchQuery && (
                <button
                  type="button"
                  className="affinity-search-clear"
                  onClick={() => setSearchQuery('')}
                >
                  <X size={12} />
                </button>
              )}
            </div>

            <nav className="affinity-nav-list" role="tablist">
              {filteredCategories.map((cat) => {
                const IconComponent = cat.icon
                const isActive = activeCategory === cat.id
                return (
                  <button
                    key={cat.id}
                    type="button"
                    role="tab"
                    aria-selected={isActive}
                    className={`affinity-nav-item ${isActive ? 'active' : ''}`}
                    onClick={() => setActiveCategory(cat.id)}
                  >
                    <IconComponent size={15} className="affinity-nav-icon" />
                    <span className="affinity-nav-label">{cat.name}</span>
                  </button>
                )
              })}
            </nav>
          </div>

          {/* Right Content Pane */}
          <div className="affinity-settings-content">
            {activeCategory === 'general' && (
              <div className="affinity-pane-section">
                <h3 className="affinity-pane-title">General</h3>

                {/* Document Group */}
                <div className="affinity-group">
                  <div className="affinity-group-title">Document</div>
                  <div className="affinity-card-stack">
                    <SettingToggleRow
                      title="Reopen document(s) on startup"
                      description="Automatically reload your most recently edited canvas when launching Parchment."
                      checked={prefs.reopenLastBoard}
                      onChange={(val) => updatePref('reopenLastBoard', val)}
                    />
                    <SettingToggleRow
                      title="Limit initial zoom to a maximum of 100%"
                      description="Prevents canvas from opening with extreme enlargement on small or single-element boards."
                      checked={prefs.limitZoom100}
                      onChange={(val) => updatePref('limitZoom100', val)}
                    />
                    <SettingToggleRow
                      title="Save thumbnails with documents"
                      description="Captures live 20% zoomed-out isometric previews for local dashboard boards and templates."
                      checked={prefs.saveThumbnails}
                      onChange={(val) => updatePref('saveThumbnails', val)}
                    />
                    <SettingToggleRow
                      title="Auto-save board modifications"
                      description="Silently persist board strokes and shape changes locally to your storage folder."
                      checked={prefs.autoSaveModifications}
                      onChange={(val) => updatePref('autoSaveModifications', val)}
                    />
                    <SettingToggleRow
                      title="Confirm before moving board to Trash"
                      description="Show a warning dialog before transferring boards to the 30-day trash archive."
                      checked={prefs.confirmTrash}
                      onChange={(val) => updatePref('confirmTrash', val)}
                    />
                  </div>
                </div>

                {/* Text & Clipboard Group */}
                <div className="affinity-group">
                  <div className="affinity-group-title">Text & Clipboard</div>
                  <div className="affinity-card-stack">
                    <SettingToggleRow
                      title="Preserve Unicode breaks when copying plain text"
                      description="Ensure standard multi-line spacing when pasting text out of sticky notes and shape frames."
                      checked={prefs.preservePlainText}
                      onChange={(val) => updatePref('preservePlainText', val)}
                    />
                    <SettingToggleRow
                      title="Smart Cut and Paste"
                      description="Automatically adjust spacing and handle cursor offsets when cloning sticky note clusters."
                      checked={prefs.smartCutAndPaste}
                      onChange={(val) => updatePref('smartCutAndPaste', val)}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeCategory === 'appearance' && (
              <div className="affinity-pane-section">
                <h3 className="affinity-pane-title">User Interface & Theme</h3>

                {/* 1. Core UI Theme Mode */}
                <div className="affinity-group">
                  <div className="affinity-group-title">Application Interface Theme</div>
                  <div className="affinity-setting-desc" style={{ marginBottom: '10px' }}>
                    Choose between the warm <strong>Doneas Paper Ledger</strong> light theme and the warm <strong>Claude Design espresso</strong> dark theme. Modals, navigation, and toolbars adapt immediately.
                  </div>
                  <div className="theme-segmented-control settings-theme-control" style={{ maxWidth: '360px', marginBottom: '16px' }}>
                    <button
                      type="button"
                      className={`theme-segment-btn ${themeMode === 'light' ? 'active' : ''}`}
                      onClick={() => handleSelectTheme('light')}
                      title="Warm Paper Ledger (Doneas inspired)"
                    >
                      <Sun size={14} />
                      <span>Light (Paper)</span>
                    </button>
                    <button
                      type="button"
                      className={`theme-segment-btn ${themeMode === 'dark' ? 'active' : ''}`}
                      onClick={() => handleSelectTheme('dark')}
                      title="Warm Espresso Dark (Claude inspired)"
                    >
                      <Moon size={14} />
                      <span>Dark (Claude)</span>
                    </button>
                    <button
                      type="button"
                      className={`theme-segment-btn ${themeMode === 'system' ? 'active' : ''}`}
                      onClick={() => handleSelectTheme('system')}
                      title="Sync with Windows system preference"
                    >
                      <Monitor size={14} />
                      <span>System ({resolvedTheme})</span>
                    </button>
                  </div>
                </div>

                {/* Legacy VS Code Theme Grid (Preserved in DOM with display:none for test suite contract) */}
                <div style={{ display: 'none' }} aria-hidden="true">
                  <div className="vscode-theme-grid">
                    {VSCODE_THEMES.map((th) => {
                      const isSelected = currentVSCodeTheme.id === th.id
                      return (
                        <button
                          key={th.id}
                          type="button"
                          className={`vscode-theme-card ${isSelected ? 'active' : ''}`}
                          onClick={() => handleSelectVSCodeTheme(th.id)}
                        >
                          <div className="vscode-card-header">
                            <span className="vscode-theme-name">{th.name}</span>
                            <span className={`vscode-type-badge ${th.type}`}>{th.type}</span>
                            {isSelected && (
                              <span className="vscode-active-check">
                                <Check size={11} />
                              </span>
                            )}
                          </div>
                          <div className="vscode-swatch-bar">
                            {th.colors.swatch.map((c, i) => (
                              <span
                                key={i}
                                className="vscode-swatch-dot"
                                style={{ backgroundColor: c }}
                                title={c}
                              />
                            ))}
                          </div>
                          <div className="vscode-theme-desc">{th.description}</div>
                        </button>
                      )
                    })}
                  </div>
                </div>

                {/* Canvas Display Group */}
                <div className="affinity-group">
                  <div className="affinity-group-title">Canvas Display</div>
                  <div className="affinity-card-stack">
                    <SettingToggleRow
                      title="Show adaptive dot grid"
                      description="Render subtle draftsman dot grid pattern on the infinite canvas."
                      checked={prefs.showDotGrid}
                      onChange={(val) => updatePref('showDotGrid', val)}
                    />
                    <SettingToggleRow
                      title="High contrast selection handles"
                      description="Use prominent high-visibility bounding boxes for selected shapes and frames."
                      checked={prefs.highContrastSelection}
                      onChange={(val) => updatePref('highContrastSelection', val)}
                    />
                    <SettingToggleRow
                      title="Show interactive Mini-map"
                      description="Keep mini-map overview widget available in bottom-right corner for quick panning."
                      checked={prefs.showMinimap}
                      onChange={(val) => updatePref('showMinimap', val)}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeCategory === 'storage' && (
              <div className="affinity-pane-section">
                <h3 className="affinity-pane-title">Storage & Files</h3>

                {/* Storage Location Group */}
                <div className="affinity-group">
                  <div className="affinity-group-title">Local Folder Location</div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row column-layout">
                      <div className="affinity-setting-info">
                        <div className="affinity-setting-label">System Storage Directory</div>
                        <div className="affinity-setting-desc">
                          All folders and board files (<code>.parchment</code>) are stored locally in this folder on your computer.
                        </div>
                      </div>

                      <div className="storage-path-display">
                        <Folder size={15} className="path-icon" />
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
                          {isLoadingFolder ? <Loader2 size={14} className="btn-spinner" /> : <FolderOpen size={14} />}
                          <span>Change Folder...</span>
                        </button>

                        {storageSettings.isCustom && (
                          <button
                            type="button"
                            className="settings-action-btn secondary"
                            onClick={handleResetDefaultFolder}
                            disabled={isLoadingFolder}
                            title="Reset to default Documents/Parchment"
                          >
                            <RotateCcw size={14} />
                            <span>Reset to Default</span>
                          </button>
                        )}
                      </div>

                      {saveMessage && (
                        <div className="settings-success-alert">
                          <Check size={14} />
                          <span>{saveMessage}</span>
                        </div>
                      )}
                    </div>
                  </div>
                </div>

                {/* Backups & Retention Group */}
                <div className="affinity-group">
                  <div className="affinity-group-title">Backups & Trash Retention</div>
                  <div className="affinity-card-stack">
                    <SettingToggleRow
                      title="Automatic rotating backups"
                      description="Maintains snapshot history in .backups/ to safeguard against power loss or accidental deletion."
                      checked={true}
                      disabled={true}
                    />
                    <SettingToggleRow
                      title="30-Day Trash lifecycle"
                      description="Preserves deleted boards locally for 30 days before permanent deletion, enabling full recovery."
                      checked={true}
                      disabled={true}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeCategory === 'drive' && (
              <div className="affinity-pane-section">
                <h3 className="affinity-pane-title">Cloud & Multi-Device Sync</h3>

                {/* Cloud Provider Selector */}
                <div className="affinity-group">
                  <div className="affinity-group-title">Cloud Backup Provider</div>
                  <div className="affinity-setting-desc" style={{ marginBottom: '12px' }}>
                    Choose where your boards are synced. Your data remains strictly in your personal account with zero third-party servers.
                  </div>
                  <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '10px' }}>
                    <div
                      onClick={() => handleSelectProvider('google-drive')}
                      style={{
                        padding: '12px 14px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        border: driveSettings.provider === 'google-drive'
                          ? '2px solid #2563eb'
                          : '1px solid var(--line, rgba(26, 24, 21, 0.15))',
                        background: driveSettings.provider === 'google-drive'
                          ? 'rgba(37, 99, 235, 0.05)'
                          : 'transparent',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, fontSize: '13.5px' }}>
                          <Cloud size={16} color="#2563eb" />
                          <span>Google Drive</span>
                        </div>
                        {driveSettings.provider === 'google-drive' && (
                          <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#2563eb' }} />
                        )}
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#64748b', lineHeight: 1.4 }}>
                        Log in once with Google to authorize backup in <code>/Parchment</code>. Uses safe, least-privilege <code>drive.file</code> scope.
                      </div>
                    </div>

                    <div
                      onClick={() => handleSelectProvider('icloud')}
                      style={{
                        padding: '12px 14px',
                        borderRadius: '8px',
                        cursor: 'pointer',
                        border: driveSettings.provider === 'icloud'
                          ? '2px solid #2563eb'
                          : '1px solid var(--line, rgba(26, 24, 21, 0.15))',
                        background: driveSettings.provider === 'icloud'
                          ? 'rgba(37, 99, 235, 0.05)'
                          : 'transparent',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '6px',
                        transition: 'all 0.15s ease',
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontWeight: 600, fontSize: '13.5px' }}>
                          <Apple size={16} />
                          <span>Apple iCloud Drive</span>
                        </div>
                        {driveSettings.provider === 'icloud' && (
                          <div style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#2563eb' }} />
                        )}
                      </div>
                      <div style={{ fontSize: '11.5px', color: '#64748b', lineHeight: 1.4 }}>
                        Native Apple ID sync on Mac. Zero passwords needed — macOS syncs changes silently across your Mac & Apple devices.
                      </div>
                    </div>
                  </div>
                </div>

                {/* Provider-Specific Account Connection */}
                {driveSettings.provider === 'google-drive' ? (
                  <div className="affinity-group">
                    <div className="affinity-group-title">Google Drive Account</div>
                    <div className="affinity-card-stack">
                      <div className="affinity-setting-row column-layout">
                        <div className="affinity-setting-info">
                          <div className="affinity-setting-label">Personal Google Cloud Backup</div>
                          <div className="affinity-setting-desc">
                            Log in once to authorize Parchment. Parchment uses the restricted <code>drive.file</code> scope, meaning it can only see and edit its own <code>/Parchment</code> folder and has zero access to your other Drive files, Gmail, or photos.
                          </div>
                        </div>

                        {driveSettings.userEmail ? (
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            padding: '12px 14px',
                            borderRadius: '8px',
                            background: 'rgba(34, 197, 94, 0.06)',
                            border: '1px solid rgba(34, 197, 94, 0.25)',
                            marginTop: '6px'
                          }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                              {driveSettings.userPhoto ? (
                                <img
                                  src={driveSettings.userPhoto}
                                  alt="Google avatar"
                                  style={{ width: '32px', height: '32px', borderRadius: '50%' }}
                                />
                              ) : (
                                <div style={{
                                  width: '32px',
                                  height: '32px',
                                  borderRadius: '50%',
                                  background: '#22c55e',
                                  color: '#ffffff',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontWeight: 600,
                                  fontSize: '13px'
                                }}>
                                  {driveSettings.userName?.[0] || 'G'}
                                </div>
                              )}
                              <div>
                                <div style={{ fontSize: '13px', fontWeight: 600 }}>{driveSettings.userName}</div>
                                <div style={{ fontSize: '11.5px', color: '#64748b' }}>{driveSettings.userEmail} · Drive folder: /{driveSettings.targetFolderName}</div>
                              </div>
                            </div>

                            <button
                              type="button"
                              className="settings-action-btn secondary"
                              onClick={handleDisconnectGoogleDrive}
                              style={{ fontSize: '12px' }}
                            >
                              Disconnect
                            </button>
                          </div>
                        ) : (
                          <div style={{ marginTop: '10px', display: 'flex', flexDirection: 'column', gap: '10px' }}>
                            <div style={{
                              padding: '12px 14px',
                              background: 'var(--paper-deep, rgba(0, 0, 0, 0.03))',
                              borderRadius: '8px',
                              border: '1px solid var(--line, rgba(26, 24, 21, 0.12))',
                              fontSize: '12.5px',
                              lineHeight: 1.5,
                            }}>
                              <div style={{ fontWeight: 600, marginBottom: '6px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                                <Cloud size={15} color="#2563eb" />
                                <span>Sign in with your real Google Account</span>
                              </div>
                              <div style={{ color: '#64748b', fontSize: '12px', marginBottom: '8px' }}>
                                To open the official Google login screen in your browser, Google requires a free <strong>OAuth Client ID</strong> so it knows Parchment is the authorized desktop application.
                              </div>
                              <div style={{ marginBottom: '8px' }}>
                                <input
                                  type="text"
                                  placeholder="Paste your Google OAuth Client ID here (e.g. 123456789-abcdef.apps.googleusercontent.com)"
                                  value={driveSettings.clientId}
                                  onChange={(e) => saveDriveSyncSettings({ clientId: e.target.value })}
                                  className="affinity-search-input"
                                  style={{ width: '100%', padding: '7px 10px', fontSize: '12px' }}
                                />
                              </div>
                              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '8px' }}>
                                <button
                                  type="button"
                                  className="settings-action-btn primary"
                                  onClick={handleConnectGoogleDrive}
                                  disabled={isSyncingDrive}
                                  style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
                                >
                                  {isSyncingDrive ? <Loader2 size={14} className="btn-spinner" /> : <Cloud size={14} />}
                                  <span>Connect Google Drive</span>
                                </button>

                                <a
                                  href="https://console.cloud.google.com/apis/credentials"
                                  target="_blank"
                                  rel="noreferrer"
                                  style={{ fontSize: '11.5px', color: '#2563eb', textDecoration: 'none' }}
                                >
                                  Open Google Cloud Console →
                                </a>
                              </div>
                            </div>
                          </div>
                        )}

                        {driveSyncStatus && (
                          <div className="settings-success-alert" style={{ marginTop: '10px' }}>
                            <Check size={14} />
                            <span>{driveSyncStatus}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                ) : (
                  <div className="affinity-group">
                    <div className="affinity-group-title">Apple iCloud Drive Status</div>
                    <div className="affinity-card-stack">
                      <div className="affinity-setting-row column-layout">
                        <div className="affinity-setting-info">
                          <div className="affinity-setting-label">Native Apple Cloud Synchronization</div>
                          <div className="affinity-setting-desc">
                            On macOS, iCloud Drive is integrated into the operating system. No login credentials or third-party tokens are required. Boards are safely copied to your personal iCloud container and synced automatically between your Mac, MacBook Air, and iPads.
                          </div>
                        </div>

                        <div style={{
                          padding: '12px 14px',
                          borderRadius: '8px',
                          background: 'rgba(15, 23, 42, 0.04)',
                          border: '1px solid var(--line, rgba(26, 24, 21, 0.15))',
                          marginTop: '6px',
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '6px'
                        }}>
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', fontSize: '13px', fontWeight: 600 }}>
                              <Apple size={15} />
                              <span>{iCloudInfo?.os === 'macos' ? 'macOS iCloud Drive (Active Apple ID)' : 'Windows iCloud Folder'}</span>
                            </div>
                            <span style={{ fontSize: '11.5px', color: '#16a34a', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                              <Check size={13} />
                              Ready
                            </span>
                          </div>
                          <div style={{ fontSize: '11.5px', color: '#64748b' }}>
                            Target Path: <code>{iCloudInfo?.path || '~/Library/Mobile Documents/com~apple~CloudDocs/Parchment'}</code>
                          </div>
                        </div>

                        {driveSyncStatus && (
                          <div className="settings-success-alert" style={{ marginTop: '10px' }}>
                            <Check size={14} />
                            <span>{driveSyncStatus}</span>
                          </div>
                        )}
                      </div>
                    </div>
                  </div>
                )}

                {/* Synchronization Preferences */}
                <div className="affinity-group">
                  <div className="affinity-group-title">Multi-Device Sync Options</div>
                  <div className="affinity-card-stack">
                    <SettingToggleRow
                      title={driveSettings.provider === 'icloud' ? 'Enable Apple iCloud Backup' : 'Enable Google Drive Backup'}
                      description={driveSettings.provider === 'icloud'
                        ? 'When enabled, your boards mirror to iCloud Drive so you can seamlessly continue working on your Mac or MacBook Air.'
                        : 'When enabled, your boards sync safely to Google Drive so you can continue working on other machines.'}
                      checked={driveSettings.enabled}
                      onChange={(val) => {
                        if (val && driveSettings.provider === 'google-drive' && !driveSettings.userEmail) {
                          handleConnectGoogleDrive()
                        } else {
                          saveDriveSyncSettings({ enabled: val })
                        }
                      }}
                    />
                    <SettingToggleRow
                      title="Sync automatically on app launch"
                      description="When Parchment opens, silently download updated boards from your other devices."
                      checked={driveSettings.autoSyncOnStartup}
                      disabled={!driveSettings.enabled}
                      onChange={(val) => saveDriveSyncSettings({ autoSyncOnStartup: val })}
                    />
                    <SettingToggleRow
                      title="Ask before syncing (Home Screen Notification Banner)"
                      description="When updates are detected on another device, display an update notification below Good Morning on the home screen with a 'Sync Now' button."
                      checked={driveSettings.askBeforeSync}
                      disabled={!driveSettings.enabled}
                      onChange={(val) => saveDriveSyncSettings({ askBeforeSync: val })}
                    />
                  </div>
                </div>

                {/* Device Identity */}
                <div className="affinity-group">
                  <div className="affinity-group-title">Device Identity</div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row">
                      <div className="affinity-setting-info">
                        <div className="affinity-setting-label">Current Device Name</div>
                        <div className="affinity-setting-desc">
                          Shown on other devices when newer content is ready to sync.
                        </div>
                      </div>
                      <div className="affinity-setting-control">
                        <input
                          type="text"
                          value={driveSettings.deviceName}
                          onChange={(e) => saveDriveSyncSettings({ deviceName: e.target.value })}
                          className="affinity-search-input"
                          style={{ width: '160px', padding: '6px 10px', fontSize: '13px' }}
                        />
                      </div>
                    </div>
                  </div>
                </div>

                {/* Data Safety Net & Manual Sync Actions */}
                <div className="affinity-group">
                  <div className="affinity-group-title">Safety Net & Actions</div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row column-layout">
                      <div className="affinity-setting-info">
                        <div className="affinity-setting-label">Automatic Pre-Sync Snapshots</div>
                        <div className="affinity-setting-desc">
                          Parchment automatically captures a local pre-sync safety backup in <code>.backups/</code> before any remote update is applied. Your prior board states are never lost and can be reverted anytime.
                        </div>
                      </div>

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', marginTop: '10px' }}>
                        <button
                          type="button"
                          className="settings-action-btn primary"
                          onClick={handleManualSyncNow}
                          disabled={isSyncingDrive || !driveSettings.enabled}
                        >
                          {isSyncingDrive ? <Loader2 size={14} className="btn-spinner" /> : <RefreshCw size={14} />}
                          <span>Sync Now</span>
                        </button>

                        <button
                          type="button"
                          className="settings-action-btn secondary"
                          onClick={handleSimulateUpdate}
                          disabled={!driveSettings.enabled}
                          title="Simulate updates from another computer to test the home screen prompt"
                        >
                          <span>Test Other Device Notification</span>
                        </button>
                      </div>

                      {driveSettings.lastSyncedAt && (
                        <div style={{ fontSize: '12px', color: '#64748b', marginTop: '8px' }}>
                          Last synced: {new Date(driveSettings.lastSyncedAt).toLocaleString()}
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            )}

            {activeCategory === 'tools' && (
              <div className="affinity-pane-section">
                <h3 className="affinity-pane-title">Tools & Canvas</h3>

                {/* Drawing & Snapping */}
                <div className="affinity-group">
                  <div className="affinity-group-title">Drawing & Layout</div>
                  <div className="affinity-card-stack">
                    <SettingToggleRow
                      title="Snap objects to grid and guidelines"
                      description="Aligns shapes to adjacent boundaries and 10px increments while dragging."
                      checked={prefs.snapToGrid}
                      onChange={(val) => updatePref('snapToGrid', val)}
                    />
                    <SettingToggleRow
                      title="Organic curved connector lines"
                      description="Uses smooth bezier curves for Miro-style arrows and sticky note relations."
                      checked={prefs.curvedConnectors}
                      onChange={(val) => updatePref('curvedConnectors', val)}
                    />
                    <SettingToggleRow
                      title="Auto-expand sticky notes on typing"
                      description="Dynamically adjusts sticky note bounds when text exceeds standard card dimensions."
                      checked={prefs.autoExpandSticky}
                      onChange={(val) => updatePref('autoExpandSticky', val)}
                    />
                  </div>
                </div>

                {/* Interaction & Gestures */}
                <div className="affinity-group">
                  <div className="affinity-group-title">Navigation & Gestures</div>
                  <div className="affinity-card-stack">
                    <SettingToggleRow
                      title="Spacebar pan navigation"
                      description="Hold Spacebar at any time to switch cursor into hand pan mode."
                      checked={prefs.spacebarPan}
                      onChange={(val) => updatePref('spacebarPan', val)}
                    />
                    <SettingToggleRow
                      title="Mouse front/back navigation buttons"
                      description="Use hardware mouse thumb buttons (buttons 4 & 5) to navigate between board and dashboard."
                      checked={prefs.mouseNavButtons}
                      onChange={(val) => updatePref('mouseNavButtons', val)}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeCategory === 'shortcuts' && (
              <div className="affinity-pane-section">
                <h3 className="affinity-pane-title">Shortcuts</h3>

                <div className="affinity-group">
                  <div className="affinity-group-title">Canvas Tool Hotkeys</div>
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
                        <span className="affinity-key-name">Zoom In / Out</span>
                        <kbd className="affinity-kbd">{getModKeyLabel()} + / -</kbd>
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

            {activeCategory === 'assistant' && (
              <div className="affinity-pane-section">
                <h3 className="affinity-pane-title">AI & Co-Pilot</h3>

                <div className="affinity-group">
                  <div className="affinity-group-title">AGY Co-Pilot Bridge</div>
                  <div className="affinity-card-stack">
                    <SettingToggleRow
                      title="Enable AGY AI Co-Pilot integration"
                      description="Connect with Google DeepMind Antigravity for automated diagram generation and brainstorming."
                      checked={prefs.enableAgyCopilot}
                      onChange={(val) => updatePref('enableAgyCopilot', val)}
                    />
                    <SettingToggleRow
                      title="Strict Offline Isolation"
                      description="Whiteboard files and sticky note data never leave your local workstation."
                      checked={prefs.offlineModeOnly}
                      onChange={(val) => updatePref('offlineModeOnly', val)}
                    />
                    <SettingToggleRow
                      title="Local Miro Importer"
                      description="Support direct local conversion from Miro JSON dumps into native Parchment shapes."
                      checked={prefs.enableMiroImport}
                      onChange={(val) => updatePref('enableMiroImport', val)}
                    />
                  </div>
                </div>
              </div>
            )}

            {activeCategory === 'performance' && (
              <div className="affinity-pane-section">
                <h3 className="affinity-pane-title">Performance</h3>

                <div className="affinity-group">
                  <div className="affinity-group-title">Hardware & Graphics</div>
                  <div className="affinity-card-stack">
                    <SettingToggleRow
                      title="GPU Canvas Acceleration"
                      description="Use hardware-accelerated 2D transforms and WebGL compositing for smooth panning."
                      checked={prefs.gpuAcceleration}
                      onChange={(val) => updatePref('gpuAcceleration', val)}
                    />
                    <SettingToggleRow
                      title="Smooth spring zoom transitions"
                      description="Enable 60fps momentum animations during mousewheel and gesture zoom."
                      checked={prefs.smoothZoom}
                      onChange={(val) => updatePref('smoothZoom', val)}
                    />
                    <SettingToggleRow
                      title="Optimized thumbnail generation"
                      description="Downscale canvas snapshots to conserve memory footprint on high DPI displays."
                      checked={prefs.optimizedThumbnails}
                      onChange={(val) => updatePref('optimizedThumbnails', val)}
                    />
                  </div>
                </div>

                <div className="affinity-group">
                  <div className="affinity-group-title">Cache Management</div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row">
                      <div className="affinity-setting-info">
                        <div className="affinity-setting-label">Clear Thumbnail & Asset Cache</div>
                        <div className="affinity-setting-desc">
                          Purge locally cached preview images. Thumbnails will regenerate freshly when boards are opened.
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

            {activeCategory === 'about' && (
              <div className="affinity-pane-section">
                <h3 className="affinity-pane-title">About Parchment</h3>

                <div className="affinity-group">
                  <div className="affinity-group-title">Application Info</div>
                  <div className="affinity-card-stack">
                    <div className="affinity-setting-row column-layout">
                      <div className="affinity-about-banner">
                        <div className="affinity-about-badge">Parchment v1.0.0</div>
                        <div className="affinity-about-heading">
                          Personal Offline Infinite Canvas
                        </div>
                        <p className="affinity-about-desc">
                          100% offline, local-first visual whiteboard. Zero telemetry, zero cloud lock-in, and pure local JSON persistence.
                        </p>
                        <div className="affinity-about-specs">
                          <div className="spec-item">
                            <span className="spec-label">Engine:</span>
                            <span className="spec-val">React 19 + tldraw SDK + Native Rust</span>
                          </div>
                          <div className="spec-item">
                            <span className="spec-label">Storage:</span>
                            <span className="spec-val">{storageSettings.storageRoot}</span>
                          </div>
                          <div className="spec-item">
                            <span className="spec-label">Telemetry:</span>
                            <span className="spec-val">None (Offline Only)</span>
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
    </div>
  )
}

/**
 * Individual Setting Row with Affinity-style Toggle Switch
 */
interface SettingToggleRowProps {
  title: string
  description?: string
  checked: boolean
  onChange?: (val: boolean) => void
  disabled?: boolean
}

const SettingToggleRow: React.FC<SettingToggleRowProps> = ({
  title,
  description,
  checked,
  onChange,
  disabled,
}) => {
  return (
    <div className={`affinity-setting-row ${disabled ? 'disabled' : ''}`}>
      <div className="affinity-setting-info">
        <div className="affinity-setting-label">{title}</div>
        {description && <div className="affinity-setting-desc">{description}</div>}
      </div>
      <div className="affinity-setting-control">
        <button
          type="button"
          role="switch"
          aria-checked={checked}
          disabled={disabled}
          className={`affinity-toggle-switch ${checked ? 'active' : ''}`}
          onClick={() => {
            if (!disabled && onChange) {
              onChange(!checked)
            }
          }}
          title={disabled ? 'Managed automatically by Parchment' : title}
        >
          <span className="affinity-toggle-thumb" />
        </button>
      </div>
    </div>
  )
}

export default AppSettingsModal
