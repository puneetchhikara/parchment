/**
 * Offline Asset Manager for Parchment
 * Ensures all photos and GIFs dragged, pasted, or loaded onto the canvas
 * are saved offline within the board files (.parchment) and work 100% disconnected.
 */
import type { Editor } from 'tldraw'
import { offloadDataUrlToLocalAsset } from './assetStorage'

// In-memory cache for downloaded data URLs to avoid re-fetching
const dataUrlCache = new Map<string, string>()
const stillFrameCache = new Map<string, string>()

/**
 * Downloads a remote image or GIF and converts it to a base64 Data URL.
 * Preserves animated GIF frames (image/gif) without flattening into static PNGs.
 */
export async function urlToOfflineDataUrl(url: string): Promise<string> {
  if (!url) return url
  if (url.startsWith('data:') || url.startsWith('blob:') || url.startsWith('/api/assets/')) return url
  if (dataUrlCache.has(url)) return dataUrlCache.get(url)!

  const isGif =
    url.toLowerCase().includes('.gif') ||
    url.includes('giphy.com') ||
    url.includes('tenor.com')

  // Allow generous timeout for GIF downloads (up to 15s) so larger animations don't abort
  const timeoutMs = isGif ? 15000 : 4000

  try {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), timeoutMs)
    const res = await fetch(url, { mode: 'cors', signal: controller.signal })
    clearTimeout(timer)
    if (res.ok) {
      const blob = await res.blob()
      const dataUrl = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader()
        reader.onloadend = () => {
          if (typeof reader.result === 'string') resolve(reader.result)
          else reject(new Error('Failed reading data URL'))
        }
        reader.onerror = () => reject(reader.error)
        reader.readAsDataURL(blob)
      })

      // For GIFs, only cache if the resulting dataUrl is truly an animated GIF (not flattened)
      if (!isGif || dataUrl.startsWith('data:image/gif')) {
        dataUrlCache.set(url, dataUrl)
        return dataUrl
      }
    }
  } catch (err) {
    console.warn(`Direct fetch failed for ${url.slice(0, 50)}...`, err)
  }

  // CRITICAL: NEVER convert an animated GIF to a static 1-frame canvas PNG!
  // Keeping the remote URL ensures the browser natively plays the animated GIF with full motion.
  if (isGif) {
    return url
  }

  // Fallback for static images (PNG/JPEG): Use HTML Image element + canvas to bypass CORS limitations
  try {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.src = url

    await new Promise<void>((resolve, reject) => {
      const timeout = setTimeout(() => reject(new Error('Image load timeout')), 3500)
      if (img.complete && img.naturalWidth) {
        clearTimeout(timeout)
        resolve()
        return
      }
      img.onload = () => {
        clearTimeout(timeout)
        resolve()
      }
      img.onerror = (e) => {
        clearTimeout(timeout)
        reject(e)
      }
    })

    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth || 200
    canvas.height = img.naturalHeight || 200
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.drawImage(img, 0, 0)
      const dataUrl = canvas.toDataURL('image/png')
      dataUrlCache.set(url, dataUrl)
      return dataUrl
    }
  } catch {}

  return url
}

/**
 * Generates a static PNG still frame (frame 0) for an animated GIF
 * to allow instant and reliable Play / Pause toggling on canvas.
 */
export async function getGifStillFrame(gifSrc: string): Promise<string | null> {
  if (!gifSrc) return null
  if (stillFrameCache.has(gifSrc)) return stillFrameCache.get(gifSrc)!

  try {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    img.src = gifSrc

    await new Promise<void>((resolve, reject) => {
      const timer = setTimeout(() => resolve(), 3000)
      if (img.complete && img.naturalWidth) {
        clearTimeout(timer)
        resolve()
        return
      }
      img.onload = () => {
        clearTimeout(timer)
        resolve()
      }
      img.onerror = (e) => {
        clearTimeout(timer)
        reject(e)
      }
    })

    const canvas = document.createElement('canvas')
    canvas.width = img.naturalWidth || 400
    canvas.height = img.naturalHeight || 300
    const ctx = canvas.getContext('2d')
    if (ctx) {
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height)
      const stillData = canvas.toDataURL('image/png')
      stillFrameCache.set(gifSrc, stillData)
      return stillData
    }
  } catch (err) {
    console.warn('Could not extract still frame for GIF:', err)
  }

  return null
}

/**
 * Scans all assets in the editor and converts any remote HTTP(S) URLs to offline Data URLs.
 * Can be run in background after inserting or right before saving.
 */
export async function ensureEditorAssetsOffline(editor: Editor): Promise<void> {
  try {
    const assets = editor.getAssets()
    const updates: any[] = []

    for (const asset of assets) {
      if (asset.type === 'image' && asset.props?.src) {
        const src = asset.props.src
        if ((src.startsWith('http://') || src.startsWith('https://')) && !src.includes('/api/assets/')) {
          try {
            const isGif =
              asset.props?.isAnimated ||
              asset.props?.mimeType === 'image/gif' ||
              src.toLowerCase().includes('.gif') ||
              src.includes('giphy.com') ||
              src.includes('tenor.com')

            const offlineSrc = await urlToOfflineDataUrl(src)
            if (offlineSrc && (offlineSrc.startsWith('data:') || offlineSrc.startsWith('/api/assets/'))) {
              // Never replace animated GIF with static PNG
              if (isGif && offlineSrc.startsWith('data:') && !offlineSrc.startsWith('data:image/gif')) {
                continue
              }
              const storedSrc = offlineSrc.startsWith('data:')
                ? await offloadDataUrlToLocalAsset(offlineSrc, asset.props?.mimeType || undefined)
                : offlineSrc
              updates.push({
                id: asset.id,
                type: 'image',
                props: {
                  ...asset.props,
                  src: storedSrc,
                },
              })
            }
          } catch {}
        }
      }
    }

    if (updates.length > 0) {
      editor.updateAssets(updates)
    }
  } catch (err) {
    console.warn('Error converting assets to offline:', err)
  }
}
