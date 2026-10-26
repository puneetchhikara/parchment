/**
 * Cross-Platform OS Detection & Ergonomics Helper (Windows + macOS Simultaneous Parity)
 */

export function isMacPlatform(): boolean {
  if (typeof navigator === 'undefined') return false
  const platform = (navigator as any).userAgentData?.platform || navigator.platform || ''
  const ua = navigator.userAgent || ''
  return /Mac|iPod|iPhone|iPad/i.test(platform) || /Macintosh|Mac OS X/i.test(ua)
}

/**
 * Returns '⌘' on macOS and 'Ctrl' on Windows/Linux
 */
export function getModKeyLabel(): string {
  return isMacPlatform() ? '⌘' : 'Ctrl'
}

/**
 * Returns '⌥' on macOS and 'Alt' on Windows/Linux
 */
export function getAltKeyLabel(): string {
  return isMacPlatform() ? '⌥' : 'Alt'
}

/**
 * Formats a shortcut string for the current OS (e.g., 'Ctrl+Z' -> '⌘Z' on Mac)
 */
export function formatShortcutForOS(shortcut: string): string {
  if (!isMacPlatform()) return shortcut
  return shortcut
    .replace(/Ctrl\+Shift\+/gi, '⌘⇧')
    .replace(/Ctrl\+/gi, '⌘')
    .replace(/Alt\+/gi, '⌥')
    .replace(/Shift\+/gi, '⇧')
}
