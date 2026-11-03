import { getCurrentAuthor } from './userProfile'

export interface BoardSummary {
  id: string
  title: string
  space: string
  updatedAt: string
  createdAt: string
  author?: string
  isStarred?: boolean
  thumbnail?: string | null
  boardBackground?: string
}

export interface TrashedBoardSummary extends BoardSummary {
  deletedAt: string
  originalSpace: string
}

export interface SpaceSummary {
  name: string
  boardCount: number
}

const SPACES_KEY = 'parchment_spaces_catalog_v2'
const RECENT_KEY = 'parchment_recent_boards_v2'
export const TRASH_KEY = 'parchment_trash_boards_v2'
export const THIRTY_DAYS_MS = 30 * 24 * 60 * 60 * 1000

const DEFAULT_SPACES = ['Personal']

const DEFAULT_BOARDS: BoardSummary[] = []

/**
 * Single-shot atomic fetch of both spaces and boards from launcher disk API
 */
export async function fetchSpacesAndBoards(): Promise<{ spaces: string[]; boards: BoardSummary[] }> {
  let diskSpaces: string[] = [...DEFAULT_SPACES]
  const diskBoards: BoardSummary[] = []

  try {
    const res = await fetch('/api/spaces')
    if (res.ok) {
      const data = await res.json()
      if (Array.isArray(data.spaces) && data.spaces.length > 0) {
        const names = data.spaces.map((s: any) => (typeof s === 'string' ? s : s.name))
        diskSpaces = Array.from(new Set(['Personal', ...names])).filter(Boolean)
        try {
          localStorage.setItem(SPACES_KEY, JSON.stringify(diskSpaces))
        } catch {}

        for (const sp of data.spaces) {
          const spaceName = typeof sp === 'string' ? sp : sp.name || 'Personal'
          if (Array.isArray(sp.boards)) {
            for (const b of sp.boards) {
              const bTitle = b.title || b.name?.replace(/\.parchment$/, '') || 'Untitled Board'
              diskBoards.push({
                id: `${spaceName}__${bTitle}`,
                title: bTitle,
                space: spaceName,
                updatedAt: b.updatedAt || new Date().toISOString(),
                createdAt: b.createdAt || b.updatedAt || new Date().toISOString(),
                author: b.author || getCurrentAuthor(),
                isStarred: b.isStarred || false,
                thumbnail: b.thumbnail || null,
              })
            }
          }
        }
      }
    }
  } catch (err) {
    console.warn('[Parchment] Disk fetch /api/spaces error:', err)
  }

  // Fallback spaces from localStorage if network returned nothing
  if (diskSpaces.length === 1 && diskSpaces[0] === 'Personal') {
    const cachedSp = localStorage.getItem(SPACES_KEY)
    if (cachedSp) {
      try {
        const parsed = JSON.parse(cachedSp)
        if (Array.isArray(parsed) && parsed.length > 0) diskSpaces = parsed
      } catch {}
    }
  }

  // Read cached recents from localStorage
  let cachedBoards: BoardSummary[] = []
  const cached = localStorage.getItem(RECENT_KEY)
  if (cached) {
    try {
      cachedBoards = JSON.parse(cached)
    } catch {}
  }

  // Merge disk boards and cached boards (disk boards take precedence)
  const map = new Map<string, BoardSummary>()
  for (const b of cachedBoards) {
    map.set(b.id, b)
  }
  for (const b of diskBoards) {
    const existing = map.get(b.id)
    if (existing) {
      if (existing.isStarred !== undefined) {
        b.isStarred = existing.isStarred
      }
      if (!b.thumbnail && existing.thumbnail) {
        b.thumbnail = existing.thumbnail
      }
    }
    map.set(b.id, b)
  }

  const merged = Array.from(map.values())
  merged.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())

  // Safe localStorage persistence with capped thumbnails to prevent QuotaExceededError
  try {
    const sanitizedForCache = merged.map((b) => ({
      ...b,
      thumbnail: b.thumbnail && b.thumbnail.length <= 32768 ? b.thumbnail : null,
    }))
    localStorage.setItem(RECENT_KEY, JSON.stringify(sanitizedForCache))
  } catch (e) {
    console.warn('[Parchment] Quota or storage write warning:', e)
  }

  return {
    spaces: diskSpaces,
    boards: merged.length > 0 ? merged : DEFAULT_BOARDS,
  }
}

/**
 * Fetches all spaces from launcher disk API with localStorage sync
 */
export async function fetchSpaces(): Promise<string[]> {
  const { spaces } = await fetchSpacesAndBoards()
  return spaces
}

/**
 * Fetches all boards across spaces (from disk API + localStorage recents)
 */
export async function fetchBoards(): Promise<BoardSummary[]> {
  const { boards } = await fetchSpacesAndBoards()
  return boards
}

/**
 * Creates a new space in Documents/Parchment/<space>
 */
export async function createSpace(name: string): Promise<boolean> {
  const cleanName = name.trim().replace(/[\\/:*?"<>|]/g, '')
  if (!cleanName) return false

  try {
    await fetch('/api/spaces/create', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ space: cleanName }),
    })
  } catch {}

  const spaces = await fetchSpaces()
  if (!spaces.includes(cleanName)) {
    const next = [...spaces, cleanName]
    localStorage.setItem(SPACES_KEY, JSON.stringify(next))
  }
  return true
}

/**
 * Saves a board into its space in Documents/Parchment/<space>/<title>.parchment
 */
export async function saveBoardToSpace(
  space: string,
  title: string,
  snapshot: any,
  thumbnail?: string | null
): Promise<void> {
  const cleanSpace = space.trim() || 'Personal'
  const cleanTitle = title.trim() || 'Untitled Board'
  const boardId = `${cleanSpace}__${cleanTitle}`
  const now = new Date().toISOString()
  const finalThumbnail = thumbnail !== undefined ? thumbnail : (snapshot?.thumbnail || null)

  const rawSnapshot = snapshot?.snapshot || snapshot
  let shapes: any[] = []
  if (Array.isArray(snapshot?.shapes) && snapshot.shapes.length > 0) {
    shapes = snapshot.shapes
  } else if (Array.isArray(snapshot) && snapshot.length > 0) {
    shapes = snapshot
  } else if (rawSnapshot?.document?.store) {
    shapes = Object.values(rawSnapshot.document.store).filter((r: any) => r.typeName === 'shape')
  }

  let existingAssets: any[] = []
  if (Array.isArray(snapshot?.assets) && snapshot.assets.length > 0) {
    existingAssets = snapshot.assets
  } else if (rawSnapshot?.document?.store) {
    existingAssets = Object.values(rawSnapshot.document.store).filter((r: any) => r.typeName === 'asset')
  }

  const assetMap = new Map<string, any>()
  for (const asset of existingAssets) {
    if (asset?.id) assetMap.set(asset.id, asset)
  }

  // Self-heal: ensure every image shape has a corresponding asset entry
  for (const shape of shapes) {
    if (shape.type === 'image' && shape.props?.assetId) {
      const assetId = shape.props.assetId
      if (!assetMap.has(assetId)) {
        const fallbackSrc =
          shape.meta?.stillSrc ||
          shape.meta?.originalSrc ||
          shape.props?.src ||
          ''
        if (fallbackSrc) {
          const synthesized = {
            id: assetId,
            typeName: 'asset',
            type: 'image',
            props: {
              name: 'image',
              src: fallbackSrc,
              w: shape.props.w || 200,
              h: shape.props.h || 200,
              mimeType: fallbackSrc.startsWith('data:image/svg') ? 'image/svg+xml' : 'image/png',
              isAnimated: false,
            },
            meta: {},
          }
          assetMap.set(assetId, synthesized)
          if (rawSnapshot?.document?.store) {
            rawSnapshot.document.store[assetId] = synthesized
          }
        }
      }
    }
  }

  const finalAssets = Array.from(assetMap.values())

  // Preserve isStarred from existing recents if not explicitly passed
  let existingStarred = snapshot?.isStarred
  if (existingStarred === undefined) {
    const cached = localStorage.getItem(RECENT_KEY)
    if (cached) {
      try {
        const parsed: BoardSummary[] = JSON.parse(cached)
        const found = parsed.find(b => b.id === boardId || (b.space === cleanSpace && b.title === cleanTitle))
        if (found) existingStarred = found.isStarred
      } catch {}
    }
  }

  const payload = {
    space: cleanSpace,
    title: cleanTitle,
    thumbnail: finalThumbnail,
    shapes,
    assets: finalAssets,
    snapshot: rawSnapshot,
    updatedAt: now,
    author: getCurrentAuthor(),
    isStarred: !!existingStarred,
  }

  // 1. Sync to local filesystem via launcher API
  try {
    await fetch('/api/boards/save', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
  } catch (err) {
    console.warn('Filesystem save error (will fallback to localStorage):', err)
  }

  // 2. Sync to localStorage recent boards catalog
  const boards = await fetchBoards()
  const existingIdx = boards.findIndex(
    (b) => b.id === boardId || (b.title === cleanTitle && b.space === cleanSpace)
  )

  if (existingIdx !== -1) {
    boards[existingIdx].updatedAt = now
    boards[existingIdx].title = cleanTitle
    boards[existingIdx].space = cleanSpace
    boards[existingIdx].isStarred = !!existingStarred
    if (finalThumbnail) {
      boards[existingIdx].thumbnail = finalThumbnail
    }
  } else {
    boards.unshift({
      id: boardId,
      title: cleanTitle,
      space: cleanSpace,
      updatedAt: now,
      createdAt: now,
      author: getCurrentAuthor(),
      isStarred: !!existingStarred,
      thumbnail: finalThumbnail,
    })
  }

  // Sort recents by updatedAt
  boards.sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime())
  localStorage.setItem(RECENT_KEY, JSON.stringify(boards))

  // 3. Save active board snapshot in localStorage backup
  localStorage.setItem(`parchment_board_data__${boardId}`, JSON.stringify(payload))
}

/**
 * Loads a board snapshot by space and title
 */
export async function loadBoardFromSpace(
  space: string,
  title: string
): Promise<any | null> {
  const cleanSpace = space.trim() || 'Personal'
  const cleanTitle = title.trim()

  // 1. Try launcher disk API
  try {
    const res = await fetch(
      `/api/boards/get?space=${encodeURIComponent(cleanSpace)}&board=${encodeURIComponent(cleanTitle)}`
    )
    if (res.ok) {
      const data = await res.json()
      return data
    }
  } catch {}

  try {
    const res = await fetch(
      `/api/board?space=${encodeURIComponent(cleanSpace)}&title=${encodeURIComponent(cleanTitle)}`
    )
    if (res.ok) {
      const data = await res.json()
      return data
    }
  } catch {}

  // 2. Try localStorage board data backup
  const boardId = `${cleanSpace}__${cleanTitle}`
  const raw = localStorage.getItem(`parchment_board_data__${boardId}`)
  if (raw) {
    try {
      const parsed = JSON.parse(raw)
      return parsed
    } catch {}
  }

  return null
}

/**
 * Toggles the starred status of a board
 */
export async function toggleStarBoard(space: string, title: string, forceStarred?: boolean): Promise<boolean> {
  const cleanSpace = space.trim() || 'Personal'
  const cleanTitle = title.trim()
  const boardId = `${cleanSpace}__${cleanTitle}`

  const boards = await fetchBoards()
  const target = boards.find(b => b.id === boardId || (b.space === cleanSpace && b.title === cleanTitle))
  const newStarred = forceStarred !== undefined ? forceStarred : (target ? !target.isStarred : true)

  if (target) {
    target.isStarred = newStarred
  } else {
    boards.unshift({
      id: boardId,
      title: cleanTitle,
      space: cleanSpace,
      updatedAt: new Date().toISOString(),
      createdAt: new Date().toISOString(),
      author: getCurrentAuthor(),
      isStarred: newStarred,
    })
  }

  localStorage.setItem(RECENT_KEY, JSON.stringify(boards))

  // Update localStorage board data backup and disk copy
  const boardDataKey = `parchment_board_data__${boardId}`
  const raw = localStorage.getItem(boardDataKey)
  if (raw) {
    try {
      const parsed = JSON.parse(raw)
      parsed.isStarred = newStarred
      localStorage.setItem(boardDataKey, JSON.stringify(parsed))
      await fetch('/api/boards/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(parsed),
      }).catch(() => {})
    } catch {}
  } else {
    try {
      const data = await loadBoardFromSpace(cleanSpace, cleanTitle)
      if (data) {
        data.isStarred = newStarred
        await saveBoardToSpace(cleanSpace, cleanTitle, data)
      }
    } catch {}
  }

  return newStarred
}

/**
 * Sets the starred status of a board
 */
export async function setBoardStarred(space: string, title: string, isStarred: boolean): Promise<boolean> {
  return toggleStarBoard(space, title, isStarred)
}

export interface SearchableContentItem {
  text: string
  type: string
}

/**
 * Extracts all searchable text content from shapes (sticky notes, text, labels, frames, images)
 */
export function extractSearchableContentFromBoard(boardData: any): SearchableContentItem[] {
  if (!boardData) return []
  const items: SearchableContentItem[] = []

  let shapes: any[] = []
  if (Array.isArray(boardData.shapes) && boardData.shapes.length > 0) {
    shapes = boardData.shapes
  } else if (Array.isArray(boardData) && boardData.length > 0) {
    shapes = boardData
  } else if (boardData?.snapshot?.document?.store) {
    shapes = Object.values(boardData.snapshot.document.store).filter((r: any) => r && r.typeName === 'shape')
  } else if (boardData?.document?.store) {
    shapes = Object.values(boardData.document.store).filter((r: any) => r && r.typeName === 'shape')
  }

  for (const s of shapes) {
    if (!s) continue
    const shapeType = s.type || 'shape'

    // 1. Text in notes / stickies
    if (s.props?.text && typeof s.props.text === 'string' && s.props.text.trim()) {
      const clean = s.props.text.trim()
      items.push({
        text: clean,
        type: shapeType === 'note' ? 'Sticky note' : shapeType === 'text' ? 'Text' : 'Shape label',
      })
    }

    // 2. Labels (connectors, geo shapes)
    if (s.props?.label && typeof s.props.label === 'string' && s.props.label.trim()) {
      const clean = s.props.label.trim()
      items.push({ text: clean, type: 'Label' })
    }

    // 3. Titles (frames, cards)
    if (s.props?.title && typeof s.props.title === 'string' && s.props.title.trim()) {
      const clean = s.props.title.trim()
      items.push({ text: clean, type: shapeType === 'frame' ? 'Frame' : 'Title' })
    }

    // 4. Image names
    if (s.props?.name && typeof s.props.name === 'string' && s.props.name.trim()) {
      const clean = s.props.name.trim()
      items.push({ text: clean, type: 'Image' })
    }

    // 5. Meta fields
    if (s.meta?.title && typeof s.meta.title === 'string' && s.meta.title.trim()) {
      items.push({ text: s.meta.title.trim(), type: 'Meta title' })
    }
  }

  return items
}

export interface BoardDetails {
  title: string
  space: string
  filePath: string
  fileSizeStr: string
  createdAt: string
  updatedAt: string
  author: string
  isStarred: boolean
  elementCounts: {
    stickies: number
    shapes: number
    connectors: number
    media: number
    total: number
  }
}

/**
 * Computes detailed board statistics for the Board details modal
 */
export async function getBoardDetails(space: string, title: string): Promise<BoardDetails> {
  const cleanSpace = space.trim() || 'Personal'
  const cleanTitle = title.trim()
  const boardId = `${cleanSpace}__${cleanTitle}`
  const filePath = `Documents\\Parchment\\${cleanSpace}\\${cleanTitle}.parchment`

  const boardData = await loadBoardFromSpace(cleanSpace, cleanTitle)
  let fileSizeStr = '12.4 KB'
  let stickies = 0
  let shapes = 0
  let connectors = 0
  let media = 0
  let total = 0
  let isStarred = false
  let createdAt = new Date().toISOString()
  let updatedAt = new Date().toISOString()
  let author = getCurrentAuthor()

  const boards = await fetchBoards()
  const summary = boards.find(b => b.id === boardId || (b.space === cleanSpace && b.title === cleanTitle))
  if (summary) {
    isStarred = !!summary.isStarred
    createdAt = summary.createdAt || createdAt
    updatedAt = summary.updatedAt || updatedAt
    if (summary.author) author = summary.author
  }

  if (boardData) {
    if (boardData.isStarred !== undefined) isStarred = !!boardData.isStarred
    if (boardData.createdAt) createdAt = boardData.createdAt
    if (boardData.updatedAt) updatedAt = boardData.updatedAt
    if (boardData.author) author = boardData.author

    const jsonStr = JSON.stringify(boardData)
    const bytes = new TextEncoder().encode(jsonStr).length
    if (bytes < 1024) {
      fileSizeStr = `${bytes} B`
    } else if (bytes < 1024 * 1024) {
      fileSizeStr = `${(bytes / 1024).toFixed(1)} KB`
    } else {
      fileSizeStr = `${(bytes / (1024 * 1024)).toFixed(2)} MB`
    }

    const shapeList: any[] = boardData.shapes ||
      (boardData.document?.store ? Object.values(boardData.document.store).filter((r: any) => r.typeName === 'shape') : [])

    for (const s of shapeList) {
      total++
      if (s.type === 'note') {
        stickies++
      } else if (s.type === 'arrow') {
        connectors++
      } else if (s.type === 'image' || s.type === 'video' || s.type === 'bookmark') {
        media++
      } else {
        shapes++
      }
    }
  }

  return {
    title: cleanTitle,
    space: cleanSpace,
    filePath,
    fileSizeStr,
    createdAt,
    updatedAt,
    author,
    isStarred,
    elementCounts: {
      stickies,
      shapes,
      connectors,
      media,
      total,
    },
  }
}

/**
 * Moves a board from one folder to another
 */
export async function moveBoard(fromSpace: string, toSpace: string, title: string): Promise<boolean> {
  const cleanFrom = fromSpace.trim() || 'Personal'
  const cleanTo = toSpace.trim() || 'Personal'
  const cleanTitle = title.trim()
  if (cleanFrom === cleanTo) return true

  const data = await loadBoardFromSpace(cleanFrom, cleanTitle)
  if (!data) return false

  data.space = cleanTo
  await saveBoardToSpace(cleanTo, cleanTitle, data)

  // Remove old board file from filesystem
  try {
    await fetch(`/api/boards/delete?space=${encodeURIComponent(cleanFrom)}&board=${encodeURIComponent(cleanTitle)}`, { method: 'POST' })
  } catch {}
  try {
    await fetch(`/api/board/delete?space=${encodeURIComponent(cleanFrom)}&title=${encodeURIComponent(cleanTitle)}`, { method: 'POST' })
  } catch {}

  const oldId = `${cleanFrom}__${cleanTitle}`
  localStorage.removeItem(`parchment_board_data__${oldId}`)

  const boards = await fetchBoards()
  const updated = boards.filter(b => b.id !== oldId)
  localStorage.setItem(RECENT_KEY, JSON.stringify(updated))

  return true
}

/**
 * Calculates days remaining in trash before 30-day permanent auto-purge
 */
export function getDaysRemainingInTrash(deletedAt: string): number {
  const deletedTime = new Date(deletedAt).getTime()
  if (isNaN(deletedTime)) return 30
  const elapsed = Date.now() - deletedTime
  const remainingMs = THIRTY_DAYS_MS - elapsed
  const days = Math.ceil(remainingMs / (24 * 60 * 60 * 1000))
  return Math.max(0, Math.min(30, days))
}

/**
 * Fetches all trashed boards from disk and localStorage, automatically enforcing 30-day auto-purge
 */
export async function fetchTrashBoards(): Promise<TrashedBoardSummary[]> {
  const diskTrash: TrashedBoardSummary[] = []
  try {
    const res = await fetch('/api/trash')
    if (res.ok) {
      const data = await res.json()
      if (Array.isArray(data.trash)) {
        for (const item of data.trash) {
          const originalSpace = item.originalSpace || item.space || 'Personal'
          const title = item.title || 'Untitled Board'
          diskTrash.push({
            id: `trash__${originalSpace}__${title}`,
            title,
            space: originalSpace,
            originalSpace,
            deletedAt: item.deletedAt && item.deletedAt !== 'recently' ? item.deletedAt : new Date().toISOString(),
            updatedAt: item.updatedAt && item.updatedAt !== 'recently' ? item.updatedAt : new Date().toISOString(),
            createdAt: item.createdAt || new Date().toISOString(),
            author: item.author || getCurrentAuthor(),
            isStarred: false,
            thumbnail: item.thumbnail || null,
          })
        }
      }
    }
  } catch {}

  // Read locally cached trash
  let cachedTrash: TrashedBoardSummary[] = []
  const cached = localStorage.getItem(TRASH_KEY)
  if (cached) {
    try {
      cachedTrash = JSON.parse(cached)
    } catch {}
  }

  // Merge disk & local trash
  const map = new Map<string, TrashedBoardSummary>()
  for (const b of cachedTrash) {
    map.set(b.id, b)
  }
  for (const b of diskTrash) {
    map.set(b.id, b)
  }

  // 30-day auto-purge policy: boards deleted > 30 days ago are permanently purged
  const now = Date.now()
  const valid: TrashedBoardSummary[] = []
  const expired: TrashedBoardSummary[] = []

  for (const item of map.values()) {
    const deletedTime = new Date(item.deletedAt).getTime()
    if (!isNaN(deletedTime) && now - deletedTime > THIRTY_DAYS_MS) {
      expired.push(item)
    } else {
      valid.push(item)
    }
  }

  for (const exp of expired) {
    permanentlyDeleteBoard(exp.originalSpace || exp.space, exp.title).catch(() => {})
  }

  valid.sort((a, b) => new Date(b.deletedAt).getTime() - new Date(a.deletedAt).getTime())
  localStorage.setItem(TRASH_KEY, JSON.stringify(valid))
  return valid
}

/**
 * Moves a board to the 30-day Trash folder
 */
export async function moveToTrash(space: string, title: string): Promise<boolean> {
  const cleanSpace = space.trim() || 'Personal'
  const cleanTitle = title.trim()
  const boardId = `${cleanSpace}__${cleanTitle}`
  const now = new Date().toISOString()

  // 1. Fetch current board data to preserve snapshot and embed deleted metadata
  let boardData = await loadBoardFromSpace(cleanSpace, cleanTitle)
  if (boardData) {
    boardData.deletedAt = now
    boardData.originalSpace = cleanSpace
    try {
      await fetch('/api/boards/save', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(boardData),
      })
    } catch {}
  }

  // 2. Call launcher disk trash endpoint
  try {
    await fetch(`/api/boards/trash?space=${encodeURIComponent(cleanSpace)}&board=${encodeURIComponent(cleanTitle)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ space: cleanSpace, board: cleanTitle, permanent: false, deletedAt: now }),
    })
  } catch {}

  // 3. Remove board from active recents catalog
  const boards = await fetchBoards()
  const found = boards.find(b => b.id === boardId || (b.space === cleanSpace && b.title === cleanTitle))
  const remaining = boards.filter(b => b.id !== boardId && !(b.space === cleanSpace && b.title === cleanTitle))
  localStorage.setItem(RECENT_KEY, JSON.stringify(remaining))

  // 4. Add into Trash storage
  const trashedItem: TrashedBoardSummary = {
    id: `trash__${cleanSpace}__${cleanTitle}`,
    title: cleanTitle,
    space: cleanSpace,
    originalSpace: cleanSpace,
    deletedAt: now,
    updatedAt: found?.updatedAt || now,
    createdAt: found?.createdAt || now,
    author: found?.author || getCurrentAuthor(),
    isStarred: false,
  }

  const trash = await fetchTrashBoards()
  const updatedTrash = [trashedItem, ...trash.filter(t => t.id !== trashedItem.id)]
  localStorage.setItem(TRASH_KEY, JSON.stringify(updatedTrash))

  return true
}

/**
 * Restores a board from the Trash back to its original space
 */
export async function restoreBoard(space: string, title: string): Promise<boolean> {
  const cleanSpace = space.trim() || 'Personal'
  const cleanTitle = title.trim()
  const trashId = `trash__${cleanSpace}__${cleanTitle}`

  // 1. Call launcher restore endpoint
  try {
    await fetch(`/api/trash/restore`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ space: cleanSpace, board: cleanTitle }),
    })
  } catch {}

  // 2. Remove from trash cache
  const trash = await fetchTrashBoards()
  const filteredTrash = trash.filter(t => t.id !== trashId && !(t.title === cleanTitle && (t.originalSpace === cleanSpace || t.space === cleanSpace)))
  localStorage.setItem(TRASH_KEY, JSON.stringify(filteredTrash))

  // 3. Re-add to active boards catalog
  const boards = await fetchBoards()
  const boardId = `${cleanSpace}__${cleanTitle}`
  const now = new Date().toISOString()
  if (!boards.some(b => b.id === boardId)) {
    boards.unshift({
      id: boardId,
      title: cleanTitle,
      space: cleanSpace,
      updatedAt: now,
      createdAt: now,
      author: getCurrentAuthor(),
      isStarred: false,
    })
    localStorage.setItem(RECENT_KEY, JSON.stringify(boards))
  }

  return true
}

/**
 * Permanently deletes a board forever (bypassing or purging trash)
 */
export async function permanentlyDeleteBoard(space: string, title: string): Promise<boolean> {
  const cleanSpace = space.trim() || 'Personal'
  const cleanTitle = title.trim()
  const trashId = `trash__${cleanSpace}__${cleanTitle}`
  const boardId = `${cleanSpace}__${cleanTitle}`

  // 1. Tell launcher to permanently delete
  try {
    await fetch(`/api/boards/delete?space=${encodeURIComponent(cleanSpace)}&board=${encodeURIComponent(cleanTitle)}&permanent=true`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ space: cleanSpace, board: cleanTitle, permanent: true }),
    })
  } catch {}

  // 2. Clean from localStorage
  localStorage.removeItem(`parchment_board_data__${boardId}`)
  const trash = await fetchTrashBoards()
  const filteredTrash = trash.filter(t => t.id !== trashId && !(t.title === cleanTitle && (t.originalSpace === cleanSpace || t.space === cleanSpace)))
  localStorage.setItem(TRASH_KEY, JSON.stringify(filteredTrash))

  return true
}

/**
 * Empties all boards in Trash permanently
 */
export async function emptyTrash(): Promise<boolean> {
  try {
    await fetch('/api/trash/empty', { method: 'POST' })
  } catch {}

  const trash = await fetchTrashBoards()
  for (const item of trash) {
    const boardId = `${item.originalSpace || item.space}__${item.title}`
    localStorage.removeItem(`parchment_board_data__${boardId}`)
  }
  localStorage.setItem(TRASH_KEY, JSON.stringify([]))
  return true
}

/**
 * Deletes a board from space by moving it into the 30-day Trash folder
 */
export async function deleteBoard(space: string, title: string): Promise<boolean> {
  return moveToTrash(space, title)
}

/**
 * Generates a unique board title for a given space, avoiding collisions (e.g. Untitled Board, Untitled Board 1, etc.)
 */
export async function getUniqueBoardTitle(space: string, baseTitle = 'Untitled Board'): Promise<string> {
  const boards = await fetchBoards()
  const spaceBoards = boards.filter(b => (b.space || 'Personal').toLowerCase() === (space || 'Personal').toLowerCase())
  const existingTitles = new Set(spaceBoards.map(b => b.title.trim().toLowerCase()))

  if (!existingTitles.has(baseTitle.trim().toLowerCase())) {
    return baseTitle.trim()
  }

  let index = 1
  while (existingTitles.has(`${baseTitle.trim()} ${index}`.toLowerCase())) {
    index++
  }
  return `${baseTitle.trim()} ${index}`
}

