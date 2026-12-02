import React, { useState, useRef, useEffect } from 'react'
import type { Editor } from 'tldraw'
import { react } from 'tldraw'
import {
  Download,
  FolderOpen,
  Image,
  Undo2,
  Redo2,
  Settings,
  FileText,
  FileCode,
  Music,
  Volume2,
  VolumeX,
  Play,
  Pause,
  Copy,
  ArrowUpCircle,
  X,
  HelpCircle,
} from 'lucide-react'
import {
  getCachedUpdateState,
  subscribeUpdater,
  isActionableUpdate,
  type UpdateCheckResult,
} from '../utils/updaterManager'
import {
  exportBoardAsFile,
  loadBoardFromFile,
  exportBoardAsImage,
  exportBoardAsPdf,
  saveBoardToLocalStorage,
} from '../utils/localPersistence'
import { copyBoardAsMarkdown } from '../utils/boardMarkdown'
import { MiroTimerIcon, FOCUS_SOUND_PADS } from './MiroTimer'
import { isMacPlatform } from '../utils/platform'

interface MiroTopBarProps {
  editor: Editor | null
  title: string
  onTitleChange: (newTitle: string) => void
  onOpenImporter?: () => void
  onGoToDashboard?: () => void
  canUndo?: boolean
  canRedo?: boolean
  onOpenSettings?: () => void
  isTimerOpen?: boolean
  onToggleTimer?: () => void
  isTimerRunning?: boolean
  timerRemainingSeconds?: number
}

export const MiroTopBar: React.FC<MiroTopBarProps> = ({
  editor,
  title,
  onTitleChange,
  onOpenImporter,
  onGoToDashboard,
  canUndo = false,
  canRedo = false,
  onOpenSettings,
  isTimerOpen = false,
  onToggleTimer,
  isTimerRunning = false,
  timerRemainingSeconds = 0,
}) => {
  const [isEditingTitle, setIsEditingTitle] = useState(false)
  const [tempTitle, setTempTitle] = useState(title)
  const [exportMenuOpen, setExportMenuOpen] = useState(false)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const exportMenuRef = useRef<HTMLDivElement>(null)

  const [internalCanUndo, setInternalCanUndo] = useState(canUndo)
  const [internalCanRedo, setInternalCanRedo] = useState(canRedo)
  const [saveState, setSaveState] = useState<'saved' | 'dirty' | 'saving' | 'error'>('saved')
  const [updateInfo, setUpdateInfo] = useState<UpdateCheckResult | null>(() => getCachedUpdateState())
  const [podState, setPodState] = useState<{
    activePod: 'timer' | 'music' | null
    activeSound: string
    activeSoundLabel: string
    isSoundPlaying: boolean
    isSoundPaused: boolean
    isMuted: boolean
  }>({
    activePod: isTimerOpen ? 'timer' : null,
    activeSound: 'none',
    activeSoundLabel: '',
    isSoundPlaying: false,
    isSoundPaused: false,
    isMuted: false,
  })

  useEffect(() => {
    const handlePodState = (e: Event) => {
      const detail = (
        e as CustomEvent<{
          activePod: 'timer' | 'music' | null
          activeSound?: string
          activeSoundLabel?: string
          isSoundPlaying: boolean
          isSoundPaused?: boolean
          isMuted?: boolean
        }>
      ).detail
      if (detail) {
        setPodState({
          activePod: detail.activePod,
          activeSound: detail.activeSound || 'none',
          activeSoundLabel: detail.activeSoundLabel || '',
          isSoundPlaying: Boolean(detail.isSoundPlaying),
          isSoundPaused: Boolean(detail.isSoundPaused),
          isMuted: Boolean(detail.isMuted),
        })
      }
    }
    window.addEventListener('parchment:top-pod-state', handlePodState)
    const onSaveState = (e: Event) => {
      const next = (e as CustomEvent<{ state?: 'saved' | 'dirty' | 'saving' | 'error' }>).detail?.state
      if (next) setSaveState(next)
    }
    window.addEventListener('parchment:save-state', onSaveState)
    return () => {
      window.removeEventListener('parchment:top-pod-state', handlePodState)
      window.removeEventListener('parchment:save-state', onSaveState)
    }
  }, [])

  useEffect(() => {
    return subscribeUpdater((info) => setUpdateInfo(info))
  }, [])

  const hasActionableUpdate = isActionableUpdate(updateInfo)

  const toggleTopPod = (pod: 'timer' | 'music') => {
    window.dispatchEvent(new CustomEvent('parchment:toggle-top-pod', { detail: { pod } }))
    void onToggleTimer
  }

  useEffect(() => {
    if (!editor) return
    const unlisten = react('track undo redo', () => {
      setInternalCanUndo(editor.getCanUndo())
      setInternalCanRedo(editor.getCanRedo())
    })
    return () => unlisten()
  }, [editor])

  const effectiveCanUndo = editor ? internalCanUndo : canUndo
  const effectiveCanRedo = editor ? internalCanRedo : canRedo

  useEffect(() => {
    setTempTitle(title)
  }, [title])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (exportMenuRef.current && !exportMenuRef.current.contains(e.target as Node)) {
        setExportMenuOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  const handleTitleSubmit = () => {
    setIsEditingTitle(false)
    if (tempTitle.trim()) {
      onTitleChange(tempTitle.trim())
      if (editor) {
        saveBoardToLocalStorage(editor, tempTitle.trim())
      }
    }
  }

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0]
    if (!file || !editor) return
    try {
      const loadedTitle = await loadBoardFromFile(file, editor)
      onTitleChange(loadedTitle)
      setSaveState('saved')
      setExportMenuOpen(false)
    } catch (err) {
      alert('Error loading board file. Please check file format.')
      console.error(err)
    }
  }

  return (
    <header className="miro-topbar miro-island-topbar">
      {/* Hidden file input for opening board */}
      <input
        type="file"
        ref={fileInputRef}
        style={{ display: 'none' }}
        accept=".parchment,.json"
        onChange={handleFileChange}
      />

      {/* Left group: single unified frosted-glass capsule */}
      <div className="miro-topbar-left">
        <div className="topbar-island topbar-unified-left">
          <button
            type="button"
            className="topbar-brand-btn"
            onClick={onGoToDashboard}
            title="Parchment Dashboard (Home)"
            aria-label="Parchment Dashboard (Home)"
          >
            <img
              src="/parchment_icon.png"
              alt="Parchment"
              className="parchment-brand-icon-img"
            />
          </button>

          <div className="miro-title-container">
            {isEditingTitle ? (
              <input
                type="text"
                className="miro-title-input"
                value={tempTitle}
                size={Math.max(tempTitle.length + 1, 4)}
                autoFocus
                spellCheck={true}
                onChange={(e) => setTempTitle(e.target.value)}
                onBlur={handleTitleSubmit}
                onKeyDown={(e) => e.key === 'Enter' && handleTitleSubmit()}
              />
            ) : (
              <span
                className="miro-title-text"
                onClick={() => setIsEditingTitle(true)}
                title="Click to rename board"
              >
                {title}
              </span>
            )}
          </div>

          {saveState === 'error' && (
            <button
              type="button"
              onClick={() => {
                const retry = (window as unknown as { __parchmentRetrySave?: () => void }).__parchmentRetrySave
                retry?.()
              }}
              title="Failed to save to disk — click to retry"
              style={{
                fontSize: '11px',
                fontWeight: 600,
                color: '#b91c1c',
                backgroundColor: '#fef2f2',
                border: '1px solid #fecaca',
                borderRadius: '999px',
                padding: '2px 8px',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              Unsaved · Retry
            </button>
          )}

          <span className="topbar-island-divider" />

          <button
            type="button"
            className="topbar-tool-btn"
            disabled={!effectiveCanUndo}
            onClick={() => editor?.undo()}
            title={isMacPlatform() ? 'Undo (⌘Z)' : 'Undo (Ctrl+Z)'}
          >
            <Undo2 size={15} />
          </button>
          <button
            type="button"
            className="topbar-tool-btn"
            disabled={!effectiveCanRedo}
            onClick={() => editor?.redo()}
            title={isMacPlatform() ? 'Redo (⌘⇧Z)' : 'Redo (Ctrl+Y)'}
          >
            <Redo2 size={15} />
          </button>
        </div>
      </div>

      {/* Right group: Dynamic Island Ambience Widget (when playing) + Timer capsule + Export/Settings capsule */}
      <div className="miro-topbar-right">
        {/* Dynamic Island Rectangular Ambience Widget when sound is active or paused */}
        {(podState.isSoundPlaying || podState.isSoundPaused) && podState.activeSound !== 'none' && (
          <div
            className={`topbar-ambience-island vibe-${podState.activeSound} ${podState.isSoundPaused ? 'is-paused' : ''} ${podState.isMuted ? 'is-muted' : ''} ${podState.activePod === 'music' ? 'is-open' : ''}`}
            onClick={() => toggleTopPod('music')}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
              if (e.key === 'Enter' || e.key === ' ') toggleTopPod('music')
            }}
            title={`${podState.activeSoundLabel || 'Ambience'} — Click to switch soundscape`}
          >
            <span className="ambience-island-icon" aria-hidden="true">
              {FOCUS_SOUND_PADS.find((p) => p.id === podState.activeSound)?.renderIcon() || (
                <Music size={15} />
              )}
            </span>
            <span className="ambience-island-label">
              {podState.activeSoundLabel || 'Ambience'}
            </span>
            <button
              type="button"
              className={`ambience-island-ctrl-btn ${podState.isSoundPaused ? 'is-paused' : ''}`}
              onClick={(e) => {
                e.stopPropagation()
                window.dispatchEvent(new CustomEvent('parchment:toggle-sound-playpause'))
              }}
              title={podState.isSoundPlaying ? 'Pause ambience' : 'Resume ambience'}
              aria-label={podState.isSoundPlaying ? 'Pause ambience' : 'Resume ambience'}
            >
              {podState.isSoundPlaying ? <Pause size={12} /> : <Play size={12} />}
            </button>
            <button
              type="button"
              className={`ambience-island-mute-btn ${podState.isMuted ? 'muted' : ''}`}
              onClick={(e) => {
                e.stopPropagation()
                window.dispatchEvent(new CustomEvent('parchment:toggle-sound-mute'))
              }}
              title={podState.isMuted ? 'Unmute ambience' : 'Mute ambience'}
              aria-label={podState.isMuted ? 'Unmute ambience' : 'Mute ambience'}
            >
              {podState.isMuted ? <VolumeX size={13} /> : <Volume2 size={13} />}
            </button>
            <button
              type="button"
              className="ambience-island-mute-btn"
              onClick={(e) => {
                e.stopPropagation()
                window.dispatchEvent(new CustomEvent('parchment:stop-sound'))
              }}
              title="Turn off ambience"
              aria-label="Turn off ambience"
            >
              <X size={13} />
            </button>
          </div>
        )}

        {/* Capsule 1: Timer & Music (Music collapses into Dynamic Island widget above when playing) */}
        <div className="topbar-island topbar-studio-capsule topbar-unified-right">
          <button
            type="button"
            className={`miro-icon-btn timer-btn focus-toggle-btn ${podState.activePod === 'timer' ? 'active' : ''} ${isTimerRunning ? 'running' : ''}`}
            onClick={() => toggleTopPod('timer')}
            title="Pomodoro & Timer"
          >
            <MiroTimerIcon size={15} />
            {isTimerRunning && (
              <span className="topbar-timer-badge">
                {Math.floor(timerRemainingSeconds / 60)
                  .toString()
                  .padStart(2, '0')}
                :
                {(timerRemainingSeconds % 60)
                  .toString()
                  .padStart(2, '0')}
              </span>
            )}
          </button>

          {!((podState.isSoundPlaying || podState.isSoundPaused) && podState.activeSound !== 'none') && (
            <button
              type="button"
              className={`miro-icon-btn focus-toggle-btn ${podState.activePod === 'music' ? 'active' : ''}`}
              onClick={() => toggleTopPod('music')}
              title="Nature Ambience"
            >
              <Music size={15} />
            </button>
          )}
        </div>

        {/* Capsule 2: Export / Downloads & Settings */}
        <div className="topbar-island topbar-actions-island topbar-unified-right">
          {/* Export / Save button */}
          <div className="topbar-export-wrapper" ref={exportMenuRef}>
            <button
              type="button"
              className="miro-icon-btn export-btn"
              onClick={() => setExportMenuOpen(!exportMenuOpen)}
              title="Export & Copy Markdown (PNG, SVG, PDF, .parchment)"
            >
              <Download size={15} />
            </button>

            {exportMenuOpen && (
              <div className="miro-topbar-menu export-dropdown-menu">
                <button
                  className="dropdown-item"
                  onClick={() => {
                    if (editor) exportBoardAsImage(editor, 'png')
                    setExportMenuOpen(false)
                  }}
                >
                  <Image size={15} />
                  <span>Export as Image (PNG)</span>
                </button>
                <button
                  className="dropdown-item"
                  onClick={() => {
                    if (editor) exportBoardAsImage(editor, 'svg')
                    setExportMenuOpen(false)
                  }}
                >
                  <FileCode size={15} />
                  <span>Export as Vector (SVG)</span>
                </button>
                <button
                  className="dropdown-item"
                  onClick={() => {
                    if (editor) exportBoardAsPdf(editor, title)
                    setExportMenuOpen(false)
                  }}
                >
                  <FileText size={15} />
                  <span>Export as PDF</span>
                </button>
                <div className="menu-divider" />
                {editor && editor.getSelectedShapeIds().length > 0 && (
                  <button
                    className="dropdown-item"
                    onClick={async () => {
                      const res = await copyBoardAsMarkdown(editor, title, { selectionOnly: true })
                      window.dispatchEvent(
                        new CustomEvent('parchment:toast', {
                          detail: {
                            text: res.ok
                              ? `Copied selection as Markdown (${res.itemCount} items)`
                              : 'Could not copy Markdown to clipboard',
                            icon: res.ok ? '📋' : '⚠️',
                          },
                        })
                      )
                      setExportMenuOpen(false)
                    }}
                  >
                    <Copy size={15} />
                    <span>Copy Selection as Markdown</span>
                  </button>
                )}
                <button
                  className="dropdown-item"
                  onClick={async () => {
                    if (editor) {
                      const res = await copyBoardAsMarkdown(editor, title, { selectionOnly: false })
                      window.dispatchEvent(
                        new CustomEvent('parchment:toast', {
                          detail: {
                            text: res.ok
                              ? `Copied board as Markdown (${res.itemCount} items)`
                              : 'Could not copy Markdown to clipboard',
                            icon: res.ok ? '📋' : '⚠️',
                          },
                        })
                      )
                    }
                    setExportMenuOpen(false)
                  }}
                >
                  <Copy size={15} />
                  <span>Copy Board as Markdown</span>
                </button>
                <div className="menu-divider" />
                <button
                  className="dropdown-item"
                  onClick={() => {
                    if (editor) exportBoardAsFile(editor, title)
                    setExportMenuOpen(false)
                  }}
                >
                  <Download size={15} />
                  <span>Export Board File (.parchment)</span>
                </button>
                <div className="menu-divider" />
                <button
                  className="dropdown-item"
                  onClick={() => {
                    fileInputRef.current?.click()
                    setExportMenuOpen(false)
                  }}
                >
                  <FolderOpen size={15} />
                  <span>Open Board File (.parchment)...</span>
                </button>
                {onOpenImporter && (
                  <button
                    className="dropdown-item"
                    onClick={() => {
                      onOpenImporter()
                      setExportMenuOpen(false)
                    }}
                  >
                    <FolderOpen size={15} />
                    <span>Import JSON...</span>
                  </button>
                )}
              </div>
            )}
          </div>

          {/* Update Available Pill */}
          {hasActionableUpdate && onOpenSettings && (
            <button
              type="button"
              className="update-available-pill topbar-update-pill"
              onClick={() => {
                window.dispatchEvent(
                  new CustomEvent('parchment:open-settings-tab', { detail: { tab: 'updates' } })
                )
                onOpenSettings()
              }}
              title={`Update to Parchment v${updateInfo?.latestVersion}`}
            >
              <ArrowUpCircle size={14} />
              <span>Update Available</span>
            </button>
          )}

          {/* Shortcuts & Help icon button */}
          <button
            type="button"
            className="miro-icon-btn help-btn"
            onClick={() => window.dispatchEvent(new CustomEvent('parchment:open-help'))}
            title="Shortcuts & Help"
            aria-label="Shortcuts & Help"
          >
            <HelpCircle size={15} />
          </button>

          {/* Settings icon button */}
          {onOpenSettings && (
            <button
              className="miro-icon-btn settings-btn"
              onClick={onOpenSettings}
              title={hasActionableUpdate ? `App Settings (Update v${updateInfo?.latestVersion} available)` : 'App Settings'}
              style={{ position: 'relative' }}
            >
              <Settings size={16} />
              {hasActionableUpdate && <span className="settings-update-dot" aria-hidden="true" />}
            </button>
          )}
        </div>
      </div>
    </header>
  )
}

export { MiroTopBar as ParchmentTopBar }
export default MiroTopBar
