import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { TEMPLATES, buildTemplate } from '../constants/templates'
import { autoFurnish } from './autoFurnish'
import { layoutSuggestions, roughLength } from './layoutSuggestions'

const WALLS = { top: true, bottom: true, left: true, right: true }
const room = (extra = {}) => ({ id: 'r', name: 'Bedroom', x: 0, y: 0, width: 3.6, height: 3.6, walls: WALLS, doors: [], windows: [], furniture: [], ...extra })
const piece = (type, x, y, width, depth, height, extra = {}) => ({ id: `${type}-${x}-${y}`, type, label: extra.label ?? type, x, y, width, depth, height, color: '#999999', rotation: 0, ...extra })
const codes = (r, unit = 'ft') => layoutSuggestions(r, unit).map((s) => s.code)
const HOMES = [['the sample home', INITIAL_ROOMS], ...TEMPLATES.map((t) => [`the ${t.title} home`, buildTemplate(t.key)])]

describe('roughLength', () => {
  it('says a length roughly, in the unit the plan is shown in', () => {
    expect(roughLength(0.6, 'm')).toBe('60 cm')
    expect(roughLength(1.2, 'm')).toBe('1.2 m')
    expect(roughLength(0.6, 'ft')).toBe('2 ft')
    expect(roughLength(0.6, 'in')).toBe('24 in')
  })
})

describe('layoutSuggestions', () => {
  it('suggests furnishing a room that is meant for something and has nothing in it, and points to Auto-furnish', () => {
    const [idea] = layoutSuggestions(room(), 'ft')
    expect(idea.code).toBe('empty')
    expect(idea.text).toMatch(/Bedroom has no furniture yet/)
    expect(idea.text).toMatch(/a bed and a wardrobe/)
    expect(idea.text).toMatch(/Auto-furnish can suggest a set/)
  })

  it('does not point to Auto-furnish for a room that cannot have it (a four-sided one, a locked one)', () => {
    const quad = room({ shape: 'quad', corners: { tl: { x: 0, y: 0 }, tr: { x: 3, y: 0 }, br: { x: 3.6, y: 3.6 }, bl: { x: 0, y: 3.4 } } })
    expect(layoutSuggestions(quad, 'ft')[0].text).not.toMatch(/Auto-furnish/)
    expect(layoutSuggestions(room({ locked: true }), 'ft')[0].text).not.toMatch(/Auto-furnish/)
  })

  it('says nothing about an empty store, passage or room it cannot name', () => {
    expect(layoutSuggestions(room({ name: 'Store' }), 'ft')).toEqual([])
    expect(layoutSuggestions(room({ name: 'Passage' }), 'ft')).toEqual([])
    expect(layoutSuggestions(room({ name: 'Room 7' }), 'ft')).toEqual([])
    expect(layoutSuggestions(room({ name: 'Balcony' }), 'ft')).toEqual([])
  })

  it('notices that the one thing a room is for is missing', () => {
    const r = room({ furniture: [piece('table', 1, 1, 1, 0.5, 0.75)] })
    expect(codes(r)).toContain('missing')
    expect(layoutSuggestions(r, 'ft').find((s) => s.code === 'missing').text).toMatch(/no bed in Bedroom yet/)
    expect(codes(room({ furniture: [piece('bed', 1, 1, 1.6, 2, 0.6)] }))).not.toContain('missing')
  })

  it('says when a room is on the small side for what it is for, in the unit the plan uses', () => {
    const small = room({ width: 2, height: 2.6 })
    expect(codes(small)).toContain('small')
    expect(layoutSuggestions(small, 'ft').find((s) => s.code === 'small').text).toMatch(/56 sq ft/)
    expect(layoutSuggestions(small, 'm').find((s) => s.code === 'small').text).toMatch(/5\.2 m²/)
    expect(codes(room({ width: 3.6, height: 3.6 }))).not.toContain('small')
    expect(codes(room({ name: 'Toilet', width: 1.2, height: 1.5 }))).not.toContain('small')
    expect(codes(room({ name: 'Toilet', width: 0.8, height: 1.2 }))).toContain('small')
  })

  it('notices a bed with no room beside it on either side', () => {
    const wedged = room({ width: 2, height: 2.6, furniture: [piece('bed', 0.2, 0.3, 1.6, 2, 0.6, { label: 'Bed' })] })
    const idea = layoutSuggestions(wedged, 'm').find((s) => s.code === 'bed-access')
    expect(idea.text).toMatch(/less than 60 cm beside the Bed/)
    expect(idea.pieceId).toBe('bed-0.2-0.3')
  })

  it('notices a bed that can only be got at from one side, gently', () => {
    const corner = room({ furniture: [piece('bed', 0.14, 0.14, 1.6, 2, 0.6, { label: 'Bed' })] })
    const idea = layoutSuggestions(corner, 'ft').find((s) => s.code === 'bed-round')
    expect(idea).toBeUndefined() // (a bed in a corner of a big room still has two open sides)
    const tight = room({ width: 2.9, height: 2.3, furniture: [piece('bed', 0.14, 0.14, 1.6, 2, 0.6, { label: 'Bed' })] })
    expect(codes(tight)).toContain('bed-round')
  })

  it('ignores a bedside table when it looks at how much room there is beside a bed', () => {
    const r = room({ furniture: [piece('bed', 1, 0.2, 1.6, 2, 0.6), piece('table', 0.5, 0.2, 0.45, 0.4, 0.5)] })
    expect(codes(r)).not.toContain('bed-access')
  })

  it('does not mind how a bed is turned, as long as it is square to the walls', () => {
    const turned = room({ width: 2.6, height: 2, furniture: [piece('bed', 0.2, 0.2, 1.6, 2, 0.6, { rotation: 90 })] })
    expect(codes(turned)).toContain('bed-access')
    const crooked = room({ width: 2.6, height: 2, furniture: [piece('bed', 0.2, 0.2, 1.6, 2, 0.6, { rotation: 33 })] })
    expect(codes(crooked)).not.toContain('bed-access')
  })

  it('notices a wardrobe whose doors have no room to open, and says how much room there is', () => {
    const r = room({ furniture: [piece('wardrobe', 0.2, 0.125, 1.2, 0.6, 2, { label: 'Wardrobe', rotation: 0 }), piece('table', 0.2, 0.925, 2, 0.5, 0.75)] })
    const idea = layoutSuggestions(r, 'm').find((s) => s.code === 'wardrobe-doors')
    expect(idea.text).toMatch(/Wardrobe has about 20 cm of room in front of it/)
    expect(idea.text).toMatch(/need about 60 cm to open/)
    const roomy = room({ furniture: [piece('wardrobe', 0.2, 0.2, 1.2, 0.6, 2, { label: 'Wardrobe' })] })
    expect(codes(roomy)).not.toContain('wardrobe-doors')
  })

  it('notices something tall in front of a window, but not a low piece or one that hangs on the wall', () => {
    const windowed = (furniture) => room({ windows: [{ id: 'w', wall: 'top', offset: 0.5, width: 1.5, height: 1.2, sill: 0.9 }], furniture })
    expect(codes(windowed([piece('wardrobe', 1.3, 0.2, 1.2, 0.6, 2, { label: 'Wardrobe' })]))).toContain('window-blocked')
    expect(codes(windowed([piece('bed', 1, 0.2, 1.6, 2, 0.6)]))).not.toContain('window-blocked')
    expect(codes(windowed([piece('curtain', 1.3, 0.05, 2, 0.15, 2.6)]))).not.toContain('window-blocked')
  })

  it('leaves a piece that is in the way of a door to the plan\'s own warning', () => {
    const r = room({ doors: [{ id: 'd', wall: 'top', offset: 0.5, width: 0.9 }], furniture: [piece('sofa', 1.4, 0.1, 2, 0.9, 0.8)] })
    layoutSuggestions(r, 'ft').forEach((s) => expect(s.code).not.toMatch(/door$/))
  })

  it('works for an L-shaped room and for a four-sided one (which only gets the suggestions that need no geometry)', () => {
    const l = room({ shape: 'L', notchWidth: 1.5, notchHeight: 1.5, walls: { ...WALLS, notchV: true, notchH: true } })
    expect(codes(l)).toContain('empty')
    const quad = room({ shape: 'quad', corners: { tl: { x: 0, y: 0 }, tr: { x: 3.6, y: 0 }, br: { x: 3.6, y: 3.6 }, bl: { x: 0, y: 3.6 } }, furniture: [piece('table', 1, 1, 1, 1, 0.7)] })
    expect(codes(quad)).toEqual(['missing'])
  })

  describe.each(HOMES)('%s', (_, rooms) => {
    it('has plain words, all of them suggestions: none say must, wrong, illegal or not allowed', () => {
      rooms.forEach((r) => {
        layoutSuggestions(r, 'ft').forEach((s) => {
          expect(typeof s.text).toBe('string')
          expect(s.text).not.toMatch(/\b(must|wrong|illegal|not allowed|violation|error|invalid|bad|fail)\b/i)
          expect(s.text.length).toBeGreaterThan(30)
        })
      })
    })

    it('gives the same suggestions every time, and changes nothing', () => {
      rooms.forEach((r) => {
        const before = JSON.stringify(r)
        expect(layoutSuggestions(r, 'm')).toEqual(layoutSuggestions(r, 'm'))
        expect(JSON.stringify(r)).toBe(before)
      })
    })

    it('has nothing to say about a bed, a wardrobe or a window in a room that Auto-furnish has just furnished', () => {
      rooms.forEach((r) => {
        const result = autoFurnish({ ...r, furniture: [] })
        if (!result.ok) return
        const furnished = { ...r, furniture: result.pieces.map((p, i) => ({ ...p, id: `n${i}` })) }
        expect(codes(furnished), r.name).not.toContain('bed-access')
        expect(codes(furnished), r.name).not.toContain('wardrobe-doors')
        expect(codes(furnished), r.name).not.toContain('window-blocked')
        expect(codes(furnished), r.name).not.toContain('empty')
        expect(codes(furnished), r.name).not.toContain('missing') // (the newer bed, desk, sink unit and so on count as the room's own kind of piece)
      })
    })

    it('knows the newer beds when it looks at the room round them, and the pieces that make a room what it is', () => {
      const tight = room({ width: 2.2, height: 2.5, furniture: [piece('double-bed', 0.1, 0.2, 1.5, 2.05, 0.95)] })
      expect(codes(tight)).toContain('bed-access')
      expect(codes(room({ furniture: [piece('king-bed', 1, 1, 1.8, 2.1, 0.95)] }))).not.toContain('missing')
      expect(codes(room({ name: 'Study', furniture: [piece('desk', 1, 1, 1.4, 0.65, 0.75)] }))).not.toContain('missing')
      expect(codes(room({ name: 'Kitchen', furniture: [piece('sink-unit', 1, 1, 1.2, 0.6, 1)] }))).not.toContain('missing')
      expect(codes(room({ name: 'Dining', furniture: [piece('large-dining-table', 1, 1, 1.8, 0.9, 0.75)] }))).not.toContain('missing')
      expect(codes(room({ name: 'Living Room', furniture: [piece('corner-sofa', 1, 1, 2.6, 1.6, 0.85)] }))).not.toContain('missing')
    })
  })
})
