import { createShapeId } from 'tldraw'
import { toRichText } from '@tldraw/tlschema'

export type TemplateCategory =
  | 'All'
  | 'Empathize'
  | 'Define'
  | 'Ideate'
  | 'Prototype'
  | 'Test'
  | 'Share'

export const TEMPLATE_CATEGORIES: TemplateCategory[] = [
  'All',
  'Empathize',
  'Define',
  'Ideate',
  'Prototype',
  'Test',
  'Share',
]

export interface TemplateStep {
  step: number
  title: string
  duration?: string
  description: string
}

export interface TemplateMethodology {
  overview: string
  whenToUse: string
  origin?: string
  deliverable?: string
  steps: TemplateStep[]
  tips: string[]
}

export interface DesignerTemplate {
  id: string
  title: string
  category: TemplateCategory
  description: string
  badge?: string
  difficulty?: 'Beginner' | 'Intermediate' | 'Advanced'
  duration?: string
  defaultBoardTitle: string
  thumbnailSvg: string
  methodology?: TemplateMethodology
  generateShapes: (centerX: number, centerY: number) => any[]
}

interface RichLine {
  text: string
  bold?: boolean
  italic?: boolean
}

function buildRichText(lines: RichLine[]): any {
  return {
    type: 'doc',
    content: lines.map((line) =>
      !line.text
        ? { type: 'paragraph' }
        : {
            type: 'paragraph',
            content: [
              {
                type: 'text',
                ...(line.bold && line.italic
                  ? { marks: [{ type: 'bold' }, { type: 'italic' }] }
                  : line.bold
                  ? { marks: [{ type: 'bold' }] }
                  : line.italic
                  ? { marks: [{ type: 'italic' }] }
                  : {}),
                text: line.text,
              },
            ],
          }
    ),
  }
}

function createLineShape(
  id: string,
  x1: number,
  y1: number,
  x2: number,
  y2: number,
  color: any = 'grey',
  dash: 'solid' | 'dashed' = 'solid',
  size: 's' | 'm' = 'm'
) {
  return {
    id: createShapeId(id),
    type: 'line',
    x: x1,
    y: y1,
    props: {
      points: {
        a1: { id: 'a1', index: 'a1' as any, x: 0, y: 0 },
        a2: { id: 'a2', index: 'a2' as any, x: x2 - x1, y: y2 - y1 },
      },
      color,
      dash,
      size,
    },
  }
}

export function sortTemplateShapesByLayer(shapes: any[]): any[] {
  const cleaned = shapes.filter(
    (s) => !(s?.meta?.templateRole === 'sticker' || s?.meta?.sticker)
  )
  const getRank = (s: any) => {
    if (s.type === 'frame') return 0
    const role = s.meta?.templateRole
    if (role === 'zone' || role === 'side-card') return 1
    if (role === 'header-card' || role === 'step-card' || s.type === 'line' || s.type === 'geo') return 2
    if (s.type === 'arrow') return 3
    if (s.type === 'note' || role === 'sticky' || s.type === 'image' || s.type === 'text') return 4
    return 2
  }
  return [...cleaned].sort((a, b) => getRank(a) - getRank(b))
}

function createOpenZone(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  _color: string,
  title: string,
  prompt: string = '',
  _fill: 'none' | 'semi' | 'solid' = 'semi',
  dash: 'solid' | 'dashed' = 'solid',
  geo: 'rectangle' | 'ellipse' = 'rectangle'
) {
  const lines: RichLine[] = [{ text: title, bold: true }]
  if (prompt) {
    lines.push({ text: prompt, italic: true })
  }
  return {
    id: createShapeId(id),
    type: 'geo',
    x,
    y,
    meta: {
      templateRole: 'zone',
      fontFamily: "'Inter', sans-serif",
    },
    props: {
      geo,
      w,
      h,
      color: 'grey',
      fill: 'semi',
      dash,
      size: 's',
      font: 'sans',
      align: 'start',
      verticalAlign: 'start',
      richText: buildRichText(lines),
    },
  }
}

function createHeaderCard(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  _color: string,
  title: string,
  subtitle: string = '',
  _fill: 'none' | 'semi' | 'solid' = 'semi',
  geo: 'rectangle' | 'ellipse' = 'rectangle'
) {
  const lines: RichLine[] = [{ text: title, bold: true }]
  if (subtitle) {
    lines.push({ text: subtitle, italic: true })
  }
  return {
    id: createShapeId(id),
    type: 'geo',
    x,
    y,
    meta: {
      templateRole: 'header-card',
      fontFamily: "'Inter', sans-serif",
    },
    props: {
      geo,
      w,
      h,
      color: 'grey',
      fill: 'semi',
      size: 's',
      font: 'sans',
      align: 'start',
      verticalAlign: 'start',
      richText: buildRichText(lines),
    },
  }
}

function createSuggestedSticky(
  id: string,
  x: number,
  y: number,
  color: string = 'yellow',
  exampleText: string,
  scale: number = 0.62,
  badgeLabel: string = '💡 Suggested'
) {
  return {
    id: createShapeId(id),
    type: 'note',
    x,
    y,
    meta: {
      templateRole: 'sticky',
      fontFamily: "'Inter', sans-serif",
    },
    props: {
      color: color || 'yellow',
      size: 's',
      font: 'sans',
      align: 'start',
      verticalAlign: 'start',
      scale,
      richText: buildRichText([
        { text: badgeLabel, bold: true },
        { text: exampleText },
      ]),
    },
  }
}

const STICKY_PALETTE = new Set([
  'yellow',
  'light-blue',
  'light-violet',
  'light-green',
  'light-red',
  'orange',
  'grey',
  'blue',
  'black',
  'white',
  'red',
  'green',
  'violet',
])

export function createSmileySticker(
  id: string,
  x: number,
  y: number,
  arg4: string,
  arg5: string = '',
  scale: number = 1.0,
  arg7?: string | number,
  arg8?: number
) {
  let emoji = ''
  let label = ''
  let color = 'yellow'
  let rotation = 0

  if (STICKY_PALETTE.has(arg4)) {
    // Called as: (id, x, y, color, emojiAndLabel, scale, rotation)
    color = arg4
    const fullText = (arg5 || '').trim()
    const parts = fullText.split(' ')
    if (parts.length > 1) {
      emoji = parts[0]
      label = parts.slice(1).join(' ')
    } else {
      emoji = fullText
      label = ''
    }
    rotation = typeof arg7 === 'number' ? arg7 : 0
  } else {
    // Called as: (id, x, y, emoji, label, scale, color, rotation)
    emoji = arg4
    label = arg5
    color = typeof arg7 === 'string' ? arg7 : 'yellow'
    rotation = typeof arg8 === 'number' ? arg8 : 0
  }

  return {
    id: createShapeId(id),
    type: 'note',
    x,
    y,
    rotation: (rotation * Math.PI) / 180,
    meta: {
      templateRole: 'sticker',
      sticker: true,
      emoji,
      label,
      scale,
      fontFamily: "'Inter', sans-serif",
    },
    props: {
      color: color || 'yellow',
      size: 's',
      font: 'sans',
      align: 'middle',
      verticalAlign: 'middle',
      scale: 0.42 * scale,
      richText: label
        ? buildRichText([{ text: `${emoji} ${label}`, bold: true }])
        : buildRichText([{ text: emoji, bold: true }]),
    },
  }
}

export function createStepCard(
  id: string,
  x: number,
  y: number,
  w: number,
  h: number,
  stepNum: number,
  title: string,
  desc: string
) {
  return {
    id: createShapeId(id),
    type: 'geo',
    x,
    y,
    meta: {
      templateRole: 'step-card',
      fontFamily: "'Inter', sans-serif",
    },
    props: {
      geo: 'rectangle',
      w,
      h,
      color: 'grey',
      fill: 'semi',
      size: 's',
      font: 'sans',
      align: 'start',
      verticalAlign: 'start',
      richText: buildRichText([
        { text: `Step ${stepNum}: ${title}`, bold: true },
        { text: desc },
      ]),
    },
  }
}

function createBlankSticky(
  id: string,
  x: number,
  y: number,
  color: string = 'yellow',
  placeholder: string = 'Add your note...',
  scale: number = 0.62
) {
  const resolvedColor = color && STICKY_PALETTE.has(color) ? color : 'yellow'
  return {
    id: createShapeId(id),
    type: 'note',
    x,
    y,
    meta: {
      templateRole: 'sticky',
      isPlaceholder: true,
      fontFamily: "'Inter', sans-serif",
    },
    props: {
      color: resolvedColor,
      size: 's',
      font: 'sans',
      align: 'start',
      verticalAlign: 'start',
      scale,
      richText: placeholder
        ? buildRichText([{ text: placeholder, italic: true }])
        : toRichText(''),
    },
  }
}

interface SideInstructionConfig {
  title: string
  metaBadge: string
  overview: string
  steps: [
    { title: string; desc: string },
    { title: string; desc: string },
    { title: string; desc: string },
    { title: string; desc: string }
  ]
  tip: string
  bankColors?: string[]
}

function createSideInstructionPanel(
  prefix: string,
  mainStartX: number,
  mainStartY: number,
  cfg: SideInstructionConfig
): any[] {
  const sideW = 320
  const sideX = mainStartX - sideW - 48
  const shapes: any[] = []

  // Clean, single borderless side instruction card sitting directly on canvas background
  const lines: RichLine[] = [
    { text: cfg.title, bold: true },
    { text: cfg.metaBadge, italic: true },
    { text: '' },
    { text: cfg.overview },
    { text: '' },
    { text: 'HOW TO FACILITATE:', bold: true },
    { text: `1. ${cfg.steps[0].title} — ${cfg.steps[0].desc}` },
    { text: `2. ${cfg.steps[1].title} — ${cfg.steps[1].desc}` },
    { text: `3. ${cfg.steps[2].title} — ${cfg.steps[2].desc}` },
    { text: `4. ${cfg.steps[3].title} — ${cfg.steps[3].desc}` },
    { text: '' },
    { text: `💡 Tip: ${cfg.tip}`, italic: true },
    { text: '' },
    { text: 'Sticky Note Supply (Drag onto canvas):', bold: true },
  ]

  shapes.push({
    id: createShapeId(`${prefix}_side_overview`),
    type: 'geo',
    x: sideX,
    y: mainStartY,
    meta: {
      templateRole: 'side-card',
      fontFamily: "'Inter', sans-serif",
    },
    props: {
      geo: 'rectangle',
      w: sideW,
      h: 560,
      color: 'grey',
      fill: 'none',
      dash: 'solid',
      size: 's',
      font: 'sans',
      align: 'start',
      verticalAlign: 'start',
      richText: buildRichText(lines),
    },
  })

  // 3 Calm, clean draggable sticky notes with palette customized for this template
  const bankColors = cfg.bankColors || ['light-blue', 'yellow', 'light-green']
  bankColors.forEach((colColor, idx) => {
    shapes.push({
      id: createShapeId(`${prefix}_bank_sticky_${idx + 1}`),
      type: 'note',
      x: sideX + 16 + idx * 96,
      y: mainStartY + 580,
      meta: {
        templateRole: 'sticky',
        fontFamily: "'Inter', sans-serif",
      },
      props: {
        color: colColor,
        size: 's',
        font: 'sans',
        align: 'start',
        verticalAlign: 'start',
        scale: 0.44,
        richText: toRichText(''),
      },
    })
  })

  return shapes
}

// =====================================================================
// PHASE 1: EMPATHIZE — Understand your user deeply
// =====================================================================

// 1. User Persona
function createUserPersonaShapes(cx: number, cy: number) {
  const frameW = 1480
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2

  const shapes: any[] = [
    ...createSideInstructionPanel('persona', startX, startY, {
      title: 'User Persona Profile',
      metaBadge: 'Empathize • UX Research • ⏱ 20–40 min',
      overview:
        'Create a research-backed archetype of your target user. Keep suggested sticky notes or replace them with real insights from user interviews.',
      steps: [
        {
          title: 'Define Persona Identity',
          desc: 'Fill in the top-left profile with name, role, context, and a guiding quote.',
        },
        {
          title: 'Map Context & Motivations',
          desc: 'Add stickies for their daily environment, habits, and core drivers.',
        },
        {
          title: 'Capture Goals & Pain Points',
          desc: 'Use the wide right zones to cluster jobs-to-be-done and workflow blockers.',
        },
        {
          title: 'Brainstorm Opportunities',
          desc: 'Translate user frustrations into actionable product opportunities.',
        },
      ],
      tip: 'Base personas on real interview observations rather than assumptions.',
      bankColors: ['light-blue', 'light-green', 'orange'],
    }),
    {
      id: createShapeId('persona_frame'),
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '👤 User Persona Profile' },
    },

    // Left Column (3 stacked open zones: Identity, Demographics, Motivations)
    createOpenZone(
      'persona_card_left',
      startX + 35,
      startY + 55,
      430,
      275,
      'grey',
      '👤 Persona Identity & Quote',
      'Who is this user? Give them a realistic name, role, location, and a 1-sentence mindset quote.'
    ),
    createSuggestedSticky(
      'persona_id_sug',
      startX + 60,
      startY + 150,
      'light-blue',
      'Alex Morgan, 29\nProduct Designer • Remote\n"I need tools that stay out of my way."'
    ),
    createBlankSticky('persona_id_blank', startX + 205, startY + 150, 'light-blue', 'Add persona quote or photo...'),
    createSmileySticker('persona_stk_face', startX + 380, startY + 80, '😎', '', 1.5, 'yellow', 6),

    createOpenZone(
      'persona_demo_box',
      startX + 35,
      startY + 350,
      430,
      285,
      'grey',
      '📌 Demographics & Daily Context',
      'What environment, team size, and technical constraints shape their typical workday?'
    ),
    createSuggestedSticky(
      'persona_demo_sug',
      startX + 60,
      startY + 445,
      'light-violet',
      'Works across 3 client sprints at once; travels frequently with spotty Wi-Fi.'
    ),
    createBlankSticky('persona_demo_blank', startX + 205, startY + 445, 'light-violet', 'Add context note...'),

    createOpenZone(
      'persona_motiv_box',
      startX + 35,
      startY + 655,
      430,
      285,
      'grey',
      '⚡ Core Motivations & Habits',
      'What drives them? Which tools and shortcuts do they rely on every single day?'
    ),
    createSuggestedSticky(
      'persona_motiv_sug',
      startX + 60,
      startY + 750,
      'yellow',
      'Values keyboard-first speed, clean visual hierarchy, and local file ownership.'
    ),
    createBlankSticky('persona_motiv_blank', startX + 205, startY + 750, 'yellow', 'Add habit or driver...'),

    // Right Column: 3 Wide Open Zones (Goals, Frustrations, Opportunities)
    createOpenZone(
      'persona_goals_box',
      startX + 495,
      startY + 55,
      950,
      275,
      'light-green',
      '🎯 Core Goals & Jobs-to-be-Done',
      'What primary outcomes is this user trying to achieve? What does a successful week look like for them?'
    ),
    createSuggestedSticky(
      'persona_goal_sug',
      startX + 520,
      startY + 150,
      'light-green',
      'Run rapid 8-minute ideation sprints with the team without canvas lag.'
    ),
    createBlankSticky('persona_goal_blank1', startX + 665, startY + 150, 'light-green', 'Add user goal...'),
    createBlankSticky('persona_goal_blank2', startX + 810, startY + 150, 'light-green', ''),
    createSmileySticker('persona_stk_goal', startX + 850, startY + 80, '🎯', 'Priority Goal', 1.3, 'light-green', -4),

    createOpenZone(
      'persona_pains_box',
      startX + 495,
      startY + 350,
      950,
      285,
      'light-red',
      '🚧 Frustrations & Pain Points',
      'What slows them down, causes anxiety, or forces clunky workarounds in their existing workflow?'
    ),
    createSuggestedSticky(
      'persona_pain_sug',
      startX + 520,
      startY + 445,
      'light-red',
      'Bloated interfaces and popups breaking creative flow during workshops.'
    ),
    createBlankSticky('persona_pain_blank1', startX + 665, startY + 445, 'light-red', 'Add pain point...'),
    createBlankSticky('persona_pain_blank2', startX + 810, startY + 445, 'light-red', ''),
    createSmileySticker('persona_stk_pain', startX + 850, startY + 375, '⚠️', 'Major Friction', 1.2, 'light-red', 3),

    createOpenZone(
      'persona_opps_box',
      startX + 495,
      startY + 655,
      950,
      285,
      'orange',
      '💡 Design Opportunities & Value Propositions',
      'How might we eliminate their biggest frustrations and unlock effortless value?'
    ),
    createSuggestedSticky(
      'persona_opp_sug',
      startX + 520,
      startY + 750,
      'orange',
      'Provide ready-to-use design thinking boards with plenty of open space.'
    ),
    createBlankSticky('persona_opp_blank1', startX + 665, startY + 750, 'orange', 'Add opportunity...'),
    createBlankSticky('persona_opp_blank2', startX + 810, startY + 750, 'orange', ''),
    createSmileySticker('persona_stk_opp', startX + 850, startY + 680, '🚀', '10x Lever', 1.4, 'orange', -2),
  ]

  return shapes
}

// 2. Empathy Map
function createEmpathyMapShapes(cx: number, cy: number) {
  const frameW = 1520
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2

  const shapes: any[] = [
    ...createSideInstructionPanel('empathy', startX, startY, {
      title: 'Empathy Map',
      metaBadge: 'Empathize • User Centered • ⏱ 15–30 min',
      overview:
        'Unpack what your user Says, Thinks, Does, and Feels around a central persona to expose gaps between their words and actions.',
      steps: [
        {
          title: 'Set the Target User & Scenario',
          desc: 'Name the specific user and context in the center yellow circle.',
        },
        {
          title: 'Fill SAYS & DOES (External)',
          desc: 'Add direct interview quotes in SAYS and observed behaviors in DOES.',
        },
        {
          title: 'Unpack THINKS & FEELS (Internal)',
          desc: 'Capture unspoken doubts, beliefs, anxieties, and moments of delight.',
        },
        {
          title: 'Synthesize Pains & Gains',
          desc: 'Summarize the biggest blockers and desired wins in the bottom bars.',
        },
      ],
      tip: 'Look for contradictions between what users SAY and what they actually DO.',
    }),
    {
      id: createShapeId('empathy_map_frame'),
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '🧠 Empathy Map — Deep User Understanding' },
    },

    // Top-Left: SAYS
    createOpenZone(
      'em_says',
      startX + 35,
      startY + 55,
      645,
      305,
      'light-blue',
      '🗣️ SAYS (Direct Quotes & Statements)',
      'What exact words or phrases did the user say aloud during interviews?'
    ),
    createSuggestedSticky(
      'em_says_sug',
      startX + 60,
      startY + 150,
      'light-blue',
      '"I just want to open a board and start sketching immediately."'
    ),
    createBlankSticky('em_says_blank', startX + 205, startY + 150, 'light-blue', 'Add user quote...'),
    createSmileySticker('emp_stk_says', startX + 540, startY + 80, '🗣️', 'Verbatim', 1.2, 'light-blue', -3),

    // Top-Right: THINKS
    createOpenZone(
      'em_thinks',
      startX + 840,
      startY + 55,
      645,
      305,
      'light-violet',
      '💭 THINKS (Beliefs & Unspoken Thoughts)',
      'What are they thinking privately that they might hesitate to say out loud?'
    ),
    createSuggestedSticky(
      'em_thinks_sug',
      startX + 865,
      startY + 150,
      'light-violet',
      '"Am I going to lose my work if my connection drops?"'
    ),
    createBlankSticky('em_thinks_blank', startX + 1010, startY + 150, 'light-violet', 'Add unspoken thought...'),
    createSmileySticker('emp_stk_thinks', startX + 1340, startY + 80, '🧠', 'Mindset', 1.3, 'light-violet', 4),

    // Center User Avatar Circle
    createHeaderCard(
      'em_center',
      startX + 695,
      startY + 305,
      130,
      130,
      'yellow',
      '👤 USER',
      'Name / Role',
      'solid',
      'ellipse'
    ),
    createSmileySticker('emp_stk_avatar', startX + 740, startY + 285, '😀', '', 1.5, 'yellow', 0),

    // Bottom-Left: DOES
    createOpenZone(
      'em_does',
      startX + 35,
      startY + 380,
      645,
      305,
      'light-green',
      '⚡ DOES (Observed Actions & Behaviors)',
      'What physical actions, habits, or workarounds do you observe them doing?'
    ),
    createSuggestedSticky(
      'em_does_sug',
      startX + 60,
      startY + 475,
      'light-green',
      'Uses keyboard shortcuts heavily and exports PNG snapshots for Slack.'
    ),
    createBlankSticky('em_does_blank', startX + 205, startY + 475, 'light-green', 'Add observed action...'),
    createSmileySticker('emp_stk_does', startX + 540, startY + 405, '🏃', 'Observed', 1.1, 'light-green', 2),

    // Bottom-Right: FEELS
    createOpenZone(
      'em_feels',
      startX + 840,
      startY + 380,
      645,
      305,
      'orange',
      '❤️ FEELS (Emotions, Worries & Joys)',
      'What emotions do they experience? What makes them anxious, frustrated, or relieved?'
    ),
    createSuggestedSticky(
      'em_feels_sug',
      startX + 865,
      startY + 475,
      'orange',
      'Overwhelmed when a template is already cluttered before starting.'
    ),
    createBlankSticky('em_feels_blank', startX + 1010, startY + 475, 'orange', 'Add emotion...'),
    createSmileySticker('emp_stk_feels', startX + 1340, startY + 405, '❤️', 'Emotion', 1.4, 'orange', -4),

    // Bottom Row: PAINS & GAINS
    createOpenZone(
      'em_pains',
      startX + 35,
      startY + 710,
      710,
      235,
      'light-red',
      '🛑 PAINS & OBSTACLES',
      'What are their biggest blockers, fears, and sources of wasted effort?'
    ),
    createSuggestedSticky(
      'em_pains_sug',
      startX + 60,
      startY + 795,
      'light-red',
      'Spending 20 minutes deleting pre-filled text before a workshop.'
    ),
    createBlankSticky('em_pains_blank', startX + 205, startY + 795, 'light-red', 'Add pain...'),
    createSmileySticker('emp_stk_pains', startX + 580, startY + 735, '😤', 'Pain Point', 1.3, 'light-red', 3),

    createOpenZone(
      'em_gains',
      startX + 775,
      startY + 710,
      710,
      235,
      'yellow',
      '🎉 GAINS & ASPIRATIONS',
      'What outcomes, time savings, or wins would make them love the experience?'
    ),
    createSuggestedSticky(
      'em_gains_sug',
      startX + 800,
      startY + 795,
      'yellow',
      'Clean alignment across product, design, and engineering in one session.'
    ),
    createBlankSticky('em_gains_blank', startX + 945, startY + 795, 'yellow', 'Add gain...'),
    createSmileySticker('emp_stk_gains', startX + 1340, startY + 735, '🎉', 'Aha Gain!', 1.6, 'yellow', -5),
  ]

  return shapes
}

// 3. Customer Journey Map
function createJourneyMapShapes(cx: number, cy: number) {
  const frameW = 1660
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2

  const stages = [
    {
      title: 'Stage 1 • Awareness',
      sub: 'First discovers need or product',
      color: 'yellow',
      actionSug: 'Hears about tool from a fellow designer during a critique.',
    },
    {
      title: 'Stage 2 • Consideration',
      sub: 'Evaluates options & fit',
      color: 'orange',
      actionSug: 'Tests speed, offline reliability, and template library.',
    },
    {
      title: 'Stage 3 • Onboarding',
      sub: 'First session & setup',
      color: 'light-green',
      actionSug: 'Starts first board from a clean template in 1 click.',
    },
    {
      title: 'Stage 4 • Core Usage',
      sub: 'Regular workflow & collaboration',
      color: 'light-blue',
      actionSug: 'Runs weekly design sprints and organizes folders.',
    },
    {
      title: 'Stage 5 • Advocacy',
      sub: 'Retention & sharing',
      color: 'light-violet',
      actionSug: 'Exports boards and recommends workflow to team.',
    },
  ]

  const colW = 300
  const gap = 22

  const shapes: any[] = [
    ...createSideInstructionPanel('journey', startX, startY, {
      title: 'Customer Journey Map',
      metaBadge: 'Empathize • Experience Flow • ⏱ 30–45 min',
      overview:
        'Map how a user experiences your product across 5 chronological stages—from first discovery to long-term advocacy.',
      steps: [
        {
          title: 'Review the 5 Journey Stages',
          desc: 'Customize the top stage headers to match your user scenario.',
        },
        {
          title: 'Map User Actions (Row 1)',
          desc: 'Add stickies showing the concrete steps the user takes in each stage.',
        },
        {
          title: 'Identify Touchpoints & Friction (Row 2)',
          desc: 'Log where users interact with your product and where they get stuck.',
        },
        {
          title: 'Brainstorm Opportunities (Row 3)',
          desc: 'Propose improvements to turn pain points into moments of delight.',
        },
      ],
      tip: 'Walk through the journey from the user’s eyes, not your internal org chart.',
    }),
    {
      id: createShapeId('journey_frame'),
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '🗺️ Customer Journey Map — End-to-End Experience' },
    },
  ]

  const stageStickers = [
    { emoji: '💡', label: 'Discover', scale: 1.1, rot: -3 },
    { emoji: '🤔', label: 'Evaluate', scale: 1.2, rot: 3 },
    { emoji: '✨', label: 'Aha!', scale: 1.4, rot: -2 },
    { emoji: '😍', label: 'Loved', scale: 1.3, rot: 4 },
    { emoji: '🚀', label: 'Advocate', scale: 1.6, rot: -5 },
  ]

  stages.forEach((stg, i) => {
    const colX = startX + 35 + i * (colW + gap)

    // Stage Header
    shapes.push(
      createHeaderCard(`jm_stage_${i}`, colX, startY + 55, colW, 64, stg.color, stg.title, stg.sub, 'solid')
    )
    const stk = stageStickers[i]
    shapes.push(
      createSmileySticker(`jm_stk_${i}`, colX + colW - 88, startY + 66, stk.emoji, stk.label, stk.scale, stg.color, stk.rot)
    )

    // Swimlane 1: User Actions (h: 255)
    shapes.push(
      createOpenZone(
        `jm_actions_zone_${i}`,
        colX,
        startY + 135,
        colW,
        255,
        stg.color,
        '🎬 User Actions',
        'What steps do they take here?'
      )
    )
    shapes.push(
      createSuggestedSticky(`jm_user_action_${i}`, colX + 18, startY + 215, stg.color, stg.actionSug, 0.56)
    )
    shapes.push(
      createBlankSticky(`jm_action_blank_${i}`, colX + 148, startY + 215, stg.color, 'Add action...', 0.56)
    )

    // Swimlane 2: Touchpoints & Pains (h: 255)
    shapes.push(
      createOpenZone(
        `jm_pain_${i}`,
        colX,
        startY + 410,
        colW,
        255,
        'light-red',
        '🚧 Touchpoints & Pains',
        'Questions, emotions & blockers?'
      )
    )
    shapes.push(
      createSuggestedSticky(`jm_pain_sug_${i}`, colX + 18, startY + 490, 'light-red', 'Friction: Unclear next step.', 0.54)
    )
    shapes.push(
      createBlankSticky(`jm_pain_blank_${i}`, colX + 148, startY + 490, 'light-red', 'Add friction...', 0.54)
    )

    // Swimlane 3: Opportunities (h: 255)
    shapes.push(
      createOpenZone(
        `jm_opp_${i}`,
        colX,
        startY + 685,
        colW,
        255,
        'light-green',
        '💡 Opportunities',
        'How might we improve this stage?'
      )
    )
    shapes.push(
      createSuggestedSticky(`jm_opp_sug_${i}`, colX + 18, startY + 765, 'light-green', 'Opportunity: 1-click speedup.', 0.54)
    )
    shapes.push(
      createBlankSticky(`jm_opp_blank_${i}`, colX + 148, startY + 765, 'light-green', 'Add opportunity...', 0.54)
    )
  })

  return shapes
}

// 4. Stakeholder Map
function createStakeholderMapShapes(cx: number, cy: number) {
  const frameW = 1480
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2

  const shapes: any[] = [
    ...createSideInstructionPanel('stakeholder', startX, startY, {
      title: 'Stakeholder Map',
      metaBadge: 'Empathize • Ecosystem • ⏱ 20–30 min',
      overview:
        'Visualize everyone who influences or is impacted by your project across 3 concentric rings of proximity.',
      steps: [
        {
          title: 'Brainstorm All Stakeholders',
          desc: 'Write roles, teams, and external groups on sticky notes.',
        },
        {
          title: 'Place in Concentric Rings',
          desc: 'Put daily owners in Core, collaborators in Direct, and indirect roles in Outer.',
        },
        {
          title: 'Plan Communication Cadence',
          desc: 'Use the top-right zone to define how and when to align with key people.',
        },
        {
          title: 'Flag Key Concerns Early',
          desc: 'Note potential objections or compliance hurdles in the bottom-right zone.',
        },
      ],
      tip: 'Color-code stickies by department or influence level to spot blind spots.',
    }),
    {
      id: createShapeId('stakeholder_frame'),
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '🎯 Stakeholder Map — Influence & Alignment Ecosystem' },
    },

    // Left Zone Container for Concentric Rings
    createOpenZone(
      'stk_rings_container',
      startX + 35,
      startY + 55,
      860,
      885,
      'grey',
      '🌐 Stakeholder Influence Rings',
      'Place sticky notes inside the Inner (Core Team), Middle (Direct Partners), or Outer (External / Indirect) rings.',
      'none'
    ),

    // Outer Circle: External / Indirect
    {
      id: createShapeId('stk_outer'),
      type: 'geo',
      x: startX + 85,
      y: startY + 135,
      props: {
        geo: 'ellipse',
        w: 760,
        h: 760,
        color: 'light-blue',
        fill: 'semi',
        dash: 'dashed',
        richText: toRichText(''),
      },
    },
    // Middle Circle: Direct Partners
    {
      id: createShapeId('stk_mid'),
      type: 'geo',
      x: startX + 215,
      y: startY + 265,
      props: {
        geo: 'ellipse',
        w: 500,
        h: 500,
        color: 'light-green',
        fill: 'semi',
        dash: 'dashed',
        richText: toRichText(''),
      },
    },
    // Inner Circle: Core Team
    createHeaderCard(
      'stk_inner',
      startX + 345,
      startY + 395,
      240,
      240,
      'yellow',
      '⭐ CORE TEAM',
      'Daily owners & primary users',
      'solid',
      'ellipse'
    ),

    // Sample & Blank Stickies in Rings
    createSuggestedSticky(
      'stk_ext_note',
      startX + 185,
      startY + 185,
      'light-blue',
      '🌐 External Ring:\nExecutive Sponsors, Legal & End Users',
      0.58
    ),
    createBlankSticky('stk_ext_blank', startX + 610, startY + 185, 'light-blue', 'Add external role...', 0.58),

    createSuggestedSticky(
      'stk_partner_note',
      startX + 260,
      startY + 320,
      'light-green',
      '🤝 Direct Partners:\nDesign Systems, QA & Researchers',
      0.58
    ),
    createBlankSticky('stk_mid_blank', startX + 540, startY + 320, 'light-green', 'Add partner role...', 0.58),

    createBlankSticky('stk_core_blank', startX + 410, startY + 495, 'yellow', 'Add core member...', 0.55),
    createSmileySticker('stk_stk_core', startX + 415, startY + 415, '👑', 'Deciders', 1.4, 'orange', -3),
    createSmileySticker('stk_stk_allies', startX + 660, startY + 280, '🤝', 'Key Allies', 1.2, 'light-green', 4),

    // Right Column: 2 Open Action Zones
    createOpenZone(
      'stk_comm_plan',
      startX + 920,
      startY + 55,
      525,
      430,
      'light-green',
      '📣 Alignment & Communication Cadence',
      'Who needs weekly sprint demos vs milestone sign-offs? How will we keep them informed?'
    ),
    createSuggestedSticky(
      'stk_comm_sug',
      startX + 945,
      startY + 150,
      'light-green',
      'Bi-weekly 15-min prototype walkthrough with Product & Eng leads.'
    ),
    createBlankSticky('stk_comm_blank', startX + 1090, startY + 150, 'light-green', 'Add cadence note...'),

    createOpenZone(
      'stk_risks_zone',
      startX + 920,
      startY + 510,
      525,
      430,
      'light-red',
      '⚠️ Stakeholder Concerns & Expectations',
      'What questions, constraints, or risks do we need to address for key decision makers?'
    ),
    createSuggestedSticky(
      'stk_risk_sug',
      startX + 945,
      startY + 605,
      'light-red',
      'Security team requires 100% local data storage with no third-party tracking.'
    ),
    createBlankSticky('stk_risk_blank', startX + 1090, startY + 605, 'light-red', 'Add concern...'),
    createSmileySticker('stk_stk_risk', startX + 1330, startY + 540, '⚠️', 'Need Buy-in', 1.3, 'light-red', -4),
  ]

  return shapes
}

// 5. Interview Planner
function createInterviewPlannerShapes(cx: number, cy: number) {
  const frameW = 1560
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2
  const colW = 355
  const gap = 22

  const cols = [
    {
      title: '1. Participant & Context',
      sub: 'Who are we speaking with & what is their setup?',
      color: 'light-blue',
      example: 'Role: Product Designer\nExperience: 4 yrs\nCurrent tools: Figma, Miro',
      placeholder: 'Add participant detail...',
    },
    {
      title: '2. Warm-Up & Rapport',
      sub: 'Easy context questions to start the conversation naturally.',
      color: 'light-green',
      example: '"Walk me through what a typical Monday morning looks like for you."',
      placeholder: 'Add warm-up question...',
    },
    {
      title: '3. Deep-Dive Prompts',
      sub: 'Open-ended "Tell me about the last time..." behavior questions.',
      color: 'yellow',
      example: '"Tell me about the last time a tool slowed down your workshop."',
      placeholder: 'Add core question...',
    },
    {
      title: '4. Live Quotes & Surprises',
      sub: 'Verbatim quotes, unexpected workarounds, and key takeaways.',
      color: 'orange',
      example: '"I always clear out pre-filled template text before sharing with clients."',
      placeholder: 'Capture live quote...',
    },
  ]

  const shapes: any[] = [
    ...createSideInstructionPanel('interview', startX, startY, {
      title: 'Interview Planner',
      metaBadge: 'Empathize • Field Research • ⏱ 20–30 min',
      overview:
        'Plan structured user interviews and capture live notes in one place. Keep questions open-ended and focused on past behavior.',
      steps: [
        {
          title: 'Log Participant Context',
          desc: 'Note background details and research goals in Column 1.',
        },
        {
          title: 'Prepare Open-Ended Prompts',
          desc: 'Draft warm-up and deep-dive questions in Columns 2 and 3.',
        },
        {
          title: 'Capture Verbatim Quotes Live',
          desc: 'During the call, drop one observation or quote per sticky in Column 4.',
        },
        {
          title: 'Highlight Top 3 Insights',
          desc: 'Star or color-code the most surprising takeaways right after the session.',
        },
      ],
      tip: 'Ask "Show me how you currently do X" instead of "Would you use feature Y?"',
    }),
    {
      id: createShapeId('interview_planner_frame'),
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '🎙️ Interview Planner — User Research Guide & Live Notes' },
    },
  ]

  const ipStickers = [
    { emoji: '👥', label: 'Participant', scale: 1.1, rot: -2 },
    { emoji: '☕', label: 'Rapport', scale: 1.2, rot: 3 },
    { emoji: '❓', label: 'Deep Dive', scale: 1.4, rot: -4 },
    { emoji: '🎙️', label: 'Verbatim', scale: 1.5, rot: 4 },
  ]

  cols.forEach((c, idx) => {
    const x = startX + 35 + idx * (colW + gap)

    shapes.push(
      createOpenZone(`ip_col_${idx}`, x, startY + 55, colW, 885, c.color, c.title, c.sub)
    )
    const stk = ipStickers[idx]
    shapes.push(
      createSmileySticker(`ip_stk_${idx}`, x + colW - 88, startY + 68, stk.emoji, stk.label, stk.scale, c.color, stk.rot)
    )
    shapes.push(
      createSuggestedSticky(`ip_sticky_${idx}_0`, x + 22, startY + 155, c.color, c.example, 0.62)
    )
    shapes.push(
      createBlankSticky(`ip_sticky_${idx}_1`, x + 165, startY + 155, c.color, c.placeholder, 0.62)
    )
    shapes.push(
      createBlankSticky(`ip_sticky_${idx}_2`, x + 22, startY + 295, c.color, '', 0.62)
    )
  })

  return shapes
}

// =====================================================================
// PHASE 2: DEFINE — Say exactly what you're solving
// =====================================================================

// Double Diamond Design Process (British Design Council / Mural Framework)
function createDoubleDiamondShapes(cx: number, cy: number) {
  const frameId = createShapeId('dd_frame')
  const totalW = 1580
  const totalH = 980
  const startX = cx - totalW / 2 + 160
  const startY = cy - totalH / 2

  const shapes: any[] = [
    ...createSideInstructionPanel('dd', startX, startY, {
      title: 'Double Diamond Process',
      metaBadge: 'Define • Design Council • ⏱ 30–60 min',
      overview:
        'Navigate the Problem Space (Diamond 1: Discover & Define) and Solution Space (Diamond 2: Develop & Deliver) by alternating between diverging and converging.',
      steps: [
        {
          title: 'Discover (Diverge Wide)',
          desc: 'Gather raw user research, field observations, and market insights in Diamond 1.',
        },
        {
          title: 'Define (Converge on Brief)',
          desc: 'Cluster findings to lock in a single clear Problem Definition at the center.',
        },
        {
          title: 'Develop (Diverge on Concepts)',
          desc: 'Explore multiple distinct concepts and low-fi prototypes in Diamond 2.',
        },
        {
          title: 'Deliver (Converge & Ship)',
          desc: 'Test with users, refine the winning concept, and finalize delivery.',
        },
      ],
      tip: 'Fall in love with the problem in Diamond 1 before jumping to solutions in Diamond 2.',
      bankColors: ['light-violet', 'light-blue', 'light-green', 'orange'],
    }),
    {
      id: frameId,
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: totalW, h: totalH, name: '💎 Double Diamond Design Process' },
    },
  ]

  // Top 4 Header Stage Columns (Discover, Define, Develop, Deliver)
  const headerColW = 360
  const headerGap = 22
  const headerH = 115
  const headerY = startY + 45

  const stageHeaders = [
    {
      id: 'dd_hdr_discover',
      title: '1. Discover  •  ◀ Diverge (Go wide)',
      desc: 'Explore the problem through user research and field inquiry.',
      color: 'light-violet',
    },
    {
      id: 'dd_hdr_define',
      title: '2. Define  •  Converge (Focus in) ▶',
      desc: 'Synthesize insights to frame a focused problem definition brief.',
      color: 'light-blue',
    },
    {
      id: 'dd_hdr_develop',
      title: '3. Develop  •  ◀ Diverge (Go wide)',
      desc: 'Ideate and prototype multiple distinct solution concepts.',
      color: 'light-green',
    },
    {
      id: 'dd_hdr_deliver',
      title: '4. Deliver  •  Converge (Focus in) ▶',
      desc: 'Validate, refine, and ship the strongest solution.',
      color: 'orange',
    },
  ]

  stageHeaders.forEach((stg, idx) => {
    const colX = startX + 35 + idx * (headerColW + headerGap)
    shapes.push(
      createHeaderCard(stg.id, colX, headerY, headerColW, headerH, stg.color, stg.title, stg.desc, 'semi')
    )
  })

  // Diamond Geometry Constants
  const topY = startY + 195
  const botY = startY + 900
  const midY = (topY + botY) / 2

  // Left Milestone: Problem
  shapes.push(
    createHeaderCard(
      'dd_anchor_problem',
      startX + 25,
      midY - 50,
      140,
      100,
      'grey',
      'Problem',
      'Initial trigger or hypothesis',
      'solid'
    )
  )

  // Center Milestone: Problem definition
  shapes.push(
    createHeaderCard(
      'dd_anchor_brief',
      startX + 720,
      midY - 50,
      140,
      100,
      'grey',
      'Problem Brief',
      'Focused HMW statement',
      'solid'
    )
  )

  // Right Milestone: Solution
  shapes.push(
    createHeaderCard(
      'dd_anchor_solution',
      startX + 1415,
      midY - 50,
      140,
      100,
      'grey',
      'Solution',
      'Validated output',
      'solid'
    )
  )

  // Diamond 1 (Discover & Define)
  shapes.push(createLineShape('dd_d1_top_left', startX + 165, midY, startX + 440, topY, 'grey', 'solid', 'm'))
  shapes.push(createLineShape('dd_d1_top_right', startX + 440, topY, startX + 720, midY, 'grey', 'solid', 'm'))
  shapes.push(createLineShape('dd_d1_bot_left', startX + 165, midY, startX + 440, botY, 'grey', 'solid', 'm'))
  shapes.push(createLineShape('dd_d1_bot_right', startX + 440, botY, startX + 720, midY, 'grey', 'solid', 'm'))
  shapes.push(createLineShape('dd_d1_spine', startX + 440, topY, startX + 440, botY, 'grey', 'dashed', 's'))

  // Center divider between Problem Space and Solution Space
  shapes.push(createLineShape('dd_mid_divider', startX + 790, headerY + headerH + 10, startX + 790, botY, 'grey', 'solid', 'm'))

  // Diamond 2 (Develop & Deliver)
  shapes.push(createLineShape('dd_d2_top_left', startX + 860, midY, startX + 1140, topY, 'grey', 'solid', 'm'))
  shapes.push(createLineShape('dd_d2_top_right', startX + 1140, topY, startX + 1415, midY, 'grey', 'solid', 'm'))
  shapes.push(createLineShape('dd_d2_bot_left', startX + 860, midY, startX + 1140, botY, 'grey', 'solid', 'm'))
  shapes.push(createLineShape('dd_d2_bot_right', startX + 1140, botY, startX + 1415, midY, 'grey', 'solid', 'm'))
  shapes.push(createLineShape('dd_d2_spine', startX + 1140, topY, startX + 1140, botY, 'grey', 'dashed', 's'))

  // Compact Starter Stickies inside the wide-open diamonds
  shapes.push(
    createSuggestedSticky('dd_sticky_d1_1', startX + 260, midY - 120, 'light-violet', 'User Interviews', 0.52)
  )
  shapes.push(
    createBlankSticky('dd_sticky_d1_2', startX + 260, midY + 10, 'light-violet', 'Add research note...', 0.52)
  )
  shapes.push(
    createBlankSticky('dd_sticky_d1_3', startX + 355, midY - 55, 'light-violet', '', 0.52)
  )

  shapes.push(
    createSuggestedSticky('dd_sticky_define', startX + 485, midY - 55, 'light-blue', 'Key Insight:\nCore user bottleneck', 0.52)
  )
  shapes.push(
    createBlankSticky('dd_sticky_define_blank', startX + 595, midY - 55, 'light-blue', 'Add theme...', 0.52)
  )

  shapes.push(
    createSuggestedSticky('dd_sticky_dev_1', startX + 960, midY - 110, 'light-green', 'Concept A:\nExploration sketch', 0.52)
  )
  shapes.push(
    createBlankSticky('dd_sticky_dev_2', startX + 960, midY + 15, 'light-green', 'Add concept...', 0.52)
  )

  shapes.push(
    createSuggestedSticky('dd_sticky_deliver', startX + 1185, midY - 55, 'orange', 'Usability Test:\nValidated flow', 0.52)
  )
  shapes.push(
    createBlankSticky('dd_sticky_deliver_blank', startX + 1295, midY - 55, 'orange', 'Add test result...', 0.52)
  )

  // Stickers & Smileys at varied scales
  shapes.push(createSmileySticker('dd_stk_disc', startX + 380, midY - 150, 'light-violet', '🔍 Discover', 1.25, -4))
  shapes.push(createSmileySticker('dd_stk_def', startX + 640, midY - 150, 'light-blue', '🎯 Problem Brief', 1.4, 3))
  shapes.push(createSmileySticker('dd_stk_dev', startX + 1070, midY - 150, 'light-green', '💡 Idea Lab', 1.3, -3))
  shapes.push(createSmileySticker('dd_stk_del', startX + 1330, midY - 150, 'orange', '🚀 Validated!', 1.5, 4))

  // Attribution note at the bottom
  shapes.push(
    createHeaderCard(
      'dd_attribution',
      startX + 1020,
      botY + 18,
      525,
      42,
      'grey',
      'Double Diamond Framework',
      '© British Design Council (CC BY-SA 4.0)',
      'none'
    )
  )

  return shapes
}

// 6. Affinity Diagram
function createAffinityDiagramShapes(cx: number, cy: number) {
  const frameW = 1560
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2
  const cardW = 355
  const gap = 22

  const clusters = [
    {
      title: '🧩 Theme Cluster 1',
      prompt: 'Double-click to rename this theme once a pattern emerges.',
      color: 'light-green',
      example: 'Users want instant startup with zero loading screens.',
    },
    {
      title: '🧩 Theme Cluster 2',
      prompt: 'Group related observations, quotes, and pain points here.',
      color: 'light-violet',
      example: 'Templates need open space so teams can add their own work.',
    },
    {
      title: '🧩 Theme Cluster 3',
      prompt: 'Group related observations, quotes, and pain points here.',
      color: 'light-blue',
      example: 'Local file backups build trust when working on client projects.',
    },
    {
      title: '🧩 Theme Cluster 4',
      prompt: 'Group related observations, quotes, and pain points here.',
      color: 'orange',
      example: 'Side-by-step instructions help onboard new workshop participants.',
    },
  ]

  const shapes: any[] = [
    ...createSideInstructionPanel('affinity', startX, startY, {
      title: 'Affinity Diagram',
      metaBadge: 'Define • Pattern Synthesis • ⏱ 20–40 min',
      overview:
        'Turn dozens of raw research notes, interview quotes, or brainstormed ideas into clear thematic clusters.',
      steps: [
        {
          title: 'Dump Raw Notes in the Inbox',
          desc: 'Place unsorted observations and quotes in the top parking lot.',
        },
        {
          title: 'Silently Sort by Similarity',
          desc: 'Drag related sticky notes together into the 4 theme columns below.',
        },
        {
          title: 'Name Each Emerging Theme',
          desc: 'Double-click each column header to give the cluster a clear title.',
        },
        {
          title: 'Vote on Priority Insights',
          desc: 'Identify which theme cluster represents the highest-leverage opportunity.',
        },
      ],
      tip: 'Do the initial sorting silently so everyone participates equally.',
      bankColors: ['yellow', 'light-green', 'light-violet', 'light-blue', 'orange'],
    }),
    {
      id: createShapeId('affinity_frame'),
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '🧩 Affinity Diagram — Research Synthesis & Clustering' },
    },

    // Top Unsorted Inbox Zone
    createOpenZone(
      'aff_inbox_zone',
      startX + 35,
      startY + 55,
      1490,
      200,
      'grey',
      '📥 Unsorted Observations Parking Lot',
      'Drop raw interview notes and observations here first, then drag them down into the theme columns below.'
    ),
    createBlankSticky('aff_inbox_1', startX + 760, startY + 100, 'yellow', 'Fast shortcuts...', 0.58),
    createBlankSticky('aff_inbox_2', startX + 900, startY + 100, 'light-violet', 'Dark mode default...', 0.58),
    createBlankSticky('aff_inbox_3', startX + 1040, startY + 100, 'light-blue', 'Zero signup wall...', 0.58),

    // Stickers for Inbox and Clusters
    createSmileySticker('aff_stk_inbox', startX + 1240, startY + 95, 'yellow', '📥 Unsorted Notes', 1.25, -2),
    createSmileySticker('aff_stk_top_theme', startX + 225, startY + 300, 'light-green', '🔥 Top Theme', 1.45, -4),
    createSmileySticker('aff_stk_hot_pattern', startX + 600, startY + 300, 'light-violet', '✨ Key Pattern', 1.35, 3),
    createSmileySticker('aff_stk_insight', startX + 980, startY + 300, 'light-blue', '🧠 Core Insight', 1.3, -3),
    createSmileySticker('aff_stk_delight', startX + 1355, startY + 300, 'orange', '😍 High Value', 1.5, 4),
  ]

  clusters.forEach((c, i) => {
    const x = startX + 35 + i * (cardW + gap)
    shapes.push(
      createOpenZone(`aff_head_${i}`, x, startY + 280, cardW, 660, c.color, c.title, c.prompt)
    )
    shapes.push(
      createSuggestedSticky(`aff_n_${i}_0`, x + 22, startY + 380, c.color, c.example, 0.62)
    )
    shapes.push(
      createBlankSticky(`aff_n_${i}_1`, x + 165, startY + 380, c.color, 'Add note...', 0.62)
    )
    shapes.push(
      createBlankSticky(`aff_n_${i}_2`, x + 22, startY + 520, c.color, '', 0.62)
    )
  })

  return shapes
}

// 7. Five Whys
function createFiveWhysShapes(cx: number, cy: number) {
  const frameW = 1480
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2

  const shapes: any[] = [
    ...createSideInstructionPanel('fivewhys', startX, startY, {
      title: 'Five Whys Root Cause',
      metaBadge: 'Define • Problem Framing • ⏱ 10–20 min',
      overview:
        'Drill past surface-level symptoms by asking "Why?" five consecutive times until you uncover the systemic root cause.',
      steps: [
        {
          title: 'Define the Surface Problem',
          desc: 'Write the specific, observable failure in the top red banner.',
        },
        {
          title: 'Ask Why 5 Times Sequentially',
          desc: 'In each row, ask why the previous answer happened and add stickies.',
        },
        {
          title: 'Look for Systemic Causes',
          desc: 'Avoid blaming individuals—ask why the process allowed the issue.',
        },
        {
          title: 'Define the Countermeasure',
          desc: 'Write a concrete preventative action in the bottom blue zone.',
        },
      ],
      tip: 'If there are multiple contributing causes at any level, place multiple stickies across that row.',
      bankColors: ['light-red', 'orange', 'yellow', 'light-violet', 'light-green', 'light-blue'],
    }),
    {
      id: createShapeId('five_whys_frame'),
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '🔍 Five Whys — Root Cause Analysis' },
    },

    // Top Problem Statement Zone
    createOpenZone(
      'fw_problem',
      startX + 35,
      startY + 55,
      1410,
      130,
      'light-red',
      '🚨 Initial Problem Statement (Observable Symptom)',
      'What specific bug, drop-off, or workflow failure occurred? State the objective facts.'
    ),
    createSuggestedSticky(
      'fw_prob_sug',
      startX + 820,
      startY + 68,
      'light-red',
      'Participants stop adding ideas 5 minutes into the workshop.',
      0.52
    ),
    createBlankSticky('fw_prob_blank', startX + 950, startY + 68, 'light-red', 'Define problem...', 0.52),

    // Stickers for Problem, Intermediate Why, Root Cause & Fix
    createSmileySticker('fw_stk_alert', startX + 1150, startY + 75, 'light-red', '🚨 Symptom', 1.35, -3),
    createSmileySticker('fw_stk_dig', startX + 1150, startY + 420, 'light-violet', '⛏️ Dig Deeper', 1.25, 4),
    createSmileySticker('fw_stk_root', startX + 1150, startY + 650, 'light-green', '💡 ROOT CAUSE!', 1.6, -4),
    createSmileySticker('fw_stk_action', startX + 1070, startY + 815, 'light-blue', '🎯 Fix Deployed', 1.35, 3),
  ]

  const whys = [
    {
      title: '1️⃣ Why #1 — Immediate Cause',
      prompt: 'Why did the observable problem above happen?',
      sug: 'The template boxes were already filled with large pre-written text.',
      color: 'orange',
    },
    {
      title: '2️⃣ Why #2 — Deeper Layer',
      prompt: 'Why did Cause #1 happen?',
      sug: 'There was no empty canvas space left inside the zones for sticky notes.',
      color: 'yellow',
    },
    {
      title: '3️⃣ Why #3 — Process Layer',
      prompt: 'Why did Cause #2 happen?',
      sug: 'Instructions, examples, and workspace containers were mixed together.',
      color: 'light-violet',
    },
    {
      title: '4️⃣ Why #4 — Structural Layer',
      prompt: 'Why did Cause #3 happen?',
      sug: 'Templates were designed like static slides instead of open workbenches.',
      color: 'light-blue',
    },
    {
      title: '5️⃣ Why #5 — Systemic Root Cause',
      prompt: 'What is the fundamental root cause at the bottom of the chain?',
      sug: 'Instructions belong on a side board while zones stay 85% open.',
      color: 'light-green',
    },
  ]

  whys.forEach((w, i) => {
    const rowY = startY + 200 + i * 112
    shapes.push(
      createOpenZone(`fw_step_${i}`, startX + 35, rowY, 1410, 100, w.color, w.title, w.prompt)
    )
    shapes.push(
      createSuggestedSticky(`fw_sug_${i}`, startX + 760, rowY + 8, w.color, w.sug, 0.44)
    )
    shapes.push(
      createBlankSticky(`fw_blank1_${i}`, startX + 870, rowY + 8, w.color, 'Add cause...', 0.44)
    )
    shapes.push(
      createBlankSticky(`fw_blank2_${i}`, startX + 980, rowY + 8, w.color, '', 0.44)
    )
  })

  // Bottom Countermeasure Zone
  shapes.push(
    createOpenZone(
      'fw_solution',
      startX + 35,
      startY + 775,
      1410,
      165,
      'light-blue',
      '✅ Root Cause Countermeasure & Action Plan',
      'What concrete design, process, or engineering change will permanently eliminate the 5th Why?'
    )
  )
  shapes.push(
    createBlankSticky('fw_sol_blank1', startX + 760, startY + 805, 'light-blue', 'Action item 1...', 0.56)
  )
  shapes.push(
    createBlankSticky('fw_sol_blank2', startX + 895, startY + 805, 'light-blue', 'Owner & due date...', 0.56)
  )

  return shapes
}

// 8. Fishbone Diagram (Ishikawa)
function createFishboneShapes(cx: number, cy: number) {
  const frameW = 1580
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2

  const shapes: any[] = [
    ...createSideInstructionPanel('fishbone', startX, startY, {
      title: 'Fishbone (Ishikawa)',
      metaBadge: 'Define • Cause & Effect • ⏱ 15–30 min',
      overview:
        'Analyze all contributing factors behind a complex problem across 6 systemic categories: People, Process, Tools, Environment, Measurement, and Policies.',
      steps: [
        {
          title: 'Write the Core Effect (Fish Head)',
          desc: 'Define the problem statement inside the right-hand red box.',
        },
        {
          title: 'Brainstorm Across 6 Categories',
          desc: 'Add sticky notes inside each of the 6 category zones.',
        },
        {
          title: 'Ask "Why does this happen?"',
          desc: 'Add sub-causes inside each category box to dig deeper.',
        },
        {
          title: 'Circle the Top 3 Root Causes',
          desc: 'Vote on the highest-impact causes to tackle first.',
        },
      ],
      tip: 'Use the 6 categories to force your team to look beyond purely technical causes.',
      bankColors: ['light-red', 'light-blue', 'light-green', 'orange', 'yellow', 'light-violet'],
    }),
    {
      id: createShapeId('fishbone_frame'),
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '🐟 Fishbone (Ishikawa) Diagram — Cause & Effect Analysis' },
    },

    // Central Spine Arrow
    {
      id: createShapeId('fb_spine'),
      type: 'arrow',
      x: startX + 45,
      y: startY + 495,
      props: {
        start: { x: 0, y: 0 },
        end: { x: 1150, y: 0 },
        color: 'grey',
        size: 'l',
      },
    },

    // Fish Head (Problem Statement Zone on the Right)
    createOpenZone(
      'fb_head',
      startX + 1215,
      startY + 355,
      330,
      280,
      'light-red',
      '🚨 PROBLEM EFFECT',
      'What primary issue or bottleneck are we diagnosing?'
    ),
    createSuggestedSticky(
      'fb_head_sug',
      startX + 1240,
      startY + 465,
      'light-red',
      'Design-to-dev handoff takes 3x longer than planned.',
      0.58
    ),
    createBlankSticky('fb_head_blank', startX + 1375, startY + 465, 'light-red', 'Define effect...', 0.58),

    // Stickers for Fish Head and Key Ribs
    createSmileySticker('fb_stk_head', startX + 1380, startY + 375, 'light-red', '🎯 Target Defect', 1.45, 3),
    createSmileySticker('fb_stk_peop', startX + 280, startY + 80, 'light-blue', '👥 Team Gap', 1.2, -4),
    createSmileySticker('fb_stk_proc', startX + 670, startY + 80, 'light-green', '⚙️ Bottleneck', 1.35, 2),
    createSmileySticker('fb_stk_tools', startX + 1060, startY + 80, 'orange', '🛠️ Tool Friction', 1.25, -3),
    createSmileySticker('fb_stk_root', startX + 670, startY + 570, 'light-violet', '🔍 Crucial Factor', 1.5, 4),
  ]

  const topCategories = [
    { id: 'people', title: '👥 PEOPLE & ROLES', prompt: 'Skills, communication, handoffs?', color: 'light-blue', sug: 'Late engineering involvement' },
    { id: 'process', title: '⚙️ PROCESS & WORKFLOW', prompt: 'Approvals, rituals, bottlenecks?', color: 'light-green', sug: 'No clear design freeze checklist' },
    { id: 'tools', title: '🛠️ TOOLS & TECH', prompt: 'Software gaps, performance, exports?', color: 'orange', sug: 'Scattered specs across 4 tools' },
  ]

  const botCategories = [
    { id: 'env', title: '🌍 ENVIRONMENT & CONTEXT', prompt: 'Timezones, distractions, workload?', color: 'yellow', sug: 'High context switching across sprints' },
    { id: 'meas', title: '📏 MEASUREMENT & KPIS', prompt: 'Missing metrics, unclear acceptance?', color: 'light-violet', sug: 'Subjective UI review criteria' },
    { id: 'pol', title: '📜 POLICIES & CONSTRAINTS', prompt: 'Compliance, budget, legacy rules?', color: 'grey', sug: 'Rigid sign-off hierarchy' },
  ]

  const zoneW = 365
  const zoneH = 390
  const gapX = 28

  topCategories.forEach((cat, idx) => {
    const x = startX + 35 + idx * (zoneW + gapX)
    const y = startY + 55
    shapes.push(createOpenZone(`fb_rib_${cat.id}`, x, y, zoneW, zoneH, cat.color, cat.title, cat.prompt))
    shapes.push(createSuggestedSticky(`fb_n_${cat.id}`, x + 20, y + 100, cat.color, cat.sug, 0.58))
    shapes.push(createBlankSticky(`fb_b_${cat.id}`, x + 150, y + 100, cat.color, 'Add cause...', 0.58))
    shapes.push(createLineShape(`fb_line_top_${idx}`, x + zoneW / 2, y + zoneH, x + zoneW / 2 + 40, startY + 495, 'grey', 'dashed', 's'))
  })

  botCategories.forEach((cat, idx) => {
    const x = startX + 35 + idx * (zoneW + gapX)
    const y = startY + 545
    shapes.push(createOpenZone(`fb_rib_${cat.id}`, x, y, zoneW, zoneH, cat.color, cat.title, cat.prompt))
    shapes.push(createSuggestedSticky(`fb_n_${cat.id}`, x + 20, y + 100, cat.color, cat.sug, 0.58))
    shapes.push(createBlankSticky(`fb_b_${cat.id}`, x + 150, y + 100, cat.color, 'Add cause...', 0.58))
    shapes.push(createLineShape(`fb_line_bot_${idx}`, x + zoneW / 2, y, x + zoneW / 2 + 40, startY + 495, 'grey', 'dashed', 's'))
  })

  return shapes
}

// 9. SWOT Analysis
function createSwotShapes(cx: number, cy: number) {
  const frameW = 1480
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2
  const boxW = 690
  const boxH = 430

  const shapes: any[] = [
    ...createSideInstructionPanel('swot', startX, startY, {
      title: 'SWOT Analysis Matrix',
      metaBadge: 'Define • Strategic Analysis • ⏱ 15–30 min',
      overview:
        'Evaluate your product, feature, or organization across internal Strengths & Weaknesses and external Opportunities & Threats.',
      steps: [
        {
          title: 'Map Internal Factors (Top Row)',
          desc: 'List what you control today: core Strengths and current Weaknesses.',
        },
        {
          title: 'Map External Factors (Bottom Row)',
          desc: 'Capture market shifts, user trends (Opportunities), and competitive Risks (Threats).',
        },
        {
          title: 'Cross-Match Quadrants',
          desc: 'Ask: How can we use our Strengths to capture Opportunities and defend against Threats?',
        },
        {
          title: 'Prioritize Top 3 Strategic Moves',
          desc: 'Highlight the most actionable takeaways for your roadmap.',
        },
      ],
      tip: 'Be brutally honest in Weaknesses—specific truths lead to the strongest strategies.',
      bankColors: ['light-green', 'light-red', 'light-blue', 'orange'],
    }),
    {
      id: createShapeId('swot_frame'),
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '📊 SWOT Analysis — Strategic Position Matrix' },
    },

    // Strengths (Top-Left)
    createOpenZone(
      'swot_s',
      startX + 35,
      startY + 55,
      boxW,
      boxH,
      'light-green',
      '💪 STRENGTHS (Internal • Helpful)',
      'What do we do exceptionally well? What unique advantages or capabilities do we have?'
    ),
    createSuggestedSticky('swot_s_sug', startX + 60, startY + 150, 'light-green', 'Instant local-first performance with zero latency.'),
    createBlankSticky('swot_s_b1', startX + 205, startY + 150, 'light-green', 'Add strength...'),
    createBlankSticky('swot_s_b2', startX + 350, startY + 150, 'light-green', ''),

    // Weaknesses (Top-Right)
    createOpenZone(
      'swot_w',
      startX + 755,
      startY + 55,
      boxW,
      boxH,
      'light-red',
      '⚠️ WEAKNESSES (Internal • Harmful)',
      'Where could we improve? What resource gaps, limitations, or friction points exist today?'
    ),
    createSuggestedSticky('swot_w_sug', startX + 780, startY + 150, 'light-red', 'Fewer third-party enterprise integrations than legacy tools.'),
    createBlankSticky('swot_w_b1', startX + 925, startY + 150, 'light-red', 'Add weakness...'),
    createBlankSticky('swot_w_b2', startX + 1070, startY + 150, 'light-red', ''),

    // Opportunities (Bottom-Left)
    createOpenZone(
      'swot_o',
      startX + 35,
      startY + 510,
      boxW,
      boxH,
      'light-blue',
      '🚀 OPPORTUNITIES (External • Helpful)',
      'What underserved user needs, market trends, or workflow shifts can we capitalize on?'
    ),
    createSuggestedSticky('swot_o_sug', startX + 60, startY + 605, 'light-blue', 'Designers seeking fast, privacy-first desktop workspaces.'),
    createBlankSticky('swot_o_b1', startX + 205, startY + 605, 'light-blue', 'Add opportunity...'),
    createBlankSticky('swot_o_b2', startX + 350, startY + 605, 'light-blue', ''),

    // Threats (Bottom-Right)
    createOpenZone(
      'swot_t',
      startX + 755,
      startY + 510,
      boxW,
      boxH,
      'orange',
      '⚡ THREATS (External • Harmful)',
      'What competitive moves, platform changes, or adoption barriers could impact us?'
    ),
    createSuggestedSticky('swot_t_sug', startX + 780, startY + 605, 'orange', 'Teams locked into existing corporate software bundles.'),
    createBlankSticky('swot_t_b1', startX + 925, startY + 605, 'orange', 'Add threat...'),
    createBlankSticky('swot_t_b2', startX + 1070, startY + 605, 'orange', ''),

    // Stickers at varied scales for all 4 quadrants
    createSmileySticker('swot_stk_s', startX + 530, startY + 80, 'light-green', '💪 Superpower', 1.45, -3),
    createSmileySticker('swot_stk_w', startX + 1250, startY + 80, 'light-red', '⚠️ Vulnerability', 1.3, 3),
    createSmileySticker('swot_stk_o', startX + 530, startY + 535, 'light-blue', '🚀 Huge Upside', 1.5, 4),
    createSmileySticker('swot_stk_t', startX + 1250, startY + 535, 'orange', '🛡️ Defend Against', 1.25, -4),
  ]

  return shapes
}

// 10. Point of View (POV) Statement
function createPovShapes(cx: number, cy: number) {
  const frameW = 1480
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2
  const colW = 450
  const gap = 30

  const shapes: any[] = [
    ...createSideInstructionPanel('pov', startX, startY, {
      title: 'Point of View (POV)',
      metaBadge: 'Define • Problem Statement • ⏱ 10–20 min',
      overview:
        'Synthesize your user research into an actionable problem statement using the Stanford d.school formula: User + Need + Surprising Insight.',
      steps: [
        {
          title: 'Describe the Specific User',
          desc: 'Avoid generic labels—describe the specific user persona in Column 1.',
        },
        {
          title: 'Articulate Their Core Need',
          desc: 'Use verbs (not features!) to describe what they need to accomplish in Column 2.',
        },
        {
          title: 'State the Surprising Insight',
          desc: 'Capture the unexpected "because..." reason discovered in research in Column 3.',
        },
        {
          title: 'Generate How Might We Prompts',
          desc: 'Turn your POV into open-ended HMW questions in the bottom zone.',
        },
      ],
      tip: 'Always express Needs as verbs ("needs to align fast") rather than nouns ("needs a button").',
      bankColors: ['yellow', 'light-green', 'light-violet', 'orange'],
    }),
    {
      id: createShapeId('pov_frame'),
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '🎯 Point of View (POV) & How Might We Builder' },
    },

    // Top Formula Banner
    createHeaderCard(
      'pov_header',
      startX + 35,
      startY + 55,
      1410,
      62,
      'light-blue',
      'POV FORMULA:   [ USER ]   needs a way to   [ USER NEED ]   because / surprisingly   [ INSIGHT ]',
      'Combine these 3 building blocks below to frame your design challenge before brainstorming solutions.',
      'solid'
    ),

    // Column 1: USER
    createOpenZone(
      'pov_user',
      startX + 35,
      startY + 140,
      colW,
      365,
      'yellow',
      '👤 1. USER (Who specifically?)',
      'Be specific about their context, role, and situation.'
    ),
    createSuggestedSticky(
      'pov_user_sug',
      startX + 60,
      startY + 235,
      'yellow',
      'A product designer facilitating a 30-minute sprint workshop.'
    ),
    createBlankSticky('pov_user_blank', startX + 205, startY + 235, 'yellow', 'Define user...'),

    // Column 2: NEED
    createOpenZone(
      'pov_need',
      startX + 35 + colW + gap,
      startY + 140,
      colW,
      365,
      'light-green',
      '🎯 2. NEEDS A WAY TO (Verb)',
      'What underlying goal do they need to achieve? Avoid naming solutions.'
    ),
    createSuggestedSticky(
      'pov_need_sug',
      startX + 60 + colW + gap,
      startY + 235,
      'light-green',
      'Capture and structure team ideas immediately without setup friction.'
    ),
    createBlankSticky('pov_need_blank', startX + 205 + colW + gap, startY + 235, 'light-green', 'Define need...'),

    // Column 3: INSIGHT
    createOpenZone(
      'pov_insight',
      startX + 35 + (colW + gap) * 2,
      startY + 140,
      colW,
      365,
      'light-violet',
      '💡 3. BECAUSE / INSIGHT (Why?)',
      'What non-obvious tension or truth did you uncover in user research?'
    ),
    createSuggestedSticky(
      'pov_insight_sug',
      startX + 60 + (colW + gap) * 2,
      startY + 235,
      'light-violet',
      'Momentum dies in the first 3 minutes if a board feels cluttered or confusing.'
    ),
    createBlankSticky('pov_insight_blank', startX + 205 + (colW + gap) * 2, startY + 235, 'light-violet', 'Add insight...'),

    // Bottom Wide Open Zone: HOW MIGHT WE
    createOpenZone(
      'pov_hmw',
      startX + 35,
      startY + 530,
      1410,
      410,
      'orange',
      '✨ HOW MIGHT WE (HMW) QUESTIONS & IDEATION PROMPTS',
      'Reframe your POV statement above into 3–5 actionable "How might we..." questions to launch ideation.'
    ),
    createSuggestedSticky(
      'pov_hmw_sug',
      startX + 60,
      startY + 625,
      'orange',
      'HMW make every template self-explanatory in 10 seconds with 85% open space?'
    ),
    createBlankSticky('pov_hmw_b1', startX + 205, startY + 625, 'orange', 'How might we...'),
    createBlankSticky('pov_hmw_b2', startX + 350, startY + 625, 'orange', 'How might we...'),
    createBlankSticky('pov_hmw_b3', startX + 495, startY + 625, 'orange', ''),

    // Stickers for POV
    createSmileySticker('pov_stk_user', startX + 330, startY + 165, 'yellow', '👤 Target User', 1.25, -3),
    createSmileySticker('pov_stk_need', startX + 810, startY + 165, 'light-green', '🎯 Core Goal', 1.35, 2),
    createSmileySticker('pov_stk_ins', startX + 1290, startY + 165, 'light-violet', '💡 Breakthrough', 1.5, -4),
    createSmileySticker('pov_stk_hmw', startX + 1200, startY + 555, 'orange', '✨ How Might We?', 1.45, 3),
  ]

  return shapes
}


// =====================================================================
// PHASE 3: IDEATE — Lots of ideas first. Pick one after
// =====================================================================

// 11. Crazy Eights
function createCrazyEightsShapes(cx: number, cy: number) {
  const frameId = createShapeId('crazy_eights_frame')
  const frameW = 1560
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2
  const cardW = 350
  const cardH = 350
  const gapX = 30
  const gapY = 28

  const shapes: any[] = [
    ...createSideInstructionPanel('crazy8', startX, startY, {
      title: 'Crazy Eights Sprint',
      metaBadge: 'Ideate • Rapid Sketching • ⏱ 8–15 min',
      overview:
        'Sketch 8 distinct ideas in 8 minutes (60 seconds per box). Push past your obvious first thoughts into bold, creative variations.',
      steps: [
        {
          title: 'Write Your Sprint Prompt',
          desc: 'Double-click the top banner to define the exact user challenge.',
        },
        {
          title: 'Sketch 8 Ideas in 8 Minutes',
          desc: 'Start an 8-min timer. Spend 1 minute sketching inside each dashed box.',
        },
        {
          title: '2-Minute Lightning Share',
          desc: 'Each person walks through their 8 concepts briefly without debate.',
        },
        {
          title: 'Silent Dot Voting',
          desc: 'Drag voting dots from the bottom tray onto the strongest sketches.',
        },
      ],
      tip: 'Rough stick figures, boxes, and arrows are best—focus on concepts, not art.',
      bankColors: ['light-violet', 'light-blue', 'light-green', 'yellow', 'orange', 'light-red'],
    }),
    {
      id: frameId,
      type: 'frame',
      x: startX,
      y: startY,
      props: {
        w: frameW,
        h: frameH,
        name: '⚡ Crazy Eights — Rapid Ideation Sprint',
      },
    },
    createHeaderCard(
      'ce_inst_banner',
      startX + 35,
      startY + 50,
      1490,
      68,
      'light-blue',
      '🎯 Sprint Challenge / How Might We Prompt',
      'Double-click here to write your specific design challenge before starting the 8-minute timer.',
      'semi'
    ),
    // Stickers
    createSmileySticker('ce_stk_sprint', startX + 1280, startY + 62, 'light-blue', '⚡ 8 Mins Only!', 1.35, -2),
    createSmileySticker('ce_stk_fav', startX + 270, startY + 160, 'light-violet', '🔥 Wild Concept', 1.25, 4),
    createSmileySticker('ce_stk_hot', startX + 1050, startY + 160, 'light-green', '⭐ Top Pick', 1.6, -3),
    createSmileySticker('ce_stk_love', startX + 660, startY + 520, 'orange', '😍 Loved by Team', 1.4, 3),
  ]

  const labels = ['V1', 'V2', 'V3', 'V4', 'V5', 'V6', 'V7', 'V8']
  const cardStickyColors = ['light-violet', 'light-blue', 'light-green', 'yellow', 'orange', 'light-red', 'light-blue', 'light-green']
  const cardsStartX = startX + 35
  const cardsStartY = startY + 140

  labels.forEach((label, idx) => {
    const row = Math.floor(idx / 4)
    const col = idx % 4
    const x = cardsStartX + col * (cardW + gapX)
    const y = cardsStartY + row * (cardH + gapY)
    const sColor = cardStickyColors[idx]

    shapes.push(
      createOpenZone(
        `ce_card_${idx + 1}`,
        x,
        y,
        cardW,
        cardH,
        'grey',
        `Idea ${label}  •  Minute ${idx + 1}`,
        idx === 0 ? 'Sketch wireframe, flow, or concept below:' : '60-second sketch canvas'
      )
    )

    shapes.push({
      id: createShapeId(`ce_inner_${idx + 1}`),
      type: 'geo',
      x: x + 18,
      y: y + 72,
      props: {
        geo: 'rectangle',
        w: cardW - 36,
        h: cardH - 90,
        color: 'light-blue',
        fill: 'none',
        dash: 'dashed',
        richText: toRichText(''),
      },
    })

    // Small starter sticky in each box
    shapes.push(
      createBlankSticky(`ce_sticky_${idx + 1}`, x + 30, y + 90, sColor, `Idea ${label}...`, 0.44)
    )
  })

  // Dot voting tray at the bottom
  const votingDots = ['🔴', '🔴', '🟢', '🟢', '🔵', '🔵', '⭐', '⭐']
  shapes.push(
    createHeaderCard(
      'ce_vote_tray_bg',
      startX + 35,
      startY + 890,
      1490,
      58,
      'grey',
      '🗳️ Dot Voting Tray',
      'Drag voting stickers onto your favorite sketch frames above:',
      'semi'
    )
  )

  votingDots.forEach((dot, dIdx) => {
    shapes.push({
      id: createShapeId(`ce_vote_dot_${dIdx}`),
      type: 'geo',
      x: startX + 680 + dIdx * 68,
      y: startY + 899,
      props: {
        geo: 'ellipse',
        w: 40,
        h: 40,
        color: 'yellow',
        fill: 'solid',
        size: 's',
        richText: toRichText(dot),
      },
    })
  })

  return shapes
}

// 12. SCAMPER
function createScamperShapes(cx: number, cy: number) {
  const frameId = createShapeId('scamper_frame')
  const frameW = 1760
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2

  const letters = [
    {
      letter: 'S',
      title: 'Substitute',
      color: 'light-blue',
      cue: 'What steps, rules, or materials can we swap out?',
      sug: 'Replace manual setup with 1-click board templates.',
    },
    {
      letter: 'C',
      title: 'Combine',
      color: 'light-green',
      cue: 'What separate features or steps can we merge?',
      sug: 'Combine sprint timer and ambient focus music.',
    },
    {
      letter: 'A',
      title: 'Adapt',
      color: 'yellow',
      cue: 'What pattern from another domain can we borrow?',
      sug: 'Adapt game minimaps for fast canvas navigation.',
    },
    {
      letter: 'M',
      title: 'Modify',
      color: 'orange',
      cue: 'What if we magnified or simplified a key element?',
      sug: 'Make workspace zones 3x larger with open space.',
    },
    {
      letter: 'P',
      title: 'Put to Other Use',
      color: 'light-red',
      cue: 'Who else could use this or in what new context?',
      sug: 'Use for portfolio case study reviews & critiques.',
    },
    {
      letter: 'E',
      title: 'Eliminate',
      color: 'light-violet',
      cue: 'What clutter, steps, or friction can we delete?',
      sug: 'Eliminate sign-up walls and pre-filled text walls.',
    },
    {
      letter: 'R',
      title: 'Reverse',
      color: 'grey',
      cue: 'What if we did the exact opposite order?',
      sug: 'Start from a visual sketch before writing specs.',
    },
  ]

  const colW = 228
  const gap = 16

  const shapes: any[] = [
    ...createSideInstructionPanel('scamper', startX, startY, {
      title: 'SCAMPER Ideation',
      metaBadge: 'Ideate • Creative Lenses • ⏱ 20–40 min',
      overview:
        'Challenge an existing product or workflow through 7 creative transformation lenses to spark non-obvious innovations.',
      steps: [
        {
          title: 'Pick Your Subject',
          desc: 'Choose the feature, user flow, or product you want to reinvent.',
        },
        {
          title: 'Move Column by Column (S → R)',
          desc: 'Spend 3–4 minutes per letter answering its guiding prompt with stickies.',
        },
        {
          title: 'Encourage Wild Combinations',
          desc: 'Defer judgment—even playful ideas often unlock practical breakthroughs.',
        },
        {
          title: 'Select Top 3 Concepts',
          desc: 'Highlight the strongest ideas across all 7 columns to prototype.',
        },
      ],
      tip: 'The "Eliminate" column often uncovers the highest-value UX simplifications.',
      bankColors: ['light-blue', 'light-green', 'yellow', 'orange', 'light-red', 'light-violet'],
    }),
    {
      id: frameId,
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '🔄 SCAMPER — 7 Creative Transformation Lenses' },
    },
    // SCAMPER Stickers
    createSmileySticker('scamper_stk_s', startX + 130, startY + 68, 'light-blue', '🔄 Swap', 1.15, -2),
    createSmileySticker('scamper_stk_c', startX + 375, startY + 68, 'light-green', '🔗 Merge', 1.25, 3),
    createSmileySticker('scamper_stk_m', startX + 865, startY + 68, 'orange', '🔍 10x Scale', 1.35, -3),
    createSmileySticker('scamper_stk_e', startX + 1350, startY + 68, 'light-violet', '✂️ Cut Clutter', 1.5, 4),
  ]

  letters.forEach((item, idx) => {
    const x = startX + 35 + idx * (colW + gap)

    shapes.push(
      createHeaderCard(
        `scamper_hdr_${idx}`,
        x,
        startY + 55,
        colW,
        66,
        item.color,
        `${item.letter}  •  ${item.title}`,
        'Creative Lens',
        'solid'
      )
    )
    shapes.push(
      createOpenZone(
        `scamper_cue_${idx}`,
        x,
        startY + 135,
        colW,
        805,
        item.color,
        item.title,
        item.cue
      )
    )
    shapes.push(
      createSuggestedSticky(`scamper_n1_${idx}`, x + 16, startY + 245, item.color, item.sug, 0.56)
    )
    shapes.push(
      createBlankSticky(`scamper_n2_${idx}`, x + 16, startY + 375, item.color, 'Add idea...', 0.56)
    )
  })

  return shapes
}

// 13. Six Thinking Hats
function createSixHatsShapes(cx: number, cy: number) {
  const frameId = createShapeId('six_hats_frame')
  const frameW = 1560
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2

  const hats = [
    {
      name: '⚪ White Hat — Facts & Data',
      prompt: 'What verifiable data do we have? What information is missing and how do we get it?',
      color: 'grey',
      stickyColor: 'yellow',
      sug: '78% of users open a template to save setup time.',
    },
    {
      name: '🔴 Red Hat — Feelings & Intuition',
      prompt: 'What are our immediate gut reactions, hunches, and emotional responses?',
      color: 'light-red',
      stickyColor: 'light-red',
      sug: 'Crowded boards feel overwhelming at first glance.',
    },
    {
      name: '⚫ Black Hat — Caution & Risks',
      prompt: 'What could go wrong? What are the technical risks, edge cases, or bottlenecks?',
      color: 'grey',
      stickyColor: 'orange',
      sug: 'Large thumbnails can bloat storage if not capped.',
    },
    {
      name: '🟡 Yellow Hat — Optimism & Value',
      prompt: 'What are the best-case benefits? Why will users love this solution?',
      color: 'yellow',
      stickyColor: 'yellow',
      sug: 'Clean open boards let teams start collaborating in seconds.',
    },
    {
      name: '🟢 Green Hat — Creativity & Alternatives',
      prompt: 'What wild new possibilities or lateral approaches haven’t we tried yet?',
      color: 'light-green',
      stickyColor: 'light-green',
      sug: 'Add a built-in sticky note bank right on the side panel.',
    },
    {
      name: '🔵 Blue Hat — Process & Next Steps',
      prompt: 'What is our summary decision, owner list, and immediate next step?',
      color: 'light-blue',
      stickyColor: 'light-blue',
      sug: 'Redesign all 26 templates with open workspace zones.',
    },
  ]

  const cardW = 476
  const cardH = 425
  const gapX = 30
  const gapY = 30

  const shapes: any[] = [
    ...createSideInstructionPanel('sixhats', startX, startY, {
      title: 'Six Thinking Hats',
      metaBadge: 'Ideate • De Bono Method • ⏱ 30–60 min',
      overview:
        'Evaluate a decision or design challenge from 6 distinct cognitive perspectives—one hat at a time—to avoid circular arguments.',
      steps: [
        {
          title: 'Wear the Same Hat Together',
          desc: 'Have the entire team focus on one hat zone at a time for 5 minutes.',
        },
        {
          title: 'Start with White & Red Hats',
          desc: 'Separate objective facts (White) from gut feelings (Red) early on.',
        },
        {
          title: 'Balance Yellow, Black & Green',
          desc: 'Explore upsides (Yellow), risks (Black), and creative fixes (Green).',
        },
        {
          title: 'Close with the Blue Hat',
          desc: 'Synthesize takeaways and assign concrete action items in the Blue zone.',
        },
      ],
      tip: 'Keep everyone on the same hat simultaneously so pessimists and optimists collaborate.',
      bankColors: ['grey', 'light-red', 'orange', 'yellow', 'light-green', 'light-blue'],
    }),
    {
      id: frameId,
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '🎩 Six Thinking Hats — Parallel Thinking Perspectives' },
    },
    // Six Hats Stickers
    createSmileySticker('hat_stk_w', startX + 380, startY + 75, 'grey', '📊 Data Only', 1.2, -2),
    createSmileySticker('hat_stk_r', startX + 880, startY + 75, 'light-red', '❤️ Gut Feeling', 1.35, 3),
    createSmileySticker('hat_stk_b', startX + 1380, startY + 75, 'orange', '⚠️ Danger Zone', 1.25, -4),
    createSmileySticker('hat_stk_y', startX + 380, startY + 500, 'yellow', '☀️ Pure Upside', 1.4, 4),
    createSmileySticker('hat_stk_g', startX + 880, startY + 500, 'light-green', '🌱 Lateral Leap', 1.6, -3),
    createSmileySticker('hat_stk_bl', startX + 1380, startY + 500, 'light-blue', '👑 Action Plan', 1.45, 2),
  ]

  hats.forEach((hat, idx) => {
    const col = idx % 3
    const row = Math.floor(idx / 3)
    const x = startX + 35 + col * (cardW + gapX)
    const y = startY + 55 + row * (cardH + gapY)

    shapes.push(createOpenZone(`hat_${idx}`, x, y, cardW, cardH, hat.color, hat.name, hat.prompt))
    shapes.push(createSuggestedSticky(`hat_sug_${idx}`, x + 22, y + 105, hat.stickyColor, hat.sug, 0.6))
    shapes.push(createBlankSticky(`hat_blank_${idx}`, x + 160, y + 105, hat.stickyColor, 'Add thought...', 0.6))
  })

  return shapes
}

// 14. Reverse Brainstorming
function createReverseBrainstormShapes(cx: number, cy: number) {
  const frameId = createShapeId('reverse_brainstorm_frame')
  const frameW = 1520
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2

  const shapes: any[] = [
    ...createSideInstructionPanel('reverse', startX, startY, {
      title: 'Reverse Brainstorming',
      metaBadge: 'Ideate • Inversion Method • ⏱ 15–30 min',
      overview:
        'When direct brainstorming feels stuck, flip the problem: brainstorm how to make the user experience terrible, then invert each bad idea into a great solution.',
      steps: [
        {
          title: 'Define the Target Workflow',
          desc: 'Write the experience you want to improve in the top banner.',
        },
        {
          title: 'Make It Worse (Left Zone)',
          desc: 'Spend 8 minutes brainstorming ways to guarantee failure or frustration.',
        },
        {
          title: 'Flip Every Flaw (Right Zone)',
          desc: 'Take each bad idea on the left and write its exact opposite on the right.',
        },
        {
          title: 'Vote on Breakthroughs',
          desc: 'Pick the most practical, high-delight inversions to build.',
        },
      ],
      tip: 'It is much easier for teams to critique and invent disasters—use that energy!',
      bankColors: ['light-red', 'orange', 'yellow', 'light-green', 'light-blue'],
    }),
    {
      id: frameId,
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '🙃 Reverse Brainstorming — Flip Bad Ideas into Breakthroughs' },
    },

    // Top Challenge Banner
    createHeaderCard(
      'rb_top_banner',
      startX + 35,
      startY + 55,
      1450,
      64,
      'grey',
      '🎯 Target Experience / Problem to Invert',
      'Double-click to state the workflow you want to improve (e.g., "Starting a new design workshop with a team").',
      'semi'
    ),

    // Left Open Zone: WORST IDEAS
    createOpenZone(
      'rb_left_hdr',
      startX + 35,
      startY + 140,
      680,
      800,
      'light-red',
      '💥 1. MAKE IT WORSE (How to Guarantee Frustration)',
      'How could we intentionally make this experience as slow, confusing, and painful as possible?'
    ),
    createSuggestedSticky(
      'rb_bad_1',
      startX + 60,
      startY + 240,
      'light-red',
      'Fill every template box with giant text so users have nowhere to write.'
    ),
    createSuggestedSticky(
      'rb_bad_2',
      startX + 205,
      startY + 240,
      'orange',
      'Force a 10-step registration wizard before opening a canvas.'
    ),
    createBlankSticky('rb_bad_3', startX + 350, startY + 240, 'light-red', 'Add bad idea...'),
    createBlankSticky('rb_bad_4', startX + 60, startY + 385, 'orange', ''),

    // Center Flip Arrow
    {
      id: createShapeId('rb_flip_arrow'),
      type: 'arrow',
      x: startX + 730,
      y: startY + 520,
      props: {
        start: { x: 0, y: 0 },
        end: { x: 60, y: 0 },
        color: 'grey',
        size: 'l',
      },
    },

    // Right Open Zone: FLIP INTO SOLUTIONS
    createOpenZone(
      'rb_right_hdr',
      startX + 805,
      startY + 140,
      680,
      800,
      'light-green',
      '✨ 2. FLIP INTO SOLUTIONS (Invert Each Bad Idea)',
      'Reverse each terrible idea from the left into a concrete, delightful product improvement.'
    ),
    createSuggestedSticky(
      'rb_good_1',
      startX + 830,
      startY + 240,
      'light-green',
      'Keep zones 85% open with small side instructions and ready-to-use stickies.'
    ),
    createSuggestedSticky(
      'rb_good_2',
      startX + 975,
      startY + 240,
      'light-blue',
      'Launch directly into a local-first canvas in 0ms with zero login walls.'
    ),
    createBlankSticky('rb_good_3', startX + 1120, startY + 240, 'light-green', 'Flip into solution...'),
    createBlankSticky('rb_good_4', startX + 830, startY + 385, 'light-blue', ''),

    // Stickers for Reverse Brainstorming
    createSmileySticker('rb_stk_disaster', startX + 540, startY + 160, 'light-red', '💥 Pure Chaos', 1.4, -4),
    createSmileySticker('rb_stk_facepalm', startX + 330, startY + 360, 'orange', '🤦 Nightmare UX', 1.25, 3),
    createSmileySticker('rb_stk_flip', startX + 710, startY + 465, 'yellow', '🔄 180° Flip!', 1.35, 0),
    createSmileySticker('rb_stk_eureka', startX + 1310, startY + 160, 'light-green', '🎉 Total Triumph!', 1.6, 4),
    createSmileySticker('rb_stk_delight', startX + 1090, startY + 360, 'light-blue', '💎 Pure Delight', 1.25, -2),
  ]

  return shapes
}

// 15. Lotus Diagram
function createLotusShapes(cx: number, cy: number) {
  const frameId = createShapeId('lotus_frame')
  const frameW = 1500
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2

  const themes = [
    { title: 'Petal A • Speed & Flow', prompt: 'Sub-ideas for performance & responsiveness', sug: 'Zero-latency stroke rendering', color: 'light-blue' },
    { title: 'Petal B • Open Templates', prompt: 'Sub-ideas for structured frameworks', sug: 'Spacious zones + side instructions', color: 'light-green' },
    { title: 'Petal C • Visual Craft', prompt: 'Sub-ideas for typography & dark mode', sug: 'Obsidian canvas & crisp Inter type', color: 'light-violet' },
    { title: 'Petal D • Workshop Rituals', prompt: 'Sub-ideas for timers & voting', sug: 'Built-in timer + ambient synth', color: 'orange' },
    { title: 'Petal E • File Ownership', prompt: 'Sub-ideas for local persistence & backups', sug: 'Rotating .backups snapshots', color: 'light-blue' },
    { title: 'Petal F • Asset Library', prompt: 'Sub-ideas for stickers, icons & GIFs', sug: 'Offline-cached brand logos & GIFs', color: 'light-green' },
    { title: 'Petal G • Navigation', prompt: 'Sub-ideas for minimap & zoom controls', sug: 'Interactive viewport minimap', color: 'yellow' },
    { title: 'Petal H • Sharing & Export', prompt: 'Sub-ideas for deliverables & handoff', sug: '1-click SVG/PNG & .parchment export', color: 'light-violet' },
  ]

  const boxW = 456
  const boxH = 280
  const gapX = 30
  const gapY = 26

  const shapes: any[] = [
    ...createSideInstructionPanel('lotus', startX, startY, {
      title: 'Lotus Blossom Diagram',
      metaBadge: 'Ideate • 8-Way Expansion • ⏱ 25–45 min',
      overview:
        'Start with one central challenge in the middle box, identify 8 core themes around it, and expand each theme with sticky notes.',
      steps: [
        {
          title: 'State the Core Challenge (Center)',
          desc: 'Write your primary problem or product vision in the center yellow zone.',
        },
        {
          title: 'Define 8 Pillar Themes (Petals A–H)',
          desc: 'Rename the 8 surrounding petal zones to represent key focus areas.',
        },
        {
          title: 'Populate Each Petal with Stickies',
          desc: 'Add 3–5 concrete sub-ideas inside each of the 8 surrounding zones.',
        },
        {
          title: 'Select Winning Petals',
          desc: 'Prioritize the most promising sub-ideas for prototyping.',
        },
      ],
      tip: 'Use the 3×3 grid structure to ensure balanced ideation across all product dimensions.',
      bankColors: ['yellow', 'light-blue', 'light-green', 'light-violet', 'orange'],
    }),
    {
      id: frameId,
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '🪷 Lotus Blossom Diagram — 8-Way Idea Expansion' },
    },

    // Center Core Challenge Box (Row 1, Col 1)
    createOpenZone(
      'lotus_core',
      startX + 35 + (boxW + gapX),
      startY + 55 + (boxH + gapY),
      boxW,
      boxH,
      'yellow',
      '🪷 CORE CHALLENGE (Center Blossom)',
      'What central product vision or design challenge are we expanding into 8 themes?',
      'solid'
    ),
    createSuggestedSticky(
      'lotus_core_sug',
      startX + 60 + (boxW + gapX),
      startY + 150 + (boxH + gapY),
      'yellow',
      'Build the ultimate local-first visual workspace for product designers.',
      0.56
    ),
    createBlankSticky(
      'lotus_core_blank',
      startX + 195 + (boxW + gapX),
      startY + 150 + (boxH + gapY),
      'yellow',
      'Define core challenge...',
      0.56
    ),

    // Lotus Stickers
    createSmileySticker('lotus_stk_core', startX + 800, startY + 380, 'yellow', '🪷 North Star', 1.55, 0),
    createSmileySticker('lotus_stk_b', startX + 800, startY + 75, 'light-green', '🚀 10x Speed', 1.3, -3),
    createSmileySticker('lotus_stk_c', startX + 1290, startY + 75, 'light-violet', '🎨 High Craft', 1.35, 4),
    createSmileySticker('lotus_stk_d', startX + 325, startY + 380, 'orange', '⚡ Sprint Magic', 1.25, -4),
  ]

  const gridCoords = [
    { col: 0, row: 0 }, // A
    { col: 1, row: 0 }, // B
    { col: 2, row: 0 }, // C
    { col: 0, row: 1 }, // D
    { col: 2, row: 1 }, // E
    { col: 0, row: 2 }, // F
    { col: 1, row: 2 }, // G
    { col: 2, row: 2 }, // H
  ]

  gridCoords.forEach((pos, idx) => {
    const x = startX + 35 + pos.col * (boxW + gapX)
    const y = startY + 55 + pos.row * (boxH + gapY)
    const t = themes[idx]

    shapes.push(createOpenZone(`lotus_box_${idx}`, x, y, boxW, boxH, t.color, t.title, t.prompt))
    shapes.push(createSuggestedSticky(`lotus_sug_${idx}`, x + 22, y + 95, t.color, t.sug, 0.56))
    shapes.push(createBlankSticky(`lotus_b1_${idx}`, x + 155, y + 95, t.color, 'Add sub-idea...', 0.56))
    shapes.push(createBlankSticky(`lotus_b2_${idx}`, x + 288, y + 95, t.color, '', 0.56))
  })

  return shapes
}

// =====================================================================
// PHASE 4: PROTOTYPE — Make it real, roughly, then properly
// =====================================================================

// 16. Mobile Wireframe Flow
function createWireframeFlowShapes(cx: number, cy: number) {
  const frameId = createShapeId('wireframe_frame')
  const frameW = 1580
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2
  const phoneW = 320
  const phoneH = 600
  const gap = 75

  const shapes: any[] = [
    ...createSideInstructionPanel('wireframe', startX, startY, {
      title: 'Mobile Wireframe Flow',
      metaBadge: 'Prototype • Mobile UI/UX • ⏱ 20–40 min',
      overview:
        'Map a 4-screen mobile user journey with open wireframe canvases inside each device and interaction note zones underneath.',
      steps: [
        {
          title: 'Define the 4 Key Screens',
          desc: 'Name each screen header along the user’s happy path.',
        },
        {
          title: 'Sketch UI in the Open Screen Zones',
          desc: 'Draw low-fi blocks, inputs, and cards inside each dashed phone screen.',
        },
        {
          title: 'Connect Interactive States',
          desc: 'Use arrows to link buttons to the next screen in the sequence.',
        },
        {
          title: 'Log Edge Cases Below',
          desc: 'Add sticky notes in the bottom zones for loading, empty, or error states.',
        },
      ],
      tip: 'Keep wireframes low-fidelity so critiques focus on user flow rather than colors.',
      bankColors: ['light-blue', 'light-green', 'yellow', 'light-violet'],
    }),
    {
      id: frameId,
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '📱 Mobile Wireframe User Flow — 4-Screen Sequence' },
    },
    // Wireframe Screen Flow Stickers
    createSmileySticker('wf_stk_1', startX + 240, startY + 75, 'light-blue', '👋 Welcome', 1.2, -3),
    createSmileySticker('wf_stk_2', startX + 635, startY + 75, 'light-green', '⚡ Browse', 1.25, 2),
    createSmileySticker('wf_stk_3', startX + 1030, startY + 75, 'yellow', '⚙️ Customize', 1.3, -2),
    createSmileySticker('wf_stk_4', startX + 1425, startY + 75, 'light-violet', '🎉 Confirmed!', 1.5, 4),
  ]

  const screens = [
    {
      title: '1. Entry / Onboarding',
      button: 'Get Started →',
      noteSug: 'Keep welcome screen zero-friction; skip mandatory sign-up.',
      color: 'light-blue',
    },
    {
      title: '2. Home / Discovery Feed',
      button: 'Select Item ⚡',
      noteSug: 'Show clear visual hierarchy and search bar at top.',
      color: 'light-green',
    },
    {
      title: '3. Detail & Customization',
      button: 'Continue to Review →',
      noteSug: 'Highlight primary action and preview live changes.',
      color: 'yellow',
    },
    {
      title: '4. Confirmation / Success',
      button: 'Done ✓',
      noteSug: 'Provide immediate confirmation and next-step shortcut.',
      color: 'light-violet',
    },
  ]

  screens.forEach((scr, i) => {
    const x = startX + 35 + i * (phoneW + gap)
    const y = startY + 55

    // Phone Chassis
    shapes.push({
      id: createShapeId(`wf_chassis_${i}`),
      type: 'geo',
      x,
      y,
      props: {
        geo: 'rectangle',
        w: phoneW,
        h: phoneH,
        color: 'grey',
        fill: 'semi',
        dash: 'solid',
        richText: toRichText(''),
      },
    })

    // Top Nav Header
    shapes.push(
      createHeaderCard(`wf_title_${i}`, x + 16, y + 16, phoneW - 32, 46, scr.color, scr.title, '9:41 AM  •  Mobile Screen', 'solid')
    )

    // Large Open Wireframe Sketch Canvas inside Phone
    shapes.push(
      createOpenZone(
        `wf_hero_${i}`,
        x + 16,
        y + 74,
        phoneW - 32,
        450,
        'grey',
        '✏️ Open Wireframe Canvas',
        'Sketch UI blocks, cards, or drop screenshots here',
        'none',
        'dashed'
      )
    )

    // Bottom Primary CTA Button
    shapes.push(
      createHeaderCard(`wf_btn_${i}`, x + 16, y + 538, phoneW - 32, 46, scr.color, scr.button, '', 'solid')
    )

    // Open Interaction Notes & Edge Cases Zone Underneath Each Screen
    shapes.push(
      createOpenZone(
        `wf_card_${i}`,
        x,
        startY + 675,
        phoneW,
        265,
        scr.color,
        '📝 Screen Notes & Edge Cases',
        'States, gestures & validation rules:'
      )
    )
    shapes.push(
      createSuggestedSticky(`wf_note_sug_${i}`, x + 18, startY + 760, scr.color, scr.noteSug, 0.56)
    )
    shapes.push(
      createBlankSticky(`wf_note_blank_${i}`, x + 150, startY + 760, scr.color, 'Add spec note...', 0.56)
    )

    // Flow Arrow to next screen
    if (i < screens.length - 1) {
      shapes.push({
        id: createShapeId(`wf_arrow_${i}`),
        type: 'arrow',
        x: x + phoneW + 12,
        y: y + phoneH / 2,
        props: {
          start: { x: 0, y: 0 },
          end: { x: gap - 24, y: 0 },
          color: 'blue',
          size: 'm',
        },
      })
    }
  })

  return shapes
}

// 17. Value Proposition Canvas
function createValuePropShapes(cx: number, cy: number) {
  const frameId = createShapeId('valprop_frame')
  const frameW = 1520
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2
  const colW = 680
  const zoneH = 280

  const shapes: any[] = [
    ...createSideInstructionPanel('valprop', startX, startY, {
      title: 'Value Proposition Canvas',
      metaBadge: 'Prototype • Strategyzer • ⏱ 20–40 min',
      overview:
        'Map your Customer Profile (Right: Jobs, Pains, Gains) against your Value Map (Left: Products, Pain Relievers, Gain Creators) to verify product-market fit.',
      steps: [
        {
          title: 'Start on the Right (Customer Profile)',
          desc: 'List real Customer Jobs, Pains, and Gains before talking about features.',
        },
        {
          title: 'Map Your Offering on the Left',
          desc: 'Add stickies for your Products, Pain Relievers, and Gain Creators.',
        },
        {
          title: 'Draw Connections Across the Center',
          desc: 'Verify that every Pain Reliever directly addresses a top Customer Pain.',
        },
        {
          title: 'Prune Unmatched Features',
          desc: 'If a feature doesn’t solve a real job, pain, or gain, cut or rethink it.',
        },
      ],
      tip: 'Always complete the right-hand Customer side first so you don’t invent problems for your features.',
      bankColors: ['light-blue', 'light-violet', 'light-green', 'light-red', 'yellow'],
    }),
    {
      id: frameId,
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '⚖️ Value Proposition Canvas — Product-Market Fit' },
    },

    // LEFT SIDE: VALUE MAP (3 Stacked Open Zones)
    createOpenZone(
      'vp_value_map_box',
      startX + 35,
      startY + 55,
      colW,
      zoneH,
      'light-blue',
      '📦 1. PRODUCTS & SERVICES (Value Map)',
      'What core products, features, or services are you offering to your customer?'
    ),
    createSuggestedSticky('vp_prod_sug', startX + 60, startY + 150, 'light-blue', 'Local-first design canvas with 26 studio templates.'),
    createBlankSticky('vp_prod_b1', startX + 205, startY + 150, 'light-blue', 'Add product/feature...'),
    createBlankSticky('vp_prod_b2', startX + 350, startY + 150, 'light-blue', ''),

    createOpenZone(
      'vp_pain_relievers_box',
      startX + 35,
      startY + 355,
      colW,
      zoneH,
      'light-violet',
      '💊 2. PAIN RELIEVERS (Value Map)',
      'How exactly do your features eliminate customer frustrations, delays, or risks?'
    ),
    createSuggestedSticky('vp_rel_sug', startX + 60, startY + 450, 'light-violet', '85% open workspace zones eliminate cleanup before workshops.'),
    createBlankSticky('vp_rel_b1', startX + 205, startY + 450, 'light-violet', 'Add pain reliever...'),
    createBlankSticky('vp_rel_b2', startX + 350, startY + 450, 'light-violet', ''),

    createOpenZone(
      'vp_gain_creators_box',
      startX + 35,
      startY + 655,
      colW,
      zoneH,
      'light-green',
      '🚀 3. GAIN CREATORS (Value Map)',
      'How do you create positive outcomes, time savings, or unexpected delight?'
    ),
    createSuggestedSticky('vp_gainc_sug', startX + 60, startY + 750, 'light-green', 'Side-panel instructions let any team member facilitate effortlessly.'),
    createBlankSticky('vp_gainc_b1', startX + 205, startY + 750, 'light-green', 'Add gain creator...'),
    createBlankSticky('vp_gainc_b2', startX + 350, startY + 750, 'light-green', ''),

    // Center FIT Arrow
    {
      id: createShapeId('vp_fit_arrow'),
      type: 'arrow',
      x: startX + 730,
      y: startY + 495,
      props: {
        start: { x: 0, y: 0 },
        end: { x: 60, y: 0 },
        color: 'blue',
        size: 'l',
      },
    },

    // RIGHT SIDE: CUSTOMER PROFILE (3 Stacked Open Zones)
    createOpenZone(
      'vp_cust_profile_box',
      startX + 805,
      startY + 55,
      colW,
      zoneH,
      'light-blue',
      '🛠️ 1. CUSTOMER JOBS-TO-BE-DONE (Customer Profile)',
      'What functional, social, or emotional tasks are your customers trying to accomplish?'
    ),
    createSuggestedSticky('vp_jobs_sug', startX + 830, startY + 150, 'light-blue', 'Facilitate fast design thinking sessions and synthesize research.'),
    createBlankSticky('vp_jobs_b1', startX + 975, startY + 150, 'light-blue', 'Add customer job...'),
    createBlankSticky('vp_jobs_b2', startX + 1120, startY + 150, 'light-blue', ''),

    createOpenZone(
      'vp_cust_pains_box',
      startX + 805,
      startY + 355,
      colW,
      zoneH,
      'light-red',
      '🛑 2. CUSTOMER PAINS (Customer Profile)',
      'What annoys them, slows them down, or prevents them from completing their job?'
    ),
    createSuggestedSticky('vp_cpain_sug', startX + 830, startY + 450, 'light-red', 'Overcrowded templates that leave no room for team sticky notes.'),
    createBlankSticky('vp_cpain_b1', startX + 975, startY + 450, 'light-red', 'Add customer pain...'),
    createBlankSticky('vp_cpain_b2', startX + 1120, startY + 450, 'light-red', ''),

    createOpenZone(
      'vp_cust_gains_box',
      startX + 805,
      startY + 655,
      colW,
      zoneH,
      'yellow',
      '🎉 3. CUSTOMER GAINS (Customer Profile)',
      'What outcomes, speed improvements, or quality wins do customers desire?'
    ),
    createSuggestedSticky('vp_cgain_sug', startX + 830, startY + 750, 'yellow', 'Walk out of a 30-min workshop with clear, aligned next steps.'),
    createBlankSticky('vp_cgain_b1', startX + 975, startY + 750, 'yellow', 'Add customer gain...'),
    createBlankSticky('vp_cgain_b2', startX + 1120, startY + 750, 'yellow', ''),

    // Value Prop Stickers
    createSmileySticker('vp_stk_reliever', startX + 540, startY + 375, 'light-violet', '💊 Relief', 1.3, -3),
    createSmileySticker('vp_stk_gainc', startX + 540, startY + 675, 'light-green', '🚀 10x Gain', 1.45, 3),
    createSmileySticker('vp_stk_cpain', startX + 1310, startY + 375, 'light-red', '😫 Ouch Friction', 1.4, -4),
    createSmileySticker('vp_stk_cgain', startX + 1310, startY + 675, 'yellow', '😍 Customer Joy', 1.6, 4),
    createSmileySticker('vp_stk_fit', startX + 710, startY + 445, 'light-green', '✨ Perfect Fit!', 1.5, 0),
  ]

  return shapes
}

// 18. Mood Board
function createMoodBoardShapes(cx: number, cy: number) {
  const frameId = createShapeId('moodboard_frame')
  const frameW = 1520
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2

  const shapes: any[] = [
    ...createSideInstructionPanel('moodboard', startX, startY, {
      title: 'Mood Board & Direction',
      metaBadge: 'Prototype • Visual Aesthetic • ⏱ 20–40 min',
      overview:
        'Curate visual references, photography, UI inspiration, color swatches, and brand vibe keywords in an open collage workspace.',
      steps: [
        {
          title: 'Define Aesthetic Keywords',
          desc: 'Add 3–5 adjectives in the top-right Vibe zone to anchor the direction.',
        },
        {
          title: 'Drop Visual Inspiration',
          desc: 'Drag images, GIFs, or screenshots into the two large dashed dropzones.',
        },
        {
          title: 'Explore Color Swatches',
          desc: 'Customize the color palette cards in the bottom-left zone.',
        },
        {
          title: 'Note Typography & UI Rules',
          desc: 'Capture font pairings, border radii, and motion cues in the bottom-right zone.',
        },
      ],
      tip: 'Use the Media tool on the left toolbar to search and drop photos or GIFs directly into the frames.',
      bankColors: ['light-violet', 'yellow', 'light-green', 'light-blue', 'orange'],
    }),
    {
      id: frameId,
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '🎨 Mood Board & Visual Direction' },
    },

    // Hero Visual Dropzone 1
    createOpenZone(
      'mb_img_1',
      startX + 35,
      startY + 55,
      540,
      510,
      'grey',
      '🖼️ 1. Hero Visuals & UI Inspiration',
      'Drop screenshots, architecture, or hero imagery into this open frame.',
      'none',
      'dashed'
    ),

    // Visual Dropzone 2
    createOpenZone(
      'mb_img_2',
      startX + 600,
      startY + 55,
      430,
      510,
      'grey',
      '✨ 2. Textures, Materials & Motion',
      'Drop secondary textures, icons, or animated GIF references here.',
      'none',
      'dashed'
    ),

    // Brand Keywords & Vibe Zone
    createOpenZone(
      'mb_vibe_zone',
      startX + 1055,
      startY + 55,
      430,
      510,
      'light-violet',
      '🧭 3. Aesthetic Keywords & Vibe',
      'What 3–5 words define how the product should feel? What should it NOT feel like?'
    ),
    createSuggestedSticky('mb_key_1', startX + 1080, startY + 155, 'yellow', 'Tactile, Minimalist, High-Craft, Calm'),
    createSuggestedSticky('mb_key_2', startX + 1225, startY + 155, 'light-violet', 'NOT: Bloated, Corporate, Noisy'),
    createBlankSticky('mb_key_3', startX + 1080, startY + 295, 'light-violet', 'Add brand keyword...'),

    // Bottom-Left: Color Palette Zone
    createOpenZone(
      'mb_color_bar',
      startX + 35,
      startY + 590,
      710,
      350,
      'grey',
      '🎨 4. Color Palette & Token Swatches',
      'Click any swatch below to test fills, or add sticky notes for surface/accent usage rules.'
    ),
    createHeaderCard('mb_swatch_1', startX + 60, startY + 680, 120, 85, 'blue', '#4262FF', 'Primary Accent', 'solid'),
    createHeaderCard('mb_swatch_2', startX + 195, startY + 680, 120, 85, 'light-green', '#22C55E', 'Success Mint', 'solid'),
    createHeaderCard('mb_swatch_3', startX + 330, startY + 680, 120, 85, 'yellow', '#FBBF24', 'Warm Amber', 'solid'),
    createHeaderCard('mb_swatch_4', startX + 465, startY + 680, 120, 85, 'light-violet', '#A855F7', 'Creative Violet', 'solid'),
    createHeaderCard('mb_swatch_5', startX + 600, startY + 680, 120, 85, 'black', '#18181B', 'Obsidian Ink', 'solid'),
    createBlankSticky('mb_color_note', startX + 60, startY + 785, 'yellow', 'Add palette note...', 0.56),

    // Bottom-Right: Typography & Surface Direction
    createOpenZone(
      'mb_type_spec',
      startX + 775,
      startY + 590,
      710,
      350,
      'light-blue',
      '🔤 5. Typography, Spacing & Component Rules',
      'What font pairings, corner radii, shadows, and layout grid principles apply?'
    ),
    createSuggestedSticky(
      'mb_type_sug',
      startX + 800,
      startY + 685,
      'light-blue',
      'Inter Bold headings + generous whitespace + 12px card radius.'
    ),
    createBlankSticky('mb_type_blank', startX + 945, startY + 685, 'light-blue', 'Add typography note...'),

    // Mood Board Stickers
    createSmileySticker('mb_stk_vibe', startX + 1340, startY + 75, 'light-violet', '✨ Aesthetic Vibe', 1.4, 4),
    createSmileySticker('mb_stk_hero', startX + 410, startY + 75, 'yellow', '📸 Hero Reference', 1.25, -3),
    createSmileySticker('mb_stk_palette', startX + 570, startY + 610, 'light-green', '🎨 Swatches', 1.35, 3),
    createSmileySticker('mb_stk_type', startX + 1310, startY + 610, 'light-blue', '🔤 Typography', 1.3, -2),
  ]

  return shapes
}

// 19. Design Sprint Planning
function createDesignSprintShapes(cx: number, cy: number) {
  const frameId = createShapeId('sprint_plan_frame')
  const frameW = 1660
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2

  const days = [
    {
      day: 'MON • Map',
      goal: 'Define the long-term goal, map the user journey, and pick a target moment.',
      color: 'light-blue',
      sug: 'Morning: Expert interviews & HMWs\nAfternoon: Pick target flow',
    },
    {
      day: 'TUE • Sketch',
      goal: 'Review lightning demos, take notes, and run Crazy Eights sketching.',
      color: 'light-green',
      sug: 'Morning: Lightning demos\nAfternoon: 4-step sketch & Crazy 8s',
    },
    {
      day: 'WED • Decide',
      goal: 'Critique solution sketches silently, dot-vote, and storyboard the winner.',
      color: 'yellow',
      sug: 'Morning: Art museum & heat map vote\nAfternoon: 8-panel storyboard',
    },
    {
      day: 'THU • Prototype',
      goal: 'Build a realistic façade prototype focused on the storyboarded flow.',
      color: 'orange',
      sug: 'Assign Makers, Stitcher, Writer & Interviewer roles',
    },
    {
      day: 'FRI • Test',
      goal: 'Interview 5 target users 1-on-1 and capture patterns in a feedback grid.',
      color: 'light-violet',
      sug: '5 user sessions (45m each) + team pattern synthesis',
    },
  ]

  const colW = 300
  const gap = 22

  const shapes: any[] = [
    ...createSideInstructionPanel('sprint', startX, startY, {
      title: '5-Day Design Sprint',
      metaBadge: 'Prototype • Google Ventures • ⏱ 60+ min',
      overview:
        'Plan and track a 5-day Google Ventures Design Sprint from Monday problem mapping to Friday user testing.',
      steps: [
        {
          title: 'Set the Sprint Goal & Decider',
          desc: 'Write your overarching sprint goal and key questions in the top banner.',
        },
        {
          title: 'Schedule Daily Blocks (Mon–Fri)',
          desc: 'Add sticky notes in each day column for activities, owners, and links.',
        },
        {
          title: 'Link Artifacts & Sub-Boards',
          desc: 'Drop links to your Crazy Eights, Storyboard, and Prototype inside the columns.',
        },
        {
          title: 'Log Daily Takeaways',
          desc: 'Record key decisions at the end of each day so the team stays aligned.',
        },
      ],
      tip: 'Block calendars for all 5 days and keep devices away during sketching and voting.',
      bankColors: ['light-blue', 'light-green', 'yellow', 'orange', 'light-violet'],
    }),
    {
      id: frameId,
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '⏱️ 5-Day Design Sprint Planner (GV Method)' },
    },

    // Top Sprint Goal Banner
    createHeaderCard(
      'dsp_top_goal',
      startX + 35,
      startY + 55,
      1590,
      64,
      'light-blue',
      '🎯 Sprint Long-Term Goal & Sprint Questions',
      'Double-click to write your 2-year optimistic goal and the top 3 questions this sprint must answer.',
      'semi'
    ),
    // Sprint Stickers
    createSmileySticker('dsp_stk_mon', startX + 225, startY + 145, 'light-blue', '🗺️ Map Day', 1.2, -3),
    createSmileySticker('dsp_stk_tue', startX + 545, startY + 145, 'light-green', '✏️ Crazy 8s', 1.3, 3),
    createSmileySticker('dsp_stk_wed', startX + 865, startY + 145, 'yellow', '👑 Decider Vote', 1.45, -4),
    createSmileySticker('dsp_stk_thu', startX + 1185, startY + 145, 'orange', '🔨 Prototype Sprint', 1.35, 2),
    createSmileySticker('dsp_stk_fri', startX + 1505, startY + 145, 'light-violet', '🧪 User Test Day!', 1.6, 4),
  ]

  days.forEach((d, idx) => {
    const x = startX + 35 + idx * (colW + gap)

    shapes.push(
      createHeaderCard(`dsp_hdr_${idx}`, x, startY + 135, colW, 56, d.color, d.day, 'Daily Sprint Stage', 'solid')
    )
    shapes.push(
      createOpenZone(`dsp_goal_${idx}`, x, startY + 205, colW, 735, d.color, 'Objective & Schedule', d.goal)
    )
    shapes.push(
      createSuggestedSticky(`dsp_note1_${idx}`, x + 18, startY + 310, d.color, d.sug, 0.56)
    )
    shapes.push(
      createBlankSticky(`dsp_note2_${idx}`, x + 150, startY + 310, d.color, 'Add task or owner...', 0.56)
    )
    shapes.push(
      createBlankSticky(`dsp_note3_${idx}`, x + 18, startY + 440, d.color, '', 0.56)
    )
  })

  return shapes
}

// =====================================================================
// PHASE 5: TEST — Try it. Find what breaks. Fix it
// =====================================================================

// 20. Feedback Capture Grid
function createFeedbackGridShapes(cx: number, cy: number) {
  const frameId = createShapeId('feedback_grid_frame')
  const frameW = 1480
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2
  const boxW = 690
  const boxH = 430

  const shapes: any[] = [
    ...createSideInstructionPanel('feedback', startX, startY, {
      title: 'Feedback Capture Grid',
      metaBadge: 'Test • Usability Testing • ⏱ 10–25 min',
      overview:
        'Organize live feedback during usability testing or design critiques across 4 clear quadrants: Likes, Wishes, Questions, and Ideas.',
      steps: [
        {
          title: 'Share the Prototype or Concept',
          desc: 'Let participants interact with your prototype while thinking aloud.',
        },
        {
          title: 'Log Notes in Real Time',
          desc: 'Drop one sticky note per observation into the matching quadrant.',
        },
        {
          title: 'Cluster Repeated Patterns',
          desc: 'Group stickies where 2 or more testers hit the same confusion.',
        },
        {
          title: 'Prioritize Fixes for Next Iteration',
          desc: 'Turn the top Wishes and Questions into immediate design updates.',
        },
      ],
      tip: 'Use different sticky note colors for each test participant (e.g. P1 = Yellow, P2 = Blue).',
      bankColors: ['light-green', 'light-red', 'light-blue', 'yellow'],
    }),
    {
      id: frameId,
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '🎯 Feedback Capture Grid — Usability Testing & Critique' },
    },

    // Likes (Top-Left)
    createOpenZone(
      'fc_likes',
      startX + 35,
      startY + 55,
      boxW,
      boxH,
      'light-green',
      '👍 LIKES (What worked well?)',
      'What moments delighted users or felt immediately intuitive?'
    ),
    createSuggestedSticky('fc_likes_sug', startX + 60, startY + 150, 'light-green', '"I love how much open space there is to drop my own notes."'),
    createBlankSticky('fc_likes_b1', startX + 205, startY + 150, 'light-green', 'Add positive note...'),
    createBlankSticky('fc_likes_b2', startX + 350, startY + 150, 'light-green', ''),

    // Wishes & Critiques (Top-Right)
    createOpenZone(
      'fc_wishes',
      startX + 755,
      startY + 55,
      boxW,
      boxH,
      'light-red',
      '💡 WISHES & CRITIQUES (What needs improvement?)',
      'Where did users hesitate, make mistakes, or wish something worked differently?'
    ),
    createSuggestedSticky('fc_wishes_sug', startX + 780, startY + 150, 'light-red', '"I wish I could drag blank stickies straight from the side panel."'),
    createBlankSticky('fc_wishes_b1', startX + 925, startY + 150, 'light-red', 'Add wish or critique...'),
    createBlankSticky('fc_wishes_b2', startX + 1070, startY + 150, 'light-red', ''),

    // Questions (Bottom-Left)
    createOpenZone(
      'fc_questions',
      startX + 35,
      startY + 510,
      boxW,
      boxH,
      'light-blue',
      '❓ QUESTIONS (What was unclear or confusing?)',
      'What questions did testers ask aloud while navigating the flow?'
    ),
    createSuggestedSticky('fc_q_sug', startX + 60, startY + 605, 'light-blue', '"Where do exported backups get saved on my computer?"'),
    createBlankSticky('fc_q_b1', startX + 205, startY + 605, 'light-blue', 'Add question...'),
    createBlankSticky('fc_q_b2', startX + 350, startY + 605, 'light-blue', ''),

    // Ideas (Bottom-Right)
    createOpenZone(
      'fc_ideas',
      startX + 755,
      startY + 510,
      boxW,
      boxH,
      'yellow',
      '🚀 NEW IDEAS (What inspirations were sparked?)',
      'What new suggestions or feature ideas emerged during the session?'
    ),
    createSuggestedSticky('fc_ideas_sug', startX + 780, startY + 605, 'yellow', '"Let teams insert any template directly onto an active canvas."'),
    createBlankSticky('fc_ideas_b1', startX + 925, startY + 605, 'yellow', 'Add new idea...'),
    createBlankSticky('fc_ideas_b2', startX + 1070, startY + 605, 'yellow', ''),

    // Stickers for Feedback Quadrants
    createSmileySticker('fc_stk_likes', startX + 540, startY + 75, 'light-green', '❤️ Loved This', 1.5, -3),
    createSmileySticker('fc_stk_wishes', startX + 1260, startY + 75, 'light-red', '💡 Golden Critique', 1.35, 3),
    createSmileySticker('fc_stk_q', startX + 540, startY + 530, 'light-blue', '❓ Confused Here', 1.25, 2),
    createSmileySticker('fc_stk_ideas', startX + 1260, startY + 530, 'yellow', '🚀 Brilliant Idea', 1.6, -4),
  ]

  return shapes
}

// 21. PMI Chart
function createPmiChartShapes(cx: number, cy: number) {
  const frameId = createShapeId('pmi_frame')
  const frameW = 1480
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2
  const colW = 450
  const gap = 30

  const shapes: any[] = [
    ...createSideInstructionPanel('pmi', startX, startY, {
      title: 'PMI Evaluation Chart',
      metaBadge: 'Test • Decision Review • ⏱ 10–20 min',
      overview:
        'Evaluate a design concept or proposal objectively across 3 columns: Plus (Positives), Minus (Negatives), and Interesting (Curiosities).',
      steps: [
        {
          title: 'Name the Proposal Under Review',
          desc: 'Write the concept or decision being evaluated in the top banner.',
        },
        {
          title: 'List All Pluses (Column 1)',
          desc: 'Focus purely on strengths and benefits for 4 minutes.',
        },
        {
          title: 'List All Minuses (Column 2)',
          desc: 'Capture drawbacks, costs, and implementation risks for 4 minutes.',
        },
        {
          title: 'Explore What is Interesting (Column 3)',
          desc: 'Note neutral "What if..." implications and unexpected possibilities.',
        },
      ],
      tip: 'The "Interesting" column prevents binary yes/no arguments and sparks creative pivots.',
      bankColors: ['light-green', 'light-red', 'yellow'],
    }),
    {
      id: frameId,
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '⚖️ PMI Chart — Plus, Minus, Interesting Evaluation' },
    },

    // Top Proposal Banner
    createHeaderCard(
      'pmi_top_banner',
      startX + 35,
      startY + 55,
      1410,
      64,
      'grey',
      '🎯 Concept / Proposal Under Evaluation',
      'Double-click here to state the design direction, feature, or decision being evaluated.',
      'semi'
    ),

    // Plus Column
    createOpenZone(
      'pmi_plus_hdr',
      startX + 35,
      startY + 140,
      colW,
      800,
      'light-green',
      '➕ PLUS (Positives & Strengths)',
      'What are all the advantages, user wins, and reasons to move forward with this concept?'
    ),
    createSuggestedSticky('pmi_p1', startX + 60, startY + 240, 'light-green', 'Zero-latency canvas keeps designers in creative flow.'),
    createBlankSticky('pmi_p2', startX + 205, startY + 240, 'light-green', 'Add positive...'),
    createBlankSticky('pmi_p3', startX + 60, startY + 385, 'light-green', ''),

    // Minus Column
    createOpenZone(
      'pmi_minus_hdr',
      startX + 35 + colW + gap,
      startY + 140,
      colW,
      800,
      'light-red',
      '➖ MINUS (Negatives & Risks)',
      'What are the downsides, edge cases, technical costs, or user friction points?'
    ),
    createSuggestedSticky('pmi_m1', startX + 60 + colW + gap, startY + 240, 'light-red', 'Requires manual file sharing for remote teammates.'),
    createBlankSticky('pmi_m2', startX + 205 + colW + gap, startY + 240, 'light-red', 'Add negative...'),
    createBlankSticky('pmi_m3', startX + 60 + colW + gap, startY + 385, 'light-red', ''),

    // Interesting Column
    createOpenZone(
      'pmi_int_hdr',
      startX + 35 + (colW + gap) * 2,
      startY + 140,
      colW,
      800,
      'yellow',
      '💡 INTERESTING (Curiosities & What-Ifs)',
      'What neither-good-nor-bad implications or spin-off ideas does this concept raise?'
    ),
    createSuggestedSticky('pmi_i1', startX + 60 + (colW + gap) * 2, startY + 240, 'yellow', 'What if boards could sync over local Wi-Fi during in-person sprints?'),
    createBlankSticky('pmi_i2', startX + 205 + (colW + gap) * 2, startY + 240, 'yellow', 'Add curiosity...'),
    createBlankSticky('pmi_i3', startX + 60 + (colW + gap) * 2, startY + 385, 'yellow', ''),

    // Stickers for PMI
    createSmileySticker('pmi_stk_p', startX + 350, startY + 160, 'light-green', '👍 Strong Win', 1.45, -3),
    createSmileySticker('pmi_stk_m', startX + 830, startY + 160, 'light-red', '⚠️ Major Risk', 1.35, 3),
    createSmileySticker('pmi_stk_i', startX + 1310, startY + 160, 'yellow', '💡 What If...?', 1.5, -4),
  ]

  return shapes
}

// 22. 2x2 Priority Matrix
function createPriorityMatrixShapes(cx: number, cy: number) {
  const frameId = createShapeId('priority_frame')
  const frameW = 1480
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2
  const quadrantW = 690
  const quadrantH = 430

  const shapes: any[] = [
    ...createSideInstructionPanel('priority', startX, startY, {
      title: '2x2 Priority Matrix',
      metaBadge: 'Test • Prioritization • ⏱ 15–25 min',
      overview:
        'Plot candidate features or sprint ideas across Impact (Vertical) and Effort (Horizontal) to align on what to build first.',
      steps: [
        {
          title: 'Write Ideas on Sticky Notes',
          desc: 'Put one feature, fix, or idea on each sticky note.',
        },
        {
          title: 'Sort Vertically by User Impact',
          desc: 'Place high-value items in the top row and minor items in the bottom row.',
        },
        {
          title: 'Sort Horizontally by Effort',
          desc: 'With engineering input, place easy items on the left and complex ones on the right.',
        },
        {
          title: 'Commit to Quick Wins First',
          desc: 'Ship Top-Left Quick Wins immediately and schedule Top-Right Strategic Bets.',
        },
      ],
      tip: 'Compare stickies relative to each other—don’t let everything crowd into Quick Wins!',
      bankColors: ['light-green', 'light-blue', 'yellow', 'light-red'],
    }),
    {
      id: frameId,
      type: 'frame',
      x: startX,
      y: startY,
      props: {
        w: frameW,
        h: frameH,
        name: '🎯 2x2 Priority Matrix — Impact vs Effort',
      },
    },

    // Q1: Quick Wins (Top-Left)
    createOpenZone(
      'pm_q1',
      startX + 35,
      startY + 55,
      quadrantW,
      quadrantH,
      'light-green',
      '⭐ QUICK WINS (High Impact • Low Effort) — Do First!',
      'What high-value improvements can we ship immediately with minimal complexity?'
    ),
    createSuggestedSticky('pm_q1_sug', startX + 60, startY + 150, 'light-green', 'Redesign templates with open zones & side instructions.'),
    createBlankSticky('pm_q1_b1', startX + 205, startY + 150, 'light-green', 'Add quick win...'),
    createBlankSticky('pm_q1_b2', startX + 350, startY + 150, 'light-green', ''),

    // Q2: Strategic Bets (Top-Right)
    createOpenZone(
      'pm_q2',
      startX + 755,
      startY + 55,
      quadrantW,
      quadrantH,
      'light-blue',
      '🚀 STRATEGIC BETS (High Impact • High Effort) — Plan & Roadmap',
      'What major capabilities unlock long-term differentiation and deserve dedicated milestones?'
    ),
    createSuggestedSticky('pm_q2_sug', startX + 780, startY + 150, 'light-blue', 'Interactive component library & multi-board project linking.'),
    createBlankSticky('pm_q2_b1', startX + 925, startY + 150, 'light-blue', 'Add strategic bet...'),
    createBlankSticky('pm_q2_b2', startX + 1070, startY + 150, 'light-blue', ''),

    // Q3: Fill-Ins (Bottom-Left)
    createOpenZone(
      'pm_q3',
      startX + 35,
      startY + 510,
      quadrantW,
      quadrantH,
      'yellow',
      '⏳ FILL-INS (Low Impact • Low Effort) — Nice to Have',
      'What small polish items are good for sprint downtime or Friday cleanup?'
    ),
    createSuggestedSticky('pm_q3_sug', startX + 60, startY + 605, 'yellow', 'Additional ambient audio synth presets for timer.'),
    createBlankSticky('pm_q3_b1', startX + 205, startY + 605, 'yellow', 'Add fill-in...'),
    createBlankSticky('pm_q3_b2', startX + 350, startY + 605, 'yellow', ''),

    // Q4: Time Sinks (Bottom-Right)
    createOpenZone(
      'pm_q4',
      startX + 755,
      startY + 510,
      quadrantW,
      quadrantH,
      'light-red',
      '⛔ TIME SINKS (Low Impact • High Effort) — Avoid / Drop',
      'What complex ideas deliver too little user value and should be explicitly cut?'
    ),
    createSuggestedSticky('pm_q4_sug', startX + 780, startY + 605, 'light-red', 'Complex 3D chart rendering inside 2D sticky notes.'),
    createBlankSticky('pm_q4_b1', startX + 925, startY + 605, 'light-red', 'Add item to drop...'),
    createBlankSticky('pm_q4_b2', startX + 1070, startY + 605, 'light-red', ''),

    // Stickers for Priority Matrix Quadrants
    createSmileySticker('pm_stk_q1', startX + 540, startY + 75, 'light-green', '⭐ Ship First!', 1.6, -4),
    createSmileySticker('pm_stk_q2', startX + 1260, startY + 75, 'light-blue', '🚀 Next Milestone', 1.4, 3),
    createSmileySticker('pm_stk_q3', startX + 540, startY + 530, 'yellow', '⏳ When Time Permits', 1.25, 2),
    createSmileySticker('pm_stk_q4', startX + 1260, startY + 530, 'light-red', '⛔ Do Not Build', 1.3, -3),
  ]

  return shapes
}

// 23. Decision Matrix
function createDecisionMatrixShapes(cx: number, cy: number) {
  const frameId = createShapeId('dec_matrix_frame')
  const frameW = 1520
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2
  const optW = 450
  const gap = 30

  const shapes: any[] = [
    ...createSideInstructionPanel('decision', startX, startY, {
      title: 'Decision Matrix',
      metaBadge: 'Test • Weighted Scoring • ⏱ 20–40 min',
      overview:
        'Compare 3 competing design concepts objectively against weighted criteria (User Value, Feasibility, Speed, Strategic Fit) on a 1–5 scale.',
      steps: [
        {
          title: 'Confirm Scoring Criteria & Weights',
          desc: 'Review the evaluation criteria in the top banner (e.g., Value 40%, Feasibility 30%).',
        },
        {
          title: 'Describe Options A, B, and C',
          desc: 'Name the 3 candidate directions at the top of each column.',
        },
        {
          title: 'Score & Add Rationale Stickies',
          desc: 'Place sticky notes for each criterion score (1–5) and key tradeoffs.',
        },
        {
          title: 'Tally Total & Crown Winner',
          desc: 'Write the final weighted score in the bottom summary boxes.',
        },
      ],
      tip: 'Have team members score silently first, then discuss only the criteria where scores diverged.',
      bankColors: ['light-green', 'yellow', 'light-violet'],
    }),
    {
      id: frameId,
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '⚖️ Decision Matrix — Weighted Concept Scoring' },
    },

    // Top Criteria Banner
    createHeaderCard(
      'dm_header',
      startX + 35,
      startY + 55,
      1450,
      64,
      'light-blue',
      'SCORING CRITERIA (Scale 1–5):   ① User Value (40%)   •   ② Technical Feasibility (30%)   •   ③ Speed to Ship (20%)   •   ④ Maintenance (10%)',
      'Add sticky notes inside each option column below to score and document pros, cons, and tradeoffs.',
      'solid'
    ),

    // Option 1
    createOpenZone(
      'dm_opt_1',
      startX + 35,
      startY + 140,
      optW,
      800,
      'light-green',
      '🅰️ CONCEPT A (Candidate Option 1)',
      'Score 1–5 per criterion and add rationale sticky notes below:'
    ),
    createSuggestedSticky(
      'dm_opt1_sug',
      startX + 60,
      startY + 240,
      'light-green',
      'User Value: 5/5\nFeasibility: 4/5\nSpeed: 5/5\nTotal: 4.6 / 5.0 🏆'
    ),
    createBlankSticky('dm_opt1_b1', startX + 205, startY + 240, 'light-green', 'Add score / note...'),
    createBlankSticky('dm_opt1_b2', startX + 60, startY + 385, 'light-green', ''),

    // Option 2
    createOpenZone(
      'dm_opt_2',
      startX + 35 + optW + gap,
      startY + 140,
      optW,
      800,
      'yellow',
      '🅱️ CONCEPT B (Candidate Option 2)',
      'Score 1–5 per criterion and add rationale sticky notes below:'
    ),
    createSuggestedSticky(
      'dm_opt2_sug',
      startX + 60 + optW + gap,
      startY + 240,
      'yellow',
      'User Value: 3/5\nFeasibility: 5/5\nSpeed: 4/5\nTotal: 3.7 / 5.0'
    ),
    createBlankSticky('dm_opt2_b1', startX + 205 + optW + gap, startY + 240, 'yellow', 'Add score / note...'),
    createBlankSticky('dm_opt2_b2', startX + 60 + optW + gap, startY + 385, 'yellow', ''),

    // Option 3
    createOpenZone(
      'dm_opt_3',
      startX + 35 + (optW + gap) * 2,
      startY + 140,
      optW,
      800,
      'light-violet',
      '🆎 CONCEPT C (Candidate Option 3)',
      'Score 1–5 per criterion and add rationale sticky notes below:'
    ),
    createSuggestedSticky(
      'dm_opt3_sug',
      startX + 60 + (optW + gap) * 2,
      startY + 240,
      'light-violet',
      'User Value: 4/5\nFeasibility: 2/5\nSpeed: 2/5\nTotal: 2.8 / 5.0'
    ),
    createBlankSticky('dm_opt3_b1', startX + 205 + (optW + gap) * 2, startY + 240, 'light-violet', 'Add score / note...'),
    createBlankSticky('dm_opt3_b2', startX + 60 + (optW + gap) * 2, startY + 385, 'light-violet', ''),

    // Decision Matrix Stickers
    createSmileySticker('dm_stk_a', startX + 350, startY + 160, 'light-green', '🏆 Clear Winner (4.6)', 1.6, -3),
    createSmileySticker('dm_stk_b', startX + 830, startY + 160, 'yellow', '🥈 Safe Backup (3.7)', 1.3, 2),
    createSmileySticker('dm_stk_c', startX + 1310, startY + 160, 'light-violet', '🥉 Complex (2.8)', 1.25, -4),
  ]

  return shapes
}

// 24. Sprint Retrospective
function createRetrospectiveShapes(cx: number, cy: number) {
  const frameId = createShapeId('retro_frame')
  const frameW = 1520
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2
  const colW = 460
  const gap = 35

  const shapes: any[] = [
    ...createSideInstructionPanel('retro', startX, startY, {
      title: 'Sprint Retrospective',
      metaBadge: 'Test • Team Reflection • ⏱ 15–30 min',
      overview:
        'Reflect on your recent sprint in a psychologically safe space: celebrate wins, surface workflow bottlenecks, and commit to 2–3 concrete action items.',
      steps: [
        {
          title: 'Silent Brainstorming (5 min)',
          desc: 'Everyone silently adds sticky notes to What Went Well and What Needs Work.',
        },
        {
          title: 'Group Related Themes (5 min)',
          desc: 'Cluster similar sticky notes together and briefly read them aloud.',
        },
        {
          title: 'Vote on Top Bottlenecks (5 min)',
          desc: 'Identify the 2–3 most impactful friction points to solve as a team.',
        },
        {
          title: 'Assign Action Items (10 min)',
          desc: 'Write specific, owned commitments in Column 3 for the next sprint.',
        },
      ],
      tip: 'Focus on improving processes and tools—never blame individuals.',
      bankColors: ['light-green', 'orange', 'light-blue', 'yellow'],
    }),
    {
      id: frameId,
      type: 'frame',
      x: startX,
      y: startY,
      props: {
        w: frameW,
        h: frameH,
        name: '🔄 Sprint Retrospective — Team Reflection & Action Plan',
      },
    },

    // Col 1: What went well
    createOpenZone(
      'retro_col1',
      startX + 35,
      startY + 55,
      colW,
      885,
      'light-green',
      '🎉 What Went Well?',
      'What rituals, collaborations, or wins should we celebrate and keep doing?'
    ),
    createSuggestedSticky(
      'retro_n1',
      startX + 60,
      startY + 155,
      'light-green',
      'Rapid prototyping on a single shared board saved 2 days of alignment.'
    ),
    createBlankSticky('retro_b1_1', startX + 205, startY + 155, 'light-green', 'Add win...'),
    createBlankSticky('retro_b1_2', startX + 60, startY + 300, 'light-green', ''),

    // Col 2: What needs work
    createOpenZone(
      'retro_col2',
      startX + 35 + colW + gap,
      startY + 55,
      colW,
      885,
      'orange',
      '🚧 What Needs Improvement?',
      'Where did we hit friction, unclear specs, or avoidable delays this sprint?'
    ),
    createSuggestedSticky(
      'retro_n2',
      startX + 60 + colW + gap,
      startY + 155,
      'orange',
      'Involve QA and engineering earlier during Wednesday storyboard reviews.'
    ),
    createBlankSticky('retro_b2_1', startX + 205 + colW + gap, startY + 155, 'orange', 'Add friction point...'),
    createBlankSticky('retro_b2_2', startX + 60 + colW + gap, startY + 300, 'yellow', ''),

    // Col 3: Action Items
    createOpenZone(
      'retro_col3',
      startX + 35 + (colW + gap) * 2,
      startY + 55,
      colW,
      885,
      'light-blue',
      '🚀 Action Items & Owners',
      'What concrete changes will we commit to in the next sprint, and who owns each?'
    ),
    createSuggestedSticky(
      'retro_n3',
      startX + 60 + (colW + gap) * 2,
      startY + 155,
      'light-blue',
      '[Owner: Design Lead] Run a 15-min Friday usability test on every new template.'
    ),
    createBlankSticky('retro_b3_1', startX + 205 + (colW + gap) * 2, startY + 155, 'light-blue', 'Add action + owner...'),
    createBlankSticky('retro_b3_2', startX + 60 + (colW + gap) * 2, startY + 300, 'light-blue', ''),

    // Retrospective Stickers
    createSmileySticker('retro_stk_win', startX + 360, startY + 75, 'light-green', '🎉 High Five!', 1.5, -4),
    createSmileySticker('retro_stk_friction', startX + 860, startY + 75, 'orange', '🚧 Bottleneck', 1.35, 3),
    createSmileySticker('retro_stk_action', startX + 1360, startY + 75, 'light-blue', '🚀 Committed Fix', 1.55, -2),
  ]

  return shapes
}

// =====================================================================
// PHASE 6: SHARE — Show what changed, and why
// =====================================================================

// 25. Storyboard
function createStoryboardShapes(cx: number, cy: number) {
  const frameId = createShapeId('storyboard_frame')
  const frameW = 1640
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2
  const panelW = 375
  const gap = 23

  const panels = [
    {
      num: 'Scene 1 • The Trigger & Struggle',
      prompt: 'Where is the user and what real-world problem triggers their need?',
      sug: 'Designer needs to run a workshop in 5 minutes without setup clutter.',
      color: 'light-red',
    },
    {
      num: 'Scene 2 • Discovery & Entry',
      prompt: 'How do they launch or encounter your solution at the moment of need?',
      sug: 'Opens Parchment template gallery and previews a clean studio board.',
      color: 'yellow',
    },
    {
      num: 'Scene 3 • Core Interaction',
      prompt: 'What key action do they take inside the product to solve their problem?',
      sug: 'Follows the left-side guide and drags stickies into open workspace zones.',
      color: 'light-blue',
    },
    {
      num: 'Scene 4 • Resolution & Outcome',
      prompt: 'How does their workflow improve and how do they feel afterward?',
      sug: 'Team finishes aligned in 25 minutes and exports the completed board.',
      color: 'light-green',
    },
  ]

  const shapes: any[] = [
    ...createSideInstructionPanel('storyboard', startX, startY, {
      title: 'User Experience Storyboard',
      metaBadge: 'Share • Narrative Flow • ⏱ 25–45 min',
      overview:
        'Tell the human story of your product across 4 visual scenes: The Struggle, Discovery, Core Interaction, and Joyful Resolution.',
      steps: [
        {
          title: 'Set the Real-World Context (Scene 1)',
          desc: 'Show the user’s environment and frustration before your product.',
        },
        {
          title: 'Show the Turning Point (Scene 2 & 3)',
          desc: 'Sketch how the user discovers and interacts with your core feature.',
        },
        {
          title: 'Highlight the Outcome (Scene 4)',
          desc: 'Show the tangible benefit and emotional relief at the end.',
        },
        {
          title: 'Add Captions & Dialogue below',
          desc: 'Use the bottom zones for narrative notes, quotes, and emotions.',
        },
      ],
      tip: 'Simple stick figures and speech bubbles communicate user empathy better than polished UI mocks.',
      bankColors: ['light-red', 'yellow', 'light-blue', 'light-green'],
    }),
    {
      id: frameId,
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '🎬 Storyboard — 4-Scene User Journey Narrative' },
    },
    // Storyboard Scene Narrative Stickers
    createSmileySticker('sb_stk_1', startX + 270, startY + 75, 'light-red', '😫 The Struggle', 1.3, -4),
    createSmileySticker('sb_stk_2', startX + 665, startY + 75, 'yellow', '💡 Discovery', 1.25, 3),
    createSmileySticker('sb_stk_3', startX + 1060, startY + 75, 'light-blue', '⚡ In Flow', 1.35, -2),
    createSmileySticker('sb_stk_4', startX + 1455, startY + 75, 'light-green', '🎉 Victory & Relief!', 1.6, 4),
  ]

  panels.forEach((p, idx) => {
    const x = startX + 35 + idx * (panelW + gap)

    // Scene Header
    shapes.push(
      createHeaderCard(`sb_hdr_${idx}`, x, startY + 55, panelW, 54, p.color, p.num, 'Storyboard Frame', 'solid')
    )

    // Large Open Sketch Box
    shapes.push(
      createOpenZone(
        `sb_box_${idx}`,
        x,
        startY + 125,
        panelW,
        445,
        'grey',
        '✏️ Visual Scene Canvas',
        'Sketch scene, characters, or drop illustration here:',
        'none',
        'dashed'
      )
    )

    // Bottom Open Caption & Narrative Zone
    shapes.push(
      createOpenZone(
        `sb_caption_${idx}`,
        x,
        startY + 590,
        panelW,
        350,
        p.color,
        '💬 Scene Narrative & Emotion',
        p.prompt
      )
    )
    shapes.push(
      createSuggestedSticky(`sb_sug_${idx}`, x + 20, startY + 690, p.color, p.sug, 0.58)
    )
    shapes.push(
      createBlankSticky(`sb_blank_${idx}`, x + 155, startY + 690, p.color, 'Add caption...', 0.58)
    )
  })

  return shapes
}

// 26. Portfolio Review & Case Study Reflection
function createPortfolioReviewShapes(cx: number, cy: number) {
  const frameId = createShapeId('portfolio_frame')
  const frameW = 1480
  const frameH = 980
  const startX = cx - frameW / 2 + 160
  const startY = cy - frameH / 2
  const boxW = 690
  const boxH = 430

  const shapes: any[] = [
    ...createSideInstructionPanel('portfolio', startX, startY, {
      title: 'Portfolio Case Study',
      metaBadge: 'Share • Case Study Builder • ⏱ 30–60 min',
      overview:
        'Structure a compelling design portfolio case study across 4 quadrants: Problem & Context, Research Insights, Design Iterations, and Measurable Impact.',
      steps: [
        {
          title: 'Frame the Core Problem (Q1)',
          desc: 'State the user pain, business goal, your role, and key constraints.',
        },
        {
          title: 'Highlight Pivotal Insights (Q2)',
          desc: 'Show how user research or testing changed your initial assumptions.',
        },
        {
          title: 'Show Tradeoffs & Iterations (Q3)',
          desc: 'Drop before/after wireframes and explain why you chose the final design.',
        },
        {
          title: 'Quantify Outcomes & Learnings (Q4)',
          desc: 'Share metrics, user quotes, and what you would do differently next time.',
        },
      ],
      tip: 'Hiring managers care most about your thinking and tradeoffs in Q2 & Q3—not just final screenshots.',
      bankColors: ['light-red', 'light-green', 'light-blue', 'light-violet'],
    }),
    {
      id: frameId,
      type: 'frame',
      x: startX,
      y: startY,
      props: { w: frameW, h: frameH, name: '🏆 Portfolio Case Study & Project Reflection' },
    },

    // Q1: Challenge & Context
    createOpenZone(
      'pr_box_1',
      startX + 35,
      startY + 55,
      boxW,
      boxH,
      'light-red',
      '1. CONTEXT, ROLE & THE CORE CHALLENGE',
      'What problem were you solving, for whom, and under what timeline or technical constraints?'
    ),
    createSuggestedSticky('pr_sug_1', startX + 60, startY + 150, 'light-red', 'Lead Designer • 4-week sprint • Goal: Reduce onboarding drop-off.'),
    createBlankSticky('pr_b1_1', startX + 205, startY + 150, 'light-red', 'Add problem context...'),
    createBlankSticky('pr_b1_2', startX + 350, startY + 150, 'light-red', ''),

    // Q2: Research Insights
    createOpenZone(
      'pr_box_2',
      startX + 755,
      startY + 55,
      boxW,
      boxH,
      'light-green',
      '2. RESEARCH INSIGHTS & AHA MOMENTS',
      'What surprised you during user interviews? Which assumption was proven wrong?'
    ),
    createSuggestedSticky('pr_sug_2', startX + 780, startY + 150, 'light-green', 'Users didn’t want more text—they wanted 85% open space to think.'),
    createBlankSticky('pr_b2_1', startX + 925, startY + 150, 'light-green', 'Add key insight...'),
    createBlankSticky('pr_b2_2', startX + 1070, startY + 150, 'light-green', ''),

    // Q3: Solution Iterations
    createOpenZone(
      'pr_box_3',
      startX + 35,
      startY + 510,
      boxW,
      boxH,
      'light-blue',
      '3. EXPLORATIONS, TRADEOFFS & ITERATIONS',
      'Drop V1 vs V2 screenshots here. What options did you discard and why?'
    ),
    createSuggestedSticky('pr_sug_3', startX + 60, startY + 605, 'light-blue', 'Moved instructions to a neat left-hand board to free up the main canvas.'),
    createBlankSticky('pr_b3_1', startX + 205, startY + 605, 'light-blue', 'Add design decision...'),
    createBlankSticky('pr_b3_2', startX + 350, startY + 605, 'light-blue', ''),

    // Q4: Impact & Reflection
    createOpenZone(
      'pr_box_4',
      startX + 755,
      startY + 510,
      boxW,
      boxH,
      'light-violet',
      '4. OUTCOMES, METRICS & RETROSPECTIVE',
      'What was the measurable impact? What did you learn and what would you do next?'
    ),
    createSuggestedSticky('pr_sug_4', startX + 780, startY + 605, 'light-violet', '2x faster workshop kickoff • 100% positive usability feedback.'),
    createBlankSticky('pr_b4_1', startX + 925, startY + 605, 'light-violet', 'Add metric or learning...'),
    createBlankSticky('pr_b4_2', startX + 1070, startY + 605, 'light-violet', ''),

    // Portfolio Review Stickers
    createSmileySticker('pr_stk_1', startX + 540, startY + 75, 'light-red', '🎯 Problem Brief', 1.3, -3),
    createSmileySticker('pr_stk_2', startX + 1260, startY + 75, 'light-green', '💡 Aha! Insight', 1.5, 4),
    createSmileySticker('pr_stk_3', startX + 540, startY + 530, 'light-blue', '📐 Tradeoffs & Mocks', 1.35, 2),
    createSmileySticker('pr_stk_4', startX + 1260, startY + 530, 'light-violet', '🏆 2x Business Impact', 1.6, -4),
  ]

  return shapes
}


// =====================================================================
// REGISTRY: ALL 26 DESIGNER TOOLKITS (ORGANIZED BY 6 DESIGN THINKING PHASES)
// =====================================================================
const RAW_DESIGNER_TEMPLATES: DesignerTemplate[] = [
  // ---------------- PHASE 1: EMPATHIZE ----------------
  {
    id: 'user_persona',
    title: 'User Persona Profile',
    category: 'Empathize',
    badge: 'UX Research',
    difficulty: 'Intermediate',
    duration: '20-40m',
    description:
      'Archetype profile capturing user demographics, primary motivations, daily workflow frustrations, and high-impact product opportunities.',
    defaultBoardTitle: 'User Persona Profile',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="24" y="24" width="76" height="152" rx="6" fill="#ffffff" stroke="#a8a29e" stroke-width="1.5"/>
        <circle cx="62" cy="56" r="18" fill="#e5dfd0"/>
        <rect x="36" y="86" width="52" height="6" rx="3" fill="#ded8c7"/>
        <rect x="42" y="98" width="40" height="4" rx="2" fill="#e5dfd0"/>
        <rect x="114" y="24" width="182" height="42" rx="6" fill="#dcfce7" stroke="#86efac" stroke-width="1.5"/>
        <rect x="114" y="79" width="182" height="42" rx="6" fill="#fee2e2" stroke="#fca5a5" stroke-width="1.5"/>
        <rect x="114" y="134" width="182" height="42" rx="6" fill="#e0f2fe" stroke="#93c5fd" stroke-width="1.5"/>
      </svg>
    `,
    methodology: {
      overview:
        'A User Persona creates a composite archetype of your ideal or representative user based on empirical research. It bridges raw qualitative insights and strategic product design, making user motivations, pain points, and behaviors tangible for cross-functional teams.',
      origin: 'Alan Cooper — The Inmates Are Running the Asylum (1999)',
      whenToUse:
        'Use during project kickoffs, new feature conception, and design sprints to anchor team empathy, prevent self-referential design bias, and establish clear product prioritization criteria.',
      deliverable:
        'A living profile document detailing user context, core goals, workflow frictions, and actionable feature opportunities.',
      steps: [
        {
          step: 1,
          title: 'Synthesize Research Data',
          duration: '15m',
          description:
            'Review user interview transcripts, support tickets, and analytics to extract recurring behavioral patterns, attitudes, and job-to-be-done motivations.',
        },
        {
          step: 2,
          title: 'Define Persona Identity & Archetype',
          duration: '10m',
          description:
            'Give your persona a realistic name, job title, demographic background, and an authentic guiding quote that encapsulates their overarching mindset.',
        },
        {
          step: 3,
          title: 'Document Motivations & Behaviors',
          duration: '10m',
          description:
            'Detail what drives this person to use your product. What does a successful day look like? What tools do they rely on and what habits have they developed?',
        },
        {
          step: 4,
          title: 'Identify Critical Pains & Opportunities',
          duration: '10m',
          description:
            'Pinpoint the primary obstacles, anxieties, and friction points in their existing workflow, paired directly with high-leverage product opportunities.',
        },
      ],
      tips: [
        'Base personas strictly on observable user research, not team assumptions or stereotypical caricatures.',
        'Focus on behavioral traits and mental models rather than superficial demographic details like age or marital status.',
        'Keep the persona visible during design critiques: ask "Would Alex Morgan find this flow intuitive?"',
      ],
    },
    generateShapes: createUserPersonaShapes,
  },
  {
    id: 'empathy_map',
    title: 'Empathy Map',
    category: 'Empathize',
    badge: 'User Centered',
    difficulty: 'Beginner',
    duration: '15-30m',
    description:
      'Map what your user Says, Thinks, Does, and Feels around a central profile, paired with Pains and Gains.',
    defaultBoardTitle: 'Empathy Map',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="24" y="20" width="126" height="68" rx="6" fill="#e0f2fe" stroke="#93c5fd" stroke-width="1.5"/>
        <rect x="170" y="20" width="126" height="68" rx="6" fill="#f3e8ff" stroke="#d8b4fe" stroke-width="1.5"/>
        <circle cx="160" cy="98" r="22" fill="#fef08a" stroke="#facc15" stroke-width="1.5"/>
        <rect x="24" y="108" width="126" height="68" rx="6" fill="#dcfce7" stroke="#86efac" stroke-width="1.5"/>
        <rect x="170" y="108" width="126" height="68" rx="6" fill="#ffedd5" stroke="#fdba74" stroke-width="1.5"/>
      </svg>
    `,
    methodology: {
      overview:
        'An Empathy Map provides a 4-quadrant collaborative visualization of a user’s internal and external reality: Says, Thinks, Does, and Feels. It establishes a shared team understanding of customer needs and exposes latent psychological gaps between words and behaviors.',
      origin: 'Dave Gray — XPLANE / Gamestorming',
      whenToUse:
        'Best used immediately after customer interview sessions, usability testing, or field observations to unpack qualitative findings collaboratively as a team.',
      deliverable:
        'A comprehensive emotional and behavioral map identifying unspoken user tensions, acute pains, and desired gains.',
      steps: [
        {
          step: 1,
          title: 'Establish User Profile & Context',
          duration: '5m',
          description:
            'Place the target user or persona at the center. Define the specific scenario or task being analyzed.',
        },
        {
          step: 2,
          title: 'Populate SAYS & DOES (External Realm)',
          duration: '10m',
          description:
            'Add direct verbatim quotes heard in research into SAYS. Add physically observable actions and workarounds into DOES.',
        },
        {
          step: 3,
          title: 'Unpack THINKS & FEELS (Internal Realm)',
          duration: '10m',
          description:
            'Deduce internal beliefs, unvoiced reservations, anxieties, and emotional states. What worries them? What delights them?',
        },
        {
          step: 4,
          title: 'Synthesize Pains & Gains',
          duration: '10m',
          description:
            'Review the 4 quadrants to summarize the critical roadblocks (Pains) and the user’s ultimate aspirations and definition of success (Gains).',
        },
      ],
      tips: [
        'Pay special attention to tensions where what a user SAYS conflicts with what they actually DO — that friction is often where breakthrough innovation lies.',
        'Use direct quotes where possible rather than paraphrased interpretations.',
        'Conduct this exercise collaboratively with developers and product managers to align emotional investment.',
      ],
    },
    generateShapes: createEmpathyMapShapes,
  },
  {
    id: 'journey_map',
    title: 'Customer Journey Map',
    category: 'Empathize',
    badge: 'Experience Flow',
    difficulty: 'Intermediate',
    duration: '30-45m',
    description:
      'Trace experience across 5 chronological stages (Awareness to Advocacy) mapping user actions, touchpoints, and opportunities.',
    defaultBoardTitle: 'Customer Journey Map',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <path d="M 34 110 Q 94 60 154 110 T 286 100" fill="none" stroke="#3b82f6" stroke-width="2.5" stroke-dasharray="4 4"/>
        <circle cx="34" cy="110" r="5" fill="#3b82f6"/>
        <circle cx="94" cy="75" r="5" fill="#3b82f6"/>
        <circle cx="154" cy="110" r="5" fill="#3b82f6"/>
        <circle cx="214" cy="85" r="5" fill="#3b82f6"/>
        <circle cx="286" cy="100" r="5" fill="#3b82f6"/>
        <rect x="20" y="24" width="46" height="18" rx="3" fill="#fef08a"/>
        <rect x="76" y="24" width="46" height="18" rx="3" fill="#fed7aa"/>
        <rect x="132" y="24" width="46" height="18" rx="3" fill="#bbf7d0"/>
        <rect x="188" y="24" width="46" height="18" rx="3" fill="#bae6fd"/>
        <rect x="244" y="24" width="46" height="18" rx="3" fill="#e9d5ff"/>
      </svg>
    `,
    generateShapes: createJourneyMapShapes,
  },
  {
    id: 'stakeholder_map',
    title: 'Stakeholder Map',
    category: 'Empathize',
    badge: 'Ecosystem',
    difficulty: 'Intermediate',
    duration: '20-30m',
    description:
      'Concentric circles identifying core decision makers, direct collaborators, and external influencers affected by your design.',
    defaultBoardTitle: 'Stakeholder Map',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <circle cx="160" cy="100" r="80" fill="none" stroke="#93c5fd" stroke-width="2" stroke-dasharray="4 4"/>
        <circle cx="160" cy="100" r="52" fill="none" stroke="#86efac" stroke-width="2" stroke-dasharray="4 4"/>
        <circle cx="160" cy="100" r="26" fill="#fef08a" stroke="#facc15" stroke-width="2"/>
        <circle cx="120" cy="65" r="6" fill="#3b82f6"/>
        <circle cx="205" cy="75" r="6" fill="#10b981"/>
        <circle cx="190" cy="140" r="6" fill="#f59e0b"/>
        <circle cx="100" cy="130" r="6" fill="#8b5cf6"/>
      </svg>
    `,
    generateShapes: createStakeholderMapShapes,
  },
  {
    id: 'interview_planner',
    title: 'Interview Planner',
    category: 'Empathize',
    badge: 'Field Research',
    difficulty: 'Beginner',
    duration: '20-30m',
    description:
      'Structured interview guide for participant profiles, open-ended question prompts, and capturing unexpected quotes.',
    defaultBoardTitle: 'User Interview Planner',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="24" y="24" width="60" height="152" rx="5" fill="#e0f2fe" stroke="#93c5fd" stroke-width="1.5"/>
        <rect x="94" y="24" width="60" height="152" rx="5" fill="#dcfce7" stroke="#86efac" stroke-width="1.5"/>
        <rect x="164" y="24" width="60" height="152" rx="5" fill="#fef08a" stroke="#facc15" stroke-width="1.5"/>
        <rect x="234" y="24" width="60" height="152" rx="5" fill="#fed7aa" stroke="#fdba74" stroke-width="1.5"/>
      </svg>
    `,
    generateShapes: createInterviewPlannerShapes,
  },

  // ---------------- PHASE 2: DEFINE ----------------
  {
    id: 'double_diamond',
    title: 'Double Diamond Framework',
    category: 'Define',
    badge: 'Design Council',
    difficulty: 'Beginner',
    duration: '30-60m',
    description:
      'The iconic 4-stage British Design Council process (Discover, Define, Develop, Deliver) navigating divergent exploration and convergent validation.',
    defaultBoardTitle: 'Double Diamond Design Process',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="15" y="15" width="290" height="28" rx="4" fill="#ffffff" stroke="#e8e6e1" stroke-width="1"/>
        <line x1="87.5" y1="15" x2="87.5" y2="43" stroke="#efece6" stroke-width="1"/>
        <line x1="160" y1="15" x2="160" y2="185" stroke="#a8a29e" stroke-width="1.5"/>
        <line x1="232.5" y1="15" x2="232.5" y2="43" stroke="#efece6" stroke-width="1"/>
        <polygon points="35,115 95,55 155,115 95,175" fill="#eff6ff" stroke="#3b82f6" stroke-width="2"/>
        <line x1="95" y1="55" x2="95" y2="175" stroke="#a8a29e" stroke-width="1.5" stroke-dasharray="3 3"/>
        <polygon points="165,115 225,55 285,115 225,175" fill="#f5f3ff" stroke="#8b5cf6" stroke-width="2"/>
        <line x1="225" y1="55" x2="225" y2="175" stroke="#a8a29e" stroke-width="1.5" stroke-dasharray="3 3"/>
        <rect x="55" y="105" width="16" height="16" rx="2" fill="#ef4444"/>
        <rect x="75" y="105" width="16" height="16" rx="2" fill="#ef4444"/>
        <rect x="95" y="105" width="16" height="16" rx="2" fill="#ef4444"/>
        <rect x="25" y="107" width="20" height="16" rx="2" fill="#ffffff" stroke="#78716c" stroke-width="1"/>
        <rect x="150" y="107" width="20" height="16" rx="2" fill="#ffffff" stroke="#78716c" stroke-width="1"/>
        <rect x="275" y="107" width="20" height="16" rx="2" fill="#ffffff" stroke="#78716c" stroke-width="1"/>
      </svg>
    `,
    methodology: {
      overview:
        'The Double Diamond is a world-renowned design process framework developed by the British Design Council in 2004. It maps the innovation journey across two connected diamonds: Problem Space (finding the right problem to solve) and Solution Space (finding the right solution to build), systematically alternating between divergent thinking (going wide) and convergent thinking (focusing in).',
      origin: 'British Design Council (2004)',
      whenToUse:
        'Use when embarking on end-to-end design initiatives, kicking off product discovery, tackling complex or ambiguous user problems, or aligning cross-functional design, product, and engineering teams.',
      deliverable:
        'A validated, production-ready solution supported by clear user evidence and a focused problem definition brief.',
      steps: [
        {
          step: 1,
          title: '1. Discover (Diverge — Go Wide)',
          duration: '1-2 weeks',
          description:
            'Understand rather than assume what the issue is. Immerse in qualitative user interviews, desk research, competitor benchmarking, and contextual field inquiries without jumping to early conclusions.',
        },
        {
          step: 2,
          title: '2. Define (Converge — Focus In)',
          duration: '2-4 days',
          description:
            'Synthesize research observations, cluster themes, and isolate the core bottleneck. Articulate a precise Problem Definition brief and actionable "How Might We" framing statements.',
        },
        {
          step: 3,
          title: '3. Develop (Diverge — Go Wide)',
          duration: '1-2 weeks',
          description:
            'Explore multiple distinct solutions. Brainstorm concepts, seek cross-industry inspiration, co-design with multidisciplinary stakeholders, and build rapid low-fidelity interactive prototypes.',
        },
        {
          step: 4,
          title: '4. Deliver (Converge — Focus In)',
          duration: '1-2 weeks',
          description:
            'Test prototypes with target users in real conditions. Eliminate unviable concepts, iteratively refine the winning direction, finalize design specifications, and ship the solution.',
        },
      ],
      tips: [
        'Resist jumping directly into solutions during Diamond 1: fall in love with the problem before designing mockups.',
        'Use silent dot voting at the Problem Definition junction to ensure full stakeholder alignment before opening Diamond 2.',
        'Keep divergent phases strictly judgment-free: encourage volume, novel perspectives, and lateral thinking.',
        'In Deliver, celebrate discarded ideas: discovering what not to build saves months of engineering waste.',
      ],
    },
    generateShapes: createDoubleDiamondShapes,
  },
  {
    id: 'affinity_diagram',
    title: 'Affinity Diagram',
    category: 'Define',
    badge: 'Synthesis',
    difficulty: 'Intermediate',
    duration: '20-40m',
    description:
      'Cluster brainstormed findings, notes, and research into emerging thematic pillars to reveal clear core insights.',
    defaultBoardTitle: 'Affinity Diagram',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="24" y="24" width="60" height="152" rx="6" fill="#ffffff" stroke="#86efac" stroke-width="1.5"/>
        <rect x="94" y="24" width="60" height="152" rx="6" fill="#ffffff" stroke="#c084fc" stroke-width="1.5"/>
        <rect x="164" y="24" width="60" height="152" rx="6" fill="#ffffff" stroke="#93c5fd" stroke-width="1.5"/>
        <rect x="234" y="24" width="60" height="152" rx="6" fill="#ffffff" stroke="#fdba74" stroke-width="1.5"/>
        <rect x="30" y="50" width="48" height="30" rx="3" fill="#bbf7d0"/>
        <rect x="30" y="90" width="48" height="30" rx="3" fill="#bbf7d0"/>
        <rect x="100" y="50" width="48" height="30" rx="3" fill="#e9d5ff"/>
        <rect x="170" y="50" width="48" height="30" rx="3" fill="#bae6fd"/>
        <rect x="240" y="50" width="48" height="30" rx="3" fill="#fed7aa"/>
      </svg>
    `,
    generateShapes: createAffinityDiagramShapes,
  },
  {
    id: 'five_whys',
    title: 'Five Whys Root Cause',
    category: 'Define',
    badge: 'Problem Framing',
    difficulty: 'Intermediate',
    duration: '10-20m',
    description:
      'Descend 5 sequential levels of "Why?" to drill through surface symptoms down to actionable structural root causes.',
    defaultBoardTitle: 'Five Whys Root Cause Analysis',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="30" y="24" width="260" height="22" rx="4" fill="#fee2e2" stroke="#fca5a5" stroke-width="1.5"/>
        <rect x="42" y="54" width="236" height="20" rx="4" fill="#fef08a"/>
        <rect x="54" y="82" width="212" height="20" rx="4" fill="#fef08a"/>
        <rect x="66" y="110" width="188" height="20" rx="4" fill="#fef08a"/>
        <rect x="78" y="138" width="164" height="20" rx="4" fill="#fef08a"/>
        <rect x="90" y="166" width="140" height="22" rx="4" fill="#dcfce7" stroke="#86efac" stroke-width="1.5"/>
      </svg>
    `,
    methodology: {
      overview:
        'The Five Whys is an iterative interrogative technique developed by Sakichi Toyoda for Toyota Motor Corporation. By asking "Why?" five consecutive times, teams bypass superficial symptoms and expose the underlying procedural or systemic root cause.',
      origin: 'Sakichi Toyoda — Toyota Production System (TPS)',
      whenToUse:
        'Use when diagnosing product bugs, analyzing customer churn, resolving recurring design defects, or conducting sprint post-mortems.',
      deliverable:
        'An identified systemic root cause with a targeted, preventative countermeasure.',
      steps: [
        {
          step: 1,
          title: 'State the Problem Clearly',
          duration: '3m',
          description:
            'Write down the observable symptom in specific, objective terms without assigning premature blame.',
        },
        {
          step: 2,
          title: 'Ask the First Why?',
          duration: '3m',
          description:
            'Why did this specific symptom occur? Focus on verifiable physical or behavioural facts.',
        },
        {
          step: 3,
          title: 'Drill Down with Successive Whys',
          duration: '8m',
          description:
            'Take each answer and ask "Why did that happen?" Repeat for levels 2, 3, 4, and 5 until you reach a systemic process or architectural flaw.',
        },
        {
          step: 4,
          title: 'Formulate Preventative Countermeasure',
          duration: '5m',
          description:
            'Design an actionable countermeasure at the 5th level that structurally prevents the failure from recurring.',
        },
      ],
      tips: [
        'Distinguish between causes and symptoms: if your answer blames human error, ask why the system permitted that error.',
        'Focus on fixing processes, rituals, and architecture rather than reprimanding individuals.',
        'Stop when asking why produces no more actionable process insights (sometimes 3 or 4 whys is sufficient).',
      ],
    },
    generateShapes: createFiveWhysShapes,
  },
  {
    id: 'fishbone_diagram',
    title: 'Fishbone (Ishikawa) Diagram',
    category: 'Define',
    badge: 'Cause & Effect',
    difficulty: 'Intermediate',
    duration: '15-30m',
    description:
      'Map cause and effect across People, Process, Tools, Environment, Measurement, and Policies to solve systemic bottlenecks.',
    defaultBoardTitle: 'Fishbone Diagram',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <line x1="30" y1="100" x2="230" y2="100" stroke="#44403c" stroke-width="3"/>
        <polygon points="230,100 220,95 220,105" fill="#44403c"/>
        <rect x="235" y="75" width="60" height="50" rx="4" fill="#fee2e2" stroke="#f87171" stroke-width="1.5"/>
        <line x1="80" y1="100" x2="110" y2="45" stroke="#3b82f6" stroke-width="2"/>
        <line x1="140" y1="100" x2="170" y2="45" stroke="#10b981" stroke-width="2"/>
        <line x1="80" y1="100" x2="110" y2="155" stroke="#f59e0b" stroke-width="2"/>
        <line x1="140" y1="100" x2="170" y2="155" stroke="#8b5cf6" stroke-width="2"/>
      </svg>
    `,
    generateShapes: createFishboneShapes,
  },
  {
    id: 'swot_analysis',
    title: 'SWOT Analysis Matrix',
    category: 'Define',
    badge: 'Strategic Analysis',
    difficulty: 'Intermediate',
    duration: '15-30m',
    description:
      'Evaluate internal Strengths & Weaknesses alongside external Opportunities & Market Threats.',
    defaultBoardTitle: 'SWOT Analysis Matrix',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="30" y="24" width="120" height="70" rx="6" fill="#dcfce7" stroke="#86efac" stroke-width="1.5"/>
        <rect x="170" y="24" width="120" height="70" rx="6" fill="#fee2e2" stroke="#fca5a5" stroke-width="1.5"/>
        <rect x="30" y="106" width="120" height="70" rx="6" fill="#e0f2fe" stroke="#93c5fd" stroke-width="1.5"/>
        <rect x="170" y="106" width="120" height="70" rx="6" fill="#ffedd5" stroke="#fdba74" stroke-width="1.5"/>
        <text x="90" y="66" font-size="20" font-weight="bold" fill="#16a34a" text-anchor="middle">S</text>
        <text x="230" y="66" font-size="20" font-weight="bold" fill="#dc2626" text-anchor="middle">W</text>
        <text x="90" y="148" font-size="20" font-weight="bold" fill="#0284c7" text-anchor="middle">O</text>
        <text x="230" y="148" font-size="20" font-weight="bold" fill="#ea580c" text-anchor="middle">T</text>
      </svg>
    `,
    generateShapes: createSwotShapes,
  },
  {
    id: 'pov_statement',
    title: 'Point of View (POV) Statement',
    category: 'Define',
    badge: 'Problem Statement',
    difficulty: 'Beginner',
    duration: '10-15m',
    description:
      'Synthesize user research into a crisp, actionable problem definition using the Stanford d.school User + Need + Insight formula.',
    defaultBoardTitle: 'Point of View Statement',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="30" y="30" width="80" height="60" rx="5" fill="#fef08a" stroke="#facc15" stroke-width="1.5"/>
        <rect x="120" y="30" width="80" height="60" rx="5" fill="#bbf7d0" stroke="#86efac" stroke-width="1.5"/>
        <rect x="210" y="30" width="80" height="60" rx="5" fill="#e9d5ff" stroke="#d8b4fe" stroke-width="1.5"/>
        <rect x="30" y="110" width="260" height="60" rx="6" fill="#fed7aa" stroke="#fdba74" stroke-width="1.5"/>
      </svg>
    `,
    generateShapes: createPovShapes,
  },

  // ---------------- PHASE 3: IDEATE ----------------
  {
    id: 'crazy_eights',
    title: 'Crazy Eights Sprint',
    category: 'Ideate',
    badge: '⚡ Sprint Ready',
    difficulty: 'Beginner',
    duration: '8-15m',
    description:
      'Miro-style 8-card rapid ideation sprint (Idea V1 to V8 in 8 minutes) with prompt header and dot voting tray.',
    defaultBoardTitle: 'Crazy Eights Sprint',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="24" y="24" width="60" height="68" rx="5" fill="#ffffff" stroke="#a8a29e" stroke-width="1.5"/>
        <rect x="94" y="24" width="60" height="68" rx="5" fill="#ffffff" stroke="#a8a29e" stroke-width="1.5"/>
        <rect x="164" y="24" width="60" height="68" rx="5" fill="#ffffff" stroke="#a8a29e" stroke-width="1.5"/>
        <rect x="234" y="24" width="60" height="68" rx="5" fill="#ffffff" stroke="#a8a29e" stroke-width="1.5"/>
        <rect x="24" y="104" width="60" height="68" rx="5" fill="#ffffff" stroke="#a8a29e" stroke-width="1.5"/>
        <rect x="94" y="104" width="60" height="68" rx="5" fill="#ffffff" stroke="#a8a29e" stroke-width="1.5"/>
        <rect x="164" y="104" width="60" height="68" rx="5" fill="#ffffff" stroke="#a8a29e" stroke-width="1.5"/>
        <rect x="234" y="104" width="60" height="68" rx="5" fill="#ffffff" stroke="#a8a29e" stroke-width="1.5"/>
        <circle cx="34" cy="184" r="5" fill="#ef4444"/>
        <circle cx="48" cy="184" r="5" fill="#10b981"/>
        <circle cx="62" cy="184" r="5" fill="#3b82f6"/>
      </svg>
    `,
    methodology: {
      overview:
        'Crazy Eights is a fast-paced core Design Sprint exercise designed by Jake Knapp at Google Ventures. Each team member sketches eight distinct concepts in eight minutes, forcing the brain past familiar first thoughts into unconventional creative territory.',
      origin: 'Jake Knapp — Sprint: How to Solve Big Problems and Test New Ideas in Just Five Days (Google Ventures)',
      whenToUse:
        'Use when you have a defined problem or "How Might We" challenge and need a high volume of diverse visual ideas before converging on a solution.',
      deliverable:
        'A collection of 8 rough sketch concepts per participant, dot-voted and prioritized for wireframing and prototyping.',
      steps: [
        {
          step: 1,
          title: 'Review Challenge Prompt',
          duration: '2m',
          description:
            'Review the core user problem or HMW statement at the top of the board. Ensure all participants are aligned on the focal user need.',
        },
        {
          step: 2,
          title: 'Sketch 8 Ideas in 8 Minutes',
          duration: '8m',
          description:
            'Spend exactly 60 seconds per frame. Sketch one distinct idea in each of the 8 boxes. Don’t worry about drawing talent — rough stick figures, wireframes, and arrows are ideal.',
        },
        {
          step: 3,
          title: 'Rapid Round-Robin Tour',
          duration: '2m / person',
          description:
            'Each participant walks the team through their 8 sketches in under two minutes, sharing their intent without debate.',
        },
        {
          step: 4,
          title: 'Silent Dot Voting',
          duration: '3m',
          description:
            'Everyone grabs 2-3 colored dot stickers from the tray and places them silently on the most promising concepts.',
        },
      ],
      tips: [
        'Quantity over quality: it’s about getting concepts out of your head onto canvas fast, not fine art.',
        'Frames 1 through 3 are usually predictable first thoughts. The breakthrough innovation usually emerges in frames 5 through 8 when you are forced to stretch.',
        'Use words sparingly: let the sketch, interaction flow, and arrows communicate the core premise.',
      ],
    },
    generateShapes: createCrazyEightsShapes,
  },
  {
    id: 'scamper',
    title: 'SCAMPER Creative Ideation',
    category: 'Ideate',
    badge: 'Creative Thinking',
    difficulty: 'Intermediate',
    duration: '20-40m',
    description:
      '7 creative lenses: Substitute, Combine, Adapt, Modify, Put to other use, Eliminate, and Reverse.',
    defaultBoardTitle: 'SCAMPER Ideation Board',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="20" y="40" width="34" height="120" rx="4" fill="#e0f2fe" stroke="#93c5fd" stroke-width="1.5"/>
        <rect x="62" y="40" width="34" height="120" rx="4" fill="#dcfce7" stroke="#86efac" stroke-width="1.5"/>
        <rect x="104" y="40" width="34" height="120" rx="4" fill="#fef08a" stroke="#facc15" stroke-width="1.5"/>
        <rect x="146" y="40" width="34" height="120" rx="4" fill="#fed7aa" stroke="#fdba74" stroke-width="1.5"/>
        <rect x="188" y="40" width="34" height="120" rx="4" fill="#fee2e2" stroke="#fca5a5" stroke-width="1.5"/>
        <rect x="230" y="40" width="34" height="120" rx="4" fill="#f3e8ff" stroke="#d8b4fe" stroke-width="1.5"/>
        <rect x="272" y="40" width="34" height="120" rx="4" fill="#efe9db" stroke="#e8e6e1" stroke-width="1.5"/>
      </svg>
    `,
    methodology: {
      overview:
        'SCAMPER is an idea manipulation framework developed by Bob Eberle based on Alex Osborn’s creative brainstorming questions. It guides teams to evaluate an existing product through 7 distinct creative lenses to trigger unexpected innovations.',
      origin: 'Bob Eberle (1971) / Alex Osborn',
      whenToUse:
        'Use when product iteration feels stale, when looking for competitive differentiation, or during ideation workshops to break conventional thinking patterns.',
      deliverable:
        'A spectrum of innovative feature pivots and alternative architectural configurations.',
      steps: [
        {
          step: 1,
          title: 'Substitute & Combine',
          duration: '8m',
          description:
            'What materials, steps, or rules can be replaced? What separate tools or capabilities can be merged into a single harmonious flow?',
        },
        {
          step: 2,
          title: 'Adapt & Modify/Magnify',
          duration: '8m',
          description:
            'What inspiration from games, architecture, or nature can we adapt? What happens if we exaggerate, scale up, or heavily emphasize a subtle feature?',
        },
        {
          step: 3,
          title: 'Put to Another Use & Eliminate',
          duration: '8m',
          description:
            'How might an entirely different audience (e.g. beginners, power users) use this? What is the single most radical element we can remove to streamline it?',
        },
        {
          step: 4,
          title: 'Reverse & Rearrange',
          duration: '8m',
          description:
            'What if the order of operations was flipped upside down? What if the user started at the end rather than the beginning?',
        },
      ],
      tips: [
        'Don’t filter thoughts for feasibility during the initial pass — let absurd ideas trigger viable breakthroughs.',
        'Eliminate is often the highest-ROI prompt: stripping away clutter yields modern, delightful UX.',
      ],
    },
    generateShapes: createScamperShapes,
  },
  {
    id: 'six_thinking_hats',
    title: 'Six Thinking Hats',
    category: 'Ideate',
    badge: 'De Bono Perspectives',
    difficulty: 'Advanced',
    duration: '30-60m',
    description:
      'Look at challenges through 6 cognitive perspectives: White (Facts), Red (Feelings), Black (Risks), Yellow (Benefits), Green (Creativity), and Blue (Process).',
    defaultBoardTitle: 'Six Thinking Hats Session',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <circle cx="65" cy="65" r="22" fill="#efe9db" stroke="#a8a29e" stroke-width="2"/>
        <circle cx="160" cy="65" r="22" fill="#fee2e2" stroke="#ef4444" stroke-width="2"/>
        <circle cx="255" cy="65" r="22" fill="#1c1917" stroke="#0f172a" stroke-width="2"/>
        <circle cx="65" cy="135" r="22" fill="#fef08a" stroke="#eab308" stroke-width="2"/>
        <circle cx="160" cy="135" r="22" fill="#dcfce7" stroke="#22c55e" stroke-width="2"/>
        <circle cx="255" cy="135" r="22" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
      </svg>
    `,
    generateShapes: createSixHatsShapes,
  },
  {
    id: 'reverse_brainstorm',
    title: 'Reverse Brainstorming',
    category: 'Ideate',
    badge: 'Inversion Method',
    difficulty: 'Intermediate',
    duration: '15-30m',
    description:
      'Brainstorm the absolute worst ways to cause the problem first, then invert every flaw into a brilliant solution.',
    defaultBoardTitle: 'Reverse Brainstorming Session',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="25" y="30" width="115" height="140" rx="6" fill="#fee2e2" stroke="#f87171" stroke-width="1.5"/>
        <line x1="148" y1="100" x2="172" y2="100" stroke="#44403c" stroke-width="2"/>
        <polygon points="172,100 166,96 166,104" fill="#44403c"/>
        <rect x="180" y="30" width="115" height="140" rx="6" fill="#dcfce7" stroke="#4ade80" stroke-width="1.5"/>
      </svg>
    `,
    generateShapes: createReverseBrainstormShapes,
  },
  {
    id: 'lotus_diagram',
    title: 'Lotus Diagram Idea Expansion',
    category: 'Ideate',
    badge: 'Idea Expansion',
    difficulty: 'Intermediate',
    duration: '25-45m',
    description:
      'Surround a central problem statement with 8 distinct theme boxes, radiating out into actionable sub-ideas.',
    defaultBoardTitle: 'Lotus Blossom Diagram',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="125" y="65" width="70" height="70" rx="4" fill="#fef08a" stroke="#eab308" stroke-width="2"/>
        <rect x="45" y="15" width="60" height="40" rx="3" fill="#e0f2fe"/>
        <rect x="130" y="15" width="60" height="40" rx="3" fill="#e0f2fe"/>
        <rect x="215" y="15" width="60" height="40" rx="3" fill="#e0f2fe"/>
        <rect x="45" y="80" width="60" height="40" rx="3" fill="#e0f2fe"/>
        <rect x="215" y="80" width="60" height="40" rx="3" fill="#e0f2fe"/>
        <rect x="45" y="145" width="60" height="40" rx="3" fill="#e0f2fe"/>
        <rect x="130" y="145" width="60" height="40" rx="3" fill="#e0f2fe"/>
        <rect x="215" y="145" width="60" height="40" rx="3" fill="#e0f2fe"/>
      </svg>
    `,
    generateShapes: createLotusShapes,
  },

  // ---------------- PHASE 4: PROTOTYPE ----------------
  {
    id: 'wireframe_flow',
    title: 'Mobile Wireframe Flow',
    category: 'Prototype',
    badge: 'Mobile UI/UX',
    difficulty: 'Intermediate',
    duration: '20-40m',
    description:
      '3-screen progressive mobile wireframe framework with hero media, content feeds, CTA buttons, and directional arrows.',
    defaultBoardTitle: 'Mobile Wireframe Flow',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="24" y="24" width="70" height="152" rx="6" fill="#ffffff" stroke="#78716c" stroke-width="1.5"/>
        <rect x="124" y="24" width="70" height="152" rx="6" fill="#ffffff" stroke="#78716c" stroke-width="1.5"/>
        <rect x="224" y="24" width="70" height="152" rx="6" fill="#ffffff" stroke="#78716c" stroke-width="1.5"/>
        <path d="M98 100 L118 100 M113 95 L118 100 L113 105" stroke="#3b82f6" stroke-width="2" stroke-linecap="round"/>
        <path d="M198 100 L218 100 M213 95 L218 100 L213 105" stroke="#3b82f6" stroke-width="2" stroke-linecap="round"/>
      </svg>
    `,
    generateShapes: createWireframeFlowShapes,
  },
  {
    id: 'value_prop_canvas',
    title: 'Value Proposition Canvas',
    category: 'Prototype',
    badge: 'Strategyzer',
    difficulty: 'Intermediate',
    duration: '20-40m',
    description:
      'Map your product features and pain relievers directly against customer jobs, pains, and gains to confirm product-market fit.',
    defaultBoardTitle: 'Value Proposition Canvas',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="30" y="30" width="115" height="140" rx="6" fill="#e0f2fe" stroke="#3b82f6" stroke-width="2"/>
        <circle cx="230" cy="100" r="70" fill="#dcfce7" stroke="#10b981" stroke-width="2"/>
        <path d="M150 100 L158 100" stroke="#44403c" stroke-width="2"/>
      </svg>
    `,
    generateShapes: createValuePropShapes,
  },
  {
    id: 'mood_board',
    title: 'Mood Board & Visual Direction',
    category: 'Prototype',
    badge: 'Visual Direction',
    difficulty: 'Beginner',
    duration: '20-40m',
    description:
      'Collage container with dropzones for hero imagery, typography specimens, color swatches, and design vibe keywords.',
    defaultBoardTitle: 'Design Mood Board',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="25" y="25" width="110" height="90" rx="4" fill="#ffffff" stroke="#a8a29e" stroke-dasharray="3 3"/>
        <rect x="145" y="25" width="80" height="90" rx="4" fill="#ffffff" stroke="#a8a29e" stroke-dasharray="3 3"/>
        <rect x="235" y="25" width="60" height="40" rx="4" fill="#fef08a"/>
        <rect x="235" y="75" width="60" height="40" rx="4" fill="#e9d5ff"/>
        <rect x="25" y="125" width="270" height="50" rx="4" fill="#bae6fd"/>
      </svg>
    `,
    generateShapes: createMoodBoardShapes,
  },
  {
    id: 'design_sprint_planning',
    title: '5-Day Design Sprint Plan',
    category: 'Prototype',
    badge: 'Google Ventures',
    difficulty: 'Advanced',
    duration: '60+ min',
    description:
      'Full 5-day structured sprint tracker: Mon (Map), Tue (Sketch), Wed (Decide), Thu (Prototype), Fri (Test).',
    defaultBoardTitle: 'Design Sprint Planning',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="20" y="30" width="48" height="140" rx="4" fill="#e0f2fe" stroke="#93c5fd" stroke-width="1.5"/>
        <rect x="78" y="30" width="48" height="140" rx="4" fill="#dcfce7" stroke="#86efac" stroke-width="1.5"/>
        <rect x="136" y="30" width="48" height="140" rx="4" fill="#fef08a" stroke="#facc15" stroke-width="1.5"/>
        <rect x="194" y="30" width="48" height="140" rx="4" fill="#fed7aa" stroke="#fdba74" stroke-width="1.5"/>
        <rect x="252" y="30" width="48" height="140" rx="4" fill="#f3e8ff" stroke="#d8b4fe" stroke-width="1.5"/>
      </svg>
    `,
    generateShapes: createDesignSprintShapes,
  },

  // ---------------- PHASE 5: TEST ----------------
  {
    id: 'feedback_capture_grid',
    title: 'Feedback Capture Grid',
    category: 'Test',
    badge: 'User Testing',
    difficulty: 'Beginner',
    duration: '10-20m',
    description:
      'Organize real user feedback across 4 quadrants: Likes (👍), Criticisms/Wishes (💡), Questions (❓), and Ideas (🚀).',
    defaultBoardTitle: 'Feedback Capture Grid',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="30" y="24" width="120" height="70" rx="6" fill="#dcfce7" stroke="#86efac" stroke-width="1.5"/>
        <rect x="170" y="24" width="120" height="70" rx="6" fill="#fee2e2" stroke="#fca5a5" stroke-width="1.5"/>
        <rect x="30" y="106" width="120" height="70" rx="6" fill="#e0f2fe" stroke="#93c5fd" stroke-width="1.5"/>
        <rect x="170" y="106" width="120" height="70" rx="6" fill="#fef08a" stroke="#facc15" stroke-width="1.5"/>
        <text x="90" y="65" font-size="18" text-anchor="middle">👍</text>
        <text x="230" y="65" font-size="18" text-anchor="middle">💡</text>
        <text x="90" y="148" font-size="18" text-anchor="middle">❓</text>
        <text x="230" y="148" font-size="18" text-anchor="middle">🚀</text>
      </svg>
    `,
    generateShapes: createFeedbackGridShapes,
  },
  {
    id: 'pmi_chart',
    title: 'PMI Chart (Plus, Minus, Interesting)',
    category: 'Test',
    badge: 'Evaluation',
    difficulty: 'Beginner',
    duration: '10-20m',
    description:
      'Quick 3-column evaluation framework to balance praise, concerns, and open curiosity about any design proposal.',
    defaultBoardTitle: 'PMI Evaluation Chart',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="25" y="24" width="80" height="152" rx="6" fill="#dcfce7" stroke="#86efac" stroke-width="1.5"/>
        <rect x="120" y="24" width="80" height="152" rx="6" fill="#fee2e2" stroke="#fca5a5" stroke-width="1.5"/>
        <rect x="215" y="24" width="80" height="152" rx="6" fill="#fef08a" stroke="#facc15" stroke-width="1.5"/>
        <text x="65" y="55" font-size="20" font-weight="bold" fill="#16a34a" text-anchor="middle">+</text>
        <text x="160" y="55" font-size="20" font-weight="bold" fill="#dc2626" text-anchor="middle">-</text>
        <text x="255" y="55" font-size="20" font-weight="bold" fill="#ca8a04" text-anchor="middle">?</text>
      </svg>
    `,
    generateShapes: createPmiChartShapes,
  },
  {
    id: 'priority_matrix',
    title: '2x2 Priority Matrix (Impact vs Effort)',
    category: 'Test',
    badge: 'Prioritization',
    difficulty: 'Beginner',
    duration: '15-25m',
    description:
      'Effort vs Impact quadrants: Quick Wins (Do first!), Strategic Bets, Fill-ins, and Time Sinks to decide what to build.',
    defaultBoardTitle: '2x2 Priority Matrix',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="30" y="24" width="120" height="70" rx="6" fill="#dcfce7" stroke="#86efac" stroke-width="1.5"/>
        <rect x="170" y="24" width="120" height="70" rx="6" fill="#dbeafe" stroke="#93c5fd" stroke-width="1.5"/>
        <rect x="30" y="106" width="120" height="70" rx="6" fill="#fef08a" stroke="#fde047" stroke-width="1.5"/>
        <rect x="170" y="106" width="120" height="70" rx="6" fill="#fee2e2" stroke="#fca5a5" stroke-width="1.5"/>
        <line x1="160" y1="16" x2="160" y2="184" stroke="#a8a29e" stroke-width="1.5" stroke-dasharray="3 3"/>
        <line x1="20" y1="100" x2="300" y2="100" stroke="#a8a29e" stroke-width="1.5" stroke-dasharray="3 3"/>
      </svg>
    `,
    methodology: {
      overview:
        'The 2x2 Priority Matrix evaluates design ideas and backlog features across two axes: Expected Impact (Vertical) vs Implementation Effort (Horizontal). It partitions work into four tactical quadrants: Quick Wins, Major Strategic Bets, Fill-Ins, and Thankless Time Sinks.',
      whenToUse:
        'Use at the end of design sprints, quarterly roadmap planning, or backlog grooming sessions to align teams on what to build next without endless debate.',
      deliverable:
        'A prioritized action list categorizing features into immediate sprint candidates vs long-term bets.',
      steps: [
        {
          step: 1,
          title: 'Inventory All Ideas',
          duration: '5m',
          description:
            'Gather all proposed features or sprint concepts on sticky notes in an unassigned parking lot beside the grid.',
        },
        {
          step: 2,
          title: 'Assess Impact Relative to User Value',
          duration: '10m',
          description:
            'Move stickies vertically up or down based on how much value, speed, or joy they unlock for users.',
        },
        {
          step: 3,
          title: 'Assess Technical & Design Effort',
          duration: '10m',
          description:
            'Move stickies horizontally left (Low Effort) or right (High Effort) in consultation with engineering and QA.',
        },
        {
          step: 4,
          title: 'Commit to Actionable Quadrants',
          duration: '5m',
          description:
            'Greenlight Quick Wins (Top-Left) immediately. Scope and de-risk Major Bets (Top-Right). Strictly discard or defer Low-Impact/High-Effort Time Sinks.',
        },
      ],
      tips: [
        'Place stickies relative to each other rather than seeking absolute metrics — comparison makes consensus faster.',
        'Always involve both designers and engineers to ensure Effort ratings reflect realistic technical constraints.',
      ],
    },
    generateShapes: createPriorityMatrixShapes,
  },
  {
    id: 'decision_matrix',
    title: 'Decision Matrix (Scoring)',
    category: 'Test',
    badge: 'Weighted Scoring',
    difficulty: 'Intermediate',
    duration: '20-40m',
    description:
      'Score competing concepts against weighted criteria (Usability, Feasibility, Speed, Value) to make objective, defensible choices.',
    defaultBoardTitle: 'Decision Matrix Scoring',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="25" y="25" width="270" height="30" rx="4" fill="#e0f2fe" stroke="#93c5fd"/>
        <rect x="25" y="65" width="80" height="110" rx="4" fill="#dcfce7" stroke="#86efac"/>
        <rect x="120" y="65" width="80" height="110" rx="4" fill="#fef08a" stroke="#facc15"/>
        <rect x="215" y="65" width="80" height="110" rx="4" fill="#fee2e2" stroke="#fca5a5"/>
      </svg>
    `,
    generateShapes: createDecisionMatrixShapes,
  },
  {
    id: 'retrospective',
    title: 'Sprint Retrospective',
    category: 'Test',
    badge: 'Agile Review',
    difficulty: 'Beginner',
    duration: '15-30m',
    description:
      '3-column review format: What Went Well 🎉, What Needs Work 🚧, and Action Items 🚀 for continuous improvement.',
    defaultBoardTitle: 'Sprint Retrospective',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="24" y="24" width="82" height="152" rx="6" fill="#ffffff" stroke="#86efac" stroke-width="1.5"/>
        <rect x="118" y="24" width="82" height="152" rx="6" fill="#ffffff" stroke="#fdba74" stroke-width="1.5"/>
        <rect x="212" y="24" width="82" height="152" rx="6" fill="#ffffff" stroke="#93c5fd" stroke-width="1.5"/>
        <rect x="32" y="32" width="66" height="18" rx="3" fill="#dcfce7"/>
        <rect x="126" y="32" width="66" height="18" rx="3" fill="#ffedd5"/>
        <rect x="220" y="32" width="66" height="18" rx="3" fill="#dbeafe"/>
        <rect x="32" y="60" width="55" height="35" rx="3" fill="#bbf7d0"/>
        <rect x="126" y="60" width="55" height="35" rx="3" fill="#fef08a"/>
        <rect x="220" y="60" width="55" height="35" rx="3" fill="#bae6fd"/>
      </svg>
    `,
    methodology: {
      overview:
        'A Sprint Retrospective is a cornerstone agile inspection ritual that provides a psychologically safe space for teams to reflect on recent work rituals, identify bottlenecks, celebrate wins, and commit to continuous process improvements.',
      origin: 'Agile Manifesto / Scrum Guide (Norm Kerth — Prime Directive)',
      whenToUse:
        'Run at the conclusion of every design sprint, product release, or feature milestone before commencing new work.',
      deliverable:
        'A concise list of 2-3 high-priority, actionable process commitments assigned to specific team champions.',
      steps: [
        {
          step: 1,
          title: 'Prime Directive & Silent Generation',
          duration: '5m',
          description:
            'Remind everyone that all team members did the best job possible given their context. Team members silently write sticky notes across What Went Well, What Needs Work, and New Ideas.',
        },
        {
          step: 2,
          title: 'Group & Cluster Thematic Patterns',
          duration: '5m',
          description:
            'Group related sticky notes together on the canvas to highlight common systemic patterns.',
        },
        {
          step: 3,
          title: 'Dot Vote on Key Discussion Topics',
          duration: '5m',
          description:
            'Each participant places 3 votes on the topics they consider most urgent to address as a team.',
        },
        {
          step: 4,
          title: 'Formulate Concrete Action Items',
          duration: '10m',
          description:
            'Debate root solutions and assign specific, measurable action items to team champions for the upcoming sprint.',
        },
      ],
      tips: [
        'Protect psychological safety: focus on systemic processes and tools, never interpersonal blaming.',
        'Cap commitments to 2 or 3 high-impact items so the team actually follows through.',
      ],
    },
    generateShapes: createRetrospectiveShapes,
  },

  // ---------------- PHASE 6: SHARE ----------------
  {
    id: 'storyboard',
    title: 'Storyboard Narrative Sequence',
    category: 'Share',
    badge: 'Narrative Flow',
    difficulty: 'Intermediate',
    duration: '25-45m',
    description:
      'Sketch a 4-scene narrative showing user struggle, product discovery, interaction, and joyful resolution.',
    defaultBoardTitle: 'User Experience Storyboard',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="20" y="30" width="60" height="140" rx="5" fill="#ffffff" stroke="#facc15" stroke-width="1.5"/>
        <rect x="94" y="30" width="60" height="140" rx="5" fill="#ffffff" stroke="#facc15" stroke-width="1.5"/>
        <rect x="168" y="30" width="60" height="140" rx="5" fill="#ffffff" stroke="#facc15" stroke-width="1.5"/>
        <rect x="242" y="30" width="60" height="140" rx="5" fill="#ffffff" stroke="#facc15" stroke-width="1.5"/>
        <rect x="26" y="38" width="48" height="48" rx="3" fill="#fef08a"/>
        <rect x="100" y="38" width="48" height="48" rx="3" fill="#fef08a"/>
        <rect x="174" y="38" width="48" height="48" rx="3" fill="#fef08a"/>
        <rect x="248" y="38" width="48" height="48" rx="3" fill="#fef08a"/>
      </svg>
    `,
    methodology: {
      overview:
        'A User Experience Storyboard adapts comic-book cinematography to communicate product utility. It illustrates how a user experiences a real-world friction point, encounters your tool, interacts with the interface, and achieves an emotional breakthrough.',
      origin: 'Disney Studios / Airbnb Snow White Project',
      whenToUse:
        'Use when pitching product visions to executive stakeholders, aligning cross-functional teams around customer empathy, or evaluating end-to-end service journeys.',
      deliverable:
        'A compelling 4-frame visual narrative showcasing context, conflict, product intervention, and value realization.',
      steps: [
        {
          step: 1,
          title: 'Scene 1: Real-World Trigger & Frustration',
          duration: '10m',
          description:
            'Depict the user in their authentic environment experiencing an acute blocker, delay, or emotional anxiety.',
        },
        {
          step: 2,
          title: 'Scene 2: Discovery & First Encounter',
          duration: '10m',
          description:
            'Show how the user discovers or launches your product at the exact moment of need.',
        },
        {
          step: 3,
          title: 'Scene 3: Seamless Interaction Flow',
          duration: '10m',
          description:
            'Illustrate the primary affordance or action the user executes within the interface to solve their obstacle.',
        },
        {
          step: 4,
          title: 'Scene 4: Successful Resolution & Joy',
          duration: '10m',
          description:
            'Show the tangible positive outcome: saved time, eliminated stress, or empowered creative flow.',
        },
      ],
      tips: [
        'Focus on the human emotions in Scene 1 and Scene 4: showing relief and happiness makes features memorable.',
        'Keep drawings simple: stick figures with expressive facial expressions and speech bubbles convey more empathy than polished renders.',
      ],
    },
    generateShapes: createStoryboardShapes,
  },
  {
    id: 'portfolio_review',
    title: 'Portfolio Case Study Reflection',
    category: 'Share',
    badge: 'Case Study',
    difficulty: 'Advanced',
    duration: '30-60m',
    description:
      'Reflect on your portfolio project with 4 structured quadrants: Challenge & Context, Research Insights, Prototype Iterations, and Outcomes.',
    defaultBoardTitle: 'Portfolio Case Study Review',
    thumbnailSvg: `
      <svg viewBox="0 0 320 200" fill="none" xmlns="http://www.w3.org/2000/svg">
        <rect width="320" height="200" rx="10" fill="#faf9f6"/>
        <rect x="30" y="24" width="120" height="70" rx="6" fill="#fee2e2" stroke="#fca5a5" stroke-width="1.5"/>
        <rect x="170" y="24" width="120" height="70" rx="6" fill="#dcfce7" stroke="#86efac" stroke-width="1.5"/>
        <rect x="30" y="106" width="120" height="70" rx="6" fill="#e0f2fe" stroke="#93c5fd" stroke-width="1.5"/>
        <rect x="170" y="106" width="120" height="70" rx="6" fill="#f3e8ff" stroke="#d8b4fe" stroke-width="1.5"/>
        <text x="90" y="65" font-size="14" font-weight="bold" fill="#b91c1c" text-anchor="middle">CHALLENGE</text>
        <text x="230" y="65" font-size="14" font-weight="bold" fill="#15803d" text-anchor="middle">INSIGHTS</text>
        <text x="90" y="148" font-size="14" font-weight="bold" fill="#0369a1" text-anchor="middle">SOLUTION</text>
        <text x="230" y="148" font-size="14" font-weight="bold" fill="#7e22ce" text-anchor="middle">OUTCOMES</text>
      </svg>
    `,
    generateShapes: createPortfolioReviewShapes,
  },
]

function extractPlainTextLines(richText: any): string[] {
  if (!richText) return []
  if (typeof richText === 'string') return [richText]
  const lines: string[] = []
  if (richText.content && Array.isArray(richText.content)) {
    for (const p of richText.content) {
      if (!p.content || !Array.isArray(p.content)) {
        lines.push('')
        continue
      }
      const lineText = p.content.map((span: any) => span.text || '').join('')
      lines.push(lineText)
    }
  }
  return lines
}

function escapeXml(unsafe: string): string {
  if (!unsafe) return ''
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;')
}

/**
 * Generates an accurate SVG thumbnail from the template's actual canvas shapes,
 * applying the 20% zoomout rule so the layout floats with generous, immersive breathing room.
 */
export function generateTemplateThumbnailSvg(shapes: any[]): string {
  if (!shapes || shapes.length === 0) {
    return `<svg viewBox="0 0 340 200" fill="none" xmlns="http://www.w3.org/2000/svg"><rect width="340" height="200" rx="10" fill="#faf9f6"/></svg>`
  }

  let minX = Infinity
  let minY = Infinity
  let maxX = -Infinity
  let maxY = -Infinity

  for (const s of shapes) {
    const sx = s.x || 0
    const sy = s.y || 0
    let sw = s.props?.w || 140
    let sh = s.props?.h || 90

    if (s.type === 'note') {
      const baseW = s.meta?.aspect === '2x' ? 380 : 180
      const scale = s.props?.scale || 0.62
      sw = baseW * scale
      sh = 180 * scale
    } else if (s.type === 'line') {
      const p1 = s.props?.points?.a1 || { x: 0, y: 0 }
      const p2 = s.props?.points?.a2 || { x: 0, y: 0 }
      const x1 = sx + p1.x
      const y1 = sy + p1.y
      const x2 = sx + p2.x
      const y2 = sy + p2.y
      minX = Math.min(minX, x1, x2)
      minY = Math.min(minY, y1, y2)
      maxX = Math.max(maxX, x1, x2)
      maxY = Math.max(maxY, y1, y2)
      continue
    } else if (s.type === 'arrow') {
      const start = s.props?.start || { x: 0, y: 0 }
      const end = s.props?.end || { x: 0, y: 0 }
      const x1 = sx + start.x
      const y1 = sy + start.y
      const x2 = sx + end.x
      const y2 = sy + end.y
      minX = Math.min(minX, x1, x2)
      minY = Math.min(minY, y1, y2)
      maxX = Math.max(maxX, x1, x2)
      maxY = Math.max(maxY, y1, y2)
      continue
    }

    minX = Math.min(minX, sx)
    minY = Math.min(minY, sy)
    maxX = Math.max(maxX, sx + sw)
    maxY = Math.max(maxY, sy + sh)
  }

  if (minX === Infinity) {
    minX = 0
    minY = 0
    maxX = 340
    maxY = 200
  }

  const rawW = Math.max(maxX - minX, 320)
  const rawH = Math.max(maxY - minY, 200)

  // 20% zoomout rule: generous padding so template elements float with breathing room
  const padX = Math.max(rawW * 0.20, 60)
  const padY = Math.max(rawH * 0.20, 45)

  const vbMinX = Math.round(minX - padX)
  const vbMinY = Math.round(minY - padY)
  const vbW = Math.round(rawW + padX * 2)
  const vbH = Math.round(rawH + padY * 2)

  const sorted = sortTemplateShapesByLayer(shapes)
  let elements = ''

  for (const s of sorted) {
    const sx = s.x || 0
    const sy = s.y || 0
    const role = s.meta?.templateRole
    const lines = extractPlainTextLines(s.props?.richText)

    if (s.type === 'frame') {
      const fw = s.props?.w || 800
      const fh = s.props?.h || 600
      const frameName = escapeXml(s.props?.name || 'Section')
      elements += `<rect x="${sx}" y="${sy}" width="${fw}" height="${fh}" rx="10" fill="none" stroke="#e8e6e1" stroke-width="1.5" />`
      elements += `<text x="${sx + 14}" y="${sy + 24}" font-family="system-ui, -apple-system, sans-serif" font-size="14" font-weight="600" fill="#78716c">${frameName}</text>`
    } else if (role === 'side-card') {
      const sw = s.props?.w || 320
      const sh = s.props?.h || 560
      const title = escapeXml(lines[0] || 'INSTRUCTIONS')
      const badge = escapeXml(lines[1] || '')
      elements += `<rect x="${sx}" y="${sy}" width="${sw}" height="${sh}" rx="8" fill="#ffffff" stroke="#e8e6e1" stroke-width="1.5" />`
      elements += `<text x="${sx + 14}" y="${sy + 26}" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="700" fill="#0f172a">${title}</text>`
      if (badge) {
        elements += `<text x="${sx + 14}" y="${sy + 44}" font-family="system-ui, -apple-system, sans-serif" font-size="10.5" font-style="italic" fill="#78716c">${badge}</text>`
      }
      elements += `<line x1="${sx + 14}" y1="${sy + 54}" x2="${sx + sw - 14}" y2="${sy + 54}" stroke="#efece6" stroke-width="1" />`
      let currY = sy + 74
      for (let i = 2; i < Math.min(lines.length, 12); i++) {
        const text = lines[i]?.trim()
        if (!text) {
          currY += 8
          continue
        }
        const isHeader = text.includes('HOW TO') || text.includes('Supply')
        const isTip = text.startsWith('💡')
        const fontW = isHeader ? '700' : '400'
        const fontStyle = isTip ? 'italic' : 'normal'
        const color = isHeader ? '#44403c' : isTip ? '#475569' : '#78716c'
        const truncated = escapeXml(text.length > 38 ? text.slice(0, 36) + '...' : text)
        elements += `<text x="${sx + 14}" y="${currY}" font-family="system-ui, -apple-system, sans-serif" font-size="10" font-weight="${fontW}" font-style="${fontStyle}" fill="${color}">${truncated}</text>`
        currY += 16
      }
    } else if (role === 'zone') {
      const zw = s.props?.w || 300
      const zh = s.props?.h || 500
      const dash = s.props?.dash === 'dashed' ? 'stroke-dasharray="6 4"' : ''
      const isEllipse = s.props?.geo === 'ellipse'
      const title = escapeXml(lines[0] || '')
      const prompt = escapeXml(lines[1] || '')
      if (isEllipse) {
        elements += `<ellipse cx="${sx + zw / 2}" cy="${sy + zh / 2}" rx="${zw / 2}" ry="${zh / 2}" fill="#ffffff" stroke="#a8a29e" stroke-width="1.5" ${dash} />`
        if (title) {
          elements += `<text x="${sx + zw / 2}" y="${sy + zh / 2 - 4}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="600" fill="#1c1917">${title}</text>`
        }
        if (prompt) {
          const pTrunc = prompt.length > 40 ? prompt.slice(0, 38) + '...' : prompt
          elements += `<text x="${sx + zw / 2}" y="${sy + zh / 2 + 16}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="10.5" font-style="italic" fill="#78716c">${pTrunc}</text>`
        }
      } else {
        elements += `<rect x="${sx}" y="${sy}" width="${zw}" height="${zh}" rx="8" fill="#ffffff" stroke="#a8a29e" stroke-width="1.5" ${dash} />`
        if (title) {
          elements += `<text x="${sx + 14}" y="${sy + 26}" font-family="system-ui, -apple-system, sans-serif" font-size="13" font-weight="600" fill="#1c1917">${title}</text>`
        }
        if (prompt) {
          const pTrunc = prompt.length > 40 ? prompt.slice(0, 38) + '...' : prompt
          elements += `<text x="${sx + 14}" y="${sy + 44}" font-family="system-ui, -apple-system, sans-serif" font-size="10.5" font-style="italic" fill="#78716c">${pTrunc}</text>`
        }
      }
    } else if (role === 'header-card' || role === 'step-card') {
      const hw = s.props?.w || 260
      const hh = s.props?.h || 80
      const isEllipse = s.props?.geo === 'ellipse'
      const title = escapeXml(lines[0] || '')
      const sub = escapeXml(lines[1] || '')
      if (isEllipse) {
        elements += `<ellipse cx="${sx + hw / 2}" cy="${sy + hh / 2}" rx="${hw / 2}" ry="${hh / 2}" fill="#ffffff" stroke="#e8e6e1" stroke-width="1.5" />`
        if (title) {
          elements += `<text x="${sx + hw / 2}" y="${sy + hh / 2 + 4}" text-anchor="middle" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="700" fill="#0f172a">${title}</text>`
        }
      } else {
        elements += `<rect x="${sx}" y="${sy}" width="${hw}" height="${hh}" rx="8" fill="#ffffff" stroke="#e8e6e1" stroke-width="1.5" />`
        if (title) {
          elements += `<text x="${sx + 12}" y="${sy + 22}" font-family="system-ui, -apple-system, sans-serif" font-size="12" font-weight="700" fill="#0f172a">${title}</text>`
        }
        if (sub) {
          elements += `<text x="${sx + 12}" y="${sy + 38}" font-family="system-ui, -apple-system, sans-serif" font-size="10" font-style="italic" fill="#78716c">${sub}</text>`
        }
      }
    } else if (role === 'sticker' || s.meta?.sticker) {
      const emoji = s.meta?.emoji || '⭐️'
      const label = escapeXml(s.meta?.label || '')
      const stickerScale = s.meta?.scale || 1.0
      const colorName = s.props?.color || 'yellow'
      const colors: Record<string, { bg: string; stroke: string; text: string }> = {
        yellow: { bg: '#fef08a', stroke: '#fde047', text: '#713f12' },
        'light-green': { bg: '#bbf7d0', stroke: '#86efac', text: '#14532d' },
        green: { bg: '#bbf7d0', stroke: '#86efac', text: '#14532d' },
        'light-blue': { bg: '#bae6fd', stroke: '#7dd3fc', text: '#0c4a6e' },
        blue: { bg: '#bae6fd', stroke: '#7dd3fc', text: '#0c4a6e' },
        orange: { bg: '#fed7aa', stroke: '#fdba74', text: '#7c2d12' },
        'light-violet': { bg: '#e9d5ff', stroke: '#d8b4fe', text: '#581c87' },
        violet: { bg: '#e9d5ff', stroke: '#d8b4fe', text: '#581c87' },
        'light-red': { bg: '#fecaca', stroke: '#fca5a5', text: '#7f1d1d' },
        red: { bg: '#fecaca', stroke: '#fca5a5', text: '#7f1d1d' },
        grey: { bg: '#efe9db', stroke: '#ded8c7', text: '#44403c' },
      }
      const c = colors[colorName] || colors.yellow
      const rot = s.rotation ? `transform="rotate(${s.rotation} ${sx + 35} ${sy + 20})"` : ''
      const badgeW = label ? Math.round(115 * stickerScale) : Math.round(46 * stickerScale)
      const badgeH = Math.round(42 * stickerScale)
      const emojiSize = Math.round(20 * stickerScale)
      const fontSize = Math.round(11 * stickerScale)

      elements += `<g ${rot}>`
      elements += `<rect x="${sx}" y="${sy}" width="${badgeW}" height="${badgeH}" rx="${Math.round(badgeH / 2)}" fill="${c.bg}" stroke="${c.stroke}" stroke-width="1.5" />`
      if (label) {
        elements += `<text x="${sx + Math.round(10 * stickerScale)}" y="${sy + Math.round(26 * stickerScale)}" font-size="${emojiSize}">${emoji}</text>`
        elements += `<text x="${sx + Math.round(36 * stickerScale)}" y="${sy + Math.round(26 * stickerScale)}" font-family="system-ui, -apple-system, sans-serif" font-size="${fontSize}" font-weight="700" fill="${c.text}">${label}</text>`
      } else {
        elements += `<text x="${sx + badgeW / 2}" y="${sy + badgeH / 2 + Math.round(7 * stickerScale)}" text-anchor="middle" font-size="${emojiSize}">${emoji}</text>`
      }
      elements += `</g>`
    } else if (s.type === 'note' || role === 'sticky') {
      const baseW = s.meta?.aspect === '2x' ? 380 : 180
      const scale = s.props?.scale || 0.62
      const nw = baseW * scale
      const nh = 180 * scale
      const colorName = s.props?.color || 'yellow'
      const colors: Record<string, { bg: string; stroke: string; text: string }> = {
        yellow: { bg: '#fef08a', stroke: '#fde047', text: '#713f12' },
        'light-green': { bg: '#bbf7d0', stroke: '#86efac', text: '#14532d' },
        green: { bg: '#bbf7d0', stroke: '#86efac', text: '#14532d' },
        'light-blue': { bg: '#bae6fd', stroke: '#7dd3fc', text: '#0c4a6e' },
        blue: { bg: '#bae6fd', stroke: '#7dd3fc', text: '#0c4a6e' },
        orange: { bg: '#fed7aa', stroke: '#fdba74', text: '#7c2d12' },
        'light-violet': { bg: '#e9d5ff', stroke: '#d8b4fe', text: '#581c87' },
        violet: { bg: '#e9d5ff', stroke: '#d8b4fe', text: '#581c87' },
        'light-red': { bg: '#fecaca', stroke: '#fca5a5', text: '#7f1d1d' },
        red: { bg: '#fecaca', stroke: '#fca5a5', text: '#7f1d1d' },
        grey: { bg: '#efe9db', stroke: '#ded8c7', text: '#44403c' },
      }
      const c = colors[colorName] || colors.yellow
      elements += `<rect x="${sx}" y="${sy}" width="${nw}" height="${nh}" rx="4" fill="${c.bg}" stroke="${c.stroke}" stroke-width="1" />`
      if (lines[0]) {
        const text0 = escapeXml(lines[0].length > 18 ? lines[0].slice(0, 16) + '...' : lines[0])
        elements += `<text x="${sx + 8}" y="${sy + 18}" font-family="system-ui, -apple-system, sans-serif" font-size="10" font-weight="600" fill="${c.text}">${text0}</text>`
      }
      if (lines[1]) {
        const text1 = escapeXml(lines[1].length > 20 ? lines[1].slice(0, 18) + '...' : lines[1])
        elements += `<text x="${sx + 8}" y="${sy + 32}" font-family="system-ui, -apple-system, sans-serif" font-size="9" fill="${c.text}">${text1}</text>`
      }
    } else if (s.type === 'line') {
      const p1 = s.props?.points?.a1 || { x: 0, y: 0 }
      const p2 = s.props?.points?.a2 || { x: 0, y: 0 }
      const x1 = sx + p1.x
      const y1 = sy + p1.y
      const x2 = sx + p2.x
      const y2 = sy + p2.y
      const dash = s.props?.dash === 'dashed' ? 'stroke-dasharray="4 4"' : ''
      elements += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#a8a29e" stroke-width="2" ${dash} />`
    } else if (s.type === 'arrow') {
      const start = s.props?.start || { x: 0, y: 0 }
      const end = s.props?.end || { x: 0, y: 0 }
      const x1 = sx + start.x
      const y1 = sy + start.y
      const x2 = sx + end.x
      const y2 = sy + end.y
      elements += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="#a8a29e" stroke-width="2" />`
    } else if (s.type === 'geo') {
      const gw = s.props?.w || 140
      const gh = s.props?.h || 80
      const isEllipse = s.props?.geo === 'ellipse'
      if (isEllipse) {
        elements += `<ellipse cx="${sx + gw / 2}" cy="${sy + gh / 2}" rx="${gw / 2}" ry="${gh / 2}" fill="#ffffff" stroke="#a8a29e" stroke-width="1.5" />`
      } else {
        elements += `<rect x="${sx}" y="${sy}" width="${gw}" height="${gh}" rx="6" fill="#ffffff" stroke="#a8a29e" stroke-width="1.5" />`
      }
    }
  }

  return `<svg viewBox="${vbMinX} ${vbMinY} ${vbW} ${vbH}" fill="none" xmlns="http://www.w3.org/2000/svg"><rect x="${vbMinX}" y="${vbMinY}" width="${vbW}" height="${vbH}" rx="10" fill="#faf9f6"/>${elements}</svg>`
}

export const DESIGNER_TEMPLATES: DesignerTemplate[] = RAW_DESIGNER_TEMPLATES.map((tpl) => {
  const layeredGenerator = (cx: number, cy: number) => sortTemplateShapesByLayer(tpl.generateShapes(cx, cy))
  let generatedThumbnail = tpl.thumbnailSvg
  try {
    generatedThumbnail = generateTemplateThumbnailSvg(layeredGenerator(0, 0))
  } catch (err) {
    console.warn('Failed to generate thumbnail for template:', tpl.id, err)
  }
  return {
    ...tpl,
    generateShapes: layeredGenerator,
    thumbnailSvg: generatedThumbnail,
  }
})
