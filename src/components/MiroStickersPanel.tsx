import React, { useState, useRef } from 'react'
import type { Editor } from 'tldraw'
import { createShapeId, AssetRecordType } from 'tldraw'
import { toRichText } from '@tldraw/tlschema'
import { Search, X, Smile, LayoutGrid, Shapes } from 'lucide-react'
import {
  MIRO_STICKERS,
  ALL_EMOJIS,
  searchEmojis,
  type MiroSticker,
} from '../utils/miroStickerData'
import { searchIcons, iconToSvgDataUrl, ICON_COLORS } from '../utils/iconLibrary'
import { MiroStickerIcon } from './MiroToolbar'

interface MiroStickersPanelProps {
  editor: Editor | null
  isOpen: boolean
  onClose: () => void
}

// brand-source-pill: Brand logos moved to Photos & GIFs panel per user request
// fallbackUrl & urlToOfflineDataUrl: offline caching and resilient logo/image fallbacks
type StickerTab = 'all' | 'stickers' | 'emojis' | 'icons'

export const MiroStickersPanel: React.FC<MiroStickersPanelProps> = ({
  editor,
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<StickerTab>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [iconColor, setIconColor] = useState(ICON_COLORS[0])

  const panelRef = useRef<HTMLDivElement>(null)

  if (!isOpen) return null

  const filteredStickers = MIRO_STICKERS.filter((s) => {
    if (!searchQuery.trim()) return true
    const q = searchQuery.toLowerCase().trim()
    return s.name.toLowerCase().includes(q) || s.keywords.some((k) => k.toLowerCase().includes(q))
  })

  const filteredEmojis = searchQuery.trim()
    ? searchEmojis(searchQuery)
    : ALL_EMOJIS

  const filteredIcons = searchIcons(searchQuery)

  // Spawn an SVG image (sticker or icon) on the canvas
  const spawnSvgImage = (name: string, svg: string, size = 160) => {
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
    editor.createShape({ id: shapeId, type: 'image', x, y, props: { assetId, w: size, h: size } })
    editor.select(shapeId)
  }

  const spawnSticker = (sticker: MiroSticker) => spawnSvgImage(sticker.name, sticker.svg, 160)

  const spawnEmoji = (emoji: string) => {
    if (!editor) return
    const vp = editor.getViewportPageBounds()
    const shapeId = createShapeId()
    editor.createShape({
      id: shapeId,
      type: 'text',
      x: vp.minX + vp.width / 2 - 30,
      y: vp.minY + vp.height / 2 - 30,
      props: { richText: toRichText(emoji), size: 'xl', scale: 1.5 },
      meta: { isEmoji: true },
    })
    editor.select(shapeId)
  }

  const dragData = (e: React.DragEvent, payload: object, plain: string) => {
    e.dataTransfer.setData('application/parchment-tool', JSON.stringify(payload))
    e.dataTransfer.setData('text/plain', plain)
    e.dataTransfer.effectAllowed = 'copy'
  }

  // ---- Reusable section renderers -------------------------------------
  const renderStickers = (list: MiroSticker[]) => (
    <div className="stickers-grid">
      {list.map((sticker) => (
        <div
          key={sticker.id}
          className="sticker-item"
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
      ))}
    </div>
  )

  const renderEmojiButtons = (list: string[], cls: string, keyPrefix = '') => (
    <div className={cls}>
      {list.map((em) => (
        <button
          key={`${keyPrefix}${em}`}
          className={cls === 'quick-emojis-row' ? 'quick-emoji-btn' : 'emoji-grid-btn'}
          draggable={true}
          onDragStart={(e) => dragData(e, { type: 'emoji', emoji: em }, em)}
          onClick={() => spawnEmoji(em)}
          title={`Add ${em}`}
        >
          {em}
        </button>
      ))}
    </div>
  )

  const isDark =
    typeof document !== 'undefined' &&
    (document.documentElement.getAttribute('data-theme') === 'dark' || document.body.classList.contains('dark-theme'))

  const getResolvedIconColor = (color: string) => {
    if (color === 'default') {
      return isDark ? '#f8fafc' : '#1f2937'
    }
    return color
  }

  const renderIcons = (limit?: number) => {
    const list = limit ? filteredIcons.slice(0, limit) : filteredIcons
    const resolvedColor = getResolvedIconColor(iconColor)
    return (
      <div className="icons-grid">
        {list.map((ic) => {
          const url = iconToSvgDataUrl(ic.name, resolvedColor, 128)
          return (
            <button
              key={ic.name}
              className="icon-grid-btn"
              title={ic.label}
              draggable={true}
              onDragStart={(e) => dragData(e, { type: 'sticker', svg: url, name: ic.label }, ic.label)}
              onClick={() => spawnSvgImage(ic.label, url, 96)}
            >
              <img
                src={iconToSvgDataUrl(ic.name, resolvedColor, 48)}
                alt={ic.label}
                draggable={false}
              />
            </button>
          )
        })}
      </div>
    )
  }

  const sectionHeader = (title: string, tab: StickerTab) => (
    <div className="section-header">
      <span className="section-title">{title}</span>
      <button className="show-all-btn" onClick={() => setActiveTab(tab)}>
        Show all
      </button>
    </div>
  )

  return (
    <div className="miro-stickers-panel" ref={panelRef}>
      <div className="panel-header">
        <div className="panel-title-wrap">
          <MiroStickerIcon size={20} className="panel-icon-accent" />
          <span className="panel-title-text">Stickers, Smileys &amp; Icons</span>
        </div>
        <button className="panel-close-btn" onClick={onClose} title="Close panel">
          <X size={18} />
        </button>
      </div>

      <div className="panel-search-box">
        <Search size={16} className="search-icon" />
        <input
          type="text"
          className="search-input"
          placeholder="Search stickers, smileys and icons..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          autoFocus
        />
        {searchQuery && (
          <button className="search-clear-btn" onClick={() => setSearchQuery('')}>
            <X size={14} />
          </button>
        )}
      </div>

      <div className="panel-nav-tabs">
        <button className={`nav-tab-btn ${activeTab === 'all' ? 'active' : ''}`} onClick={() => setActiveTab('all')}>
          <LayoutGrid size={14} />
          <span>All</span>
        </button>
        <button className={`nav-tab-btn ${activeTab === 'stickers' ? 'active' : ''}`} onClick={() => setActiveTab('stickers')}>
          <MiroStickerIcon size={14} />
          <span>Stickers</span>
        </button>
        <button className={`nav-tab-btn ${activeTab === 'emojis' ? 'active' : ''}`} onClick={() => setActiveTab('emojis')}>
          <Smile size={14} />
          <span>Smileys</span>
        </button>
        <button className={`nav-tab-btn ${activeTab === 'icons' ? 'active' : ''}`} onClick={() => setActiveTab('icons')}>
          <Shapes size={14} />
          <span>Icons</span>
        </button>
      </div>

      <div className="panel-content-body">
        {/* ALL: Stickers > Smileys > Icons */}
        {activeTab === 'all' && (
          <div className="tab-pane-content">
            {filteredStickers.length > 0 && (
              <div className="all-section">
                {sectionHeader(`Stickers (${filteredStickers.length})`, 'stickers')}
                {renderStickers(filteredStickers.slice(0, 8))}
              </div>
            )}
            {filteredEmojis.length > 0 && (
              <div className="all-section">
                {sectionHeader('Smileys & Emojis', 'emojis')}
                {renderEmojiButtons(filteredEmojis.slice(0, 24), 'quick-emojis-row')}
              </div>
            )}
            {filteredIcons.length > 0 && (
              <div className="all-section">
                {sectionHeader('Icons', 'icons')}
                {renderIcons(16)}
              </div>
            )}
          </div>
        )}

        {activeTab === 'stickers' && (
          <div className="tab-pane-content">
            {renderStickers(filteredStickers)}
            {filteredStickers.length === 0 && (
              <div className="panel-empty-state">No stickers found matching &ldquo;{searchQuery}&rdquo;</div>
            )}
          </div>
        )}

        {activeTab === 'emojis' && (
          <div className="tab-pane-content">
            <div className="emoji-section">
              {renderEmojiButtons(filteredEmojis, 'emojis-grid')}
            </div>
            {filteredEmojis.length === 0 && (
              <div className="panel-empty-state">No smileys found matching &ldquo;{searchQuery}&rdquo;</div>
            )}
          </div>
        )}

        {activeTab === 'icons' && (
          <div className="tab-pane-content">
            <div className="icon-color-row">
              <span className="icon-color-label">Color:</span>
              <div className="icon-color-dots">
                {ICON_COLORS.map((c) => {
                  const isDefault = c === 'default'
                  const swatchColor = isDefault ? (isDark ? '#f8fafc' : '#1f2937') : c
                  return (
                    <button
                      key={c}
                      className={`icon-color-dot ${iconColor === c ? 'active' : ''}`}
                      style={{ backgroundColor: swatchColor }}
                      onClick={() => setIconColor(c)}
                      title={isDefault ? 'Default' : c}
                    />
                  )
                })}
              </div>
            </div>
            {renderIcons()}
            {filteredIcons.length === 0 && (
              <div className="panel-empty-state">No icons found matching &ldquo;{searchQuery}&rdquo;</div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default MiroStickersPanel
