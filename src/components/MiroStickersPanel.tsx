import React, { useState, useRef, useEffect } from 'react'
import type { Editor } from 'tldraw'
import { createShapeId, AssetRecordType } from 'tldraw'
import { Search, X, Smile, Shapes, SlidersHorizontal, Loader2, Sparkles, Maximize2, Minimize2 } from 'lucide-react'
import {
  MIRO_STICKERS,
  ALL_EMOJIS,
  STICKER_PACKS,
  searchEmojis,
  searchNotoAnimatedEmojis,
  type MiroSticker,
  type StickerPackId,
  type AnimatedNotoEmoji,
} from '../utils/miroStickerData'
import {
  searchIcons,
  iconToSvgDataUrl,
  searchIconifyOnline,
  fetchIconifySvgDataUrl,
  ICON_SET_FILTERS,
  type IconSetFilter,
  type IconifyRemoteIcon,
} from '../utils/iconLibrary'
import { urlToOfflineDataUrl, getGifStillFrame } from '../utils/offlineAssetManager'
import { MiroStickerIcon } from './MiroToolbar'

interface MiroStickersPanelProps {
  editor: Editor | null
  isOpen: boolean
  onClose: () => void
}

type StickerTab = 'emojis' | 'stickers' | 'icons'

export const MiroStickersPanel: React.FC<MiroStickersPanelProps> = ({
  editor,
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<StickerTab>('emojis')
  const [activePack, setActivePack] = useState<StickerPackId>('all')
  const [emojiMotionMode, setEmojiMotionMode] = useState(false)
  const [iconSetFilter, setIconSetFilter] = useState<IconSetFilter>('all')
  const [isExpanded, setIsExpanded] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const [remoteIcons, setRemoteIcons] = useState<IconifyRemoteIcon[]>([])
  const [isSearchingIcons, setIsSearchingIcons] = useState(false)

  const panelRef = useRef<HTMLDivElement>(null)
  const filterRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    if (!isOpen) {
      setFilterOpen(false)
      return
    }
    const handlePointerDown = (e: PointerEvent) => {
      const target = e.target as HTMLElement | null
      if (!target) return
      if (filterOpen && filterRef.current && !filterRef.current.contains(target)) {
        setFilterOpen(false)
      }
      if (target.closest('.miro-toolbar-container') || target.closest('.studio-bottom-tray')) return
      onClose()
    }
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (filterOpen) {
          setFilterOpen(false)
        } else {
          onClose()
        }
      }
    }
    window.addEventListener('pointerdown', handlePointerDown)
    window.addEventListener('keydown', handleKeyDown)
    return () => {
      window.removeEventListener('pointerdown', handlePointerDown)
      window.removeEventListener('keydown', handleKeyDown)
    }
  }, [isOpen, filterOpen, onClose])

  // Live Iconify 200k+ vector search when on the Icons tab
  useEffect(() => {
    if (!isOpen || activeTab !== 'icons') return
    const trimmed = searchQuery.trim()
    if (!trimmed && iconSetFilter === 'all') {
      setRemoteIcons([])
      setIsSearchingIcons(false)
      return
    }

    let cancelled = false
    setIsSearchingIcons(true)
    const timer = setTimeout(async () => {
      const results = await searchIconifyOnline(trimmed, iconSetFilter, 64)
      if (!cancelled) {
        setRemoteIcons(results)
        setIsSearchingIcons(false)
      }
    }, 320)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [isOpen, activeTab, searchQuery, iconSetFilter])

  if (!isOpen) return null

  const searchFilteredStickers = MIRO_STICKERS.filter((s) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase().trim()
    return s.name.toLowerCase().includes(q) || s.keywords.some((k) => k.toLowerCase().includes(q))
  })

  const filteredStickers = searchFilteredStickers.filter(
    (s) => activePack === 'all' || s.category === activePack
  )

  const filteredAnimatedEmojis = emojiMotionMode ? searchNotoAnimatedEmojis(searchQuery) : []

  const filteredClassicEmojis = emojiMotionMode
    ? []
    : searchQuery.trim()
      ? searchEmojis(searchQuery)
      : ALL_EMOJIS

  // Local Lucide matches (instant offline) — hidden only if searching an explicitly non-Lucide Iconify set
  const localIcons =
    iconSetFilter === 'all' || iconSetFilter === 'lucide' ? searchIcons(searchQuery) : []

  // Avoid duplicate icons if local Lucide already shows them
  const localLucideKebab = new Set(
    localIcons.map((ic) => `lucide:${ic.name.replace(/([a-z0-9])([A-Z])/g, '$1-$2').toLowerCase()}`)
  )
  const dedupedRemoteIcons = remoteIcons.filter((ic) => !localLucideKebab.has(ic.id))

  // Spawn an SVG image (sticker or icon) on the canvas
  const spawnSvgImage = (name: string, svg: string, size = 160, strokeColor?: string) => {
    if (!editor) return
    const vp = editor.getViewportPageBounds()
    const x = vp.minX + vp.width / 2 - size / 2
    const y = vp.minY + vp.height / 2 - size / 2

    const assetId = AssetRecordType.createId()
    editor.createAssets([
      {
        id: assetId,
        typeName: 'asset',
        type: 'image',
        meta: {},
        props: { name, src: svg, w: size, h: size, mimeType: 'image/svg+xml', isAnimated: false },
      },
    ])
    const shapeId = createShapeId()
    editor.createShape({
      id: shapeId,
      type: 'image',
      x,
      y,
      props: { assetId, w: size, h: size },
      meta: strokeColor ? { name, strokeColor } : { name },
    })
    editor.select(shapeId)
    return { assetId, shapeId }
  }

  const spawnSticker = (sticker: MiroSticker) => spawnSvgImage(sticker.name, sticker.svg, 160)

  const spawnRemoteIconifyIcon = async (ic: IconifyRemoteIcon, colorHex: string) => {
    if (!editor) return
    const previewSrc = `${ic.previewUrl}?height=128&color=${encodeURIComponent(colorHex)}`
    const spawned = spawnSvgImage(ic.title, previewSrc, 96, colorHex)
    const dataUrl = await fetchIconifySvgDataUrl(ic.id, colorHex)
    if (spawned && dataUrl && dataUrl.startsWith('data:image/svg+xml')) {
      editor.updateAssets([
        {
          id: spawned.assetId,
          type: 'image',
          props: {
            ...editor.getAsset(spawned.assetId)?.props,
            src: dataUrl,
          },
        } as any,
      ])
    }
  }

  const spawnEmoji = (emoji: string) => {
    if (!editor) return
    const vp = editor.getViewportPageBounds()
    const size = 90
    const emojiSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100"><text x="50" y="74" font-size="70" text-anchor="middle" font-family="'Segoe UI Emoji', 'Apple Color Emoji', 'Noto Color Emoji', sans-serif">${emoji}</text></svg>`
    const src = `data:image/svg+xml;utf8,${encodeURIComponent(emojiSvg)}`
    const assetId = AssetRecordType.createId()
    editor.createAssets([
      {
        id: assetId,
        typeName: 'asset',
        type: 'image',
        meta: {},
        props: {
          name: `Emoji ${emoji}`,
          src,
          w: size,
          h: size,
          mimeType: 'image/svg+xml',
          isAnimated: false,
        },
      },
    ])
    const shapeId = createShapeId()
    editor.createShape({
      id: shapeId,
      type: 'image',
      x: vp.minX + vp.width / 2 - size / 2,
      y: vp.minY + vp.height / 2 - size / 2,
      props: { assetId, w: size, h: size },
      meta: { isEmoji: true, emojiChar: emoji, originalSrc: src, stillSrc: src },
    })
    editor.select(shapeId)
  }

  const spawnAnimatedEmoji = (item: AnimatedNotoEmoji) => {
    if (!editor) return
    const vp = editor.getViewportPageBounds()
    const size = 104
    const x = vp.minX + vp.width / 2 - size / 2
    const y = vp.minY + vp.height / 2 - size / 2

    const assetId = AssetRecordType.createId()
    editor.createAssets([
      {
        id: assetId,
        typeName: 'asset',
        type: 'image',
        meta: {},
        props: {
          name: `Emoji ${item.emoji}`,
          src: item.gifUrl,
          w: size,
          h: size,
          mimeType: 'image/gif',
          isAnimated: true,
        },
      },
    ])

    const shapeId = createShapeId()
    editor.createShape({
      id: shapeId,
      type: 'image',
      x,
      y,
      props: { assetId, w: size, h: size },
      meta: {
        isEmoji: true,
        emojiChar: item.emoji,
        isGif: true,
        isPlaying: true,
        gifTitle: item.title,
        gifSource: 'noto-emoji',
        originalSrc: item.gifUrl,
        stillSrc: item.gifUrl,
      },
    })
    editor.select(shapeId)

    urlToOfflineDataUrl(item.gifUrl).then(async (dataUrl) => {
      if (!editor) return
      const isOfflineGif = dataUrl && dataUrl.startsWith('data:image/gif')
      if (isOfflineGif) {
        editor.updateAssets([
          {
            id: assetId,
            type: 'image',
            props: { ...editor.getAsset(assetId)?.props, src: dataUrl },
          } as any,
        ])
      }
      const stillSrc = await getGifStillFrame(item.gifUrl)
      if (stillSrc) {
        editor.updateShape({
          id: shapeId,
          type: 'image',
          meta: {
            ...editor.getShape(shapeId)?.meta,
            stillSrc,
            originalSrc: isOfflineGif ? dataUrl : item.gifUrl,
            isGif: true,
            isPlaying: true,
          },
        })
      }
    })
  }

  const dragData = (e: React.DragEvent, payload: object, plain: string) => {
    e.dataTransfer.setData('application/parchment-tool', JSON.stringify(payload))
    e.dataTransfer.setData('text/plain', plain)
    e.dataTransfer.effectAllowed = 'copy'
  }

  // ---- Reusable section renderers -------------------------------------
  const isDark =
    typeof document !== 'undefined' &&
    (document.documentElement.getAttribute('data-theme') === 'dark' || document.body.classList.contains('dark-theme'))

  const handleWheelHorizontal = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.currentTarget.scrollLeft += e.deltaY
    }
  }

  const renderIcons = () => {
    const resolvedColor = isDark ? '#f8fafc' : '#1c1917'
    return (
      <div className="tray-icons-hgrid">
        {localIcons.map((ic) => {
          const url = iconToSvgDataUrl(ic.name, resolvedColor, 128)
          return (
            <button
              key={`local_${ic.name}`}
              className="tray-icon-btn"
              title={ic.label}
              draggable={true}
              onDragStart={(e) => dragData(e, { type: 'sticker', svg: url, name: ic.label }, ic.label)}
              onClick={() => spawnSvgImage(ic.label, url, 96, resolvedColor)}
            >
              <img
                src={iconToSvgDataUrl(ic.name, resolvedColor, 48)}
                alt={ic.label}
                draggable={false}
              />
            </button>
          )
        })}
        {dedupedRemoteIcons.map((ic) => {
          const previewSrc = `${ic.previewUrl}?height=48&color=${encodeURIComponent(resolvedColor)}`
          const fullSrc = `${ic.previewUrl}?height=128&color=${encodeURIComponent(resolvedColor)}`
          return (
            <button
              key={`iconify_${ic.id}`}
              className="tray-icon-btn is-remote-iconify"
              title={`${ic.title} · Iconify`}
              draggable={true}
              onDragStart={(e) =>
                dragData(
                  e,
                  {
                    type: 'sticker',
                    svg: fullSrc,
                    iconifyId: ic.id,
                    strokeColor: resolvedColor,
                    name: ic.title,
                  },
                  ic.title
                )
              }
              onClick={() => spawnRemoteIconifyIcon(ic, resolvedColor)}
            >
              <img src={previewSrc} alt={ic.title} loading="lazy" draggable={false} />
            </button>
          )
        })}
      </div>
    )
  }

  const hasActiveFilter =
    (activeTab === 'stickers' && activePack !== 'all') ||
    (activeTab === 'icons' && iconSetFilter !== 'all')

  const totalEmojiCount = filteredAnimatedEmojis.length + filteredClassicEmojis.length
  const totalIconCount = localIcons.length + dedupedRemoteIcons.length

  return (
    <div
      className={`studio-bottom-tray stickers-bottom-tray ${isExpanded ? 'is-expanded' : ''}`}
      ref={panelRef}
    >
      {/* Compact Header: Smileys / Stickers / Icons tabs | Search + Motion/Filter + Expand + Close */}
      <div className="tray-header-row">
        <div className="tray-segmented-pills" role="tablist" aria-label="Reactions and Symbols">
          <button
            type="button"
            className={`tray-pill-btn ${activeTab === 'emojis' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('emojis')
              setFilterOpen(false)
            }}
          >
            <Smile size={13} />
            <span>Smileys</span>
          </button>
          <button
            type="button"
            className={`tray-pill-btn ${activeTab === 'stickers' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('stickers')
              setFilterOpen(false)
            }}
          >
            <MiroStickerIcon size={13} />
            <span>Stickers</span>
          </button>
          <button
            type="button"
            className={`tray-pill-btn ${activeTab === 'icons' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('icons')
              setFilterOpen(false)
            }}
          >
            <Shapes size={13} />
            <span>Icons</span>
          </button>
        </div>

        <div className="tray-header-right">
          {activeTab === 'emojis' && (
            <button
              type="button"
              className={`tray-motion-pill ${emojiMotionMode ? 'active' : ''}`}
              onClick={() => setEmojiMotionMode((v) => !v)}
              title={emojiMotionMode ? 'Show all classic smileys' : 'Show animated Motion smileys'}
            >
              <Sparkles size={12} />
              <span>Motion</span>
            </button>
          )}

          <div className="tray-search-box">
            <Search size={14} className="tray-search-icon" />
            <input
              type="text"
              className="tray-search-input"
              placeholder={
                activeTab === 'emojis'
                  ? emojiMotionMode
                    ? 'Search animated smileys...'
                    : 'Search smileys...'
                  : activeTab === 'stickers'
                    ? 'Search stickers, peeps, UI...'
                    : 'Search 200k+ vector icons...'
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
            />
            {isSearchingIcons && activeTab === 'icons' && (
              <Loader2 size={14} className="search-spinner" />
            )}
            {searchQuery && !(isSearchingIcons && activeTab === 'icons') && (
              <button type="button" className="tray-search-clear" onClick={() => setSearchQuery('')}>
                <X size={13} />
              </button>
            )}
          </div>

          {activeTab !== 'emojis' && (
            <div className="tray-filter-wrap" ref={filterRef}>
              <button
                type="button"
                className={`tray-filter-btn ${filterOpen || hasActiveFilter ? 'active' : ''}`}
                onClick={() => setFilterOpen((v) => !v)}
                title={activeTab === 'stickers' ? 'Filter sticker packs' : 'Filter Iconify icon sets'}
              >
                <SlidersHorizontal size={14} />
                {hasActiveFilter && <span className="tray-filter-dot" />}
              </button>

              {filterOpen && (
                <div className="tray-filter-popover" role="menu">
                  {activeTab === 'stickers' && (
                    <>
                      <div className="tray-filter-popover-title">Sticker Packs</div>
                      {STICKER_PACKS.map((pack) => {
                        const count =
                          pack.id === 'all'
                            ? searchFilteredStickers.length
                            : searchFilteredStickers.filter((s) => s.category === pack.id).length
                        return (
                          <button
                            key={pack.id}
                            type="button"
                            className={`tray-filter-option ${activePack === pack.id ? 'active' : ''}`}
                            onClick={() => {
                              setActivePack(pack.id)
                              setFilterOpen(false)
                            }}
                          >
                            <span>{pack.label}</span>
                            <span className="tray-filter-count">{count}</span>
                          </button>
                        )
                      })}
                    </>
                  )}

                  {activeTab === 'icons' && (
                    <>
                      <div className="tray-filter-popover-title">Vector Icon Sets</div>
                      {ICON_SET_FILTERS.map((setOpt) => (
                        <button
                          key={setOpt.id}
                          type="button"
                          className={`tray-filter-option ${iconSetFilter === setOpt.id ? 'active' : ''}`}
                          onClick={() => {
                            setIconSetFilter(setOpt.id)
                            setFilterOpen(false)
                          }}
                        >
                          <span>{setOpt.label}</span>
                        </button>
                      ))}
                    </>
                  )}
                </div>
              )}
            </div>
          )}

          <button
            type="button"
            className={`tray-filter-btn tray-expand-btn ${isExpanded ? 'active' : ''}`}
            onClick={() => setIsExpanded((v) => !v)}
            title={isExpanded ? 'Collapse tray' : 'Expand tray to browse more'}
          >
            {isExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>

          <button type="button" className="tray-close-btn" onClick={onClose} title="Close tray (Esc)">
            <X size={16} />
          </button>
        </div>
      </div>

      {/* Horizontal Left-to-Right Scrolling Area */}
      <div className="tray-hscroll-strip" onWheel={handleWheelHorizontal}>
        {activeTab === 'emojis' && (
          <>
            <div className="tray-emojis-hgrid">
              {filteredAnimatedEmojis.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  className="tray-emoji-btn is-animated-noto"
                  draggable={true}
                  onDragStart={(e) =>
                    dragData(
                      e,
                      {
                        type: 'gif',
                        src: item.gifUrl,
                        thumbnail: item.gifUrl,
                        w: 104,
                        h: 104,
                        name: `Emoji ${item.emoji}`,
                        isEmoji: true,
                        emojiChar: item.emoji,
                        gifSource: 'noto-emoji',
                      },
                      item.emoji
                    )
                  }
                  onClick={() => spawnAnimatedEmoji(item)}
                  title={`${item.title} (Animated)`}
                >
                  <img src={item.gifUrl} alt={item.title} loading="lazy" draggable={false} />
                </button>
              ))}
              {filteredClassicEmojis.map((em) => (
                <button
                  key={em}
                  type="button"
                  className="tray-emoji-btn"
                  draggable={true}
                  onDragStart={(e) => dragData(e, { type: 'emoji', emoji: em }, em)}
                  onClick={() => spawnEmoji(em)}
                  title={`Add ${em}`}
                >
                  {em}
                </button>
              ))}
            </div>
            {totalEmojiCount === 0 && (
              <div className="panel-empty-state">No smileys found matching &ldquo;{searchQuery}&rdquo;</div>
            )}
          </>
        )}

        {activeTab === 'stickers' && (
          <>
            <div className="tray-stickers-hgrid">
              {filteredStickers.map((sticker) => {
                const isInkPaper =
                  sticker.category === 'sketch' ||
                  sticker.category === 'personas' ||
                  sticker.category === 'wireframe'
                return (
                  <div
                    key={sticker.id}
                    className={`tray-sticker-item ${isInkPaper ? 'is-sketch' : ''}`}
                    title={sticker.name}
                    draggable={true}
                    onDragStart={(e) =>
                      dragData(e, { type: 'sticker', svg: sticker.svg, name: sticker.name }, sticker.name)
                    }
                    onClick={() => spawnSticker(sticker)}
                  >
                    <img
                      src={sticker.svg}
                      alt={sticker.name}
                      draggable={false}
                      style={{ pointerEvents: 'none', userSelect: 'none' }}
                    />
                  </div>
                )
              })}
            </div>
            {filteredStickers.length === 0 && (
              <div className="panel-empty-state">No stickers found matching &ldquo;{searchQuery}&rdquo;</div>
            )}
          </>
        )}

        {activeTab === 'icons' && (
          <>
            {renderIcons()}
            {totalIconCount === 0 && !isSearchingIcons && (
              <div className="panel-empty-state">No icons found matching &ldquo;{searchQuery}&rdquo;</div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default MiroStickersPanel
