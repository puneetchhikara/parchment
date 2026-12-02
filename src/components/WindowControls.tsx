import React, { useEffect, useState } from 'react'
import { react, type Editor } from 'tldraw'
import { Undo2, Redo2 } from 'lucide-react'
import { saveBoardToLocalStorage } from '../utils/localPersistence'
import { isMacPlatform } from '../utils/platform'

type WindowCmd = 'drag' | 'minimize' | 'maximize' | 'close'

function sendWindowCmd(cmd: WindowCmd) {
  const ipc = (window as unknown as { ipc?: { postMessage?: (msg: string) => void } }).ipc
  if (ipc && typeof ipc.postMessage === 'function') {
    ipc.postMessage(cmd)
    return
  }
  fetch(`/api/window/${cmd}`, { method: 'POST' }).catch(() => {})
}

interface WindowControlsProps {
  mode: 'dashboard' | 'canvas'
  editor?: Editor | null
  title?: string
  onTitleChange?: (newTitle: string) => void
  onGoToDashboard?: () => void
}

export const WindowControls: React.FC<WindowControlsProps> = ({
  mode,
  editor,
  title = 'Untitled Parchment',
  onTitleChange,
  onGoToDashboard,
}) => {
  const isFrameless =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { __PARCHMENT_FRAMELESS__?: boolean }).__PARCHMENT_FRAMELESS__)

  const [isEditingTitle, setIsEditingTitle] = useState(false)
  const [tempTitle, setTempTitle] = useState(title)
  const [canUndo, setCanUndo] = useState(false)
  const [canRedo, setCanRedo] = useState(false)
  const [saveState, setSaveState] = useState<'saved' | 'dirty' | 'saving' | 'error'>('saved')

  useEffect(() => {
    const onSaveState = (e: Event) => {
      const next = (e as CustomEvent<{ state?: 'saved' | 'dirty' | 'saving' | 'error' }>).detail?.state
      if (next) setSaveState(next)
    }
    window.addEventListener('parchment:save-state', onSaveState)
    return () => window.removeEventListener('parchment:save-state', onSaveState)
  }, [])

  useEffect(() => {
    setTempTitle(title)
  }, [title])

  useEffect(() => {
    if (!editor) return
    const dispose = react('frameless-history', () => {
      setCanUndo(editor.getCanUndo())
      setCanRedo(editor.getCanRedo())
    })
    return () => dispose()
  }, [editor])

  useEffect(() => {
    if (!isFrameless) return
    document.body.classList.add('is-frameless')
    return () => {
      document.body.classList.remove('is-frameless')
    }
  }, [isFrameless])

  useEffect(() => {
    if (!isFrameless) return
    document.body.classList.toggle('is-frameless-canvas', mode === 'canvas')
    return () => {
      document.body.classList.remove('is-frameless-canvas')
    }
  }, [isFrameless, mode])

  if (!isFrameless) return null

  const commitTitle = () => {
    setIsEditingTitle(false)
    const trimmed = tempTitle.trim()
    if (trimmed && trimmed !== title) {
      onTitleChange?.(trimmed)
      if (editor) {
        saveBoardToLocalStorage(editor, trimmed)
      }
    } else {
      setTempTitle(title)
    }
  }

  const buttons = (
    <div className="frameless-win-btn-group" role="group" aria-label="Window controls">
      <button
        type="button"
        className="frameless-win-btn"
        onClick={() => sendWindowCmd('minimize')}
        title="Minimize"
        aria-label="Minimize"
      >
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path d="M1 5h8" stroke="currentColor" strokeWidth="1.2" strokeLinecap="round" />
        </svg>
      </button>
      <button
        type="button"
        className="frameless-win-btn"
        onClick={() => sendWindowCmd('maximize')}
        title="Maximize"
        aria-label="Maximize"
      >
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <rect
            x="1.5"
            y="1.5"
            width="7"
            height="7"
            rx="1"
            fill="none"
            stroke="currentColor"
            strokeWidth="1.2"
          />
        </svg>
      </button>
      <button
        type="button"
        className="frameless-win-btn is-close"
        onClick={() => {
          const reqClose = (window as unknown as { __parchmentRequestClose?: () => void }).__parchmentRequestClose
          if (typeof reqClose === 'function') {
            reqClose()
          } else {
            sendWindowCmd('close')
          }
        }}
        title="Close"
        aria-label="Close"
      >
        <svg width="10" height="10" viewBox="0 0 10 10" aria-hidden="true">
          <path
            d="M2 2l6 6M8 2L2 8"
            stroke="currentColor"
            strokeWidth="1.2"
            strokeLinecap="round"
          />
        </svg>
      </button>
    </div>
  )

  if (mode === 'canvas') {
    return (
      <div className="frameless-canvas-bar">
        <div className="frameless-canvas-left">
          <button
            type="button"
            className="frameless-brand-btn"
            onClick={() => onGoToDashboard?.()}
            title="Parchment Dashboard (Home)"
            aria-label="Parchment Dashboard (Home)"
          >
            <img src="/parchment_icon.png" width={18} height={18} alt="Parchment" />
          </button>

          {isEditingTitle ? (
            <input
              type="text"
              className="frameless-title-input"
              value={tempTitle}
              size={Math.max(tempTitle.length + 1, 6)}
              autoFocus
              onChange={(e) => setTempTitle(e.target.value)}
              onBlur={commitTitle}
              onKeyDown={(e) => {
                if (e.key === 'Enter') commitTitle()
                if (e.key === 'Escape') {
                  setTempTitle(title)
                  setIsEditingTitle(false)
                }
              }}
            />
          ) : (
            <button
              type="button"
              className="frameless-title-btn"
              onClick={() => setIsEditingTitle(true)}
              title="Click to rename board"
            >
              {title}
            </button>
          )}

          {(saveState === 'dirty' || saveState === 'saving') && (
            <span
              title="Unsaved changes — saving…"
              aria-label="Unsaved changes"
              style={{
                width: '6px',
                height: '6px',
                borderRadius: '50%',
                backgroundColor: '#94a3b8',
                flexShrink: 0,
                display: 'inline-block',
              }}
            />
          )}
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
                padding: '1px 8px',
                cursor: 'pointer',
                flexShrink: 0,
              }}
            >
              Unsaved · Retry
            </button>
          )}

          <span className="frameless-bar-divider" aria-hidden="true" />

          <button
            type="button"
            className="frameless-history-btn"
            disabled={!canUndo}
            onClick={() => editor?.undo()}
            title={isMacPlatform() ? 'Undo (⌘Z)' : 'Undo (Ctrl+Z)'}
            aria-label="Undo"
          >
            <Undo2 size={14} />
          </button>
          <button
            type="button"
            className="frameless-history-btn"
            disabled={!canRedo}
            onClick={() => editor?.redo()}
            title={isMacPlatform() ? 'Redo (⌘⇧Z)' : 'Redo (Ctrl+Y)'}
            aria-label="Redo"
          >
            <Redo2 size={14} />
          </button>
        </div>

        <div
          className="frameless-canvas-drag"
          onMouseDown={(e) => {
            if (e.button === 0) sendWindowCmd('drag')
          }}
          onDoubleClick={() => sendWindowCmd('maximize')}
          aria-hidden="true"
        />
        {buttons}
      </div>
    )
  }

  return (
    <>
      <div
        className="frameless-drag-strip"
        onMouseDown={(e) => {
          if (e.button === 0) sendWindowCmd('drag')
        }}
        onDoubleClick={() => sendWindowCmd('maximize')}
        aria-hidden="true"
      />
      <div className="frameless-window-controls">{buttons}</div>
    </>
  )
}
