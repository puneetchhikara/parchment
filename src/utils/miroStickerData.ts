/**
 * Miro Stickers, Emojis, Open Photos, and GIFs Catalog
 * Fully supports offline local operation with live online search extensions
 */

export interface MiroSticker {
  id: string
  name: string
  category:
    | 'sketch'
    | 'personas'
    | 'wireframe'
    | 'interactive'
    | 'badges'
    | 'simple'
    | 'cray'
    | 'disguise'
    | 'frank'
  svg: string // Scalable SVG data URI
  keywords: string[]
}

export type StickerPackId = 'all' | 'sketch' | 'personas' | 'wireframe' | 'interactive' | 'badges' | 'simple'

export const STICKER_PACKS: { id: StickerPackId; label: string }[] = [
  { id: 'all', label: 'All Packs' },
  { id: 'sketch', label: '✏️ Ink Sketch' },
  { id: 'personas', label: '🧑 Personas & Peeps' },
  { id: 'wireframe', label: '📐 UI & Wireframe' },
  { id: 'interactive', label: '🎨 3D Studio' },
  { id: 'badges', label: '🏷️ Badges' },
  { id: 'simple', label: '✨ Everyday' },
]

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
    category: 'badges',
    keywords: ['100', 'percent', 'perfect', 'sparkle', 'badge'],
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
    category: 'badges',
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
    category: 'badges',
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
    category: 'badges',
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
    category: 'badges',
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
    category: 'badges',
    keywords: ['help', 'lifebuoy', 'support', 'sos', 'rescue'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <circle cx="60" cy="60" r="45" fill="#ef4444"/>
      <circle cx="60" cy="60" r="22" fill="#ffffff"/>
      <path d="M60 15 L60 38 M60 82 L60 105 M15 60 L38 60 M82 60 L105 60" stroke="#ffffff" stroke-width="12"/>
      <text x="60" y="66" font-family="system-ui, sans-serif" font-weight="900" font-size="14" fill="#0f172a" text-anchor="middle">HELP!</text>
    </svg>`),
  },
  {
    id: 'badge_approved',
    name: 'APPROVED Stamp',
    category: 'badges',
    keywords: ['approved', 'done', 'stamp', 'green', 'ship', 'signoff'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 160 80">
      <rect x="8" y="14" width="144" height="52" rx="10" fill="#ECFDF5" stroke="#059669" stroke-width="4" transform="rotate(-4 80 40)"/>
      <text x="80" y="47" font-family="system-ui, sans-serif" font-weight="900" font-size="20" fill="#047857" text-anchor="middle" letter-spacing="2" transform="rotate(-4 80 40)">APPROVED</text>
    </svg>`),
  },
  {
    id: 'badge_wip',
    name: 'WIP Tape',
    category: 'badges',
    keywords: ['wip', 'work in progress', 'draft', 'yellow', 'warning'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 150 75">
      <rect x="10" y="14" width="130" height="46" rx="8" fill="#FEF3C7" stroke="#D97706" stroke-width="3.5" transform="rotate(2 75 37)"/>
      <text x="75" y="44" font-family="system-ui, sans-serif" font-weight="900" font-size="20" fill="#B45309" text-anchor="middle" letter-spacing="3" transform="rotate(2 75 37)">WIP</text>
    </svg>`),
  },
  {
    id: 'badge_key_insight',
    name: 'KEY INSIGHT Pill',
    category: 'badges',
    keywords: ['insight', 'research', 'finding', 'highlight', 'key'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 170 72">
      <rect x="8" y="14" width="154" height="44" rx="22" fill="#FFF7ED" stroke="#EA580C" stroke-width="3.5"/>
      <text x="85" y="42" font-family="system-ui, sans-serif" font-weight="800" font-size="14" fill="#C2410C" text-anchor="middle" letter-spacing="1.2">KEY INSIGHT</text>
    </svg>`),
  },
  {
    id: 'badge_plus_one',
    name: '+1 VOTE Badge',
    category: 'badges',
    keywords: ['+1', 'vote', 'plus one', 'upvote', 'agree'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
      <circle cx="50" cy="50" r="40" fill="#FFFBEB" stroke="#D97706" stroke-width="5"/>
      <circle cx="50" cy="50" r="32" fill="#FEF3C7" stroke="#F59E0B" stroke-width="2" stroke-dasharray="5 4"/>
      <text x="50" y="61" font-family="system-ui, sans-serif" font-weight="900" font-size="34" fill="#B45309" text-anchor="middle">+1</text>
    </svg>`),
  },

  // Hand-Drawn Black Ink Sketch Pack (24 expressive doodles inspired by analog sketching)
  {
    id: 'sketch_sunburst',
    name: 'Radial Sunburst Rays',
    category: 'sketch',
    keywords: ['sunburst', 'burst', 'rays', 'sketch', 'spark', 'highlight', 'black', 'ink'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="4.5" stroke-linecap="round" fill="none">
        <path d="M60 12 L59 35"/>
        <path d="M84 18 L72 39"/>
        <path d="M103 37 L82 48"/>
        <path d="M109 61 L85 60"/>
        <path d="M101 86 L80 73"/>
        <path d="M81 103 L70 81"/>
        <path d="M58 109 L59 85"/>
        <path d="M35 101 L48 80"/>
        <path d="M17 81 L39 70"/>
        <path d="M11 58 L35 59"/>
        <path d="M19 34 L41 46"/>
        <path d="M38 17 L50 38"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_star_cluster',
    name: 'Trio of Sketch Stars',
    category: 'sketch',
    keywords: ['stars', 'trio', 'cluster', 'sketch', 'doodle', 'favorite', 'ink'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="4.2" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M36 16 L43 34 L62 35 L47 46 L52 64 L36 53 L21 63 L26 45 L12 34 L30 34 Z"/>
        <path d="M85 20 L91 36 L108 37 L94 47 L99 63 L85 53 L71 63 L76 47 L63 37 L79 36 Z"/>
        <path d="M58 58 L63 72 L78 73 L66 82 L70 96 L58 88 L46 96 L50 82 L38 73 L53 72 Z"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_star_single',
    name: 'Rough Ink Star',
    category: 'sketch',
    keywords: ['star', 'rough', 'sketch', 'favorite', 'doodle', 'ink'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M61 13 C66 28 70 36 74 44 L106 47 L81 68 L88 102 L60 83 L30 101 L40 67 L15 46 L48 44 L61 13 Z"/>
        <path d="M59 19 L71 46 L101 49" stroke-width="2.6" opacity="0.72"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_sparkles',
    name: 'Hand-Inked Sparkles',
    category: 'sketch',
    keywords: ['sparkles', 'magic', 'shine', 'twinkle', 'sketch', 'doodle'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="4.4" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M54 16 Q56 46 86 48 Q56 50 54 80 Q52 50 22 48 Q52 46 54 16 Z"/>
        <path d="M92 66 Q93 80 106 81 Q93 82 92 96 Q91 82 78 81 Q91 80 92 66 Z"/>
        <path d="M27 78 Q28 87 37 88 Q28 89 27 98 Q26 89 17 88 Q26 87 27 78 Z"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_arrow_right',
    name: 'Sketch Arrow Right',
    category: 'sketch',
    keywords: ['arrow', 'right', 'point', 'next', 'sketch', 'direction'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M14 63 Q48 56 98 59"/>
        <path d="M74 37 Q88 50 103 59 Q86 71 72 84"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_arrow_left',
    name: 'Sketch Arrow Left',
    category: 'sketch',
    keywords: ['arrow', 'left', 'back', 'point', 'sketch', 'direction'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M106 59 Q68 65 22 61"/>
        <path d="M46 37 Q32 50 17 61 Q34 73 48 85"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_arrow_up_right',
    name: 'Rising Diagonal Arrow',
    category: 'sketch',
    keywords: ['arrow', 'up', 'diagonal', 'growth', 'sketch', 'point'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M22 98 Q54 62 94 26"/>
        <path d="M62 24 Q81 24 98 22 Q95 41 94 58"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_arrow_down_right',
    name: 'Swooping Callout Arrow',
    category: 'sketch',
    keywords: ['arrow', 'curved', 'down', 'swoop', 'callout', 'sketch'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M24 22 C24 64 46 84 95 85"/>
        <path d="M74 67 Q87 78 99 85 Q85 95 72 103"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_arrow_loop',
    name: 'Loop-de-Loop Arrow',
    category: 'sketch',
    keywords: ['arrow', 'loop', 'swirl', 'curved', 'sketch', 'playful'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M16 74 C36 74 68 68 68 42 C68 24 44 24 44 45 C44 70 72 80 100 66"/>
        <path d="M84 53 Q95 60 104 64 Q96 76 92 86"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_arrow_uturn',
    name: 'U-Turn Bounce Arrow',
    category: 'sketch',
    keywords: ['arrow', 'uturn', 'return', 'bounce', 'iterate', 'sketch'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M32 95 V46 C32 22 86 22 86 48 V78"/>
        <path d="M68 62 Q77 73 86 82 Q95 72 103 61"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_arrow_double',
    name: 'Two-Way Sketch Arrow',
    category: 'sketch',
    keywords: ['arrow', 'double', 'two-way', 'compare', 'exchange', 'sketch'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M22 61 Q60 55 98 61"/>
        <path d="M37 44 Q25 53 16 61 Q27 71 38 79"/>
        <path d="M83 44 Q95 53 104 61 Q93 71 82 79"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_circle_callout',
    name: 'Hand-Drawn Circle Highlight',
    category: 'sketch',
    keywords: ['circle', 'highlight', 'ring', 'callout', 'focus', 'sketch'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="4.5" stroke-linecap="round" fill="none">
        <path d="M58 18 C92 16 106 38 103 64 C100 91 78 104 49 101 C22 98 13 76 17 50 C21 25 49 14 78 21"/>
        <path d="M36 22 C15 34 12 72 30 92 C48 110 89 105 101 76" stroke-width="3" opacity="0.78"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_underline_swoosh',
    name: 'Expressive Ink Underline',
    category: 'sketch',
    keywords: ['underline', 'swoosh', 'emphasis', 'marker', 'sketch'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 60">
      <g stroke="#1c1917" stroke-width="5" stroke-linecap="round" fill="none">
        <path d="M12 31 Q68 18 128 28"/>
        <path d="M24 44 Q78 33 116 40" stroke-width="3.6" opacity="0.82"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_checkmark',
    name: 'Bold Ink Checkmark',
    category: 'sketch',
    keywords: ['check', 'done', 'yes', 'approve', 'sketch', 'tick'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="6" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M20 65 Q34 80 45 94 Q68 58 103 24"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_cross_x',
    name: 'Hand-Drawn Ink Cross',
    category: 'sketch',
    keywords: ['cross', 'x', 'no', 'reject', 'delete', 'sketch'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="5.5" stroke-linecap="round" fill="none">
        <path d="M24 26 Q58 58 95 94"/>
        <path d="M94 24 Q60 61 25 96"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_crown',
    name: 'Doodle Crown',
    category: 'sketch',
    keywords: ['crown', 'king', 'winner', 'top', 'best', 'sketch'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M18 82 L24 40 L48 61 L60 28 L75 61 L97 41 L101 82 Q60 89 18 82 Z"/>
        <path d="M21 93 Q60 99 98 93"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_lightbulb',
    name: 'Ink Idea Lightbulb',
    category: 'sketch',
    keywords: ['idea', 'lightbulb', 'spark', 'concept', 'sketch'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M60 26 C42 26 32 40 35 55 C38 66 47 72 48 82 L72 82 C73 72 82 66 85 55 C88 40 78 26 60 26 Z"/>
        <path d="M49 91 L71 91 M52 100 L68 100 M55 82 Q60 64 56 54 Q60 59 65 54 Q61 64 64 82"/>
        <path d="M60 9 V18 M23 23 L30 30 M97 23 L90 30 M14 54 H23 M97 54 H106"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_abstract_head',
    name: 'Thinker Profile Sketch',
    category: 'sketch',
    keywords: ['person', 'head', 'profile', 'think', 'team', 'art', 'balance', 'sketch'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 130">
      <g stroke="#1c1917" stroke-width="4.3" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M48 14 H76 L62 32 Z"/>
        <path d="M46 37 C46 50 76 50 76 37"/>
        <circle cx="61" cy="57" r="9"/>
        <path d="M51 74 C38 80 42 96 36 101 L44 104 C44 114 48 119 59 120 C76 121 86 107 84 91 C82 77 68 69 51 74 Z"/>
        <circle cx="52" cy="94" r="2.6" fill="#1c1917"/>
        <path d="M47 109 Q53 111 58 108"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_exclamation',
    name: 'Ink Exclamation Mark',
    category: 'sketch',
    keywords: ['exclamation', 'important', 'alert', 'wow', 'emphasis', 'sketch'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="5.2" stroke-linecap="round" fill="none">
        <path d="M61 18 Q58 49 59 73"/>
        <circle cx="59" cy="95" r="5" fill="#1c1917"/>
        <path d="M35 28 L25 22 M84 27 L94 21 M83 55 L95 54"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_question',
    name: 'Ink Question Mark',
    category: 'sketch',
    keywords: ['question', 'ask', 'why', 'what', 'curious', 'sketch'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="5" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M38 38 C39 18 82 16 84 39 C86 56 60 58 59 75"/>
        <circle cx="59" cy="96" r="4.8" fill="#1c1917"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_heart',
    name: 'Sketchy Heart Outline',
    category: 'sketch',
    keywords: ['heart', 'love', 'like', 'favorite', 'sketch', 'doodle'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="4.6" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M60 98 C20 71 15 36 39 24 C53 18 60 35 60 35 C60 35 67 18 81 24 C105 36 100 71 60 98 Z"/>
        <path d="M32 34 C25 46 33 65 55 86" stroke-width="2.6" opacity="0.65"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_lightning',
    name: 'Jagged Ink Bolt',
    category: 'sketch',
    keywords: ['lightning', 'bolt', 'fast', 'energy', 'power', 'sketch'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="4.8" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M68 14 L32 62 H59 L46 106 L88 55 H60 L68 14 Z"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_speech_bubble',
    name: 'Ink Speech Bubble',
    category: 'sketch',
    keywords: ['speech', 'comment', 'note', 'talk', 'bubble', 'sketch'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="4.5" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M20 46 C20 26 98 22 100 49 C102 74 74 82 54 81 L34 99 L37 79 C24 73 20 62 20 46 Z"/>
        <path d="M40 48 H78 M40 60 H65" stroke-width="3.6"/>
      </g>
    </svg>`),
  },
  {
    id: 'sketch_tape_strip',
    name: 'Sketchy Tape Strip',
    category: 'sketch',
    keywords: ['tape', 'pin', 'photo', 'scrapbook', 'card', 'sketch'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 70">
      <g stroke="#1c1917" stroke-width="4" stroke-linecap="round" stroke-linejoin="round" fill="none">
        <path d="M18 22 L119 16 L112 26 L123 34 L114 48 L19 52 L27 42 L15 33 Z"/>
        <path d="M36 22 L44 50 M54 20 L62 49 M72 19 L80 48 M90 18 L98 48" stroke-width="2.5" opacity="0.65"/>
      </g>
    </svg>`),
  },

  // Personas & Peeps Pack (16 Open-Peeps inspired Editorial Busts)
  {
    id: 'persona_designer',
    name: 'Creative Designer (Beret & Glasses)',
    category: 'personas',
    keywords: ['persona', 'designer', 'creative', 'peep', 'user', 'glasses', 'beret'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M24 108 C24 85 40 76 60 76 C80 76 96 85 96 108" fill="#fef3c7"/>
        <ellipse cx="60" cy="54" rx="22" ry="25" fill="#fffbeb"/>
        <path d="M36 39 C40 20 84 18 86 35 C72 31 48 33 36 39 Z" fill="#d97706"/>
        <circle cx="51" cy="54" r="7" fill="none"/>
        <circle cx="69" cy="54" r="7" fill="none"/>
        <path d="M58 54 H62" fill="none"/>
        <circle cx="51" cy="54" r="1.6" fill="#1c1917"/>
        <circle cx="69" cy="54" r="1.6" fill="#1c1917"/>
        <path d="M53 67 C57 71 64 71 68 66" fill="none"/>
      </g>
    </svg>`),
  },
  {
    id: 'persona_developer',
    name: 'Engineer (Headphones & Hoodie)',
    category: 'personas',
    keywords: ['persona', 'developer', 'engineer', 'coder', 'headphones', 'hoodie', 'peep'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22 108 C22 86 38 78 60 78 C82 78 98 86 98 108" fill="#e7e5e4"/>
        <path d="M44 79 L60 95 L76 79" fill="none"/>
        <ellipse cx="60" cy="55" rx="21" ry="23" fill="#fffbeb"/>
        <path d="M36 53 C36 27 84 27 84 53" fill="none" stroke-width="4.2"/>
        <rect x="31" y="47" width="8" height="16" rx="4" fill="#d97706"/>
        <rect x="81" y="47" width="8" height="16" rx="4" fill="#d97706"/>
        <path d="M44 37 C52 29 70 30 78 39" fill="none"/>
        <circle cx="52" cy="55" r="2" fill="#1c1917"/>
        <circle cx="68" cy="55" r="2" fill="#1c1917"/>
        <path d="M54 66 Q60 70 67 66" fill="none"/>
      </g>
    </svg>`),
  },
  {
    id: 'persona_pm',
    name: 'Product Lead (Wavy Hair)',
    category: 'personas',
    keywords: ['persona', 'product', 'manager', 'pm', 'lead', 'woman', 'peep'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M33 48 C30 24 90 22 88 50 C92 66 86 78 82 84 C74 74 46 74 38 84 C32 76 30 62 33 48 Z" fill="#fef3c7"/>
        <path d="M24 108 C26 86 42 78 60 78 C78 78 94 86 96 108" fill="#fde68a"/>
        <ellipse cx="60" cy="54" rx="20" ry="22" fill="#fffbeb"/>
        <path d="M42 42 C50 32 72 34 78 44" fill="none"/>
        <circle cx="52" cy="54" r="2" fill="#1c1917"/>
        <circle cx="68" cy="54" r="2" fill="#1c1917"/>
        <path d="M52 65 Q60 72 69 65" fill="none"/>
      </g>
    </svg>`),
  },
  {
    id: 'persona_founder',
    name: 'Visionary Founder (Turtleneck)',
    category: 'personas',
    keywords: ['persona', 'founder', 'ceo', 'leader', 'turtleneck', 'peep'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M22 108 C24 85 40 78 60 78 C80 78 96 85 98 108" fill="#292524"/>
        <rect x="49" y="72" width="22" height="12" rx="4" fill="#44403c"/>
        <ellipse cx="60" cy="52" rx="20" ry="23" fill="#fffbeb"/>
        <path d="M41 41 C42 28 76 26 80 41 C69 36 52 36 41 41 Z" fill="#1c1917"/>
        <rect x="44" y="48" width="13" height="9" rx="2" fill="none"/>
        <rect x="63" y="48" width="13" height="9" rx="2" fill="none"/>
        <path d="M57 52 H63" fill="none"/>
        <path d="M54 65 H66" fill="none"/>
      </g>
    </svg>`),
  },
  {
    id: 'persona_researcher',
    name: 'UX Researcher (Bun & Notepad)',
    category: 'personas',
    keywords: ['persona', 'researcher', 'ux', 'interview', 'bun', 'peep'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="60" cy="24" r="11" fill="#1c1917"/>
        <path d="M24 108 C26 86 41 78 60 78 C79 78 94 86 96 108" fill="#fed7aa"/>
        <ellipse cx="60" cy="54" rx="20" ry="23" fill="#fffbeb"/>
        <path d="M40 46 C44 30 76 30 80 46" fill="none"/>
        <circle cx="52" cy="54" r="2" fill="#1c1917"/>
        <circle cx="68" cy="54" r="2" fill="#1c1917"/>
        <path d="M53 65 C58 69 64 69 67 65" fill="none"/>
        <rect x="74" y="84" width="22" height="24" rx="3" fill="#ffffff"/>
        <path d="M79 92 H91 M79 98 H89" fill="none" stroke-width="2.2"/>
      </g>
    </svg>`),
  },
  {
    id: 'persona_happy_customer',
    name: 'Delighted Customer',
    category: 'personas',
    keywords: ['persona', 'customer', 'happy', 'user', 'joy', 'peep'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M24 108 C25 85 40 77 60 77 C80 77 95 85 96 108" fill="#dcfce7"/>
        <ellipse cx="60" cy="53" rx="21" ry="23" fill="#fffbeb"/>
        <path d="M39 45 C40 25 80 25 81 45 C74 37 46 37 39 45 Z" fill="#92400e"/>
        <path d="M48 53 C50 49 54 49 56 53" fill="none"/>
        <path d="M64 53 C66 49 70 49 72 53" fill="none"/>
        <path d="M49 62 C55 71 65 71 71 62 Z" fill="#f97316"/>
        <path d="M90 25 L93 31 L99 34 L93 37 L90 43 L87 37 L81 34 L87 31 Z" fill="#f59e0b" stroke-width="2"/>
      </g>
    </svg>`),
  },
  {
    id: 'persona_confused_user',
    name: 'Confused User (Friction Point)',
    category: 'personas',
    keywords: ['persona', 'confused', 'question', 'friction', 'painpoint', 'user'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M24 108 C25 86 40 78 60 78 C80 78 95 86 96 108" fill="#fee2e2"/>
        <ellipse cx="60" cy="54" rx="20" ry="23" fill="#fffbeb"/>
        <path d="M40 43 C44 26 76 26 80 43" fill="none"/>
        <path d="M46 47 L55 50 M65 50 L74 47" fill="none" stroke-width="2.4"/>
        <circle cx="51" cy="56" r="2" fill="#1c1917"/>
        <circle cx="69" cy="56" r="2" fill="#1c1917"/>
        <path d="M53 68 Q60 63 67 68" fill="none"/>
        <path d="M87 26 C87 19 98 19 98 26 C98 31 92 32 92 36" fill="none" stroke="#dc2626" stroke-width="3.5"/>
        <circle cx="92" cy="43" r="1.8" fill="#dc2626" stroke="none"/>
      </g>
    </svg>`),
  },
  {
    id: 'persona_analyst',
    name: 'Data Analyst (Square Frames)',
    category: 'personas',
    keywords: ['persona', 'analyst', 'data', 'metrics', 'glasses', 'peep'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M24 108 C25 85 40 77 60 77 C80 77 95 85 96 108" fill="#dbeafe"/>
        <path d="M51 78 L60 92 L69 78" fill="#ffffff"/>
        <ellipse cx="60" cy="53" rx="21" ry="23" fill="#fffbeb"/>
        <path d="M39 42 C45 27 78 27 81 42" fill="#44403c"/>
        <rect x="44" y="49" width="13" height="10" rx="2" fill="#ffffff"/>
        <rect x="63" y="49" width="13" height="10" rx="2" fill="#ffffff"/>
        <path d="M57 53 H63" fill="none"/>
        <circle cx="50.5" cy="54" r="1.5" fill="#1c1917"/>
        <circle cx="69.5" cy="54" r="1.5" fill="#1c1917"/>
        <path d="M54 66 H66" fill="none"/>
      </g>
    </svg>`),
  },
  {
    id: 'persona_marketer',
    name: 'Storyteller (Short Bob)',
    category: 'personas',
    keywords: ['persona', 'marketer', 'storyteller', 'writer', 'woman', 'peep'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M35 45 C35 23 86 23 86 45 L89 72 L31 72 Z" fill="#7c2d12"/>
        <path d="M24 108 C25 85 40 77 60 77 C80 77 95 85 96 108" fill="#ffedd5"/>
        <ellipse cx="60" cy="54" rx="19" ry="22" fill="#fffbeb"/>
        <circle cx="52" cy="54" r="2" fill="#1c1917"/>
        <circle cx="68" cy="54" r="2" fill="#1c1917"/>
        <path d="M53 65 C58 70 64 70 68 65" fill="none"/>
      </g>
    </svg>`),
  },
  {
    id: 'persona_mentor',
    name: 'Senior Advisor (Beard & Cap)',
    category: 'personas',
    keywords: ['persona', 'mentor', 'advisor', 'beard', 'cap', 'peep'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M24 108 C25 85 40 77 60 77 C80 77 95 85 96 108" fill="#f5f5f4"/>
        <ellipse cx="60" cy="55" rx="20" ry="23" fill="#fffbeb"/>
        <path d="M40 58 C42 74 51 80 60 80 C69 80 78 74 80 58 C73 63 47 63 40 58 Z" fill="#57534e"/>
        <path d="M38 40 C38 25 80 25 82 40 L94 42 L38 40 Z" fill="#d97706"/>
        <circle cx="52" cy="52" r="2" fill="#1c1917"/>
        <circle cx="68" cy="52" r="2" fill="#1c1917"/>
        <path d="M54 66 Q60 70 66 66" stroke="#ffffff" fill="none" stroke-width="2.4"/>
      </g>
    </svg>`),
  },
  {
    id: 'persona_student',
    name: 'Curious Learner (Ponytail)',
    category: 'personas',
    keywords: ['persona', 'student', 'learner', 'curious', 'ponytail', 'peep'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M78 36 C92 34 98 48 92 66 C87 55 83 49 78 46 Z" fill="#292524"/>
        <path d="M24 108 C25 85 40 77 60 77 C80 77 95 85 96 108" fill="#fef08a"/>
        <ellipse cx="60" cy="54" rx="20" ry="22" fill="#fffbeb"/>
        <path d="M40 44 C44 28 76 28 80 44" fill="#292524"/>
        <circle cx="52" cy="54" r="2.2" fill="#1c1917"/>
        <circle cx="68" cy="54" r="2.2" fill="#1c1917"/>
        <path d="M53 65 Q60 71 67 65" fill="none"/>
      </g>
    </svg>`),
  },
  {
    id: 'persona_ops',
    name: 'Operations Pro (Coffee Mug)',
    category: 'personas',
    keywords: ['persona', 'ops', 'operations', 'coffee', 'work', 'peep'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M24 108 C25 85 40 77 60 77 C80 77 95 85 96 108" fill="#e0e7ff"/>
        <ellipse cx="60" cy="53" rx="20" ry="22" fill="#fffbeb"/>
        <path d="M40 43 C42 29 76 27 80 43" fill="none"/>
        <circle cx="52" cy="53" r="2" fill="#1c1917"/>
        <circle cx="68" cy="53" r="2" fill="#1c1917"/>
        <path d="M54 64 Q60 68 66 64" fill="none"/>
        <rect x="75" y="84" width="18" height="19" rx="3" fill="#f59e0b"/>
        <path d="M93 89 C99 89 99 98 93 98" fill="none"/>
      </g>
    </svg>`),
  },
  {
    id: 'persona_skeptic',
    name: 'Critical Reviewer',
    category: 'personas',
    keywords: ['persona', 'skeptic', 'reviewer', 'qa', 'critique', 'peep'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M24 108 C25 85 40 77 60 77 C80 77 95 85 96 108" fill="#f5f5f4"/>
        <ellipse cx="60" cy="53" rx="20" ry="23" fill="#fffbeb"/>
        <path d="M40 41 C45 27 77 27 80 41" fill="#1c1917"/>
        <path d="M45 45 L55 48 M64 47 L75 43" fill="none" stroke-width="2.5"/>
        <circle cx="51" cy="54" r="2" fill="#1c1917"/>
        <circle cx="69" cy="54" r="2" fill="#1c1917"/>
        <path d="M52 66 H68" fill="none"/>
      </g>
    </svg>`),
  },
  {
    id: 'persona_poweruser',
    name: 'Power User (Lightning Crown)',
    category: 'personas',
    keywords: ['persona', 'power', 'champion', 'superfan', 'user', 'peep'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M42 29 L48 16 L60 24 L72 16 L78 29 Z" fill="#fbbf24"/>
        <path d="M24 108 C25 85 40 77 60 77 C80 77 95 85 96 108" fill="#fef3c7"/>
        <ellipse cx="60" cy="54" rx="20" ry="22" fill="#fffbeb"/>
        <circle cx="52" cy="53" r="2.2" fill="#1c1917"/>
        <circle cx="68" cy="53" r="2.2" fill="#1c1917"/>
        <path d="M51 64 C56 71 64 71 69 64" fill="none"/>
      </g>
    </svg>`),
  },
  {
    id: 'persona_team_duo',
    name: 'Collaborating Pair',
    category: 'personas',
    keywords: ['persona', 'team', 'pair', 'collab', 'users', 'group', 'peep'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3" stroke-linecap="round" stroke-linejoin="round">
        <path d="M12 106 C13 88 26 80 42 80 C58 80 68 88 69 106" fill="#fde68a"/>
        <circle cx="42" cy="57" r="16" fill="#fffbeb"/>
        <circle cx="37" cy="56" r="1.8" fill="#1c1917"/>
        <circle cx="47" cy="56" r="1.8" fill="#1c1917"/>
        <path d="M37 64 Q42 68 47 64" fill="none"/>
        <path d="M52 106 C53 88 65 80 81 80 C97 80 108 88 109 106" fill="#fed7aa"/>
        <circle cx="81" cy="54" r="16" fill="#fffbeb"/>
        <path d="M66 49 C69 34 93 34 96 49" fill="#44403c"/>
        <circle cx="76" cy="54" r="1.8" fill="#1c1917"/>
        <circle cx="86" cy="54" r="1.8" fill="#1c1917"/>
        <path d="M76 62 Q81 66 86 62" fill="none"/>
      </g>
    </svg>`),
  },
  {
    id: 'persona_facilitator',
    name: 'Workshop Host (Megaphone)',
    category: 'personas',
    keywords: ['persona', 'facilitator', 'host', 'workshop', 'speaker', 'megaphone'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M18 108 C19 85 34 78 52 78 C70 78 82 85 84 108" fill="#ffedd5"/>
        <ellipse cx="51" cy="53" rx="19" ry="22" fill="#fffbeb"/>
        <path d="M33 41 C37 27 65 27 69 41" fill="#1c1917"/>
        <circle cx="44" cy="53" r="2" fill="#1c1917"/>
        <circle cx="58" cy="53" r="2" fill="#1c1917"/>
        <circle cx="51" cy="65" r="4" fill="#f97316"/>
        <path d="M74 62 L98 48 L98 76 L74 68 Z" fill="#fbbf24"/>
        <path d="M104 54 L111 50 M104 64 H113 M104 72 L111 76" stroke="#d97706" fill="none"/>
      </g>
    </svg>`),
  },

  // UI & Wireframe Annotations Pack (12 Hand-drawn Editorial Stamps)
  {
    id: 'wf_browser_frame',
    name: 'Sketchy Browser Window',
    category: 'wireframe',
    keywords: ['wireframe', 'browser', 'web', 'ui', 'card', 'mockup', 'screen'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 110">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="10" y="14" width="120" height="82" rx="8" fill="#fffbeb"/>
        <path d="M10 34 H130" fill="none"/>
        <circle cx="22" cy="24" r="2.5" fill="#ef4444" stroke="none"/>
        <circle cx="31" cy="24" r="2.5" fill="#f59e0b" stroke="none"/>
        <circle cx="40" cy="24" r="2.5" fill="#22c55e" stroke="none"/>
        <rect x="22" y="45" width="44" height="38" rx="4" fill="#fef3c7"/>
        <path d="M76 50 H116 M76 62 H112 M76 74 H98" fill="none"/>
      </g>
    </svg>`),
  },
  {
    id: 'wf_mobile_frame',
    name: 'Mobile Wireframe Card',
    category: 'wireframe',
    keywords: ['wireframe', 'mobile', 'phone', 'app', 'ui', 'ios', 'screen'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 110 130">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="24" y="10" width="62" height="110" rx="12" fill="#fffbeb"/>
        <path d="M46 19 H64" fill="none" stroke-width="2.5"/>
        <rect x="33" y="30" width="44" height="28" rx="5" fill="#fef3c7"/>
        <path d="M34 69 H76 M34 80 H68 M34 91 H58" fill="none" stroke-width="2.6"/>
        <rect x="36" y="101" width="38" height="11" rx="5" fill="#d97706"/>
      </g>
    </svg>`),
  },
  {
    id: 'wf_push_pin',
    name: 'Editorial Push Pin',
    category: 'wireframe',
    keywords: ['wireframe', 'pin', 'tack', 'note', 'anchor', 'callout'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
        <ellipse cx="60" cy="30" rx="22" ry="12" fill="#ef4444"/>
        <path d="M45 38 L42 64 L78 64 L75 38" fill="#dc2626"/>
        <path d="M60 64 L60 106" fill="none" stroke-width="4.2"/>
      </g>
    </svg>`),
  },
  {
    id: 'wf_ab_test',
    name: 'A/B Experiment Split',
    category: 'wireframe',
    keywords: ['wireframe', 'ab', 'test', 'experiment', 'split', 'ux'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 130 100">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="10" y="18" width="48" height="64" rx="8" fill="#fef3c7"/>
        <rect x="72" y="18" width="48" height="64" rx="8" fill="#fed7aa"/>
        <path d="M26 58 L34 38 L42 58 M29 52 H39" fill="none"/>
        <path d="M88 38 V58 M88 38 H98 C102 38 102 47 97 48 H88 M88 48 H99 C103 48 103 58 98 58 H88" fill="none"/>
        <path d="M61 50 H69" stroke-dasharray="3 3" fill="none"/>
      </g>
    </svg>`),
  },
  {
    id: 'wf_metric_spark',
    name: 'Growth Sparkline Card',
    category: 'wireframe',
    keywords: ['wireframe', 'metric', 'chart', 'growth', 'kpi', 'analytics', 'sparkline'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 105">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="10" y="14" width="120" height="77" rx="10" fill="#fffbeb"/>
        <path d="M24 72 L46 58 L64 64 L88 36 L114 28" fill="none" stroke="#16a34a" stroke-width="4.2"/>
        <path d="M104 26 L115 27 L111 38" fill="none" stroke="#16a34a" stroke-width="3.5"/>
        <path d="M24 30 H52" fill="none" stroke-width="3"/>
      </g>
    </svg>`),
  },
  {
    id: 'wf_funnel_sketch',
    name: 'Conversion Funnel',
    category: 'wireframe',
    keywords: ['wireframe', 'funnel', 'conversion', 'pipeline', 'ux', 'product'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <polygon points="18,22 102,22 86,48 34,48" fill="#fef3c7"/>
        <polygon points="35,54 85,54 73,78 47,78" fill="#fde68a"/>
        <polygon points="48,84 72,84 65,104 55,104" fill="#d97706"/>
      </g>
    </svg>`),
  },
  {
    id: 'wf_journey_node',
    name: 'Journey Step Milestone',
    category: 'wireframe',
    keywords: ['wireframe', 'journey', 'flow', 'step', 'milestone', 'touchpoint'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 90">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="28" cy="45" r="14" fill="#fde68a"/>
        <path d="M44 45 H88" fill="none" stroke-dasharray="5 5"/>
        <polygon points="84,38 96,45 84,52" fill="#1c1917"/>
        <rect x="98" y="25" width="32" height="40" rx="6" fill="#fffbeb"/>
        <path d="M106 39 H122 M106 49 H118" fill="none" stroke-width="2.5"/>
      </g>
    </svg>`),
  },
  {
    id: 'wf_bug_alert',
    name: 'Blocker / Bug Alert',
    category: 'wireframe',
    keywords: ['wireframe', 'bug', 'alert', 'blocker', 'issue', 'qa'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
        <ellipse cx="60" cy="64" rx="22" ry="26" fill="#fee2e2"/>
        <circle cx="60" cy="36" r="11" fill="#ef4444"/>
        <path d="M49 28 L42 19 M71 28 L78 19 M38 56 H24 M36 72 H22 M82 56 H96 M84 72 H98 M60 48 V90" fill="none"/>
      </g>
    </svg>`),
  },
  {
    id: 'wf_ship_it_seal',
    name: 'Ship It! Wax Seal',
    category: 'wireframe',
    keywords: ['wireframe', 'ship', 'approved', 'launch', 'seal', 'stamp'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="60" cy="60" r="42" fill="#d97706"/>
        <circle cx="60" cy="60" r="32" fill="#fef3c7" stroke-dasharray="4 4"/>
        <path d="M44 61 L55 72 L78 48" fill="none" stroke="#15803d" stroke-width="5.5"/>
      </g>
    </svg>`),
  },
  {
    id: 'wf_pain_point',
    name: 'User Friction Burst',
    category: 'wireframe',
    keywords: ['wireframe', 'pain', 'friction', 'warning', 'ux', 'burst'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round">
        <polygon points="60,12 72,34 98,24 86,48 108,64 82,74 92,98 66,86 52,108 42,84 16,90 30,66 12,48 36,42 28,18 52,32" fill="#fef08a"/>
        <path d="M60 40 V62" fill="none" stroke-width="5"/>
        <circle cx="60" cy="74" r="3.2" fill="#1c1917" stroke="none"/>
      </g>
    </svg>`),
  },
  {
    id: 'wf_quote_callout',
    name: 'Interview Pull-Quote',
    category: 'wireframe',
    keywords: ['wireframe', 'quote', 'interview', 'research', 'voice', 'callout'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 140 100">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <rect x="10" y="16" width="120" height="68" rx="12" fill="#fffbeb"/>
        <path d="M32 34 C25 34 25 46 32 46 V54 M48 34 C41 34 41 46 48 46 V54" fill="none" stroke="#d97706" stroke-width="4"/>
        <path d="M64 42 H112 M64 56 H98" fill="none"/>
      </g>
    </svg>`),
  },
  {
    id: 'wf_north_star',
    name: 'North Star Compass',
    category: 'wireframe',
    keywords: ['wireframe', 'north', 'star', 'compass', 'strategy', 'vision'],
    svg: svgToDataUri(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120">
      <g stroke="#1c1917" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round">
        <circle cx="60" cy="60" r="40" fill="#fffbeb"/>
        <polygon points="60,24 70,54 96,60 70,66 60,96 50,66 24,60 50,54" fill="#f59e0b"/>
        <circle cx="60" cy="60" r="6" fill="#1c1917"/>
      </g>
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
  {
    id: 'cma_111654',
    title: 'South Wind, Clear Sky (Red Fuji)',
    photographer: 'Katsushika Hokusai · Cleveland Museum (CC0)',
    src: 'https://openaccess-cdn.clevelandart.org/1930.189/1930.189_web.jpg',
    thumbnail: 'https://openaccess-cdn.clevelandart.org/1930.189/1930.189_web.jpg',
    width: 1000,
    height: 680,
    category: 'museum',
    tags: ['museum', 'art', 'hokusai', 'fuji', 'woodblock', 'japan', 'archive', 'fine art'],
  },
  {
    id: 'cma_122833',
    title: 'Splendid View at Futamigaura Bay',
    photographer: 'Utagawa Kuniyoshi · Cleveland Museum (CC0)',
    src: 'https://openaccess-cdn.clevelandart.org/1943.10/1943.10_web.jpg',
    thumbnail: 'https://openaccess-cdn.clevelandart.org/1943.10/1943.10_web.jpg',
    width: 1000,
    height: 700,
    category: 'museum',
    tags: ['museum', 'art', 'woodblock', 'sea', 'bay', 'fine art', 'archive'],
  },
  {
    id: 'vam_O1324680',
    title: 'Architectural Proposal for the Great Triffid',
    photographer: 'Kevin Haley · V&A Museum London',
    src: 'https://framemark.vam.ac.uk/collections/2015HY0462/full/!800,800/0/default.jpg',
    thumbnail: 'https://framemark.vam.ac.uk/collections/2015HY0462/full/!400,400/0/default.jpg',
    width: 800,
    height: 600,
    category: 'museum',
    tags: ['museum', 'architecture', 'drawing', 'design', 'sketch', 'archive', 'vam'],
  },
  {
    id: 'vam_2014GW4708',
    title: 'Vintage Editorial Graphic Poster Archive',
    photographer: 'Victoria and Albert Museum London',
    src: 'https://framemark.vam.ac.uk/collections/2014GW4708/full/!800,800/0/default.jpg',
    thumbnail: 'https://framemark.vam.ac.uk/collections/2014GW4708/full/!400,400/0/default.jpg',
    width: 800,
    height: 600,
    category: 'museum',
    tags: ['museum', 'poster', 'graphic', 'print', 'typography', 'design', 'archive'],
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

/* =========================================================
   5. GOOGLE NOTO ANIMATED EMOJIS (Zero-Key Official CDN)
   ========================================================= */

export interface AnimatedNotoEmoji {
  id: string
  emoji: string
  codepoint: string
  title: string
  keywords: string[]
  gifUrl: string
}

const NOTO_ANIMATED_SEEDS: { emoji: string; codepoint: string; title: string; keywords: string[] }[] = [
  { emoji: '🔥', codepoint: '1f525', title: 'Fire', keywords: ['fire', 'hot', 'lit', 'flame', 'burn'] },
  { emoji: '🚀', codepoint: '1f680', title: 'Rocket', keywords: ['rocket', 'launch', 'ship', 'fast', 'space'] },
  { emoji: '✨', codepoint: '2728', title: 'Sparkles', keywords: ['sparkles', 'magic', 'shine', 'new', 'clean'] },
  { emoji: '🎉', codepoint: '1f389', title: 'Party Popper', keywords: ['party', 'celebrate', 'confetti', 'yay'] },
  { emoji: '🤯', codepoint: '1f92f', title: 'Mind Blown', keywords: ['mind', 'blown', 'wow', 'shock', 'amazed'] },
  { emoji: '❤️', codepoint: '2764_fe0f', title: 'Red Heart', keywords: ['heart', 'love', 'like', 'favorite'] },
  { emoji: '👏', codepoint: '1f44f', title: 'Clapping Hands', keywords: ['clap', 'applause', 'bravo', 'congrats'] },
  { emoji: '🙌', codepoint: '1f64c', title: 'Raising Hands', keywords: ['hands', 'hooray', 'celebrate', 'praise'] },
  { emoji: '💯', codepoint: '1f4af', title: '100 Score', keywords: ['100', 'perfect', 'agree', 'score'] },
  { emoji: '🤩', codepoint: '1f929', title: 'Star-Struck', keywords: ['star', 'excited', 'wow', 'love', 'happy'] },
  { emoji: '😂', codepoint: '1f602', title: 'Tears of Joy', keywords: ['laugh', 'funny', 'lol', 'haha', 'happy'] },
  { emoji: '🥳', codepoint: '1f973', title: 'Partying Face', keywords: ['party', 'birthday', 'fun', 'celebrate'] },
  { emoji: '🤔', codepoint: '1f914', title: 'Thinking Face', keywords: ['think', 'hmm', 'wonder', 'question'] },
  { emoji: '👀', codepoint: '1f440', title: 'Eyes', keywords: ['eyes', 'look', 'watch', 'see', 'curious'] },
  { emoji: '💡', codepoint: '1f4a1', title: 'Light Bulb', keywords: ['idea', 'bulb', 'light', 'smart', 'aha'] },
  { emoji: '🏆', codepoint: '1f3c6', title: 'Trophy', keywords: ['trophy', 'win', 'winner', 'award', 'prize'] },
  { emoji: '⚡', codepoint: '26a1', title: 'High Voltage', keywords: ['zap', 'lightning', 'bolt', 'fast', 'energy'] },
  { emoji: '🫡', codepoint: '1fae1', title: 'Saluting Face', keywords: ['salute', 'respect', 'yes', 'roger'] },
  { emoji: '😍', codepoint: '1f60d', title: 'Heart Eyes', keywords: ['love', 'heart', 'adore', 'smile'] },
  { emoji: '😎', codepoint: '1f60e', title: 'Cool Sunglasses', keywords: ['cool', 'sunglasses', 'chill', 'awesome'] },
  { emoji: '😭', codepoint: '1f62d', title: 'Loudly Crying', keywords: ['cry', 'sad', 'tears', 'sob'] },
  { emoji: '😱', codepoint: '1f631', title: 'Screaming Fear', keywords: ['shock', 'scream', 'omg', 'whoa'] },
  { emoji: '🙏', codepoint: '1f64f', title: 'Folded Hands', keywords: ['please', 'thank', 'thanks', 'hope'] },
  { emoji: '👍', codepoint: '1f44d', title: 'Thumbs Up', keywords: ['thumbs', 'up', 'yes', 'good', 'ok', 'approve'] },
  { emoji: '👋', codepoint: '1f44b', title: 'Waving Hand', keywords: ['wave', 'hi', 'hello', 'bye'] },
  { emoji: '🎯', codepoint: '1f3af', title: 'Bullseye Target', keywords: ['target', 'goal', 'focus', 'hit', 'aim'] },
  { emoji: '💎', codepoint: '1f48e', title: 'Gem Stone', keywords: ['gem', 'diamond', 'value', 'premium'] },
  { emoji: '🌈', codepoint: '1f308', title: 'Rainbow', keywords: ['rainbow', 'color', 'pride', 'sky'] },
  { emoji: '🦄', codepoint: '1f984', title: 'Unicorn', keywords: ['unicorn', 'magic', 'startup', 'rare'] },
  { emoji: '🐝', codepoint: '1f41d', title: 'Honeybee', keywords: ['bee', 'busy', 'work', 'nature'] },
  { emoji: '🐢', codepoint: '1f422', title: 'Turtle', keywords: ['turtle', 'slow', 'steady', 'animal'] },
  { emoji: '☕', codepoint: '2615', title: 'Hot Coffee', keywords: ['coffee', 'tea', 'break', 'morning', 'cafe'] },
  { emoji: '🍕', codepoint: '1f355', title: 'Pizza', keywords: ['pizza', 'food', 'lunch', 'party'] },
  { emoji: '🎂', codepoint: '1f382', title: 'Birthday Cake', keywords: ['cake', 'birthday', 'sweet', 'celebrate'] },
  { emoji: '🎈', codepoint: '1f388', title: 'Balloon', keywords: ['balloon', 'party', 'float', 'fun'] },
  { emoji: '🪩', codepoint: '1faa9', title: 'Mirror Ball', keywords: ['disco', 'party', 'dance', 'shine'] },
  { emoji: '🧠', codepoint: '1f9e0', title: 'Brain', keywords: ['brain', 'smart', 'ai', 'think', 'mind'] },
  { emoji: '💬', codepoint: '1f4ac', title: 'Speech Balloon', keywords: ['chat', 'comment', 'talk', 'message'] },
  { emoji: '⏰', codepoint: '23f0', title: 'Alarm Clock', keywords: ['time', 'alarm', 'clock', 'deadline'] },
  { emoji: '✅', codepoint: '2705', title: 'Check Mark', keywords: ['check', 'done', 'complete', 'yes', 'verified'] },
  { emoji: '😀', codepoint: '1f600', title: 'Grinning Face', keywords: ['grin', 'smile', 'happy'] },
  { emoji: '😁', codepoint: '1f601', title: 'Beaming Face', keywords: ['beam', 'smile', 'happy'] },
  { emoji: '😄', codepoint: '1f604', title: 'Grinning Eyes', keywords: ['happy', 'smile', 'joy'] },
  { emoji: '😅', codepoint: '1f605', title: 'Grin Sweat', keywords: ['phew', 'relief', 'sweat'] },
  { emoji: '😆', codepoint: '1f606', title: 'Squinting Laugh', keywords: ['laugh', 'haha', 'happy'] },
  { emoji: '🤣', codepoint: '1f923', title: 'Rolling Laughing', keywords: ['rofl', 'lol', 'funny'] },
  { emoji: '😉', codepoint: '1f609', title: 'Winking Face', keywords: ['wink', 'flirt', 'playful'] },
  { emoji: '😊', codepoint: '1f60a', title: 'Smiling Blush', keywords: ['blush', 'warm', 'kind'] },
  { emoji: '😇', codepoint: '1f607', title: 'Halo Angel', keywords: ['angel', 'innocent', 'good'] },
  { emoji: '🥰', codepoint: '1f970', title: 'Smiling Hearts', keywords: ['love', 'adore', 'sweet'] },
  { emoji: '😘', codepoint: '1f618', title: 'Blowing Kiss', keywords: ['kiss', 'love', 'heart'] },
  { emoji: '😋', codepoint: '1f60b', title: 'Yum Face', keywords: ['yum', 'tasty', 'delicious'] },
  { emoji: '😜', codepoint: '1f61c', title: 'Winking Tongue', keywords: ['silly', 'playful', 'fun'] },
  { emoji: '🤪', codepoint: '1f92a', title: 'Zany Face', keywords: ['crazy', 'wild', 'fun'] },
  { emoji: '🤑', codepoint: '1f911', title: 'Money Face', keywords: ['money', 'rich', 'dollar'] },
  { emoji: '🤗', codepoint: '1f917', title: 'Hugging Face', keywords: ['hug', 'warm', 'care'] },
  { emoji: '🤭', codepoint: '1f92d', title: 'Hand Over Mouth', keywords: ['oops', 'giggle', 'shy'] },
  { emoji: '🤫', codepoint: '1f92b', title: 'Shushing Face', keywords: ['shh', 'secret', 'quiet'] },
  { emoji: '🤐', codepoint: '1f910', title: 'Zipper Mouth', keywords: ['secret', 'zip', 'silent'] },
  { emoji: '🤨', codepoint: '1f928', title: 'Raised Eyebrow', keywords: ['skeptic', 'doubt', 'hmm'] },
  { emoji: '😐', codepoint: '1f610', title: 'Neutral Face', keywords: ['meh', 'neutral', 'blank'] },
  { emoji: '😑', codepoint: '1f611', title: 'Expressionless', keywords: ['done', 'flat', 'blank'] },
  { emoji: '😶', codepoint: '1f636', title: 'No Mouth', keywords: ['speechless', 'quiet'] },
  { emoji: '😏', codepoint: '1f60f', title: 'Smirking Face', keywords: ['smirk', 'cool', 'confident'] },
  { emoji: '😒', codepoint: '1f612', title: 'Unamused', keywords: ['bored', 'unimpressed'] },
  { emoji: '🙄', codepoint: '1f644', title: 'Eye Roll', keywords: ['eyeroll', 'whatever', 'ugh'] },
  { emoji: '😬', codepoint: '1f62c', title: 'Grimacing', keywords: ['awkward', 'yikes', 'nervous'] },
  { emoji: '😌', codepoint: '1f60c', title: 'Relieved Face', keywords: ['calm', 'peace', 'relief'] },
  { emoji: '😔', codepoint: '1f614', title: 'Pensive Face', keywords: ['sad', 'sorry', 'down'] },
  { emoji: '😪', codepoint: '1f62a', title: 'Sleepy Face', keywords: ['sleepy', 'tired'] },
  { emoji: '🤤', codepoint: '1f924', title: 'Drooling Face', keywords: ['hungry', 'want', 'yum'] },
  { emoji: '😴', codepoint: '1f634', title: 'Sleeping', keywords: ['sleep', 'zzz', 'nap'] },
  { emoji: '😷', codepoint: '1f637', title: 'Medical Mask', keywords: ['mask', 'sick', 'health'] },
  { emoji: '🤒', codepoint: '1f912', title: 'Thermometer', keywords: ['fever', 'sick'] },
  { emoji: '🤕', codepoint: '1f915', title: 'Head Bandage', keywords: ['hurt', 'ouch'] },
  { emoji: '🤢', codepoint: '1f922', title: 'Nauseated', keywords: ['sick', 'gross'] },
  { emoji: '🤮', codepoint: '1f92e', title: 'Vomiting', keywords: ['gross', 'ew'] },
  { emoji: '🤧', codepoint: '1f927', title: 'Sneezing', keywords: ['sneeze', 'achoo'] },
  { emoji: '🥵', codepoint: '1f975', title: 'Hot Face', keywords: ['hot', 'heat', 'sweat'] },
  { emoji: '🥶', codepoint: '1f976', title: 'Cold Face', keywords: ['cold', 'freeze', 'ice'] },
  { emoji: '🥴', codepoint: '1f974', title: 'Woozy Face', keywords: ['dizzy', 'woozy'] },
  { emoji: '😵', codepoint: '1f635', title: 'Dizzy Face', keywords: ['dizzy', 'ko'] },
  { emoji: '🤠', codepoint: '1f920', title: 'Cowboy Hat', keywords: ['cowboy', 'yeehaw'] },
  { emoji: '🥸', codepoint: '1f978', title: 'Disguised Face', keywords: ['disguise', 'incognito'] },
  { emoji: '🧐', codepoint: '1f9d0', title: 'Monocle Face', keywords: ['inspect', 'research', 'curious'] },
  { emoji: '😕', codepoint: '1f615', title: 'Confused', keywords: ['confused', 'unsure'] },
  { emoji: '😟', codepoint: '1f61f', title: 'Worried', keywords: ['worry', 'anxious'] },
  { emoji: '😮', codepoint: '1f62e', title: 'Open Mouth', keywords: ['wow', 'surprised'] },
  { emoji: '😲', codepoint: '1f632', title: 'Astonished', keywords: ['amazed', 'shock'] },
  { emoji: '😳', codepoint: '1f633', title: 'Flushed', keywords: ['embarrassed', 'shy'] },
  { emoji: '🥺', codepoint: '1f97a', title: 'Pleading Eyes', keywords: ['please', 'puppy', 'cute'] },
  { emoji: '😨', codepoint: '1f628', title: 'Fearful', keywords: ['scared', 'fear'] },
  { emoji: '😰', codepoint: '1f630', title: 'Anxious Sweat', keywords: ['nervous', 'sweat'] },
  { emoji: '😢', codepoint: '1f622', title: 'Crying', keywords: ['sad', 'tear'] },
  { emoji: '😤', codepoint: '1f624', title: 'Triumph Steam', keywords: ['proud', 'mad', 'huff'] },
  { emoji: '😡', codepoint: '1f621', title: 'Angry', keywords: ['angry', 'mad'] },
  { emoji: '🤬', codepoint: '1f92c', title: 'Swearing', keywords: ['angry', 'rant'] },
  { emoji: '😈', codepoint: '1f608', title: 'Smiling Imp', keywords: ['devil', 'mischief'] },
  { emoji: '💀', codepoint: '1f480', title: 'Skull', keywords: ['dead', 'lol', 'skull'] },
  { emoji: '👻', codepoint: '1f47b', title: 'Ghost', keywords: ['ghost', 'boo', 'spooky'] },
  { emoji: '👽', codepoint: '1f47d', title: 'Alien', keywords: ['alien', 'space', 'ufo'] },
  { emoji: '🤖', codepoint: '1f916', title: 'Robot', keywords: ['robot', 'ai', 'bot'] },
  { emoji: '💩', codepoint: '1f4a9', title: 'Poop', keywords: ['poop', 'funny'] },
  { emoji: '💪', codepoint: '1f4aa', title: 'Flexed Bicep', keywords: ['strong', 'power', 'win'] },
  { emoji: '🤝', codepoint: '1f91d', title: 'Handshake', keywords: ['deal', 'agree', 'partner'] },
  { emoji: '🤞', codepoint: '1f91e', title: 'Crossed Fingers', keywords: ['luck', 'hope'] },
  { emoji: '✌️', codepoint: '270c_fe0f', title: 'Victory Peace', keywords: ['peace', 'victory'] },
  { emoji: '🤟', codepoint: '1f91f', title: 'Love You Gesture', keywords: ['love', 'rock'] },
  { emoji: '🤘', codepoint: '1f918', title: 'Rock On', keywords: ['rock', 'metal', 'music'] },
  { emoji: '👌', codepoint: '1f44c', title: 'OK Hand', keywords: ['ok', 'perfect', 'nice'] },
  { emoji: '🤌', codepoint: '1f90c', title: 'Pinched Fingers', keywords: ['chef', 'italian', 'perfect'] },
  { emoji: '👎', codepoint: '1f44e', title: 'Thumbs Down', keywords: ['no', 'bad', 'disagree'] },
  { emoji: '🎊', codepoint: '1f38a', title: 'Confetti Ball', keywords: ['party', 'celebrate'] },
  { emoji: '🎁', codepoint: '1f381', title: 'Wrapped Gift', keywords: ['gift', 'present', 'bonus'] },
  { emoji: '🥇', codepoint: '1f947', title: 'Gold Medal', keywords: ['first', 'gold', 'winner'] },
  { emoji: '🌟', codepoint: '1f31f', title: 'Glowing Star', keywords: ['star', 'shine', 'great'] },
  { emoji: '💫', codepoint: '1f4ab', title: 'Dizzy Star', keywords: ['spark', 'magic'] },
  { emoji: '💥', codepoint: '1f4a5', title: 'Collision Boom', keywords: ['boom', 'bang', 'impact'] },
  { emoji: '💻', codepoint: '1f4bb', title: 'Laptop', keywords: ['code', 'work', 'tech'] },
  { emoji: '📸', codepoint: '1f4f8', title: 'Camera Flash', keywords: ['photo', 'snap'] },
  { emoji: '🔔', codepoint: '1f514', title: 'Bell', keywords: ['alert', 'notify', 'ring'] },
  { emoji: '🔒', codepoint: '1f512', title: 'Locked', keywords: ['lock', 'secure', 'private'] },
  { emoji: '🌱', codepoint: '1f331', title: 'Seedling', keywords: ['grow', 'plant', 'start'] },
  { emoji: '🌸', codepoint: '1f338', title: 'Cherry Blossom', keywords: ['flower', 'spring', 'pink'] },
  { emoji: '🍀', codepoint: '1f340', title: 'Four Leaf Clover', keywords: ['luck', 'green'] },
  { emoji: '🌞', codepoint: '1f31e', title: 'Sun Face', keywords: ['sun', 'morning', 'bright'] },
  { emoji: '⭐', codepoint: '2b50', title: 'Star', keywords: ['star', 'favorite'] },
  { emoji: '🌊', codepoint: '1f30a', title: 'Water Wave', keywords: ['wave', 'ocean', 'flow'] },
  { emoji: '🦋', codepoint: '1f98b', title: 'Butterfly', keywords: ['butterfly', 'nature'] },
  { emoji: '🐻', codepoint: '1f43b', title: 'Bear', keywords: ['bear', 'animal'] },
  { emoji: '🦊', codepoint: '1f98a', title: 'Fox', keywords: ['fox', 'clever'] },
  { emoji: '🦁', codepoint: '1f981', title: 'Lion', keywords: ['lion', 'bold'] },
  { emoji: '🐸', codepoint: '1f438', title: 'Frog', keywords: ['frog', 'nature'] },
]

export const NOTO_ANIMATED_EMOJIS: AnimatedNotoEmoji[] = NOTO_ANIMATED_SEEDS.map((item) => ({
  id: `noto_${item.codepoint}`,
  ...item,
  gifUrl: `https://fonts.gstatic.com/s/e/notoemoji/latest/${item.codepoint}/512.gif`,
}))

export function searchNotoAnimatedEmojis(query: string): AnimatedNotoEmoji[] {
  const q = query.trim().toLowerCase()
  if (!q) return NOTO_ANIMATED_EMOJIS
  return NOTO_ANIMATED_EMOJIS.filter(
    (item) =>
      item.title.toLowerCase().includes(q) ||
      item.emoji === q ||
      item.keywords.some((kw) => kw.includes(q) || q.includes(kw))
  )
}

