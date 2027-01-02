import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { TEMPLATES, buildTemplate, templatePlot } from '../constants/templates'
import { WALL_HEIGHT } from '../constants/levels'
import { DEFAULT_L_WALLS } from '../constants/lshape'
import { houseAreas } from './areas'
import { openingSchedule } from './measureList'
import { STAIR_STEPS } from './stairs'
import { QUANTITY_NOTES, allRows, inUnit, planQuantities, quantityText } from './quantities'
import { near, randomRooms, room } from './qToZTestHelpers'

const T = 0.23 // the usual outside wall
const H = WALL_HEIGHT

const section = (bill, key) => bill.sections.find((s) => s.key === key)
const rowsOf = (bill, key) => section(bill, key).rows

// the figures a plan's lists must agree with: the Area card's
function agreesWithAreaCard(rooms, bill = planQuantities(rooms, 'm')) {
  const areas = houseAreas(rooms)
  near(bill.totals.floorArea, areas.carpet)
  near(bill.totals.wallFootprint, areas.builtUp - areas.carpet)
  near(rowsOf(bill, 'floors').reduce((sum, r) => sum + r.raw, 0), areas.carpet)
}

describe('one room', () => {
  const door = { id: 'd', wall: 'top', offset: 0.5, width: 0.9 }
  const win = { id: 'w', wall: 'bottom', offset: 0.5, width: 1.2, height: 1.2, sill: 0.9 }

  it('counts the floor as the carpet area, and the walls as the masonry the plan draws', () => {
    const bill = planQuantities([room()], 'm')
    near(bill.totals.floorArea, (5 - T) * (4 - T))
    near(bill.totals.wallFootprint, 18 * T) // a box 18 m round, as thick as the wall
    near(bill.totals.wallLength, 18) // along the middle of the walls: the perimeter, corners counted once
    near(bill.totals.wallArea, 18 * H)
    near(bill.totals.wallVolume, 18 * T * H)
    agreesWithAreaCard([room()])
  })

  it('paints the inside faces and the outside faces, each a little off the middle of the wall', () => {
    const bill = planQuantities([room()], 'm')
    near(bill.totals.paintInside, (18 - 4 * T) * H)
    near(bill.totals.paintOutside, (18 + 4 * T) * H)
  })

  it('takes a door and a window out of the paint on both faces, as they go right through', () => {
    const bill = planQuantities([room({ doors: [door], windows: [win] })], 'm')
    const hole = 0.9 * 2.1 + 1.2 * 1.2
    near(bill.totals.paintInside, (18 - 4 * T) * H - hole)
    near(bill.totals.paintOutside, (18 + 4 * T) * H - hole)
  })

  it('leaves the walls alone when doors and windows are cut (brickwork is before the openings)', () => {
    const bill = planQuantities([room({ doors: [door], windows: [win] })], 'm')
    near(bill.totals.wallArea, 18 * H)
  })

  it('has no walls and no paint for an open area, but still a floor to cover', () => {
    const bill = planQuantities([room({ walls: { top: false, bottom: false, left: false, right: false } })], 'm')
    expect(rowsOf(bill, 'walls')).toEqual([])
    expect(rowsOf(bill, 'paint')).toEqual([])
    near(bill.totals.floorArea, 20)
    near(bill.totals.wallFootprint, 0)
  })

  it('follows a thicker wall: more masonry, less floor', () => {
    const thick = planQuantities([room({ wallThickness: 0.4 })], 'm')
    near(thick.totals.wallFootprint, 18 * 0.4)
    near(thick.totals.wallLength, 18)
    expect(rowsOf(thick, 'walls')[0].group).toMatch(/40 cm thick/)
    agreesWithAreaCard([room({ wallThickness: 0.4 })])
  })

  it('counts a partition inside the room: its own masonry, and paint on both faces less its doorway', () => {
    const wall = { id: 'p', x1: 2.5, y1: 0, x2: 2.5, y2: 4, thickness: 0.115, doors: [{ id: 'pd', offset: 0.5, width: 0.9 }], windows: [] }
    const none = planQuantities([room()], 'm')
    const split = planQuantities([room({ interiorWalls: [wall] })], 'm')
    near(split.totals.wallFootprint - none.totals.wallFootprint, 4 * 0.115)
    near(split.totals.paintInside - none.totals.paintInside, 2 * (4 * H - 0.9 * 2.1))
    expect(rowsOf(split, 'walls').map((r) => r.group)).toEqual(expect.arrayContaining([expect.stringMatching(/11\.5 cm thick/)]))
    expect(rowsOf(split, 'doors')).toHaveLength(1) // the doorway in the partition is counted
    agreesWithAreaCard([room({ interiorWalls: [wall] })])
  })
})

describe('two rooms side by side', () => {
  const shared = { id: 'door', offset: 0.5, width: 0.9 }
  const rooms = [room({ id: 1, name: 'Left', width: 4, height: 4, doors: [{ ...shared, wall: 'right' }] }), room({ id: 2, name: 'Right', x: 4, width: 4, height: 4, doors: [{ ...shared, wall: 'left' }] })]

  it('builds the wall between them once', () => {
    const bill = planQuantities(rooms, 'm')
    near(bill.totals.wallFootprint, 28 * T - T * T) // two boxes' walls, less the corners where the middle wall meets the outside
    agreesWithAreaCard(rooms, bill)
  })

  it('counts the doorway once, but takes it out of the paint on each side of the wall', () => {
    const bill = planQuantities(rooms, 'm')
    expect(bill.totals.doors).toBe(1)
    near(bill.totals.paintInside, 2 * 4 * (4 - T) * H - 2 * 0.9 * 2.1)
    near(bill.totals.paintOutside, (24 + 4 * T) * H) // the doorway does not face the outdoors
  })

  it('lists each room where its floor and walls are', () => {
    const bill = planQuantities(rooms, 'm')
    expect(rowsOf(bill, 'floors')[0].detail).toBe('Left, Right')
    expect(rowsOf(bill, 'doors')[0].detail).toBe('Left') // (the room that draws it)
  })
})

describe('rooms of every shape', () => {
  const L = room({ shape: 'L', width: 6, height: 5, notchWidth: 2, notchHeight: 2, walls: { ...DEFAULT_L_WALLS } })
  const turned = room({ rotation: 30 })
  const quad = room({ shape: 'quad', width: 6, height: 4, corners: { tl: { x: 1, y: 0 }, tr: { x: 5, y: 0 }, br: { x: 6, y: 4 }, bl: { x: 0, y: 4 } } })

  it('agrees with the Area card for an L-shaped room, and paints round its notch', () => {
    agreesWithAreaCard([L])
    const bill = planQuantities([L], 'm')
    // 22 m round with five corners pointing out and one dipping in: a wall's thickness off the inside, and on to the outside
    near(bill.totals.paintInside, (22 - 4 * T) * H)
    near(bill.totals.paintOutside, (22 + 4 * T) * H)
  })

  it('counts a turned room the way it would be unturned', () => {
    agreesWithAreaCard([turned])
    const bill = planQuantities([turned], 'm')
    const straight = planQuantities([room()], 'm')
    near(bill.totals.wallFootprint, straight.totals.wallFootprint)
    near(bill.totals.paintInside, straight.totals.paintInside)
    near(bill.totals.paintOutside, straight.totals.paintOutside)
    near(bill.totals.wallLength, 18)
  })

  it('agrees with the Area card for a four-sided room, and paints the faces of a slanted wall', () => {
    agreesWithAreaCard([quad])
    const bill = planQuantities([quad], 'm')
    // the faces of the walls pulled in (and out) by half a wall: where the offset lines meet
    const corners = [{ x: 1, y: 0 }, { x: 5, y: 0 }, { x: 6, y: 4 }, { x: 0, y: 4 }]
    const offsetPerimeter = (sign) => {
      const lines = corners.map((p, i) => {
        const q = corners[(i + 1) % 4]
        const length = Math.hypot(q.x - p.x, q.y - p.y)
        const nx = -(q.y - p.y) / length // (into the room)
        const ny = (q.x - p.x) / length
        return { x: p.x + nx * (T / 2) * sign, y: p.y + ny * (T / 2) * sign, dx: (q.x - p.x) / length, dy: (q.y - p.y) / length }
      })
      const meet = (a, b) => {
        const t = ((b.x - a.x) * b.dy - (b.y - a.y) * b.dx) / (a.dx * b.dy - a.dy * b.dx)
        return { x: a.x + a.dx * t, y: a.y + a.dy * t }
      }
      const vertices = lines.map((line, i) => meet(lines[(i + 3) % 4], line))
      return vertices.reduce((sum, p, i) => sum + Math.hypot(vertices[(i + 1) % 4].x - p.x, vertices[(i + 1) % 4].y - p.y), 0)
    }
    near(bill.totals.paintInside, offsetPerimeter(1) * H, 5)
    near(bill.totals.paintOutside, offsetPerimeter(-1) * H, 5)
  })

  it('agrees with the Area card for a mix of shapes side by side', () => {
    agreesWithAreaCard([room({ id: 1 }), { ...L, id: 2, x: 5 }, { ...turned, id: 3, x: 20, y: 20 }, { ...quad, id: 4, x: 30, y: 0 }])
  })
})

describe('turned rooms beside other rooms', () => {
  it('builds the wall between a turned room and a plain one once: it is the plain room\'s, standing on the line between them', () => {
    const plain = room({ id: 1, width: 4, height: 4 })
    const turned = room({ id: 2, name: 'Turned', x: 3, y: 1, width: 4, height: 2, rotation: 90 }) // (turned a quarter: it fills x 4 to 6, y 0 to 4)
    const bill = planQuantities([plain, turned], 'm')
    near(bill.totals.wallFootprint, 16 * T + 8 * T) // all of the plain room's walls, and the turned room's other three
    // the outside of the pair is a 6 by 4 box round, as it would be with one room as wide as both (a little over where the turned room's
    // corners meet the plain one's, which are worked out apart; counting the wall between them as an outside one too would add 12 m²)
    const whole = planQuantities([room({ width: 6, height: 4 })], 'm')
    expect(bill.totals.paintOutside).toBeGreaterThan(whole.totals.paintOutside)
    expect(bill.totals.paintOutside - whole.totals.paintOutside).toBeLessThan(0.05 * whole.totals.paintOutside)
    // and the wall between them is painted on both sides, but is not an outside wall
    expect(bill.totals.paintInside).toBeGreaterThan(whole.totals.paintInside)
  })

  it('builds the wall between two turned rooms once: half each', () => {
    const one = room({ id: 1, name: 'One', width: 4, height: 4, rotation: 90 })
    const two = room({ id: 2, name: 'Two', x: 4, width: 4, height: 4, rotation: 90 })
    const bill = planQuantities([one, two], 'm')
    near(bill.totals.wallFootprint, 28 * T)
    near(bill.totals.wallLength, 28)
  })

  it('does not build a wall on a side of a turned room that is switched off', () => {
    const open = room({ rotation: 30, walls: { top: false, bottom: true, left: true, right: true } })
    near(planQuantities([open], 'm').totals.wallLength, 5 + 4 + 4)
  })
})

describe('several floors', () => {
  const ground = room({ id: 1, name: 'Hall', stairs: [{ id: 's', x: 1, y: 1, width: 1, length: 3, direction: 'n' }], furniture: [{ id: 'f1', type: 'sofa', label: 'Sofa', x: 1, y: 1, width: 2, depth: 0.9, height: 0.8, rotation: 0 }] })
  const upstairs = room({ id: 2, name: 'Bedroom', level: 1, furniture: [{ id: 'f2', type: 'bed', label: 'Bed', x: 1, y: 1, width: 1.6, depth: 2, height: 0.6, rotation: 0 }], doors: [{ id: 'bd', wall: 'top', offset: 0.5, width: 0.9, preset: 'bedroom' }] })
  const rooms = [ground, upstairs]

  it('adds up every floor, and agrees with the Area card for the whole house', () => {
    const bill = planQuantities(rooms, 'm')
    agreesWithAreaCard(rooms, bill)
    near(bill.totals.wallLength, 36) // 18 m of wall on each floor
  })

  it('says which floor each thing is on, only when there is more than one', () => {
    const bill = planQuantities(rooms, 'm')
    expect(rowsOf(bill, 'floors')[0].detail).toBe('Hall (Ground floor), Bedroom (Level 1)')
    expect(rowsOf(bill, 'doors')[0].detail).toBe('Bedroom (Level 1)')
    expect(planQuantities([ground], 'm').sections[0].rows[0].detail).toBe('Hall')
  })

  it('lists the stairs, with how many steps and how high they climb', () => {
    const rows = rowsOf(planQuantities(rooms, 'm'), 'stairs')
    expect(rows).toHaveLength(1)
    expect(rows[0].item).toBe('Staircase, straight')
    expect(rows[0].size).toContain(`${STAIR_STEPS} steps`)
    expect(rows[0].qty).toBe(1)
  })

  it('names each shape of stair in words, the ones with winders too', () => {
    const turns = ['left', 'right', 'u-left', 'u-right', 'spiral-left', 'winder-left', 'winder-right', 'half-winder-left', 'half-winder-right']
    const stairs = turns.map((turn, i) => ({ id: `s${i}`, x: 1, y: 1, width: 1, length: 2.4, direction: 'n', turn }))
    const items = rowsOf(planQuantities([room({ id: 3, name: 'Hall', stairs })], 'm'), 'stairs').map((row) => row.item)
    expect(items).toEqual([
      'Staircase, L-shaped, turning left',
      'Staircase, L-shaped, turning right',
      'Staircase, U-shaped, turning left',
      'Staircase, U-shaped, turning right',
      'Staircase, spiral',
      'Staircase, L-shaped with winders, turning left',
      'Staircase, L-shaped with winders, turning right',
      'Staircase, U-shaped with winders, turning left',
      'Staircase, U-shaped with winders, turning right',
    ])
  })
})

describe('doors and windows', () => {
  const rooms = [
    room({
      doors: [
        { id: 'a', wall: 'top', offset: 0.2, width: 0.9, preset: 'bedroom' },
        { id: 'b', wall: 'top', offset: 0.8, width: 0.9, preset: 'bedroom' },
        { id: 'c', wall: 'left', offset: 0.5, width: 1.2, preset: 'open' },
        { id: 'd', wall: 'right', offset: 0.5, width: 1 },
      ],
      windows: [
        { id: 'e', wall: 'bottom', offset: 0.3, width: 1.2, height: 1.2, sill: 0.9, preset: 'standard' },
        { id: 'f', wall: 'bottom', offset: 0.7, width: 1.2, height: 1.2, sill: 0.9, preset: 'standard' },
        { id: 'g', wall: 'bottom', offset: 0.5, width: 1.5, height: 2.1, sill: 0, preset: 'french' },
      ],
    }),
  ]
  const bill = planQuantities(rooms, 'm')

  it('counts those of one kind and size together', () => {
    const doors = rowsOf(bill, 'doors')
    expect(doors.map((r) => [r.item, r.qty])).toEqual([['Bedroom door', 2], ['Door', 1], ['Open doorway', 1]].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0])))
    expect(doors.find((r) => r.item === 'Open doorway').detail).toMatch(/no door in it/)
    expect(rowsOf(bill, 'windows').map((r) => [r.item, r.qty])).toEqual([['Window', 2], ['French window', 1]])
  })

  it('writes the size in the plan unit and the sill of a window', () => {
    expect(rowsOf(bill, 'doors').find((r) => r.item === 'Bedroom door').size).toBe('0.9 × 2.1 m (wide × high)')
    expect(rowsOf(bill, 'windows').find((r) => r.item === 'French window').size).toBe('1.5 × 2.1 m (wide × high), sill 0 m up')
    const feet = rowsOf(planQuantities(rooms, 'ft'), 'doors').find((r) => r.item === 'Bedroom door')
    expect(feet.size).toBe('3 × 6.9 ft (wide × high)')
  })

  it('counts as many as the schedule of doors and windows in the plan pack', () => {
    const schedule = openingSchedule(INITIAL_ROOMS)
    const sample = planQuantities(INITIAL_ROOMS, 'ft')
    expect(sample.totals.doors).toBe(schedule.filter((r) => r.kind === 'door').length)
    expect(sample.totals.windows).toBe(schedule.filter((r) => r.kind === 'window').length)
  })

  it('takes a French window (down to the floor) and a door out of the paint by their real height', () => {
    const one = planQuantities([room({ windows: [{ id: 'g', wall: 'bottom', offset: 0.5, width: 1.5, height: 2.1, sill: 0, preset: 'french' }] })], 'm')
    near(one.totals.paintInside, (18 - 4 * T) * H - 1.5 * 2.1)
  })
})

describe('furniture and fittings', () => {
  const piece = (id, type, extra = {}) => ({ id, type, label: type, x: 0, y: 0, width: 1, depth: 1, height: 1, rotation: 0, ...extra })
  const rooms = [
    room({ id: 1, name: 'Living', furniture: [piece('1', 'sofa', { label: 'Sofa', width: 2, depth: 0.9, height: 0.8 }), piece('2', 'chair', { label: 'Chair', width: 0.5, depth: 0.5, height: 0.9 }), piece('3', 'chair', { label: 'Chair', width: 0.5, depth: 0.5, height: 0.9 })] }),
    room({ id: 2, name: 'Bedroom', x: 5, furniture: [piece('4', 'chair', { label: 'Chair', width: 0.5, depth: 0.5, height: 0.9 }), piece('5', 'chair', { label: 'Chair', width: 0.6, depth: 0.6, height: 1 }), piece('6', 'bed', { label: 'Bed', width: 1.6, depth: 2, height: 0.6 }), piece('7', 'made-up-by-a-newer-version', { label: 'Thing' })] }),
  ]
  const rows = rowsOf(planQuantities(rooms, 'm'), 'furniture')

  it('counts pieces of the same kind and size together, with the rooms they are in', () => {
    const chair = rows.find((r) => r.item === 'Chair' && r.size === '0.5 × 0.5 × 0.9 m')
    expect(chair.qty).toBe(3)
    expect(chair.detail).toBe('Living ×2, Bedroom')
    expect(rows.find((r) => r.item === 'Chair' && r.size === '0.6 × 0.6 × 1 m').qty).toBe(1) // (a different size is a different line)
  })

  it('files each piece under its group, in the order of the catalogue, with unknown ones last', () => {
    expect(rows.map((r) => r.group)).toEqual(['Living & dining', 'Living & dining', 'Living & dining', 'Bedroom', 'Other'])
    expect(rows.find((r) => r.item === 'Thing').group).toBe('Other')
  })

  it('adds up to every piece placed', () => {
    expect(planQuantities(rooms, 'm').totals.furniture).toBe(7)
  })

  it('lists every piece the sample home and the ready-made homes have', () => {
    const pieces = (list) => list.reduce((sum, r) => sum + (r.furniture ?? []).length, 0)
    expect(planQuantities(INITIAL_ROOMS, 'ft').totals.furniture).toBe(pieces(INITIAL_ROOMS))
    TEMPLATES.forEach(({ key }) => {
      const built = buildTemplate(key)
      expect(planQuantities(built, 'ft').totals.furniture).toBe(pieces(built))
    })
  })

  it('counts pictures on the walls by size', () => {
    const hung = rowsOf(planQuantities([room({ pictures: [{ id: 'p1', width: 0.6, height: 0.4 }, { id: 'p2', width: 0.6, height: 0.4 }] })], 'm'), 'furniture')
    expect(hung).toHaveLength(1)
    expect(hung[0]).toMatchObject({ group: 'Pictures on the walls', item: 'Picture', qty: 2 })
  })

  it('says what to do when nothing is placed', () => {
    const bill = planQuantities([room()], 'm')
    expect(rowsOf(bill, 'furniture')).toEqual([])
    expect(section(bill, 'furniture').empty).toMatch(/Select a room and add pieces/)
  })
})

describe('colours', () => {
  it('groups the floor by finish and colour, and the paint by the colour of each wall', () => {
    const rooms = [
      room({ id: 1, name: 'A', width: 4, height: 4, floorMaterial: 'tile', floorColor: '#CFD8DC', wallColor: '#ffffff' }),
      room({ id: 2, name: 'B', x: 4, width: 4, height: 4, floorMaterial: 'tile', floorColor: '#cfd8dc', wallColor: '#ffffff', wallColors: { left: '#ff0000' } }),
      room({ id: 3, name: 'C', x: 8, width: 4, height: 4, floorMaterial: 'wood', floorColor: '#c8a882', wallColor: '#ff0000' }),
    ]
    const bill = planQuantities(rooms, 'm')
    const floors = rowsOf(bill, 'floors')
    expect(floors.map((r) => [r.item, r.colour, r.detail])).toEqual([['Tiles floor', '#cfd8dc', 'A, B'], ['Wood planks floor', '#c8a882', 'C']])
    const inside = rowsOf(bill, 'paint').filter((r) => r.item === 'Inside walls')
    expect(new Set(inside.map((r) => r.colour))).toEqual(new Set(['#ffffff', '#ff0000']))
    expect(rowsOf(bill, 'paint').filter((r) => r.item === 'Outside walls').map((r) => r.colour)).toContain('#ff0000')
    near(bill.totals.paintInside, 3 * 4 * (4 - T) * H)
  })
})

describe('colours: the two faces of a wall inside a room are their own paint', () => {
  const paintBy = (rooms, item) => new Map(rowsOf(planQuantities(rooms, 'm'), 'paint').filter((r) => r.item === item).map((r) => [r.colour, r.raw]))

  it("counts an outside face in the colour of its wall, the same as the inside (there is no separate outside colour: one an older plan kept is ignored)", () => {
    const outside = paintBy([room({ wallColor: '#ffffff', wallColors: { top: '#ff0000' } })], 'Outside walls')
    expect([...outside.keys()].sort()).toEqual(['#ff0000', '#ffffff']) // (the top wall is red on both faces)
    expect([...paintBy([room({ wallColor: '#ffffff', exteriorColor: '#0000ff', outsideColors: { top: '#0000ff' } })], 'Outside walls').keys()]).toEqual(['#ffffff'])
  })

  it('counts the two faces of a wall inside a room in their own colours', () => {
    const wall = { id: 'w', x1: 1, y1: 2, x2: 3, y2: 2, thickness: 0.1 }
    const base = room({ wallColor: '#ffffff' })
    const total = (r) => planQuantities([r], 'm').totals.paintInside
    const plain = total(base)
    near(total({ ...base, interiorWalls: [wall] }) - plain, 2 * 2 * H)
    const split = paintBy([{ ...base, interiorWalls: [{ ...wall, frontColor: '#ff0000', backColor: '#0000ff' }] }], 'Inside walls')
    near(split.get('#ff0000'), 2 * H)
    near(split.get('#0000ff'), 2 * H)
    const oneColour = paintBy([{ ...base, interiorWalls: [{ ...wall, color: '#ff0000' }] }], 'Inside walls')
    near(oneColour.get('#ff0000'), 2 * 2 * H) // (a wall painted before the faces were told apart has the one colour on both)
  })
})

describe('units', () => {
  it('says each quantity in the unit of the plan, with that unit beside it', () => {
    const rooms = [room()]
    const metres = rowsOf(planQuantities(rooms, 'm'), 'floors')[0]
    const feet = rowsOf(planQuantities(rooms, 'ft'), 'floors')[0]
    expect(metres.unit).toBe('m²')
    expect(feet.unit).toBe('sq ft')
    near(metres.qty, Math.round((5 - T) * (4 - T) * 100) / 100, 6)
    near(feet.qty, Math.round((5 - T) * (4 - T) * 10.763910416709722 * 10) / 10, 6)
    expect(feet.shown).toBe(`${feet.qtyText} sq ft`)
    expect(rowsOf(planQuantities(rooms, 'm'), 'walls').map((r) => r.unit)).toEqual(['m', 'm²', 'm³'])
    expect(rowsOf(planQuantities(rooms, 'ft'), 'walls').map((r) => r.unit)).toEqual(['ft', 'sq ft', 'cu ft'])
    expect(rowsOf(planQuantities(rooms, 'yd'), 'walls').map((r) => r.unit)).toEqual(['yd', 'yd²', 'yd³'])
    expect(rowsOf(planQuantities(rooms, 'in'), 'walls').map((r) => r.unit)).toEqual(['in', 'sq in', 'cu in'])
  })

  it('never changes what is counted: only how it is written', () => {
    ;['m', 'yd', 'ft', 'in'].forEach((unit) => {
      const bill = planQuantities(INITIAL_ROOMS, unit)
      near(bill.totals.wallFootprint, planQuantities(INITIAL_ROOMS, 'm').totals.wallFootprint)
      expect(bill.totals.doors).toBe(10)
    })
  })

  it('rounds to what a quantity is good for, and groups thousands', () => {
    expect(inUnit('area', 1, 'm')).toBe(1)
    expect(inUnit('area', 1.23456, 'm')).toBe(1.23)
    expect(inUnit('length', 1, 'ft')).toBe(3.3)
    expect(inUnit('count', 3, 'ft')).toBe(3)
    expect(quantityText('area', 1379, 'ft')).toBe('1,379.0')
    expect(quantityText('count', 1234, 'ft')).toBe('1,234')
  })
})

describe('the sample home and the ready-made homes', () => {
  const homes = [['the sample home', () => INITIAL_ROOMS, null], ...TEMPLATES.map((t) => [`the ${t.title} home`, () => buildTemplate(t.key), templatePlot(t.key)])]

  it.each(homes)('%s agrees with the Area card and gives sensible numbers', (name, make, plot) => {
    const rooms = make()
    const bill = planQuantities(rooms, 'ft')
    agreesWithAreaCard(rooms, bill)
    const t = bill.totals
    // every number is a real, positive number
    allRows(bill).forEach((r) => {
      expect(Number.isFinite(r.raw) && r.raw > 0).toBe(true)
      expect(r.qtyText).not.toMatch(/NaN|Infinity/)
    })
    // the walls: more than the floor's own edge, less than all the plot's; painted faces hold the wall twice over, less the holes
    expect(t.wallLength).toBeGreaterThan(0)
    expect(t.wallArea).toBeCloseTo(t.wallLength * H, 6)
    expect(t.paintInside).toBeGreaterThan(t.wallArea * 0.9)
    expect(t.paintInside + t.paintOutside).toBeLessThan(2 * t.wallArea)
    expect(t.paintOutside).toBeGreaterThan(0)
    // the house on its plot: the floor is most of the plot, and a bit more wall than a quarter of it
    if (plot) {
      const land = plot.width * plot.height
      expect(t.floorArea / land).toBeGreaterThan(0.6)
      expect(t.floorArea / land).toBeLessThan(1)
      expect(t.wallFootprint / land).toBeGreaterThan(0.08)
      expect(t.wallFootprint / land).toBeLessThan(0.25)
    }
    expect(t.doors).toBe(openingSchedule(rooms).filter((r) => r.kind === 'door').length)
    expect(t.windows).toBe(openingSchedule(rooms).filter((r) => r.kind === 'window').length)
  })

  it('counts a deck with no walls round it as outdoors: the house wall beside it is an outside wall', () => {
    const house = room({ id: 1, name: 'House', width: 4, height: 4 })
    const deck = room({ id: 2, name: 'Deck', x: 4, width: 2, height: 4, walls: { top: false, bottom: false, left: false, right: false } })
    const bill = planQuantities([house, deck], 'm')
    const outside = rowsOf(bill, 'paint').filter((r) => r.item === 'Outside walls')
    near(bill.totals.paintOutside, (16 + 4 * T) * H) // all four faces of the house, including the one on the deck
    expect(outside).toHaveLength(1)
    expect(rowsOf(bill, 'floors').map((r) => r.detail).join()).toContain('Deck')
  })
})

describe('plans of every sort', () => {
  it('gives real, positive numbers for plans with rooms of every shape, turned, on several floors, with openings, partitions and furniture', () => {
    for (let seed = 1; seed <= 60; seed += 1) {
      const rooms = randomRooms(seed)
      const bill = planQuantities(rooms, ['m', 'ft', 'yd', 'in'][seed % 4])
      allRows(bill).forEach((r) => {
        expect(Number.isFinite(r.raw), `seed ${seed}: ${r.item}`).toBe(true)
        expect(r.raw, `seed ${seed}: ${r.item}`).toBeGreaterThan(0)
        expect(r.qtyText).not.toMatch(/NaN|Infinity|-/)
      })
      Object.entries(bill.totals).forEach(([name, value]) => expect(Number.isFinite(value) && value >= 0, `seed ${seed}: ${name}`).toBe(true))
      near(bill.totals.floorArea, houseAreas(rooms).carpet)
      expect(bill.totals.furniture).toBe(rooms.length)
    }
  })
})

describe('an empty plan', () => {
  it('is empty, and says so without any lists', () => {
    const bill = planQuantities([], 'ft')
    expect(bill.empty).toBe(true)
    expect(bill.sections).toEqual([])
    expect(bill.notes).toEqual(QUANTITY_NOTES)
  })

  it('says in plain words that it counts from the plan, has no prices and adds nothing for waste', () => {
    const text = QUANTITY_NOTES.join(' ')
    expect(text).toMatch(/Check every figure on site/)
    expect(text).toMatch(/no prices/)
    expect(text).toMatch(/Price column/)
    expect(text).toMatch(/nothing added for waste/)
    expect(text).toMatch(/5 to 10 per cent/)
  })
})

describe('a wall set lower than the rest', () => {
  const door = { id: 'd', wall: 'top', offset: 0.5, width: 0.9 }
  const win = { id: 'w', wall: 'bottom', offset: 0.5, width: 1.2, height: 1.2, sill: 0.9 }

  it('changes nothing for a plan with no lower walls', () => {
    const plain = planQuantities([room({ doors: [door], windows: [win] })], 'm')
    near(plain.totals.wallArea, 18 * H)
    near(plain.totals.wallVolume, 18 * T * H)
    near(plain.totals.paintInside, (18 - 4 * T) * H - (0.9 * 2.1 + 1.2 * 1.2))
    expect(section(plain, 'walls').note).not.toContain('set lower')
  })

  it('counts the brickwork and the paint of a lowered wall at its own height', () => {
    const bill = planQuantities([room({ wallHeights: { top: 1.2 } })], 'm')
    const topLength = 5 + T // (the walls along the top and bottom are built across the corners, so they run a wall's thickness past the room's width)
    near(bill.totals.wallArea, 18 * H - topLength * (H - 1.2))
    near(bill.totals.wallVolume, 18 * T * H - topLength * T * (H - 1.2))
    // the inside face is a little shorter than the room is wide, the outside a little longer (as for a full wall)
    near(bill.totals.paintInside, (18 - 4 * T) * H - (5 - T) * (H - 1.2))
    near(bill.totals.paintOutside, (18 + 4 * T) * H - (5 + 3 * T) * (H - 1.2)) // (the top wall's outside takes in the two corner ends it is built across)
    expect(section(bill, 'walls').note).toContain('set lower')
    expect(rowsOf(bill, 'walls').find((r) => r.item === 'Wall area, one face').detail).toContain('up to')
  })

  it('does not take more out of a lowered wall for a door or window than the wall has', () => {
    const lowered = planQuantities([room({ wallHeights: { top: 1.0, bottom: 1.0 }, doors: [door], windows: [win] })], 'm')
    // the door (2.1 m) can only be as high as the wall (1 m); the window (sill 0.9) only 0.1 m of it
    const hole = 0.9 * 1.0 + 1.2 * 0.1
    near(lowered.totals.paintInside, (18 - 4 * T) * H - (5 - T) * 2 * (H - 1.0) - hole)
  })

  it('counts a wall drawn inside a room at its own height too', () => {
    const wall = { id: 'i', x1: 0, y1: 2, x2: 3, y2: 2, thickness: 0.115, doors: [], windows: [], pictures: [] }
    const full = planQuantities([room({ interiorWalls: [wall] })], 'm')
    const low = planQuantities([room({ interiorWalls: [{ ...wall, height: 1.0 }] })], 'm')
    near(full.totals.wallArea - low.totals.wallArea, 3 * (H - 1.0))
    near(full.totals.paintInside - low.totals.paintInside, 2 * 3 * (H - 1.0))
  })
})

describe('the name written for a paint colour', () => {
  it('goes in front of the rooms on the paint line, and a colour with no name shows only the rooms', () => {
    const plain = planQuantities([room()], 'm')
    expect(rowsOf(plain, 'paint')[0].detail).toBe('Hall')
    const named = planQuantities([room({ colourNames: { '#f5f0eb': { name: 'Warm white', code: 'AP 7841' } } })], 'm')
    expect(rowsOf(named, 'paint')[0].detail).toBe('Warm white, code AP 7841 \u00b7 Hall')
    expect(rowsOf(named, 'paint')[0].colour).toBe('#f5f0eb') // (the colour itself is the hex, as ever)
    // a name written for some other colour says nothing here
    expect(rowsOf(planQuantities([room({ colourNames: { '#112233': { name: 'Navy' } } })], 'm'), 'paint')[0].detail).toBe('Hall')
  })
})

describe('the name of a floor finish', () => {
  it('goes in front of the rooms on the floor line, and the floor line says the material', () => {
    const marble = planQuantities([room({ floorMaterial: 'marble', floorColor: '#f4f2ef', colourNames: { '#f4f2ef': { name: 'White marble' } } })], 'm')
    const line = rowsOf(marble, 'floors')[0]
    expect(line).toMatchObject({ item: 'Marble floor', colour: '#f4f2ef', detail: 'White marble \u00b7 Hall' })
    expect(rowsOf(planQuantities([room()], 'm'), 'floors')[0].detail).toBe('Hall') // (an old plan has no name: just the rooms, as ever)
  })

  it('reads plainly for the outdoor floors, with the area and no price', () => {
    const names = ['concrete', 'flagstone', 'gravel', 'grass'].map((floorMaterial) => rowsOf(planQuantities([room({ floorMaterial })], 'm'), 'floors')[0].item)
    expect(names).toEqual(['Concrete floor', 'Flagstone paving', 'Gravel surface', 'Lawn'])
    const lawn = planQuantities([room({ floorMaterial: 'grass' })], 'm')
    expect(rowsOf(lawn, 'floors')[0]).toMatchObject({ measure: 'area', unit: 'm\u00b2' })
    expect(rowsOf(lawn, 'floors')[0].qty).toBe(rowsOf(planQuantities([room()], 'm'), 'floors')[0].qty) // (the area is the same as for any floor)
    expect(JSON.stringify(lawn)).not.toMatch(/price\s*[:=]\s*\d/i)
  })
})

describe('wall finishes (brick, tiles...) shown in 3D', () => {
  it('leave every figure and every line of the lists as they were for a room with none, or with one we do not have', () => {
    const plain = planQuantities([room()], 'm')
    const unknown = planQuantities([room({ wallFinish: 'gold', outerFinish: 'plain' })], 'm')
    expect(unknown).toEqual(plain)
    expect(rowsOf(plain, 'paint').every((r) => !/finish/i.test(r.detail))).toBe(true)
  })

  it('add a note to the paint line of the side they are on, naming the finish and the rooms, with no change to any figure and no price', () => {
    const plain = planQuantities([room()], 'm')
    const bill = planQuantities([room({ wallFinish: 'brick', outerFinish: 'tiles' })], 'm')
    expect(bill.totals).toEqual(plain.totals)
    const [inside] = rowsOf(bill, 'paint').filter((r) => r.item === 'Inside walls')
    const [outside] = rowsOf(bill, 'paint').filter((r) => r.item === 'Outside walls')
    expect(inside.detail).toContain('Wall finish shown in 3D: Brick (Hall). Not paint')
    expect(inside.detail).not.toContain('Tiles')
    expect(outside.detail).toContain('Wall finish shown in 3D: Tiles (small) (Hall)')
    expect(inside.qty).toBe(rowsOf(plain, 'paint').find((r) => r.item === 'Inside walls').qty)
    expect(JSON.stringify(bill)).not.toMatch(/price\s*[:=]\s*\d/i)
  })

  it('say so, and only that, for the four worn finishes (siding, weathered plaster, roughcast, concrete)', () => {
    const plain = planQuantities([room()], 'm')
    ;[['siding', 'Lap siding'], ['weathered', 'Weathered plaster'], ['roughcast', 'Roughcast (stucco)'], ['concrete', 'Bare concrete']].forEach(([key, name]) => {
      const bill = planQuantities([room({ wallFinish: key })], 'm')
      expect(bill.totals).toEqual(plain.totals)
      expect(rowsOf(bill, 'paint').find((r) => r.item === 'Inside walls').detail).toContain(`Wall finish shown in 3D: ${name} (Hall). Not paint`)
    })
  })

  it('name the rooms that have it, not the rest of the rooms that share the colour', () => {
    const rooms = [room({ id: 1, name: 'Hall', wallFinish: 'stone' }), room({ id: 2, name: 'Study', x: 6 })]
    const [inside] = rowsOf(planQuantities(rooms, 'm'), 'paint').filter((r) => r.item === 'Inside walls')
    expect(inside.detail).toContain('Hall, Study')
    expect(inside.detail).toContain('Stone cladding (Hall)')
    expect(inside.detail).not.toContain('Stone cladding (Hall, Study)')
  })
})

describe('paint finishes (glossy, sand...) shown in 3D', () => {
  it('leave every figure and every line of the lists as they were for a room with none, matt, or one we do not have', () => {
    const plain = planQuantities([room()], 'm')
    expect(planQuantities([room({ wallPaint: 'matt', outerPaint: 'chrome' })], 'm')).toEqual(plain)
    expect(rowsOf(plain, 'paint').every((r) => !/finish/i.test(r.detail))).toBe(true)
  })

  it('add a short note to the paint line of the side they are on, with no change to any figure and no price', () => {
    const plain = planQuantities([room()], 'm')
    const bill = planQuantities([room({ wallPaint: 'gloss', outerPaint: 'sand' })], 'm')
    expect(bill.totals).toEqual(plain.totals)
    const inside = rowsOf(bill, 'paint').find((r) => r.item === 'Inside walls')
    const outside = rowsOf(bill, 'paint').find((r) => r.item === 'Outside walls')
    expect(inside.detail).toContain('Paint finish shown in 3D: Glossy (Hall). Ask your supplier for that finish.')
    expect(inside.detail).not.toContain('Sand')
    expect(outside.detail).toContain('Paint finish shown in 3D: Sand (Hall)')
    expect(inside.qty).toBe(rowsOf(plain, 'paint').find((r) => r.item === 'Inside walls').qty)
    expect(JSON.stringify(bill)).not.toMatch(/price\s*[:=]\s*\d/i)
  })

  it('name the rooms that have it, and say nothing for a side that has a wall finish instead', () => {
    const rooms = [room({ id: 1, name: 'Hall', wallPaint: 'velvet' }), room({ id: 2, name: 'Study', x: 6 }), room({ id: 3, name: 'Den', x: 12, wallPaint: 'peel', wallFinish: 'brick' })]
    const [inside] = rowsOf(planQuantities(rooms, 'm'), 'paint').filter((r) => r.item === 'Inside walls')
    expect(inside.detail).toContain('Velvet (Hall)')
    expect(inside.detail).not.toContain('Orange peel')
    expect(inside.detail).toContain('Wall finish shown in 3D: Brick (Den)')
  })
})
