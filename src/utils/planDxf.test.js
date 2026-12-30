// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { DXF_LAYERS, DXF_VERSION, INSUNITS_MILLIMETRES, downloadPlanDxf, dxfText, planDxf, planDxfName } from './planDxf'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { buildTemplate } from '../constants/templates'
import { readDxf, dxfProblems } from '../test/dxfCheck'
import { roomArea } from './areas'
import { DISCLAIMER } from '../constants/disclaimer'
import { box as roomBox, captureDownload } from './aToPTestHelpers'

const room = (extra) => roomBox(1, 'Hall', 0, 0, 4, 3, extra)
const make = (rooms, extra = {}) => planDxf({ rooms, unit: 'm', north: null, title: 'Plan', ...extra })
const dxfOf = (rooms, extra) => readDxf(make(rooms, extra).dxf)

const area = (points) => points.reduce((sum, [x, y], i) => sum + (x * points[(i + 1) % points.length][1] - points[(i + 1) % points.length][0] * y), 0) / 2
const box = (points) => ({ left: Math.min(...points.map((p) => p[0])), right: Math.max(...points.map((p) => p[0])), bottom: Math.min(...points.map((p) => p[1])), top: Math.max(...points.map((p) => p[1])) })
const onLayer = (file, layer, type) => file.entities.filter((e) => e.layer === layer && (!type || e.type === type))
const outlineOf = (file, index = 0) => onLayer(file, 'ROOM-OUTLINES', 'POLYLINE')[index].points

// a ready-made house with every kind of thing in it: turned, L-shaped and four-sided rooms, interior walls with a door and a window, stairs, furniture, a doorway with no door
function kitchenSink() {
  return [
    room({ id: 1, name: 'Living', x: 0, y: 0, width: 6, height: 4, doors: [{ id: 'd1', wall: 'bottom', offset: 0.3, width: 0.9 }, { id: 'd2', wall: 'right', offset: 0.5, width: 1.2, preset: 'open' }], windows: [{ id: 'w1', wall: 'top', offset: 0.5, width: 1.2, height: 1.2 }], furniture: [{ id: 'f1', type: 'sofa', x: 1, y: 1, width: 2, depth: 0.9, height: 0.8, rotation: 30 }] }),
    room({ id: 2, name: 'Study', x: 6, y: 0, width: 4, height: 4, doors: [{ id: 'd2', wall: 'left', offset: 0.5, width: 1.2, preset: 'open' }], interiorWalls: [{ id: 'i1', x1: 2, y1: 0, x2: 2, y2: 4, thickness: 0.115, doors: [{ id: 'd3', offset: 0.5, width: 0.9 }], windows: [{ id: 'w2', offset: 0.15, width: 0.6, height: 1 }] }] }),
    room({ id: 3, name: 'Hall L', x: 0, y: 4, width: 6, height: 5, shape: 'L', notchWidth: 2, notchHeight: 2, walls: { top: true, notchV: true, notchH: true, right: true, bottom: true, left: true }, stairs: [{ id: 's1', x: 1, y: 1, width: 1, length: 3, direction: 'n' }, { id: 's2', x: 3.5, y: 2.5, width: 0.9, length: 2, direction: 'e', turn: 'u-left' }] }),
    room({ id: 4, name: 'Turned', x: 12, y: 1, width: 4, height: 3, rotation: 30, doors: [{ id: 'd4', wall: 'top', offset: 0.5, width: 0.9, flip: true }], windows: [{ id: 'w3', wall: 'left', offset: 0.5, width: 1, height: 1 }], stairs: [{ id: 's3', x: 1, y: 0.5, width: 0.9, length: 2, direction: 's', turn: 'spiral-right' }] }),
    room({ id: 5, name: 'Odd four', x: 10, y: 6, width: 5, height: 4, shape: 'quad', corners: { tl: { x: 0, y: 0.5 }, tr: { x: 5, y: 0 }, br: { x: 4.5, y: 4 }, bl: { x: 0.5, y: 3.5 } }, doors: [{ id: 'd5', wall: 'top', offset: 0.5, width: 0.9 }], windows: [{ id: 'w4', wall: 'right', offset: 0.5, width: 1, height: 1 }] }),
    room({ id: 6, name: 'Upstairs', x: 0, y: 0, width: 5, height: 4, level: 1, stairs: [{ id: 's4', x: 1, y: 1, width: 1, length: 3, direction: 'e' }] }),
  ]
}

afterEach(() => vi.restoreAllMocks())

describe('the file is sound', () => {
  it('passes a strict check for the sample home, in every unit, with and without north, and for every ready-made home', () => {
    ;[INITIAL_ROOMS, buildTemplate('1bhk'), buildTemplate('2bhk'), buildTemplate('3bhk'), buildTemplate('4bhk')].forEach((rooms) => {
      ;['m', 'ft', 'in', 'yd'].forEach((unit) => {
        ;[null, 0, 40, 359].forEach((north) => {
          const { dxf } = planDxf({ rooms, unit, north, title: 'My floor plan' })
          expect(dxfProblems(dxf)).toEqual([])
        })
      })
    })
  })

  it('passes it for a house with turned, L-shaped and four-sided rooms, interior walls, stairs and furniture, on each floor', () => {
    const rooms = kitchenSink()
    ;[0, 1].forEach((level) => expect(dxfProblems(make(rooms, { level, north: 90 }).dxf)).toEqual([]))
  })

  it('has no NaN or infinity in it, even for rooms with missing or damaged parts', () => {
    const damaged = [
      room({ id: 1, shape: 'L' }), // an L with no notch
      room({ id: 2, x: 5, shape: 'quad', corners: { tl: { x: NaN, y: 0 } } }),
      room({ id: 3, x: 10, rotation: NaN, doors: 'nope', windows: [null, 3], furniture: [{ id: 'f', x: 1 }], stairs: [{ id: 's' }] }),
      room({ id: 4, x: 15, walls: 7, interiorWalls: [{ id: 'i', x1: 0, y1: 0, x2: NaN, y2: 1 }] }),
      { id: 5, name: 'No size' },
      null,
    ]
    const { dxf } = make(damaged)
    expect(dxf).not.toMatch(/NaN|Infinity|undefined|null/)
    expect(dxfProblems(dxf)).toEqual([])
  })

  it('is release 12 with every section closed, ends with EOF, and uses whole-number codes on odd lines', () => {
    const { dxf } = make([room()])
    const lines = dxf.split('\r\n')
    expect(lines.length % 2).toBe(1) // (the last, empty, one comes after the final break)
    expect(lines.slice(0, 6)).toEqual(['0', 'SECTION', '2', 'HEADER', '9', '$ACADVER'])
    expect(readDxf(dxf).header.$ACADVER[0][1]).toBe(DXF_VERSION)
    expect(lines.filter((line) => line === 'SECTION')).toHaveLength(4)
    expect(lines.filter((line) => line === 'ENDSEC')).toHaveLength(4)
    expect(lines.slice(-3)).toEqual(['0', 'EOF', ''])
  })

  it('the checker really does catch a broken file', () => {
    const { dxf } = make([room()])
    expect(dxfProblems(dxf.replace('ENDSEC\r\n0\r\nEOF', 'EOF'))).not.toEqual([])
    expect(dxfProblems(dxf.replace('\r\n0\r\nEOF\r\n', '\r\n'))).not.toEqual([])
    expect(dxfProblems(dxf.replace('WALLS', 'WALLZ'))).not.toEqual([]) // a layer that is not in the table
    expect(dxfProblems(dxf.replace(/\r\n10\r\n0\.0\r\n/, '\r\n10\r\nNaN\r\n'))).not.toEqual([])
    expect(dxfProblems(dxf.replace('\r\n70\r\n0\r\n', '\r\n70\r\n0.5\r\n'))).not.toEqual([]) // a whole number written as a decimal
    expect(dxfProblems(dxf.replace(/\r\n0\r\nSEQEND/, '\r\n0\r\nLINE'))).not.toEqual([])
    expect(dxfProblems(dxf.replace('0\r\nEOF\r\n', '0\r\nEOF\r\n0\r\nEOF\r\n'))).not.toEqual([])
    expect(dxfProblems('')).not.toEqual([])
  })
})

describe('layers', () => {
  it('has every layer in its table, named for what is on it, and each with a colour', () => {
    const file = dxfOf([room()])
    expect(file.layers.map((l) => l.name)).toEqual(['0', ...DXF_LAYERS.map((l) => l.name)])
    expect(file.layers.every((l) => l.color >= 1 && l.color <= 255)).toBe(true)
    expect(DXF_LAYERS.map((l) => l.name)).toEqual(expect.arrayContaining(['WALLS', 'DOORS', 'WINDOWS', 'FURNITURE', 'STAIRS', 'ROOM-LABELS', 'DIMENSIONS', 'NOTES']))
  })

  it('puts each kind of thing on its own layer, and reports how many', () => {
    const { counts, dxf } = make(kitchenSink().filter((r) => !r.level))
    const file = readDxf(dxf)
    expect(counts).toEqual(Object.fromEntries(DXF_LAYERS.map(({ name }) => [name, file.counts[name] ?? 0])))
    ;['WALLS', 'DOORS', 'WINDOWS', 'FURNITURE', 'STAIRS', 'ROOM-OUTLINES', 'ROOM-LABELS', 'DIMENSIONS', 'NOTES'].forEach((name) => expect(counts[name]).toBeGreaterThan(0))
    expect(counts.NORTH).toBe(0) // (not set)
    expect(file.entities.some((e) => e.layer === '0')).toBe(false) // nothing is left on the default layer
  })

  it('draws the north arrow only when north is set', () => {
    expect(make([room()], { north: null }).counts.NORTH).toBe(0)
    const set = make([room()], { north: 0 })
    expect(set.counts.NORTH).toBeGreaterThan(0)
    expect(readDxf(set.dxf).entities.find((e) => e.layer === 'NORTH' && e.type === 'TEXT').text).toBe('N')
  })

  it('draws a north that points to the right to the right of the middle of the arrow', () => {
    const arrow = readDxf(make([room()], { north: 90 }).dxf).entities.find((e) => e.layer === 'NORTH' && e.type === 'POLYLINE').points
    const centre = readDxf(make([room()], { north: 90 }).dxf).entities.find((e) => e.layer === 'NORTH' && e.type === 'CIRCLE').centre
    const tip = arrow[0] // the arrow's first point is its tip
    expect(tip[0]).toBeGreaterThan(centre[0] + 1)
    expect(Math.abs(tip[1] - centre[1])).toBeLessThan(1)
  })
})

describe('the plot layer', () => {
  const plot = { x: -2, y: -1, width: 9.144, height: 6 } // round the 4 x 3 m room, 2 m clear on the left and 1 m above

  it('has the PLOT layer in its table, dashed, and nothing on it when there is no plot', () => {
    const none = make([room()])
    expect(none.counts.PLOT).toBe(0)
    const file = readDxf(none.dxf)
    expect(file.layers.map((l) => l.name)).toContain('PLOT')
    expect(none.dxf).toMatch(/\r\nLTYPE\r\n2\r\nDASHED\r\n/)
    expect(dxfProblems(none.dxf)).toEqual([])
    expect(none.dxf).not.toMatch(/The plot \(layer PLOT/)
  })

  it('draws the plot as one closed line, at true size in millimetres, in the right place against the rooms', () => {
    const made = make([room()], { plot })
    expect(dxfProblems(made.dxf)).toEqual([])
    const file = readDxf(made.dxf)
    const line = onLayer(file, 'PLOT', 'POLYLINE')
    expect(line).toHaveLength(1)
    expect(line[0].closed).toBe(true)
    const b = box(line[0].points)
    expect(b.right - b.left).toBeCloseTo(9144, 0)
    expect(b.top - b.bottom).toBeCloseTo(6000, 0)
    const room0 = box(outlineOf(file))
    expect(room0.left - b.left).toBeCloseTo(2000, 0) // the room is 2 m in from the plot's left edge
    expect(b.top - room0.top).toBeCloseTo(1000, 0) // and 1 m below its top edge (CAD's y runs up)
    expect(b.bottom).toBeCloseTo(room0.bottom - (6 - 3 - 1) * 1000, 0)
  })

  it('writes its size above it, in the unit of the plan', () => {
    const words = (unit) => onLayer(readDxf(make([room()], { plot, unit }).dxf), 'PLOT', 'TEXT').map((t) => t.text)
    expect(words('ft')).toEqual(['Plot 30 x 19.7 ft'])
    expect(words('m')).toEqual(['Plot 9.1 x 6 m'])
  })

  it('writes its size above the overall width, not on top of it, when the plot is tight round the house', () => {
    const file = readDxf(make([room()], { plot: { x: -0.5, y: -0.5, width: 5, height: 4 } }).dxf)
    const [label] = onLayer(file, 'PLOT', 'TEXT')
    const width = onLayer(file, 'DIMENSIONS', 'TEXT').find((t) => t.turn === 0)
    expect(label.at[1] - label.height / 2).toBeGreaterThan(width.at[1] + width.height)
  })

  it('keeps the north arrow outside the plot', () => {
    const file = readDxf(make([room()], { plot: { x: -0.5, y: -0.5, width: 12, height: 4 }, north: 0 }).dxf)
    const plotRight = box(onLayer(file, 'PLOT', 'POLYLINE')[0].points).right
    const [ring] = onLayer(file, 'NORTH', 'CIRCLE')
    expect(ring.centre[0] - ring.radius).toBeGreaterThan(plotRight)
  })

  it('says where the plot is against the origin, in the notes', () => {
    const notes = onLayer(readDxf(make([room()], { plot }).dxf), 'NOTES', 'TEXT').map((t) => t.text).join(' ')
    expect(notes).toMatch(/The plot \(layer PLOT, a dashed line\) is 9\.1 x 6 m, with its lower left corner -2000 mm across and -2000 mm up from the origin/)
  })

  it('keeps the notes clear of the plot, below it', () => {
    const file = readDxf(make([room()], { plot }).dxf)
    const lowestPlot = Math.min(...onLayer(file, 'PLOT').flatMap((e) => (e.points ?? [e.at ?? e.centre ?? [0, 0]]).map((p) => p[1])))
    const highestNote = Math.max(...onLayer(file, 'NOTES', 'TEXT').map((t) => t.at?.[1] ?? t.point?.[1] ?? 0))
    expect(highestNote).toBeLessThan(lowestPlot)
  })

  it('is on the same page scale as a plan that reaches that far, and the origin stays at the house', () => {
    const big = make([room()], { plot: { x: -30, y: -30, width: 80, height: 60 } })
    expect(big.scale).toBeGreaterThan(make([room()]).scale)
    const file = readDxf(big.dxf)
    expect(box(outlineOf(file)).left).toBe(0)
    expect(box(outlineOf(file)).bottom).toBe(0)
  })

  it('ignores a plot that is not one, and draws the file as before', () => {
    expect(make([room()], { plot: { x: 0, y: 0, width: 0, height: 5 } }).dxf).toBe(make([room()]).dxf)
    expect(make([room()], { plot: 'big' }).dxf).toBe(make([room()]).dxf)
  })

  it('goes into the downloaded file', () => {
    const saved = captureDownload()
    expect(downloadPlanDxf({ name: 'Plot test', rooms: [room()], unit: 'm', plot }).ok).toBe(true)
    return saved.blob.text().then((text) => expect(text).toMatch(/Plot 9\.1 x 6 m/))
  })
})

describe('true scale and units', () => {
  it('writes millimetres: a 4 m by 3 m room is 4000 by 3000 in the file, and says so in the header and on the drawing', () => {
    const file = dxfOf([room()])
    const outline = box(outlineOf(file))
    expect(outline.right - outline.left).toBeCloseTo(4000, 3)
    expect(outline.top - outline.bottom).toBeCloseTo(3000, 3)
    expect(Math.abs(area(outlineOf(file)))).toBeCloseTo(12 * 1e6, 0)
    expect(INSUNITS_MILLIMETRES).toBe(4)
    expect(file.header.$INSUNITS).toEqual([[70, '4']])
    const notes = onLayer(file, 'NOTES', 'TEXT').map((e) => e.text).join(' ')
    expect(notes).toMatch(/1 drawing unit = 1 millimetre/)
    expect(notes).toMatch(/true scale/)
    expect(notes).toMatch(/lower left corner/)
  })

  it('measures the real length between the outer faces of the walls, and between the inner faces', () => {
    const file = dxfOf([room({ wallThickness: 0.23 })])
    const loops = onLayer(file, 'WALLS', 'POLYLINE').map((e) => box(e.points))
    expect(loops).toHaveLength(2)
    const [outer, inner] = loops.sort((a, b) => b.right - b.left - (a.right - a.left))
    expect(outer.right - outer.left).toBeCloseTo(4230, 3) // 4 m between the middles of the walls and a wall's thickness more outside to outside
    expect(outer.top - outer.bottom).toBeCloseTo(3230, 3)
    expect(inner.right - inner.left).toBeCloseTo(3770, 3) // the clear width of the room
    expect(inner.top - inner.bottom).toBeCloseTo(2770, 3)
  })

  it('is as big in the file in every display unit: the unit only changes what the writing says', () => {
    const sizes = ['m', 'ft', 'in'].map((unit) => box(outlineOf(dxfOf([room()], { unit }))))
    sizes.forEach((size) => expect(size).toEqual(sizes[0]))
    expect(onLayer(dxfOf([room()], { unit: 'ft' }), 'DIMENSIONS', 'TEXT').map((e) => e.text)).toEqual(['13.12ft', '9.84ft'])
    expect(onLayer(dxfOf([room()], { unit: 'm' }), 'DIMENSIONS', 'TEXT').map((e) => e.text)).toEqual(['4.0m', '3.0m'])
  })

  it('keeps the sizes of a house drawn in feet: the sample home’s Living Room is 17 ft by 13.25 ft long in millimetres', () => {
    const file = dxfOf(INITIAL_ROOMS, { unit: 'ft' })
    const living = INITIAL_ROOMS.findIndex((r) => r.name === 'Living Room')
    const outline = box(outlineOf(file, living))
    expect(outline.right - outline.left).toBeCloseTo(17 * 304.8, 2)
    expect(outline.top - outline.bottom).toBeCloseTo(13.25 * 304.8, 2)
  })

  it('writes the plan the right way up: the room that is lower on the plan is lower in the file, left stays left', () => {
    const file = dxfOf([room({ id: 1, name: 'Top left' }), room({ id: 2, name: 'Bottom', y: 3 }), room({ id: 3, name: 'Right', x: 4 })])
    const [top, bottom, right] = [0, 1, 2].map((i) => box(outlineOf(file, i)))
    expect(bottom.top).toBeLessThanOrEqual(top.bottom + 1e-6)
    expect(top.top - bottom.top).toBeCloseTo(3000, 3)
    expect(right.left).toBeGreaterThan(top.left)
    // the lower left corner of the house is the origin
    expect(Math.min(...onLayer(file, 'ROOM-OUTLINES').flatMap((e) => e.points.map((p) => p[0])))).toBeCloseTo(0, 6)
    expect(Math.min(...onLayer(file, 'ROOM-OUTLINES').flatMap((e) => e.points.map((p) => p[1])))).toBeCloseTo(0, 6)
  })

  it('keeps a room’s area through the file for plain, L-shaped and four-sided rooms, turned or not', () => {
    const rooms = kitchenSink().filter((r) => !r.level)
    const file = dxfOf(rooms)
    onLayer(file, 'ROOM-OUTLINES', 'POLYLINE').forEach((outline, i) => expect(Math.abs(area(outline.points)) / 1e6).toBeCloseTo(roomArea(rooms[i]), 4))
  })

  it('sizes the writing for printing at the 1:N the file says', () => {
    const { scale, dxf } = make([room()])
    const file = readDxf(dxf)
    expect(scale).toBe(100)
    expect(onLayer(file, 'ROOM-LABELS', 'TEXT')[0].height).toBeCloseTo(2.3 * 100, 3)
    expect(onLayer(file, 'DIMENSIONS', 'TEXT')[0].height).toBeCloseTo(2.5 * 100, 3)
    expect(onLayer(file, 'NOTES', 'TEXT').map((e) => e.text).join(' ')).toMatch(/1:100/)
    expect(make([room({ width: 40, height: 30 })]).scale).toBeGreaterThan(100) // a bigger house is printed smaller
  })
})

describe('walls', () => {
  it('is one outline with no line inside the masonry, even for several rooms side by side', () => {
    const file = dxfOf([room({ id: 1 }), room({ id: 2, x: 4 })])
    const loops = onLayer(file, 'WALLS', 'POLYLINE')
    // the whole house, then the face of each room: three loops, and the shared wall is one wall between the two
    expect(loops).toHaveLength(3)
    const widths = loops.map((l) => box(l.points)).map((b) => Math.round(b.right - b.left)).sort((a, b) => a - b)
    expect(widths).toEqual([3770, 3770, 8230])
    expect(loops.every((l) => l.closed)).toBe(true)
  })

  it('leaves a gap where a door or a window opens', () => {
    const closed = onLayer(dxfOf([room()]), 'WALLS', 'POLYLINE').length
    const withDoor = onLayer(dxfOf([room({ doors: [{ id: 'd', wall: 'bottom', offset: 0.5, width: 1 }] })]), 'WALLS', 'POLYLINE')
    expect(closed).toBe(2) // outside and inside of a closed room
    expect(withDoor).toHaveLength(1) // the door opens the ring, so the two loops are one
    const file = dxfOf([room({ windows: [{ id: 'w', wall: 'top', offset: 0.5, width: 1, height: 1 }] })])
    expect(onLayer(file, 'WALLS', 'POLYLINE')).toHaveLength(1)
  })

  it('leaves out a wall that is switched off, and keeps its outline', () => {
    const file = dxfOf([room({ walls: { top: true, bottom: true, left: true, right: false } })])
    expect(onLayer(file, 'WALLS', 'POLYLINE')).toHaveLength(1)
    expect(onLayer(file, 'ROOM-OUTLINES')).toHaveLength(1)
  })

  it('draws interior walls at their thickness, cut for their door', () => {
    const file = dxfOf([room({ width: 6, interiorWalls: [{ id: 'i', x1: 3, y1: 0, x2: 3, y2: 3, thickness: 0.2, doors: [{ id: 'd', offset: 0.5, width: 0.8 }], windows: [] }] })])
    const loops = onLayer(file, 'WALLS', 'POLYLINE')
    // the house, and the two rooms the wall makes inside it, joined through the door
    expect(loops.length).toBeGreaterThanOrEqual(2)
    const faces = loops.flatMap((l) => l.points.map((p) => Math.round(p[0])))
    expect(faces).toEqual(expect.arrayContaining([2900, 3100])) // 3 m from the left, 0.1 m either side
  })
})

describe('doors and windows', () => {
  it('draws a window as its two faces and the glass between, across the gap', () => {
    const file = dxfOf([room({ windows: [{ id: 'w', wall: 'top', offset: 0.5, width: 1.2, height: 1.2 }] })])
    const lines = onLayer(file, 'WINDOWS', 'LINE')
    expect(lines).toHaveLength(3)
    lines.forEach((l) => expect(Math.abs(l.points[1][0] - l.points[0][0])).toBeCloseTo(1200, 3))
    const ys = lines.map((l) => l.points[0][1]).sort((a, b) => a - b)
    expect(ys[2] - ys[0]).toBeCloseTo(230, 3) // the wall's thickness
    expect(ys[1]).toBeCloseTo(3000, 3) // the glass is in the middle of the wall, which is on the top edge of the room (y = 3000 in CAD)
  })

  it('draws a door as a leaf square to the wall and the arc it sweeps, into the room', () => {
    const file = dxfOf([room({ doors: [{ id: 'd', wall: 'bottom', offset: 0.5, width: 0.9 }] })])
    const [leaf] = onLayer(file, 'DOORS', 'LINE')
    const [arc] = onLayer(file, 'DOORS', 'ARC')
    // hinged at the start of the opening (1.55 m along the bottom wall, which is Y = 0), the leaf up into the room
    expect(leaf.points[0][0]).toBeCloseTo(1550, 3)
    expect(leaf.points[0][1]).toBeCloseTo(0, 3)
    expect(leaf.points[1][0]).toBeCloseTo(1550, 3)
    expect(leaf.points[1][1]).toBeCloseTo(900, 3)
    expect(arc.centre[0]).toBeCloseTo(1550, 3)
    expect(arc.radius).toBeCloseTo(900, 3)
    // anticlockwise from the shut leaf (along the wall, to the right) to the open leaf (up)
    expect(arc.from).toBeCloseTo(0, 3)
    expect(arc.to).toBeCloseTo(90, 3)
  })

  it('swings a door set to open the other way out of the room, with the arc the right way round', () => {
    const file = dxfOf([room({ doors: [{ id: 'd', wall: 'bottom', offset: 0.5, width: 0.9, flip: true }] })])
    const [leaf] = onLayer(file, 'DOORS', 'LINE')
    const [arc] = onLayer(file, 'DOORS', 'ARC')
    expect(leaf.points[1][1]).toBeCloseTo(-900, 3) // out of the room, below the bottom wall
    expect(arc.from).toBeCloseTo(270, 3)
    expect(arc.to).toBeCloseTo(0, 3)
  })

  it('draws no leaf and no swing for an open doorway, but still leaves the gap', () => {
    const file = dxfOf([room({ doors: [{ id: 'd', wall: 'bottom', offset: 0.5, width: 1.2, preset: 'open' }] })])
    expect(onLayer(file, 'DOORS')).toHaveLength(0)
    expect(onLayer(file, 'WALLS', 'POLYLINE')).toHaveLength(1)
  })

  it('draws a doorway two rooms share once, swinging into the room that owns it', () => {
    const door = { id: 'shared', wall: 'right', offset: 0.5, width: 0.9 }
    const file = dxfOf([room({ id: 1, doors: [door] }), room({ id: 2, x: 4, doors: [{ ...door, wall: 'left' }] })])
    expect(onLayer(file, 'DOORS', 'ARC')).toHaveLength(1)
    expect(onLayer(file, 'DOORS', 'LINE')).toHaveLength(1)
  })

  it('draws the doors and windows of turned and four-sided rooms in the right place on the walls', () => {
    const rooms = kitchenSink().filter((r) => !r.level)
    const file = dxfOf(rooms)
    // every swing is as long as its door is wide, and sweeps a quarter of a circle
    onLayer(file, 'DOORS', 'ARC').forEach((arc) => expect(((arc.to - arc.from + 360) % 360)).toBeCloseTo(90, 3))
    // every window has its three lines the same length
    const windows = onLayer(file, 'WINDOWS', 'LINE')
    expect(windows.length % 3).toBe(0)
    for (let i = 0; i < windows.length; i += 3) {
      const lengths = windows.slice(i, i + 3).map((l) => Math.hypot(l.points[1][0] - l.points[0][0], l.points[1][1] - l.points[0][1]))
      lengths.forEach((length) => expect(length).toBeCloseTo(lengths[0], 3))
    }
  })
})

describe('stairs and furniture', () => {
  it('draws a stair as its outline, its steps and the way up, and a spiral’s column', () => {
    const file = dxfOf([room({ width: 6, height: 5, stairs: [{ id: 's', x: 1, y: 1, width: 1, length: 3, direction: 'n' }] })])
    expect(onLayer(file, 'STAIRS', 'POLYLINE').length).toBe(2) // the outline and the way up
    expect(onLayer(file, 'STAIRS', 'LINE').length).toBe(17 + 2) // 17 steps' lines between 18 risers, and the arrowhead
    const outline = box(onLayer(file, 'STAIRS', 'POLYLINE').find((p) => p.closed).points)
    expect(outline.right - outline.left).toBeCloseTo(1000, 3)
    expect(outline.top - outline.bottom).toBeCloseTo(3000, 3)
    const spiral = dxfOf([room({ stairs: [{ id: 's', x: 1, y: 0.5, width: 1, length: 3, direction: 'n', turn: 'spiral-right' }] })])
    expect(onLayer(spiral, 'STAIRS', 'CIRCLE')).toHaveLength(1)
  })

  it('draws a stair with winders as the L, with the fan\'s lines out from its post, and a post to mark the corner', () => {
    const file = dxfOf([room({ width: 8, height: 8, stairs: [{ id: 's', x: 1, y: 1, width: 1, length: 2.4, direction: 'n', turn: 'winder-left' }] })])
    expect(onLayer(file, 'STAIRS', 'POLYLINE').length).toBe(2) // the outline (an L) and the way up
    expect(onLayer(file, 'STAIRS', 'LINE').length).toBe(6 + 2 + 7 + 2) // the lines of both flights (7 and 8 steps), the 2 between the 3 winders, and the arrowhead
    expect(onLayer(file, 'STAIRS', 'CIRCLE')).toHaveLength(1)
    const outline = box(onLayer(file, 'STAIRS', 'POLYLINE').find((p) => p.closed).points)
    expect(outline.right - outline.left).toBeCloseTo(3400, 3)
    expect(outline.top - outline.bottom).toBeCloseTo(3400, 3)
  })

  it('draws furniture as its footprint, turned as it is turned on the plan', () => {
    const file = dxfOf([room({ furniture: [{ id: 'f', x: 1, y: 1, width: 2, depth: 1, height: 1, rotation: 0 }, { id: 'g', x: 1, y: 1, width: 2, depth: 1, height: 1, rotation: 90 }] })])
    const [flat, turned] = onLayer(file, 'FURNITURE', 'POLYLINE').map((p) => box(p.points))
    expect(flat.right - flat.left).toBeCloseTo(2000, 3)
    expect(flat.top - flat.bottom).toBeCloseTo(1000, 3)
    expect(turned.right - turned.left).toBeCloseTo(1000, 3)
    expect(turned.top - turned.bottom).toBeCloseTo(2000, 3)
    expect((flat.left + flat.right) / 2).toBeCloseTo((turned.left + turned.right) / 2, 3) // turned about its middle
  })

  it('leaves out the people for scale, which are an aid for looking at the plan, and draws a car like any piece', () => {
    const piece = (id, type) => ({ id, type, x: 1, y: 1, width: 1, depth: 1, height: 1, rotation: 0 })
    const file = dxfOf([room({ furniture: [piece('p', 'person-adult'), piece('c', 'car'), piece('s', 'sofa')] })])
    expect(onLayer(file, 'FURNITURE', 'POLYLINE')).toHaveLength(2)
  })
})

describe('writing', () => {
  it('names each room, with its size and area in the unit the plan is shown in, inside the room', () => {
    const file = dxfOf([room({ name: 'Hall' })], { unit: 'm' })
    const labels = onLayer(file, 'ROOM-LABELS', 'TEXT')
    expect(labels.map((l) => l.text)).toEqual(['Hall', '4.0m x 3.0m', '12.0 m2'])
    labels.forEach((label) => {
      expect(label.at[0]).toBeCloseTo(2000, 3)
      expect(label.align).toEqual(['1', '2']) // centred
    })
    expect(labels[0].at[1]).toBeGreaterThan(labels[2].at[1]) // the name is on top
    expect(onLayer(dxfOf([room()], { unit: 'ft' }), 'ROOM-LABELS', 'TEXT').map((l) => l.text)).toEqual(['Hall', '13.12ft x 9.84ft', '129.2 sq ft'])
  })

  it('marks the overall width and depth, outside the floor', () => {
    const file = dxfOf([room()])
    const texts = onLayer(file, 'DIMENSIONS', 'TEXT')
    expect(texts.map((t) => t.text)).toEqual(['4.0m', '3.0m'])
    expect(texts[0].at[1]).toBeGreaterThan(3000) // above the plan
    expect(texts[1].at[0]).toBeLessThan(0) // left of it
    expect(texts[1].turn).toBe(90)
    expect(onLayer(file, 'DIMENSIONS', 'LINE').length).toBeGreaterThanOrEqual(10)
  })

  it('has the small print and the units and scale in the notes, under the plan', () => {
    const file = dxfOf([room()], { title: 'Beach house', north: 40 })
    const notes = onLayer(file, 'NOTES', 'TEXT')
    expect(notes[0].text).toBe('Beach house')
    expect(notes.map((n) => n.text).join(' ')).toContain('It is not a construction drawing')
    expect(notes.map((n) => n.text).join(' ')).toContain(DISCLAIMER.split('. ')[0])
    expect(notes.map((n) => n.text).join(' ')).toMatch(/North: 40 deg - north points roughly to the top right/)
    notes.forEach((n) => expect(n.at[1]).toBeLessThan(0)) // below the plan
    notes.forEach((n) => expect(n.text.length).toBeLessThanOrEqual(115))
    expect(onLayer(dxfOf([room()]), 'NOTES', 'TEXT').map((n) => n.text).join(' ')).toMatch(/Which way is north was not set/)
  })

  it('shows the floor in the title when the house has more than one', () => {
    const rooms = kitchenSink()
    expect(onLayer(dxfOf(rooms, { level: 0, title: 'Beach house' }), 'NOTES', 'TEXT')[0].text).toBe('Beach house - Ground floor')
    expect(onLayer(dxfOf(rooms, { level: 1, title: 'Beach house' }), 'NOTES', 'TEXT')[0].text).toBe('Beach house - Level 1')
    expect(onLayer(dxfOf([room()], { title: 'Beach house' }), 'NOTES', 'TEXT')[0].text).toBe('Beach house')
  })

  it('writes only ASCII: signs are spelled out and other letters as \\U+XXXX, with nothing a CAD program would read as a code', () => {
    expect(dxfText('4.0m × 3.0m')).toBe('4.0m x 3.0m')
    expect(dxfText('12 m²')).toBe('12 m2')
    expect(dxfText('40° — north')).toBe('40 deg - north')
    expect(dxfText('Café')).toBe('Caf\\U+00E9')
    expect(dxfText('रसोई')).toMatch(/^(\\U\+[0-9A-F]{4})+$/)
    expect(dxfText('100%%d')).toBe('100%d')
    expect(dxfText('a\\U+0041')).toBe('a/U+0041')
    expect(dxfText('line one\nline two\r')).toBe('line one line two')
    expect(dxfText('😀')).toBe('?')
    expect(dxfText('x'.repeat(500)).length).toBe(250)
    expect(dxfText('é'.repeat(100)).length).toBeLessThanOrEqual(250)
    expect(dxfText(null)).toBe('')
  })

  it('keeps a room’s name safe in the file whatever is in it', () => {
    const { dxf } = make([room({ name: 'Maa ka kamra रसोई "Cafe" \\ %%u é' })])
    expect(dxfProblems(dxf)).toEqual([])
    expect(onLayer(readDxf(dxf), 'ROOM-LABELS', 'TEXT')[0].text).toContain('\\U+0930')
  })

  it('shrinks the writing in a room too small for it, but not below just over half size', () => {
    const away = room({ id: 2, name: 'Far', x: 20, width: 20, height: 20 }) // (a big house, so the writing is the same size in each of these)
    const heightIn = (size) => onLayer(dxfOf([room({ width: size, height: size }), away]), 'ROOM-LABELS', 'TEXT')[0].height
    const full = 2.3 * make([room(), away]).scale
    expect(heightIn(8)).toBeCloseTo(full, 3)
    expect(heightIn(3)).toBeCloseTo((3000 * 0.92) / (11 * 0.62), 3) // as wide as the room lets it be
    expect(heightIn(3)).toBeLessThan(full)
    expect(heightIn(0.6)).toBeCloseTo(full * 0.55, 3)
  })
})

describe('floors', () => {
  it('draws only the floor asked for, every floor from the same origin', () => {
    const rooms = kitchenSink()
    const ground = make(rooms, { level: 0 })
    const upstairs = make(rooms, { level: 1 })
    expect(readDxf(ground.dxf).entities.filter((e) => e.layer === 'ROOM-OUTLINES')).toHaveLength(5)
    expect(readDxf(upstairs.dxf).entities.filter((e) => e.layer === 'ROOM-OUTLINES')).toHaveLength(1)
    expect(upstairs.floorName).toBe('Level 1')
    // the same origin: Upstairs is at x = 0, y = 0 on the plan, and the lower left of the house is the plan's left and bottom
    const outline = box(outlineOf(readDxf(upstairs.dxf)))
    expect(outline.left).toBeCloseTo(0, 3)
    expect(outline.top).toBeGreaterThan(outline.bottom)
    expect(outline.bottom).toBeGreaterThan(0) // (the house reaches lower than this floor)
  })

  it('has nothing to draw for a floor with no rooms, or for no rooms at all', () => {
    expect(planDxf({ rooms: [room()], level: 3, unit: 'm', north: null })).toBeNull()
    expect(planDxf({ rooms: [], unit: 'm' })).toBeNull()
    expect(planDxf({ rooms: null, unit: 'm' })).toBeNull()
    expect(planDxf({ rooms: [{ id: 1 }], unit: 'm' })).toBeNull()
  })

  it('does not mind an unknown unit', () => {
    expect(dxfProblems(planDxf({ rooms: [room()], unit: 'cubits' }).dxf)).toEqual([])
  })
})

describe('planDxfName', () => {
  it('is safe on any disk', () => {
    expect(planDxfName('My floor plan')).toBe('my-floor-plan.dxf')
    expect(planDxfName('  Plan: A/B?  ')).toBe('plan-a-b.dxf')
    expect(planDxfName('')).toBe('floor-plan.dxf')
    expect(planDxfName(null)).toBe('floor-plan.dxf')
    expect(planDxfName('日本語')).toBe('floor-plan.dxf')
  })

  it('adds the floor when there is one to say', () => {
    expect(planDxfName('Beach house', 'Ground floor')).toBe('beach-house-ground-floor.dxf')
    expect(planDxfName('Beach house', 'Level 2')).toBe('beach-house-level-2.dxf')
  })
})

describe('downloadPlanDxf', () => {
  it('hands the browser a .dxf file named after the plan, holding the DXF', async () => {
    const saved = captureDownload()
    const result = downloadPlanDxf({ name: 'Beach house', rooms: INITIAL_ROOMS, level: 0, unit: 'ft', north: 40 })
    expect(result).toEqual({ ok: true, name: 'beach-house.dxf' })
    expect(saved.name).toBe('beach-house.dxf')
    expect(saved.blob.type).toBe('application/dxf')
    const text = await saved.blob.text()
    expect(text.startsWith('0\r\nSECTION')).toBe(true)
    expect(dxfProblems(text)).toEqual([])
  })

  it('names the floor in the file when the house has more than one', () => {
    captureDownload()
    expect(downloadPlanDxf({ name: 'Beach house', rooms: kitchenSink(), level: 1, unit: 'm' })).toEqual({ ok: true, name: 'beach-house-level-1.dxf' })
  })

  it('says there is nothing to save for a floor with no rooms, and saves nothing', () => {
    const saved = captureDownload()
    expect(downloadPlanDxf({ name: 'x', rooms: [], level: 0, unit: 'm' })).toEqual({ ok: false, reason: 'empty' })
    expect(saved.blob).toBeNull()
  })

  it('says it failed, rather than throwing, when the browser cannot make the file', () => {
    captureDownload()
    URL.createObjectURL = vi.fn(() => {
      throw new Error('no memory')
    })
    expect(downloadPlanDxf({ name: 'x', rooms: [room()], level: 0, unit: 'm' })).toEqual({ ok: false, reason: 'failed' })
  })
})
