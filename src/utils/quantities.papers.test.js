import { describe, expect, it } from 'vitest'
import { WALL_HEIGHT } from '../constants/levels'
import { allRows, planQuantities } from './quantities'
import { near, room } from './qToZTestHelpers'

const T = 0.23 // the usual outside wall
const H = WALL_HEIGHT
const PIXEL = 'data:image/png;base64,iVBORw0KGgo='
const paper = { src: PIXEL, mode: 'fill', size: 0.6 }
const paintRow = (bill, title) => bill.sections.find((s) => s.key === 'paint').rows.filter((r) => r.item === title)
const paintNote = (bill) => bill.sections.find((s) => s.key === 'paint').note

describe('paint, where a wall face has a wallpaper', () => {
  it('says how many faces are left out, for the one short line the dialog shows', () => {
    const paint = (rooms) => planQuantities(rooms, 'm').sections.find((s) => s.key === 'paint')
    expect(paint([room()]).wallpaper).toBe(0)
    expect(paint([room({ wallPapers: { 'top:inside': paper } })]).wallpaper).toBe(1)
    expect(paint([room({ wallPapers: { 'top:inside': paper, 'left:outside': paper } })]).wallpaper).toBe(2)
  })

  it('leaves that face out of the paint, and every other face in', () => {
    const plain = planQuantities([room()], 'm')
    const topInside = (5 - T) * H // (the top wall's inside face: as long as the room is wide less a wall's thickness: half of each side wall)
    const bill = planQuantities([room({ wallPapers: { 'top:inside': paper } })], 'm')
    near(bill.totals.paintInside, plain.totals.paintInside - topInside)
    near(bill.totals.paintOutside, plain.totals.paintOutside)
  })

  it('leaves out an outside face the same way, and a face on each side of a wall inside the room', () => {
    const plain = planQuantities([room()], 'm')
    const bill = planQuantities([room({ wallPapers: { 'left:outside': paper } })], 'm')
    near(bill.totals.paintOutside, plain.totals.paintOutside - (4 - T) * H) // (the outside faces of the side walls stop where the top and bottom walls' begin: those run on through the corners)
    near(bill.totals.paintInside, plain.totals.paintInside)
    const wall = { id: 'w', x1: 1, y1: 2, x2: 4, y2: 2, thickness: 0.1, doors: [], windows: [], pictures: [] }
    const partition = planQuantities([room({ interiorWalls: [wall] })], 'm')
    const one = planQuantities([room({ interiorWalls: [{ ...wall, papers: { front: paper } }] })], 'm')
    const both = planQuantities([room({ interiorWalls: [{ ...wall, papers: { front: paper, back: paper } }] })], 'm')
    near(one.totals.paintInside, partition.totals.paintInside - 3 * H)
    near(both.totals.paintInside, partition.totals.paintInside - 6 * H)
  })

  it('takes a door out of the area it leaves out, as it does for paint', () => {
    const door = { id: 'd', wall: 'top', offset: 0.5, width: 0.9 }
    const plain = planQuantities([room({ doors: [door] })], 'm')
    const bill = planQuantities([room({ doors: [door], wallPapers: { 'top:inside': paper } })], 'm')
    near(bill.totals.paintInside, plain.totals.paintInside - ((5 - T) * H - 0.9 * 2.1))
  })

  it('says so in the paint note, with how many faces and how much wall, and says it does not know how much wallpaper to buy', () => {
    const bill = planQuantities([room({ wallPapers: { 'top:inside': paper, 'right:outside': paper } })], 'm')
    expect(paintNote(bill)).toMatch(/2 wall faces have a wallpaper in 3D \(about [\d.,]+ m²\), so they are not counted as paint/)
    expect(paintNote(bill)).toContain('ask your supplier')
    expect(paintNote(planQuantities([room({ wallPapers: { 'top:inside': paper } })], 'm'))).toContain('One wall face has a wallpaper in 3D')
  })

  it('has no price or wallpaper row: nothing is made up', () => {
    const bill = planQuantities([room({ wallPapers: { 'top:inside': paper } })], 'm')
    expect(allRows(bill).filter((r) => /wallpaper/i.test(`${r.item} ${r.group}`))).toEqual([])
    expect(bill.sections.map((s) => s.key)).not.toContain('wallpaper')
  })

  it('leaves the list and its note exactly as they were when no face has a wallpaper', () => {
    const bill = planQuantities([room()], 'm')
    expect(paintNote(bill)).toBe('The wall you can see, with the doors and windows taken out, for each colour the rooms are set to. Ceilings are not included.')
    expect(paintRow(bill, 'Inside walls')).toHaveLength(1)
  })

  it('drops a colour from the list when all of its walls are papered', () => {
    const all = { 'top:inside': paper, 'bottom:inside': paper, 'left:inside': paper, 'right:inside': paper }
    const bill = planQuantities([room({ wallPapers: all })], 'm')
    expect(paintRow(bill, 'Inside walls')).toEqual([])
    expect(paintRow(bill, 'Outside walls')).toHaveLength(1)
  })
})
