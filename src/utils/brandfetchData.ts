export interface BrandItem {
  id: string
  name: string
  domain: string
  logoUrl: string
  fallbackUrl?: string
  category?: string
}

// High-res (256px) logo first; unavatar as secondary source; DuckDuckGo fallback
const buildLogoUrl = (domain: string) =>
  `https://www.google.com/s2/favicons?domain=${domain}&sz=256`

const buildFallbackUrl = (domain: string) => `https://unavatar.io/${domain}`
export const buildDdgFallbackUrl = (domain: string) => `https://icons.duckduckgo.com/ip3/${domain}.ico`

export const TOP_BRANDS: BrandItem[] = [
  { id: 'b_apple', name: 'Apple', domain: 'apple.com', logoUrl: buildLogoUrl('apple.com'), fallbackUrl: buildFallbackUrl('apple.com'), category: 'Tech' },
  { id: 'b_google', name: 'Google', domain: 'google.com', logoUrl: buildLogoUrl('google.com'), fallbackUrl: buildFallbackUrl('google.com'), category: 'Tech' },
  { id: 'b_microsoft', name: 'Microsoft', domain: 'microsoft.com', logoUrl: buildLogoUrl('microsoft.com'), fallbackUrl: buildFallbackUrl('microsoft.com'), category: 'Tech' },
  { id: 'b_amazon', name: 'Amazon', domain: 'amazon.com', logoUrl: buildLogoUrl('amazon.com'), fallbackUrl: buildFallbackUrl('amazon.com'), category: 'E-commerce' },
  { id: 'b_meta', name: 'Meta', domain: 'meta.com', logoUrl: buildLogoUrl('meta.com'), fallbackUrl: buildFallbackUrl('meta.com'), category: 'Social' },
  { id: 'b_nike', name: 'Nike', domain: 'nike.com', logoUrl: buildLogoUrl('nike.com'), fallbackUrl: buildFallbackUrl('nike.com'), category: 'Fashion' },
  { id: 'b_figma', name: 'Figma', domain: 'figma.com', logoUrl: buildLogoUrl('figma.com'), fallbackUrl: buildFallbackUrl('figma.com'), category: 'Design' },
  { id: 'b_notion', name: 'Notion', domain: 'notion.so', logoUrl: buildLogoUrl('notion.so'), fallbackUrl: buildFallbackUrl('notion.so'), category: 'Productivity' },
  { id: 'b_slack', name: 'Slack', domain: 'slack.com', logoUrl: buildLogoUrl('slack.com'), fallbackUrl: buildFallbackUrl('slack.com'), category: 'Productivity' },
  { id: 'b_discord', name: 'Discord', domain: 'discord.com', logoUrl: buildLogoUrl('discord.com'), fallbackUrl: buildFallbackUrl('discord.com'), category: 'Social' },
  { id: 'b_github', name: 'GitHub', domain: 'github.com', logoUrl: buildLogoUrl('github.com'), fallbackUrl: buildFallbackUrl('github.com'), category: 'Developer' },
  { id: 'b_spotify', name: 'Spotify', domain: 'spotify.com', logoUrl: buildLogoUrl('spotify.com'), fallbackUrl: buildFallbackUrl('spotify.com'), category: 'Media' },
  { id: 'b_netflix', name: 'Netflix', domain: 'netflix.com', logoUrl: buildLogoUrl('netflix.com'), fallbackUrl: buildFallbackUrl('netflix.com'), category: 'Media' },
  { id: 'b_openai', name: 'OpenAI', domain: 'openai.com', logoUrl: buildLogoUrl('openai.com'), fallbackUrl: buildFallbackUrl('openai.com'), category: 'AI' },
  { id: 'b_stripe', name: 'Stripe', domain: 'stripe.com', logoUrl: buildLogoUrl('stripe.com'), fallbackUrl: buildFallbackUrl('stripe.com'), category: 'Finance' },
  { id: 'b_uber', name: 'Uber', domain: 'uber.com', logoUrl: buildLogoUrl('uber.com'), fallbackUrl: buildFallbackUrl('uber.com'), category: 'Transport' },
  { id: 'b_airbnb', name: 'Airbnb', domain: 'airbnb.com', logoUrl: buildLogoUrl('airbnb.com'), fallbackUrl: buildFallbackUrl('airbnb.com'), category: 'Travel' },
  { id: 'b_canva', name: 'Canva', domain: 'canva.com', logoUrl: buildLogoUrl('canva.com'), fallbackUrl: buildFallbackUrl('canva.com'), category: 'Design' },
  { id: 'b_miro', name: 'Miro', domain: 'miro.com', logoUrl: buildLogoUrl('miro.com'), fallbackUrl: buildFallbackUrl('miro.com'), category: 'Design' },
  { id: 'b_adobe', name: 'Adobe', domain: 'adobe.com', logoUrl: buildLogoUrl('adobe.com'), fallbackUrl: buildFallbackUrl('adobe.com'), category: 'Design' },
  { id: 'b_x', name: 'X / Twitter', domain: 'x.com', logoUrl: buildLogoUrl('x.com'), fallbackUrl: buildFallbackUrl('x.com'), category: 'Social' },
  { id: 'b_youtube', name: 'YouTube', domain: 'youtube.com', logoUrl: buildLogoUrl('youtube.com'), fallbackUrl: buildFallbackUrl('youtube.com'), category: 'Media' },
  { id: 'b_tiktok', name: 'TikTok', domain: 'tiktok.com', logoUrl: buildLogoUrl('tiktok.com'), fallbackUrl: buildFallbackUrl('tiktok.com'), category: 'Social' },
  { id: 'b_linkedin', name: 'LinkedIn', domain: 'linkedin.com', logoUrl: buildLogoUrl('linkedin.com'), fallbackUrl: buildFallbackUrl('linkedin.com'), category: 'Social' },
  { id: 'b_reddit', name: 'Reddit', domain: 'reddit.com', logoUrl: buildLogoUrl('reddit.com'), fallbackUrl: buildFallbackUrl('reddit.com'), category: 'Social' },
  { id: 'b_whatsapp', name: 'WhatsApp', domain: 'whatsapp.com', logoUrl: buildLogoUrl('whatsapp.com'), fallbackUrl: buildFallbackUrl('whatsapp.com'), category: 'Social' },
  { id: 'b_tesla', name: 'Tesla', domain: 'tesla.com', logoUrl: buildLogoUrl('tesla.com'), fallbackUrl: buildFallbackUrl('tesla.com'), category: 'Auto' },
  { id: 'b_starbucks', name: 'Starbucks', domain: 'starbucks.com', logoUrl: buildLogoUrl('starbucks.com'), fallbackUrl: buildFallbackUrl('starbucks.com'), category: 'Food' },
  { id: 'b_coca_cola', name: 'Coca-Cola', domain: 'coca-cola.com', logoUrl: buildLogoUrl('coca-cola.com'), fallbackUrl: buildFallbackUrl('coca-cola.com'), category: 'Food' },
  { id: 'b_mcdonalds', name: "McDonald's", domain: 'mcdonalds.com', logoUrl: buildLogoUrl('mcdonalds.com'), fallbackUrl: buildFallbackUrl('mcdonalds.com'), category: 'Food' },
  { id: 'b_twitch', name: 'Twitch', domain: 'twitch.tv', logoUrl: buildLogoUrl('twitch.tv'), fallbackUrl: buildFallbackUrl('twitch.tv'), category: 'Media' },
  { id: 'b_dropbox', name: 'Dropbox', domain: 'dropbox.com', logoUrl: buildLogoUrl('dropbox.com'), fallbackUrl: buildFallbackUrl('dropbox.com'), category: 'Productivity' },
  { id: 'b_zoom', name: 'Zoom', domain: 'zoom.us', logoUrl: buildLogoUrl('zoom.us'), fallbackUrl: buildFallbackUrl('zoom.us'), category: 'Productivity' },
  { id: 'b_salesforce', name: 'Salesforce', domain: 'salesforce.com', logoUrl: buildLogoUrl('salesforce.com'), fallbackUrl: buildFallbackUrl('salesforce.com'), category: 'Enterprise' },
  { id: 'b_intel', name: 'Intel', domain: 'intel.com', logoUrl: buildLogoUrl('intel.com'), fallbackUrl: buildFallbackUrl('intel.com'), category: 'Hardware' },
  { id: 'b_nvidia', name: 'NVIDIA', domain: 'nvidia.com', logoUrl: buildLogoUrl('nvidia.com'), fallbackUrl: buildFallbackUrl('nvidia.com'), category: 'Hardware' },
  { id: 'b_samsung', name: 'Samsung', domain: 'samsung.com', logoUrl: buildLogoUrl('samsung.com'), fallbackUrl: buildFallbackUrl('samsung.com'), category: 'Hardware' },
  { id: 'b_sony', name: 'Sony', domain: 'sony.com', logoUrl: buildLogoUrl('sony.com'), fallbackUrl: buildFallbackUrl('sony.com'), category: 'Hardware' },
  { id: 'b_nintendo', name: 'Nintendo', domain: 'nintendo.com', logoUrl: buildLogoUrl('nintendo.com'), fallbackUrl: buildFallbackUrl('nintendo.com'), category: 'Gaming' },
  { id: 'b_playstation', name: 'PlayStation', domain: 'playstation.com', logoUrl: buildLogoUrl('playstation.com'), fallbackUrl: buildFallbackUrl('playstation.com'), category: 'Gaming' },
  { id: 'b_linear', name: 'Linear', domain: 'linear.app', logoUrl: buildLogoUrl('linear.app'), fallbackUrl: buildFallbackUrl('linear.app'), category: 'Productivity' },
  { id: 'b_vercel', name: 'Vercel', domain: 'vercel.com', logoUrl: buildLogoUrl('vercel.com'), fallbackUrl: buildFallbackUrl('vercel.com'), category: 'Developer' },
  { id: 'b_supabase', name: 'Supabase', domain: 'supabase.com', logoUrl: buildLogoUrl('supabase.com'), fallbackUrl: buildFallbackUrl('supabase.com'), category: 'Developer' },
]

export function searchBrands(query: string): BrandItem[] {
  const q = query.trim().toLowerCase()
  if (!q) return TOP_BRANDS

  const filtered = TOP_BRANDS.filter(
    (b) =>
      b.name.toLowerCase().includes(q) ||
      b.domain.toLowerCase().includes(q) ||
      (b.category && b.category.toLowerCase().includes(q))
  )

  // If query looks like a brand name and is not already in list, synthesize dynamic brand item
  if (q.length >= 2 && !filtered.some((b) => b.name.toLowerCase() === q || b.domain.startsWith(q))) {
    const domain = q.includes('.') ? q : `${q.replace(/[^a-z0-9]/g, '')}.com`
    const synthesized: BrandItem = {
      id: `dynamic_${q}`,
      name: query.charAt(0).toUpperCase() + query.slice(1),
      domain,
      logoUrl: buildLogoUrl(domain),
      fallbackUrl: buildFallbackUrl(domain),
      category: 'Web',
    }
    return [synthesized, ...filtered]
  }

  return filtered
}
