import { createShapeId, type TLShapePartial, type Editor } from 'tldraw'
import { toRichText } from '@tldraw/tlschema'

/**
 * Spawns a cluster of brainstormed sticky notes around canvas viewport center
 */
export function generateBrainstormCluster(
  editor: Editor,
  prompt: string,
  color: any = 'yellow',
  ideas?: string[]
) {
  const center = editor.getViewportPageBounds().center
  const list = ideas || [
    `Core Insight:\n${prompt}`,
    `Opportunity:\nUser friction reduction`,
    `Feature Idea:\nOne-click automated workflow`,
    `Delighter:\nOffline-first instant sync`,
    `Key Metric:\n7-day engagement rate`,
    `Risk Mitigation:\nLocal fallback storage`,
  ]

  const shapes: TLShapePartial[] = []
  const frameId = createShapeId('frame_ai_brainstorm')

  shapes.push({
    id: frameId as any,
    type: 'frame',
    x: center.x - 300,
    y: center.y - 250,
    props: {
      w: 600,
      h: 460,
      name: `💡 Brainstorm: ${prompt.slice(0, 30)}`,
    },
  })

  const cols = 3
  const noteSize = 160
  const gap = 20
  const startX = center.x - 260
  const startY = center.y - 180

  list.forEach((text, i) => {
    const col = i % cols
    const row = Math.floor(i / cols)
    shapes.push({
      id: createShapeId(`note_ai_${i}`) as any,
      type: 'note',
      x: startX + col * (noteSize + gap),
      y: startY + row * (noteSize + gap),
      props: {
        color: i === 0 ? 'orange' : color,
        richText: toRichText(text),
        size: 's',
      },
    })
  })

  editor.createShapes(shapes as any)
  editor.zoomToFit({ animation: { duration: 300 } })
}

/**
 * Generates an interactive Mind Map with center concept and connected branches
 */
export function generateMindMap(editor: Editor, centralTopic: string, branches?: string[]) {
  const center = editor.getViewportPageBounds().center
  const branchList = branches || [
    'User Experience',
    'Technical Architecture',
    'Offline Storage',
    'AI Capabilities',
    'Security & Privacy',
  ]

  const shapes: TLShapePartial[] = []
  const rootId = createShapeId('mindmap_root')

  // Center Root Node
  shapes.push({
    id: rootId as any,
    type: 'geo',
    x: center.x - 110,
    y: center.y - 50,
    props: {
      geo: 'rectangle',
      w: 220,
      h: 100,
      richText: toRichText(`🧠\n${centralTopic.toUpperCase()}`),
      color: 'violet',
      fill: 'semi',
    },
  })

  // Branch nodes radiating outwards
  const radius = 280
  const angleStep = (2 * Math.PI) / branchList.length

  branchList.forEach((bText, i) => {
    const angle = i * angleStep - Math.PI / 2
    const bx = center.x + Math.cos(angle) * radius - 80
    const by = center.y + Math.sin(angle) * radius - 45
    const branchId = createShapeId(`mindmap_branch_${i}`)

    shapes.push({
      id: branchId as any,
      type: 'geo',
      x: bx,
      y: by,
      props: {
        geo: 'rectangle',
        w: 160,
        h: 90,
        richText: toRichText(bText),
        color: ['blue', 'light-green', 'orange', 'light-red', 'yellow'][i % 5] as any,
        fill: 'semi',
      },
    })

    // Connecting Arrow
    shapes.push({
      id: createShapeId(`arrow_branch_${i}`) as any,
      type: 'arrow',
      x: center.x,
      y: center.y,
      props: {
        start: { x: 0, y: 0 },
        end: { x: bx - center.x + 80, y: by - center.y + 45 },
        arrowheadEnd: 'arrow',
      },
    })
  })

  editor.createShapes(shapes as any)
  editor.zoomToFit({ animation: { duration: 300 } })
}

/**
 * Generates a standard 4-quadrant SWOT Matrix
 */
export function generateSwotMatrix(editor: Editor, subject: string) {
  const center = editor.getViewportPageBounds().center
  const shapes: TLShapePartial[] = []

  const frameId = createShapeId('swot_frame')
  shapes.push({
    id: frameId as any,
    type: 'frame',
    x: center.x - 420,
    y: center.y - 320,
    props: {
      w: 840,
      h: 640,
      name: `📊 SWOT Analysis: ${subject}`,
    },
  })

  const quadrants = [
    { title: 'STRENGTHS', color: 'light-green', x: -390, y: -260, text: '• 100% Offline operation\n• Instant zero latency\n• Full data ownership' },
    { title: 'WEAKNESSES', color: 'orange', x: 20, y: -260, text: '• No multi-user live cursors yet\n• Local storage limits' },
    { title: 'OPPORTUNITIES', color: 'light-blue', x: -390, y: 30, text: '• Private enterprise deployment\n• Offline design workshops\n• AGY local AI speed' },
    { title: 'THREATS', color: 'light-red', x: 20, y: 30, text: '• Cloud lock-in features\n• Browser sandbox restrictions' },
  ]

  quadrants.forEach((q, idx) => {
    shapes.push({
      id: createShapeId(`swot_box_${idx}`) as any,
      type: 'geo',
      x: center.x + q.x,
      y: center.y + q.y,
      props: {
        geo: 'rectangle',
        w: 370,
        h: 250,
        richText: toRichText(`${q.title}\n\n${q.text}`),
        color: q.color as any,
        fill: 'semi',
      },
    })
  })

  editor.createShapes(shapes as any)
  editor.zoomToFit({ animation: { duration: 300 } })
}

/**
 * Generates a User Journey Flow
 */
export function generateUserJourney(editor: Editor, persona: string) {
  const center = editor.getViewportPageBounds().center
  const shapes: TLShapePartial[] = []

  const frameId = createShapeId('journey_frame')
  shapes.push({
    id: frameId as any,
    type: 'frame',
    x: center.x - 520,
    y: center.y - 200,
    props: {
      w: 1040,
      h: 360,
      name: `🗺️ User Journey: ${persona}`,
    },
  })

  const stages = [
    { name: '1. Discovery', note: 'Finds Parchment while searching offline Miro alternatives', color: 'light-blue' },
    { name: '2. Import', note: 'Imports existing Miro board seamlessly with 1-click', color: 'yellow' },
    { name: '3. Sketching', note: 'Adds sticky clusters & shapes with zero lag', color: 'light-green' },
    { name: '4. AI Assist', note: 'Asks AGY AI to generate SWOT matrix & flows', color: 'light-violet' },
    { name: '5. Export', note: 'Saves .parchment locally on personal laptop', color: 'orange' },
  ]

  const cardW = 170
  const startX = center.x - 480

  stages.forEach((st, i) => {
    const x = startX + i * (cardW + 35)
    const y = center.y - 120

    shapes.push({
      id: createShapeId(`stage_${i}`) as any,
      type: 'geo',
      x,
      y,
      props: {
        geo: 'rectangle',
        w: cardW,
        h: 50,
        richText: toRichText(st.name),
        color: 'black',
        fill: 'solid',
      },
    })

    shapes.push({
      id: createShapeId(`stage_note_${i}`) as any,
      type: 'note',
      x,
      y: y + 65,
      props: {
        color: st.color as any,
        richText: toRichText(st.note),
        size: 's',
      },
    })

    if (i < stages.length - 1) {
      shapes.push({
        id: createShapeId(`stage_arrow_${i}`) as any,
        type: 'arrow',
        x: x + cardW + 5,
        y: y + 25,
        props: {
          start: { x: 0, y: 0 },
          end: { x: 25, y: 0 },
          arrowheadEnd: 'arrow',
        },
      })
    }
  })

  editor.createShapes(shapes as any)
  editor.zoomToFit({ animation: { duration: 300 } })
}
