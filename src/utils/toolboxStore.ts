import { TOOLBOX_CATALOG } from '../types/toolbox'
import type { ToolboxTool } from '../types/toolbox'

const STORAGE_KEY = 'parchment_toolbox_enabled_tools'
const EVENT_NAME = 'parchment:toolbox-updated'

// Default seed tools enabled out of the box
const DEFAULT_ENABLED: string[] = ['laser', 'ruler']

export function getEnabledToolboxIds(): string[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(DEFAULT_ENABLED))
      return DEFAULT_ENABLED
    }
    const parsed = JSON.parse(raw)
    return Array.isArray(parsed) ? parsed : DEFAULT_ENABLED
  } catch {
    return DEFAULT_ENABLED
  }
}

export function isToolboxToolEnabled(id: string): boolean {
  const enabled = getEnabledToolboxIds()
  return enabled.includes(id)
}

export function toggleToolboxTool(id: string): boolean {
  const current = getEnabledToolboxIds()
  let next: string[]
  let nowEnabled = false

  if (current.includes(id)) {
    next = current.filter((item) => item !== id)
    nowEnabled = false
  } else {
    next = [...current, id]
    nowEnabled = true
  }

  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(next))
    window.dispatchEvent(new CustomEvent(EVENT_NAME, { detail: { enabledTools: next } }))
  } catch (e) {
    console.warn('Failed to save toolbox state:', e)
  }

  return nowEnabled
}

export function getEnabledTools(): ToolboxTool[] {
  const ids = getEnabledToolboxIds()
  return TOOLBOX_CATALOG.filter((tool) => ids.includes(tool.id))
}

export function onToolboxChange(callback: (enabledIds: string[]) => void): () => void {
  const handler = () => {
    callback(getEnabledToolboxIds())
  }
  window.addEventListener(EVENT_NAME, handler)
  return () => window.removeEventListener(EVENT_NAME, handler)
}
