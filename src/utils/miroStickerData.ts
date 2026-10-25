/**
 * Miro Stickers, Emojis, Open Photos, and GIFs Catalog
 * Fully supports offline local operation with live online search extensions
 */

export interface MiroSticker {
  id: string
  name: string
  category: 'interactive' | 'simple' | 'cray' | 'disguise' | 'frank' | 'badges'
  svg: string // Scalable SVG data URI
  keywords: string[]
}

export interface CuratedPhoto {
  id: string
  title: string
  photographer: string
  src: string
  thumbnail: string
  width: number
  height: number
  category: string
  tags?: string[]
}

export interface CuratedGif {
  id: string
  title: string
  src: string
  thumbnail: string
  category: string
  tags?: string[]
}

/* =========================================================
   1. MIRO STICKERS (SVG DATA URIS)
   ========================================================= */

function svgToDataUri(svgString: string): string {
  return `data:image/svg+xml;utf8,${encodeURIComponent(svgString.trim())}`
}

export const MIRO_STICKERS: MiroSticker[] = [
  // Interactive 3D / Expressive Stickers (media_1791629668297_7f2e7622.png)
  {
    id: 'interactive_discuss',
    name: "Let's discuss",
    category: 'interactive',
    keywords: ['discuss', 'monster', 'purple', 'talk', 'meeting', 'wave'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
      <defs>
        <linearGradient id="pgrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#c084fc"/>
          <stop offset="100%" stop-color="#9333ea"/>
        </linearGradient>
      </defs>
      <!-- Monster body -->
      <path d="M50 140 C40 100 60 40 100 40 C140 40 160 100 150 140 C145 155 130 160 100 160 C70 160 55 155 50 140 Z" fill="url(#pgrad)"/>
      <!-- Eyes -->
      <circle cx="85" cy="80" r="12" fill="#fff"/>
      <circle cx="85" cy="80" r="6" fill="#1e1b4b"/>
      <circle cx="115" cy="80" r="12" fill="#fff"/>
      <circle cx="115" cy="80" r="6" fill="#1e1b4b"/>
      <!-- Waving hand -->
      <path d="M140 70 C165 40 175 60 150 90" stroke="#c084fc" stroke-width="14" stroke-linecap="round" fill="none"/>
      <!-- Badge: Let's discuss -->
      <rect x="35" y="145" width="130" height="38" rx="10" fill="#312e81"/>
      <text x="100" y="170" font-family="system-ui, sans-serif" font-weight="800" font-size="16" fill="#fff" text-anchor="middle">Let's discuss</text>
    </svg>`),
  },
  {
    id: 'interactive_feedback',
    name: 'Need feedback',
    category: 'interactive',
    keywords: ['feedback', 'creature', 'blue', 'help', 'review'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
      <defs>
        <linearGradient id="bgrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#38bdf8"/>
          <stop offset="100%" stop-color="#0284c7"/>
        </linearGradient>
      </defs>
      <!-- Water ripple -->
      <ellipse cx="100" cy="155" rx="75" ry="18" fill="#0369a1" opacity="0.3"/>
      <ellipse cx="100" cy="150" rx="60" ry="12" fill="#0284c7"/>
      <!-- Creature peeking -->
      <path d="M70 150 C65 85 85 70 100 70 C115 70 135 85 130 150 Z" fill="url(#bgrad)"/>
      <circle cx="90" cy="95" r="9" fill="#fff"/><circle cx="90" cy="95" r="4.5" fill="#0c4a6e"/>
      <circle cx="110" cy="95" r="9" fill="#fff"/><circle cx="110" cy="95" r="4.5" fill="#0c4a6e"/>
      <!-- Flag -->
      <path d="M95 75 L95 30 L160 45 L95 60" fill="#06b6d4" stroke="#0891b2" stroke-width="2"/>
      <text x="128" y="48" font-family="system-ui, sans-serif" font-weight="700" font-size="10" fill="#fff" text-anchor="middle">Need feedback</text>
    </svg>`),
  },
  {
    id: 'interactive_fireball',
    name: 'Cute Flame',
    category: 'interactive',
    keywords: ['fire', 'flame', 'lit', 'cute', 'hot', 'passion'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
      <defs>
        <linearGradient id="fgrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#fbbf24"/>
          <stop offset="50%" stop-color="#f97316"/>
          <stop offset="100%" stop-color="#dc2626"/>
        </linearGradient>
      </defs>
      <!-- Shadow -->
      <ellipse cx="100" cy="165" rx="45" ry="10" fill="#f87171" opacity="0.4"/>
      <!-- Flame Body -->
      <path d="M100 25 C115 55 155 85 155 125 C155 158 130 165 100 165 C70 165 45 158 45 125 C45 85 85 55 100 25 Z" fill="url(#fgrad)"/>
      <!-- Face -->
      <circle cx="85" cy="120" r="7" fill="#1c1917"/>
      <circle cx="115" cy="120" r="7" fill="#1c1917"/>
      <path d="M92 135 Q100 144 108 135" stroke="#1c1917" stroke-width="4" stroke-linecap="round" fill="none"/>
      <!-- Cheeks -->
      <circle cx="75" cy="128" r="6" fill="#fca5a5" opacity="0.8"/>
      <circle cx="125" cy="128" r="6" fill="#fca5a5" opacity="0.8"/>
    </svg>`),
  },
  {
    id: 'interactive_loveit',
    name: 'Love it!',
    category: 'interactive',
    keywords: ['heart', 'love', 'pink', 'favorite', 'badge', 'sticker'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
      <defs>
        <linearGradient id="hgrad" x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stop-color="#f472b6"/>
          <stop offset="100%" stop-color="#db2777"/>
        </linearGradient>
      </defs>
      <!-- 3D Heart -->
      <path d="M100 160 C30 110 30 50 75 40 C95 35 100 55 100 55 C100 55 105 35 125 40 C170 50 170 110 100 160 Z" fill="url(#hgrad)" filter="drop-shadow(0 8px 12px rgba(219,39,119,0.3))"/>
      <!-- Eyes & Smile -->
      <circle cx="80" cy="85" r="8" fill="#fff"/><circle cx="80" cy="85" r="4" fill="#831843"/>
      <circle cx="120" cy="85" r="8" fill="#fff"/><circle cx="120" cy="85" r="4" fill="#831843"/>
      <path d="M92 98 Q100 106 108 98" stroke="#831843" stroke-width="3" stroke-linecap="round" fill="none"/>
      <!-- Label -->
      <rect x="50" y="125" width="100" height="32" rx="8" fill="#ffffff" transform="rotate(-6 100 140)"/>
      <text x="100" y="146" font-family="system-ui, sans-serif" font-weight="900" font-size="14" fill="#db2777" text-anchor="middle" transform="rotate(-6 100 140)">Love it!</text>
    </svg>`),
  },
  {
    id: 'interactive_goodidea',
    name: 'Good Idea',
    category: 'interactive',
    keywords: ['idea', 'thumbs up', 'approve', 'hand', 'blue'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 200 200">
      <!-- 3D Hand Thumbs Up -->
      <rect x="50" y="80" width="100" height="34" rx="8" fill="#2563eb" transform="rotate(-15 100 90)"/>
      <text x="100" y="102" font-family="system-ui, sans-serif" font-weight="800" font-size="14" fill="#fff" text-anchor="middle" transform="rotate(-15 100 90)">Good Idea</text>
      <circle cx="135" cy="135" r="30" fill="#fed7aa"/>
      <path d="M135 105 C145 105 145 125 135 125 L120 125" stroke="#ea580c" stroke-width="12" stroke-linecap="round"/>
      <rect x="95" y="120" width="45" height="35" rx="10" fill="#3b82f6"/>
    </svg>`),
  },

  // Simple Illustrated Miro Stickers (matching media_1791629668297_7f2e7622.png)
  {
    id: 'simple_heart_smile',
    name: 'Heart Smile',
    category: 'simple',
    keywords: ['heart', 'love', 'smile', 'happy', 'pink'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <path d="M60 100 C15 70 15 30 45 22 C58 18 60 32 60 32 C60 32 62 18 75 22 C105 30 105 70 60 100 Z" fill="#f43f5e"/>
      <circle cx="48" cy="48" r="4" fill="#881337"/>
      <circle cx="72" cy="48" r="4" fill="#881337"/>
      <path d="M52 60 Q60 68 68 60" stroke="#881337" stroke-width="3" stroke-linecap="round" fill="none"/>
    </svg>`),
  },
  {
    id: 'simple_flame_face',
    name: 'Fire Emoji',
    category: 'simple',
    keywords: ['fire', 'flame', 'lit', 'hot'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <path d="M60 15 C70 35 95 55 95 80 C95 100 80 105 60 105 C40 105 25 100 25 80 C25 55 50 35 60 15 Z" fill="#f59e0b"/>
      <path d="M60 45 C65 60 80 75 80 88 C80 98 70 102 60 102 C50 102 40 98 40 88 C40 75 55 60 60 45 Z" fill="#ef4444"/>
      <circle cx="50" cy="78" r="3.5" fill="#78350f"/>
      <circle cx="70" cy="78" r="3.5" fill="#78350f"/>
      <path d="M54 88 Q60 94 66 88" stroke="#78350f" stroke-width="2.5" stroke-linecap="round" fill="none"/>
    </svg>`),
  },
  {
    id: 'simple_100',
    name: '100 Percent',
    category: 'simple',
    keywords: ['100', 'percent', 'perfect', 'sparkle', 'blue'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 100">
      <text x="65" y="68" font-family="'Impact', 'Arial Black', sans-serif" font-weight="900" font-size="58" fill="#1e1b4b" letter-spacing="-3">100</text>
      <line x1="15" y1="80" x2="115" y2="80" stroke="#1e1b4b" stroke-width="6" stroke-linecap="round"/>
      <line x1="25" y1="90" x2="105" y2="90" stroke="#1e1b4b" stroke-width="5" stroke-linecap="round"/>
      <polygon points="120,20 123,28 131,31 123,34 120,42 117,34 109,31 117,28" fill="#818cf8"/>
      <polygon points="15,40 17,45 22,47 17,49 15,54 13,49 8,47 13,45" fill="#c084fc"/>
    </svg>`),
  },
  {
    id: 'simple_clapping',
    name: 'Clapping Hands',
    category: 'simple',
    keywords: ['clap', 'applause', 'hands', 'praise', 'yellow'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <path d="M35 50 C35 35 55 35 55 50 L55 80 C55 90 35 90 35 80 Z" fill="#fde047" stroke="#ca8a04" stroke-width="3"/>
      <path d="M60 40 C60 25 80 25 80 40 L80 80 C80 92 60 92 60 80 Z" fill="#facc15" stroke="#ca8a04" stroke-width="3"/>
      <path d="M25 35 L15 25 M40 20 L40 8 M85 20 L95 10 M100 35 L112 25" stroke="#f59e0b" stroke-width="3" stroke-linecap="round"/>
    </svg>`),
  },
  {
    id: 'simple_googly_eyes',
    name: 'Googly Eyes',
    category: 'simple',
    keywords: ['eyes', 'look', 'peek', 'see', 'watching'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 100">
      <!-- Left eye -->
      <circle cx="45" cy="50" r="32" fill="#1e1b4b"/>
      <circle cx="45" cy="50" r="24" fill="#ffffff"/>
      <circle cx="50" cy="50" r="12" fill="#1e1b4b"/>
      <!-- Right eye -->
      <circle cx="95" cy="50" r="32" fill="#1e1b4b"/>
      <circle cx="95" cy="50" r="24" fill="#ffffff"/>
      <circle cx="100" cy="50" r="12" fill="#1e1b4b"/>
    </svg>`),
  },
  {
    id: 'simple_green_thumbsup',
    name: 'Thumbs Up Green',
    category: 'simple',
    keywords: ['thumbs up', 'like', 'approve', 'yes', 'green'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <path d="M45 45 C45 30 60 25 65 35 L65 55 L85 55 C95 55 95 70 85 75 L85 95 C85 105 45 105 45 95 Z" fill="#86efac" stroke="#16a34a" stroke-width="4" stroke-linejoin="round"/>
      <rect x="25" y="55" width="18" height="42" rx="4" fill="#4ade80" stroke="#16a34a" stroke-width="4"/>
      <line x1="75" y1="20" x2="75" y2="10" stroke="#16a34a" stroke-width="3" stroke-linecap="round"/>
      <line x1="90" y1="30" x2="98" y2="24" stroke="#16a34a" stroke-width="3" stroke-linecap="round"/>
    </svg>`),
  },
  {
    id: 'simple_review_badge',
    name: 'REVIEW Badge',
    category: 'simple',
    keywords: ['review', 'check', 'badge', 'inspect', 'blue'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100">
      <rect x="15" y="20" width="130" height="60" rx="30" fill="#2563eb"/>
      <circle cx="45" cy="50" r="18" fill="#ffffff"/>
      <circle cx="45" cy="50" r="9" fill="#1e1b4b"/>
      <circle cx="115" cy="50" r="18" fill="#ffffff"/>
      <circle cx="115" cy="50" r="9" fill="#1e1b4b"/>
      <rect x="35" y="36" width="90" height="28" rx="6" fill="#1d4ed8"/>
      <text x="80" y="56" font-family="system-ui, sans-serif" font-weight="900" font-size="15" fill="#ffffff" text-anchor="middle" letter-spacing="1">REVIEW</text>
    </svg>`),
  },
  {
    id: 'simple_lightbulb_idea',
    name: 'Idea Lightbulb',
    category: 'simple',
    keywords: ['idea', 'lightbulb', 'inspiration', 'eureka', 'yellow'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <path d="M60 20 C42 20 32 35 35 52 C37 62 48 72 48 82 L72 82 C72 72 83 62 85 52 C88 35 78 20 60 20 Z" fill="#fde047" stroke="#0f172a" stroke-width="4"/>
      <line x1="50" y1="90" x2="70" y2="90" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/>
      <line x1="53" y1="98" x2="67" y2="98" stroke="#0f172a" stroke-width="4" stroke-linecap="round"/>
      <line x1="60" y1="10" x2="60" y2="2" stroke="#eab308" stroke-width="4" stroke-linecap="round"/>
      <line x1="25" y1="25" x2="16" y2="18" stroke="#eab308" stroke-width="4" stroke-linecap="round"/>
      <line x1="95" y1="25" x2="104" y2="18" stroke="#eab308" stroke-width="4" stroke-linecap="round"/>
    </svg>`),
  },
  {
    id: 'simple_thankyou',
    name: 'Thank You',
    category: 'simple',
    keywords: ['thank you', 'thanks', 'gratitude', 'heart', 'rose'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 100">
      <text x="80" y="45" font-family="'Arial Black', sans-serif" font-weight="900" font-size="24" fill="#0f172a" text-anchor="middle">THANK</text>
      <text x="80" y="78" font-family="'Arial Black', sans-serif" font-weight="900" font-size="28" fill="#e11d48" text-anchor="middle">YOU</text>
      <circle cx="80" cy="88" r="5" fill="#f43f5e"/>
    </svg>`),
  },
  {
    id: 'simple_powerful',
    name: 'Powerful Fist',
    category: 'simple',
    keywords: ['power', 'fist', 'strong', 'yes', 'we can'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 120">
      <text x="70" y="22" font-family="system-ui, sans-serif" font-weight="900" font-size="15" fill="#e11d48" text-anchor="middle" letter-spacing="1">POWERFUL</text>
      <!-- Fist -->
      <path d="M55 45 C55 35 75 35 85 45 L85 85 C85 98 55 98 55 85 Z" fill="#854d0e" stroke="#1c1917" stroke-width="3"/>
      <path d="M48 60 L92 60" stroke="#1c1917" stroke-width="3"/>
      <path d="M48 72 L92 72" stroke="#1c1917" stroke-width="3"/>
      <!-- Radiating lines -->
      <line x1="35" y1="45" x2="25" y2="40" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
      <line x1="105" y1="45" x2="115" y2="40" stroke="#0f172a" stroke-width="3" stroke-linecap="round"/>
    </svg>`),
  },
  {
    id: 'simple_wow_badge',
    name: 'WOW Badge',
    category: 'simple',
    keywords: ['wow', 'amazing', 'super', 'burst'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 100">
      <!-- Starburst -->
      <polygon points="70,10 82,30 105,25 98,48 120,60 98,72 105,95 82,90 70,110 58,90 35,95 42,72 20,60 42,48 35,25 58,30" fill="#3b82f6"/>
      <text x="70" y="68" font-family="'Impact', 'Arial Black', sans-serif" font-weight="900" font-size="32" fill="#ffffff" text-anchor="middle" letter-spacing="1">WOW!</text>
    </svg>`),
  },
  {
    id: 'simple_help_buoy',
    name: 'HELP Lifebuoy',
    category: 'simple',
    keywords: ['help', 'lifebuoy', 'support', 'sos', 'rescue'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <circle cx="60" cy="60" r="45" fill="#ef4444"/>
      <circle cx="60" cy="60" r="22" fill="#ffffff"/>
      <path d="M60 15 L60 38 M60 82 L60 105 M15 60 L38 60 M82 60 L105 60" stroke="#ffffff" stroke-width="12"/>
      <text x="60" y="66" font-family="system-ui, sans-serif" font-weight="900" font-size="14" fill="#0f172a" text-anchor="middle">HELP!</text>
    </svg>`),
  },
]

/* =========================================================
   2. CURATED OPEN PUBLIC PHOTOS (Unsplash / Openverse)
   ========================================================= */

export const CURATED_OPEN_PHOTOS: CuratedPhoto[] = [
  {
    id: 'photo_1',
    title: 'Modern Architecture Minimalist Facade',
    photographer: 'Simone Hutsch',
    src: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=1200&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=400&q=80',
    width: 1200,
    height: 800,
    category: 'architecture',
    tags: ['architecture', 'building', 'minimal', 'facade', 'modern', 'lines', 'design'],
  },
  {
    id: 'photo_2',
    title: 'Creative Team Design Sprint & Sticky Notes',
    photographer: 'You X Ventures',
    src: 'https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=1200&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=400&q=80',
    width: 1200,
    height: 800,
    category: 'design',
    tags: ['design', 'team', 'meeting', 'sticky', 'postit', 'brainstorm', 'work', 'agile'],
  },
  {
    id: 'photo_3',
    title: 'Abstract Fluid 3D Holographic Gradient',
    photographer: 'Milad Fakurian',
    src: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=1200&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=400&q=80',
    width: 1200,
    height: 800,
    category: 'abstract',
    tags: ['abstract', 'gradient', 'fluid', '3d', 'color', 'background', 'art', 'modern'],
  },
  {
    id: 'photo_4',
    title: 'Serene Misty Forest Pines Nature',
    photographer: 'Thomas Morse',
    src: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=1200&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1448375240586-882707db888b?auto=format&fit=crop&w=400&q=80',
    width: 1200,
    height: 800,
    category: 'nature',
    tags: ['nature', 'forest', 'trees', 'mist', 'fog', 'green', 'peaceful', 'woods'],
  },
  {
    id: 'photo_5',
    title: 'Clean UI Workspace with Coffee & Laptop',
    photographer: 'Corinne Kutz',
    src: 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=1200&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1499750310107-5fef28a66643?auto=format&fit=crop&w=400&q=80',
    width: 1200,
    height: 800,
    category: 'workspace',
    tags: ['workspace', 'desk', 'laptop', 'coffee', 'computer', 'minimal', 'work', 'clean'],
  },
  {
    id: 'photo_6',
    title: 'Happy Smiling Woman Portrait',
    photographer: 'Michael Dam',
    src: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=1200&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1494790108377-be9c29b29330?auto=format&fit=crop&w=400&q=80',
    width: 1200,
    height: 800,
    category: 'people',
    tags: ['smile', 'happy', 'smiling', 'face', 'portrait', 'woman', 'people', 'joy'],
  },
  {
    id: 'photo_7',
    title: 'Cute Adorable Pet Cat Kitten',
    photographer: 'Kari Shea',
    src: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=1200&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1514888286974-6c03e2ca1dba?auto=format&fit=crop&w=400&q=80',
    width: 1200,
    height: 800,
    category: 'animals',
    tags: ['cat', 'kitten', 'pet', 'animal', 'cute', 'feline', 'kitty'],
  },
  {
    id: 'photo_8',
    title: 'Happy Golden Dog Outdoors',
    photographer: 'Berkay Gumustekin',
    src: 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=1200&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1543466835-00a7907e9de1?auto=format&fit=crop&w=400&q=80',
    width: 1200,
    height: 800,
    category: 'animals',
    tags: ['dog', 'puppy', 'pet', 'animal', 'happy', 'smile', 'outdoor', 'canine'],
  },
  {
    id: 'photo_9',
    title: 'Vibrant Neon Cyberpunk Street Night',
    photographer: 'Aleksandar Pasaric',
    src: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=1200&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1509198397868-475647b2a1e5?auto=format&fit=crop&w=400&q=80',
    width: 1200,
    height: 800,
    category: 'tech',
    tags: ['tech', 'neon', 'night', 'cyberpunk', 'city', 'lights', 'future'],
  },
  {
    id: 'photo_10',
    title: 'Warm Fresh Coffee Cup Foam Art',
    photographer: 'Nathan Dumlao',
    src: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=1200&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1509042239860-f550ce710b93?auto=format&fit=crop&w=400&q=80',
    width: 1200,
    height: 800,
    category: 'food',
    tags: ['coffee', 'cup', 'latte', 'warm', 'cafe', 'morning', 'drink', 'art'],
  },
  {
    id: 'photo_11',
    title: 'Colorful Contemporary Modern Canvas Art',
    photographer: 'Steve Johnson',
    src: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?auto=format&fit=crop&w=1200&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1579783902614-a3fb3927b675?auto=format&fit=crop&w=400&q=80',
    width: 1200,
    height: 800,
    category: 'abstract',
    tags: ['art', 'painting', 'creative', 'colors', 'abstract', 'canvas', 'design'],
  },
  {
    id: 'photo_12',
    title: 'Mountain Lake Sunrise Reflections',
    photographer: 'Luca Bravo',
    src: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=1200&q=80',
    thumbnail: 'https://images.unsplash.com/photo-1506744038136-46273834b3fb?auto=format&fit=crop&w=400&q=80',
    width: 1200,
    height: 800,
    category: 'nature',
    tags: ['nature', 'mountain', 'lake', 'water', 'sunrise', 'reflection', 'landscape'],
  },
]

/* =========================================================
   3. CURATED TRENDING GIFS (Reaction GIFs with Keyword Tags)
   ========================================================= */

export const CURATED_GIFS: CuratedGif[] = [
  {
    id: 'gif_celebrate',
    title: 'Confetti Celebration Party',
    src: 'https://media.giphy.com/media/26u4cqiYI30juCOGY/giphy.gif',
    thumbnail: 'https://media.giphy.com/media/26u4cqiYI30juCOGY/200w.gif',
    category: 'celebrate',
    tags: ['celebrate', 'party', 'confetti', 'happy', 'yay', 'congrats', 'cheer'],
  },
  {
    id: 'gif_applause',
    title: 'Standing Ovation Applause Clapping',
    src: 'https://media.giphy.com/media/l3q2XhfQ8oCkm1GhO/giphy.gif',
    thumbnail: 'https://media.giphy.com/media/l3q2XhfQ8oCkm1GhO/200w.gif',
    category: 'applause',
    tags: ['applause', 'clapping', 'clap', 'bravo', 'cheer', 'proud', 'smile'],
  },
  {
    id: 'gif_laugh',
    title: 'Hilarious Laughing Laugh',
    src: 'https://media.giphy.com/media/10JhviFuU2gWD6/giphy.gif',
    thumbnail: 'https://media.giphy.com/media/10JhviFuU2gWD6/200w.gif',
    category: 'happy',
    tags: ['laugh', 'laughing', 'lol', 'haha', 'funny', 'hilarious', 'smile', 'happy', 'rofl'],
  },
  {
    id: 'gif_thumbsup',
    title: 'Super Thumbs Up Approval',
    src: 'https://media.giphy.com/media/111ebonMs90YLu/giphy.gif',
    thumbnail: 'https://media.giphy.com/media/111ebonMs90YLu/200w.gif',
    category: 'yes',
    tags: ['thumbs up', 'thumb', 'yes', 'agree', 'approve', 'like', 'good', 'ok', 'smile'],
  },
  {
    id: 'gif_cat_vibing',
    title: 'Vibing Cat Head Bop',
    src: 'https://media.giphy.com/media/JIX9t2j0ZTN9S/giphy.gif',
    thumbnail: 'https://media.giphy.com/media/JIX9t2j0ZTN9S/200w.gif',
    category: 'cat',
    tags: ['cat', 'kitten', 'pet', 'animal', 'vibing', 'bop', 'funny', 'cool', 'music'],
  },
  {
    id: 'gif_mindblown',
    title: 'Mind Blown Galaxy Explosion',
    src: 'https://media.giphy.com/media/26ufdipQqU2lhNA4g/giphy.gif',
    thumbnail: 'https://media.giphy.com/media/26ufdipQqU2lhNA4g/200w.gif',
    category: 'mindblown',
    tags: ['mind blown', 'explosion', 'galaxy', 'wow', 'shock', 'amazing', 'brain'],
  },
  {
    id: 'gif_dancing',
    title: 'Happy Friday Dancing',
    src: 'https://media.giphy.com/media/blSTtZehjAZ8I/giphy.gif',
    thumbnail: 'https://media.giphy.com/media/blSTtZehjAZ8I/200w.gif',
    category: 'dancing',
    tags: ['dance', 'dancing', 'happy', 'groove', 'fun', 'celebrate', 'party'],
  },
  {
    id: 'gif_thinking',
    title: 'Deep Thinking Math Equations',
    src: 'https://media.giphy.com/media/d3mlE7uhX8KFgEmY/giphy.gif',
    thumbnail: 'https://media.giphy.com/media/d3mlE7uhX8KFgEmY/200w.gif',
    category: 'thinking',
    tags: ['thinking', 'think', 'math', 'hmm', 'smart', 'brain', 'question', 'calculate'],
  },
  {
    id: 'gif_yes_nod',
    title: 'Definite Yes Nod of Approval',
    src: 'https://media.giphy.com/media/n4oKYFlAcv2AU/giphy.gif',
    thumbnail: 'https://media.giphy.com/media/n4oKYFlAcv2AU/200w.gif',
    category: 'yes',
    tags: ['yes', 'nod', 'agree', 'exactly', 'correct', 'right', 'approve'],
  },
  {
    id: 'gif_highfive',
    title: 'Epic Team High Five',
    src: 'https://media.giphy.com/media/3oEjHV0z8S7WM4MwnK/giphy.gif',
    thumbnail: 'https://media.giphy.com/media/3oEjHV0z8S7WM4MwnK/200w.gif',
    category: 'celebrate',
    tags: ['high five', 'team', 'cheer', 'partnership', 'yay', 'celebrate', 'friends'],
  },
  {
    id: 'gif_popcorn',
    title: 'Eating Popcorn Watching Drama',
    src: 'https://media.giphy.com/media/t3dLl0TGHCxTG/giphy.gif',
    thumbnail: 'https://media.giphy.com/media/t3dLl0TGHCxTG/200w.gif',
    category: 'reaction',
    tags: ['popcorn', 'watching', 'drama', 'entertaining', 'movie', 'reaction'],
  },
  {
    id: 'gif_typing',
    title: 'Fast Keyboard Hacker Typing',
    src: 'https://media.giphy.com/media/unQ3IJU2RG7DO/giphy.gif',
    thumbnail: 'https://media.giphy.com/media/unQ3IJU2RG7DO/200w.gif',
    category: 'work',
    tags: ['work', 'typing', 'code', 'keyboard', 'computer', 'fast', 'hacker'],
  },
]

/* =========================================================
   4. COMPREHENSIVE CATEGORIZED EMOJIS
   ========================================================= */

export interface EmojiCategory {
  id: string
  name: string
  icon: string
  emojis: string[]
}

export const EMOJI_CATEGORIES: EmojiCategory[] = [
  {
    id: 'recent',
    name: 'Recent',
    icon: '🕒',
    emojis: ['👍', '❤️', '💡', '🔥', '⭐', '🎉', '🚀', '✅', '👀', '❌', '❓', '😃', '🥳', '😍', '👏', '💯'],
  },
  {
    id: 'smileys',
    name: 'Smileys & People',
    icon: '😃',
    emojis: [
      '😀', '😃', '😄', '😁', '😆', '😅', '🤣', '😂', '🙂', '🙃', '😉', '😊', '😇', '🥰', '😍', '🤩',
      '😘', '😗', '😋', '😛', '😜', '🤪', '😝', '🤑', '🤗', '🤭', '🤫', '🤔', '🤐', '🤨', '😐', '😑',
      '😶', '😏', '😒', '🙄', '😬', '🤥', '😌', '😔', '😪', '🤤', '😴', '😷', '🤒', '🤕', '🤢', '🤮',
      '🤧', '🥵', '🥶', '🥴', '😵', '🤯', '🤠', '🥳', '😎', '🤓', '🧐', '😕', '😟', '🙁', '😮', '😯',
      '😲', '😳', '🥺', '😦', '😧', '😨', '😰', '😥', '😢', '😭', '😱', '😖', '😣', '😞', '😓', '😩',
      '😫', '🥱', '😤', '😡', '😠', '🤬', '😈', '👿', '💀', '☠️', '💩', '🤡', '👹', '👺', '👻', '👽',
      '👾', '🤖', '😺', '😸', '😹', '😻', '😼', '😽', '🙀', '😿', '😾', '👋', '🤚', '🖐️', '✋', '🖖',
      '👌', '🤌', '🤏', '✌️', '🤞', '🤟', '🤘', '🤙', '👈', '👉', '👆', '🖕', '👇', '☝️', '👍', '👎',
      '✊', '👊', '🤛', '🤜', '👏', '🙌', '👐', '🤲', '🤝', '🙏', '✍️', '💅', '🤳', '💪', '🦾', '🦿',
    ],
  },
  {
    id: 'nature',
    name: 'Animals & Nature',
    icon: '🍃',
    emojis: [
      '🐶', '🐱', '🐭', '🐹', '🐰', '🦊', '🐻', '🐼', '🐨', '🐯', '🦁', '🐮', '🐷', '🐸', '🐵', '🐔',
      '🐧', '🐦', '🦆', '🦅', '🦉', '🦇', '🐺', '🐗', '🐴', '🦄', '🐝', '🐛', '🦋', '🐌', '🐞', '🐜',
      '🐢', '🐍', '🐙', '🦑', '🦐', '🦀', '🐡', '🐠', '🐟', '🐬', '🐳', '🦈', '🐊', '🐅', '🐆', '🦓',
      '🦍', '🐘', '🦏', '🐪', '🦒', '🦘', '🌲', '🌳', '🌴', '🌵', '🌾', '🌿', '☘️', '🍀', '🍁', '🍂',
      '🍃', '🌸', '🌹', '🌻', '🌼', '🌷', '🌱', '🪴', '🍄', '🌍', '🌎', '🌏', '🌕', '🌙', '⭐', '☀️',
    ],
  },
  {
    id: 'food',
    name: 'Food & Drink',
    icon: '🍔',
    emojis: [
      '🍏', '🍎', '🍐', '🍊', '🍋', '🍌', '🍉', '🍇', '🍓', '🫐', '🍒', '🍑', '🥭', '🍍', '🥥', '🥝',
      '🍅', '🥑', '🥦', '🌽', '🥕', '🥔', '🥐', '🍞', '🥖', '🥨', '🧀', '🍳', '🥞', '🧇', '🥓', '🍔',
      '🍟', '🍕', '🌭', '🥪', '🌮', '🌯', '🥗', '🍝', '🍜', '🍲', '🍣', '🍱', '🥟', '🍤', '🍙', '🍦',
      '🍧', '🍨', '🍩', '🍪', '🎂', '🍰', '🧁', '🥧', '🍫', '🍬', '🍭', '🍮', '🍯', '🍼', '🥛', '☕',
      '🫖', '🍵', '🍶', '🍾', '🍷', '🍸', '🍹', '🍺', '🍻', '🥂', '🥃', '🥤', '🧋', '🧃', '🧉', '🧊',
    ],
  },
  {
    id: 'activity',
    name: 'Activity',
    icon: '⚽',
    emojis: [
      '⚽', '🏀', '🏈', '⚾', '🥎', '🎾', '🏐', '🏉', '🥏', '🎱', '🏓', '🏸', '🏒', '🥊', '🥋', '🛹',
      '🛼', '⛳', '🎯', '🏹', '🎣', '🤿', '🎿', '🏂', '🏋️', '🤸', '🧗', '🚵', '🚴', '🏆', '🥇', '🥈',
      '🥉', '🏅', '🎖️', '🎫', '🎟️', '🎪', '🎭', '🎨', '🎬', '🎤', '🎧', '🎼', '🎹', '🥁', '🎷', '🎺',
      '🎸', '🎻', '🎲', '♟️', '🎳', '🎮', '🎰', '🧩',
    ],
  },
  {
    id: 'travel',
    name: 'Travel & Places',
    icon: '🚌',
    emojis: [
      '🚗', '🚕', '🚙', '🚌', '🚎', '🏎️', '🚓', '🚑', '🚒', '🚐', '🛻', '🚚', '🚛', '🚜', '🛵', '🏍️',
      '🛺', '🚲', '🛴', '🚨', '🚥', '🚦', '⚓', '⛵', '🚤', '🚢', '✈️', '🛫', '🛬', '🪂', '🚁', '🚀',
      '🛸', '🛰️', '🚉', '🚇', '🚆', '🚅', '🚂', '🏠', '🏡', '🏢', '🏣', '🏥', '🏦', '🏨', '🏰', '🗼',
      '🗽', '⛪', '🕌', '⛺', '🌅', '🌄', '🌆', '🌇', '🌃', '🌉',
    ],
  },
  {
    id: 'objects',
    name: 'Objects',
    icon: '💡',
    emojis: [
      '💡', '🔦', '🕯️', '💵', '💰', '💳', '💎', '⚖️', '🧰', '🔧', '🔨', '🛠️', '⚙️', '🧲', '💣', '🛡️',
      '🔮', '🔭', '🔬', '💊', '💉', '🩹', '🩺', '🧬', '🧪', '🧹', '🔑', '🔒', '🔓', '🔔', '🔕', '📱',
      '💻', '🖥️', '🖨️', '⌨️', '🖱️', '💾', '💿', '📷', '📹', '📼', '📻', '📺', '⏰', '⏱️', '⏳', '📡',
      '🔋', '🔌', '📦', '📫', '📝', '📁', '📂', '📅', '📊', '📈', '📌', '📎', '✂️', '📐', '🔒', '🖊️',
    ],
  },
  {
    id: 'symbols',
    name: 'Symbols',
    icon: '🔣',
    emojis: [
      '❤️', '🧡', '💛', '💚', '💙', '💜', '🖤', '🤍', '🤎', '💔', '❣️', '💕', '💞', '💓', '💗', '💖',
      '💘', '💝', '✨', '⭐', '🌟', '💫', '💥', '💢', '💦', '💨', '💬', '💭', '🗯️', '💯', '💤', '🛑',
      '⛔', '🚫', '⚠️', '☢️', '☣️', '⬆️', '↗️', '➡️', '↘️', '⬇️', '↙️', '⬅️', '↖️', '↕️', '↔️', '🔄',
      '▶️', '⏸️', '⏹️', '⏺️', '🔀', '🔁', '🔂', '❓', '❔', '❕', '❗', '‼️', '⁉️', '✅', '✔️', '❌',
      '❎', '➕', '➖', '➗', '♾️', '💲', '💱', '™️', '©️', '®️', '👁️‍🗨️', '🏁', '🚩', '🎌', '🏴', '🏳️',
    ],
  },
]

export const ALL_EMOJIS: string[] = Array.from(
  new Set(
    EMOJI_CATEGORIES.filter((c) => c.id !== 'recent').flatMap((c) => c.emojis)
  )
)

export const EMOJI_KEYWORDS: Record<string, string[]> = {
  // --- Smileys & Faces ---
  '😀': ['grinning', 'smile', 'happy', 'face', 'smiley', 'smileys', 'joy'],
  '😃': ['smiley', 'smile', 'happy', 'laugh', 'open', 'joy', 'smileys'],
  '😄': ['smile', 'happy', 'laugh', 'eye', 'joy', 'smileys', 'cheerful'],
  '😁': ['grin', 'beaming', 'smile', 'happy', 'teeth', 'smileys'],
  '😆': ['laugh', 'lol', 'happy', 'haha', 'xd', 'smileys', 'cackle'],
  '😅': ['sweat', 'smile', 'relief', 'nervous', 'whew', 'smileys'],
  '🤣': ['rofl', 'laughing', 'lol', 'floor', 'rolling', 'haha', 'smileys'],
  '😂': ['joy', 'tears', 'crying', 'laugh', 'lol', 'haha', 'smileys'],
  '🙂': ['slightly', 'smile', 'happy', 'ok', 'fine', 'smileys'],
  '🙃': ['upside down', 'silly', 'irony', 'smile', 'smileys'],
  '😉': ['wink', 'flirt', 'joke', 'playful', 'smileys'],
  '😊': ['blush', 'smile', 'warm', 'happy', 'sweet', 'smileys'],
  '😇': ['innocent', 'angel', 'halo', 'good', 'pure'],
  '🥰': ['love', 'hearts', 'crush', 'warm', 'adore', 'romantic'],
  '😍': ['heart eyes', 'love', 'crush', 'adore', 'romantic', 'in love'],
  '🤩': ['star struck', 'excited', 'wow', 'star', 'eyes', 'amazing'],
  '😘': ['kiss', 'blow kiss', 'love', 'muah', 'affection'],
  '😋': ['yum', 'delicious', 'tongue', 'food', 'tasty', 'savory'],
  '😜': ['winking', 'tongue', 'crazy', 'joke', 'mischief'],
  '🤪': ['zany', 'goofy', 'crazy', 'wild', 'wacko'],
  '😝': ['squinting', 'tongue', 'playful', 'silly'],
  '🤑': ['money', 'rich', 'dollar', 'cash', 'wealth'],
  '🤗': ['hugging', 'hug', 'warm', 'open', 'embrace', 'support'],
  '🤭': ['hand over mouth', 'giggle', 'oops', 'secret'],
  '🤫': ['shh', 'quiet', 'secret', 'silence', 'hush'],
  '🤔': ['thinking', 'hmm', 'wonder', 'curious', 'think', 'idea', 'ponder'],
  '🤐': ['zipper', 'silent', 'secret', 'quiet', 'sealed'],
  '🤨': ['raised eyebrow', 'skeptical', 'doubt', 'suspicious'],
  '😐': ['neutral', 'meh', 'straight face', 'blank'],
  '😑': ['expressionless', 'blank', 'unimpressed'],
  '😶': ['no mouth', 'silent', 'speechless'],
  '😏': ['smirk', 'cool', 'flirt', 'sneaky'],
  '😒': ['unamused', 'bored', 'annoyed', 'displeased'],
  '🙄': ['eye roll', 'whatever', 'annoyed', 'sarcastic'],
  '😬': ['grimacing', 'awkward', 'oops', 'nervous'],
  '🤥': ['lying', 'pinocchio', 'lie', 'dishonest'],
  '😌': ['relieved', 'peace', 'calm', 'zen', 'chill'],
  '😔': ['pensive', 'sad', 'down', 'depressed'],
  '😪': ['sleepy', 'tired', 'drop', 'snooze'],
  '🤤': ['drooling', 'hungry', 'tasty', 'craving'],
  '😴': ['sleeping', 'zzz', 'tired', 'rest', 'bed'],
  '😷': ['mask', 'sick', 'covid', 'ill', 'doctor'],
  '🤒': ['thermometer', 'sick', 'fever', 'ill'],
  '🤕': ['bandage', 'hurt', 'headache', 'injury'],
  '🤢': ['nauseated', 'gross', 'sick', 'disgust'],
  '🤮': ['vomit', 'barf', 'puke', 'gross', 'nausea'],
  '🤧': ['sneezing', 'cold', 'tissue', 'allergies'],
  '🥵': ['hot', 'heat', 'sweat', 'summer', 'fever'],
  '🥶': ['cold', 'freezing', 'winter', 'ice', 'chilly'],
  '🥴': ['woozy', 'dizzy', 'drunk', 'intoxicated'],
  '😵': ['dizzy', 'faint', 'star', 'knockout'],
  '🤯': ['mind blown', 'exploding head', 'wow', 'shock', 'brain'],
  '🤠': ['cowboy', 'hat', 'yeehaw', 'western'],
  '🥳': ['partying', 'party', 'celebrate', 'horn', 'birthday', 'tada'],
  '😎': ['sunglasses', 'cool', 'awesome', 'swag'],
  '🤓': ['nerd', 'glasses', 'geek', 'smart', 'code'],
  '🧐': ['monocle', 'curious', 'examine', 'detective'],
  '😕': ['confused', 'unsure', 'perplexed'],
  '😟': ['worried', 'nervous', 'anxious', 'concerned'],
  '🙁': ['slightly sad', 'frown', 'unhappy'],
  '😮': ['open mouth', 'surprised', 'wow', 'shocked'],
  '😯': ['hushed', 'surprised', 'stunned'],
  '😲': ['astonished', 'shocked', 'gasp'],
  '😳': ['flushed', 'embarrassed', 'blush', 'shy'],
  '🥺': ['pleading', 'puppy eyes', 'beg', 'cute', 'please'],
  '😦': ['frowning', 'open mouth', 'stunned'],
  '😧': ['anguished', 'stunned', 'hurt'],
  '😨': ['fearful', 'scared', 'frightened', 'spooked'],
  '😰': ['anxious', 'sweat', 'nervous', 'scared'],
  '😥': ['sad', 'relieved', 'cry', 'whew'],
  '😢': ['crying', 'tear', 'sad', 'heartbroken'],
  '😭': ['loudly crying', 'sob', 'sad', 'tears', 'bawling'],
  '😱': ['screaming', 'scared', 'horror', 'shock', 'fear'],
  '😖': ['confounded', 'frustrated', 'struggling'],
  '😣': ['persevering', 'struggle', 'pain'],
  '😞': ['disappointed', 'down', 'sad'],
  '😓': ['downcast', 'sweat', 'tired', 'defeated'],
  '😩': ['weary', 'tired', 'done', 'frustrated'],
  '😫': ['tired', 'exhausted', 'overwhelmed'],
  '🥱': ['yawning', 'bored', 'tired', 'sleepy'],
  '😤': ['triumph', 'proud', 'steam', 'huff', 'determined'],
  '😡': ['pouting', 'angry', 'mad', 'rage', 'furious'],
  '😠': ['angry', 'mad', 'furious', 'annoyed'],
  '🤬': ['cursing', 'swearing', 'angry', 'rage', 'swear'],
  '😈': ['devil', 'mischievous', 'purple', 'evil', 'naughty'],
  '👿': ['angry devil', 'demon', 'mad', 'evil'],
  '💀': ['skull', 'dead', 'skeleton', 'death', 'danger'],
  '☠️': ['crossbones', 'danger', 'poison', 'pirate'],
  '💩': ['poop', 'poo', 'funny', 'crap'],
  '🤡': ['clown', 'circus', 'fool', 'joker'],
  '👻': ['ghost', 'halloween', 'spooky', 'boo'],
  '👽': ['alien', 'ufo', 'space', 'extraterrestrial'],
  '👾': ['monster', 'alien', 'game', 'arcade', 'retro'],
  '🤖': ['robot', 'bot', 'tech', 'ai', 'android'],
  '😺': ['cat', 'smile', 'happy cat', 'kitten'],
  '😸': ['grinning cat', 'smile cat', 'happy'],
  '😹': ['cat tears of joy', 'laugh cat', 'lol'],
  '😻': ['cat heart eyes', 'love cat', 'adore'],
  '😼': ['smirk cat', 'wry cat'],
  '😽': ['kissing cat', 'affection'],
  '🙀': ['weary cat', 'scared cat', 'shocked'],
  '😿': ['crying cat', 'sad cat', 'tears'],
  '😾': ['pouting cat', 'grumpy cat', 'mad'],

  // --- Gestures & People ---
  '👋': ['wave', 'hello', 'hi', 'bye', 'hand', 'greeting'],
  '🤚': ['raised back of hand', 'stop', 'hand'],
  '🖐️': ['hand with fingers splayed', 'five', 'high five'],
  '✋': ['raised hand', 'stop', 'high five'],
  '🖖': ['vulcan', 'spock', 'peace', 'star trek'],
  '👌': ['ok', 'perfect', 'fine', 'approved', 'good'],
  '🤌': ['pinched fingers', 'italian', 'what', 'gesture'],
  '🤏': ['pinching hand', 'small', 'little', 'tiny'],
  '✌️': ['victory', 'peace', 'two'],
  '🤞': ['crossed fingers', 'luck', 'hope', 'wish'],
  '🤟': ['love you', 'gesture', 'rock'],
  '🤘': ['rock on', 'horns', 'metal', 'cool'],
  '🤙': ['call me', 'shaka', 'hang loose', 'phone'],
  '👈': ['point left', 'finger', 'direction'],
  '👉': ['point right', 'finger', 'direction'],
  '👆': ['point up', 'finger', 'above'],
  '🖕': ['middle finger', 'rude'],
  '👇': ['point down', 'finger', 'below'],
  '☝️': ['index point up', 'one', 'attention'],
  '👍': ['thumbs up', 'approve', 'like', 'yes', 'good', 'agree', 'thumb'],
  '👎': ['thumbs down', 'disapprove', 'dislike', 'no', 'bad', 'thumb'],
  '✊': ['raised fist', 'power', 'solidarity'],
  '👊': ['fist bump', 'punch', 'bro'],
  '🤛': ['left fist', 'fist bump'],
  '🤜': ['right fist', 'fist bump'],
  '👏': ['clap', 'applause', 'bravo', 'cheer', 'clapping'],
  '🙌': ['raising hands', 'celebrate', 'praise', 'hooray'],
  '👐': ['open hands', 'hug'],
  '🤲': ['palms together', 'pray', 'dua'],
  '🤝': ['handshake', 'deal', 'agreement', 'partner'],
  '🙏': ['pray', 'please', 'thanks', 'namaste', 'hope'],
  '💪': ['biceps', 'strong', 'muscle', 'workout', 'power', 'fitness'],
  '🧠': ['brain', 'smart', 'intelligence', 'mind', 'idea'],
  '👀': ['eyes', 'looking', 'see', 'watch', 'peek'],
  '👁️': ['eye', 'vision', 'look'],
  '👅': ['tongue', 'taste', 'lick'],
  '👄': ['mouth', 'lips', 'kiss'],

  // --- Animals & Nature ---
  '🐶': ['dog', 'puppy', 'pet', 'animal', 'canine'],
  '🐱': ['cat', 'kitten', 'pet', 'animal', 'feline'],
  '🐭': ['mouse', 'rodent', 'rat'],
  '🐹': ['hamster', 'pet', 'cute'],
  '🐰': ['rabbit', 'bunny', 'animal'],
  '🦊': ['fox', 'clever', 'animal'],
  '🐻': ['bear', 'animal', 'grizzly'],
  '🐼': ['panda', 'bear', 'cute'],
  '🐨': ['koala', 'australia', 'bear'],
  '🐯': ['tiger', 'wild', 'cat', 'stripes'],
  '🦁': ['lion', 'king', 'cat', 'wild'],
  '🐮': ['cow', 'cattle', 'farm', 'milk'],
  '🐷': ['pig', 'pork', 'farm'],
  '🐸': ['frog', 'toad', 'amphibian', 'green'],
  '🐵': ['monkey', 'ape', 'jungle'],
  '🐔': ['chicken', 'rooster', 'hen', 'farm'],
  '🐧': ['penguin', 'antarctica', 'bird', 'ice'],
  '🐦': ['bird', 'flying', 'tweet'],
  '🐤': ['baby chick', 'cute', 'bird'],
  '🦆': ['duck', 'quack', 'water'],
  '🦅': ['eagle', 'freedom', 'bird'],
  '🦉': ['owl', 'wise', 'night', 'bird'],
  '🦇': ['bat', 'vampire', 'halloween'],
  '🐺': ['wolf', 'pack', 'wild', 'howl'],
  '🐗': ['boar', 'pig', 'wild'],
  '🐴': ['horse', 'farm', 'equine', 'ride'],
  '🦄': ['unicorn', 'magic', 'startup', 'fantasy'],
  '🐝': ['bee', 'honey', 'honeybee', 'insect'],
  '🐛': ['bug', 'caterpillar', 'insect', 'code'],
  '🦋': ['butterfly', 'insect', 'nature', 'wings'],
  '🐌': ['snail', 'slow', 'shell'],
  '🐞': ['ladybug', 'beetle', 'lucky'],
  '🐜': ['ant', 'tiny', 'bug'],
  '🦟': ['mosquito', 'bug', 'bite'],
  '🐢': ['turtle', 'slow', 'reptile', 'green'],
  '🐍': ['snake', 'python', 'reptile'],
  '🦎': ['lizard', 'reptile'],
  '🐙': ['octopus', 'tentacles', 'sea', 'ocean'],
  '🦑': ['squid', 'calamari', 'sea'],
  '🦐': ['shrimp', 'seafood'],
  '🦞': ['lobster', 'seafood', 'crab'],
  '🦀': ['crab', 'ocean', 'seafood'],
  '🐡': ['blowfish', 'fish', 'puffer'],
  '🐠': ['tropical fish', 'coral', 'sea'],
  '🐟': ['fish', 'seafood', 'swimming'],
  '🐬': ['dolphin', 'ocean', 'sea'],
  '🐳': ['spouting whale', 'ocean', 'sea'],
  '🐋': ['whale', 'ocean', 'giant'],
  '🦈': ['shark', 'jaws', 'ocean', 'danger'],
  '🐊': ['crocodile', 'alligator', 'reptile'],
  '🐅': ['tiger', 'cat', 'predator'],
  '🐆': ['leopard', 'spots', 'fast'],
  '🦓': ['zebra', 'stripes', 'africa'],
  '🦍': ['gorilla', 'ape', 'strong'],
  '🦧': ['orangutan', 'ape'],
  '🐘': ['elephant', 'trunk', 'huge', 'memory'],
  '🦛': ['hippo', 'hippopotamus', 'water'],
  '🦏': ['rhino', 'rhinoceros', 'horn'],
  '🐪': ['camel', 'desert', 'hump'],
  '🐫': ['two hump camel', 'desert'],
  '🦒': ['giraffe', 'tall', 'africa'],
  '🦘': ['kangaroo', 'australia', 'jump'],
  '🐃': ['water buffalo', 'farm'],
  '🐂': ['ox', 'bull', 'strong'],
  '🐄': ['cow', 'dairy', 'milk'],
  '🐎': ['racehorse', 'horse', 'gallop'],
  '🐖': ['pig', 'sow'],
  '🐏': ['ram', 'sheep', 'horns'],
  '🐑': ['sheep', 'wool', 'lamb'],
  '🐐': ['goat', 'goat', 'greatest'],
  '🦌': ['deer', 'stag', 'antlers', 'nature'],
  '🐕': ['dog', 'canine', 'friend'],
  '🐩': ['poodle', 'fancy dog'],
  '🦮': ['guide dog', 'service'],
  '🐈': ['cat', 'feline', 'pet'],
  '🐓': ['rooster', 'cock-a-doodle'],
  '🦃': ['turkey', 'thanksgiving', 'bird'],
  '🦚': ['peacock', 'feathers', 'colorful'],
  '🦜': ['parrot', 'tropical', 'bird'],
  '🦢': ['swan', 'graceful', 'lake'],
  '🦩': ['flamingo', 'pink', 'bird'],
  '🕊️': ['dove', 'peace', 'bird'],
  '🐇': ['rabbit', 'bunny'],
  '🦝': ['raccoon', 'trash panda'],
  '🦨': ['skunk', 'smell'],
  '🦡': ['badger', 'honey badger'],
  '🦦': ['otter', 'cute', 'water'],
  '🦥': ['sloth', 'slow', 'chill'],
  '🐁': ['mouse', 'small'],
  '🐀': ['rat', 'city'],
  '🌲': ['evergreen tree', 'pine', 'nature', 'forest', 'christmas'],
  '🌳': ['deciduous tree', 'tree', 'nature', 'park', 'green'],
  '🌴': ['palm tree', 'beach', 'tropical', 'island', 'summer'],
  '🌱': ['seedling', 'plant', 'sprout', 'growth', 'nature'],
  '🌿': ['herb', 'leaf', 'green', 'nature'],
  '☘️': ['shamrock', 'clover', 'lucky', 'ireland'],
  '🍀': ['four leaf clover', 'lucky', 'luck', 'fortune'],
  '🎍': ['bamboo', 'pine decoration', 'plant'],
  '🪴': ['potted plant', 'indoor plant', 'houseplant', 'home'],
  '🎋': ['tanabata tree', 'wishing'],
  '🍃': ['leaf fluttering', 'wind', 'nature', 'autumn'],
  '🍂': ['fallen leaf', 'autumn', 'fall', 'leaves'],
  '🍁': ['maple leaf', 'canada', 'autumn', 'fall'],
  '🍄': ['mushroom', 'fungus', 'mario', 'nature', 'food'],
  '🐚': ['spiral shell', 'beach', 'sea'],
  '💐': ['bouquet', 'flowers', 'gift', 'romance'],
  '🌸': ['cherry blossom', 'sakura', 'flower', 'spring', 'pink'],
  '💮': ['white flower', 'stamp', 'japanese'],
  '🏵️': ['rosette', 'flower', 'decoration', 'award', 'ribbon'],
  '🌹': ['rose', 'flower', 'love', 'red', 'romance'],
  '🥀': ['wilted flower', 'sad', 'dying rose'],
  '🌺': ['hibiscus', 'flower', 'hawaii', 'tropical'],
  '🌻': ['sunflower', 'yellow', 'summer', 'sun'],
  '🌼': ['blossom', 'yellow flower', 'daisy'],
  '🌷': ['tulip', 'flower', 'spring', 'holland'],
  '⭐': ['star', 'favorite', 'rating', 'gold', 'yellow'],
  '🌟': ['glowing star', 'shine', 'magic', 'sparkle'],
  '✨': ['sparkles', 'magic', 'shine', 'clean', 'ai'],
  '⚡': ['high voltage', 'lightning', 'zap', 'electricity', 'energy', 'fast'],
  '🔥': ['fire', 'flame', 'lit', 'trending', 'hot', 'burn'],
  '💥': ['collision', 'boom', 'explosion', 'bang', 'impact'],
  '☀️': ['sun', 'sunny', 'weather', 'summer', 'warm', 'bright'],
  '🌤️': ['sun behind small cloud', 'weather'],
  '⛅': ['sun behind cloud', 'partly cloudy'],
  '🌥️': ['sun behind large cloud', 'weather'],
  '☁️': ['cloud', 'weather', 'overcast'],
  '🌦️': ['sun behind rain cloud', 'weather'],
  '🌧️': ['cloud with rain', 'rainy', 'weather', 'storm'],
  '⛈️': ['cloud with lightning and rain', 'thunderstorm', 'storm'],
  '🌩️': ['cloud with lightning', 'lightning', 'storm'],
  '🌨️': ['cloud with snow', 'snowy', 'winter'],
  '❄️': ['snowflake', 'snow', 'winter', 'cold', 'freeze'],
  '☃️': ['snowman', 'winter', 'holiday'],
  '⛄': ['snowman without snow', 'winter'],
  '🌬️': ['wind face', 'blowing', 'breeze'],
  '💨': ['dashing away', 'fast', 'smoke', 'speed', 'run'],
  '🌪️': ['tornado', 'twister', 'storm'],
  '🌫️': ['fog', 'mist', 'haze'],
  '🌈': ['rainbow', 'colorful', 'pride', 'nature', 'hope'],
  '💧': ['droplet', 'water', 'sweat', 'tear', 'rain'],
  '💦': ['sweat droplets', 'water', 'splash', 'workout'],
  '🌊': ['water wave', 'ocean', 'sea', 'surf', 'tsunami'],

  // --- Food & Drink ---
  '🍇': ['grapes', 'fruit', 'wine', 'purple'],
  '🍈': ['melon', 'cantaloupe', 'fruit'],
  '🍉': ['watermelon', 'fruit', 'summer', 'sweet'],
  '🍊': ['tangerine', 'orange', 'fruit', 'citrus'],
  '🍋': ['lemon', 'citrus', 'sour', 'yellow'],
  '🍌': ['banana', 'fruit', 'yellow', 'potassium'],
  '🍍': ['pineapple', 'tropical', 'fruit'],
  '🥭': ['mango', 'fruit', 'tropical', 'sweet'],
  '🍎': ['red apple', 'fruit', 'apple', 'healthy'],
  '🍏': ['green apple', 'fruit', 'apple'],
  '🍐': ['pear', 'fruit'],
  '🍑': ['peach', 'fruit', 'booty'],
  '🍒': ['cherries', 'cherry', 'fruit', 'sweet'],
  '🍓': ['strawberry', 'berry', 'fruit', 'red'],
  '🫐': ['blueberries', 'berry', 'fruit'],
  '🥝': ['kiwi', 'fruit', 'green'],
  '🍅': ['tomato', 'vegetable', 'red'],
  '🫒': ['olive', 'oil', 'mediterranean'],
  '🥥': ['coconut', 'tropical', 'island'],
  '🥑': ['avocado', 'guacamole', 'healthy', 'toast'],
  '🍆': ['eggplant', 'aubergine', 'vegetable'],
  '🥔': ['potato', 'spud', 'fries'],
  '🥕': ['carrot', 'vegetable', 'orange', 'rabbit'],
  '🌽': ['ear of corn', 'corn', 'popcorn'],
  '🌶️': ['hot pepper', 'chili', 'spicy', 'hot'],
  '🫑': ['bell pepper', 'pepper', 'vegetable'],
  '🥒': ['cucumber', 'pickle', 'green'],
  '🥬': ['leafy green', 'lettuce', 'salad', 'healthy'],
  '🥦': ['broccoli', 'vegetable', 'green', 'healthy'],
  '🧄': ['garlic', 'cooking', 'flavor'],
  '🧅': ['onion', 'vegetable', 'cooking'],
  '🥜': ['peanuts', 'nut', 'snack'],
  '🌰': ['chestnut', 'nut'],
  '🍞': ['bread', 'toast', 'bakery', 'carbs'],
  '🥐': ['croissant', 'french', 'bakery', 'breakfast'],
  '🥖': ['baguette', 'french bread', 'bakery'],
  '🫓': ['flatbread', 'naan', 'pita', 'roti'],
  '🥨': ['pretzel', 'snack', 'bavarian'],
  '🥯': ['bagel', 'cream cheese', 'breakfast'],
  '🥞': ['pancakes', 'breakfast', 'syrup', 'stack'],
  '🧇': ['waffle', 'breakfast', 'belgian'],
  '🧀': ['cheese', 'cheddar', 'dairy'],
  '🍖': ['meat on bone', 'meat', 'bbq', 'food'],
  '🍗': ['poultry leg', 'chicken', 'drumstick', 'fried chicken'],
  '🥩': ['cut of meat', 'steak', 'beef', 'bbq'],
  '🥓': ['bacon', 'breakfast', 'pork', 'crispy'],
  '🍔': ['hamburger', 'burger', 'fast food', 'cheeseburger'],
  '🍟': ['french fries', 'fries', 'fast food', 'potato'],
  '🍕': ['pizza', 'slice', 'italian', 'cheese', 'fast food'],
  '🌭': ['hot dog', 'frankfurter', 'sausage'],
  '🥪': ['sandwich', 'lunch', 'sub'],
  '🌮': ['taco', 'mexican', 'food'],
  '🌯': ['burrito', 'mexican', 'wrap'],
  '🫔': ['tamale', 'mexican'],
  '🥙': ['stuffed flatbread', 'gyro', 'shawarma', 'falafel'],
  '🧆': ['falafel', 'middle eastern', 'vegan'],
  '🥚': ['egg', 'breakfast', 'cooking'],
  '🍳': ['cooking egg', 'fried egg', 'breakfast'],
  '🥘': ['shallow pan of food', 'paella', 'curry'],
  '🍲': ['pot of food', 'stew', 'soup'],
  '🫕': ['fondue', 'cheese', 'swiss'],
  '🥣': ['bowl with spoon', 'cereal', 'soup', 'porridge'],
  '🥗': ['green salad', 'healthy', 'diet', 'vegan'],
  '🍿': ['popcorn', 'movie', 'cinema', 'snack'],
  '🧈': ['butter', 'dairy', 'spread'],
  '🧂': ['salt', 'shaker', 'seasoning'],
  '🥫': ['canned food', 'can', 'soup'],
  '🍱': ['bento box', 'japanese', 'lunch'],
  '🍘': ['rice cracker', 'japanese snack'],
  '🍙': ['rice ball', 'onigiri', 'japanese'],
  '🍚': ['cooked rice', 'bowl', 'asian food'],
  '🍛': ['curry rice', 'curry', 'indian', 'spicy'],
  '🍜': ['steaming bowl', 'ramen', 'noodles', 'soup'],
  '🍝': ['spaghetti', 'pasta', 'italian', 'noodles'],
  '🍠': ['roasted sweet potato', 'yam'],
  '🍢': ['oden', 'skewer', 'japanese'],
  '🍣': ['sushi', 'japanese', 'salmon', 'fish'],
  '🍤': ['fried shrimp', 'tempura', 'seafood'],
  '🍥': ['fish cake', 'narutomaki', 'ramen'],
  '🥮': ['moon cake', 'mid-autumn'],
  '🍡': ['dango', 'japanese sweet', 'dessert'],
  '🥟': ['dumpling', 'dim sum', 'gyoza', 'potsticker'],
  '🥠': ['fortune cookie', 'chinese'],
  '🥡': ['takeout box', 'chinese food', 'delivery'],
  '🍦': ['soft ice cream', 'dessert', 'vanilla', 'cone'],
  '🍧': ['shaved ice', 'dessert', 'snow cone'],
  '🍨': ['ice cream', 'dessert', 'scoop', 'sweet'],
  '🍩': ['doughnut', 'donut', 'sweet', 'glazed'],
  '🍪': ['cookie', 'chocolate chip', 'biscuit', 'sweet'],
  '🎂': ['birthday cake', 'cake', 'celebration', 'party', 'dessert'],
  '🍰': ['shortcake', 'cake', 'strawberry', 'slice'],
  '🧁': ['cupcake', 'muffin', 'frosting', 'sweet'],
  '🥧': ['pie', 'pastry', 'apple pie', 'baking'],
  '🍫': ['chocolate bar', 'candy', 'sweet', 'cocoa'],
  '🍬': ['candy', 'sweet', 'sugar'],
  '🍭': ['lollipop', 'candy', 'sweet'],
  '🍮': ['custard', 'flan', 'pudding', 'dessert'],
  '🍯': ['honey pot', 'honey', 'sweet', 'bee'],
  '🍼': ['baby bottle', 'milk', 'infant'],
  '🥛': ['glass of milk', 'dairy', 'drink'],
  '☕': ['hot beverage', 'coffee', 'espresso', 'tea', 'cafe', 'caffeine'],
  '🫖': ['teapot', 'tea', 'earl grey', 'herbal'],
  '🍵': ['teacup without handle', 'green tea', 'matcha'],
  '🍶': ['sake', 'japanese drink', 'rice wine'],
  '🍾': ['bottle with popping cork', 'champagne', 'celebration', 'cheers'],
  '🍷': ['wine glass', 'red wine', 'drink', 'alcohol'],
  '🍸': ['cocktail glass', 'martini', 'drink', 'bar'],
  '🍹': ['tropical drink', 'cocktail', 'tiki', 'vacation'],
  '🍺': ['beer mug', 'beer', 'cheers', 'pub', 'alcohol'],
  '🍻': ['clinking beer mugs', 'cheers', 'beer', 'party', 'toast'],
  '🥂': ['clinking glasses', 'champagne', 'toast', 'celebrate', 'cheers'],
  '🥃': ['tumbler glass', 'whiskey', 'bourbon', 'scotch'],
  '🥤': ['cup with straw', 'soda', 'smoothie', 'boba', 'drink'],
  '🧋': ['bubble tea', 'boba', 'milk tea', 'taiwan'],
  '🧃': ['beverage box', 'juice box', 'drink'],
  '🧉': ['mate', 'yerba mate', 'argentina'],
  '🧊': ['ice cube', 'ice', 'cold', 'freeze'],

  // --- Activities & Games ---
  '⚽': ['soccer ball', 'football', 'sports', 'game'],
  '🏀': ['basketball', 'sports', 'nba', 'hoop'],
  '🏈': ['american football', 'sports', 'nfl', 'touchdown'],
  '⚾': ['baseball', 'sports', 'mlb', 'strike'],
  '🥎': ['softball', 'sports'],
  '🎾': ['tennis', 'racket', 'sports', 'match'],
  '🏐': ['volleyball', 'sports', 'beach'],
  '🏉': ['rugby football', 'sports'],
  '🥏': ['flying disc', 'frisbee', 'ultimate'],
  '🎱': ['pool 8 ball', 'billiards', 'eight ball', 'luck'],
  '🪀': ['yo-yo', 'toy'],
  '🏓': ['ping pong', 'table tennis', 'sports'],
  '🏸': ['badminton', 'shuttlecock', 'sports'],
  '🏒': ['ice hockey', 'sports', 'puck'],
  '🏑': ['field hockey', 'sports'],
  '🥍': ['lacrosse', 'sports'],
  '🏏': ['cricket', 'bat and ball', 'sports'],
  '🪃': ['boomerang', 'australia'],
  '🥅': ['goal net', 'sports', 'score'],
  '⛳': ['flag in hole', 'golf', 'sports'],
  '🪁': ['kite', 'flying', 'wind'],
  '🏹': ['bow and arrow', 'archery', 'target'],
  '🎣': ['fishing pole', 'fish', 'catch'],
  '🤿': ['diving mask', 'snorkel', 'scuba'],
  '🥊': ['boxing glove', 'fight', 'boxing', 'punch'],
  '🥋': ['martial arts uniform', 'karate', 'judo', 'taekwondo'],
  '🛹': ['skateboard', 'skate', 'skater'],
  '🛼': ['roller skate', 'skating'],
  '🛷': ['sled', 'sleigh', 'snow'],
  '⛸️': ['ice skate', 'winter', 'skating'],
  '🥌': ['curling stone', 'winter sports'],
  '🎿': ['skis', 'skiing', 'snow', 'winter'],
  '⛷️': ['skier', 'skiing', 'winter sports'],
  '🏂': ['snowboarder', 'snowboard', 'winter'],
  '🪂': ['parachute', 'skydiving', 'travel', 'flying'],
  '🏋️': ['person lifting weights', 'gym', 'workout', 'fitness'],
  '🤼': ['people wrestling', 'wrestling'],
  '🤸': ['person cartwheeling', 'gymnastics'],
  '⛹️': ['person bouncing ball', 'basketball'],
  '🤺': ['person fencing', 'fencing'],
  '🤾': ['person playing handball', 'handball'],
  '🏌️': ['person golfing', 'golf'],
  '🏇': ['horse racing', 'jockey'],
  '🧘': ['person in lotus position', 'yoga', 'meditation', 'zen'],
  '🏄': ['person surfing', 'surf', 'wave', 'beach'],
  '🏊': ['person swimming', 'swim', 'pool', 'water'],
  '🤽': ['person playing water polo', 'sports'],
  '🚣': ['person rowing boat', 'crew', 'rowing'],
  '🧗': ['person climbing', 'rock climbing', 'mountain'],
  '🚵': ['person mountain biking', 'cycling', 'bike'],
  '🚴': ['person biking', 'bicycle', 'cyclist'],
  '🏆': ['trophy', 'winner', 'first', 'champion', 'gold', 'award'],
  '🥇': ['1st place medal', 'gold medal', 'winner', 'first'],
  '🥈': ['2nd place medal', 'silver medal', 'second'],
  '🥉': ['3rd place medal', 'bronze medal', 'third'],
  '🏅': ['sports medal', 'medal', 'achievement'],
  '🎖️': ['military medal', 'honor', 'award'],
  '🎗️': ['reminder ribbon', 'awareness'],
  '🎫': ['ticket', 'admission', 'concert', 'event'],
  '🎟️': ['admission tickets', 'movie', 'event'],
  '🎪': ['circus tent', 'carnival', 'show'],
  '🤹': ['person juggling', 'circus', 'skills'],
  '🎭': ['performing arts', 'theater', 'masks', 'drama', 'acting'],
  '🎨': ['artist palette', 'art', 'paint', 'design', 'drawing', 'color'],
  '🎬': ['clapper board', 'movie', 'cinema', 'film', 'direct'],
  '🎤': ['microphone', 'sing', 'karaoke', 'speech', 'voice'],
  '🎧': ['headphone', 'music', 'sound', 'audio', 'listen'],
  '🎼': ['musical score', 'notes', 'music'],
  '🎹': ['musical keyboard', 'piano', 'music'],
  '🥁': ['drum', 'percussion', 'music'],
  '🎷': ['saxophone', 'jazz', 'music'],
  '🎺': ['trumpet', 'brass', 'music'],
  '🎸': ['guitar', 'rock', 'music', 'acoustic'],
  '🪕': ['banjo', 'country', 'music'],
  '🎻': ['violin', 'classical', 'music'],
  '🎲': ['game die', 'dice', 'casino', 'board game', 'random'],
  '♟️': ['chess pawn', 'chess', 'strategy', 'game'],
  '🎯': ['bullseye', 'target', 'dart', 'hit', 'goal', 'aim'],
  '🎳': ['bowling', 'pins', 'strike', 'sports'],
  '🎮': ['video game', 'controller', 'gaming', 'play', 'console'],
  '🎰': ['slot machine', 'casino', 'jackpot', '777'],
  '🧩': ['puzzle piece', 'puzzle', 'jigsaw', 'problem solving'],

  // --- Travel & Places ---
  '🚗': ['automobile', 'car', 'vehicle', 'drive', 'red car'],
  '🚕': ['taxi', 'cab', 'car', 'transport'],
  '🚙': ['sport utility vehicle', 'suv', 'car'],
  '🚌': ['bus', 'transit', 'commute', 'school bus'],
  '🚎': ['trolleybus', 'transit'],
  '🏎️': ['racing car', 'f1', 'race', 'fast'],
  '🚓': ['police car', 'cop', 'emergency'],
  '🚑': ['ambulance', 'medical', 'emergency'],
  '🚒': ['fire engine', 'fire truck', 'emergency'],
  '🚐': ['minibus', 'van'],
  '🛻': ['pickup truck', 'truck'],
  '🚚': ['delivery truck', 'shipping', 'package'],
  '🚛': ['articulated lorry', 'semi truck'],
  '🚜': ['tractor', 'farm', 'agriculture'],
  '🦯': ['white cane', 'accessibility'],
  '🦽': ['manual wheelchair', 'accessibility'],
  '🦼': ['motorized wheelchair', 'accessibility'],
  '🛴': ['kick scooter', 'scooter'],
  '🚲': ['bicycle', 'bike', 'cycling', 'ride'],
  '🛵': ['motor scooter', 'moped', 'vespa'],
  '🏍️': ['motorcycle', 'biker', 'harley'],
  '🛺': ['auto rickshaw', 'tuk tuk', 'india'],
  '🚨': ['police car light', 'siren', 'emergency', 'alert', 'alarm'],
  '🚥': ['horizontal traffic light', 'signals'],
  '🚦': ['vertical traffic light', 'stop', 'go'],
  '🛑': ['stop sign', 'stop', 'halt', 'octagonal', 'end'],
  '🚧': ['construction', 'barrier', 'under construction', 'work'],
  '⚓': ['anchor', 'ship', 'sailor', 'nautical'],
  '⛵': ['sailboat', 'boat', 'sailing', 'sea'],
  '🛶': ['canoe', 'kayak', 'paddle'],
  '🚤': ['speedboat', 'boat', 'fast'],
  '🛳️': ['passenger ship', 'cruise', 'boat'],
  '⛴️': ['ferry', 'boat', 'travel'],
  '🛥️': ['motor boat', 'yacht'],
  '🚢': ['ship', 'cargo', 'ocean'],
  '✈️': ['airplane', 'plane', 'flight', 'travel', 'airport'],
  '🛩️': ['small airplane', 'private plane'],
  '🛫': ['airplane departure', 'takeoff', 'travel'],
  '🛬': ['airplane arrival', 'landing', 'travel'],
  '💺': ['seat', 'chair', 'airplane seat'],
  '🚁': ['helicopter', 'chopper', 'flying'],
  '🚟': ['suspension railway', 'transit'],
  '🚠': ['mountain cableway', 'ski lift'],
  '🚡': ['aerial tramway', 'cable car'],
  '🛰️': ['satellite', 'space', 'orbit'],
  '🚀': ['rocket', 'launch', 'fast', 'startup', 'growth', 'space'],
  '🛸': ['flying saucer', 'ufo', 'alien', 'space'],
  '🪐': ['ringed planet', 'saturn', 'space', 'astronomy'],
  '🌠': ['shooting star', 'wish', 'night sky'],
  '🌌': ['milky way', 'galaxy', 'space', 'stars'],
  '⛱️': ['umbrella on ground', 'beach', 'vacation', 'sun'],
  '🏖️': ['beach with umbrella', 'vacation', 'summer', 'sea'],
  '🏝️': ['desert island', 'island', 'tropical', 'paradise'],
  '🏜️': ['desert', 'cactus', 'dry'],
  '🌋': ['volcano', 'lava', 'eruption'],
  '⛰️': ['mountain', 'nature', 'climb', 'hike'],
  '🏔️': ['snow-capped mountain', 'alps', 'hiking'],
  '🏕️': ['camping', 'tent', 'outdoors', 'nature'],
  '🏠': ['house', 'home', 'building', 'residential'],
  '🏡': ['house with garden', 'home', 'suburb'],
  '🏢': ['office building', 'work', 'business', 'corporate'],
  '🏣': ['japanese post office', 'mail'],
  '🏤': ['post office', 'mail'],
  '🏥': ['hospital', 'doctor', 'medical', 'health'],
  '🏦': ['bank', 'money', 'finance', 'building'],
  '🏨': ['hotel', 'stay', 'vacation'],
  '🏩': ['love hotel', 'motel'],
  '🏪': ['convenience store', '7 eleven', 'shop'],
  '🏫': ['school', 'education', 'classroom'],
  '🏬': ['department store', 'shopping', 'mall'],
  '🏭': ['factory', 'industry', 'manufacturing'],
  '🏯': ['japanese castle', 'history'],
  '🏰': ['castle', 'fairytale', 'disney'],
  '💒': ['wedding', 'chapel', 'marriage'],
  '🗼': ['tokyo tower', 'japan', 'landmark'],
  '🗽': ['statue of liberty', 'new york', 'usa'],

  // --- Objects & Tools ---
  '💡': ['light bulb', 'idea', 'innovation', 'smart', 'creativity', 'bright'],
  '🔦': ['flashlight', 'torch', 'light', 'dark'],
  '🕯️': ['candle', 'flame', 'light', 'wax'],
  '💵': ['dollar banknote', 'money', 'cash', 'usd'],
  '💰': ['money bag', 'dollar', 'wealth', 'rich', 'cash', 'fund'],
  '💳': ['credit card', 'payment', 'visa', 'mastercard', 'buy'],
  '💎': ['gem stone', 'diamond', 'jewel', 'valuable', 'rare'],
  '⚖️': ['balance scale', 'justice', 'law', 'legal', 'equal'],
  '🧰': ['toolbox', 'tools', 'repair', 'fix'],
  '🔧': ['wrench', 'tool', 'spanner', 'settings', 'fix'],
  '🔨': ['hammer', 'tool', 'build', 'construction'],
  '🛠️': ['hammer and wrench', 'tools', 'settings', 'build', 'dev'],
  '⚙️': ['gear', 'settings', 'options', 'mechanical', 'config'],
  '🧲': ['magnet', 'attraction', 'physics'],
  '💣': ['bomb', 'explosive', 'boom', 'danger'],
  '🛡️': ['shield', 'security', 'protect', 'defense', 'safe'],
  '🔮': ['crystal ball', 'magic', 'future', 'fortune'],
  '🔭': ['telescope', 'astronomy', 'stars', 'space'],
  '🔬': ['microscope', 'science', 'research', 'lab', 'biology'],
  '💊': ['pill', 'medicine', 'drug', 'pharmacy'],
  '💉': ['syringe', 'vaccine', 'injection', 'needle', 'medical'],
  '🩹': ['adhesive bandage', 'bandaid', 'heal', 'fix'],
  '🩺': ['stethoscope', 'doctor', 'medical', 'heart'],
  '🧬': ['dna', 'genetics', 'biology', 'science'],
  '🧪': ['test tube', 'chemistry', 'science', 'experiment'],
  '🧹': ['broom', 'cleaning', 'sweep'],
  '🔑': ['key', 'password', 'access', 'unlock', 'security'],
  '🔒': ['locked', 'security', 'secure', 'privacy', 'closed'],
  '🔓': ['unlocked', 'open', 'access'],
  '🔔': ['bell', 'notification', 'alert', 'ring', 'alarm'],
  '🔕': ['bell with slash', 'mute', 'silent', 'no notifications'],
  '📱': ['mobile phone', 'smartphone', 'iphone', 'call', 'app'],
  '📲': ['mobile phone with arrow', 'calling', 'download'],
  '☎️': ['telephone', 'phone', 'call', 'landline'],
  '📞': ['telephone receiver', 'call', 'phone'],
  '💻': ['laptop', 'computer', 'pc', 'macbook', 'coding', 'tech'],
  '🖥️': ['desktop computer', 'monitor', 'screen', 'pc'],
  '🖨️': ['printer', 'paper', 'print'],
  '⌨️': ['keyboard', 'typing', 'computer'],
  '🖱️': ['computer mouse', 'click', 'pointer'],
  '💾': ['floppy disk', 'save', 'storage', 'retro'],
  '💿': ['optical disk', 'cd', 'dvd', 'music'],
  '📷': ['camera', 'photo', 'picture', 'photography'],
  '📸': ['camera with flash', 'photo', 'snapshot'],
  '📹': ['video camera', 'recording', 'camcorder'],
  '📼': ['videocassette', 'vhs', 'retro'],
  '📻': ['radio', 'audio', 'broadcast'],
  '📺': ['television', 'tv', 'screen', 'show'],
  '⏰': ['alarm clock', 'time', 'wake up', 'clock'],
  '⏱️': ['stopwatch', 'timer', 'fast', 'speed'],
  '⏳': ['hourglass done', 'time', 'sand', 'waiting', 'timer'],
  '📡': ['satellite antenna', 'dish', 'signal', 'radar'],
  '🔋': ['battery', 'power', 'energy', 'charge'],
  '🔌': ['electric plug', 'power', 'socket'],
  '📦': ['package', 'box', 'parcel', 'shipping', 'delivery', 'amazon'],
  '📫': ['mailbox with raised flag', 'mail', 'post'],
  '📝': ['memo', 'note', 'document', 'write', 'paper', 'pencil'],
  '📁': ['file folder', 'folder', 'directory', 'files'],
  '📂': ['open file folder', 'folder', 'directory'],
  '📅': ['calendar', 'date', 'schedule', 'event', 'meeting'],
  '📊': ['bar chart', 'stats', 'analytics', 'growth', 'graph', 'metrics'],
  '📈': ['chart increasing', 'trend', 'growth', 'stocks', 'up', 'success'],
  '📌': ['pushpin', 'pin', 'pinned', 'note', 'board', 'location'],
  '📎': ['paperclip', 'attachment', 'attach', 'file'],
  '✂️': ['scissors', 'cut', 'snip', 'tool'],
  '📐': ['triangular ruler', 'ruler', 'geometry', 'measure', 'design'],
  '🖊️': ['pen', 'ballpoint', 'write', 'ink'],
  '🖋️': ['fountain pen', 'signature', 'ink'],

  // --- Symbols & Badges ---
  '❤️': ['red heart', 'love', 'like', 'favorite', 'heart', 'romance'],
  '🧡': ['orange heart', 'love', 'heart', 'friendship'],
  '💛': ['yellow heart', 'love', 'heart', 'warmth'],
  '💚': ['green heart', 'love', 'heart', 'nature', 'health'],
  '💙': ['blue heart', 'love', 'heart', 'trust', 'loyalty'],
  '💜': ['purple heart', 'love', 'heart', 'honor'],
  '🖤': ['black heart', 'dark', 'heart', 'goth'],
  '🤍': ['white heart', 'pure', 'heart', 'peace'],
  '🤎': ['brown heart', 'heart'],
  '💔': ['broken heart', 'sad', 'breakup', 'heartbreak'],
  '❣️': ['heart exclamation', 'love', 'emphasis'],
  '💕': ['two hearts', 'love', 'in love'],
  '💞': ['revolving hearts', 'love', 'affection'],
  '💓': ['beating heart', 'pulse', 'love'],
  '💗': ['growing heart', 'love', 'expanded'],
  '💖': ['sparkling heart', 'love', 'sparkle', 'magic'],
  '💘': ['heart with arrow', 'cupid', 'love'],
  '💝': ['heart with ribbon', 'gift', 'present', 'love'],
  '💯': ['100', 'perfect', 'score', 'keep it real', 'full marks'],
  '💬': ['speech balloon', 'chat', 'talk', 'message', 'comment'],
  '💭': ['thought bubble', 'thinking', 'dream', 'idea'],
  '🗯️': ['right anger bubble', 'shout', 'mad'],
  '💤': ['zzz', 'sleeping', 'snore', 'tired'],
  '⛔': ['no entry', 'forbidden', 'restricted'],
  '🚫': ['prohibited', 'no', 'ban', 'block', 'cancel'],
  '⚠️': ['warning', 'caution', 'alert', 'danger', 'hazard'],
  '⬆️': ['up arrow', 'up', 'north'],
  '↗️': ['up-right arrow', 'diagonal'],
  '➡️': ['right arrow', 'forward', 'next', 'direction'],
  '↘️': ['down-right arrow', 'diagonal'],
  '⬇️': ['down arrow', 'down', 'south'],
  '↙️': ['down-left arrow', 'diagonal'],
  '⬅️': ['left arrow', 'back', 'previous', 'direction'],
  '↖️': ['up-left arrow', 'diagonal'],
  '↕️': ['up-down arrow', 'vertical'],
  '↔️': ['left-right arrow', 'horizontal'],
  '🔄': ['counterclockwise arrows', 'refresh', 'sync', 'reload', 'repeat'],
  '▶️': ['play button', 'play', 'video', 'start'],
  '⏸️': ['pause button', 'pause', 'wait'],
  '⏹️': ['stop button', 'stop', 'halt'],
  '⏺️': ['record button', 'recording'],
  '🔀': ['shuffle tracks button', 'random', 'shuffle'],
  '🔁': ['repeat button', 'loop', 'again'],
  '❓': ['question mark', 'what', 'help', 'ask', 'confused', 'inquiry'],
  '❔': ['white question mark', 'question'],
  '❕': ['white exclamation mark', 'exclamation'],
  '❗': ['exclamation mark', 'alert', 'important', 'warning', 'attention'],
  '‼️': ['double exclamation mark', 'urgent', 'shock'],
  '⁉️': ['exclamation question mark', 'what', 'surprised'],
  '✅': ['check mark', 'done', 'yes', 'approved', 'complete', 'check', 'success', 'tick'],
  '✔️': ['heavy check mark', 'check', 'done', 'yes', 'tick', 'approved'],
  '❌': ['cross mark', 'cancel', 'no', 'wrong', 'delete', 'cross', 'reject', 'close'],
  '❎': ['cross mark button', 'cancel', 'no', 'close'],
  '➕': ['plus', 'add', 'create', 'new', 'more'],
  '➖': ['minus', 'subtract', 'remove', 'less'],
  '➗': ['divide', 'math', 'division'],
  '♾️': ['infinity', 'forever', 'endless'],
  '💲': ['heavy dollar sign', 'money', 'cost', 'price', 'usd'],
  '™️': ['trade mark', 'trademark', 'brand'],
  '©️': ['copyright', 'legal', 'rights'],
  '®️': ['registered', 'trademark'],
  '🏁': ['chequered flag', 'finish', 'race', 'done', 'winner'],
  '🚩': ['triangular flag', 'flag', 'red flag', 'milestone', 'target'],
  '🎌': ['crossed flags', 'japan'],
  '🏴': ['black flag', 'pirate'],
  '🏳️': ['white flag', 'surrender', 'peace'],
}

/**
 * High-speed offline keyword matcher across all emojis
 */
export function searchEmojis(query: string): string[] {
  if (!query || !query.trim()) return []
  const rawQ = query.trim().toLowerCase()
  // Normalize plural / singular (e.g. smileys -> smiley, emojis -> emoji, cats -> cat)
  const q = rawQ.replace(/ies$/, 'y').replace(/s$/, '')
  const matched = new Set<string>()

  // 1. Queries explicitly targeting smileys / emotions / faces
  if (
    rawQ === 'smileys' ||
    rawQ === 'smiley' ||
    q === 'smile' ||
    q === 'smil' ||
    q === 'face' ||
    rawQ === 'faces' ||
    q === 'emoji' ||
    rawQ === 'emojis' ||
    q === 'reaction' ||
    rawQ === 'reactions'
  ) {
    const smileysCat = EMOJI_CATEGORIES.find((c) => c.id === 'smileys')
    if (smileysCat) {
      smileysCat.emojis.forEach((em) => matched.add(em))
    }
  }

  // 2. Check category names & category ids
  for (const cat of EMOJI_CATEGORIES) {
    const cname = cat.name.toLowerCase()
    const cid = cat.id.toLowerCase()
    if (cname.includes(q) || cname.includes(rawQ) || cid.includes(q) || q.includes(cid)) {
      cat.emojis.forEach((em) => matched.add(em))
    }
  }

  // 3. Keyword dictionary lookup
  for (const [emoji, keywords] of Object.entries(EMOJI_KEYWORDS)) {
    for (const kw of keywords) {
      const normKw = kw.toLowerCase()
      if (
        normKw.includes(rawQ) ||
        rawQ.includes(normKw) ||
        normKw.includes(q) ||
        q.includes(normKw)
      ) {
        matched.add(emoji)
        break
      }
    }
  }

  return Array.from(matched)
}

