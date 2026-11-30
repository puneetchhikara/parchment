import React, { useState, useEffect, useRef } from 'react'
import type { Editor } from 'tldraw'
import { createShapeId, AssetRecordType } from 'tldraw'
import {
  Search,
  X,
  Camera,
  Film,
  Loader2,
  Building2,
  SlidersHorizontal,
  Maximize2,
  Minimize2,
} from 'lucide-react'
import {
  CURATED_OPEN_PHOTOS,
  CURATED_GIFS,
  type CuratedPhoto,
  type CuratedGif,
} from '../utils/miroStickerData'
import { urlToOfflineDataUrl, getGifStillFrame } from '../utils/offlineAssetManager'
import {
  searchBrands,
  BRAND_CATEGORIES,
  type BrandCategory,
} from '../utils/brandfetchData'
import { BrandLogoGrid } from './BrandLogoGrid'

interface MiroMediaPanelProps {
  editor: Editor | null
  isOpen: boolean
  onClose: () => void
}

type MediaTab = 'all' | 'photos' | 'gifs' | 'logos'
type ActiveMediaTab = 'photos' | 'gifs' | 'logos'
type PhotoSourceFilter = 'all' | 'unsplash' | 'wikimedia' | 'openverse' | 'museum'

const PHOTO_SOURCE_OPTIONS: { id: PhotoSourceFilter; label: string }[] = [
  { id: 'all', label: '🌐 All Sources' },
  { id: 'unsplash', label: '📷 Unsplash Curated' },
  { id: 'wikimedia', label: '🏛️ Wikimedia Commons' },
  { id: 'openverse', label: '🌍 Openverse CC' },
  { id: 'museum', label: '🖼️ Fine Art & Archives' },
]

const GIF_MOOD_CHIPS = [
  { label: 'Trending', query: '' },
  { label: 'Celebrate 🎉', query: 'celebrate' },
  { label: 'Mind Blown 🤯', query: 'mind blown' },
  { label: 'Thumbs Up 👍', query: 'thumbs up' },
  { label: 'Ship It 🚀', query: 'rocket' },
  { label: 'Applause 👏', query: 'applause' },
]

export const MiroMediaPanel: React.FC<MiroMediaPanelProps> = ({
  editor,
  isOpen,
  onClose,
}) => {
  const [activeTab, setActiveTab] = useState<ActiveMediaTab>('photos')
  const [searchQuery, setSearchQuery] = useState('')
  const [photoSource, setPhotoSource] = useState<PhotoSourceFilter>('all')
  const [brandCategory, setBrandCategory] = useState<BrandCategory>('all')
  const [isExpanded, setIsExpanded] = useState(false)
  const [filterOpen, setFilterOpen] = useState(false)
  const [photoResults, setPhotoResults] = useState<CuratedPhoto[]>(CURATED_OPEN_PHOTOS)
  const [gifResults, setGifResults] = useState<CuratedGif[]>(CURATED_GIFS)
  const [isSearchingOnline, setIsSearchingOnline] = useState(false)

  const panelRef = useRef<HTMLDivElement>(null)
  const filterRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const handleOpenTab = (e: Event) => {
      const customEvt = e as CustomEvent<{ tab?: MediaTab }>
      const tab = customEvt.detail?.tab
      if (!tab) return
      setFilterOpen(false)
      if (tab === 'gifs') setActiveTab('gifs')
      else if (tab === 'logos') setActiveTab('logos')
      else setActiveTab('photos')
    }
    window.addEventListener('parchment:open-media-tab', handleOpenTab)
    return () => window.removeEventListener('parchment:open-media-tab', handleOpenTab)
  }, [])

  // Dismiss panel or filter menu on outside click / Escape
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

  // Live online image search (Unsplash / Wikimedia / Openverse / Fine Art & Archives)
  useEffect(() => {
    const trimmed = searchQuery.trim()
    const needsOnlineForSource =
      photoSource === 'wikimedia' || photoSource === 'openverse' || photoSource === 'museum'

    if (!trimmed && !needsOnlineForSource) {
      setPhotoResults(CURATED_OPEN_PHOTOS)
      setIsSearchingOnline(false)
      return
    }

    const q = (trimmed || (photoSource === 'museum' ? 'landscape botanical poster' : 'design architecture nature')).toLowerCase()
    const local = trimmed
      ? CURATED_OPEN_PHOTOS.filter(
          (p) =>
            p.title.toLowerCase().includes(q) ||
            p.category.toLowerCase().includes(q) ||
            (p.tags && p.tags.some((t) => t.includes(q)))
        )
      : CURATED_OPEN_PHOTOS

    if (local.length > 0) {
      setPhotoResults(local)
    }

    let cancelled = false
    const timer = setTimeout(async () => {
      if (cancelled) return
      setIsSearchingOnline(true)
      const fetched: CuratedPhoto[] = []

      const shouldQueryWiki = photoSource === 'all' || photoSource === 'wikimedia'
      const shouldQueryOpenverse = photoSource === 'all' || photoSource === 'openverse'
      const shouldQueryMuseum = photoSource === 'all' || photoSource === 'museum'

      const tasks: Promise<void>[] = []

      // 1. Wikimedia Commons API
      if (shouldQueryWiki) {
        tasks.push(
          fetch(
            `https://commons.wikimedia.org/w/api.php?action=query&generator=search&gsrsearch=${encodeURIComponent(
              q
            )}&gsrnamespace=6&gsrlimit=12&prop=imageinfo&iiprop=url|size|mime&iiurlwidth=400&format=json&origin=*`
          )
            .then(async (wikiRes) => {
              if (!wikiRes.ok) return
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
            })
            .catch(() => {})
        )
      }

      // 2. Openverse API search
      if (shouldQueryOpenverse) {
        tasks.push(
          fetch(`https://api.openverse.org/v1/images/?q=${encodeURIComponent(q)}&page_size=10`)
            .then(async (ovRes) => {
              if (!ovRes.ok) return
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
            })
            .catch(() => {})
        )
      }

      // 3. Cleveland Museum of Art CC0 Open Access API
      if (shouldQueryMuseum) {
        tasks.push(
          fetch(
            `https://openaccess-api.clevelandart.org/api/artworks/?q=${encodeURIComponent(
              q
            )}&has_image=1&cc0=1&limit=10`
          )
            .then(async (cmaRes) => {
              if (!cmaRes.ok) return
              const data = await cmaRes.json()
              if (Array.isArray(data.data)) {
                for (const item of data.data) {
                  const webUrl = item.images?.web?.url
                  if (webUrl && !fetched.some((f) => f.src === webUrl)) {
                    fetched.push({
                      id: `cma_${item.id}`,
                      title: item.title || 'Fine Art Archive',
                      photographer:
                        item.creators?.[0]?.description || 'Cleveland Museum of Art (CC0)',
                      src: webUrl,
                      thumbnail: webUrl,
                      width: Number(item.images?.web?.width) || 900,
                      height: Number(item.images?.web?.height) || 700,
                      category: 'museum',
                      tags: ['museum', 'art', q],
                    })
                  }
                }
              }
            })
            .catch(() => {})
        )

        // 4. Victoria and Albert Museum London Open IIIF API
        tasks.push(
          fetch(
            `https://api.vam.ac.uk/v2/objects/search?q=${encodeURIComponent(
              q
            )}&images_exist=1&page_size=10`
          )
            .then(async (vamRes) => {
              if (!vamRes.ok) return
              const data = await vamRes.json()
              if (Array.isArray(data.records)) {
                for (const rec of data.records) {
                  const baseUrl = rec._images?._iiif_image_base_url
                  if (baseUrl) {
                    const normalizedBase = baseUrl.endsWith('/') ? baseUrl : `${baseUrl}/`
                    const fullUrl = `${normalizedBase}full/!800,800/0/default.jpg`
                    const thumbUrl = `${normalizedBase}full/!400,400/0/default.jpg`
                    if (!fetched.some((f) => f.src === fullUrl)) {
                      fetched.push({
                        id: `vam_${rec.systemNumber}`,
                        title: rec._primaryTitle || rec.objectType || 'V&A Design Archive',
                        photographer: rec._primaryMaker?.name
                          ? `${rec._primaryMaker.name} · V&A London`
                          : 'Victoria and Albert Museum',
                        src: fullUrl,
                        thumbnail: thumbUrl,
                        width: 800,
                        height: 600,
                        category: 'museum',
                        tags: ['museum', 'design', q],
                      })
                    }
                  }
                }
              }
            })
            .catch(() => {})
        )
      }

      await Promise.all(tasks)

      if (!cancelled) {
        if (fetched.length > 0) {
          const map = new Map<string, CuratedPhoto>()
          for (const p of fetched) map.set(p.src, p)
          for (const p of local) map.set(p.src, p)
          setPhotoResults(Array.from(map.values()))
        }
        setIsSearchingOnline(false)
      }
    }, 380)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
  }, [searchQuery, photoSource])

  // Live online GIF search & Trending feed (GIPHY)
  useEffect(() => {
    const trimmed = searchQuery.trim()
    const q = trimmed.toLowerCase()
    const local = trimmed
      ? CURATED_GIFS.filter(
          (g) =>
            g.title.toLowerCase().includes(q) ||
            g.category.toLowerCase().includes(q) ||
            (g.tags && g.tags.some((t) => t.includes(q)))
        )
      : CURATED_GIFS

    setGifResults(local)

    let cancelled = false
    const timer = setTimeout(async () => {
      try {
        const apiKey = 'sXpGFDGZs0Dv1mmNFvYaGUvYwKX0PWIh' // Giphy public demo key
        const endpoint = trimmed
          ? `https://api.giphy.com/v1/gifs/search?api_key=${apiKey}&q=${encodeURIComponent(
              q
            )}&limit=36&rating=g`
          : `https://api.giphy.com/v1/gifs/trending?api_key=${apiKey}&limit=36&rating=g`
        const res = await fetch(endpoint)
        if (res.ok && !cancelled) {
          const data = await res.json()
          if (Array.isArray(data.data) && data.data.length > 0) {
            const online: CuratedGif[] = data.data
              .filter((item: any) => item.images?.fixed_width?.url || item.images?.original?.url)
              .map((item: any) => ({
                id: item.id,
                title: item.title || 'GIF',
                src: item.images?.original?.url || item.images?.downsized_medium?.url,
                thumbnail: item.images?.fixed_width?.url || item.images?.fixed_height_small?.url,
                category: 'giphy',
                tags: ['giphy', q || 'trending'],
              }))
            const map = new Map<string, CuratedGif>()
            for (const g of online) map.set(g.src, g)
            if (!trimmed || local.length > 0) {
              for (const g of local) map.set(g.src, g)
            }
            setGifResults(Array.from(map.values()))
          }
        }
      } catch (err) {
        console.warn('Giphy search error:', err)
      }
    }, trimmed ? 360 : 60)

    return () => {
      cancelled = true
      clearTimeout(timer)
    }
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
  const brandResults = searchBrands(searchQuery, brandCategory)

  const filteredPhotos = photoResults.filter((p) => {
    if (photoSource === 'all') return true
    if (photoSource === 'unsplash') return p.src.includes('unsplash.com') || p.photographer?.toLowerCase().includes('unsplash')
    if (photoSource === 'wikimedia') return p.id.startsWith('wiki_') || p.photographer?.toLowerCase().includes('wikimedia')
    if (photoSource === 'openverse') return p.id.startsWith('ov_') || p.photographer?.toLowerCase().includes('openverse')
    if (photoSource === 'museum') {
      return (
        p.category === 'museum' ||
        p.id.startsWith('cma_') ||
        p.id.startsWith('vam_')
      )
    }
    return true
  })

  const getPhotoSourceBadge = (p: CuratedPhoto) => {
    if (p.src.includes('unsplash.com')) return 'Unsplash'
    if (p.id.startsWith('wiki_') || p.photographer?.toLowerCase().includes('wikimedia')) return 'Wikimedia'
    if (p.id.startsWith('ov_') || p.photographer?.toLowerCase().includes('openverse')) return 'Openverse'
    if (p.id.startsWith('cma_')) return 'Cleveland CC0'
    if (p.id.startsWith('vam_')) return 'V&A Archive'
    if (p.category === 'museum') return 'Museum Archive'
    return 'Public Photo'
  }

  const handleWheelHorizontal = (e: React.WheelEvent<HTMLDivElement>) => {
    if (Math.abs(e.deltaY) > Math.abs(e.deltaX)) {
      e.currentTarget.scrollLeft += e.deltaY
    }
  }

  const hasActiveFilter =
    (activeTab === 'photos' && photoSource !== 'all') ||
    (activeTab === 'gifs' && searchQuery.trim().length > 0) ||
    (activeTab === 'logos' && brandCategory !== 'all')

  return (
    <div
      className={`studio-bottom-tray media-bottom-tray ${isExpanded ? 'is-expanded' : ''}`}
      ref={panelRef}
    >
      {/* Unified Single Header: Tabs | Search + Filter + Close */}
      <div className="tray-header-row">
        <div className="tray-segmented-pills" role="tablist" aria-label="Media Category">
          <button
            type="button"
            className={`tray-pill-btn ${activeTab === 'photos' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('photos')
              setFilterOpen(false)
            }}
          >
            <Camera size={13} />
            <span>Photos</span>
          </button>
          <button
            type="button"
            className={`tray-pill-btn ${activeTab === 'gifs' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('gifs')
              setFilterOpen(false)
            }}
          >
            <Film size={13} />
            <span>GIFs</span>
          </button>
          <button
            type="button"
            className={`tray-pill-btn ${activeTab === 'logos' ? 'active' : ''}`}
            onClick={() => {
              setActiveTab('logos')
              setFilterOpen(false)
            }}
          >
            <Building2 size={13} />
            <span>Brand Logos</span>
          </button>
        </div>

        <div className="tray-header-right">
          <div className="tray-search-box">
            <Search size={14} className="tray-search-icon" />
            <input
              type="text"
              className="tray-search-input"
              placeholder={
                activeTab === 'gifs'
                  ? 'Search GIPHY...'
                  : activeTab === 'logos'
                    ? 'Search brands & tech stacks...'
                    : 'Search photos & museum archives...'
              }
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              autoFocus
            />
            {isSearchingOnline && <Loader2 size={14} className="search-spinner" />}
            {searchQuery && !isSearchingOnline && (
              <button
                type="button"
                className="tray-search-clear"
                onClick={() => setSearchQuery('')}
              >
                <X size={13} />
              </button>
            )}
          </div>

          <div className="tray-filter-wrap" ref={filterRef}>
            <button
              type="button"
              className={`tray-filter-btn ${filterOpen || hasActiveFilter ? 'active' : ''}`}
              onClick={() => setFilterOpen((v) => !v)}
              title={
                activeTab === 'photos'
                  ? 'Filter photo & archive sources'
                  : activeTab === 'gifs'
                    ? 'Filter GIF reactions'
                    : 'Filter brand categories'
              }
            >
              <SlidersHorizontal size={14} />
              {hasActiveFilter && <span className="tray-filter-dot" />}
            </button>

            {filterOpen && (
              <div className="tray-filter-popover" role="menu">
                <div className="tray-filter-popover-title">
                  {activeTab === 'photos'
                    ? 'Photo & Archive Sources'
                    : activeTab === 'gifs'
                      ? 'Reaction Moods'
                      : 'Brand Categories'}
                </div>
                {activeTab === 'photos' &&
                  PHOTO_SOURCE_OPTIONS.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`tray-filter-option ${photoSource === opt.id ? 'active' : ''}`}
                      onClick={() => {
                        setPhotoSource(opt.id)
                        setFilterOpen(false)
                      }}
                    >
                      <span>{opt.label}</span>
                    </button>
                  ))}

                {activeTab === 'gifs' &&
                  GIF_MOOD_CHIPS.map((mood) => {
                    const isActive = searchQuery.toLowerCase().trim() === mood.query
                    return (
                      <button
                        key={mood.label}
                        type="button"
                        className={`tray-filter-option ${isActive ? 'active' : ''}`}
                        onClick={() => {
                          setSearchQuery(mood.query)
                          setFilterOpen(false)
                        }}
                      >
                        {mood.label}
                      </button>
                    )
                  })}

                {activeTab === 'logos' &&
                  BRAND_CATEGORIES.map((cat) => (
                    <button
                      key={cat.id}
                      type="button"
                      className={`tray-filter-option ${brandCategory === cat.id ? 'active' : ''}`}
                      onClick={() => {
                        setBrandCategory(cat.id)
                        setFilterOpen(false)
                      }}
                    >
                      <span>{cat.label}</span>
                    </button>
                  ))}
              </div>
            )}
          </div>

          <button
            type="button"
            className={`tray-filter-btn tray-expand-btn ${isExpanded ? 'active' : ''}`}
            onClick={() => setIsExpanded((v) => !v)}
            title={isExpanded ? 'Collapse tray' : 'Expand tray to browse more'}
          >
            {isExpanded ? <Minimize2 size={14} /> : <Maximize2 size={14} />}
          </button>

          <button type="button" className="tray-close-btn" onClick={onClose} title="Close Media tray (Esc)">
            <X size={16} />
          </button>
        </div>
      </div>

      {/* 2-Row Left-to-Right Horizontal Scrolling Media Area */}
      <div className="tray-hscroll-strip" onWheel={handleWheelHorizontal}>
        {activeTab === 'photos' && (
          <>
            {filteredPhotos.length > 0 ? (
              <div className="tray-photos-hgrid">
                {filteredPhotos.map((photo) => {
                  const badge = getPhotoSourceBadge(photo)
                  return (
                    <div
                      key={photo.id}
                      className="tray-photo-card"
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
                      <span className="tray-media-badge">{badge}</span>
                      <div className="tray-photo-caption">
                        <span>{photo.title}</span>
                      </div>
                    </div>
                  )
                })}
              </div>
            ) : (
              <div className="panel-empty-state">No photos found matching &ldquo;{searchQuery}&rdquo;</div>
            )}
          </>
        )}

        {activeTab === 'gifs' && (
          <>
            {gifResults.length > 0 ? (
              <div className="tray-gifs-hgrid">
                {gifResults.map((gif) => (
                  <div
                    key={gif.id}
                    className="tray-gif-card"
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
                    <span className="tray-media-badge">GIF</span>
                  </div>
                ))}
              </div>
            ) : (
              <div className="panel-empty-state">No GIFs found matching &ldquo;{searchQuery}&rdquo;</div>
            )}
          </>
        )}

        {activeTab === 'logos' && (
          <>
            <BrandLogoGrid editor={editor} brands={brandResults} variant="hscroll" />
            {brandResults.length === 0 && (
              <div className="panel-empty-state">No brands found matching &ldquo;{searchQuery}&rdquo;</div>
            )}
          </>
        )}
      </div>
    </div>
  )
}

export default MiroMediaPanel
