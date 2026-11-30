import React from 'react'
import {
  NoteShapeUtil,
  BookmarkShapeUtil,
  ImageShapeUtil,
  ArrowShapeUtil,
  FrameShapeUtil,
  type TLNoteShape,
  type TLBookmarkShape,
  type TLImageShape,
  type TLArrowShape,
  type TLFrameShape,
  type TLResizeInfo,
  HTMLContainer,
  Rectangle2d,
  Group2d,
  CubicBezier2d,
  Vec,
  SVGContainer,
} from 'tldraw'
import { resizeBox, resizeScaled } from '@tldraw/editor'

/**
 * Custom NoteShapeUtil for Parchment:
 * 1. Resizable sticky notes with scale support.
 * 2. 1x (Square: 200px) and 2x (Wide Rectangle: 380px) aspect ratios.
 * 3. Horizontal drag on left/right edges snaps between 1x and 2x.
 * 4. Corner drag scales note in proportion.
 * 5. Removes default clone handles that spawn unwanted post-its.
 */
export class ParchmentNoteShapeUtil extends NoteShapeUtil {
  static override type = 'note' as const

  constructor(editor: any) {
    super(editor)
    this.options = {
      ...this.options,
      resizeMode: 'scale' as const,
    }
  }

  override canResize = () => true
  override hideResizeHandles = () => false
  override getHandles = () => []
  override isAspectRatioLocked = () => false

  override getGeometry(shape: TLNoteShape) {
    const is2x = (shape.meta as any)?.aspect === '2x'
    const scale = shape.props.scale ?? 1
    const baseW = is2x ? 380 : 200
    const nw = baseW * scale

    // Clamp growY to avoid runaway note heights (max 400px above base 200px)
    const clampedGrowY = Math.min(Math.max(shape.props.growY || 0, 0), 400)
    const nh = (200 + clampedGrowY) * scale
    return new Group2d({
      children: [
        new Rectangle2d({
          width: nw,
          height: nh,
          isFilled: true,
        }),
      ],
    })
  }

  override indicator(shape: TLNoteShape) {
    const is2x = (shape.meta as any)?.aspect === '2x'
    const scale = shape.props.scale ?? 1
    const baseW = is2x ? 380 : 200
    const nw = baseW * scale
    const clampedGrowY = Math.min(Math.max(shape.props.growY || 0, 0), 400)
    const nh = (200 + clampedGrowY) * scale

    return React.createElement('rect', {
      rx: scale,
      width: nw,
      height: nh,
    })
  }

  override component(shape: TLNoteShape) {
    const is2x = (shape.meta as any)?.aspect === '2x'
    const scale = shape.props.scale ?? 1
    const element = super.component(shape)

    const baseW = is2x ? 380 : 200
    const nw = baseW * scale
    const clampedGrowY = Math.min(Math.max(shape.props.growY || 0, 0), 400)
    const nh = (200 + clampedGrowY) * scale
    const customBg = (shape.meta as any)?.fillColor || (shape.meta as any)?.bg
    const customTextColor = (shape.meta as any)?.textColor
    const customFontFamily = (shape.meta as any)?.fontFamily || "'Inter', sans-serif"
    const notePadding = `${Math.max(8, Math.round(16 * scale))}px`

    if (React.isValidElement(element)) {
      const children = React.Children.map((element.props as any)?.children, (child) => {
        if (React.isValidElement(child) && (child.props as any)?.className === 'tl-note__container') {
          return React.cloneElement(child, {
            style: {
              ...(child.props as any)?.style,
              width: nw,
              height: nh,
              maxHeight: nh,
              padding: notePadding,
              fontFamily: customFontFamily,
              overflow: 'hidden',
              ...(customBg && customBg !== 'transparent' ? {
                backgroundColor: customBg,
                background: customBg,
              } : {}),
              ...(customTextColor ? {
                color: customTextColor,
                '--color-text': customTextColor,
              } : {}),
            },
          } as any)
        }
        return child
      })
      return React.cloneElement(element, {} as any, ...children)
    }

    return element
  }

  override onResize(shape: TLNoteShape, info: TLResizeInfo<TLNoteShape>) {
    const { handle, scaleX } = info
    const is2x = (shape.meta as any)?.aspect === '2x'

    // Dragging from left or right edge: snap between 1x and 2x
    if (handle === 'left' || handle === 'right') {
      if (!is2x && (scaleX > 1.06 || scaleX < -1.06)) {
        // Expand from 1x (200px) to 2x (380px, +180px difference)
        const newX = handle === 'left' ? shape.x - 180 * (shape.props.scale ?? 1) : shape.x
        return {
          x: newX,
          y: shape.y,
          props: {
            scale: shape.props.scale ?? 1,
          },
          meta: {
            ...shape.meta,
            aspect: '2x',
          },
        } as any
      }
      if (is2x && (scaleX < 0.94 && scaleX > -0.94)) {
        // Shrink from 2x (380px) to 1x (200px, -180px difference)
        const newX = handle === 'left' ? shape.x + 180 * (shape.props.scale ?? 1) : shape.x
        return {
          x: newX,
          y: shape.y,
          props: {
            scale: shape.props.scale ?? 1,
          },
          meta: {
            ...shape.meta,
            aspect: '1x',
          },
        } as any
      }
      return undefined
    }

    // Proportional content scaling (Miro-style): scaling adjusts note dimensions via scale
    return resizeScaled(shape, info)
  }
}

/**
 * Custom BookmarkShapeUtil for Parchment:
 * 1. Miro-exact portrait format: prominent preview thumbnail on top (52%) and metadata below (48%).
 * 2. Strict proportional scaling: all typography, paddings, icons, and border radiuses
 *    scale linearly with card dimensions matching Miro's exact proportions (aspect ratio ~0.782).
 * 3. Preserves custom dimensions without tldraw resets.
 * 4. Aspect-ratio locked corner resizing.
 */
export class ParchmentBookmarkShapeUtil extends BookmarkShapeUtil {
  static override type = 'bookmark' as const

  override canResize = () => true
  override isAspectRatioLocked = () => true
  override hideSelectionBoundsFg = () => false

  override getDefaultProps(): TLBookmarkShape['props'] {
    return {
      url: '',
      w: 340,
      h: 300,
      assetId: null,
    }
  }

  override onBeforeCreate(next: TLBookmarkShape) {
    const w = next.props.w || 340
    const h = next.props.h || Math.round(w * 0.88)
    return {
      ...next,
      props: {
        ...next.props,
        w,
        h,
      },
    }
  }

  override onBeforeUpdate(prev: TLBookmarkShape, shape: TLBookmarkShape) {
    const prevW = shape.props.w || prev.props.w || 340
    const prevH = shape.props.h || prev.props.h || Math.round(prevW * 0.88)
    return {
      ...shape,
      props: {
        ...shape.props,
        w: prevW,
        h: prevH,
      },
    }
  }

  override onResize(shape: TLBookmarkShape, info: TLResizeInfo<TLBookmarkShape>) {
    return resizeBox(shape, info)
  }

  override indicator(shape: TLBookmarkShape) {
    const rx = 14
    return React.createElement('rect', {
      width: shape.props.w,
      height: shape.props.h,
      rx,
      ry: rx,
    })
  }

  override component(shape: TLBookmarkShape) {
    try {
      const asset = shape.props.assetId ? this.editor.getAsset(shape.props.assetId) : null
      const meta = (shape.meta || {}) as Record<string, any>
      const w = Math.max(120, shape.props.w || 330)
      const h = Math.max(100, shape.props.h || Math.round(w / 0.782))

      // Scale reference: Miro base card width 330px
      const scale = Math.max(0.35, w / 330)

      const url = shape.props.url || asset?.props?.src || ''
      let domain = ''
      try {
        if (url) {
          domain = new URL(url).hostname.replace(/^www\./, '')
        }
      } catch {
        domain = url || 'web'
      }

      const isPdf =
        url.toLowerCase().includes('.pdf') ||
        (asset?.props as any)?.mimeType === 'application/pdf' ||
        url.toLowerCase().endsWith('.pdf')

      if (isPdf && (!domain || domain === 'web')) {
        domain = 'pdf document'
      }

      const isVideo =
        Boolean(meta.isVideo) ||
        domain.includes('youtube.com') ||
        domain.includes('youtu.be') ||
        domain.includes('vimeo.com')

      const rawTitle =
        (asset?.props as any)?.title ||
        meta.title ||
        (isPdf ? decodeURIComponent(url.split('/').pop()?.replace(/[?#].*$/, '') || 'Document.pdf') : domain || 'Web Link')
      const title = rawTitle
      const rawDescription = (asset?.props as any)?.description || meta.description || ''
      const isBoilerplateDesc =
        /watch video on youtube/i.test(rawDescription) ||
        /high definition playback/i.test(rawDescription)
      const description = isBoilerplateDesc ? '' : rawDescription
      const imageUrl = (asset?.props as any)?.image || meta.image || meta.previewUrl || ''
      const faviconUrl =
        (asset?.props as any)?.favicon ||
        meta.favicon ||
        (domain && !isPdf ? `https://www.google.com/s2/favicons?domain=${domain}&sz=64` : '')

      // Compact mode detection matching Miro UX Pattern Library
      const isCompact = meta.isCompact === true || (h < 180 && !imageUrl) || (h / w < 0.65 && !imageUrl)

      // Editorial Warm Paper Card proportions
      const borderRadius = 14
      const framePad = Math.max(6, Math.round(9 * scale))
      const innerRadius = Math.max(6, Math.round(10 * scale))
      const padX = Math.max(11, Math.round(14 * scale))
      const padY = Math.max(9, Math.round(11 * scale))
      const gap = Math.max(3, Math.round(5 * scale))
      const domainFontSize = Math.max(9.5, Math.round(11.5 * scale))
      const faviconSize = Math.max(12, Math.round(14 * scale))
      const titleFontSize = Math.max(12.5, Math.round(15 * scale))
      const descFontSize = Math.max(10, Math.round(12.5 * scale))
      const linkBtnSize = Math.max(22, Math.round(26 * scale))
      const linkBtnIconSize = Math.max(11, Math.round(13 * scale))
      const linkBtnOffset = Math.max(7, Math.round(9 * scale))
      const logoSize = Math.max(40, Math.round(w * 0.22))

      // Render Compact Link Card (Format B: Miro UX Pattern Library style)
      if (isCompact) {
        return React.createElement(
          HTMLContainer,
          {
            id: shape.id,
            style: {
              width: w,
              height: h,
              pointerEvents: 'all',
              overflow: 'visible',
              borderRadius: `${borderRadius}px`,
            },
          },
          React.createElement(
            'div',
            {
              className: 'parchment-bookmark-container is-compact tl-bookmark__container',
              style: {
                width: '100%',
                height: '100%',
                borderRadius: `${borderRadius}px`,
                border: '1px solid rgba(0, 0, 0, 0.08)',
                boxShadow: '0 10px 25px -4px rgba(26, 24, 21, 0.12), 0 3px 8px -2px rgba(26, 24, 21, 0.06), 0 0 0 1px rgba(26, 24, 21, 0.04)',
                backgroundColor: '#ffffff',
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'center',
                padding: `${padY}px ${padX}px`,
                gap: `${gap}px`,
                overflow: 'hidden',
                position: 'relative',
                userSelect: 'none',
                boxSizing: 'border-box',
              },
              onDoubleClick: () => {
                if (url) window.open(url, '_blank', 'noopener,noreferrer')
              },
            },
            // Favicon + Domain row (lowercase)
            React.createElement(
              'div',
              {
                className: 'parchment-bookmark-domain-row tl-bookmark__link',
                style: {
                  display: 'flex',
                  alignItems: 'center',
                  gap: `${Math.max(4, Math.round(6 * scale))}px`,
                  fontSize: `${domainFontSize}px`,
                  color: '#656d78',
                  fontWeight: 500,
                  textTransform: 'none',
                  lineHeight: 1,
                },
              },
              Boolean(faviconUrl)
                ? React.createElement('img', {
                    src: faviconUrl,
                    alt: '',
                    style: {
                      width: `${faviconSize}px`,
                      height: `${faviconSize}px`,
                      borderRadius: `${Math.max(2, Math.round(3 * scale))}px`,
                      objectFit: 'contain',
                    },
                    onError: (e: any) => {
                      e.currentTarget.style.display = 'none'
                    },
                  })
                : null,
              React.createElement('span', { style: { overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' } }, domain.toLowerCase())
            ),
            // Clean bold title
            React.createElement(
              'h2',
              {
                className: 'parchment-bookmark-title tl-bookmark__heading',
                style: {
                  margin: 0,
                  padding: 0,
                  paddingBottom: `${Math.max(2, Math.round(3 * scale))}px`,
                  fontSize: `${titleFontSize}px`,
                  fontWeight: 700,
                  lineHeight: 1.44,
                  color: '#1a1a1a',
                  overflow: 'hidden',
                  display: '-webkit-box',
                  WebkitBoxOrient: 'vertical',
                  WebkitLineClamp: 2,
                  lineClamp: 2,
                  textOverflow: 'ellipsis',
                  wordBreak: 'break-word',
                  overflowWrap: 'break-word',
                },
              },
              title
            ),
            // External hyperlink button
            Boolean(url)
              ? React.createElement(
                  'button',
                  {
                    className: 'tl-hyperlink-button',
                    title: 'Open link in new tab',
                    style: {
                      position: 'absolute',
                      top: `${linkBtnOffset}px`,
                      right: `${linkBtnOffset}px`,
                      width: `${linkBtnSize}px`,
                      height: `${linkBtnSize}px`,
                      borderRadius: `${Math.max(6, Math.round(8 * scale))}px`,
                      background: 'rgba(255, 255, 255, 0.92)',
                      backdropFilter: 'blur(8px)',
                      WebkitBackdropFilter: 'blur(8px)',
                      border: '1px solid rgba(0, 0, 0, 0.08)',
                      boxShadow: '0 2px 6px rgba(0, 0, 0, 0.08)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      zIndex: 10,
                      padding: 0,
                      pointerEvents: 'all',
                    },
                    onClick: (e: React.MouseEvent) => {
                      e.stopPropagation()
                      window.open(url, '_blank', 'noopener,noreferrer')
                    },
                    onPointerDown: (e: React.PointerEvent) => {
                      e.stopPropagation()
                    },
                  },
                  React.createElement(
                    'svg',
                    {
                      width: linkBtnIconSize,
                      height: linkBtnIconSize,
                      viewBox: '0 0 24 24',
                      fill: 'none',
                      stroke: '#1a1a1a',
                      strokeWidth: '2.2',
                      strokeLinecap: 'round',
                      strokeLinejoin: 'round',
                    },
                    React.createElement('path', { d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' }),
                    React.createElement('polyline', { points: '15 3 21 3 21 9' }),
                    React.createElement('line', { x1: '10', y1: '14', x2: '21', y2: '3' })
                  )
                )
              : null
          )
        )
      }

      // Render Full Miro Link Card (Format A: Portrait with top 48% preview & bottom 52% copy)
      const isMiroDomain = domain.includes('miro.com')
      const isFigmaDomain = domain.includes('figma.com')
      const isAppleDomain = domain.includes('apple.com')

      return React.createElement(
        HTMLContainer,
        {
          id: shape.id,
          style: {
            width: w,
            height: h,
            pointerEvents: 'all',
            overflow: 'visible',
            borderRadius: `${borderRadius}px`,
          },
        },
        React.createElement(
          'div',
          {
            className: 'parchment-bookmark-container tl-bookmark__container',
            style: {
              width: '100%',
              height: '100%',
              borderRadius: `${borderRadius}px`,
              border: '1px solid rgba(28, 25, 23, 0.08)',
              boxShadow: '0 10px 26px -6px rgba(26, 24, 21, 0.12), 0 2px 6px -1px rgba(26, 24, 21, 0.05)',
              backgroundColor: '#fffdf9',
              display: 'flex',
              flexDirection: 'column',
              overflow: 'hidden',
              position: 'relative',
              userSelect: 'none',
              boxSizing: 'border-box',
            },
            onDoubleClick: () => {
              if (url) window.open(url, '_blank', 'noopener,noreferrer')
            },
          },
          // MOUNTED EDITORIAL GALLERY FRAME (Adapts flexibly to card aspect ratio)
          React.createElement(
            'div',
            {
              className: 'parchment-bookmark-thumb tl-bookmark__image_container',
              style: {
                width: `calc(100% - ${framePad * 2}px)`,
                margin: `${framePad}px ${framePad}px 0 ${framePad}px`,
                borderRadius: `${innerRadius}px`,
                flex: '1 1 auto',
                minHeight: '52%',
                position: 'relative',
                overflow: 'hidden',
                backgroundColor: imageUrl
                  ? (isVideo ? '#141210' : '#f5f2eb')
                  : (isMiroDomain ? '#ffd02f' : '#f5f2eb'),
                boxShadow: 'inset 0 0 0 1px rgba(28, 25, 23, 0.07)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
              },
            },
            imageUrl
              ? React.createElement(
                  React.Fragment,
                  null,
                  React.createElement('img', {
                    src: imageUrl,
                    alt: title,
                    className: 'tl-bookmark__image',
                    draggable: false,
                    style: {
                      width: '100%',
                      height: '100%',
                      objectFit: 'cover',
                      objectPosition: 'center',
                      display: 'block',
                      pointerEvents: 'none',
                    },
                  }),
                  // Subtle bottom scrim so floating pills remain crisp over bright or busy thumbnails
                  React.createElement('div', {
                    style: {
                      position: 'absolute',
                      inset: 0,
                      background:
                        'linear-gradient(to top, rgba(18, 16, 14, 0.42) 0%, rgba(18, 16, 14, 0.06) 36%, transparent 60%)',
                      pointerEvents: 'none',
                    },
                  }),
                  Boolean(isVideo)
                    ? React.createElement(
                        'div',
                        {
                          className: 'parchment-bookmark-play-pill',
                          style: {
                            position: 'absolute',
                            bottom: `${linkBtnOffset}px`,
                            left: `${linkBtnOffset}px`,
                            padding: `${Math.max(4, Math.round(5 * scale))}px ${Math.max(8, Math.round(10 * scale))}px`,
                            borderRadius: '999px',
                            backgroundColor: 'rgba(20, 18, 16, 0.72)',
                            backdropFilter: 'blur(10px)',
                            WebkitBackdropFilter: 'blur(10px)',
                            border: '1px solid rgba(255, 255, 255, 0.16)',
                            display: 'flex',
                            alignItems: 'center',
                            gap: `${Math.max(4, Math.round(5 * scale))}px`,
                            boxShadow: '0 4px 12px rgba(0, 0, 0, 0.24)',
                            pointerEvents: 'none',
                            zIndex: 2,
                          },
                        },
                        React.createElement(
                          'svg',
                          {
                            width: Math.max(9, Math.round(11 * scale)),
                            height: Math.max(9, Math.round(11 * scale)),
                            viewBox: '0 0 24 24',
                            fill: '#ffffff',
                          },
                          React.createElement('polygon', { points: '5 3 19 12 5 21 5 3' })
                        ),
                        React.createElement(
                          'span',
                          {
                            style: {
                              color: '#ffffff',
                              fontSize: `${Math.max(9, Math.round(11 * scale))}px`,
                              fontWeight: 600,
                              letterSpacing: '0.01em',
                              lineHeight: 1,
                            },
                          },
                          'Watch'
                        )
                      )
                    : null
                )
              : isPdf
              ? React.createElement(
                  'div',
                  {
                    style: {
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: `${Math.round(6 * scale)}px`,
                    },
                  },
                  React.createElement(
                    'div',
                    {
                      style: {
                        width: `${Math.round(42 * scale)}px`,
                        height: `${Math.round(52 * scale)}px`,
                        backgroundColor: '#ffffff',
                        borderRadius: `${Math.round(4 * scale)}px`,
                        border: '1px solid rgba(239, 68, 68, 0.35)',
                        boxShadow: '0 3px 10px rgba(239, 68, 68, 0.12)',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        justifyContent: 'center',
                        position: 'relative',
                      },
                    },
                    React.createElement(
                      'span',
                      {
                        style: {
                          color: '#ef4444',
                          fontWeight: 800,
                          fontSize: `${Math.round(11 * scale)}px`,
                          letterSpacing: '0.05em',
                        },
                      },
                      'PDF'
                    )
                  ),
                  React.createElement(
                    'span',
                    {
                      style: {
                        fontSize: `${Math.round(10.5 * scale)}px`,
                        color: '#656d78',
                        fontWeight: 500,
                        maxWidth: '80%',
                        overflow: 'hidden',
                        textOverflow: 'ellipsis',
                        whiteSpace: 'nowrap',
                      },
                    },
                    'Document Preview'
                  )
                )
              : isMiroDomain
              ? // Miro Yellow banner with black ribbon icon (Proportionately scales with card)
                React.createElement(
                  'svg',
                  {
                    width: logoSize,
                    height: logoSize,
                    viewBox: '0 0 48 48',
                    fill: 'none',
                  },
                  React.createElement('path', { d: 'M6 5L18 24L6 43V5Z', fill: '#050038' }),
                  React.createElement('path', { d: 'M18 5L30 24L18 43V5Z', fill: '#050038' }),
                  React.createElement('path', { d: 'M30 5L42 24L30 43V5Z', fill: '#050038' })
                )
              : isFigmaDomain
              ? // Figma Purple banner with Figma icon
                React.createElement(
                  'div',
                  {
                    style: {
                      width: '100%',
                      height: '100%',
                      backgroundColor: '#1e1e1e',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    },
                  },
                  React.createElement(
                    'svg',
                    { width: Math.round(logoSize * 0.67), height: logoSize, viewBox: '0 0 38 57', fill: 'none' },
                    React.createElement('path', { d: 'M19 28.5C19 23.2533 23.2533 19 28.5 19C33.7467 19 38 23.2533 38 28.5C38 33.7467 33.7467 38 28.5 38C23.2533 38 19 33.7467 19 28.5Z', fill: '#1ABCFE' }),
                    React.createElement('path', { d: 'M0 47.5C0 42.2533 4.25329 38 9.5 38H19V47.5C19 52.7467 14.7467 57 9.5 57C4.25329 57 0 52.7467 0 47.5Z', fill: '#0ACF83' }),
                    React.createElement('path', { d: 'M19 0V19H28.5C33.7467 19 38 14.7467 38 9.5C38 4.25329 33.7467 0 28.5 0H19Z', fill: '#FF7262' }),
                    React.createElement('path', { d: 'M0 9.5C0 14.7467 4.25329 19 9.5 19H19V0H9.5C4.25329 0 0 4.25329 0 9.5Z', fill: '#F24E1E' }),
                    React.createElement('path', { d: 'M0 28.5C0 33.7467 4.25329 38 9.5 38H19V19H9.5C4.25329 19 0 23.2533 0 28.5Z', fill: '#A259FF' })
                  )
                )
              : isAppleDomain
              ? // Apple Silver banner with Apple icon
                React.createElement(
                  'div',
                  {
                    style: {
                      width: '100%',
                      height: '100%',
                      backgroundColor: '#f5f5f7',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                    },
                  },
                  React.createElement(
                    'svg',
                    { width: logoSize, height: logoSize, viewBox: '0 0 170 170' },
                    React.createElement('path', { d: 'M150.37 130.25c-2.45 5.66-5.35 10.87-8.71 15.66-4.58 6.53-8.33 11.05-11.22 13.56-4.48 4.12-9.28 6.23-14.42 6.35-3.69 0-8.14-1.05-13.32-3.18-5.19-2.12-9.97-3.17-14.34-3.17-4.58 0-9.49 1.05-14.75 3.17-5.26 2.13-9.5 3.24-12.74 3.35-4.35.13-9.16-1.9-14.42-6.08-3.7-3.04-7.58-7.71-11.65-14.01-6.73-10.43-11.75-21.75-15.06-33.95-3.31-12.2-4.97-23.77-4.97-34.72 0-14.68 3.59-26.65 10.77-35.91 7.18-9.27 16.27-13.99 27.27-14.17 4.9 0 10.42 1.34 16.57 4.02 6.15 2.68 10.15 4.08 12 4.08 1.52 0 5.65-1.47 12.39-4.42 6.74-2.94 12.43-4.25 17.07-3.92 12.74.87 22.84 5.56 30.3 14.07-11.09 6.75-16.54 16.03-16.34 27.84.21 9.35 3.84 17.16 10.89 23.42 7.05 6.27 15.34 9.87 24.87 10.81-2.5 7.64-5.63 15.54-9.39 23.7zM119.22 31.84c0-7.39 2.61-14.38 7.83-20.98 5.22-6.6 11.71-10.56 19.47-11.86.33 1.3.49 2.5.49 3.6 0 7.39-2.72 14.49-8.15 21.3-5.43 6.81-12.04 10.64-19.82 11.51-.11-1.19-.18-2.38-.18-3.57z', fill: '#1d1d1f' })
                  )
                )
              : // Generic sleek Miro preview
                React.createElement(
                  'div',
                  {
                    style: {
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: `${Math.round(8 * scale)}px`,
                    },
                  },
                  React.createElement(
                    'div',
                    {
                      style: {
                        width: `${logoSize}px`,
                        height: `${logoSize}px`,
                        backgroundColor: '#ffffff',
                        borderRadius: `${Math.max(6, Math.round(12 * scale))}px`,
                        border: '1px solid rgba(0, 0, 0, 0.08)',
                        boxShadow: '0 4px 12px rgba(0, 0, 0, 0.05)',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                      },
                    },
                    faviconUrl
                      ? React.createElement('img', {
                          src: faviconUrl,
                          alt: '',
                          style: {
                            width: `${Math.round(logoSize * 0.52)}px`,
                            height: `${Math.round(logoSize * 0.52)}px`,
                            objectFit: 'contain',
                          },
                          onError: (e: any) => {
                            e.currentTarget.style.display = 'none'
                          },
                        })
                      : React.createElement(
                          'span',
                          {
                            style: {
                              color: '#6366f1',
                              fontWeight: 700,
                              fontSize: `${Math.round(logoSize * 0.45)}px`,
                            },
                          },
                          (domain.charAt(0) || 'w').toUpperCase()
                        )
                  ),
                  React.createElement(
                    'div',
                    {
                      style: {
                        padding: `${Math.round(2 * scale)}px ${Math.round(8 * scale)}px`,
                        borderRadius: '999px',
                        backgroundColor: 'rgba(0, 0, 0, 0.04)',
                        fontSize: `${domainFontSize}px`,
                        color: '#656d78',
                        fontWeight: 500,
                      },
                    },
                    domain.toLowerCase()
                  )
                ),
            // EXTERNAL HYPERLINK PILL
            Boolean(url)
              ? React.createElement(
                  'button',
                  {
                    className: 'tl-hyperlink-button',
                    title: 'Open link in new tab',
                    style: {
                      position: 'absolute',
                      top: `${linkBtnOffset}px`,
                      right: `${linkBtnOffset}px`,
                      width: `${linkBtnSize}px`,
                      height: `${linkBtnSize}px`,
                      borderRadius: '999px',
                      background: 'rgba(255, 253, 249, 0.88)',
                      backdropFilter: 'blur(10px)',
                      WebkitBackdropFilter: 'blur(10px)',
                      border: '1px solid rgba(28, 25, 23, 0.1)',
                      boxShadow: '0 2px 8px rgba(0, 0, 0, 0.12)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: 'pointer',
                      zIndex: 10,
                      padding: 0,
                      pointerEvents: 'all',
                    },
                    onClick: (e: React.MouseEvent) => {
                      e.stopPropagation()
                      window.open(url, '_blank', 'noopener,noreferrer')
                    },
                    onPointerDown: (e: React.PointerEvent) => {
                      e.stopPropagation()
                    },
                  },
                  React.createElement(
                    'svg',
                    {
                      width: linkBtnIconSize,
                      height: linkBtnIconSize,
                      viewBox: '0 0 24 24',
                      fill: 'none',
                      stroke: '#1c1917',
                      strokeWidth: '2.2',
                      strokeLinecap: 'round',
                      strokeLinejoin: 'round',
                    },
                    React.createElement('path', { d: 'M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6' }),
                    React.createElement('polyline', { points: '15 3 21 3 21 9' }),
                    React.createElement('line', { x1: '10', y1: '14', x2: '21', y2: '3' })
                  )
                )
              : null
          ),
          // EDITORIAL COPY & GROUNDED METADATA FOOTER (No dead whitespace void)
          React.createElement(
            'div',
            {
              className: 'parchment-bookmark-copy tl-bookmark__copy_container',
              style: {
                width: '100%',
                flex: '0 0 auto',
                padding: `${padY}px ${padX}px`,
                display: 'flex',
                flexDirection: 'column',
                justifyContent: 'flex-start',
                gap: `${gap}px`,
                boxSizing: 'border-box',
                overflow: 'hidden',
                backgroundColor: '#fffdf9',
              },
            },
            // 1. Crisp Editorial Title
            Boolean(title)
              ? React.createElement(
                  'h2',
                  {
                    className: 'parchment-bookmark-title tl-bookmark__heading',
                    style: {
                      margin: 0,
                      padding: 0,
                      fontSize: `${titleFontSize}px`,
                      fontWeight: 650,
                      letterSpacing: '-0.015em',
                      lineHeight: 1.3,
                      color: '#1c1917',
                      overflow: 'hidden',
                      display: '-webkit-box',
                      WebkitBoxOrient: 'vertical',
                      WebkitLineClamp: description ? 2 : 3,
                      lineClamp: description ? 2 : 3,
                      textOverflow: 'ellipsis',
                      wordBreak: 'break-word',
                      overflowWrap: 'break-word',
                    },
                  },
                  title
                )
              : null,
            // 2. Meaningful Description (boilerplate suppressed)
            Boolean(description) && h >= 220
              ? React.createElement(
                  'p',
                  {
                    className: 'parchment-bookmark-desc tl-bookmark__description',
                    style: {
                      margin: 0,
                      padding: 0,
                      fontSize: `${descFontSize}px`,
                      lineHeight: 1.38,
                      color: '#57534e',
                      overflow: 'hidden',
                      display: '-webkit-box',
                      WebkitBoxOrient: 'vertical',
                      WebkitLineClamp: 2,
                      lineClamp: 2,
                      textOverflow: 'ellipsis',
                      wordBreak: 'break-word',
                      overflowWrap: 'break-word',
                    },
                  },
                  description
                )
              : null,
            // 3. Quiet Metadata Footer Bar (Favicon + Domain)
            React.createElement(
              'div',
              {
                className: 'parchment-bookmark-footer tl-bookmark__link',
                style: {
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  gap: `${Math.max(4, Math.round(6 * scale))}px`,
                  marginTop: `${Math.max(2, Math.round(3 * scale))}px`,
                  paddingTop: `${Math.max(5, Math.round(7 * scale))}px`,
                  borderTop: '1px solid rgba(28, 25, 23, 0.06)',
                  fontSize: `${domainFontSize}px`,
                  color: '#78716c',
                  fontWeight: 500,
                  lineHeight: 1,
                },
              },
              React.createElement(
                'div',
                {
                  style: {
                    display: 'flex',
                    alignItems: 'center',
                    gap: `${Math.max(5, Math.round(6 * scale))}px`,
                    minWidth: 0,
                  },
                },
                Boolean(faviconUrl)
                  ? React.createElement('img', {
                      src: faviconUrl,
                      alt: '',
                      style: {
                        width: `${faviconSize}px`,
                        height: `${faviconSize}px`,
                        borderRadius: `${Math.max(3, Math.round(4 * scale))}px`,
                        objectFit: 'contain',
                        flexShrink: 0,
                      },
                      onError: (e: any) => {
                        e.currentTarget.style.display = 'none'
                      },
                    })
                  : null,
                React.createElement(
                  'span',
                  {
                    style: {
                      overflow: 'hidden',
                      textOverflow: 'ellipsis',
                      whiteSpace: 'nowrap',
                    },
                  },
                  domain.toLowerCase()
                )
              ),
              React.createElement(
                'span',
                {
                  style: {
                    opacity: 0.55,
                    fontSize: `${domainFontSize}px`,
                    flexShrink: 0,
                  },
                },
                '↗'
              )
            )
          )
        )
      )
    } catch (err) {
      console.error('Error rendering ParchmentBookmarkShape:', err)
      return React.createElement(
        HTMLContainer,
        {
          id: shape.id,
          style: {
            width: shape.props.w || 330,
            height: shape.props.h || 200,
            borderRadius: '8px',
            backgroundColor: '#ffffff',
            border: '1px solid rgba(0, 0, 0, 0.1)',
            padding: '16px',
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'center',
            boxSizing: 'border-box',
          },
        },
        React.createElement('div', { style: { fontWeight: 600, fontSize: '14px', color: '#1a1a1a' } }, shape.props.url || 'Bookmark Card'),
        React.createElement('div', { style: { fontSize: '12px', color: '#656d78', marginTop: '4px' } }, 'Double click to open link')
      )
    }
  }
}

/**
 * Bulletproof ImageShapeUtil for Parchment:
 * 1. Guarantees images, GIFs, and brand logos NEVER break into grey placeholder boxes.
 * 2. If the backing asset is missing or has an empty src, it self-heals by synthesizing
 *    the asset record in the editor store and immediately rendering the fallback source.
 * 3. Gracefully preserves exports to SVG / PDF / PNG even before store reconciliation.
 */
export class ParchmentImageShapeUtil extends ImageShapeUtil {
  static override type = 'image' as const

  override component(shape: TLImageShape) {
    const asset = shape.props.assetId ? this.editor.getAsset(shape.props.assetId) : null
    const meta = (shape.meta || {}) as Record<string, any>

    const assetSrc = (asset?.props?.src || '').toLowerCase()
    const origSrc = (meta.originalSrc || '').toLowerCase()

    const isGif =
      meta.isGif === true ||
      (asset?.props as any)?.mimeType === 'image/gif' ||
      (asset?.props as any)?.isAnimated === true ||
      assetSrc.includes('.gif') ||
      assetSrc.includes('giphy.com') ||
      assetSrc.includes('tenor.com') ||
      origSrc.includes('.gif') ||
      origSrc.includes('giphy.com') ||
      origSrc.includes('tenor.com')

    // 1. DEDICATED ROBUST GIF RENDERER:
    // Plays animated GIFs with 100% reliability, bypassing canvas flattening & browser CORS cache bugs.
    if (isGif) {
      const isPlaying = meta.isPlaying !== undefined ? Boolean(meta.isPlaying) : true
      const activeSrc = isPlaying
        ? (meta.originalSrc || asset?.props?.src || meta.stillSrc)
        : (meta.stillSrc || meta.originalSrc || asset?.props?.src)

      if (activeSrc) {
        return React.createElement(
          HTMLContainer,
          {
            id: shape.id,
            className: 'parchment-image-container',
            style: {
              overflow: 'hidden',
              width: shape.props.w,
              height: shape.props.h,
              borderRadius: shape.props.crop?.isCircle ? '50%' : '8px',
              boxShadow: shape.props.crop?.isCircle
                ? '0 12px 30px -4px rgba(26, 24, 21, 0.22), 0 4px 10px -2px rgba(26, 24, 21, 0.1)'
                : '0 14px 34px -4px rgba(26, 24, 21, 0.2), 0 4px 12px -2px rgba(26, 24, 21, 0.08), 0 0 0 1px rgba(26, 24, 21, 0.05)',
              pointerEvents: 'all',
            },
          },
          React.createElement(
            'div',
            {
              className: 'tl-image-container',
              style: {
                width: '100%',
                height: '100%',
                overflow: 'hidden',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                borderRadius: shape.props.crop?.isCircle ? '50%' : '8px',
                boxShadow: shape.props.crop?.isCircle ? undefined : '0 10px 24px -4px rgba(26, 24, 21, 0.12), 0 3px 8px -2px rgba(26, 24, 21, 0.06)',
              },
            },
            React.createElement('img', {
              key: `${shape.id}-${isPlaying ? 'play' : 'pause'}`,
              className: 'tl-image',
              src: activeSrc,
              draggable: false,
              decoding: 'async',
              loading: 'lazy',
              alt: shape.props.altText || meta.gifTitle || 'Animated GIF',
              style: {
                width: '100%',
                height: '100%',
                objectFit: 'cover',
                pointerEvents: 'none',
                userSelect: 'none',
                transform: `${shape.props.flipX ? 'scaleX(-1)' : ''} ${shape.props.flipY ? 'scaleY(-1)' : ''}`.trim() || undefined,
              },
            })
          )
        )
      }
    }

    const fallbackSrc =
      meta.stillSrc ||
      meta.originalSrc ||
      (shape.props as any)?.src ||
      ''

    // If asset exists and has a valid src, let the default ImageShape component render it
    if (asset?.props?.src) {
      return super.component(shape)
    }

    // Missing asset or empty src: self-heal and render fallback source directly!
    if (fallbackSrc) {
      const assetId = shape.props.assetId || (`asset:${shape.id.replace('shape:', '')}` as any)

      // Schedule asset creation in editor store if missing
      if (!asset) {
        queueMicrotask(() => {
          try {
            if (!this.editor.getAsset(assetId)) {
              this.editor.createAssets([{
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
              }])
            }
          } catch {}
        })
      }

      return React.createElement(
        HTMLContainer,
        {
          id: shape.id,
          className: 'parchment-image-container',
          style: {
            overflow: 'hidden',
            width: shape.props.w,
            height: shape.props.h,
            borderRadius: shape.props.crop?.isCircle ? '50%' : '8px',
            boxShadow: shape.props.crop?.isCircle
              ? '0 12px 30px -4px rgba(26, 24, 21, 0.22), 0 4px 10px -2px rgba(26, 24, 21, 0.1)'
              : '0 14px 34px -4px rgba(26, 24, 21, 0.2), 0 4px 12px -2px rgba(26, 24, 21, 0.08), 0 0 0 1px rgba(26, 24, 21, 0.05)',
            pointerEvents: 'all',
          },
        },
        React.createElement(
          'div',
          {
            className: 'tl-image-container',
            style: {
              width: '100%',
              height: '100%',
              overflow: 'hidden',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: shape.props.crop?.isCircle ? '50%' : '8px',
              boxShadow: shape.props.crop?.isCircle ? undefined : '0 10px 24px -4px rgba(26, 24, 21, 0.12), 0 3px 8px -2px rgba(26, 24, 21, 0.06)',
            },
          },
          React.createElement('img', {
            className: 'tl-image',
            src: fallbackSrc,
            draggable: false,
            decoding: 'async',
            loading: 'lazy',
            alt: shape.props.altText || '',
            style: {
              width: '100%',
              height: '100%',
              objectFit: 'cover',
              pointerEvents: 'none',
              transform: `${shape.props.flipX ? 'scaleX(-1)' : ''} ${shape.props.flipY ? 'scaleY(-1)' : ''}`.trim() || undefined,
            },
          })
        )
      )
    }

    return super.component(shape)
  }

  override async toSvg(shape: TLImageShape, ctx: any) {
    const asset = shape.props.assetId ? this.editor.getAsset(shape.props.assetId) : null
    if (!asset || !asset.props?.src) {
      const fallbackSrc =
        (shape.meta as any)?.stillSrc ||
        (shape.meta as any)?.originalSrc ||
        (shape.props as any)?.src ||
        ''
      if (fallbackSrc) {
        return React.createElement('image', {
          href: fallbackSrc,
          width: shape.props.w,
          height: shape.props.h,
        }) as any
      }
    }
    return super.toSvg(shape, ctx)
  }
}

/**
 * Geometric helper: computes 90-degree normal emergence & arrival cubic Bezier curve
 * between bound canvas shapes matching Miro and Figma's authentic connector mathematics.
 */
function computeConnectorBezier(editor: any, shape: TLArrowShape) {
  if (!editor) return null
  const bindings = editor.getBindingsFromShape(shape.id, 'arrow')
  if (!bindings || bindings.length === 0) return null

  const startBinding = bindings.find((b: any) => b.props.terminal === 'start')
  const endBinding = bindings.find((b: any) => b.props.terminal === 'end')

  if (!startBinding && !endBinding) return null

  const s0 = startBinding ? editor.getShape(startBinding.toId) : null
  const s1 = endBinding ? editor.getShape(endBinding.toId) : null

  const b0 = s0 ? editor.getShapePageBounds(s0.id) : null
  const b1 = s1 ? editor.getShapePageBounds(s1.id) : null

  const arrowTransform = editor.getShapePageTransform(shape)
  if (!arrowTransform) return null

  // Miro anchor distance outside shape boundary (12px breathing room)
  const ANCHOR_OFFSET = 12

  // 1. Calculate Start Point & Normal Emergence (90° perpendicular to shape edge, offset by 12px)
  let P0: { x: number; y: number }
  let n0: { x: number; y: number }

  if (b0 && startBinding) {
    const a0 = startBinding.props.normalizedAnchor || { x: 0.5, y: 0.5 }
    const baseP0 = {
      x: b0.minX + b0.width * a0.x,
      y: b0.minY + b0.height * a0.y,
    }
    const dTop = a0.y
    const dBottom = 1 - a0.y
    const dLeft = a0.x
    const dRight = 1 - a0.x
    const minD0 = Math.min(dTop, dBottom, dLeft, dRight)
    const rawN0 = minD0 === dTop ? { x: 0, y: -1 } : minD0 === dBottom ? { x: 0, y: 1 } : minD0 === dLeft ? { x: -1, y: 0 } : { x: 1, y: 0 }
    const rot0 = s0.rotation || 0
    n0 = {
      x: rawN0.x * Math.cos(rot0) - rawN0.y * Math.sin(rot0),
      y: rawN0.x * Math.sin(rot0) + rawN0.y * Math.cos(rot0),
    }
    P0 = {
      x: baseP0.x + n0.x * ANCHOR_OFFSET,
      y: baseP0.y + n0.y * ANCHOR_OFFSET,
    }
  } else {
    P0 = arrowTransform.applyToPoint(shape.props.start || { x: 0, y: 0 })
    n0 = { x: 0, y: -1 }
  }

  // 2. Calculate End Point & Normal Arrival (90° perpendicular into destination edge, offset by 12px)
  let P1: { x: number; y: number }
  let n1: { x: number; y: number }

  if (b1 && endBinding) {
    const a1 = endBinding.props.normalizedAnchor || { x: 0.5, y: 0.5 }
    const baseP1 = {
      x: b1.minX + b1.width * a1.x,
      y: b1.minY + b1.height * a1.y,
    }
    const edTop = a1.y
    const edBottom = 1 - a1.y
    const edLeft = a1.x
    const edRight = 1 - a1.x
    const minD1 = Math.min(edTop, edBottom, edLeft, edRight)
    const rawN1 = minD1 === edTop ? { x: 0, y: -1 } : minD1 === edBottom ? { x: 0, y: 1 } : minD1 === edLeft ? { x: -1, y: 0 } : { x: 1, y: 0 }
    const rot1 = s1.rotation || 0
    n1 = {
      x: rawN1.x * Math.cos(rot1) - rawN1.y * Math.sin(rot1),
      y: rawN1.x * Math.sin(rot1) + rawN1.y * Math.cos(rot1),
    }
    P1 = {
      x: baseP1.x + n1.x * ANCHOR_OFFSET,
      y: baseP1.y + n1.y * ANCHOR_OFFSET,
    }
  } else {
    P1 = arrowTransform.applyToPoint(shape.props.end || { x: 100, y: 100 })
    n1 = { x: 0, y: 1 }
  }

  const dx = P1.x - P0.x
  const dy = P1.y - P0.y
  const dist = Math.sqrt(dx * dx + dy * dy)
  if (dist < 1) return null

  if (!startBinding) {
    n0 = { x: dx / dist, y: dy / dist }
  }
  if (!endBinding) {
    n1 = { x: -dx / dist, y: -dy / dist }
  }

  // Unit perpendicular vector to chord for interactive middle curve control (shape.props.bend)
  const chordPerpX = -dy / dist
  const chordPerpY = dx / dist
  const bend = shape.props.bend || 0

  // 3. Control Points: Tight, elegant turn radius matching Miro (bounded between 16px and 48px)
  const turnRadius = Math.max(16, Math.min(48, dist * 0.28))
  const cp1 = {
    x: P0.x + n0.x * turnRadius + chordPerpX * bend,
    y: P0.y + n0.y * turnRadius + chordPerpY * bend,
  }
  const cp2 = {
    x: P1.x + n1.x * turnRadius + chordPerpX * bend,
    y: P1.y + n1.y * turnRadius + chordPerpY * bend,
  }

  // Map from page space to arrow local space
  const localP0 = editor.getPointInShapeSpace(shape, P0)
  const localCP1 = editor.getPointInShapeSpace(shape, cp1)
  const localCP2 = editor.getPointInShapeSpace(shape, cp2)
  const localP1 = editor.getPointInShapeSpace(shape, P1)

  // Geometric midpoint of the cubic Bezier curve (t = 0.5) for middle handle placement
  const localMid = {
    x: 0.125 * localP0.x + 0.375 * localCP1.x + 0.375 * localCP2.x + 0.125 * localP1.x,
    y: 0.125 * localP0.y + 0.375 * localCP1.y + 0.375 * localCP2.y + 0.125 * localP1.y,
  }

  const path = `M ${localP0.x.toFixed(1)} ${localP0.y.toFixed(1)} C ${localCP1.x.toFixed(1)} ${localCP1.y.toFixed(1)}, ${localCP2.x.toFixed(1)} ${localCP2.y.toFixed(1)}, ${localP1.x.toFixed(1)} ${localP1.y.toFixed(1)}`

  // Perpendicular arrival arrowhead at destination
  const tvx = localP1.x - localCP2.x
  const tvy = localP1.y - localCP2.y
  const tlen = Math.sqrt(tvx * tvx + tvy * tvy) || 1
  const ux = tvx / tlen
  const uy = tvy / tlen
  const perpX = -uy
  const perpY = ux
  const headSize = Math.max(8, Math.min(14, 9 * (shape.props.scale ?? 1)))
  const bx = localP1.x - ux * headSize
  const by = localP1.y - uy * headSize
  const w1x = bx + perpX * (headSize * 0.5)
  const w1y = by + perpY * (headSize * 0.5)
  const w2x = bx - perpX * (headSize * 0.5)
  const w2y = by - perpY * (headSize * 0.5)
  const arrowheadPath = `M ${localP1.x.toFixed(1)} ${localP1.y.toFixed(1)} L ${w1x.toFixed(1)} ${w1y.toFixed(1)} L ${w2x.toFixed(1)} ${w2y.toFixed(1)} Z`

  return {
    localP0,
    localCP1,
    localCP2,
    localP1,
    localMid,
    path,
    arrowheadPath,
  }
}

/**
 * Custom ArrowShapeUtil for Parchment:
 * 1. Guarantees connectors emerge at a 90° normal from the source object.
 * 2. Connects at a 90° normal at the destination object.
 * 3. Gracefully curves in the middle with a continuous tight cubic Bezier curve.
 * 4. Draggable middle curve handle to adjust curvature interactively matching Miro.
 * 5. Starts and arrives at floating anchor dots with 12px clearance.
 */
export class ParchmentArrowShapeUtil extends ArrowShapeUtil {
  static override type = 'arrow' as const

  override getGeometry(shape: TLArrowShape) {
    const bezier = computeConnectorBezier(this.editor, shape)
    if (!bezier) {
      return super.getGeometry(shape)
    }

    return new Group2d({
      children: [
        new CubicBezier2d({
          start: new Vec(bezier.localP0.x, bezier.localP0.y),
          cp1: new Vec(bezier.localCP1.x, bezier.localCP1.y),
          cp2: new Vec(bezier.localCP2.x, bezier.localCP2.y),
          end: new Vec(bezier.localP1.x, bezier.localP1.y),
        }),
      ],
    })
  }

  override getHandles(shape: TLArrowShape): any[] {
    const bezier = computeConnectorBezier(this.editor, shape)
    if (!bezier) {
      return super.getHandles(shape)
    }

    return [
      {
        id: 'start',
        type: 'vertex',
        index: 'a1',
        x: bezier.localP0.x,
        y: bezier.localP0.y,
      },
      {
        id: 'middle',
        type: 'vertex',
        index: 'a2',
        x: bezier.localMid.x,
        y: bezier.localMid.y,
      },
      {
        id: 'end',
        type: 'vertex',
        index: 'a3',
        x: bezier.localP1.x,
        y: bezier.localP1.y,
      },
    ]
  }

  override onHandleDrag(shape: TLArrowShape, info: any) {
    if (info.handle.id === 'middle') {
      const bezier = computeConnectorBezier(this.editor, shape)
      if (bezier) {
        const p0 = bezier.localP0
        const p1 = bezier.localP1
        const chordDx = p1.x - p0.x
        const chordDy = p1.y - p0.y
        const chordLen = Math.sqrt(chordDx * chordDx + chordDy * chordDy) || 1
        const perpX = -chordDy / chordLen
        const perpY = chordDx / chordLen

        const midChordX = (p0.x + p1.x) / 2
        const midChordY = (p0.y + p1.y) / 2
        const dragDx = info.handle.x - midChordX
        const dragDy = info.handle.y - midChordY

        const newBend = Math.round(dragDx * perpX + dragDy * perpY)
        return {
          id: shape.id,
          type: shape.type,
          props: {
            bend: newBend,
          },
        }
      }
    }
    return super.onHandleDrag(shape, info)
  }

  override indicator(shape: TLArrowShape) {
    const bezier = computeConnectorBezier(this.editor, shape)
    if (!bezier) {
      return super.indicator(shape)
    }

    return React.createElement('path', {
      d: bezier.path,
      fill: 'none',
      strokeWidth: 2,
    })
  }

  override component(shape: TLArrowShape) {
    const bezier = computeConnectorBezier(this.editor, shape)
    if (!bezier) {
      return super.component(shape)
    }

    const color = shape.props.color === 'grey' ? '#94a3b8' : (shape.props.color || '#94a3b8')
    const strokeWidth = shape.props.size === 's' ? 1.75 : shape.props.size === 'm' ? 2.5 : shape.props.size === 'l' ? 3.5 : 5.0
    const scaledWidth = strokeWidth * (shape.props.scale ?? 1)

    return React.createElement(
      SVGContainer,
      { id: shape.id },
      React.createElement(
        'g',
        { pointerEvents: 'all' },
        React.createElement('path', {
          d: bezier.path,
          fill: 'none',
          stroke: color,
          strokeWidth: scaledWidth,
          strokeLinecap: 'round',
        }),
        shape.props.arrowheadEnd !== 'none' &&
          React.createElement('path', {
            d: bezier.arrowheadPath,
            fill: color,
            stroke: color,
            strokeWidth: 1,
          })
      )
    )
  }

  override toSvg(shape: TLArrowShape, ctx: any) {
    const bezier = computeConnectorBezier(this.editor, shape)
    if (!bezier) {
      return super.toSvg(shape, ctx)
    }

    const color = shape.props.color === 'grey' ? '#94a3b8' : (shape.props.color || '#94a3b8')
    const strokeWidth = shape.props.size === 's' ? 1.75 : shape.props.size === 'm' ? 2.5 : shape.props.size === 'l' ? 3.5 : 5.0
    const scaledWidth = strokeWidth * (shape.props.scale ?? 1)

    return React.createElement(
      'g',
      null,
      React.createElement('path', {
        d: bezier.path,
        fill: 'none',
        stroke: color,
        strokeWidth: scaledWidth,
        strokeLinecap: 'round',
      }),
      shape.props.arrowheadEnd !== 'none' &&
        React.createElement('path', {
          d: bezier.arrowheadPath,
          fill: color,
          stroke: color,
          strokeWidth: 1,
        })
    )
  }
}

/**
 * Custom FrameShapeUtil for Parchment (Miro-style Boards):
 * 1. Ultra-clean light neutral 1px border when unselected.
 * 2. Crisp Miro-blue 1.5px outline when selected.
 * 3. Pure text title without bulky white pill boxes, inset shadows, or loud borders.
 * 4. Responsive title zoom scaling: scales gracefully so side-by-side board titles never collide or overlap when zoomed out.
 * 5. Full inline double-click editing.
 */
export class ParchmentFrameShapeUtil extends FrameShapeUtil {
  static override type = 'frame' as const

  override component(shape: TLFrameShape) {
    const isSelected = this.editor.getSelectedShapeIds().includes(shape.id)
    const isEditing = this.editor.getEditingShapeId() === shape.id
    const zoom = this.editor.getZoomLevel()
    
    // Scale heading gracefully when zoomed out so it stays locked inside the frame without exploding
    const scale = Math.min(1 / Math.max(zoom, 0.4), 2.0)
    const title = shape.props.name || 'Board'

    return React.createElement(
      React.Fragment,
      null,
      React.createElement(
        SVGContainer,
        null,
        React.createElement('rect', {
          className: 'tl-frame__body',
          width: shape.props.w,
          height: shape.props.h,
          fill: 'transparent',
          stroke: isSelected ? '#3b82f6' : '#cbd5e1',
          strokeWidth: isSelected ? 1.5 : 1,
        })
      ),
      React.createElement(
        'div',
        {
          className: 'tl-frame-heading',
          style: {
            position: 'absolute',
            bottom: '100%',
            left: 0,
            maxWidth: `${shape.props.w}px`,
            paddingBottom: '6px',
            transformOrigin: '0% 100%',
            transform: `scale(${scale})`,
            pointerEvents: 'all',
          },
          onDoubleClick: (e: any) => {
            e.stopPropagation()
            this.editor.setEditingShape(shape.id)
          },
        },
        isEditing
          ? React.createElement('input', {
              className: 'tl-frame-name-input',
              defaultValue: shape.props.name,
              autoFocus: true,
              onBlur: (e: any) => {
                this.editor.updateShapes([
                  {
                    id: shape.id,
                    type: 'frame',
                    props: { name: e.target.value },
                  },
                ])
                this.editor.setEditingShape(null)
              },
              onKeyDown: (e: any) => {
                if (e.key === 'Enter') {
                  this.editor.updateShapes([
                    {
                      id: shape.id,
                      type: 'frame',
                      props: { name: e.currentTarget.value },
                    },
                  ])
                  this.editor.setEditingShape(null)
                }
              },
              onClick: (e: any) => e.stopPropagation(),
            })
          : React.createElement(
              'span',
              {
                className: 'tl-frame-label',
                title: title,
              },
              title
            )
      )
    )
  }

  override indicator(shape: TLFrameShape) {
    return React.createElement('rect', {
      width: shape.props.w,
      height: shape.props.h,
      className: 'tl-frame-indicator',
      stroke: '#3b82f6',
      strokeWidth: 1.5,
      fill: 'none',
    })
  }

  override toSvg(shape: TLFrameShape, ctx: any) {
    const isSelected = this.editor.getSelectedShapeIds().includes(shape.id)
    const title = shape.props.name || 'Board'
    return React.createElement(
      'g',
      null,
      React.createElement('rect', {
        width: shape.props.w,
        height: shape.props.h,
        fill: 'transparent',
        stroke: isSelected ? '#3b82f6' : '#cbd5e1',
        strokeWidth: 1,
      }),
      React.createElement(
        'text',
        {
          x: 0,
          y: -8,
          fill: ctx.isDarkMode ? '#94a3b8' : '#475569',
          fontFamily: "'Inter', sans-serif",
          fontSize: 13,
          fontWeight: 500,
        },
        title
      )
    )
  }
}

import { ParchmentTableShapeUtil } from './ParchmentTableShapeUtil'

export const parchmentCustomShapeUtils = [
  ParchmentNoteShapeUtil,
  ParchmentBookmarkShapeUtil,
  ParchmentImageShapeUtil,
  ParchmentArrowShapeUtil,
  ParchmentFrameShapeUtil,
  ParchmentTableShapeUtil,
]

