export type BrandCategory = 'all' | 'ai' | 'design' | 'dev' | 'productivity' | 'consumer'

export const BRAND_CATEGORIES: { id: BrandCategory; label: string }[] = [
  { id: 'all', label: '🌐 All Brands' },
  { id: 'ai', label: '✨ AI & Models' },
  { id: 'design', label: '🎨 Design & Creative' },
  { id: 'dev', label: '⚡ Dev & Cloud' },
  { id: 'productivity', label: '🗂️ Productivity' },
  { id: 'consumer', label: '🌍 Consumer & Media' },
]

export interface BrandItem {
  id: string
  name: string
  domain: string
  logoUrl: string
  fallbackUrl?: string
  category?: Exclude<BrandCategory, 'all'> | 'Web'
  simpleIconSlug?: string
  brandHex?: string
  isMonochromeDark?: boolean
}

// High-res (256px) domain icon; unavatar & DuckDuckGo as fallbacks
const buildLogoUrl = (domain: string) =>
  `https://www.google.com/s2/favicons?domain=${domain}&sz=256`

const buildFallbackUrl = (domain: string) => `https://unavatar.io/${domain}`
export const buildDdgFallbackUrl = (domain: string) => `https://icons.duckduckgo.com/ip3/${domain}.ico`

/** Build Simple Icons crisp vector SVG CDN URL when a verified slug exists. */
export function buildSimpleIconUrl(slug: string, hex?: string): string {
  return hex
    ? `https://cdn.simpleicons.org/${slug}/${hex.replace(/^#/, '')}`
    : `https://cdn.simpleicons.org/${slug}`
}

/** Return the crispest available URL for rendering & offline capture. */
export function getBrandPrimaryUrl(brand: BrandItem, isDark = false): string {
  if (brand.simpleIconSlug) {
    if (brand.isMonochromeDark) {
      return buildSimpleIconUrl(brand.simpleIconSlug, isDark ? 'f5f5f4' : '1c1917')
    }
    return buildSimpleIconUrl(brand.simpleIconSlug, brand.brandHex)
  }
  return brand.logoUrl
}

interface RawBrandSeed {
  id: string
  name: string
  domain: string
  category: Exclude<BrandCategory, 'all'>
  simpleIconSlug?: string
  brandHex?: string
  isMonochromeDark?: boolean
}

const RAW_TOP_BRANDS: RawBrandSeed[] = [
  // ✨ AI & Foundation Models
  { id: 'b_anthropic', name: 'Anthropic', domain: 'anthropic.com', category: 'ai', simpleIconSlug: 'anthropic', isMonochromeDark: true },
  { id: 'b_claude', name: 'Claude', domain: 'claude.ai', category: 'ai', simpleIconSlug: 'claude', brandHex: 'D97757' },
  { id: 'b_gemini', name: 'Google Gemini', domain: 'gemini.google.com', category: 'ai', simpleIconSlug: 'googlegemini', brandHex: '8E75B2' },
  { id: 'b_openai', name: 'OpenAI', domain: 'openai.com', category: 'ai' },
  { id: 'b_huggingface', name: 'Hugging Face', domain: 'huggingface.co', category: 'ai', simpleIconSlug: 'huggingface', brandHex: 'FFD21E' },
  { id: 'b_perplexity', name: 'Perplexity', domain: 'perplexity.ai', category: 'ai', simpleIconSlug: 'perplexity', brandHex: '1FB8CD' },
  { id: 'b_ollama', name: 'Ollama', domain: 'ollama.com', category: 'ai', simpleIconSlug: 'ollama', isMonochromeDark: true },
  { id: 'b_mistral', name: 'Mistral AI', domain: 'mistral.ai', category: 'ai', simpleIconSlug: 'mistralai', brandHex: 'FA520F' },
  { id: 'b_deepseek', name: 'DeepSeek', domain: 'deepseek.com', category: 'ai', simpleIconSlug: 'deepseek', brandHex: '4D6BFE' },
  { id: 'b_pytorch', name: 'PyTorch', domain: 'pytorch.org', category: 'ai', simpleIconSlug: 'pytorch', brandHex: 'EE4C2C' },
  { id: 'b_tensorflow', name: 'TensorFlow', domain: 'tensorflow.org', category: 'ai', simpleIconSlug: 'tensorflow', brandHex: 'FF6F00' },
  { id: 'b_nvidia', name: 'NVIDIA', domain: 'nvidia.com', category: 'ai', simpleIconSlug: 'nvidia', brandHex: '76B900' },

  // 🎨 Design & Creative
  { id: 'b_figma', name: 'Figma', domain: 'figma.com', category: 'design', simpleIconSlug: 'figma', brandHex: 'F24E1E' },
  { id: 'b_framer', name: 'Framer', domain: 'framer.com', category: 'design', simpleIconSlug: 'framer', isMonochromeDark: true },
  { id: 'b_miro', name: 'Miro', domain: 'miro.com', category: 'design', simpleIconSlug: 'miro', brandHex: '050038', isMonochromeDark: true },
  { id: 'b_canva', name: 'Canva', domain: 'canva.com', category: 'design' },
  { id: 'b_adobe', name: 'Adobe', domain: 'adobe.com', category: 'design' },
  { id: 'b_blender', name: 'Blender', domain: 'blender.org', category: 'design', simpleIconSlug: 'blender', brandHex: 'E87D0D' },
  { id: 'b_sketch', name: 'Sketch', domain: 'sketch.com', category: 'design', simpleIconSlug: 'sketch', brandHex: 'F7B500' },
  { id: 'b_dribbble', name: 'Dribbble', domain: 'dribbble.com', category: 'design', simpleIconSlug: 'dribbble', brandHex: 'EA4C89' },
  { id: 'b_behance', name: 'Behance', domain: 'behance.net', category: 'design', simpleIconSlug: 'behance', brandHex: '1769FF' },
  { id: 'b_webflow', name: 'Webflow', domain: 'webflow.com', category: 'design', simpleIconSlug: 'webflow', brandHex: '146EF5' },
  { id: 'b_storybook', name: 'Storybook', domain: 'storybook.js.org', category: 'design', simpleIconSlug: 'storybook', brandHex: 'FF4785' },

  // ⚡ Developer, Cloud & Frameworks
  { id: 'b_github', name: 'GitHub', domain: 'github.com', category: 'dev', simpleIconSlug: 'github', isMonochromeDark: true },
  { id: 'b_gitlab', name: 'GitLab', domain: 'gitlab.com', category: 'dev', simpleIconSlug: 'gitlab', brandHex: 'FC6D26' },
  { id: 'b_react', name: 'React', domain: 'react.dev', category: 'dev', simpleIconSlug: 'react', brandHex: '61DAFB' },
  { id: 'b_typescript', name: 'TypeScript', domain: 'typescriptlang.org', category: 'dev', simpleIconSlug: 'typescript', brandHex: '3178C6' },
  { id: 'b_nextjs', name: 'Next.js', domain: 'nextjs.org', category: 'dev', simpleIconSlug: 'nextdotjs', isMonochromeDark: true },
  { id: 'b_vite', name: 'Vite', domain: 'vite.dev', category: 'dev', simpleIconSlug: 'vite', brandHex: '646CFF' },
  { id: 'b_tailwind', name: 'Tailwind CSS', domain: 'tailwindcss.com', category: 'dev', simpleIconSlug: 'tailwindcss', brandHex: '06B6D4' },
  { id: 'b_rust', name: 'Rust', domain: 'rust-lang.org', category: 'dev', simpleIconSlug: 'rust', isMonochromeDark: true },
  { id: 'b_python', name: 'Python', domain: 'python.org', category: 'dev', simpleIconSlug: 'python', brandHex: '3776AB' },
  { id: 'b_go', name: 'Go', domain: 'go.dev', category: 'dev', simpleIconSlug: 'go', brandHex: '00ADD8' },
  { id: 'b_docker', name: 'Docker', domain: 'docker.com', category: 'dev', simpleIconSlug: 'docker', brandHex: '2496ED' },
  { id: 'b_kubernetes', name: 'Kubernetes', domain: 'kubernetes.io', category: 'dev', simpleIconSlug: 'kubernetes', brandHex: '326CE5' },
  { id: 'b_cloudflare', name: 'Cloudflare', domain: 'cloudflare.com', category: 'dev', simpleIconSlug: 'cloudflare', brandHex: 'F38020' },
  { id: 'b_vercel', name: 'Vercel', domain: 'vercel.com', category: 'dev', simpleIconSlug: 'vercel', isMonochromeDark: true },
  { id: 'b_supabase', name: 'Supabase', domain: 'supabase.com', category: 'dev', simpleIconSlug: 'supabase', brandHex: '3FCF8E' },
  { id: 'b_firebase', name: 'Firebase', domain: 'firebase.google.com', category: 'dev', simpleIconSlug: 'firebase', brandHex: 'DD2C00' },
  { id: 'b_stripe', name: 'Stripe', domain: 'stripe.com', category: 'dev', simpleIconSlug: 'stripe', brandHex: '635BFF' },

  // 🗂️ Productivity & Workspace
  { id: 'b_linear', name: 'Linear', domain: 'linear.app', category: 'productivity', simpleIconSlug: 'linear', brandHex: '5E6AD2' },
  { id: 'b_raycast', name: 'Raycast', domain: 'raycast.com', category: 'productivity', simpleIconSlug: 'raycast', brandHex: 'FF6363' },
  { id: 'b_notion', name: 'Notion', domain: 'notion.so', category: 'productivity', simpleIconSlug: 'notion', isMonochromeDark: true },
  { id: 'b_obsidian', name: 'Obsidian', domain: 'obsidian.md', category: 'productivity', simpleIconSlug: 'obsidian', brandHex: '7C3AED' },
  { id: 'b_slack', name: 'Slack', domain: 'slack.com', category: 'productivity' },
  { id: 'b_discord', name: 'Discord', domain: 'discord.com', category: 'productivity', simpleIconSlug: 'discord', brandHex: '5865F2' },
  { id: 'b_arc', name: 'Arc', domain: 'arc.net', category: 'productivity', simpleIconSlug: 'arc', brandHex: 'FCBFBD' },
  { id: 'b_zoom', name: 'Zoom', domain: 'zoom.us', category: 'productivity', simpleIconSlug: 'zoom', brandHex: '0B5CFF' },
  { id: 'b_jira', name: 'Jira', domain: 'atlassian.com', category: 'productivity', simpleIconSlug: 'jira', brandHex: '0052CC' },
  { id: 'b_trello', name: 'Trello', domain: 'trello.com', category: 'productivity', simpleIconSlug: 'trello', brandHex: '0052CC' },
  { id: 'b_asana', name: 'Asana', domain: 'asana.com', category: 'productivity', simpleIconSlug: 'asana', brandHex: 'F06A6A' },
  { id: 'b_airtable', name: 'Airtable', domain: 'airtable.com', category: 'productivity', simpleIconSlug: 'airtable', brandHex: '18BFFF' },
  { id: 'b_loom', name: 'Loom', domain: 'loom.com', category: 'productivity', simpleIconSlug: 'loom', brandHex: '625DF5' },
  { id: 'b_dropbox', name: 'Dropbox', domain: 'dropbox.com', category: 'productivity', simpleIconSlug: 'dropbox', brandHex: '0061FF' },
  { id: 'b_salesforce', name: 'Salesforce', domain: 'salesforce.com', category: 'productivity' },

  // 🌍 Consumer, Hardware & Media Giants
  { id: 'b_apple', name: 'Apple', domain: 'apple.com', category: 'consumer', simpleIconSlug: 'apple', isMonochromeDark: true },
  { id: 'b_google', name: 'Google', domain: 'google.com', category: 'consumer', simpleIconSlug: 'google', brandHex: '4285F4' },
  { id: 'b_microsoft', name: 'Microsoft', domain: 'microsoft.com', category: 'consumer' },
  { id: 'b_amazon', name: 'Amazon', domain: 'amazon.com', category: 'consumer' },
  { id: 'b_meta', name: 'Meta', domain: 'meta.com', category: 'consumer', simpleIconSlug: 'meta', brandHex: '0467DF' },
  { id: 'b_spotify', name: 'Spotify', domain: 'spotify.com', category: 'consumer', simpleIconSlug: 'spotify', brandHex: '1ED760' },
  { id: 'b_youtube', name: 'YouTube', domain: 'youtube.com', category: 'consumer', simpleIconSlug: 'youtube', brandHex: 'FF0000' },
  { id: 'b_twitch', name: 'Twitch', domain: 'twitch.tv', category: 'consumer', simpleIconSlug: 'twitch', brandHex: '9146FF' },
  { id: 'b_reddit', name: 'Reddit', domain: 'reddit.com', category: 'consumer', simpleIconSlug: 'reddit', brandHex: 'FF4500' },
  { id: 'b_x', name: 'X / Twitter', domain: 'x.com', category: 'consumer', simpleIconSlug: 'x', isMonochromeDark: true },
  { id: 'b_netflix', name: 'Netflix', domain: 'netflix.com', category: 'consumer', simpleIconSlug: 'netflix', brandHex: 'E50914' },
  { id: 'b_tiktok', name: 'TikTok', domain: 'tiktok.com', category: 'consumer', simpleIconSlug: 'tiktok', isMonochromeDark: true },
  { id: 'b_linkedin', name: 'LinkedIn', domain: 'linkedin.com', category: 'consumer' },
  { id: 'b_whatsapp', name: 'WhatsApp', domain: 'whatsapp.com', category: 'consumer', simpleIconSlug: 'whatsapp', brandHex: '25D366' },
  { id: 'b_airbnb', name: 'Airbnb', domain: 'airbnb.com', category: 'consumer', simpleIconSlug: 'airbnb', brandHex: 'FF5A5F' },
  { id: 'b_uber', name: 'Uber', domain: 'uber.com', category: 'consumer', simpleIconSlug: 'uber', isMonochromeDark: true },
  { id: 'b_shopify', name: 'Shopify', domain: 'shopify.com', category: 'consumer', simpleIconSlug: 'shopify', brandHex: '7AB55C' },
  { id: 'b_nike', name: 'Nike', domain: 'nike.com', category: 'consumer', simpleIconSlug: 'nike', isMonochromeDark: true },
  { id: 'b_tesla', name: 'Tesla', domain: 'tesla.com', category: 'consumer', simpleIconSlug: 'tesla', brandHex: 'CC0000' },
  { id: 'b_intel', name: 'Intel', domain: 'intel.com', category: 'consumer', simpleIconSlug: 'intel', brandHex: '0071C5' },
  { id: 'b_samsung', name: 'Samsung', domain: 'samsung.com', category: 'consumer' },
  { id: 'b_sony', name: 'Sony', domain: 'sony.com', category: 'consumer', simpleIconSlug: 'sony', isMonochromeDark: true },
  { id: 'b_nintendo', name: 'Nintendo', domain: 'nintendo.com', category: 'consumer' },
  { id: 'b_playstation', name: 'PlayStation', domain: 'playstation.com', category: 'consumer', simpleIconSlug: 'playstation', brandHex: '003791' },
  { id: 'b_starbucks', name: 'Starbucks', domain: 'starbucks.com', category: 'consumer', simpleIconSlug: 'starbucks', brandHex: '006241' },
  { id: 'b_coca_cola', name: 'Coca-Cola', domain: 'coca-cola.com', category: 'consumer', simpleIconSlug: 'cocacola', brandHex: 'F40009' },
  { id: 'b_mcdonalds', name: "McDonald's", domain: 'mcdonalds.com', category: 'consumer', simpleIconSlug: 'mcdonalds', brandHex: 'FBC817' },
]

export const TOP_BRANDS: BrandItem[] = RAW_TOP_BRANDS.map((b) => ({
  ...b,
  logoUrl: buildLogoUrl(b.domain),
  fallbackUrl: buildFallbackUrl(b.domain),
}))

export function searchBrands(query: string, category: BrandCategory = 'all'): BrandItem[] {
  const q = query.trim().toLowerCase()
  const baseList =
    category === 'all' ? TOP_BRANDS : TOP_BRANDS.filter((b) => b.category === category)

  if (!q) return baseList

  const filtered = baseList.filter(
    (b) =>
      b.name.toLowerCase().includes(q) ||
      b.domain.toLowerCase().includes(q) ||
      (b.category && b.category.toLowerCase().includes(q)) ||
      (b.simpleIconSlug && b.simpleIconSlug.toLowerCase().includes(q))
  )

  // If query looks like a brand name not already in list, synthesize a Simple Icons vector candidate + domain fallback
  if (q.length >= 2 && !filtered.some((b) => b.name.toLowerCase() === q || b.domain.startsWith(q))) {
    const cleanSlug = q.replace(/[^a-z0-9]/g, '')
    const domain = q.includes('.') ? q : `${cleanSlug}.com`
    const displayName = query.trim().charAt(0).toUpperCase() + query.trim().slice(1)
    const synthesized: BrandItem = {
      id: `dynamic_${cleanSlug}`,
      name: displayName,
      domain,
      simpleIconSlug: cleanSlug.length >= 2 ? cleanSlug : undefined,
      logoUrl: buildLogoUrl(domain),
      fallbackUrl: buildFallbackUrl(domain),
      category: 'Web',
    }
    return [synthesized, ...filtered]
  }

  return filtered
}
