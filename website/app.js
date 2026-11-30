// Parchment Website Interactive Canvas & Micro-interactions
document.addEventListener('DOMContentLoaded', () => {
  // ---------------------------------------------------------
  // 1. Interactive Mockup Zoom Slider / Stepper
  // ---------------------------------------------------------
  const zoomPill = document.querySelector('.zoom-pill-interactive');
  const zoomArea = document.querySelector('.mockup-canvas-area');
  const zoomInBtn = document.querySelector('.mockup-zoom-in');
  const zoomOutBtn = document.querySelector('.mockup-zoom-out');

  const ZOOM_LEVELS = [0.3, 12.5, 25, 50, 100, 150, 200];
  let currentZoomIndex = 4; // default 100%

  function applyZoom(index) {
    currentZoomIndex = Math.max(0, Math.min(ZOOM_LEVELS.length - 1, index));
    const zoomVal = ZOOM_LEVELS[currentZoomIndex];
    if (zoomPill) {
      zoomPill.textContent = zoomVal < 1 ? `${zoomVal}% (Superzoom)` : `${zoomVal}%`;
    }

    const scale = zoomVal / 100;
    const currentNodes = document.querySelectorAll('.canvas-node');
    currentNodes.forEach((node) => {
      node.style.transform = `scale(${scale})`;
      node.style.transformOrigin = 'center center';
    });
  }

  if (zoomInBtn) {
    zoomInBtn.addEventListener('click', () => applyZoom(currentZoomIndex + 1));
  }

  if (zoomOutBtn) {
    zoomOutBtn.addEventListener('click', () => applyZoom(currentZoomIndex - 1));
  }

  if (zoomPill) {
    zoomPill.addEventListener('click', () => {
      const nextIndex = (currentZoomIndex + 1) % ZOOM_LEVELS.length;
      applyZoom(nextIndex);
    });
  }

  // ---------------------------------------------------------
  // 2. Interactive Mockup Draggable Nodes
  // ---------------------------------------------------------
  let activeDragNode = null;
  let dragOffset = { x: 0, y: 0 };

  function makeDraggable(node) {
    node.addEventListener('mousedown', (e) => {
      activeDragNode = node;
      const rect = node.getBoundingClientRect();
      dragOffset.x = e.clientX - rect.left;
      dragOffset.y = e.clientY - rect.top;
      node.style.zIndex = '35';
      node.style.cursor = 'grabbing';
      e.preventDefault();
    });
  }

  document.querySelectorAll('.canvas-node').forEach(makeDraggable);

  window.addEventListener('mousemove', (e) => {
    if (!activeDragNode || !zoomArea) return;
    const areaRect = zoomArea.getBoundingClientRect();
    const x = e.clientX - areaRect.left - dragOffset.x;
    const y = e.clientY - areaRect.top - dragOffset.y;

    activeDragNode.style.left = `${Math.max(10, Math.min(areaRect.width - 200, x))}px`;
    activeDragNode.style.top = `${Math.max(10, Math.min(areaRect.height - 120, y))}px`;
  });

  window.addEventListener('mouseup', () => {
    if (activeDragNode) {
      activeDragNode.style.zIndex = '10';
      activeDragNode.style.cursor = 'grab';
      activeDragNode = null;
    }
  });

  // ---------------------------------------------------------
  // 3. Toolbar Tool Switching with Spring Micro-Bounce
  // ---------------------------------------------------------
  const tools = document.querySelectorAll('.toolbar-mock-tool');
  tools.forEach((t) => {
    t.addEventListener('click', () => {
      tools.forEach((item) => item.classList.remove('active'));
      t.classList.add('active');
      t.style.scale = '0.9';
      setTimeout(() => {
        t.style.scale = '1.08';
        setTimeout(() => {
          t.style.scale = '1';
        }, 120);
      }, 80);
    });
  });

  // ---------------------------------------------------------
  // 4. Deep Lakhani Sliding Tabs (Spring Gliding Capsule)
  // ---------------------------------------------------------
  const slidingContainer = document.getElementById('templateSlidingContainer');
  const slidingPill = document.getElementById('slidingTabPill');
  const slidingBtns = document.querySelectorAll('.sliding-tab-btn');
  const templateCards = document.querySelectorAll('.template-card');

  function updateSlidingPill(activeBtn) {
    if (!slidingContainer || !slidingPill || !activeBtn) return;
    const containerRect = slidingContainer.getBoundingClientRect();
    const btnRect = activeBtn.getBoundingClientRect();

    const left = btnRect.left - containerRect.left;
    const width = btnRect.width;

    slidingPill.style.left = `${left}px`;
    slidingPill.style.width = `${width}px`;
  }

  // Initial pill alignment
  const initialActive = document.querySelector('.sliding-tab-btn.active');
  if (initialActive) {
    setTimeout(() => updateSlidingPill(initialActive), 50);
  }

  slidingBtns.forEach((btn) => {
    btn.addEventListener('click', () => {
      slidingBtns.forEach((b) => b.classList.remove('active'));
      btn.classList.add('active');

      // Gliding pill animation with slight momentum stretch
      slidingPill.style.transform = 'scaleX(1.06)';
      updateSlidingPill(btn);
      setTimeout(() => {
        slidingPill.style.transform = 'scaleX(1)';
      }, 220);

      const filter = btn.getAttribute('data-filter') || 'all';

      // Animate template cards with stagger pop-in
      templateCards.forEach((card, idx) => {
        const category = card.getAttribute('data-category');
        if (filter === 'all' || category === filter) {
          card.style.display = 'flex';
          card.style.opacity = '0';
          card.style.transform = 'translateY(12px) scale(0.97)';
          setTimeout(() => {
            card.style.transition = 'opacity 0.28s cubic-bezier(0.16, 1, 0.3, 1), transform 0.28s cubic-bezier(0.16, 1, 0.3, 1)';
            card.style.opacity = '1';
            card.style.transform = 'translateY(0) scale(1)';
          }, Math.min(idx * 25, 200));
        } else {
          card.style.display = 'none';
        }
      });
    });
  });

  window.addEventListener('resize', () => {
    const current = document.querySelector('.sliding-tab-btn.active');
    if (current) updateSlidingPill(current);
  });

  // ---------------------------------------------------------
  // 5. Deep Lakhani Quick Capture Component (Images 1 & 3)
  // Morphs pill into quick capture modal, spawns sticky note with spring bounce
  // ---------------------------------------------------------
  const captureTrigger = document.getElementById('dlQuickCaptureTrigger');
  const captureModal = document.getElementById('dlQuickCaptureModal');
  const captureClose = document.getElementById('dlCloseCapture');
  const captureSubmit = document.getElementById('dlSubmitCapture');
  const captureText = document.getElementById('dlCaptureText');
  const labelSelect = document.getElementById('dlLabelSelect');
  const currentLabel = document.getElementById('dlCurrentLabel');

  const LABELS = [
    { name: 'Architecture', color: '#facc15' },
    { name: 'Research', color: '#38bdf8' },
    { name: 'Ideation', color: '#f472b6' },
    { name: 'System Core', color: '#4ade80' },
  ];
  let currentLabelIndex = 0;

  if (labelSelect && currentLabel) {
    labelSelect.addEventListener('click', () => {
      currentLabelIndex = (currentLabelIndex + 1) % LABELS.length;
      const lbl = LABELS[currentLabelIndex];
      currentLabel.textContent = lbl.name;
      const dot = labelSelect.querySelector('span');
      if (dot) dot.style.background = lbl.color;
    });
  }

  function openCaptureModal() {
    if (!captureModal || !captureTrigger) return;
    captureTrigger.style.display = 'none';
    captureModal.classList.add('open');
    if (captureText) {
      captureText.focus();
    }
  }

  function closeCaptureModal() {
    if (!captureModal || !captureTrigger) return;
    captureModal.classList.remove('open');
    setTimeout(() => {
      captureTrigger.style.display = 'inline-flex';
    }, 200);
  }

  if (captureTrigger) {
    captureTrigger.addEventListener('click', openCaptureModal);
  }

  if (captureClose) {
    captureClose.addEventListener('click', closeCaptureModal);
  }

  // Keyboard shortcut Cmd+J / Ctrl+J
  window.addEventListener('keydown', (e) => {
    const isCtrlOrCmd = e.metaKey || e.ctrlKey;
    if (isCtrlOrCmd && (e.key === 'j' || e.key === 'J')) {
      e.preventDefault();
      if (captureModal && captureModal.classList.contains('open')) {
        closeCaptureModal();
      } else {
        openCaptureModal();
      }
    }
    // Cmd+Enter to submit
    if (isCtrlOrCmd && e.key === 'Enter' && captureModal && captureModal.classList.contains('open')) {
      e.preventDefault();
      doCaptureSpawn();
    }
  });

  function doCaptureSpawn() {
    if (!captureText || !zoomArea) return;
    const textVal = captureText.value.trim() || 'Dynamic Event Ingestion Buffer v2';
    const label = LABELS[currentLabelIndex];

    // Create a new sticky note with Deep Lakhani spring pop-in
    const newSticky = document.createElement('div');
    newSticky.className = 'canvas-node node-sticky parchment-spawn-pop';
    
    // Pick background color based on selected label
    const colorClass = label.name === 'Research' ? 'blue' : label.name === 'Ideation' ? 'pink' : '';
    if (colorClass) newSticky.classList.add(colorClass);

    // Randomize position near center
    const areaRect = zoomArea.getBoundingClientRect();
    const posX = Math.max(80, Math.min(areaRect.width - 250, areaRect.width / 2 - 90 + (Math.random() * 80 - 40)));
    const posY = Math.max(60, Math.min(areaRect.height - 180, areaRect.height / 2 - 80 + (Math.random() * 60 - 30)));

    newSticky.style.left = `${posX}px`;
    newSticky.style.top = `${posY}px`;

    newSticky.innerHTML = `
      <div style="font-family: var(--font-mono); font-size: 0.68rem; font-weight: 700; color: #854d0e; text-transform: uppercase; margin-bottom: 4px;">${label.name}</div>
      <div style="font-family: var(--font-sans); font-size: 0.88rem; line-height: 1.45; color: #1a1815;">${textVal}</div>
    `;

    zoomArea.appendChild(newSticky);
    makeDraggable(newSticky);

    // Reset and close
    captureText.value = '';
    closeCaptureModal();
  }

  if (captureSubmit) {
    captureSubmit.addEventListener('click', doCaptureSpawn);
  }

  // ---------------------------------------------------------
  // 6. Local MCP Config Tabs & Copy Button
  // ---------------------------------------------------------
  const MCP_SNIPPETS = {
    http: JSON.stringify(
      {
        mcpServers: {
          parchment: {
            url: 'http://127.0.0.1:41732/mcp',
          },
        },
      },
      null,
      2
    ),
    stdio: JSON.stringify(
      {
        mcpServers: {
          parchment: {
            command: '/Applications/Parchment.app/Contents/MacOS/Parchment',
            args: ['--mcp'],
          },
        },
      },
      null,
      2
    ),
    inspect:
      '# Print clean Markdown outline of any drag-dropped .parchment file\n/Applications/Parchment.app/Contents/MacOS/Parchment --inspect \\\n  "/Users/you/Parchment/Personal/Architecture.parchment"\n\n# Or structured JSON (strips base64 payloads automatically)\n/Applications/Parchment.app/Contents/MacOS/Parchment --inspect \\\n  "/Users/you/Parchment/Personal/Architecture.parchment" --json',
  };

  const mcpTabs = document.querySelectorAll('[data-mcp-tab]');
  const mcpCodeBlock = document.getElementById('mcpHomeCodeBlock');
  const mcpCopyBtn = document.getElementById('mcpHomeCopyBtn');

  if (mcpTabs.length > 0 && mcpCodeBlock) {
    mcpTabs.forEach((btn) => {
      btn.addEventListener('click', () => {
        const key = btn.getAttribute('data-mcp-tab') || 'http';
        mcpTabs.forEach((b) => b.classList.remove('active'));
        btn.classList.add('active');
        mcpCodeBlock.textContent = MCP_SNIPPETS[key] || MCP_SNIPPETS.http;
      });
    });
  }

  if (mcpCopyBtn && mcpCodeBlock) {
    mcpCopyBtn.addEventListener('click', async () => {
      try {
        await navigator.clipboard.writeText(mcpCodeBlock.textContent || '');
        mcpCopyBtn.textContent = 'Copied!';
        setTimeout(() => {
          mcpCopyBtn.textContent = 'Copy';
        }, 1800);
      } catch {
        mcpCopyBtn.textContent = 'Copy failed';
        setTimeout(() => {
          mcpCopyBtn.textContent = 'Copy';
        }, 1800);
      }
    });
  }

  // ---------------------------------------------------------
  // 7. Mobile Navigation Drawer (Shared across all pages)
  // ---------------------------------------------------------
  const navMobileToggle = document.getElementById('navMobileToggle');
  const navMobileDrawer = document.getElementById('navMobileDrawer');

  if (navMobileToggle && navMobileDrawer) {
    navMobileToggle.addEventListener('click', () => {
      const isOpen = navMobileDrawer.classList.toggle('open');
      navMobileToggle.setAttribute('aria-expanded', isOpen ? 'true' : 'false');
    });

    navMobileDrawer.querySelectorAll('a').forEach((link) => {
      link.addEventListener('click', () => {
        navMobileDrawer.classList.remove('open');
        navMobileToggle.setAttribute('aria-expanded', 'false');
      });
    });

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && navMobileDrawer.classList.contains('open')) {
        navMobileDrawer.classList.remove('open');
        navMobileToggle.setAttribute('aria-expanded', 'false');
      }
    });
  }

  // ---------------------------------------------------------
  // 8. Auto-Detect OS Highlight on Download Page
  // ---------------------------------------------------------
  const macCard = document.getElementById('macos');
  const winCard = document.getElementById('windows');
  const osBadgeMac = document.getElementById('osBadgeMac');
  const osBadgeWin = document.getElementById('osBadgeWin');

  if (macCard && winCard) {
    const platformHint = `${navigator.platform || ''} ${navigator.userAgent || ''}`.toLowerCase();
    if (platformHint.includes('mac')) {
      macCard.classList.add('recommended');
      if (osBadgeMac) osBadgeMac.hidden = false;
    } else if (platformHint.includes('win')) {
      winCard.classList.add('recommended');
      if (osBadgeWin) osBadgeWin.hidden = false;
    }
  }

  // ---------------------------------------------------------
  // 9. Generic Copy Command Buttons ([data-copy-text])
  // ---------------------------------------------------------
  document.querySelectorAll('[data-copy-text]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const text = btn.getAttribute('data-copy-text') || '';
      const original = btn.textContent || 'Copy';
      try {
        await navigator.clipboard.writeText(text);
        btn.textContent = 'Copied!';
      } catch {
        btn.textContent = 'Copy failed';
      }
      setTimeout(() => {
        btn.textContent = original;
      }, 1800);
    });
  });
});
