import fs from 'fs'
import path from 'path'

function serde_json_string(s) {
  return JSON.stringify(s)
}

function extract_json_str_field(json, key) {
  const pattern = `"${key}"`
  const key_pos = json.indexOf(pattern)
  if (key_pos === -1) return null
  const after_key = json.slice(key_pos + pattern.length)
  const colon_pos = after_key.indexOf(':')
  if (colon_pos === -1) return null
  const after_colon = after_key.slice(colon_pos + 1).trimStart()
  if (after_colon.startsWith('"')) {
    const rest = after_colon.slice(1)
    let out = ''
    let escaped = false
    for (let i = 0; i < rest.length; i++) {
      const c = rest[i]
      if (escaped) {
        out += c
        escaped = false
      } else if (c === '\\') {
        escaped = true
      } else if (c === '"') {
        return out
      } else {
        out += c
      }
    }
  }
  return null
}

const root = 'C:/Users/admin/Documents/Parchment'
const spaces = ['Education', 'Personal']
const spaces_json_parts = []

for (const space_name of spaces) {
  const boards_json_parts = []
  const bFiles = fs.readdirSync(path.join(root, space_name)).filter(f => f.endsWith('.parchment'))
  for (const bf of bFiles) {
    const b_path = path.join(root, space_name, bf)
    const title = bf.replace(/\.parchment$/, '')
    const contents = fs.readFileSync(b_path, 'utf8')
    const mod_str = extract_json_str_field(contents, 'updatedAt') || 'recently'
    const starred = contents.includes('"isStarred":true')
    const thumb = extract_json_str_field(contents, 'thumbnail')
    
    console.log(space_name, title, 'thumb len:', thumb ? thumb.length : 0, 'mod:', mod_str)
    
    boards_json_parts.push(
      `{"id":"${space_name}:${title}","title":${serde_json_string(title)},"space":${serde_json_string(space_name)},"updatedAt":${serde_json_string(mod_str)},"createdAt":${serde_json_string(mod_str)},"isStarred":${starred},"thumbnail":${thumb ? serde_json_string(thumb) : 'null'}}`
    )
  }
  spaces_json_parts.push(`{"name":${serde_json_string(space_name)},"boards":[${boards_json_parts.join(',')}]}`)
}

const body = `{"spaces":[${spaces_json_parts.join(',')}]}`
console.log('Total JSON body byte length:', Buffer.byteLength(body, 'utf8'))

try {
  const parsed = JSON.parse(body)
  console.log('PARSED SUCCESSFULLY! Total spaces:', parsed.spaces.length)
  for (const s of parsed.spaces) {
    console.log('Space', s.name, 'boards count:', s.boards.length)
  }
} catch (e) {
  console.log('JSON PARSE FAILED:', e.message)
}
