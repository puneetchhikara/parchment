import React from 'react'
import type { Editor } from 'tldraw'
import { createShapeId, AssetRecordType } from 'tldraw'
import type { BrandItem } from '../utils/brandfetchData'
import { urlToOfflineDataUrl } from '../utils/offlineAssetManager'

interface BrandLogoGridProps {
  editor: Editor | null
  brands: BrandItem[]
}

export const BrandLogoGrid: React.FC<BrandLogoGridProps> = ({ editor, brands }) => {
  const spawnBrandLogo = (brand: BrandItem) => {
    if (!editor) return
    const vp = editor.getViewportPageBounds()
    const size = 120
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
          name: brand.name,
          src: brand.logoUrl,
          w: 256,
          h: 256,
          mimeType: 'image/png',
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
        source: 'brandfetch',
        originalSrc: brand.logoUrl,
        stillSrc: brand.logoUrl,
      },
    })
    editor.select(shapeId)

    // Save offline so the logo never breaks
    urlToOfflineDataUrl(brand.logoUrl).then((dataUrl) => {
      if (dataUrl && dataUrl.startsWith('data:') && editor) {
        editor.updateAssets([
          {
            id: assetId,
            type: 'image',
            props: { ...editor.getAsset(assetId)?.props, src: dataUrl },
          } as any,
        ])
      }
    })
  }

  return (
    <div className="brands-grid">
      {brands.map((brand) => (
        <div
          key={brand.id}
          className="brand-logo-card"
          draggable={true}
          onDragStart={(e) => {
            const data = JSON.stringify({
              type: 'brand',
              src: brand.logoUrl,
              name: brand.name,
              domain: brand.domain,
              w: 120,
              h: 120,
            })
            e.dataTransfer.setData('application/parchment-tool', data)
            e.dataTransfer.setData('text/plain', brand.logoUrl)
            e.dataTransfer.effectAllowed = 'copy'
          }}
          onClick={() => spawnBrandLogo(brand)}
          title={`${brand.name} (${brand.domain})`}
        >
          <div className="brand-logo-img-wrap">
            <img
              src={brand.logoUrl}
              alt={brand.name}
              loading="lazy"
              draggable={false}
              onError={(e) => {
                const img = e.currentTarget
                if (brand.fallbackUrl && img.dataset.fb !== '1') {
                  img.dataset.fb = '1'
                  img.src = brand.fallbackUrl
                } else {
                  img.style.display = 'none'
                }
              }}
            />
          </div>
          <span className="brand-name-text">{brand.name}</span>
        </div>
      ))}
    </div>
  )
}

export default BrandLogoGrid
