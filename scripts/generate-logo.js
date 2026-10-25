import fs from 'fs'
import path from 'path'
import zlib from 'zlib'
import { fileURLToPath } from 'url'

const __filename = fileURLToPath(import.meta.url)
const __dirname = path.dirname(__filename)
const rootDir = path.resolve(__dirname, '..')

// 1. Generate SVG
const svgContent = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100" width="100" height="100">
  <rect width="100" height="100" rx="18" fill="#FFC800" />
  <rect x="21" y="27" width="9.5" height="46" rx="4.5" fill="#050038" />
  <rect x="38.5" y="18" width="9.5" height="64" rx="4.5" fill="#050038" />
  <rect x="56" y="18" width="9.5" height="64" rx="4.5" fill="#050038" />
  <rect x="73.5" y="27" width="9.5" height="46" rx="4.5" fill="#050038" />
</svg>
`

fs.writeFileSync(path.join(rootDir, 'public', 'favicon.svg'), svgContent, 'utf-8')
if (fs.existsSync(path.join(rootDir, 'dist'))) {
  fs.writeFileSync(path.join(rootDir, 'dist', 'favicon.svg'), svgContent, 'utf-8')
}
console.log('✔ Generated favicon.svg')

// 2. Pure JS 256x256 PNG Generator for parchment_icon.png
function createParchmentIconPng(size = 256) {
  // Helper to test if (px, py) is inside rounded rectangle
  function insideRoundRect(px, py, rx, ry, rw, rh, rad) {
    if (px < rx || px > rx + rw || py < ry || py > ry + rh) return false
    // Corner checks
    const leftCorner = px < rx + rad
    const rightCorner = px > rx + rw - rad
    const topCorner = py < ry + rad
    const bottomCorner = py > ry + rh - rad

    if (leftCorner && topCorner) {
      const dx = px - (rx + rad)
      const dy = py - (ry + rad)
      return dx * dx + dy * dy <= rad * rad
    }
    if (rightCorner && topCorner) {
      const dx = px - (rx + rw - rad)
      const dy = py - (ry + rad)
      return dx * dx + dy * dy <= rad * rad
    }
    if (leftCorner && bottomCorner) {
      const dx = px - (rx + rad)
      const dy = py - (ry + rh - rad)
      return dx * dx + dy * dy <= rad * rad
    }
    if (rightCorner && bottomCorner) {
      const dx = px - (rx + rw - rad)
      const dy = py - (ry + rh - rad)
      return dx * dx + dy * dy <= rad * rad
    }
    return true
  }

  const s = size
  const scale = s / 100

  // Bars definition in 100x100 space
  const bars = [
    { x: 21, y: 27, w: 9.5, h: 46, r: 4.5 },
    { x: 38.5, y: 18, w: 9.5, h: 64, r: 4.5 },
    { x: 56, y: 18, w: 9.5, h: 64, r: 4.5 },
    { x: 73.5, y: 27, w: 9.5, h: 46, r: 4.5 },
  ]

  // Scanlines with filter byte 0
  const scanlines = Buffer.alloc(s * (1 + s * 4))
  let offset = 0

  for (let y = 0; y < s; y++) {
    scanlines[offset++] = 0 // PNG filter: None
    const py = y / scale

    for (let x = 0; x < s; x++) {
      const px = x / scale

      // Check outer rounded box
      const inBox = insideRoundRect(px, py, 0, 0, 100, 100, 18)

      if (!inBox) {
        // Transparent
        scanlines[offset++] = 0
        scanlines[offset++] = 0
        scanlines[offset++] = 0
        scanlines[offset++] = 0
      } else {
        // Check if inside any bar
        let inBar = false
        for (const b of bars) {
          if (insideRoundRect(px, py, b.x, b.y, b.w, b.h, b.r)) {
            inBar = true
            break
          }
        }

        if (inBar) {
          // Dark Navy/Black (#050038)
          scanlines[offset++] = 5
          scanlines[offset++] = 0
          scanlines[offset++] = 56
          scanlines[offset++] = 255
        } else {
          // Yellow (#FFC800)
          scanlines[offset++] = 255
          scanlines[offset++] = 200
          scanlines[offset++] = 0
          scanlines[offset++] = 255
        }
      }
    }
  }

  // PNG chunks encoder
  function crc32(buf) {
    let crc = 0xffffffff
    for (let i = 0; i < buf.length; i++) {
      crc ^= buf[i]
      for (let j = 0; j < 8; j++) {
        crc = (crc >>> 1) ^ (-(crc & 1) & 0xedb88320)
      }
    }
    return (crc ^ 0xffffffff) >>> 0
  }

  function makeChunk(type, data) {
    const len = data.length
    const buf = Buffer.alloc(4 + 4 + len + 4)
    buf.writeUInt32BE(len, 0)
    buf.write(type, 4, 4, 'ascii')
    data.copy(buf, 8)
    const crcBuf = Buffer.concat([Buffer.from(type, 'ascii'), data])
    buf.writeUInt32BE(crc32(crcBuf), 8 + len)
    return buf
  }

  // PNG Header
  const header = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])

  // IHDR chunk
  const ihdr = Buffer.alloc(13)
  ihdr.writeUInt32BE(s, 0)
  ihdr.writeUInt32BE(s, 4)
  ihdr[8] = 8 // 8 bits per channel
  ihdr[9] = 6 // Color type 6 (RGBA)
  ihdr[10] = 0 // Compression method
  ihdr[11] = 0 // Filter method
  ihdr[12] = 0 // Interlace method
  const ihdrChunk = makeChunk('IHDR', ihdr)

  // IDAT chunk
  const compressed = zlib.deflateSync(scanlines)
  const idatChunk = makeChunk('IDAT', compressed)

  // IEND chunk
  const iendChunk = makeChunk('IEND', Buffer.alloc(0))

  return Buffer.concat([header, ihdrChunk, idatChunk, iendChunk])
}

const pngBuf = createParchmentIconPng(256)
fs.writeFileSync(path.join(rootDir, 'public', 'parchment_icon.png'), pngBuf)
if (fs.existsSync(path.join(rootDir, 'dist'))) {
  fs.writeFileSync(path.join(rootDir, 'dist', 'parchment_icon.png'), pngBuf)
}
console.log('✔ Generated 256x256 parchment_icon.png')
