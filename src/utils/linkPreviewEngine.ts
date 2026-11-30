/**
 * Link Preview Engine for Parchment
 * Extracts rich metadata and generates Miro-grade link preview bookmark cards
 */

export interface LinkMetadata {
  url: string
  title: string
  description: string
  image: string
  favicon: string
  domain: string
  isVideo?: boolean
}

/**
 * Check if a string is a valid web URL or can be cleanly normalized to one
 */
export function normalizeUrlCandidate(str: string): string | null {
  if (!str) return null
  const trimmed = str.trim()
  if (!trimmed || trimmed.includes('\n') || trimmed.includes(' ')) return null
  if (/^https?:\/\//i.test(trimmed)) {
    try {
      new URL(trimmed)
      return trimmed
    } catch {
      return null
    }
  }
  // Domain-like string (e.g. midjourney.com/explore?tab=top, miro.com, figma.com)
  if (/^[a-zA-Z0-9]([a-zA-Z0-9-]*\.)+[a-zA-Z]{2,}(:\d+)?(\/.*)?$/i.test(trimmed)) {
    try {
      new URL(`https://${trimmed}`)
      return `https://${trimmed}`
    } catch {
      return null
    }
  }
  return null
}

/**
 * Check if a string is a valid web URL
 */
export function isValidUrl(str: string): boolean {
  return Boolean(normalizeUrlCandidate(str))
}

/**
 * Clean human-readable domain name
 */
export function getDomain(urlStr: string): string {
  try {
    const url = new URL(urlStr)
    return url.hostname.replace(/^www\./, '')
  } catch {
    return 'Web'
  }
}

/**
 * Generate a beautiful geometric SVG data URL banner for fallbacks
 */
function generateFallbackBanner(domain: string, title: string): string {
  const hues = [
    { from: '#4f46e5', to: '#7c3aed', accent: '#a78bfa' },
    { from: '#0284c7', to: '#0d9488', accent: '#38bdf8' },
    { from: '#e11d48', to: '#f43f5e', accent: '#fda4af' },
    { from: '#d97706', to: '#b45309', accent: '#fde047' },
    { from: '#16a34a', to: '#059669', accent: '#86efac' },
    { from: '#7c2d12', to: '#c2410c', accent: '#fdba74' },
    { from: '#4338ca', to: '#2563eb', accent: '#93c5fd' },
  ]
  
  // Pick hue deterministically based on domain string
  let hash = 0
  for (let i = 0; i < domain.length; i++) {
    hash = (hash << 5) - hash + domain.charCodeAt(i)
    hash |= 0
  }
  const color = hues[Math.abs(hash) % hues.length]
  const initial = domain.charAt(0).toUpperCase()

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="640" height="360" viewBox="0 0 640 360">
    <defs>
      <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${color.from}" />
        <stop offset="100%" stop-color="${color.to}" />
      </linearGradient>
      <linearGradient id="circleGrad" x1="0%" y1="0%" x2="100%" y2="100%">
        <stop offset="0%" stop-color="${color.accent}" stop-opacity="0.8"/>
        <stop offset="100%" stop-color="${color.from}" stop-opacity="0.3"/>
      </linearGradient>
    </defs>
    <rect width="640" height="360" fill="url(#grad)" />
    <!-- Decorative geometric circles matching Miro style -->
    <circle cx="520" cy="80" r="140" fill="url(#circleGrad)" />
    <circle cx="100" cy="300" r="180" fill="url(#circleGrad)" opacity="0.6"/>
    <rect x="80" y="70" width="84" height="84" rx="20" fill="rgba(255,255,255,0.18)" backdrop-filter="blur(10px)"/>
    <text x="122" y="128" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="44" font-weight="bold" fill="#ffffff" text-anchor="middle">${initial}</text>
    <text x="80" y="210" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="28" font-weight="700" fill="#ffffff">${domain}</text>
    <text x="80" y="246" font-family="-apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif" font-size="16" fill="rgba(255,255,255,0.85)">${title.slice(0, 42)}</text>
  </svg>`

  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

/**
 * Generate an authentic Miro yellow board banner
 */
export function generateMiroBanner(title: string): string {
  const safeTitle = (title || 'Miro Board').replace(/[<>&"]/g, '')
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="600" height="340" viewBox="0 0 600 340">
    <rect width="600" height="340" fill="#ffd02f" />
    <defs>
      <pattern id="miro-grid" width="24" height="24" patternUnits="userSpaceOnUse">
        <circle cx="2" cy="2" r="1.5" fill="#050038" fill-opacity="0.14" />
      </pattern>
    </defs>
    <rect width="600" height="340" fill="url(#miro-grid)" />
    <!-- Miro Logo Mark -->
    <g transform="translate(48, 48)">
      <rect x="0" y="0" width="64" height="64" rx="14" fill="#050038" />
      <path d="M18 46L29 18L34 31L24 46H18ZM29 46L40 18L45 31L35 46H29ZM40 46L51 18L56 31L46 46H40Z" fill="#ffd02f" />
    </g>
    <!-- Title and Subtitle -->
    <text x="48" y="165" font-family="-apple-system, BlinkMacSystemFont, 'Inter', sans-serif" font-size="28" font-weight="700" fill="#050038">${safeTitle}</text>
    <text x="48" y="200" font-family="-apple-system, BlinkMacSystemFont, 'Inter', sans-serif" font-size="16" font-weight="500" fill="#050038" fill-opacity="0.75">Interactive Visual Collaboration Board</text>
    <!-- Badge -->
    <rect x="48" y="235" width="108" height="32" rx="16" fill="#050038" />
    <text x="102" y="256" text-anchor="middle" font-family="-apple-system, BlinkMacSystemFont, 'Inter', sans-serif" font-size="13" font-weight="600" fill="#ffffff">miro.com</text>
  </svg>`
  return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`
}

/**
 * Resolve link metadata with architecture for multiple source types:
 * - YouTube
 * - GitHub
 * - Figma
 * - Miro
 * - Wikipedia
 * - General Websites (Open Graph via Microlink with offline fallback)
 */
export async function resolveLinkMetadata(urlStr: string): Promise<LinkMetadata> {
  const cleanUrl = normalizeUrlCandidate(urlStr) || urlStr.trim()
  const domain = getDomain(cleanUrl)
  const defaultFavicon = `https://www.google.com/s2/favicons?domain=${domain}&sz=128`

  // 1. YouTube Handler: Query public oEmbed endpoints (YouTube + Noembed fallback) for exact video title & channel
  const ytMatch = cleanUrl.match(
    /(?:youtube\.com\/(?:[^\/]+\/.+\/|(?:v|e(?:mbed)?|shorts)\/|.*[?&]v=)|youtu\.be\/)([^"&?\/\s]{11})/i
  )
  if (ytMatch && ytMatch[1]) {
    const videoId = ytMatch[1]
    const highResThumbnail = `https://img.youtube.com/vi/${videoId}/hqdefault.jpg`
    const oembedEndpoints = [
      `https://www.youtube.com/oembed?url=${encodeURIComponent(cleanUrl)}&format=json`,
      `https://noembed.com/embed?url=${encodeURIComponent(cleanUrl)}`,
    ]
    for (const endpoint of oembedEndpoints) {
      try {
        const controller = new AbortController()
        const timeoutId = setTimeout(() => controller.abort(), 3200)
        const res = await fetch(endpoint, { signal: controller.signal })
        clearTimeout(timeoutId)
        if (res.ok) {
          const data = await res.json()
          if (data.title) {
            return {
              url: cleanUrl,
              title: data.title,
              description: data.author_name ? `By ${data.author_name}` : '',
              image: data.thumbnail_url || highResThumbnail,
              favicon: 'https://www.youtube.com/s/desktop/12d6b30f/img/favicon_144x144.png',
              domain: 'youtube.com',
              isVideo: true,
            }
          }
        }
      } catch {
        // Try next endpoint
      }
    }

    return {
      url: cleanUrl,
      title: 'YouTube Video',
      description: '',
      image: highResThumbnail,
      favicon: 'https://www.youtube.com/s/desktop/12d6b30f/img/favicon_144x144.png',
      domain: 'youtube.com',
      isVideo: true,
    }
  }

  // 2. Vimeo Handler
  if (domain.includes('vimeo.com')) {
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 2600)
      const res = await fetch(`https://vimeo.com/api/oembed.json?url=${encodeURIComponent(cleanUrl)}`, {
        signal: controller.signal,
      })
      clearTimeout(timeoutId)
      if (res.ok) {
        const data = await res.json()
        return {
          url: cleanUrl,
          title: data.title || 'Vimeo Video',
          description: data.author_name ? `By ${data.author_name} • Vimeo video` : 'Watch video on Vimeo',
          image: data.thumbnail_url || '',
          favicon: 'https://f.vimeocdn.com/images_v6/favicon.ico',
          domain: 'vimeo.com',
          isVideo: true,
        }
      }
    } catch {
      // Fallback below
    }
  }

  // 3. Wikipedia Handler
  const wikiMatch = cleanUrl.match(/(?:([a-z]{2})\.)?wikipedia\.org\/wiki\/([^?#]+)/i)
  if (wikiMatch && wikiMatch[2]) {
    const lang = wikiMatch[1] || 'en'
    const articleTitle = wikiMatch[2]
    try {
      const controller = new AbortController()
      const timeoutId = setTimeout(() => controller.abort(), 2500)
      const res = await fetch(`https://${lang}.wikipedia.org/api/rest_v1/page/summary/${articleTitle}`, {
        signal: controller.signal,
      })
      clearTimeout(timeoutId)
      if (res.ok) {
        const data = await res.json()
        return {
          url: cleanUrl,
          title: data.title || decodeURIComponent(articleTitle).replace(/_/g, ' '),
          description: data.extract || 'Wikipedia article overview and encyclopedia entry',
          image: data.thumbnail?.source || generateFallbackBanner('wikipedia.org', data.title || articleTitle),
          favicon: 'https://en.wikipedia.org/static/favicon/wikipedia.ico',
          domain: 'wikipedia.org',
        }
      }
    } catch {
      // Fallback below
    }
  }

  // 4. GitHub Handler
  const ghMatch = cleanUrl.match(/github\.com\/([a-zA-Z0-9_-]+)\/([a-zA-Z0-9_.-]+)/i)
  if (ghMatch && ghMatch[1] && ghMatch[2]) {
    const owner = ghMatch[1]
    const repo = ghMatch[2].replace(/\.git$/, '')
    return {
      url: cleanUrl,
      title: `${owner}/${repo}`,
      description: `GitHub repository and open source codebase for ${repo}`,
      image: `https://opengraph.githubassets.com/1/${owner}/${repo}`,
      favicon: 'https://github.githubassets.com/favicons/favicon.svg',
      domain: 'github.com',
    }
  }

  // 5. Open Graph Metadata Scraping via Microlink (for Figma, Miro, ADPList, blogs, news, articles)
  try {
    const controller = new AbortController()
    const timeoutId = setTimeout(() => controller.abort(), 3500)
    const apiUrl = `https://api.microlink.io?url=${encodeURIComponent(cleanUrl)}`
    const res = await fetch(apiUrl, { signal: controller.signal })
    clearTimeout(timeoutId)

    if (res.ok) {
      const data = await res.json()
      if (data.status === 'success' && data.data) {
        const item = data.data
        const title = item.title || domain
        const description = item.description || ''
        const image =
          item.image?.url ||
          (domain.includes('miro.com')
            ? generateMiroBanner(title)
            : generateFallbackBanner(domain, title))
        const favicon = item.logo?.url || defaultFavicon

        return {
          url: cleanUrl,
          title,
          description,
          image,
          favicon,
          domain: item.publisher || domain,
        }
      }
    }
  } catch {
    // Timeout or offline: use smart domain specific fallback below
  }

  // 6. Resilient Domain Fallbacks (Offline or rate-limited fallback)
  if (domain.includes('miro.com')) {
    let boardName = 'Miro Collaborative Board'
    const match = cleanUrl.match(/board\/([^/?#]+)/i)
    if (match && match[1]) {
      const slug = decodeURIComponent(match[1]).replace(/[-_]/g, ' ')
      if (slug.length > 3 && !slug.includes('=')) {
        boardName = slug.charAt(0).toUpperCase() + slug.slice(1)
      }
    }
    return {
      url: cleanUrl,
      title: boardName,
      description: 'Collaborative visual board with sticky notes, diagrams, and maps in Miro',
      image: generateMiroBanner(boardName),
      favicon: 'https://miro.com/app/static/favicon.ico',
      domain: 'miro.com',
    }
  }

  if (domain.includes('figma.com')) {
    const parts = cleanUrl.split('/')
    const lastPart = decodeURIComponent(parts[parts.length - 1] || 'Figma Design')
      .replace(/[?#].*$/, '')
      .replace(/[-_]/g, ' ')
    return {
      url: cleanUrl,
      title: lastPart ? `${lastPart} — Figma` : 'Figma Design File',
      description: 'Collaborative interface design, components, and prototypes in Figma',
      image: generateFallbackBanner('figma.com', lastPart || 'Design Canvas'),
      favicon: 'https://static.figma.com/app/icon/1/favicon.svg',
      domain: 'figma.com',
    }
  }

  // 7. Resilient Local Offline Fallback
  let formattedTitle = domain
  try {
    const urlObj = new URL(cleanUrl)
    const pathname = urlObj.pathname.replace(/^\/|\/$/g, '')
    if (pathname) {
      const segments = pathname.split('/')
      const last = segments[segments.length - 1]
      formattedTitle = decodeURIComponent(last).replace(/[-_]/g, ' ')
      formattedTitle = formattedTitle.charAt(0).toUpperCase() + formattedTitle.slice(1)
    }
  } catch {
    // Keep domain
  }

  return {
    url: cleanUrl,
    title: formattedTitle || domain,
    description: `Explore content and resources from ${domain}`,
    image: generateFallbackBanner(domain, formattedTitle),
    favicon: defaultFavicon,
    domain,
  }
}
