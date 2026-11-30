/**
 * Per-tab Single-Writer Board Lease & Disk Revision Guard.
 *
 * Prevents silent overwrites across multiple open windows, external cloud sync
 * updates (Dropbox/iCloud/Git), or headless writes by coordinating optimistic
 * file revisions and short-lived heartbeated tab leases with launcher.rs.
 */

const CLIENT_ID_SESSION_KEY = 'parchment_tab_client_id'

let fallbackClientId: string | null = null

export function getTabClientId(): string {
  try {
    const existing = sessionStorage.getItem(CLIENT_ID_SESSION_KEY)
    if (existing) return existing
    const generated =
      typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function'
        ? `tab_${crypto.randomUUID()}`
        : `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
    sessionStorage.setItem(CLIENT_ID_SESSION_KEY, generated)
    return generated
  } catch {
    if (!fallbackClientId) {
      fallbackClientId = `tab_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 10)}`
    }
    return fallbackClientId
  }
}

export interface BoardLeaseResult {
  granted: boolean
  holderId: string | null
  revision: string | null
  isOwner: boolean
  serverAvailable: boolean
}

export interface BoardMetaResult {
  exists: boolean
  revision: string | null
  leaseHolder: string | null
  isLeaseOwner: boolean
}

export async function acquireBoardLease(
  space: string,
  title: string,
  force = false
): Promise<BoardLeaseResult> {
  const clientId = getTabClientId()
  const cleanSpace = space.trim() || 'Personal'
  const cleanTitle = title.trim()
  if (!cleanTitle) {
    return { granted: true, holderId: clientId, revision: null, isOwner: true, serverAvailable: false }
  }

  try {
    const res = await fetch('/api/boards/lease', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      cache: 'no-store',
      body: JSON.stringify({
        space: cleanSpace,
        title: cleanTitle,
        clientId,
        force,
      }),
    })
    if (!res.ok) {
      return { granted: true, holderId: clientId, revision: null, isOwner: true, serverAvailable: false }
    }
    const data = await res.json()
    return {
      granted: Boolean(data?.granted),
      holderId: typeof data?.holderId === 'string' && data.holderId ? data.holderId : null,
      revision: typeof data?.revision === 'string' && data.revision ? data.revision : null,
      isOwner: Boolean(data?.isOwner),
      serverAvailable: true,
    }
  } catch {
    // Plain Vite dev server without Rust backend: allow editing cleanly
    return { granted: true, holderId: clientId, revision: null, isOwner: true, serverAvailable: false }
  }
}

export async function releaseBoardLease(
  space: string,
  title: string,
  useBeacon = false
): Promise<void> {
  const cleanSpace = space.trim() || 'Personal'
  const cleanTitle = title.trim()
  if (!cleanTitle) return
  const clientId = getTabClientId()

  if (useBeacon && typeof navigator !== 'undefined' && typeof navigator.sendBeacon === 'function') {
    try {
      const url = `/api/boards/lease/release?space=${encodeURIComponent(cleanSpace)}&title=${encodeURIComponent(cleanTitle)}&clientId=${encodeURIComponent(clientId)}`
      navigator.sendBeacon(url, '')
      return
    } catch {}
  }

  try {
    await fetch('/api/boards/lease/release', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      keepalive: true,
      body: JSON.stringify({
        space: cleanSpace,
        title: cleanTitle,
        clientId,
      }),
    })
  } catch {}
}

export async function fetchBoardMeta(
  space: string,
  title: string
): Promise<BoardMetaResult | null> {
  const cleanSpace = space.trim() || 'Personal'
  const cleanTitle = title.trim()
  if (!cleanTitle) return null
  const clientId = getTabClientId()

  try {
    const res = await fetch(
      `/api/boards/meta?space=${encodeURIComponent(cleanSpace)}&title=${encodeURIComponent(cleanTitle)}&clientId=${encodeURIComponent(clientId)}`,
      { cache: 'no-store' }
    )
    if (!res.ok) return null
    const data = await res.json()
    return {
      exists: Boolean(data?.exists),
      revision: typeof data?.revision === 'string' && data.revision ? data.revision : null,
      leaseHolder: typeof data?.leaseHolder === 'string' && data.leaseHolder ? data.leaseHolder : null,
      isLeaseOwner: Boolean(data?.isLeaseOwner),
    }
  } catch {
    return null
  }
}
