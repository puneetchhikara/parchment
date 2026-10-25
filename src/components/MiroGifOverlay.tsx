import React, { useState, useEffect, useCallback, useRef } from 'react'
import type { Editor, TLShape } from 'tldraw'
import { getGifStillFrame } from '../utils/offlineAssetManager'

interface MiroGifOverlayProps {
  editor: Editor | null
}

interface GifShapeItem {
  shape: TLShape
  id: string
  bounds: { minX: number; minY: number; maxX: number; maxY: number; width: number; height: number }
  screenX: number
  screenY: number
  isPlaying: boolean
}

function checkIsGifShape(editor: Editor, shape: TLShape): boolean {
  if (shape.type !== 'image') return false
  const meta = (shape.meta || {}) as Record<string, any>
  if (meta.isGif === true) return true
  const assetId = (shape.props as any)?.assetId
  const asset = assetId ? editor.getAsset(assetId) : null
  const assetProps = (asset?.props || {}) as Record<string, any>
  const assetSrc = (assetProps.src || '').toLowerCase()
  const origSrc = ((meta.originalSrc as string) || '').toLowerCase()

  return (
    assetProps.mimeType === 'image/gif' ||
    assetProps.isAnimated === true ||
    assetSrc.includes('.gif') ||
    assetSrc.includes('giphy.com') ||
    assetSrc.includes('tenor.com') ||
    origSrc.includes('.gif') ||
    origSrc.includes('giphy.com') ||
    origSrc.includes('tenor.com')
  )
}

export const MiroGifOverlay: React.FC<MiroGifOverlayProps> = ({ editor }) => {
  const [gifItems, setGifItems] = useState<GifShapeItem[]>([])
  const [playStates, setPlayStates] = useState<Record<string, boolean>>({})
  const animFrameRef = useRef<number | null>(null)
  const gifIdsRef = useRef<string[]>([])

  // Scan shapes to index only GIF shapes
  const refreshGifIndex = useCallback(() => {
    if (!editor) {
      gifIdsRef.current = []
      return
    }
    const shapes = editor.getCurrentPageShapes()
    const found: string[] = []
    for (const shape of shapes) {
      if (checkIsGifShape(editor, shape)) {
        found.push(shape.id)
      }
    }
    gifIdsRef.current = found
  }, [editor])

  const updateGifPositions = useCallback(() => {
    if (!editor || gifIdsRef.current.length === 0) {
      setGifItems((prev) => (prev.length === 0 ? prev : []))
      return
    }

    const items: GifShapeItem[] = []
    for (const id of gifIdsRef.current) {
      const shape = editor.getShape(id as any)
      if (!shape) continue
      const bounds = editor.getShapePageBounds(shape.id)
      if (!bounds) continue

      const screenBL = editor.pageToScreen({ x: bounds.minX, y: bounds.maxY })
      const meta = (shape.meta || {}) as Record<string, any>
      const isPlaying =
        playStates[shape.id] !== undefined
          ? playStates[shape.id]
          : meta.isPlaying !== undefined
          ? Boolean(meta.isPlaying)
          : true

      items.push({
        shape,
        id: shape.id,
        bounds,
        screenX: screenBL.x,
        screenY: screenBL.y,
        isPlaying,
      })
    }

    setGifItems(items)
  }, [editor, playStates])

  // Track store mutations and camera changes efficiently
  useEffect(() => {
    if (!editor) return

    refreshGifIndex()
    updateGifPositions()

    const scheduleUpdate = () => {
      if (animFrameRef.current) return
      animFrameRef.current = requestAnimationFrame(() => {
        animFrameRef.current = null
        if (gifIdsRef.current.length > 0) {
          updateGifPositions()
        }
      })
    }

    // Listen to document changes to update GIF index
    const unlistenStore = editor.store.listen((entry) => {
      // If shapes were added or removed, re-index GIFs
      const hasShapeChanges = Object.keys(entry.changes.added).some(k => k.startsWith('shape:')) ||
        Object.keys(entry.changes.removed).some(k => k.startsWith('shape:'))
      if (hasShapeChanges) {
        refreshGifIndex()
      }
      scheduleUpdate()
    })

    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current)
        animFrameRef.current = null
      }
      unlistenStore()
    }
  }, [editor, refreshGifIndex, updateGifPositions])

  const togglePlay = async (item: GifShapeItem, e: React.MouseEvent) => {
    e.stopPropagation()
    e.preventDefault()
    if (!editor) return

    const newPlaying = !item.isPlaying
    setPlayStates((prev) => ({ ...prev, [item.id]: newPlaying }))

    const shape = item.shape
    const meta = { ...(shape.meta || {}) } as Record<string, any>
    const assetId = (shape.props as any)?.assetId
    const asset = assetId ? editor.getAsset(assetId) : null

    // Ensure originalSrc is preserved and never overwritten
    if (!meta.originalSrc && asset?.props?.src) {
      meta.originalSrc = asset.props.src
    }

    if (!newPlaying) {
      // Pause
      let stillData = meta.stillSrc
      if (!stillData || stillData === meta.originalSrc) {
        stillData = await getGifStillFrame(meta.originalSrc || (asset?.props as any)?.src)
      }
      if (stillData) {
        meta.stillSrc = stillData
      }
      meta.isPlaying = false

      editor.updateShape({
        id: shape.id,
        type: 'image',
        meta,
      })
    } else {
      // Play
      meta.isPlaying = true
      editor.updateShape({
        id: shape.id,
        type: 'image',
        meta,
      })
    }
  }

  if (gifItems.length === 0) return null

  return (
    <div className="gif-overlay-container">
      {gifItems.map((item) => {
        // Position at bottom-left corner INSIDE the GIF
        const left = Math.round(item.screenX + 10)
        const top = Math.round(item.screenY - 38)

        return (
          <div
            key={item.id}
            className="gif-canvas-controls"
            style={{
              left: `${left}px`,
              top: `${top}px`,
            }}
          >
            {item.isPlaying ? (
              // Playing State: Circular [ ⏸ ] pause button
              <div
                className="gif-canvas-pause-btn"
                title="Pause GIF animation"
                onClick={(e) => togglePlay(item, e)}
              >
                <svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor">
                  <rect x="6" y="4" width="4" height="16" rx="1.5" />
                  <rect x="14" y="4" width="4" height="16" rx="1.5" />
                </svg>
              </div>
            ) : (
              // Paused State: Rounded [ ▶ GIF ] pill badge
              <div
                className="gif-canvas-pill"
                title="Play GIF animation"
                onClick={(e) => togglePlay(item, e)}
              >
                <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor">
                  <polygon points="6 3 20 12 6 21 6 3" />
                </svg>
                <span>GIF</span>
              </div>
            )}
          </div>
        )
      })}
    </div>
  )
}

export default MiroGifOverlay
