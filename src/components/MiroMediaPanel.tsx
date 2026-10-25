import React, { useState, useEffect, useRef } from 'react'
import type { Editor } from 'tldraw'
import { createShapeId, AssetRecordType } from 'tldraw'
import {
  Search,
  X,
  Camera,
  Film,
  Loader2,
  LayoutGrid,
  Building2,
} from 'lucide-react'
import {
  CURATED_OPEN_PHOTOS,
  CURATED_GIFS,
  type CuratedPhoto,
  type CuratedGif,
} from '../utils/miroStickerData'
import { urlToOfflineDataUrl, getGifStillFrame } from '../utils/offlineAssetManager'
import { searchBrands } from '../utils/brandfetchData'
import { BrandLogoGrid } from './BrandLogoGrid'

interface MiroMediaPanelProps {
  editor: Editor | null
  isOpen: boolean
  onClose: () => void
}

type MediaTab = 'all' | 'photos' | 'gifs' | 'logos'
type PhotoSourceFilter = 'all' | 'unsplash' | 'wikimedia' | 'openverse'

export const MiroMediaPanel: React.FC<MiroMediaPanelProps> = ({
  editor,
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<MediaTab>('all')
  const [searchQuery, setSearchQuery] = useState('')
  const [photoSource, setPhotoSource] = useState<PhotoSourceFilter>('all')
  const [photoResults, setPhotoResults] = useState<CuratedPhoto[]>(CURATED_OPEN_PHOTOS)
  const [gifResults, setGifResults] = useState<CuratedGif[]>(CURATED_GIFS)
  const [isSearchingOnline, setIsSearchingOnline] = useState(false)

  const panelRef = useRef<HTMLDivElement>(null)

  // Live online image search (Unsplash / Wikimedia / Openverse)
  useEffect(() => {
    if (!searchQuery.trim()) {
      setPhotoResults(CURATED_OPEN_PHOTOS)
      return
    }

    const q = searchQuery.toLowerCase().trim()
    const local = CURATED_OPEN_PHOTOS.filter(
      (p) =>
        p.title.toLowerCase().includes(q) ||
        p.category.toLowerCase().includes(q) ||
        (p.tags && p.tags.some((t) => t.includes(q)))
    )

    if (local.length > 0) {
      setPhotoResults(local)
    }

    const timer = setTimeout(async () => {
      setIsSearchingOnline(true)
      const fetched: CuratedPhoto[] = []

      // 1. Wikimedia Commons API
      try {
        const wikiRes = await fetch(
          `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
            q
          )}&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=400&format=json&origin=*`
        )
        if (wikiRes.ok) {
          const data = await wikiRes.json()
          const pages = data.query?.pages || {}
          for (const key of Object.keys(pages)) {
            const info = pages[key]?.imageinfo?.[0]
            if (info?.url) {
              const isImg =
                (info.mime && info.mime.startsWith('image/')) ||
                /\.(jpe?g|png|webp)($|\?)/i.test(info.url)
              if (isImg && info.mime !== 'image/tiff' && info.mime !== 'image/svg+xml') {
                fetched.push({
                  id: `wiki_${key}`,
                  title:
                    pages[key].title?.replace(/^File:/, '').replace(/\.[^.]+$/, '') || 'Photo',
                  photographer: 'Wikimedia Commons',
                  src: info.url,
                  thumbnail: info.thumburl || info.url,
                  width: info.width || 800,
                  height: info.height || 600,
                  category: 'wikimedia',
                  tags: ['wikimedia', q],
                })
              }
            }
          }
        }
      } catch (err) {
        console.warn('Wikimedia search error:', err)
      }

      // 2. Openverse API search
      try {
        const ovRes = await fetch(
          `https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=10`
        )
        if (ovRes.ok) {
          const data = await ovRes.json()
          if (Array.isArray(data.results)) {
            for (const item of data.results) {
              if (item.url && !fetched.some((f) => f.src === item.url)) {
                fetched.push({
                  id: `ov_${item.id}`,
                  title: item.title || 'Creative Commons Photo',
                  photographer: item.creator || 'Openverse',
                  src: item.url,
                  thumbnail: item.thumbnail || item.url,
                  width: item.width || 800,
                  height: item.height || 600,
                  category: 'openverse',
                  tags: ['openverse', q],
                })
              }
            }
          }
        }
      } catch (err) {
        console.warn('Openverse search error:', err)
      }

      if (fetched.length > 0) {
        // Merge with local matches
        const map = new Map<string, CuratedPhoto>()
        for (const p of fetched) map.set(p.src, p)
        for (const p of local) map.set(p.src, p)
        setPhotoResults(Array.from(map.values()))
      }
      setIsSearchingOnline(false)
    }, 450)

    return () => clearTimeout(timer)
  }, [searchQuery])

  // Live online GIF search (GIPHY)
  useEffect(() => {
    if (!searchQuery.trim()) {
      setGifResults(CURATED_GIFS)
      return
    }

    const q = searchQuery.toLowerCase().trim()
    const local = CURATED_GIFS.filter(
      (g) =>
        g.title.toLowerCase().includes(q) ||
        g.category.toLowerCase().includes(q) ||
        (g.tags && g.tags.some((t) => t.includes(q)))
    )

    if (local.length > 0) {
      setGifResults(local)
    }

    const timer = setTimeout(async () => {
      try {
        const apiKey = 'sXpGFDGZs0Dv1mmNFvYaGUvYwKX0PWIh' // Giphy public demo key
        const res = await fetch(
          `https://api.giphy.com/v1/gifs/search?api_key=${apiKey}&q=${encodeURIComponent(
            q
          )}&limit=16&rating=g`
        )
        if (res.ok) {
          const data = await res.json()
          if (Array.isArray(data.data) && data.data.length > 0) {
            const online: CuratedGif[] = data.data.map((item: any) => ({
              id: item.id,
              title: item.title || 'GIF',
              src: item.images?.original?.url || item.images?.downsized_medium?.url,
              thumbnail: item.images?.fixed_width?.url || item.images?.fixed_height_small?.url,
              category: 'giphy',
              tags: ['giphy', q],
            }))
            const map = new Map<string, CuratedGif>()
            for (const g of online) map.set(g.src, g)
            for (const g of local) map.set(g.src, g)
            setGifResults(Array.from(map.values()))
          }
        }
      } catch (err) {
        console.warn('Giphy search error:', err)
      }
    }, 400)

    return () => clearTimeout(timer)
  }, [searchQuery])

  if (!isOpen) return null

  // Spawn Photo on Canvas
  const spawnPhoto = (photo: CuratedPhoto) => {
    if (!editor) return
    const vp = editor.getViewportPageBounds()
    const w = 400
    const h = Math.round((400 / (photo.width || 800)) * (photo.height || 600)) || 280
    const x = vp.minX + vp.width / 2 - w / 2
    const y = vp.minY + vp.height / 2 - h / 2

    const assetId = AssetRecordType.createId()
    editor.createAssets([
      {
        id: assetId,
        typeName: 'asset',
        type: 'image',
        meta: {},
        props: {
          name: photo.title,
          src: photo.src,
          w,
          h,
          mimeType: 'image/jpeg',
          isAnimated: false,
        },
      },
    ])

    const shapeId = createShapeId()
    editor.createShape({
      id: shapeId,
      type: 'image',
      x,
      y,
      props: {
        assetId,
        w,
        h,
      },
      meta: {
        isGif: false,
        isPlaying: true,
        photoTitle: photo.title,
        originalSrc: photo.src,
        stillSrc: photo.thumbnail || photo.src,
      },
    })
    editor.select(shapeId)

    // Convert to offline data URL in background so board is 100% offline
    urlToOfflineDataUrl(photo.src).then((dataUrl) => {
      if (dataUrl && dataUrl.startsWith('data:') && editor) {
        editor.updateAssets([
          {
            id: assetId,
            type: 'image',
            props: {
              ...editor.getAsset(assetId)?.props,
              src: dataUrl,
            },
          },
        ])
      }
    })
  }

  // Spawn GIF on Canvas
  const spawnGif = (gif: CuratedGif) => {
    if (!editor) return
    const vp = editor.getViewportPageBounds()
    const w = 320
    const h = 240
    const x = vp.minX + vp.width / 2 - w / 2
    const y = vp.minY + vp.height / 2 - h / 2

    const assetId = AssetRecordType.createId()
    editor.createAssets([
      {
        id: assetId,
        typeName: 'asset',
        type: 'image',
        meta: {},
        props: {
          name: gif.title,
          src: gif.src,
          w,
          h,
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
      props: {
        assetId,
        w,
        h,
      },
      meta: {
        isGif: true,
        isPlaying: true,
        gifTitle: gif.title,
        gifSource: 'giphy',
        originalSrc: gif.src,
        stillSrc: gif.thumbnail || gif.src,
      },
    })
    editor.select(shapeId)

    // Download GIF to offline data URL and precompute frame-0 still frame for play/pause
    urlToOfflineDataUrl(gif.src).then(async (dataUrl) => {
      if (!editor) return
      const isOfflineGif = dataUrl && dataUrl.startsWith('data:image/gif')
      const srcToUse = isOfflineGif ? dataUrl : gif.src

      if (isOfflineGif) {
        editor.updateAssets([
          {
            id: assetId,
            type: 'image',
            props: {
              ...editor.getAsset(assetId)?.props,
              src: dataUrl,
            },
          },
        ])
      }
      const stillSrc = await getGifStillFrame(gif.src)
      editor.updateShape({
        id: shapeId,
        type: 'image',
        meta: {
          ...editor.getShape(shapeId)?.meta,
          stillSrc: stillSrc || gif.thumbnail || gif.src,
          originalSrc: srcToUse,
          isGif: true,
          isPlaying: true,
        },
      })
    })
  }

  // Filter photos by source if selected
  const brandResults = searchBrands(searchQuery)

  const filteredPhotos = photoResults.filter((p) => {
    if (photoSource === 'all') return true
    if (photoSource === 'unsplash') return p.src.includes('unsplash.com') || p.photographer?.toLowerCase().includes('unsplash')
    if (photoSource === 'wikimedia') return p.id.startsWith('wiki_') || p.photographer?.toLowerCase().includes('wikimedia')
    if (photoSource === 'openverse') return p.id.startsWith('ov_') || p.photographer?.toLowerCase().includes('openverse')
    return true
  })

  const getPhotoSourceBadge = (p: CuratedPhoto) => {
    if (p.src.includes('unsplash.com')) return 'Unsplash'
    if (p.id.startsWith('wiki_') || p.photographer?.toLowerCase().includes('wikimedia')) return 'Wikimedia'
    if (p.id.startsWith('ov_') || p.photographer?.toLowerCase().includes('openverse')) return 'Openverse'
    return 'Public Photo'
  }

  return (
    <div className="miro-stickers-panel miro-media-panel" ref={panelRef}>
      {/* Header */}
      <div className="panel-header">
        <div className="panel-title-wrap">
          <Camera size={19} className="panel-icon-accent" />
          <span className="panel-title-text">Photos, GIFs & Logos</span>
        </div>
        <button className="panel-close-btn" onClick={onClose} title="Close panel">
          <X size={18} />
        </button>
      </div>

      {/* Search Input */}
      <div className="panel-search-box">
        <Search size={16} className="search-icon" />
        <input
          type="text"
          className="search-input"
          placeholder="Search photos, GIFs and brand logos..."
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          autoFocus
        />
        {isSearchingOnline && <Loader2 size={15} className="search-spinner" />}
        {searchQuery && !isSearchingOnline && (
          <button className="search-clear-btn" onClick={() => setSearchQuery('')}>
            <X size={14} />
          </button>
        )}
      </div>

      {/* Main Tabs: All, Photos, GIFs */}
      <div className="panel-nav-tabs">
        <button
          className={`nav-tab-btn ${activeTab === 'all' ? 'active' : ''}`}
          onClick={() => setActiveTab('all')}
        >
          <LayoutGrid size={14} />
          <span>All</span>
        </button>
        <button
          className={`nav-tab-btn ${activeTab === 'photos' ? 'active' : ''}`}
          onClick={() => setActiveTab('photos')}
        >
          <Camera size={14} />
          <span>Photos</span>
        </button>
        <button
          className={`nav-tab-btn ${activeTab === 'gifs' ? 'active' : ''}`}
          onClick={() => setActiveTab('gifs')}
        >
          <Film size={14} />
          <span>GIFs</span>
        </button>
        <button className={`nav-tab-btn ${activeTab === 'logos' ? 'active' : ''}`} onClick={() => setActiveTab('logos')}>
          <Building2 size={14} />
          <span>Logos</span>
        </button>
      </div>

      {/* Sub-pills when in Photos tab */}
      {activeTab === 'photos' && (
        <div className="source-filter-pills">
          <button
            className={`source-pill ${photoSource === 'all' ? 'active' : ''}`}
            onClick={() => setPhotoSource('all')}
          >
            All Sources
          </button>
          <button
            className={`source-pill ${photoSource === 'unsplash' ? 'active' : ''}`}
            onClick={() => setPhotoSource('unsplash')}
          >
            Unsplash
          </button>
          <button
            className={`source-pill ${photoSource === 'wikimedia' ? 'active' : ''}`}
            onClick={() => setPhotoSource('wikimedia')}
          >
            Wikimedia
          </button>
          <button
            className={`source-pill ${photoSource === 'openverse' ? 'active' : ''}`}
            onClick={() => setPhotoSource('openverse')}
          >
            Openverse
          </button>
        </div>
      )}

      {/* Scrollable Content Body */}
      <div className="panel-content-body">
        {/* ALL TAB */}
        {activeTab === 'all' && (
          <div className="tab-pane-content">
            {/* Photos Preview Section */}
            {filteredPhotos.length > 0 && (
              <div className="all-section">
                <div className="section-header">
                  <span className="section-title">Free Photos ({filteredPhotos.length})</span>
                  <button className="show-all-btn" onClick={() => setActiveTab('photos')}>
                    Show all
                  </button>
                </div>
                <div className="photos-masonry-grid">
                  {filteredPhotos.slice(0, 6).map((photo) => {
                    const badge = getPhotoSourceBadge(photo)
                    return (
                      <div
                        key={photo.id}
                        className="photo-card"
                        draggable={true}
                        onDragStart={(e) => {
                          const data = JSON.stringify({
                            type: 'image',
                            src: photo.src,
                            thumbnail: photo.thumbnail,
                            w: 400,
                            h: Math.round((400 / (photo.width || 800)) * (photo.height || 600)) || 280,
                            name: photo.title,
                          })
                          e.dataTransfer.setData('application/parchment-tool', data)
                          e.dataTransfer.setData('text/plain', photo.src)
                          e.dataTransfer.effectAllowed = 'copy'
                        }}
                        onClick={() => spawnPhoto(photo)}
                        title={`${photo.title} by ${photo.photographer}`}
                      >
                        <img
                          src={photo.thumbnail}
                          alt={photo.title}
                          loading="lazy"
                          draggable={false}
                          style={{ pointerEvents: 'none', userSelect: 'none' }}
                        />
                        <div className="photo-source-badge">{badge}</div>
                        <div className="photo-overlay">
                          <span className="photo-title-text">{photo.title}</span>
                        </div>
                      </div>
                    )
                  })}
                </div>
              </div>
            )}

            {/* Brand Logos Preview Section */}
            {brandResults.length > 0 && (
              <div className="all-section">
                <div className="section-header">
                  <span className="section-title">Brand Logos ({brandResults.length})</span>
                  <button className="show-all-btn" onClick={() => setActiveTab('logos')}>
                    Show all
                  </button>
                </div>
                <BrandLogoGrid editor={editor} brands={brandResults.slice(0, 6)} />
              </div>
            )}

            {/* GIFs Preview Section */}
            {gifResults.length > 0 && (
              <div className="all-section">
                <div className="section-header">
                  <span className="section-title">Animated GIFs ({gifResults.length})</span>
                  <button className="show-all-btn" onClick={() => setActiveTab('gifs')}>
                    Show all
                  </button>
                </div>
                <div className="gifs-masonry-grid">
                  {gifResults.slice(0, 6).map((gif) => (
                    <div
                      key={gif.id}
                      className="gif-card"
                      draggable={true}
                      onDragStart={(e) => {
                        const data = JSON.stringify({
                          type: 'gif',
                          src: gif.src,
                          thumbnail: gif.thumbnail,
                          w: 320,
                          h: 240,
                          name: gif.title,
                        })
                        e.dataTransfer.setData('application/parchment-tool', data)
                        e.dataTransfer.setData('text/plain', gif.src)
                        e.dataTransfer.effectAllowed = 'copy'
                      }}
                      onClick={() => spawnGif(gif)}
                      title={gif.title}
                    >
                      <img
                        src={gif.thumbnail}
                        alt={gif.title}
                        loading="lazy"
                        draggable={false}
                        style={{ pointerEvents: 'none', userSelect: 'none' }}
                      />
                      <span className="gif-source-badge">GIPHY</span>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* PHOTOS TAB */}
        {activeTab === 'photos' && (
          <div className="tab-pane-content">
            <div className="photos-masonry-grid">
              {filteredPhotos.map((photo) => {
                const badge = getPhotoSourceBadge(photo)
                return (
                  <div
                    key={photo.id}
                    className="photo-card"
                    draggable={true}
                    onDragStart={(e) => {
                      const data = JSON.stringify({
                        type: 'image',
                        src: photo.src,
                        thumbnail: photo.thumbnail,
                        w: 400,
                        h: Math.round((400 / (photo.width || 800)) * (photo.height || 600)) || 280,
                        name: photo.title,
                      })
                      e.dataTransfer.setData('application/parchment-tool', data)
                      e.dataTransfer.setData('text/plain', photo.src)
                      e.dataTransfer.effectAllowed = 'copy'
                    }}
                    onClick={() => spawnPhoto(photo)}
                    title={`${photo.title} by ${photo.photographer}`}
                  >
                    <img
                      src={photo.thumbnail}
                      alt={photo.title}
                      loading="lazy"
                      draggable={false}
                      style={{ pointerEvents: 'none', userSelect: 'none' }}
                    />
                    <div className="photo-source-badge">{badge}</div>
                    <div className="photo-overlay">
                      <span className="photo-title-text">{photo.title}</span>
                    </div>
                  </div>
                )
              })}
            </div>
            {filteredPhotos.length === 0 && (
              <div className="panel-empty-state">No photos found matching &ldquo;{searchQuery}&rdquo;</div>
            )}
          </div>
        )}

        {/* LOGOS TAB */}
        {activeTab === 'logos' && (
          <div className="tab-pane-content">
            <BrandLogoGrid editor={editor} brands={brandResults} />
            {brandResults.length === 0 && (
              <div className="panel-empty-state">No brands found matching &ldquo;{searchQuery}&rdquo;</div>
            )}
          </div>
        )}

        {/* GIFS TAB */}
        {activeTab === 'gifs' && (
          <div className="tab-pane-content">
            <div className="gifs-masonry-grid">
              {gifResults.map((gif) => (
                <div
                  key={gif.id}
                  className="gif-card"
                  draggable={true}
                  onDragStart={(e) => {
                    const data = JSON.stringify({
                      type: 'gif',
                      src: gif.src,
                      thumbnail: gif.thumbnail,
                      w: 320,
                      h: 240,
                      name: gif.title,
                    })
                    e.dataTransfer.setData('application/parchment-tool', data)
                    e.dataTransfer.setData('text/plain', gif.src)
                    e.dataTransfer.effectAllowed = 'copy'
                  }}
                  onClick={() => spawnGif(gif)}
                  title={gif.title}
                >
                  <img
                    src={gif.thumbnail}
                    alt={gif.title}
                    loading="lazy"
                    draggable={false}
                    style={{ pointerEvents: 'none', userSelect: 'none' }}
                  />
                  <span className="gif-source-badge">GIPHY</span>
                </div>
              ))}
            </div>
            {gifResults.length === 0 && (
              <div className="panel-empty-state">No GIFs found matching &ldquo;{searchQuery}&rdquo;</div>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default MiroMediaPanel
