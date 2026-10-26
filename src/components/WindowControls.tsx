import React, { useState } from 'react'
import { Minus, Square, Copy, X } from 'lucide-react'
import { isMacPlatform } from '../utils/platform'

export const WindowControls: React.FC = () => {
  const [isMaximized, setIsMaximized] = useState(false)
  const isMac = isMacPlatform()

  // On macOS, native traffic-light controls (Close, Minimize, Zoom) are rendered by the OS on the top-left
  if (isMac) {
    return null
  }

  const handleMinimize = async () => {
    try {
      await fetch('/api/window/minimize')
    } catch {}
  }

  const handleMaximize = async () => {
    try {
      await fetch('/api/window/maximize')
      setIsMaximized((prev) => !prev)
    } catch {}
  }

  const handleClose = async () => {
    try {
      fetch('/api/window/close').catch(() => {})
      window.close()
    } catch {}
  }

  return (
    <div className="parchment-window-controls" aria-label="Window controls">
      <button
        type="button"
        className="win-ctrl-btn win-minimize"
        onClick={handleMinimize}
        title="Minimize"
        aria-label="Minimize window"
      >
        <Minus size={13} strokeWidth={2.2} />
      </button>
      <button
        type="button"
        className="win-ctrl-btn win-maximize"
        onClick={handleMaximize}
        title={isMaximized ? 'Restore' : 'Maximize'}
        aria-label={isMaximized ? 'Restore window' : 'Maximize window'}
      >
        {isMaximized ? (
          <Copy size={11} strokeWidth={2.2} />
        ) : (
          <Square size={11} strokeWidth={2.2} />
        )}
      </button>
      <button
        type="button"
        className="win-ctrl-btn win-close"
        onClick={handleClose}
        title="Close"
        aria-label="Close window"
      >
        <X size={13} strokeWidth={2.2} />
      </button>
    </div>
  )
}

export default WindowControls
