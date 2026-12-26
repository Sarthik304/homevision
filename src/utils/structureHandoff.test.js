// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { sanitizeRooms } from './sanitizeRooms'
import { GROUP_TITLES, groupedItems, measureItems } from './measureList'
import { checklistHtml, packHtml, structureHtml } from './packHtml'
import { LOAD_BEARING_NOTE } from './structure'
import { planQuantities, allRows } from './quantities'
import { planDxf } from './planDxf'
import { buildWalkSegments } from './walkGeometry'
import { readDxf, dxfProblems } from '../test/dxfCheck'

const room = (extra = {}) => ({
  id: 'r1', name: 'Hall', x: 0, y: 0, width: 6, height: 4, shape: 'rect', rotation: 0, walls: { top: true, bottom: true, left: true, right: true }, wallColor: '#ffffff', floorColor: '#d4c5a9',
  wallColors: {}, doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], ...extra,
})
const marked = () => [
  room({
    columns: [{ id: 'c1', x: 1.5, y: 1 }, { id: 'c2', x: 4, y: 3, size: 0.45, round: true }],
    loadBearing: { top: true },
    interiorWalls: [{ id: 'w1', x1: 0, y1: 2, x2: 3, y2: 2, thickness: 0.115, loadBearing: true, doors: [], windows: [], pictures: [] }],
  }),
  room({ id: 'r2', name: 'Study', x: 6 }),
]

describe('structure on a plan loaded from a file or a link', () => {
  it('survives the clean-up on load: columns, marked walls and a marked inside wall', () => {
    const [kept] = sanitizeRooms(marked())
    expect(kept.columns).toEqual([{ id: 'c1', x: 1.5, y: 1 }, { id: 'c2', x: 4, y: 3, size: 0.45, round: true }])
    expect(kept.loadBearing).toEqual({ top: true })
    expect(kept.interiorWalls[0].loadBearing).toBe(true)
  })

  it('leaves a plan with nothing marked exactly as it was, and the sample home too', () => {
    expect(sanitizeRooms(INITIAL_ROOMS)).toEqual(INITIAL_ROOMS)
    const [plain] = sanitizeRooms([room()])
    expect('columns' in plain).toBe(false)
    expect('loadBearing' in plain).toBe(false)
  })

  it('drops marks that are not true, walls the room does not have, and a mark on an inside wall that is not true', () => {
    const [kept] = sanitizeRooms([room({ loadBearing: { top: 'yes', notchV: true, left: true, other: true }, interiorWalls: [{ id: 'w', x1: 0, y1: 0, x2: 1, y2: 0, loadBearing: 'yes' }] })])
    expect(kept.loadBearing).toEqual({ left: true })
    expect('loadBearing' in kept.interiorWalls[0]).toBe(false)
    const [none] = sanitizeRooms([room({ loadBearing: { top: false } })])
    expect('loadBearing' in none).toBe(false)
  })

  it('knows the six walls of an L-shaped room', () => {
    const [l] = sanitizeRooms([room({ shape: 'L', notchWidth: 2, notchHeight: 2, walls: { top: true, notchV: true, notchH: true, right: true, bottom: true, left: true }, loadBearing: { notchV: true } })])
    expect(l.loadBearing).toEqual({ notchV: true })
  })

  it('puts columns that are outside the room inside it, drops junk, and caps the count', () => {
    const [kept] = sanitizeRooms([room({ columns: [{ id: 'far', x: 500, y: -500 }, 'junk', null, ...Array.from({ length: 60 }, (_, i) => ({ id: `c${i}`, x: 1, y: 1 }))] })])
    expect(kept.columns).toHaveLength(40)
    expect(kept.columns[0]).toMatchObject({ x: 5.85, y: 0.15 })
    const [bad] = sanitizeRooms([room({ columns: 'columns' })])
    expect('columns' in bad).toBe(false)
  })
})

describe('the measuring checklist', () => {
  it('has a Structural notes group, between the windows and the things to check, when something is marked', () => {
    const items = measureItems(marked(), 'm')
    const structure = items.filter((i) => i.group === 'structure')
    expect(structure.map((i) => i.key)).toEqual(['column:c1', 'column:c2', 'bearing:r1:top', 'bearing:r1:w1'])
    expect(structure[0].plan).toBe('30 cm square, 1.5m from the left wall and 1.0m from the top wall')
    expect(structure[1].plan).toBe('45 cm round, 4.0m from the left wall and 3.0m from the top wall')
    expect(structure[2].what).toMatch(/Hall: top wall, marked load-bearing\. Ask your architect or structural engineer/)
    expect(Object.keys(GROUP_TITLES).indexOf('structure')).toBeGreaterThan(Object.keys(GROUP_TITLES).indexOf('windows'))
    expect(Object.keys(GROUP_TITLES).indexOf('structure')).toBeLessThan(Object.keys(GROUP_TITLES).indexOf('other'))
    expect(groupedItems(items).find((g) => g.group === 'structure').title).toBe('Structural notes')
  })

  it('has no such group on a plan with nothing marked, and still asks about columns and beams as before', () => {
    const items = measureItems([room()], 'm')
    expect(items.some((i) => i.group === 'structure')).toBe(false)
    expect(items.find((i) => i.key === 'other:columns').plan).toBe('not on the plan')
  })

  it('says how many columns are on the plan, and that beams are not', () => {
    expect(measureItems(marked(), 'm').find((i) => i.key === 'other:columns').plan).toBe('2 columns are on the plan (see Structural notes); beams are not on the plan')
  })

  it('writes the plain note under the table of the printed checklist only when something is marked', () => {
    expect(checklistHtml(marked(), 'm')).toContain('not an engineering check')
    expect(checklistHtml([room()], 'm')).not.toContain('engineering check')
  })
})

describe('the plan pack', () => {
  const base = (rooms) => ({ title: 'Our flat', dateText: '27 December 2026', rooms, unit: 'm', north: null, brief: null, floors: [], housePictureUrl: null, checks: {}, qr: null })
  const headings = (rooms) => [...new DOMParser().parseFromString(packHtml(base(rooms)), 'text/html').querySelectorAll('section h2')].map((h) => h.textContent)

  it('has a Structural notes page, after the doors and windows, when something is marked', () => {
    const list = headings(marked())
    expect(list).toContain('Structural notes')
    expect(list.indexOf('Structural notes')).toBe(list.indexOf('Doors and windows') + 1)
  })

  it('lists each room column and each marked wall, with the plain sentence that it is a note and not an engineering check', () => {
    const page = new DOMParser().parseFromString(structureHtml(marked(), 'm'), 'text/html')
    const rows = [...page.querySelectorAll('tbody tr')].map((tr) => [...tr.children].map((td) => td.textContent))
    expect(rows).toEqual([
      ['Hall', 'Column', '30 cm square column, 1.5m from the left wall and 1.0m from the top wall'],
      ['Hall', 'Column', '45 cm round column, 4.0m from the left wall and 3.0m from the top wall'],
      ['Hall', 'Wall marked load-bearing', 'Top wall: do not move'],
      ['Hall', 'Wall marked load-bearing', 'Wall inside the room: do not move'],
    ])
    expect(page.body.textContent).toContain(LOAD_BEARING_NOTE)
    expect(LOAD_BEARING_NOTE).toMatch(/not an engineering check/)
    expect(LOAD_BEARING_NOTE).toMatch(/architect or structural engineer must confirm/)
  })

  it('has no such page when nothing is marked', () => {
    expect(structureHtml([room()], 'm')).toBe('')
    expect(headings([room()])).not.toContain('Structural notes')
  })

  it('escapes the room names it writes', () => {
    const html = structureHtml([room({ name: '<b>Bad</b>', columns: [{ id: 'c', x: 1, y: 1 }] })], 'm')
    expect(html).not.toContain('<b>Bad</b>')
    expect(html).toContain('&lt;b&gt;Bad&lt;/b&gt;')
  })
})

describe('the shopping list', () => {
  it('counts columns by kind and size, with the rooms they are in, only when there are columns', () => {
    const bill = planQuantities(marked(), 'm')
    const section = bill.sections.find((s) => s.key === 'columns')
    expect(section.rows.map((r) => [r.item, r.qtyText, r.detail])).toEqual([['Column, square', '1', 'Hall'], ['Column, round', '1', 'Hall']])
    expect(section.rows[0].size).toMatch(/^0\.3 × 0\.3 m on the plan, 3 m high$/)
    expect(bill.totals.columns).toBe(2)
    expect(allRows(bill).filter((r) => r.section === 'Columns')).toHaveLength(2)
  })

  it('counts two of the same column as two', () => {
    const rooms = [room({ columns: [{ id: 'a', x: 1, y: 1 }, { id: 'b', x: 3, y: 1 }] })]
    const [row] = planQuantities(rooms, 'm').sections.find((s) => s.key === 'columns').rows
    expect(row.raw).toBe(2)
  })

  it('has no Columns part for a plan without any', () => {
    expect(planQuantities([room()], 'm').sections.some((s) => s.key === 'columns')).toBe(false)
  })
})

describe('the DXF drawing', () => {
  const make = (rooms) => planDxf({ rooms, unit: 'm', north: null, title: 'Plan' })

  it('puts each column on its own layer: a square as a closed outline, a round one as a circle', () => {
    const { dxf, counts } = make(marked())
    const file = readDxf(dxf)
    expect(dxfProblems(dxf)).toEqual([])
    expect(counts.COLUMNS).toBe(2)
    expect(file.entities.filter((e) => e.layer === 'COLUMNS' && e.type === 'POLYLINE')).toHaveLength(1)
    const circle = file.entities.find((e) => e.layer === 'COLUMNS' && e.type === 'CIRCLE')
    expect(circle.radius).toBeCloseTo(225, 3) // (a 45 cm column, in millimetres)
    expect(file.layers.map((l) => l.name)).toEqual(expect.arrayContaining(['COLUMNS', 'LOAD-BEARING']))
  })

  it('draws a line along each wall marked load-bearing, on a layer of its own, and nothing on either layer for a plan with none marked', () => {
    expect(make(marked()).counts['LOAD-BEARING']).toBe(2)
    const plain = make([room()])
    expect(plain.counts.COLUMNS).toBe(0)
    expect(plain.counts['LOAD-BEARING']).toBe(0)
  })

  it('does not draw a mark on a wall that is switched off', () => {
    expect(make([room({ walls: { top: false, bottom: true, left: true, right: true }, loadBearing: { top: true } })]).counts['LOAD-BEARING']).toBe(0)
  })
})

describe('walking through', () => {
  it('has the four sides of a column to bump into, floor to ceiling', () => {
    const plain = buildWalkSegments([room()], 0, { leaves: false })
    const withColumn = buildWalkSegments([room({ columns: [{ id: 'c', x: 3, y: 2, size: 0.4 }] })], 0, { leaves: false })
    expect(withColumn.length - plain.length).toBe(4)
    const added = withColumn.slice(plain.length)
    const xs = added.flatMap((s) => [s.ax, s.bx])
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(0.4, 5)
  })

  it('leaves the columns out when the furniture is left out (the walls only)', () => {
    const none = buildWalkSegments([room({ columns: [{ id: 'c', x: 3, y: 2 }] })], 0, { leaves: false, furniture: false })
    expect(none.length).toBe(buildWalkSegments([room()], 0, { leaves: false, furniture: false }).length)
  })
})
