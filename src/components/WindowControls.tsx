import React, { useEffect } from 'react'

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
}

export const WindowControls: React.FC<WindowControlsProps> = ({ mode }) => {
  const isFrameless =
    typeof window !== 'undefined' &&
    Boolean((window as unknown as { __PARCHMENT_FRAMELESS__?: boolean }).__PARCHMENT_FRAMELESS__)

  useEffect(() => {
    if (!isFrameless) return
    document.body.classList.add('is-frameless')
    return () => {
      document.body.classList.remove('is-frameless')
    }
  }, [isFrameless])

  if (!isFrameless) return null

  return (
    <>
      <div
        className={`frameless-drag-strip ${mode === 'canvas' ? 'is-canvas' : 'is-dashboard'}`}
        onMouseDown={(e) => {
          if (e.button === 0) sendWindowCmd('drag')
        }}
        onDoubleClick={() => sendWindowCmd('maximize')}
        aria-hidden="true"
      />
      <div
        className={`frameless-window-controls ${mode === 'canvas' ? 'is-canvas' : 'is-dashboard'}`}
        role="group"
        aria-label="Window controls"
      >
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
          onClick={() => sendWindowCmd('close')}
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
    </>
  )
}
