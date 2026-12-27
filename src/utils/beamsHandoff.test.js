// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { GROUP_TITLES, groupedItems, measureItems } from './measureList'
import { checklistHtml, structureHtml } from './packHtml'
import { LOAD_BEARING_NOTE } from './structure'
import { allRows, planQuantities } from './quantities'
import { planDxf } from './planDxf'
import { buildWalkSegments } from './walkGeometry'
import { dxfProblems, readDxf } from '../test/dxfCheck'

const room = (extra = {}) => ({
  id: 'r1', name: 'Hall', x: 0, y: 0, width: 6, height: 4, shape: 'rect', rotation: 0, walls: { top: true, bottom: true, left: true, right: true }, wallColor: '#ffffff', floorColor: '#d4c5a9',
  wallColors: {}, doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], ...extra,
})
const beams = () => [
  room({
    beams: [
      { id: 'b1', x1: 0, y1: 2, x2: 6, y2: 2, width: 0.23, depth: 0.3 },
      { id: 'b2', x1: 3, y1: 0, x2: 3, y2: 4, width: 0.23, depth: 0.45 },
      { id: 'b3', x1: 0, y1: 1, x2: 6, y2: 1, width: 0.23, depth: 0.3 },
    ],
  }),
  room({ id: 'r2', name: 'Study', x: 6, beams: [{ id: 'b4', x1: 0, y1: 2, x2: 4, y2: 2, width: 0.23, depth: 0.3 }] }),
]

describe('the measuring checklist', () => {
  it('lists each beam under Structural notes with where it starts and ends, how long and how big it is', () => {
    const items = measureItems(beams(), 'm')
    const structure = items.filter((i) => i.group === 'structure')
    expect(structure.map((i) => i.key)).toEqual(['beam:b1', 'beam:b2', 'beam:b3', 'beam:b4'])
    expect(structure[0].what).toBe('Hall: beam (1), where it starts and ends, how long it is and how big it is, and how far it hangs below the ceiling')
    expect(structure[3].what).toMatch(/^Study: beam, where it starts/)
    expect(structure[1].plan).toBe('23 × 45 cm (wide × deep), 4.0m long, under the ceiling, starts 3.0m from the left wall and 0.0m from the top wall and ends 3.0m from the left wall and 4.0m from the top wall')
    expect(groupedItems(items).find((g) => g.group === 'structure').title).toBe(GROUP_TITLES.structure)
  })

  it('no longer says that beams are not on the plan: it counts them, and says so plainly when there are none', () => {
    const plan = (rooms) => measureItems(rooms, 'm').find((i) => i.key === 'other:columns').plan
    expect(plan(beams())).toBe('4 beams are on the plan (see Structural notes)')
    expect(plan([room({ beams: [beams()[0].beams[0]] })])).toBe('1 beam is on the plan (see Structural notes)')
    expect(plan([room({ columns: [{ id: 'c', x: 1, y: 1 }], beams: [beams()[0].beams[0]] })])).toBe('1 column and 1 beam are on the plan (see Structural notes)')
    expect(plan([room({ columns: [{ id: 'c', x: 1, y: 1 }, { id: 'd', x: 2, y: 1 }], beams: [beams()[0].beams[0]] })])).toBe('2 columns and 1 beam are on the plan (see Structural notes)')
    expect(plan([room()])).toBe('not on the plan')
    measureItems(beams(), 'm').forEach((item) => expect(`${item.what} ${item.plan}`).not.toMatch(/beams are not on the plan/))
  })

  it('has no beam lines on a plan without beams', () => {
    expect(measureItems([room()], 'm').some((i) => i.key.startsWith('beam:'))).toBe(false)
  })

  it('writes the plain note under the printed checklist when only a beam is marked', () => {
    expect(checklistHtml(beams(), 'm')).toContain('not an engineering check')
    expect(checklistHtml([room()], 'm')).not.toContain('engineering check')
  })
})

describe('the plan pack', () => {
  it('lists each beam on the Structural notes page, with the plain note that it is not an engineering check', () => {
    const page = new DOMParser().parseFromString(structureHtml(beams(), 'm'), 'text/html')
    const rows = [...page.querySelectorAll('tbody tr')].map((tr) => [...tr.children].map((td) => td.textContent))
    expect(rows).toHaveLength(4)
    expect(rows[0]).toEqual(['Hall', 'Beam', '23 × 30 cm (wide × deep), 6.0m long, under the ceiling, starts 0.0m from the left wall and 2.0m from the top wall and ends 6.0m from the left wall and 2.0m from the top wall'])
    expect(rows[3][0]).toBe('Study')
    expect(page.body.textContent).toContain('columns and beams drawn on the plan')
    expect(page.body.textContent).toContain(LOAD_BEARING_NOTE)
    expect(LOAD_BEARING_NOTE).toMatch(/walls, columns and beams/)
  })

  it('has no such page for a plan without beams, columns or marks', () => {
    expect(structureHtml([room()], 'm')).toBe('')
  })
})

describe('the shopping list', () => {
  it('counts the beams of each section, and adds up their length, with the rooms they are in', () => {
    const bill = planQuantities(beams(), 'm')
    const section = bill.sections.find((s) => s.key === 'beams')
    expect(section.title).toBe('Beams')
    expect(section.rows.map((r) => [r.group, r.item, r.measure, r.qtyText, r.detail])).toEqual([
      ['Beams 0.23 × 0.3 m', 'Beam', 'count', '3', 'Hall ×2, Study'],
      ['Beams 0.23 × 0.3 m', 'Length of beam', 'length', '16.00', 'end to end, added up for beams of this size'],
      ['Beams 0.23 × 0.45 m', 'Beam', 'count', '1', 'Hall'],
      ['Beams 0.23 × 0.45 m', 'Length of beam', 'length', '4.00', 'end to end, added up for beams of this size'],
    ])
    expect(section.rows[0].size).toBe('0.23 × 0.3 m (wide × deep), hanging from the ceiling')
    expect(bill.totals.beams).toBe(4)
    expect(bill.totals.beamLength).toBe(20)
    expect(allRows(bill).filter((r) => r.section === 'Beams')).toHaveLength(4)
  })

  it('has no Beams part for a plan without any, and the other parts are as they were', () => {
    const plain = planQuantities([room()], 'm')
    expect(plain.sections.some((s) => s.key === 'beams')).toBe(false)
    expect(plain.sections.map((s) => s.key)).toEqual(['floors', 'walls', 'paint', 'doors', 'windows', 'stairs', 'furniture'])
    expect(plain.totals.beams).toBe(0)
  })

  it('keeps the Beams part after the Columns part and before the furniture', () => {
    const keys = planQuantities([room({ columns: [{ id: 'c', x: 1, y: 1 }], beams: beams()[0].beams })], 'm').sections.map((s) => s.key)
    expect(keys.slice(-3)).toEqual(['columns', 'beams', 'furniture'])
  })
})

describe('the DXF drawing', () => {
  const make = (rooms) => planDxf({ rooms, unit: 'm', north: null, title: 'Plan' })
  const texts = (file, layer) => file.entities.filter((e) => e.layer === layer && e.type === 'TEXT').map((e) => e.codes.find(([code]) => code === 1)[1])

  it('puts each beam on a layer of its own as a closed outline (a band as wide as the beam) with its size written on it', () => {
    const { dxf, counts } = make(beams())
    const file = readDxf(dxf)
    expect(dxfProblems(dxf)).toEqual([])
    expect(counts.BEAMS).toBe(8) // (four outlines and four sizes)
    expect(file.entities.filter((e) => e.layer === 'BEAMS' && e.type === 'POLYLINE')).toHaveLength(4)
    expect(texts(file, 'BEAMS').sort()).toEqual(['Beam 230 x 300 mm', 'Beam 230 x 300 mm', 'Beam 230 x 300 mm', 'Beam 230 x 450 mm'])
    expect(file.layers.map((l) => l.name)).toEqual(expect.arrayContaining(['BEAMS', 'LOW-WALLS']))
  })

  it('has the band the right size: 230 mm across and 6000 mm long', () => {
    const file = readDxf(make([room({ beams: [{ id: 'b', x1: 0, y1: 2, x2: 6, y2: 2, width: 0.23, depth: 0.3 }] })]).dxf)
    const [outline] = file.entities.filter((e) => e.layer === 'BEAMS' && e.type === 'POLYLINE')
    const xs = outline.points.map((p) => p[0])
    const ys = outline.points.map((p) => p[1])
    expect(Math.max(...xs) - Math.min(...xs)).toBeCloseTo(6000, 3)
    expect(Math.max(...ys) - Math.min(...ys)).toBeCloseTo(230, 3)
  })

  it('draws a line along each wall set lower, and writes its height by it, on the LOW-WALLS layer', () => {
    const lower = room({ wallHeights: { top: 1.2, left: 0.9 }, interiorWalls: [{ id: 'w', x1: 0, y1: 2, x2: 3, y2: 2, thickness: 0.115, height: 1.05, doors: [], windows: [], pictures: [] }] })
    const { dxf, counts } = make([lower])
    const file = readDxf(dxf)
    expect(dxfProblems(dxf)).toEqual([])
    expect(counts['LOW-WALLS']).toBe(6) // (three walls, a line and its words each)
    expect(file.entities.filter((e) => e.layer === 'LOW-WALLS' && e.type === 'LINE')).toHaveLength(3)
    expect(texts(file, 'LOW-WALLS').sort()).toEqual(['Low wall, 1050 mm high', 'Low wall, 1200 mm high', 'Low wall, 900 mm high'])
  })

  it('leaves out a wall that is switched off, and writes nothing on either layer for a plan with no beams and no lower walls', () => {
    expect(make([room({ walls: { top: false, bottom: true, left: true, right: true }, wallHeights: { top: 1.2 } })]).counts['LOW-WALLS']).toBe(0)
    const plain = make([room()])
    expect(plain.counts.BEAMS).toBe(0)
    expect(plain.counts['LOW-WALLS']).toBe(0)
  })

  it('skips a beam with no usable ends rather than failing', () => {
    const { dxf, counts } = make([room({ beams: [{ id: 'bad', x1: 'a', y1: 0, x2: 1, y2: 1 }, { id: 'ok', x1: 0, y1: 1, x2: 3, y2: 1 }] })])
    expect(counts.BEAMS).toBe(2)
    expect(dxfProblems(dxf)).toEqual([])
  })
})

describe('walking through', () => {
  it('walks under a beam: it adds nothing to bump into', () => {
    const plain = buildWalkSegments([room()], 0, { leaves: false })
    const withBeams = buildWalkSegments(beams().slice(0, 1), 0, { leaves: false })
    expect(withBeams.length).toBe(plain.length)
  })
})
