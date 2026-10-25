const fs = require('fs');
const path = require('path');

const vaultDir = 'C:/Users/admin/Documents/Obsidian Vault';
const parchmentRoot = 'C:/Users/admin/Documents/Parchment';

// MIME types helper
function getMimeType(filePath) {
  const ext = path.extname(filePath).toLowerCase();
  switch (ext) {
    case '.png': return 'image/png';
    case '.jpg':
    case '.jpeg': return 'image/jpeg';
    case '.webp': return 'image/webp';
    case '.gif': return 'image/gif';
    case '.svg': return 'image/svg+xml';
    case '.pdf': return 'application/pdf';
    case '.mp4': return 'video/mp4';
    case '.webm': return 'video/webm';
    default: return 'application/octet-stream';
  }
}

// Convert HTML or Markdown text to clean plain text
function cleanHtmlText(text) {
  if (!text) return '';
  let str = String(text);
  // Replace <br> or <br/> with newline
  str = str.replace(/<br\s*[\/]?>/gi, '\n');
  str = str.replace(/<\/p>/gi, '\n');
  str = str.replace(/<\/div>/gi, '\n');
  // Strip all remaining HTML tags
  str = str.replace(/<[^>]+>/g, '');
  // Unescape HTML entities
  str = str
    .replace(/&nbsp;/g, ' ')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'");
  // Clean markdown links [text](url) -> text (url)
  str = str.replace(/\[([^\]]+)\]\(([^)]+)\)/g, '$1 ($2)');
  return str.trim();
}

// Format string as tldraw richText doc
function textToRichText(str) {
  if (!str) {
    return { type: 'doc', content: [{ type: 'paragraph' }] };
  }
  const lines = String(str).split('\n');
  const content = lines.map(line => {
    const trimmed = line.trim();
    if (!trimmed) return { type: 'paragraph' };
    return {
      type: 'paragraph',
      content: [{ type: 'text', text: trimmed }]
    };
  });
  return { type: 'doc', content: content.length > 0 ? content : [{ type: 'paragraph' }] };
}

// Map color hex / name to tldraw color
function mapColor(hexOrName) {
  if (!hexOrName) return 'yellow';
  const c = hexOrName.toLowerCase().replace(/['"\s]/g, '');

  if (c.includes('bae6fd') || c.includes('6cd8fa') || c.includes('e0f2fe') || c.includes('eff6ff') || c.includes('e0e7ff') || c.includes('blue') || c.includes('cyan')) return 'light-blue';
  if (c.includes('fef08a') || c.includes('f5d128') || c.includes('fef9c3') || c.includes('fff9b1') || c.includes('fefce8') || c.includes('yellow')) return 'yellow';
  if (c.includes('bbf7d0') || c.includes('f0fdf4') || c.includes('dcfce7') || c.includes('green')) return 'light-green';
  if (c.includes('fbcfe8') || c.includes('fecaca') || c.includes('fce7f3') || c.includes('fdf2f8') || c.includes('fff1f2') || c.includes('fef2f2') || c.includes('pink') || c.includes('red')) return 'light-red';
  if (c.includes('ffedd5') || c.includes('fb923c') || c.includes('ff9d48') || c.includes('fff7ed') || c.includes('orange')) return 'orange';
  if (c.includes('be88c7') || c.includes('f3e8ff') || c.includes('fdf4ff') || c.includes('d0bfff') || c.includes('purple') || c.includes('violet')) return 'light-violet';
  if (c.includes('0f172a') || c.includes('000000') || c.includes('18181b') || c.includes('2d140a') || c.includes('black')) return 'black';
  if (c.includes('ffffff') || c.includes('f8fafc') || c.includes('faf9f6') || c.includes('grey') || c.includes('gray')) return 'grey';

  return 'yellow';
}

function escapeXml(str) {
  if (!str) return '';
  return str.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Generate fast SVG thumbnail
function generateThumbnail(shapes) {
  if (!shapes || shapes.length === 0) return null;
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of shapes) {
    const x = s.x || 0;
    const y = s.y || 0;
    const w = s.props?.w || (s.type === 'note' ? 200 : 120);
    const h = s.props?.h || (s.type === 'note' ? 200 : 120);
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x + w);
    maxY = Math.max(maxY, y + h);
  }

  if (minX === Infinity || maxX - minX <= 0) return null;

  const rawW = maxX - minX;
  const rawH = maxY - minY;
  const padX = Math.max(rawW * 0.15, 60);
  const padY = Math.max(rawH * 0.15, 50);
  minX -= padX;
  minY -= padY;
  maxX += padX;
  maxY += padY;
  const width = Math.max(maxX - minX, 400);
  const height = Math.max(maxY - minY, 240);

  let elements = '';
  // Render up to 100 shapes for lightweight thumbnail
  const subset = shapes.slice(0, 100);
  for (const s of subset) {
    const x = s.x || 0;
    const y = s.y || 0;
    const w = s.props?.w || (s.type === 'note' ? 180 : 120);
    const h = s.props?.h || (s.type === 'note' ? 180 : 120);

    if (s.type === 'note') {
      const colMap = {
        'yellow': '#fef08a',
        'light-blue': '#bae6fd',
        'light-green': '#bbf7d0',
        'light-red': '#fbcfe8',
        'orange': '#fed7aa',
        'light-violet': '#e9d5ff',
        'grey': '#e2e8f0',
        'black': '#334155'
      };
      const fill = colMap[s.props?.color] || '#fef08a';
      elements += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="${fill}" />`;
    } else if (s.type === 'frame') {
      elements += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="none" stroke="#64748b" stroke-width="2" stroke-dasharray="4 4" />`;
    } else if (s.type === 'image') {
      elements += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="4" fill="#3b82f6" fill-opacity="0.15" stroke="#60a5fa" stroke-width="1.5" />`;
    } else if (s.type === 'bookmark') {
      elements += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="8" fill="#1e293b" stroke="#475569" stroke-width="1.5" />`;
    } else if (s.type === 'text') {
      elements += `<rect x="${x}" y="${y}" width="${Math.min(w, 200)}" height="24" rx="3" fill="#94a3b8" fill-opacity="0.4" />`;
    } else {
      elements += `<rect x="${x}" y="${y}" width="${w}" height="${h}" rx="6" fill="#64748b" fill-opacity="0.2" />`;
    }
  }

  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${minX} ${minY} ${width} ${height}" width="340" height="${Math.round(340 * height / width)}"><rect x="${minX}" y="${minY}" width="${width}" height="${height}" fill="#18181b" />${elements}</svg>`;
  return 'data:image/svg+xml;utf8,' + encodeURIComponent(svg);
}

// Convert an Obsidian canvas file into a Parchment board
function convertCanvas(canvasPath, destSpace, boardTitle) {
  const raw = fs.readFileSync(canvasPath, 'utf8');
  const canvas = JSON.parse(raw);
  const nodes = canvas.nodes || [];

  const store = {
    'document:document': {
      gridSize: 10,
      name: boardTitle,
      meta: {},
      id: 'document:document',
      typeName: 'document'
    },
    'page:page': {
      meta: {},
      id: 'page:page',
      name: 'Page 1',
      index: 'a1',
      typeName: 'page'
    }
  };

  const shapes = [];
  const assets = [];

  let idx = 100;
  function nextIndex() {
    return 'a' + (idx++).toString(36);
  }

  for (const node of nodes) {
    const rawId = String(node.id).replace(/[^a-zA-Z0-9_-]/g, '_');
    const shapeId = `shape:${rawId}`;
    const x = node.x ?? 0;
    const y = node.y ?? 0;
    const w = node.width ?? 200;
    const h = node.height ?? 150;

    if (node.type === 'group') {
      const shape = {
        id: shapeId,
        typeName: 'shape',
        type: 'frame',
        x,
        y,
        rotation: 0,
        index: nextIndex(),
        parentId: 'page:page',
        isLocked: false,
        opacity: 1,
        props: {
          w: Math.max(w, 100),
          h: Math.max(h, 100),
          name: node.label || 'Group',
          color: 'black'
        },
        meta: {}
      };
      shapes.push(shape);
      store[shapeId] = shape;
    } else if (node.type === 'file') {
      const relFile = node.file || '';
      const assetId = `asset:${rawId}`;
      const fileName = path.basename(relFile);
      const mime = getMimeType(relFile);

      const asset = {
        id: assetId,
        typeName: 'asset',
        type: 'image',
        props: {
          name: fileName,
          src: `/api/asset?path=${encodeURIComponent(relFile)}`,
          w: Math.max(w, 40),
          h: Math.max(h, 40),
          mimeType: mime,
          isAnimated: relFile.toLowerCase().endsWith('.gif')
        },
        meta: {}
      };

      const shape = {
        id: shapeId,
        typeName: 'shape',
        type: 'image',
        x,
        y,
        rotation: 0,
        index: nextIndex(),
        parentId: 'page:page',
        isLocked: false,
        opacity: 1,
        props: {
          w: Math.max(w, 40),
          h: Math.max(h, 40),
          playing: true,
          url: '',
          assetId,
          crop: null,
          flipX: false,
          flipY: false,
          altText: ''
        },
        meta: {
          originalSrc: asset.props.src,
          fileName
        }
      };

      assets.push(asset);
      shapes.push(shape);
      store[assetId] = asset;
      store[shapeId] = shape;
    } else if (node.type === 'link') {
      const url = node.url || '';
      const assetId = `asset:${rawId}`;
      let domain = 'Link';
      try { domain = new URL(url).hostname.replace(/^www\./, ''); } catch (e) {}

      const asset = {
        id: assetId,
        typeName: 'asset',
        type: 'bookmark',
        props: {
          src: url,
          title: domain,
          description: '',
          image: '',
          favicon: ''
        },
        meta: { domain }
      };

      const shape = {
        id: shapeId,
        typeName: 'shape',
        type: 'bookmark',
        x,
        y,
        rotation: 0,
        index: nextIndex(),
        parentId: 'page:page',
        isLocked: false,
        opacity: 1,
        props: {
          w: Math.max(w, 280),
          h: Math.max(h, 200),
          assetId,
          url
        },
        meta: {}
      };

      assets.push(asset);
      shapes.push(shape);
      store[assetId] = asset;
      store[shapeId] = shape;
    } else if (node.type === 'text') {
      const text = node.text || '';
      const isStickyHtml = text.includes('border-radius: 6px') ||
                           text.includes('background: #') ||
                           text.includes('background-color: #') ||
                           text.includes('#bae6fd') ||
                           text.includes('#fef08a') ||
                           text.includes('#bbf7d0') ||
                           text.includes('#fbcfe8') ||
                           text.includes('#ffedd5') ||
                           text.includes('#be88c7');

      const isLinkHtml = !isStickyHtml && (text.includes('<a ') || text.includes('target="_blank"') || text.startsWith('http://') || text.startsWith('https://'));

      if (isStickyHtml) {
        // Extract background color
        const colorMatch = text.match(/background(?:-color)?:\s*([#a-zA-Z0-9]+)/);
        const colorHex = colorMatch ? colorMatch[1] : '#fef08a';
        const tldrawColor = mapColor(colorHex);
        const cleanText = cleanHtmlText(text);

        // Aspect: Miro 2x sticky notes
        const is2x = w > h * 1.35;
        const sizeVal = w > 260 ? 'l' : w < 160 ? 's' : 'm';

        const shape = {
          id: shapeId,
          typeName: 'shape',
          type: 'note',
          x,
          y,
          rotation: 0,
          index: nextIndex(),
          parentId: 'page:page',
          isLocked: false,
          opacity: 1,
          props: {
            color: tldrawColor,
            labelColor: 'black',
            size: sizeVal,
            font: 'draw',
            fontSizeAdjustment: 0,
            align: 'middle',
            verticalAlign: 'middle',
            growY: 0,
            url: '',
            richText: textToRichText(cleanText),
            scale: 1
          },
          meta: {
            aspect: is2x ? '2x' : '1x',
            originalHex: colorHex
          }
        };

        shapes.push(shape);
        store[shapeId] = shape;
      } else if (isLinkHtml) {
        // Extract link URL
        let url = '';
        let linkTitle = '';
        const hrefMatch = text.match(/href=[\"\']([^\"\']+)[\"\']/);
        if (hrefMatch) {
          url = hrefMatch[1];
          linkTitle = cleanHtmlText(text) || url;
        } else if (text.startsWith('http://') || text.startsWith('https://')) {
          url = text.split(/\s+/)[0];
          linkTitle = url;
        }

        if (url) {
          const assetId = `asset:${rawId}`;
          let domain = 'Link';
          try { domain = new URL(url).hostname.replace(/^www\./, ''); } catch (e) {}

          const asset = {
            id: assetId,
            typeName: 'asset',
            type: 'bookmark',
            props: {
              src: url,
              title: linkTitle || domain,
              description: '',
              image: '',
              favicon: ''
            },
            meta: { domain }
          };

          const shape = {
            id: shapeId,
            typeName: 'shape',
            type: 'bookmark',
            x,
            y,
            rotation: 0,
            index: nextIndex(),
            parentId: 'page:page',
            isLocked: false,
            opacity: 1,
            props: {
              w: Math.max(w, 280),
              h: Math.max(h, 220),
              assetId,
              url
            },
            meta: {}
          };

          assets.push(asset);
          shapes.push(shape);
          store[assetId] = asset;
          store[shapeId] = shape;
        } else {
          // Fallback to text shape
          const cleanText = cleanHtmlText(text);
          const shape = {
            id: shapeId,
            typeName: 'shape',
            type: 'text',
            x,
            y,
            rotation: 0,
            index: nextIndex(),
            parentId: 'page:page',
            isLocked: false,
            opacity: 1,
            props: {
              color: 'black',
              size: 'm',
              font: 'draw',
              textAlign: 'start',
              w: Math.max(w, 200),
              richText: textToRichText(cleanText),
              scale: 1,
              autoSize: false
            },
            meta: {}
          };
          shapes.push(shape);
          store[shapeId] = shape;
        }
      } else {
        // Heading or Markdown Text
        const cleanText = cleanHtmlText(text);
        const fontMatch = text.match(/font-size:\s*(\d+)px/);
        const fontSize = fontMatch ? parseInt(fontMatch[1], 10) : 16;
        const sizeVal = fontSize >= 28 ? 'xl' : fontSize >= 20 ? 'l' : fontSize >= 16 ? 'm' : 's';

        // Check if dark card or plain text
        if (text.includes('background: #0f172a') || text.includes('background: #000000') || text.includes('border: 1.5px')) {
          const shape = {
            id: shapeId,
            typeName: 'shape',
            type: 'geo',
            x,
            y,
            rotation: 0,
            index: nextIndex(),
            parentId: 'page:page',
            isLocked: false,
            opacity: 1,
            props: {
              geo: 'rectangle',
              dash: 'draw',
              url: '',
              w: Math.max(w, 150),
              h: Math.max(h, 80),
              growY: 0,
              scale: 1,
              labelColor: 'black',
              color: 'black',
              fill: 'semi',
              size: sizeVal,
              font: 'draw',
              align: 'middle',
              verticalAlign: 'middle',
              richText: textToRichText(cleanText)
            },
            meta: {}
          };
          shapes.push(shape);
          store[shapeId] = shape;
        } else {
          const shape = {
            id: shapeId,
            typeName: 'shape',
            type: 'text',
            x,
            y,
            rotation: 0,
            index: nextIndex(),
            parentId: 'page:page',
            isLocked: false,
            opacity: 1,
            props: {
              color: 'black',
              size: sizeVal,
              font: 'draw',
              textAlign: 'start',
              w: Math.max(w, 200),
              richText: textToRichText(cleanText),
              scale: 1,
              autoSize: false
            },
            meta: {}
          };
          shapes.push(shape);
          store[shapeId] = shape;
        }
      }
    }
  }

  const thumbnail = generateThumbnail(shapes);
  const now = new Date().toISOString();

  // Compute camera centered on shapes
  let minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
  for (const s of shapes) {
    const sx = s.x || 0;
    const sy = s.y || 0;
    const sw = s.props?.w || (s.type === 'note' ? 200 : 120);
    const sh = s.props?.h || (s.type === 'note' ? 200 : 120);
    minX = Math.min(minX, sx);
    minY = Math.min(minY, sy);
    maxX = Math.max(maxX, sx + sw);
    maxY = Math.max(maxY, sy + sh);
  }

  let camX = 0, camY = 0, camZ = 1;
  if (minX !== Infinity && maxX > minX) {
    const totalW = Math.max(maxX - minX, 400);
    const totalH = Math.max(maxY - minY, 300);
    const zoomW = 1200 / (totalW + 200);
    const zoomH = 700 / (totalH + 200);
    camZ = Math.min(Math.max(Math.min(zoomW, zoomH), 0.15), 1);
    const centerX = (minX + maxX) / 2;
    const centerY = (minY + maxY) / 2;
    camX = -(centerX - 600 / camZ);
    camY = -(centerY - 350 / camZ);
  }

  const boardData = {
    space: destSpace,
    title: boardTitle,
    thumbnail,
    shapes,
    assets,
    snapshot: {
      document: {
        store,
        schema: {
          schemaVersion: 2,
          sequences: {
            "com.tldraw.store": 4,
            "com.tldraw.asset": 1,
            "com.tldraw.camera": 1,
            "com.tldraw.document": 2,
            "com.tldraw.instance": 25,
            "com.tldraw.instance_page_state": 5,
            "com.tldraw.page": 1,
            "com.tldraw.instance_presence": 6,
            "com.tldraw.pointer": 1,
            "com.tldraw.shape": 4,
            "com.tldraw.asset.bookmark": 2,
            "com.tldraw.asset.image": 5,
            "com.tldraw.asset.video": 5,
            "com.tldraw.shape.group": 0,
            "com.tldraw.shape.text": 3,
            "com.tldraw.shape.draw": 2,
            "com.tldraw.shape.geo": 10,
            "com.tldraw.shape.line": 5,
            "com.tldraw.shape.frame": 1,
            "com.tldraw.shape.arrow": 6,
            "com.tldraw.shape.highlight": 1,
            "com.tldraw.shape.embed": 4,
            "com.tldraw.shape.video": 4,
            "com.tldraw.shape.note": 9,
            "com.tldraw.shape.bookmark": 2,
            "com.tldraw.shape.image": 5,
            "com.tldraw.binding.arrow": 1
          }
        }
      },
      session: {
        version: 0,
        currentPageId: "page:page",
        exportBackground: true,
        isFocusMode: false,
        isDebugMode: false,
        isToolLocked: false,
        isGridMode: false,
        pageStates: [
          {
            pageId: "page:page",
            camera: { x: camX, y: camY, z: camZ },
            selectedShapeIds: [],
            focusedGroupId: null
          }
        ]
      }
    },
    updatedAt: now,
    author: 'admin',
    isStarred: false
  };

  const destDir = path.join(parchmentRoot, destSpace);
  if (!fs.existsSync(destDir)) {
    fs.mkdirSync(destDir, { recursive: true });
  }

  const destFile = path.join(destDir, `${boardTitle}.parchment`);
  const bakFile = path.join(destDir, `${boardTitle}.parchment.bak`);
  const jsonStr = JSON.stringify(boardData, null, 2);

  fs.writeFileSync(destFile, jsonStr, 'utf8');
  fs.writeFileSync(bakFile, jsonStr, 'utf8');

  console.log(`[Converted] ${destSpace}/${boardTitle} (${shapes.length} shapes, ${assets.length} assets)`);
  return { shapes: shapes.length, assets: assets.length };
}

// Main execution mapping
const mapping = [
  // Courses (4)
  { src: 'Courses/Designing Your Life.canvas', space: 'Courses', title: 'Designing Your Life' },
  { src: 'Courses/Portfolio Bootcamp.canvas', space: 'Courses', title: 'Portfolio Bootcamp' },
  { src: 'Courses/Sketching.canvas', space: 'Courses', title: 'Sketching' },
  { src: 'Courses/UX Design Course.canvas', space: 'Courses', title: 'UX Design Course' },

  // D-Bharat (6)
  { src: 'D-Bharat/Games - Shared Workspace.canvas', space: 'D-Bharat', title: 'Games - Shared Workspace' },
  { src: 'D-Bharat/Indian Heritage Class.canvas', space: 'D-Bharat', title: 'Indian Heritage Class' },
  { src: 'D-Bharat/Indian Mythology.canvas', space: 'D-Bharat', title: 'Indian Mythology' },
  { src: 'D-Bharat/Ramayan.canvas', space: 'D-Bharat', title: 'Ramayan' },
  { src: 'D-Bharat/Snakes & Ladders.canvas', space: 'D-Bharat', title: 'Snakes & Ladders' },
  { src: 'D-Bharat/Temple.canvas', space: 'D-Bharat', title: 'Temple' },

  // Personal (4)
  { src: 'Personal/Food.canvas', space: 'Personal', title: 'Food' },
  { src: 'Personal/Me 2025.canvas', space: 'Personal', title: 'Me 2025' },
  { src: 'Personal/Survival.canvas', space: 'Personal', title: 'Survival' },
  { src: 'Personal/Website.canvas', space: 'Personal', title: 'Website' },

  // Projects (1)
  { src: 'Projects/Justice for Krishnesh/References.canvas', space: 'Projects', title: 'References' },

  // The Design Library (14)
  { src: 'The Design Library/10 Principles of Good Design.canvas', space: 'The Design Library', title: '10 Principles of Good Design' },
  { src: 'The Design Library/Advanced Visualisation Techniques.canvas', space: 'The Design Library', title: 'Advanced Visualisation Techniques' },
  { src: 'The Design Library/Composition Library.canvas', space: 'The Design Library', title: 'Composition Library' },
  { src: 'The Design Library/Design Books.canvas', space: 'The Design Library', title: 'Design Books' },
  { src: 'The Design Library/Design Cinema.canvas', space: 'The Design Library', title: 'Design Cinema' },
  { src: 'The Design Library/Design Firms Placements.canvas', space: 'The Design Library', title: 'Design Firms Placements' },
  { src: 'The Design Library/Design Organisations.canvas', space: 'The Design Library', title: 'Design Organisations' },
  { src: 'The Design Library/Design Websites.canvas', space: 'The Design Library', title: 'Design Websites' },
  { src: 'The Design Library/Distinctions.canvas', space: 'The Design Library', title: 'Distinctions' },
  { src: 'The Design Library/FZD Sketching.canvas', space: 'The Design Library', title: 'FZD Sketching' },
  { src: 'The Design Library/Personal Website.canvas', space: 'The Design Library', title: 'Personal Website' },
  { src: 'The Design Library/Sketching.canvas', space: 'The Design Library', title: 'Sketching' },
  { src: 'The Design Library/Speculative Design.canvas', space: 'The Design Library', title: 'Speculative Design' },
  { src: 'The Design Library/UX Project Flow + Presentation.canvas', space: 'The Design Library', title: 'UX Project Flow + Presentation' },

  // Work (2)
  { src: 'Work/Workboard.canvas', space: 'Work', title: 'Workboard' },
  { src: 'Work/Workboard WIP.canvas', space: 'Work', title: 'Workboard WIP' }
];

console.log(`Starting conversion of ${mapping.length} canvas files into Parchment...`);
let totalShapes = 0;
let totalAssets = 0;

for (const m of mapping) {
  const fullSrc = path.join(vaultDir, m.src);
  if (!fs.existsSync(fullSrc)) {
    console.error(`ERROR: File not found: ${fullSrc}`);
    continue;
  }
  const res = convertCanvas(fullSrc, m.space, m.title);
  totalShapes += res.shapes;
  totalAssets += res.assets;
}

console.log(`\nSuccessfully converted all ${mapping.length} canvas files!`);
console.log(`Total shapes generated: ${totalShapes}`);
console.log(`Total assets linked: ${totalAssets}`);
