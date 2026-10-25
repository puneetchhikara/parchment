import { createShapeId, type TLShapePartial, AssetRecordType } from 'tldraw'
import { toRichText } from '@tldraw/tlschema'

export const SAMPLE_BOARD_TITLE = 'Interaction Design | CD 2023 | Sem 5 | Monsoon 2025'

/**
 * Creates the exact board layout from the user's Miro screenshot
 */
export function createSampleMiroBoardShapes(): TLShapePartial[] {
  const shapes: TLShapePartial[] = []

  const colWidth = 460
  const colGap = 60
  const startX = 100
  const colX = (col: number) => startX + col * (colWidth + colGap)

  // ROW 1: Teams & References (y: 100)
  const r1Y = 100
  shapes.push(
    {
      id: createShapeId('frame_ref') as any,
      type: 'frame',
      x: colX(0),
      y: r1Y,
      props: { w: colWidth, h: 440, name: 'References & Design Tokens' },
    },
    {
      id: createShapeId('bookmark_m3') as any,
      type: 'bookmark',
      x: colX(0) + 20,
      y: r1Y + 40,
      props: {
        assetId: AssetRecordType.createId('material_design'),
        url: 'https://m3.material.io/foundations',
        w: 320,
        h: 360,
      },
    },
    {
      id: createShapeId('card_ref1') as any,
      type: 'geo',
      x: colX(0) + 355,
      y: r1Y + 40,
      props: { geo: 'rectangle', w: 85, h: 70, richText: toRichText('Design\nSystems'), color: 'blue', fill: 'semi' },
    },
    {
      id: createShapeId('card_ref2') as any,
      type: 'geo',
      x: colX(0) + 355,
      y: r1Y + 125,
      props: { geo: 'rectangle', w: 85, h: 70, richText: toRichText('Tokens'), color: 'violet', fill: 'semi' },
    },
    {
      id: createShapeId('frame_team1') as any,
      type: 'frame',
      x: colX(1),
      y: r1Y,
      props: { w: colWidth, h: 220, name: 'Team 1' },
    },
    {
      id: createShapeId('note_t1_1') as any,
      type: 'note',
      x: colX(1) + 25,
      y: r1Y + 40,
      props: { color: 'yellow', richText: toRichText('Aditi\nLead Research'), size: 's' },
    },
    {
      id: createShapeId('note_t1_2') as any,
      type: 'note',
      x: colX(1) + 155,
      y: r1Y + 40,
      props: { color: 'light-green', richText: toRichText('Swadha\nUI Designer'), size: 's' },
    },
    {
      id: createShapeId('frame_team2') as any,
      type: 'frame',
      x: colX(2),
      y: r1Y,
      props: { w: colWidth, h: 220, name: 'Team 2' },
    },
    {
      id: createShapeId('note_t2_1') as any,
      type: 'note',
      x: colX(2) + 25,
      y: r1Y + 40,
      props: { color: 'light-blue', richText: toRichText('Yana\nPrototyping'), size: 's' },
    },
    {
      id: createShapeId('note_t2_2') as any,
      type: 'note',
      x: colX(2) + 155,
      y: r1Y + 40,
      props: { color: 'light-violet', richText: toRichText('Prisha\nVisual Systems'), size: 's' },
    },
    {
      id: createShapeId('frame_team3') as any,
      type: 'frame',
      x: colX(3),
      y: r1Y,
      props: { w: colWidth, h: 220, name: 'Team 3' },
    },
    {
      id: createShapeId('note_t3_1') as any,
      type: 'note',
      x: colX(3) + 25,
      y: r1Y + 40,
      props: { color: 'light-green', richText: toRichText('Dev\nField Study'), size: 's' },
    },
    {
      id: createShapeId('note_t3_2') as any,
      type: 'note',
      x: colX(3) + 155,
      y: r1Y + 40,
      props: { color: 'yellow', richText: toRichText('Rhea\nArchitecture'), size: 's' },
    }
  )

  // ROW 2: Readings (y: 400)
  const r2Y = 400
  shapes.push(
    {
      id: createShapeId('frame_read1') as any,
      type: 'frame',
      x: colX(0),
      y: r2Y,
      props: { w: colWidth, h: 220, name: 'Readings' },
    },
    {
      id: createShapeId('card_read1_1') as any,
      type: 'geo',
      x: colX(0) + 20,
      y: r2Y + 40,
      props: { geo: 'rectangle', w: 85, h: 100, richText: toRichText('Paper 1\nAffordances'), color: 'black', fill: 'semi' },
    },
    {
      id: createShapeId('card_read1_2') as any,
      type: 'geo',
      x: colX(0) + 120,
      y: r2Y + 40,
      props: { geo: 'rectangle', w: 85, h: 100, richText: toRichText('Paper 2\nGestalt'), color: 'orange', fill: 'semi' },
    },
    {
      id: createShapeId('card_read1_3') as any,
      type: 'geo',
      x: colX(0) + 220,
      y: r2Y + 40,
      props: { geo: 'rectangle', w: 85, h: 100, richText: toRichText('Paper 3\nHeuristics'), color: 'blue', fill: 'semi' },
    },
    {
      id: createShapeId('frame_read2') as any,
      type: 'frame',
      x: colX(1),
      y: r2Y,
      props: { w: colWidth, h: 220, name: 'Readings' },
    },
    {
      id: createShapeId('note_read_pink') as any,
      type: 'note',
      x: colX(1) + 30,
      y: r2Y + 45,
      props: { color: 'light-red', richText: toRichText('https://turbomoto...\n/signsystem.com/\nCase Studies'), size: 's' },
    },
    {
      id: createShapeId('frame_read3') as any,
      type: 'frame',
      x: colX(2),
      y: r2Y,
      props: { w: colWidth, h: 220, name: 'Readings' },
    },
    {
      id: createShapeId('card_book1') as any,
      type: 'geo',
      x: colX(2) + 20,
      y: r2Y + 40,
      props: { geo: 'rectangle', w: 90, h: 110, richText: toRichText("Don't Make\nMe Think\n- Steve Krug"), color: 'blue', fill: 'semi' },
    },
    {
      id: createShapeId('card_book2') as any,
      type: 'geo',
      x: colX(2) + 125,
      y: r2Y + 40,
      props: { geo: 'rectangle', w: 90, h: 110, richText: toRichText('The Design of\nEveryday\nThings'), color: 'black', fill: 'semi' },
    },
    {
      id: createShapeId('frame_read4') as any,
      type: 'frame',
      x: colX(3),
      y: r2Y,
      props: { w: colWidth, h: 220, name: 'Readings' },
    },
    {
      id: createShapeId('text_read4') as any,
      type: 'text',
      x: colX(3) + 30,
      y: r2Y + 60,
      props: { richText: toRichText('• Semiotics in Digital Media\n• Tangible UI Experiments\n• Mental Models Handbook'), size: 's', color: 'grey' },
    }
  )

  // ROW 3: Project Ideas (y: 700)
  const r3Y = 700
  shapes.push(
    {
      id: createShapeId('frame_ideas1') as any,
      type: 'frame',
      x: colX(0),
      y: r3Y,
      props: { w: colWidth, h: 240, name: 'Project Ideas' },
    }
  )

  // Numbered badges (1, 2, 3, 4, 5) with yellow stickies below
  for (let i = 1; i <= 5; i++) {
    const badgeX = colX(0) + 16 + (i - 1) * 85
    shapes.push(
      {
        id: createShapeId(`badge_${i}`) as any,
        type: 'geo',
        x: badgeX + 22,
        y: r3Y + 35,
        props: { geo: 'rectangle', w: 32, h: 32, richText: toRichText(`${i}`), color: 'blue', fill: 'solid' },
      },
      {
        id: createShapeId(`note_idea1_${i}`) as any,
        type: 'note',
        x: badgeX,
        y: r3Y + 75,
        props: {
          color: 'yellow',
          richText: toRichText(
            i === 1 ? 'Local Art\nDiscovery' : i === 2 ? 'Artisan Hub\nNetwork' : i === 3 ? 'Frame Music\nFinder' : i === 4 ? 'Civic Voice\nFeedback' : 'Zero Waste\nExchange'
          ),
          size: 's',
        },
      }
    )
  }

  // Column 2 Project ideas
  shapes.push(
    {
      id: createShapeId('frame_ideas2') as any,
      type: 'frame',
      x: colX(1),
      y: r3Y,
      props: { w: colWidth, h: 240, name: 'Project ideas' },
    },
    {
      id: createShapeId('note_col2_1') as any,
      type: 'note',
      x: colX(1) + 20,
      y: r3Y + 45,
      props: { color: 'yellow', richText: toRichText('Community\nWorkshops'), size: 's' },
    },
    {
      id: createShapeId('note_col2_2') as any,
      type: 'note',
      x: colX(1) + 120,
      y: r3Y + 45,
      props: { color: 'light-green', richText: toRichText('Fair Trade\nPricing Tool'), size: 's' },
    },
    {
      id: createShapeId('note_col2_3') as any,
      type: 'note',
      x: colX(1) + 220,
      y: r3Y + 45,
      props: { color: 'yellow', richText: toRichText('Direct Buyer\nMessaging'), size: 's' },
    },
    {
      id: createShapeId('frame_ideas3') as any,
      type: 'frame',
      x: colX(2),
      y: r3Y,
      props: { w: colWidth, h: 240, name: 'Project ideas' },
    }
  )

  // 4 green sticky notes in column 3
  for (let j = 0; j < 4; j++) {
    shapes.push({
      id: createShapeId(`note_green_${j}`) as any,
      type: 'note',
      x: colX(2) + 15 + j * 105,
      y: r3Y + 50,
      props: { color: 'light-green', richText: toRichText(`Sprint Concept 0${j + 1}\nField Validation`), size: 's' },
    })
  }

  // Column 4 Project ideas
  shapes.push(
    {
      id: createShapeId('frame_ideas4') as any,
      type: 'frame',
      x: colX(3),
      y: r3Y,
      props: { w: colWidth, h: 240, name: 'Project ideas' },
    },
    {
      id: createShapeId('note_c4_1') as any,
      type: 'note',
      x: colX(3) + 20,
      y: r3Y + 45,
      props: { color: 'yellow', richText: toRichText('Curated\nExhibits'), size: 's' },
    },
    {
      id: createShapeId('note_c4_2') as any,
      type: 'note',
      x: colX(3) + 130,
      y: r3Y + 45,
      props: { color: 'light-green', richText: toRichText('Mentorship\nProgram'), size: 'm' },
    },
    {
      id: createShapeId('note_c4_3') as any,
      type: 'note',
      x: colX(3) + 280,
      y: r3Y + 45,
      props: { color: 'yellow', richText: toRichText('Regional\nMapping'), size: 's' },
    }
  )

  // ROW 4: Briefs (y: 1020)
  const r4Y = 1020
  shapes.push(
    {
      id: createShapeId('frame_brief1') as any,
      type: 'frame',
      x: colX(0),
      y: r4Y,
      props: { w: colWidth, h: 240, name: 'Brief' },
    },
    {
      id: createShapeId('card_brief1') as any,
      type: 'geo',
      x: colX(0) + 15,
      y: r4Y + 40,
      props: {
        geo: 'rectangle',
        w: colWidth - 30,
        h: 170,
        richText: toRichText('An app which would help find\nlocal markets, art, food and\nmusic near you.'),
        color: 'blue',
        fill: 'semi',
      },
    },
    {
      id: createShapeId('frame_brief2') as any,
      type: 'frame',
      x: colX(1),
      y: r4Y,
      props: { w: colWidth, h: 240, name: 'Brief' },
    },
    {
      id: createShapeId('card_brief2') as any,
      type: 'geo',
      x: colX(1) + 15,
      y: r4Y + 40,
      props: {
        geo: 'rectangle',
        w: colWidth - 30,
        h: 170,
        richText: toRichText('Brief: Artisan Together\nA Social Networking Application for Rural\nArtisans and Craftsmen.'),
        color: 'red',
        fill: 'semi',
      },
    },
    {
      id: createShapeId('frame_brief3') as any,
      type: 'frame',
      x: colX(2),
      y: r4Y,
      props: { w: colWidth, h: 240, name: 'Brief' },
    },
    {
      id: createShapeId('card_brief3') as any,
      type: 'geo',
      x: colX(2) + 15,
      y: r4Y + 40,
      props: {
        geo: 'rectangle',
        w: colWidth - 30,
        h: 170,
        richText: toRichText('An app that lets you identify raw music\nor show from a single frame, revealing\nits title, director, cinematographer, and\nvisual style in seconds.'),
        color: 'light-green',
        fill: 'semi',
      },
    },
    {
      id: createShapeId('frame_brief4') as any,
      type: 'frame',
      x: colX(3),
      y: r4Y,
      props: { w: colWidth, h: 240, name: 'Brief' },
    },
    {
      id: createShapeId('card_brief4') as any,
      type: 'geo',
      x: colX(3) + 15,
      y: r4Y + 40,
      props: {
        geo: 'rectangle',
        w: colWidth - 30,
        h: 170,
        richText: toRichText('This monograph delves deeper into field/design concepts.\nWorkshops give them opportunity to build solid portfolio with\nguidance of Design Experts. For beginners it is a platform\nwhere they get daily hands-on gear their interests. A "creative\nmarketplace" where users request or browse startup ideas or\ndesign projects; evaluate and collaborate with people.'),
        color: 'orange',
        fill: 'semi',
      },
    }
  )

  // ROW 5: Screen Replication (y: 1340)
  const r5Y = 1340
  shapes.push(
    {
      id: createShapeId('frame_screen1') as any,
      type: 'frame',
      x: colX(0),
      y: r5Y,
      props: { w: colWidth, h: 240, name: 'Screen Replication' },
    },
    {
      id: createShapeId('screen_mobile1') as any,
      type: 'geo',
      x: colX(0) + 30,
      y: r5Y + 40,
      props: { geo: 'rectangle', w: 70, h: 140, richText: toRichText('Home\nFeed\n📱'), color: 'blue', fill: 'semi' },
    },
    {
      id: createShapeId('screen_mobile2') as any,
      type: 'geo',
      x: colX(0) + 120,
      y: r5Y + 40,
      props: { geo: 'rectangle', w: 70, h: 140, richText: toRichText('Market\nMap\n📍'), color: 'light-green', fill: 'semi' },
    },
    {
      id: createShapeId('screen_mobile3') as any,
      type: 'geo',
      x: colX(0) + 210,
      y: r5Y + 40,
      props: { geo: 'rectangle', w: 70, h: 140, richText: toRichText('Artisan\nProfile\n👤'), color: 'orange', fill: 'semi' },
    },
    {
      id: createShapeId('frame_screen2') as any,
      type: 'frame',
      x: colX(1),
      y: r5Y,
      props: { w: colWidth, h: 240, name: 'Screen Replication' },
    },
    {
      id: createShapeId('screen_m2_1') as any,
      type: 'geo',
      x: colX(1) + 30,
      y: r5Y + 40,
      props: { geo: 'rectangle', w: 70, h: 140, richText: toRichText('Splash\nDark\n🌙'), color: 'black', fill: 'solid' },
    },
    {
      id: createShapeId('screen_m2_2') as any,
      type: 'geo',
      x: colX(1) + 120,
      y: r5Y + 40,
      props: { geo: 'rectangle', w: 70, h: 140, richText: toRichText('Crafts\nList\n🧶'), color: 'light-red', fill: 'semi' },
    },
    {
      id: createShapeId('frame_screen3') as any,
      type: 'frame',
      x: colX(2),
      y: r5Y,
      props: { w: colWidth, h: 240, name: 'Replication' },
    },
    {
      id: createShapeId('screen_m3_1') as any,
      type: 'geo',
      x: colX(2) + 30,
      y: r5Y + 40,
      props: { geo: 'rectangle', w: 70, h: 140, richText: toRichText('Music\nDetect\n🎵'), color: 'violet', fill: 'semi' },
    },
    {
      id: createShapeId('screen_m3_2') as any,
      type: 'geo',
      x: colX(2) + 120,
      y: r5Y + 40,
      props: { geo: 'rectangle', w: 70, h: 140, richText: toRichText('Film\nDetails\n🎬'), color: 'blue', fill: 'semi' },
    },
    {
      id: createShapeId('frame_screen4') as any,
      type: 'frame',
      x: colX(3),
      y: r5Y,
      props: { w: colWidth, h: 240, name: 'Screen Replication' },
    },
    {
      id: createShapeId('screen_m4_1') as any,
      type: 'geo',
      x: colX(3) + 30,
      y: r5Y + 40,
      props: { geo: 'rectangle', w: 70, h: 140, richText: toRichText('Workshops\nCalendar\n📅'), color: 'light-blue', fill: 'semi' },
    },
    {
      id: createShapeId('screen_m4_2') as any,
      type: 'geo',
      x: colX(3) + 120,
      y: r5Y + 40,
      props: { geo: 'rectangle', w: 70, h: 140, richText: toRichText('Portfolio\nReview\n✏️'), color: 'yellow', fill: 'semi' },
    }
  )

  // ROW 6: UX Canvas (y: 1660)
  const r6Y = 1660
  shapes.push(
    {
      id: createShapeId('frame_canvas1') as any,
      type: 'frame',
      x: colX(0),
      y: r6Y,
      props: { w: colWidth, h: 320, name: 'UX Canvas' },
    },
    {
      id: createShapeId('note_ux1_1') as any,
      type: 'note',
      x: colX(0) + 20,
      y: r6Y + 40,
      props: { color: 'light-blue', richText: toRichText('Problem:\nLack of exposure for\nindie makers'), size: 's' },
    },
    {
      id: createShapeId('note_ux1_2') as any,
      type: 'note',
      x: colX(0) + 120,
      y: r6Y + 40,
      props: { color: 'yellow', richText: toRichText('Target:\nYoung adults seeking\nauthentic experiences'), size: 's' },
    },
    {
      id: createShapeId('note_ux1_3') as any,
      type: 'note',
      x: colX(0) + 220,
      y: r6Y + 40,
      props: { color: 'light-green', richText: toRichText('Solution:\nLocation-triggered\nartisan alerts'), size: 's' },
    },
    {
      id: createShapeId('note_ux1_4') as any,
      type: 'note',
      x: colX(0) + 20,
      y: r6Y + 160,
      props: { color: 'light-red', richText: toRichText('Metrics:\nWeekly active\nexplorers'), size: 's' },
    },
    {
      id: createShapeId('note_ux1_5') as any,
      type: 'note',
      x: colX(0) + 120,
      y: r6Y + 160,
      props: { color: 'light-violet', richText: toRichText('Channels:\nSocial referrals &\npop-up events'), size: 's' },
    },
    {
      id: createShapeId('frame_canvas2') as any,
      type: 'frame',
      x: colX(1),
      y: r6Y,
      props: { w: colWidth, h: 320, name: 'UX Canvas' },
    },
    {
      id: createShapeId('note_ux2_1') as any,
      type: 'note',
      x: colX(1) + 20,
      y: r6Y + 40,
      props: { color: 'yellow', richText: toRichText('Rural digital\nliteracy barriers'), size: 's' },
    },
    {
      id: createShapeId('note_ux2_2') as any,
      type: 'note',
      x: colX(1) + 130,
      y: r6Y + 40,
      props: { color: 'orange', richText: toRichText('Voice-based UI &\nvernacular language'), size: 's' },
    },
    {
      id: createShapeId('note_ux2_3') as any,
      type: 'note',
      x: colX(1) + 240,
      y: r6Y + 40,
      props: { color: 'yellow', richText: toRichText('Verified craft\ncertificates'), size: 's' },
    },
    {
      id: createShapeId('frame_canvas3') as any,
      type: 'frame',
      x: colX(2),
      y: r6Y,
      props: { w: colWidth, h: 320, name: 'UX Canvas' },
    },
    {
      id: createShapeId('note_ux3_1') as any,
      type: 'note',
      x: colX(2) + 20,
      y: r6Y + 40,
      props: { color: 'light-green', richText: toRichText('Audio fingerprinting\nlatency < 1.2s'), size: 's' },
    },
    {
      id: createShapeId('note_ux3_2') as any,
      type: 'note',
      x: colX(2) + 130,
      y: r6Y + 40,
      props: { color: 'light-blue', richText: toRichText('Spotify / Apple Music\nDirect Save Links'), size: 's' },
    },
    {
      id: createShapeId('frame_canvas4') as any,
      type: 'frame',
      x: colX(3),
      y: r6Y,
      props: { w: colWidth, h: 320, name: 'UX Canvas' },
    },
    {
      id: createShapeId('note_ux4_1') as any,
      type: 'note',
      x: colX(3) + 20,
      y: r6Y + 40,
      props: { color: 'light-blue', richText: toRichText('Design Mentors\nOffice Hours'), size: 's' },
    },
    {
      id: createShapeId('note_ux4_2') as any,
      type: 'note',
      x: colX(3) + 130,
      y: r6Y + 40,
      props: { color: 'light-green', richText: toRichText('Portfolio Project\nCritique Canvas'), size: 's' },
    }
  )

  return shapes
}
