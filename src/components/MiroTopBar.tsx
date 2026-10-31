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
  Bell,
  Check,
} from 'lucide-react'
import {
  exportBoardAsFile,
  loadBoardFromFile,
  exportBoardAsImage,
  exportBoardAsPdf,
  saveBoardToLocalStorage,
} from '../utils/localPersistence'
import { MiroTimerIcon } from './MiroTimer'
import { isMacPlatform } from '../utils/platform'
import { getUnreadCount } from '../utils/notificationStore'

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
  saveStatus?: 'idle' | 'saving' | 'saved'
  onOpenNotifications?: () => void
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
  saveStatus = 'idle',
  onOpenNotifications,
}) => {
  const [isEditingTitle, setIsEditingTitle] = useState(false)
  const [tempTitle, setTempTitle] = useState(title)
  const [exportMenuOpen, setExportMenuOpen] = useState(false)
  const [unreadNotifications, setUnreadNotifications] = useState(0)

  useEffect(() => {
    setUnreadNotifications(getUnreadCount())
    const handleNotifChanged = () => setUnreadNotifications(getUnreadCount())
    window.addEventListener('parchment:notifications-changed', handleNotifChanged)
    return () => window.removeEventListener('parchment:notifications-changed', handleNotifChanged)
  }, [])
  const fileInputRef = useRef<HTMLInputElement>(null)
  const exportMenuRef = useRef<HTMLDivElement>(null)

  const [internalCanUndo, setInternalCanUndo] = useState(canUndo)
  const [internalCanRedo, setInternalCanRedo] = useState(canRedo)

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

      {/* Left group: individual floating islands */}
      <div className="miro-topbar-left">
        {/* Island 1: Dedicated Parchment Brand Island */}
        <button
          type="button"
          className="topbar-island parchment-brand-island clickable"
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

        {/* Island 2: Dedicated Board Title Island */}
        <div className="topbar-island board-title-island">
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
            {/* Ambient Disk Save Status Indicator */}
            {saveStatus !== 'idle' && (
              <div
                className={`topbar-save-status-pill ${saveStatus}`}
                title={saveStatus === 'saving' ? 'Saving changes to disk...' : 'All changes saved to disk'}
                aria-label={saveStatus === 'saving' ? 'Saving' : 'All changes saved'}
              >
                {saveStatus === 'saving' ? (
                  <span className="save-status-dot pulse" />
                ) : (
                  <Check size={12} className="save-status-check" />
                )}
                <span className="save-status-label">{saveStatus === 'saving' ? 'Saving...' : 'Saved'}</span>
              </div>
            )}
          </div>
        </div>

        {/* Island 3: Dedicated Undo / Redo Island */}
        <div className="topbar-island topbar-undo-island">
          <button
            className="topbar-tool-btn"
            disabled={!effectiveCanUndo}
            onClick={() => editor?.undo()}
            title={isMacPlatform() ? 'Undo (⌘Z)' : 'Undo (Ctrl+Z)'}
          >
            <Undo2 size={15} />
          </button>
          <button
            className="topbar-tool-btn"
            disabled={!effectiveCanRedo}
            onClick={() => editor?.redo()}
            title={isMacPlatform() ? 'Redo (⌘⇧Z)' : 'Redo (Ctrl+Y)'}
          >
            <Redo2 size={15} />
          </button>
        </div>
      </div>

      {/* Right group: Timer, Export & Settings Island */}
      <div className="miro-topbar-right">
        <div className="topbar-island topbar-actions-island">
          {/* Miro Timer & Music button */}
          {onToggleTimer && (
            <button
              className={`miro-icon-btn timer-btn ${isTimerOpen ? 'active' : ''} ${isTimerRunning ? 'running' : ''}`}
              onClick={onToggleTimer}
              title="Timer & Music"
            >
              <MiroTimerIcon size={16} />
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
          )}

          {/* Export icon button (icon-only, no text and no dropdown chevron) */}
          <div className="topbar-export-wrapper" ref={exportMenuRef}>
            <button
              className="miro-icon-btn export-btn"
              onClick={() => setExportMenuOpen(!exportMenuOpen)}
              title="Export (PNG, SVG, PDF, .parchment)"
            >
              <Download size={16} />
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

          {/* Notifications Bell button */}
          {onOpenNotifications && (
            <button
              className="miro-icon-btn notif-bell-btn"
              onClick={onOpenNotifications}
              title={unreadNotifications > 0 ? `${unreadNotifications} unread notifications` : 'Notifications'}
              aria-label="Notifications"
            >
              <Bell size={16} />
              {unreadNotifications > 0 && <span className="topbar-notif-dot" />}
            </button>
          )}

          {/* Settings icon button */}
          {onOpenSettings && (
            <button
              className="miro-icon-btn settings-btn"
              onClick={onOpenSettings}
              title="App Settings"
            >
              <Settings size={16} />
            </button>
          )}
        </div>
      </div>
    </header>
  )
}

export { MiroTopBar as ParchmentTopBar }
export default MiroTopBar
