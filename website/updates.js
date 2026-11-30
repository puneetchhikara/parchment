// Parchment Dev History — Chronological Milestones (Newest First)
// Add new entries at the top of PARCHMENT_UPDATES to update updates.html automatically.

const PARCHMENT_UPDATES = [
  {
    date: '11/19/2026',
    version: 'v1.0.0',
    title: 'Drive Storage Quota',
    summary: 'See your live Google Drive space usage and total Parchment backup size directly inside Settings.',
    category: 'storage',
  },
  {
    date: '11/19/2026',
    version: 'v0.9.8',
    title: 'Modernized Settings',
    summary: 'Redesigned 7-tab Settings modal with workspace storage breakdown, safe media cleanup, and 1-click board optimization.',
    category: 'platform',
  },
  {
    date: '11/19/2026',
    version: 'v0.9.5',
    title: 'Atomic Safe Saves',
    summary: 'Crash-safe fsync writes, single-writer board leases, conflict detection, idle auto-reload, and throttled local backups.',
    category: 'storage',
  },
  {
    date: '11/19/2026',
    version: 'v0.9.0',
    title: 'Lightweight Media Vault',
    summary: 'Schema v2 moves embedded images into a deduplicated .assets/ folder, shrinking heavy boards by up to 98%.',
    category: 'storage',
  },
  {
    date: '11/19/2026',
    version: 'v0.8.5',
    title: 'Smart Diagram Layout',
    summary: 'Added automatic Dagre graph routing, ghost draft previews, headless board search, and 14 MCP tools.',
    category: 'mcp',
  },
  {
    date: '11/18/2026',
    version: 'v0.8.0',
    title: 'Local MCP Server',
    summary: 'Connect Antigravity, Codex, Cursor, or Claude on localhost to inspect boards and sketch 1-click undoable diagrams.',
    category: 'mcp',
  },
  {
    date: '11/18/2026',
    version: 'v0.7.5',
    title: 'Focus & Ambience',
    summary: 'Integrated Pomodoro sprint timer, 6 generative nature soundscapes, and a top-right Dynamic Island bar.',
    category: 'canvas',
  },
  {
    date: '11/18/2026',
    version: 'v0.7.0',
    title: 'Creative Media Trays',
    summary: 'Unified bottom trays featuring 200K+ Iconify icons, 133 animated smileys, Brandfetch logos, live GIFs, and 27 templates.',
    category: 'canvas',
  },
  {
    date: '11/06/2026',
    version: 'v0.6.0',
    title: 'Studio Dashboard',
    summary: 'Refreshed 5-column board gallery, softer template previews, fast workspace search, and decluttered spaces.',
    category: 'platform',
  },
  {
    date: '11/03/2026',
    version: 'v0.5.0',
    title: 'Signed macOS Installer',
    summary: 'Native .dmg distribution for Mac along with laser pointer, floating canvas ruler, and voice memos.',
    category: 'platform',
  },
  {
    date: '11/02/2026',
    version: 'v0.4.5',
    title: 'Miro Paste & Tables',
    summary: 'Paste stickies and connectors straight from Miro or .rtb archives, plus inline editable tables on canvas.',
    category: 'canvas',
  },
  {
    date: '10/31/2026',
    version: 'v0.4.0',
    title: 'Live Board Previews',
    summary: 'Crisp WebP thumbnails across the Home dashboard, instant launch caching, and a quiet Notification Center.',
    category: 'platform',
  },
  {
    date: '10/29/2026',
    version: 'v0.3.0',
    title: 'Google Drive Sync',
    summary: 'Zero-trust OAuth 2.0 sync directly to your personal Google Drive with rolling version history and rollback.',
    category: 'storage',
  },
  {
    date: '10/26/2026',
    version: 'v0.2.0',
    title: 'Mac & Windows Native',
    summary: 'Lightweight native Rust launcher with silky 2D macOS trackpad panning, Windows parity, and starter boards.',
    category: 'platform',
  },
  {
    date: '10/25/2026',
    version: 'v0.1.0',
    title: 'Infinite Paper Canvas',
    summary: 'First release of Parchment: a calm, local-first visual whiteboard saving open .parchment JSON files on disk.',
    category: 'canvas',
  },
];

const CATEGORY_ICONS = {
  storage:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><ellipse cx="12" cy="5" rx="9" ry="3"/><path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5"/><path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3"/></svg>',
  mcp:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="4" width="16" height="16" rx="3"/><path d="M9 9h6v6H9z"/><path d="M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3"/></svg>',
  canvas:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 19l7-7 3 3-7 7-3-3z"/><path d="M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z"/><path d="M2 2l7.586 7.586"/></svg>',
  platform:
    '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="3" width="20" height="14" rx="2"/><line x1="8" y1="21" x2="16" y2="21"/><line x1="12" y1="17" x2="12" y2="21"/></svg>',
};

const CHECK_SVG =
  '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>';

function escapeHtml(value) {
  return String(value)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function renderUpdatesTimeline(filterCategory = 'all') {
  const container = document.getElementById('updatesTimeline');
  const countEl = document.getElementById('updatesMetaCount');
  if (!container) return;

  const items =
    filterCategory === 'all'
      ? PARCHMENT_UPDATES
      : PARCHMENT_UPDATES.filter((entry) => entry.category === filterCategory);

  if (countEl) {
    const latest = items.length > 0 ? items[0].version : PARCHMENT_UPDATES[0].version;
    countEl.textContent = `${items.length} Milestone${items.length === 1 ? '' : 's'} · Latest ${latest}`;
  }

  container.innerHTML = items
    .map((item) => {
      const iconSvg = CATEGORY_ICONS[item.category] || CATEGORY_ICONS.platform;
      return `
        <article class="update-row">
          <div class="update-date">${escapeHtml(item.date)}</div>
          <div class="update-spine-col" aria-hidden="true">
            <span class="update-check-node">${CHECK_SVG}</span>
          </div>
          <div class="update-card">
            <div class="update-card-mobile-date">${escapeHtml(item.date)}</div>
            <div class="update-card-head">
              <div class="update-card-title-group">
                <span class="update-card-icon" aria-hidden="true">${iconSvg}</span>
                <h2 class="update-card-title">${escapeHtml(item.title)}</h2>
              </div>
              <span class="update-ver-tag">[${escapeHtml(item.version)}]</span>
            </div>
            <p class="update-card-summary">${escapeHtml(item.summary)}</p>
          </div>
        </article>
      `;
    })
    .join('');
}

document.addEventListener('DOMContentLoaded', () => {
  renderUpdatesTimeline('all');

  const filterButtons = document.querySelectorAll('.updates-filter-btn');
  filterButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      filterButtons.forEach((other) => other.classList.remove('active'));
      btn.classList.add('active');
      renderUpdatesTimeline(btn.getAttribute('data-update-filter') || 'all');
    });
  });
});
