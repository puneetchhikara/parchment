import React from 'react'
import type { Editor } from 'tldraw'
import { createShapeId, AssetRecordType } from 'tldraw'
import {
  getBrandPrimaryUrl,
  buildDdgFallbackUrl,
  type BrandItem,
} from '../utils/brandfetchData'
import { urlToOfflineDataUrl } from '../utils/offlineAssetManager'

interface BrandLogoGridProps {
  editor: Editor | null
  brands: BrandItem[]
  variant?: 'grid' | 'hscroll'
}

export const BrandLogoGrid: React.FC<BrandLogoGridProps> = ({
  editor,
  brands,
  variant = 'grid',
}) => {
  const isDark =
    typeof document !== 'undefined' &&
    (document.documentElement.getAttribute('data-theme') === 'dark' ||
      document.body.classList.contains('dark-theme'))

  const spawnBrandLogo = (brand: BrandItem) => {
    if (!editor) return
    const vp = editor.getViewportPageBounds()
    const size = 120
    const x = vp.minX + vp.width / 2 - size / 2
    const y = vp.minY + vp.height / 2 - size / 2
    const primaryUrl = getBrandPrimaryUrl(brand, isDark)
    const isVector = primaryUrl.includes('cdn.simpleicons.org')

    const assetId = AssetRecordType.createId()
    editor.createAssets([
      {
        id: assetId,
        typeName: 'asset',
        type: 'image',
        meta: {},
        props: {
          name: brand.name,
          src: primaryUrl,
          w: 256,
          h: 256,
          mimeType: isVector ? 'image/svg+xml' : 'image/png',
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
      props: { assetId, w: size, h: size },
      meta: {
        brandName: brand.name,
        brandDomain: brand.domain,
        source: isVector ? 'simpleicons' : 'brandfetch',
        originalSrc: primaryUrl,
        stillSrc: primaryUrl,
      },
    })
    editor.select(shapeId)

    // Save offline so the logo never breaks; fall back to domain favicon if Simple Icons fails
    urlToOfflineDataUrl(primaryUrl).then(async (dataUrl) => {
      if (!editor) return
      let resolved = dataUrl
      if ((!resolved || !resolved.startsWith('data:')) && primaryUrl !== brand.logoUrl) {
        resolved = await urlToOfflineDataUrl(brand.logoUrl)
      }
      if (resolved && resolved.startsWith('data:')) {
        const mimeType = resolved.startsWith('data:image/svg+xml') ? 'image/svg+xml' : 'image/png'
        editor.updateAssets([
          {
            id: assetId,
            type: 'image',
            props: { ...editor.getAsset(assetId)?.props, src: resolved, mimeType },
          } as any,
        ])
      }
    })
  }

  return (
    <div className={variant === 'hscroll' ? 'brands-hgrid' : 'brands-grid'}>
      {brands.map((brand) => {
        const primaryUrl = getBrandPrimaryUrl(brand, isDark)
        return (
          <div
            key={brand.id}
            className="brand-logo-card"
            draggable={true}
            onDragStart={(e) => {
              const data = JSON.stringify({
                type: 'brand',
                src: primaryUrl,
                fallbackSrc: brand.logoUrl,
                name: brand.name,
                domain: brand.domain,
                w: 120,
                h: 120,
              })
              e.dataTransfer.setData('application/parchment-tool', data)
              e.dataTransfer.setData('text/plain', primaryUrl)
              e.dataTransfer.effectAllowed = 'copy'
            }}
            onClick={() => spawnBrandLogo(brand)}
            title={`${brand.name} (${brand.domain})`}
          >
            <div className="brand-logo-img-wrap">
              <img
                src={primaryUrl}
                alt={brand.name}
                loading="lazy"
                draggable={false}
                onError={(e) => {
                  const img = e.currentTarget
                  const step = img.dataset.fbStep || '0'
                  if (step === '0' && img.src !== brand.logoUrl) {
                    img.dataset.fbStep = '1'
                    img.src = brand.logoUrl
                  } else if (step !== '2' && brand.fallbackUrl) {
                    img.dataset.fbStep = '2'
                    img.src = brand.fallbackUrl
                  } else if (step !== '3') {
                    img.dataset.fbStep = '3'
                    img.src = buildDdgFallbackUrl(brand.domain)
                  } else {
                    img.style.display = 'none'
                  }
                }}
              />
            </div>
            <span className="brand-name-text">{brand.name}</span>
          </div>
        )
      })}
    </div>
  )
}

export default BrandLogoGrid
