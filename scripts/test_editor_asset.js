import { Editor, createTLStore, defaultShapeUtils, defaultBindingUtils, AssetRecordType, createShapeId } from 'tldraw'

globalThis.requestAnimationFrame = (fn) => setTimeout(fn, 16)
globalThis.cancelAnimationFrame = (id) => clearTimeout(id)
globalThis.window = globalThis
globalThis.window.devicePixelRatio = 1
globalThis.document = { fonts: { check: () => true, ready: Promise.resolve() } }

const store = createTLStore({ shapeUtils: defaultShapeUtils, bindingUtils: defaultBindingUtils })
const editor = new Editor({
  store,
  shapeUtils: defaultShapeUtils,
  bindingUtils: defaultBindingUtils,
  tools: [],
  getContainer: () => ({
    getBoundingClientRect: () => ({ top: 0, left: 0, width: 1000, height: 800 }),
    addEventListener: () => {},
    removeEventListener: () => {},
    appendChild: () => {},
    classList: { add: () => {}, remove: () => {} },
    ownerDocument: {
      createElement: () => ({ style: { setProperty: () => {} }, classList: { add: () => {} }, setAttribute: () => {}, appendChild: () => {}, querySelector: () => null }),
      body: { appendChild: () => {}, addEventListener: () => {}, removeEventListener: () => {} }
    }
  }),
})

const assetId = AssetRecordType.createId()
const shapeId = createShapeId()
console.log('assetId created:', assetId)

const assetPayload = {
  id: assetId,
  type: 'image',
  typeName: 'asset',
  props: {
    name: 'Photo',
    src: 'https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=1200&q=80',
    w: 400,
    h: 267,
    mimeType: 'image/jpeg',
    isAnimated: false,
  },
  meta: {},
}

editor.createAssets([assetPayload])
console.log('editor.getAssets():', editor.getAssets())
console.log('editor.getAsset(assetId):', editor.getAsset(assetId))

editor.createShapes([
  {
    id: shapeId,
    type: 'image',
    x: 100,
    y: 100,
    props: {
      assetId,
      w: 400,
      h: 267,
    },
  },
])

console.log('editor.getSnapshot():', JSON.stringify(editor.getSnapshot(), null, 2))
