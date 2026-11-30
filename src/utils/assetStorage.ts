/**
 * Content-addressed binary asset manager (.assets/<sha256>.<ext>).
 *
 * Offloads inline base64 media (images, GIFs, stickers, voice memos, raster thumbnails)
 * from .parchment board JSONs to ~/Parchment/.assets/<sha256>.<ext> via launcher.rs,
 * keeping .parchment files tiny UTF-8 documents while re-inlining assets on explicit Export.
 */

const LOCAL_ASSET_PREFIX = '/api/assets/'
const LOCAL_ASSET_URL_RE = /(?:https?:\/\/(?:127\.0\.0\.1|localhost)(?::\d+)?)?(\/api\/assets\/[A-Za-z0-9._-]+)$/
const ANY_ASSET_FILENAME_RE = /(?:\/api\/assets\/|(?:^|[^A-Za-z0-9_])\.assets\/)([A-Za-z0-9._-]+)/g

// Session-scoped cache mapping "<sha256>.<ext>" -> "/api/assets/<sha256>.<ext>"
// so 800ms auto-saves skip redundant HTTP uploads for already-persisted media.
const sessionUploadedAssets = new Map<string, string>()
const pendingUploads = new Map<string, Promise<string>>()
const MAX_DATA_URL_CACHE_ENTRIES = 256
const dataUrlToAssetUrl = new Map<string, string>()

function rememberDataUrlMapping(rawKey: string, assetUrl: string) {
  if (dataUrlToAssetUrl.size >= MAX_DATA_URL_CACHE_ENTRIES) {
    const oldest = dataUrlToAssetUrl.keys().next().value
    if (oldest !== undefined) {
      dataUrlToAssetUrl.delete(oldest)
    }
  }
  dataUrlToAssetUrl.set(rawKey, assetUrl)
}

function extForMime(mime: string): string {
  const clean = mime.split(';')[0].trim().toLowerCase()
  switch (clean) {
    case 'image/png':
      return 'png'
    case 'image/jpeg':
    case 'image/jpg':
      return 'jpg'
    case 'image/webp':
      return 'webp'
    case 'image/gif':
      return 'gif'
    case 'image/svg+xml':
      return 'svg'
    case 'image/x-icon':
    case 'image/vnd.microsoft.icon':
      return 'ico'
    case 'audio/webm':
      return 'webm'
    case 'audio/mpeg':
    case 'audio/mp3':
      return 'mp3'
    case 'audio/wav':
    case 'audio/x-wav':
      return 'wav'
    case 'audio/ogg':
      return 'ogg'
    case 'audio/mp4':
    case 'audio/x-m4a':
      return 'm4a'
    case 'video/mp4':
      return 'mp4'
    case 'video/webm':
      return 'webm'
    case 'application/pdf':
      return 'pdf'
    default:
      return 'bin'
  }
}

function mimeForExt(filename: string): string {
  const ext = filename.split('.').pop()?.toLowerCase() || ''
  switch (ext) {
    case 'png':
      return 'image/png'
    case 'jpg':
    case 'jpeg':
      return 'image/jpeg'
    case 'webp':
      return 'image/webp'
    case 'gif':
      return 'image/gif'
    case 'svg':
      return 'image/svg+xml'
    case 'ico':
      return 'image/x-icon'
    case 'mp3':
      return 'audio/mpeg'
    case 'wav':
      return 'audio/wav'
    case 'ogg':
      return 'audio/ogg'
    case 'm4a':
      return 'audio/mp4'
    case 'mp4':
      return 'video/mp4'
    case 'webm':
      return 'video/webm'
    case 'pdf':
      return 'application/pdf'
    default:
      return 'application/octet-stream'
  }
}

function parseBase64DataUrl(dataUrl: string): { mime: string; bytes: Uint8Array } | null {
  if (!dataUrl.startsWith('data:')) return null
  const commaIdx = dataUrl.indexOf(',')
  if (commaIdx === -1) return null
  const header = dataUrl.slice(5, commaIdx)
  if (!header.includes(';base64')) return null
  const mime = header.split(';')[0].trim() || 'application/octet-stream'
  const b64 = dataUrl.slice(commaIdx + 1).replace(/\s+/g, '')
  try {
    const binary = atob(b64)
    const bytes = new Uint8Array(binary.length)
    for (let i = 0; i < binary.length; i++) {
      bytes[i] = binary.charCodeAt(i)
    }
    return { mime, bytes }
  } catch {
    return null
  }
}

async function computeSha256Hex(bytes: Uint8Array): Promise<string | null> {
  try {
    if (typeof crypto !== 'undefined' && crypto.subtle) {
      const buf = bytes.buffer.slice(bytes.byteOffset, bytes.byteOffset + bytes.byteLength) as ArrayBuffer
      const digest = await crypto.subtle.digest('SHA-256', buf)
      return Array.from(new Uint8Array(digest))
        .map((b) => b.toString(16).padStart(2, '0'))
        .join('')
    }
  } catch {}
  return null
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  const chunkSize = 0x8000
  let binary = ''
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, Math.min(i + chunkSize, bytes.length))
    binary += String.fromCharCode.apply(null, Array.from(chunk))
  }
  return btoa(binary)
}

/**
 * Offloads a `data:...;base64,...` URI to `~/Parchment/.assets/<sha256>.<ext>` via the local server.
 * Falls back to returning `dataUrl` intact if the server is unreachable or payload is invalid.
 */
export async function offloadDataUrlToLocalAsset(dataUrl: string, mimeHint?: string): Promise<string> {
  if (!dataUrl || typeof dataUrl !== 'string') return dataUrl
  if (dataUrl.startsWith(LOCAL_ASSET_PREFIX)) return dataUrl
  if (!dataUrl.startsWith('data:')) return dataUrl

  const rawKey = mimeHint ? `${mimeHint}::${dataUrl}` : dataUrl
  const memoized = dataUrlToAssetUrl.get(rawKey)
  if (memoized) return memoized

  const parsed = parseBase64DataUrl(dataUrl)
  if (!parsed || parsed.bytes.length === 0) return dataUrl

  const mime = mimeHint || parsed.mime
  const ext = extForMime(mime)
  const sha = await computeSha256Hex(parsed.bytes)
  const cacheKey = sha ? `${sha}.${ext}` : null

  if (cacheKey) {
    const cached = sessionUploadedAssets.get(cacheKey)
    if (cached) {
      rememberDataUrlMapping(rawKey, cached)
      return cached
    }
    const inflight = pendingUploads.get(cacheKey)
    if (inflight) return inflight
  }

  const uploadPromise = (async (): Promise<string> => {
    try {
      const bodyBuffer = parsed.bytes.buffer.slice(
        parsed.bytes.byteOffset,
        parsed.bytes.byteOffset + parsed.bytes.byteLength
      ) as ArrayBuffer
      const res = await fetch(`/api/assets/upload?mime=${encodeURIComponent(mime)}`, {
        method: 'POST',
        headers: { 'Content-Type': mime },
        body: bodyBuffer,
      })
      if (!res.ok) return dataUrl
      const json = await res.json()
      if (json && json.ok && typeof json.url === 'string' && json.url.startsWith(LOCAL_ASSET_PREFIX)) {
        if (cacheKey) {
          sessionUploadedAssets.set(cacheKey, json.url)
        }
        rememberDataUrlMapping(rawKey, json.url)
        return json.url
      }
      return dataUrl
    } catch {
      return dataUrl
    } finally {
      if (cacheKey) {
        pendingUploads.delete(cacheKey)
      }
    }
  })()

  if (cacheKey) {
    pendingUploads.set(cacheKey, uploadPromise)
  }

  return uploadPromise
}

/**
 * Offloads raster base64 thumbnails (PNG/JPEG/WebP/GIF) to `.assets/`.
 * Leaves inline SVG thumbnails and existing `/api/assets/` URLs untouched.
 */
export async function offloadThumbnailToLocalAsset(
  thumbnail: string | null | undefined
): Promise<string | null | undefined> {
  if (!thumbnail || typeof thumbnail !== 'string') return thumbnail
  if (thumbnail.startsWith(LOCAL_ASSET_PREFIX)) return thumbnail
  if (/^data:image\/(png|jpeg|jpg|webp|gif);base64,/i.test(thumbnail)) {
    return offloadDataUrlToLocalAsset(thumbnail)
  }
  return thumbnail
}

function isMediaDataUrl(val: unknown): val is string {
  return typeof val === 'string' && /^data:(image|audio|video)\//i.test(val) && val.includes(';base64,')
}

async function offloadDataUrlFields(
  obj: any,
  keys: readonly string[],
  mimeHintKey?: string
): Promise<any> {
  if (!obj || typeof obj !== 'object') return obj
  let updated: any = obj
  for (const k of keys) {
    if (isMediaDataUrl(obj[k])) {
      const mimeHint = mimeHintKey && k === 'src' ? obj[mimeHintKey] : undefined
      const offloaded = await offloadDataUrlToLocalAsset(obj[k], mimeHint)
      if (offloaded !== obj[k]) {
        if (updated === obj) updated = { ...obj }
        updated[k] = offloaded
      }
    }
  }
  return updated
}

async function processRecordForOffload(record: any): Promise<any> {
  if (!record || typeof record !== 'object') return record

  if (record.typeName === 'asset') {
    const nextProps = await offloadDataUrlFields(
      record.props,
      ['src', 'image', 'favicon'],
      'mimeType'
    )
    const nextMeta = await offloadDataUrlFields(record.meta, [
      'stillFrame',
      'stillSrc',
      'originalSrc',
      'posterSrc',
      'thumbnail',
    ])
    if (nextProps === record.props && nextMeta === record.meta) return record
    return {
      ...record,
      ...(nextProps !== record.props ? { props: nextProps } : {}),
      ...(nextMeta !== record.meta ? { meta: nextMeta } : {}),
    }
  }

  if (record.typeName === 'shape') {
    const nextProps = await offloadDataUrlFields(record.props, [
      'src',
      'audioDataUrl',
      'posterSrc',
      'stillSrc',
      'originalSrc',
    ])
    const nextMeta = await offloadDataUrlFields(record.meta, [
      'audioDataUrl',
      'thumbnail',
      'posterSrc',
      'stillSrc',
      'originalSrc',
    ])
    if (nextProps === record.props && nextMeta === record.meta) return record
    return {
      ...record,
      ...(nextProps !== record.props ? { props: nextProps } : {}),
      ...(nextMeta !== record.meta ? { meta: nextMeta } : {}),
    }
  }

  return record
}

/**
 * Returns a copy of `snapshot` with inline base64 media in `document.store` / `store`
 * offloaded to `/api/assets/<sha256>.<ext>` URLs. Safe to pass directly into JSON.stringify().
 */
export async function extractSnapshotAssetsToDisk(snapshot: any): Promise<any> {
  if (!snapshot || typeof snapshot !== 'object') return snapshot

  const clone: any = { ...snapshot }

  const offloadStore = async (storeObj: Record<string, any>): Promise<Record<string, any>> => {
    const entries = Object.entries(storeObj)
    const updatedStore: Record<string, any> = { ...storeObj }
    await Promise.all(
      entries.map(async ([id, rec]) => {
        const processed = await processRecordForOffload(rec)
        if (processed !== rec) {
          updatedStore[id] = processed
        }
      })
    )
    return updatedStore
  }

  if (clone.document?.store && typeof clone.document.store === 'object') {
    clone.document = {
      ...clone.document,
      store: await offloadStore(clone.document.store),
    }
  }

  if (clone.store && typeof clone.store === 'object') {
    clone.store = await offloadStore(clone.store)
  }

  if (clone.session && typeof clone.session === 'object') {
    // Strip ephemeral session selection/camera clutter bloat? Preserve session as-is unless media exists
  }

  return clone
}

/**
 * Re-inlines any `/api/assets/<filename>` URLs back into `data:<mime>;base64,...` URIs
 * so exported `.parchment` files remain 100% portable standalone backups.
 */
export async function inlineLocalAssetsForExport<T>(input: T): Promise<T> {
  const fetchCache = new Map<string, Promise<string>>()

  const fetchAsDataUrl = (relativePath: string): Promise<string> => {
    const existing = fetchCache.get(relativePath)
    if (existing) return existing

    const p = (async () => {
      try {
        const res = await fetch(relativePath)
        if (!res.ok) return relativePath
        const buf = await res.arrayBuffer()
        const headerMime = res.headers.get('Content-Type')?.split(';')[0].trim()
        const mime =
          headerMime && headerMime !== 'application/octet-stream'
            ? headerMime
            : mimeForExt(relativePath)
        const b64 = uint8ArrayToBase64(new Uint8Array(buf))
        return `data:${mime};base64,${b64}`
      } catch {
        return relativePath
      }
    })()

    fetchCache.set(relativePath, p)
    return p
  }

  const walk = async (val: any): Promise<any> => {
    if (typeof val === 'string') {
      const m = val.match(LOCAL_ASSET_URL_RE)
      if (m && m[1]) {
        return fetchAsDataUrl(m[1])
      }
      return val
    }
    if (Array.isArray(val)) {
      return Promise.all(val.map((item) => walk(item)))
    }
    if (val && typeof val === 'object') {
      const out: Record<string, any> = {}
      const keys = Object.keys(val)
      await Promise.all(
        keys.map(async (k) => {
          if (k === 'semanticGraph') {
            out[k] = val[k]
            return
          }
          out[k] = await walk(val[k])
        })
      )
      return out
    }
    return val
  }

  return walk(input)
}

/**
 * Collects unique `.assets/` filenames referenced anywhere inside a board object.
 */
export function collectReferencedAssetFilenames(input: unknown): string[] {
  const found = new Set<string>()
  const walk = (val: unknown) => {
    if (typeof val === 'string') {
      ANY_ASSET_FILENAME_RE.lastIndex = 0
      let m: RegExpExecArray | null
      while ((m = ANY_ASSET_FILENAME_RE.exec(val)) !== null) {
        const name = m[1]
        if (name && !name.startsWith('.') && !name.includes('/') && !name.includes('..')) {
          found.add(name)
        }
      }
      return
    }
    if (Array.isArray(val)) {
      for (const item of val) walk(item)
      return
    }
    if (val && typeof val === 'object') {
      for (const v of Object.values(val)) walk(v)
    }
  }
  walk(input)
  return Array.from(found)
}
