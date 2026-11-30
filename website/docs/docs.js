// Parchment Documentation Hub — Search Index, Scroll-Spy TOC, Copy Code, Mobile Sidebar
(function () {
  const DOCS_INDEX = [
    {
      title: 'Documentation Overview',
      category: 'Start Here',
      href: './index.html',
      desc: 'Start here for installation, canvas tools, templates, focus audio, and Local MCP setup.',
      keywords: 'overview home what is new parchment docs help guides',
    },
    {
      title: 'Getting Started & Install',
      category: 'Start Here',
      href: './getting-started.html',
      desc: 'Install Parchment on macOS or Windows, bypass Gatekeeper first-run prompt, and create your first board.',
      keywords: 'install macos dmg windows exe gatekeeper xattr documents ~/Parchment spaces create board',
    },
    {
      title: 'Studio Dock, Cursors & Canvas UI',
      category: 'Canvas & Studio UI',
      href: './studio-tools.html',
      desc: 'Tactile semi-transparent dock with opaque buttons, double-click Post-it notes, bottom pen/color bar, and custom tool cursors.',
      keywords: 'dock opaque sticky double click pen pencil highlighter color pill 10 colors 7 highlighter cursors bottom tray expand',
    },
    {
      title: 'Creative Library & Toolbox',
      category: 'Canvas & Studio UI',
      href: './creative-library.html',
      desc: '200,000+ Iconify icons with live recolor, 133 Motion Smileys, 3-row emoji grid, 36 live GIPHY GIFs, sticker packs, and Quick Reactions.',
      keywords: 'smileys motion noto 133 stickers sketch pack filter iconify 200k icons giphy 36 gifs brandfetch simple icons quick reactions laser ruler voice memo',
    },
    {
      title: '27 Designer Templates & Miro Import',
      category: 'Canvas & Studio UI',
      href: './templates.html',
      desc: 'All 27 built-in design frameworks across 6 stages plus Miro .rtb import and Cmd+V paste.',
      keywords: 'templates 27 empathize define ideate prototype test share persona empathy journey double diamond swot retro miro rtb',
    },
    {
      title: 'Focus Timer & Nature Ambience',
      category: 'Canvas & Studio UI',
      href: './focus-ambience.html',
      desc: 'Pomodoro sprint timer, 6 atmospheric synthesized soundscapes, and the top-right Dynamic Island widget.',
      keywords: 'pomodoro focus break soundscape rain forest waves fire wind night dynamic island pause play mute ambience',
    },
    {
      title: 'Local MCP Server (Blender-Style)',
      category: 'AI & Agents',
      href: './mcp-server.html',
      desc: 'Connect Antigravity, Codex, Cursor, or Claude via HTTP or --mcp stdio. 14 tools, Dagre auto-layout, spatial clustering, and translucent ghost previews.',
      keywords: 'mcp blender server 41732 localhost streamable http stdio --mcp --inspect drag drop file tools schema create_frame add_stickies add_shapes_and_connectors cluster_shapes resolve_ghost_proposal preview_as_ghost ghost proposal dagre auto-layout spatial insert_template get_board_screenshot',
    },
    {
      title: 'Local Storage, Backups & Sync',
      category: 'Data & Reference',
      href: './storage-backups.html',
      desc: 'Slim v2 JSON, content-addressed .assets/ media cache, single-writer leases, revision conflict guard, and Copy as Markdown.',
      keywords: 'storage json v2 assets .assets sha256 fsync backups bak trash 30 days crash recovery revision conflict lease multi-window markdown copy markdown google drive sync icloud dropbox export png pdf portable',
    },
    {
      title: 'Keyboard & Trackpad Shortcuts',
      category: 'Data & Reference',
      href: './shortcuts.html',
      desc: 'Complete cheat sheet for tool switching, macOS trackpad gestures, zooming, Markdown copy, and editing.',
      keywords: 'shortcuts hotkeys keys v h s t r o a f d e cmd+z shift+1 cmd+shift+m markdown copy trackpad zoom pan',
    },
  ];

  document.addEventListener('DOMContentLoaded', () => {
    // 1. Auto-enhance every <pre> block with Copy button
    document.querySelectorAll('.docs-article pre').forEach((pre) => {
      if (pre.parentElement && pre.parentElement.classList.contains('docs-code-wrap')) return;
      const wrap = document.createElement('div');
      wrap.className = 'docs-code-wrap';
      pre.parentNode.insertBefore(wrap, pre);
      wrap.appendChild(pre);

      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'docs-copy-btn';
      btn.textContent = 'Copy';
      btn.addEventListener('click', async () => {
        const text = pre.textContent || '';
        try {
          await navigator.clipboard.writeText(text);
          btn.textContent = 'Copied!';
          btn.classList.add('copied');
          setTimeout(() => {
            btn.textContent = 'Copy';
            btn.classList.remove('copied');
          }, 1800);
        } catch {
          btn.textContent = 'Copy failed';
          setTimeout(() => {
            btn.textContent = 'Copy';
          }, 1800);
        }
      });
      wrap.appendChild(btn);
    });

    // 2. Build Right-Side "On This Page" TOC
    const tocList = document.getElementById('docsTocList');
    const article = document.querySelector('.docs-article');
    if (tocList && article) {
      const headings = Array.from(article.querySelectorAll('h2[id], h3[id]'));
      if (headings.length === 0) {
        const tocAside = document.querySelector('.docs-toc');
        if (tocAside) tocAside.style.display = 'none';
      } else {
        const tocLinks = [];
        headings.forEach((h) => {
          const li = document.createElement('li');
          const a = document.createElement('a');
          a.href = `#${h.id}`;
          a.className = `docs-toc-link${h.tagName === 'H3' ? ' is-sub' : ''}`;
          a.textContent = h.textContent || '';
          li.appendChild(a);
          tocList.appendChild(li);
          tocLinks.push({ id: h.id, el: a });
        });

        const setActiveToc = (id) => {
          tocLinks.forEach((item) => {
            item.el.classList.toggle('active', item.id === id);
          });
        };
        setActiveToc(headings[0].id);

        if ('IntersectionObserver' in window) {
          const observer = new IntersectionObserver(
            (entries) => {
              const visible = entries.filter((e) => e.isIntersecting);
              if (visible.length > 0) {
                setActiveToc(visible[0].target.id);
              }
            },
            { rootMargin: '-80px 0px -70% 0px', threshold: 0.1 }
          );
          headings.forEach((h) => observer.observe(h));
        }
      }
    }

    // 3. Docs Instant Search + Keyboard Shortcut (Cmd/Ctrl+K or /)
    const searchInput = document.getElementById('docsSearchInput');
    const searchResults = document.getElementById('docsSearchResults');

    function renderSearch(query) {
      if (!searchResults) return;
      const q = (query || '').trim().toLowerCase();
      if (!q) {
        searchResults.classList.remove('open');
        searchResults.innerHTML = '';
        return;
      }
      const matches = DOCS_INDEX.filter((item) => {
        const hay = `${item.title} ${item.category} ${item.desc} ${item.keywords}`.toLowerCase();
        return hay.includes(q);
      });

      if (matches.length === 0) {
        searchResults.innerHTML = `<div class="docs-search-empty">No docs matching "${query.replace(/</g, '&lt;')}"</div>`;
      } else {
        searchResults.innerHTML = matches
          .map(
            (m) => `
          <a class="docs-search-item" href="${m.href}">
            <div class="docs-search-item-head">
              <span class="docs-search-item-title">${m.title}</span>
              <span class="docs-search-item-cat">${m.category}</span>
            </div>
            <div class="docs-search-item-desc">${m.desc}</div>
          </a>`
          )
          .join('');
      }
      searchResults.classList.add('open');
    }

    if (searchInput) {
      searchInput.addEventListener('input', (e) => renderSearch(e.target.value));
      searchInput.addEventListener('focus', (e) => {
        if (e.target.value.trim()) renderSearch(e.target.value);
      });
    }

    document.addEventListener('click', (e) => {
      if (searchResults && !e.target.closest('.docs-search-wrap')) {
        searchResults.classList.remove('open');
      }
    });

    window.addEventListener('keydown', (e) => {
      const activeTag = (document.activeElement && document.activeElement.tagName) || '';
      const isTyping = activeTag === 'INPUT' || activeTag === 'TEXTAREA';
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchInput?.focus();
        searchInput?.select();
      } else if (!isTyping && e.key === '/') {
        e.preventDefault();
        searchInput?.focus();
      } else if (e.key === 'Escape') {
        searchResults?.classList.remove('open');
        searchInput?.blur();
      }
    });

    // 4. Mobile Sidebar Drawer
    const menuBtn = document.getElementById('docsMenuToggle');
    const sidebar = document.getElementById('docsSidebar');
    const backdrop = document.getElementById('docsSidebarBackdrop');
    if (menuBtn && sidebar && backdrop) {
      const toggleDrawer = (force) => {
        const next = typeof force === 'boolean' ? force : !sidebar.classList.contains('open');
        sidebar.classList.toggle('open', next);
        backdrop.classList.toggle('open', next);
      };
      menuBtn.addEventListener('click', () => toggleDrawer());
      backdrop.addEventListener('click', () => toggleDrawer(false));
    }
  });
})();
