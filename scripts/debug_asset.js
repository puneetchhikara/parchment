import { createTLStore, defaultShapeUtils, defaultBindingUtils, AssetRecordType, createShapeId, Editor } from 'tldraw'

const store = createTLStore({ shapeUtils: defaultShapeUtils, bindingUtils: defaultBindingUtils })
console.log('Store initialized')

const parsed = {
  type: 'image',
  src: 'https://images.unsplash.com/photo-1531403009284-440f080d1e12?auto=format&fit=crop&w=1200&q=80',
  w: 400,
  h: 267,
  name: 'Photo',
}

const assetId = AssetRecordType.createId()
const shapeId = createShapeId()
console.log('assetId:', assetId)

const assetPayload = {
  id: assetId,
  type: 'image',
  typeName: 'asset',
  props: {
    name: parsed.name,
    src: parsed.src,
    w: parsed.w,
    h: parsed.h,
    mimeType: 'image/jpeg',
    isAnimated: false,
  },
  meta: {},
}

try {
  store.put([assetPayload])
  console.log('store.put asset succeeded! store.get(assetId):', store.get(assetId))
} catch (err) {
  console.error('store.put asset failed:', err)
}

const shapePayload = {
  id: shapeId,
  type: 'image',
  typeName: 'shape',
  x: 100,
  y: 100,
  props: {
    assetId: assetId,
    w: parsed.w,
    h: parsed.h,
  },
}

try {
  store.put([shapePayload])
  console.log('store.put shape succeeded! store.get(shapeId):', store.get(shapeId))
} catch (err) {
  console.error('store.put shape failed:', err)
}

// Now test serialize
const serialized = store.serialize('document')
console.log('serialized contains assetId?', Object.keys(serialized).includes(assetId))
console.log('serialized contains shapeId?', Object.keys(serialized).includes(shapeId))
console.log('serialized keys:', Object.keys(serialized))
