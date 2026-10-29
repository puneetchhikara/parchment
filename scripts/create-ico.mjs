import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const __dirname = path.dirname(fileURLToPath(import.meta.url))
const rootDir = path.resolve(__dirname, '..')
const tempDir = path.join(__dirname, 'temp_ico')

const sizes = [256, 128, 64, 48, 32, 16]
const pngBuffers = sizes.map(sz => fs.readFileSync(path.join(tempDir, `icon_${sz}.png`)))

const count = sizes.length
const headerSize = 6
const entrySize = 16
const totalHeaderSize = headerSize + (count * entrySize)

let currentOffset = totalHeaderSize
const entries = []

for (let i = 0; i < count; i++) {
  const sz = sizes[i]
  const buf = pngBuffers[i]
  const bWidth = sz >= 256 ? 0 : sz
  const bHeight = sz >= 256 ? 0 : sz
  
  const entry = Buffer.alloc(16)
  entry.writeUInt8(bWidth, 0)
  entry.writeUInt8(bHeight, 1)
  entry.writeUInt8(0, 2) // color count
  entry.writeUInt8(0, 3) // reserved
  entry.writeUInt16LE(1, 4) // color planes
  entry.writeUInt16LE(32, 6) // bits per pixel
  entry.writeUInt32LE(buf.length, 8) // image size in bytes
  entry.writeUInt32LE(currentOffset, 12) // offset
  
  entries.push(entry)
  currentOffset += buf.length
}

const header = Buffer.alloc(6)
header.writeUInt16LE(0, 0) // reserved
header.writeUInt16LE(1, 2) // icon type (1)
header.writeUInt16LE(count, 4) // count

const finalIco = Buffer.concat([header, ...entries, ...pngBuffers])
fs.writeFileSync(path.join(rootDir, 'Parchment.ico'), finalIco)
if (fs.existsSync(path.join(rootDir, 'public'))) {
  fs.writeFileSync(path.join(rootDir, 'public', 'favicon.ico'), finalIco)
}
if (fs.existsSync(path.join(rootDir, 'website'))) {
  fs.writeFileSync(path.join(rootDir, 'website', 'favicon.ico'), finalIco)
}
console.log('Successfully created multi-resolution Parchment.ico:', finalIco.length, 'bytes')
