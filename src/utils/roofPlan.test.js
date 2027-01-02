import { describe, expect, it } from 'vitest'
import { PARAPET_THICKNESS } from '../constants/roof'
import { roofInputs, roofPlan, roomRoofOutline } from './roofPlan'
import { newStair } from './stairs'

const room = (extra = {}) => ({ id: 1, name: 'Room', x: 0, y: 0, width: 4, height: 3, wallThickness: 0.2, wallColor: '#f5f0eb', ...extra })

// the plan's numbers, to compare: area of a polygon, and total length of the edge wall
const area = (polygon) => Math.abs(polygon.reduce((sum, [x, y], i) => {
  const [nx, ny] = polygon[(i + 1) % polygon.length]
  return sum + x * ny - nx * y
}, 0)) / 2
const roofArea = (level) => level.pieces.reduce((sum, piece) => sum + area(piece), 0)
const length = ({ quad: [a, b] }) => Math.hypot(b[0] - a[0], b[1] - a[1])
const wallLength = (level) => level.parapets.reduce((sum, edge) => sum + length(edge), 0)
const isConvex = (polygon) => polygon.every(([x, y], i) => {
  const [px, py] = polygon[(i + polygon.length - 1) % polygon.length]
  const [nx, ny] = polygon[(i + 1) % polygon.length]
  return (x - px) * (ny - y) - (y - py) * (nx - x) >= -1e-9
})

describe('roomRoofOutline', () => {
  it('is the room grown by half a wall all round, since its walls stand half outside it', () => {
    const outline = roomRoofOutline(room())
    expect(area(outline)).toBeCloseTo(4.2 * 3.2, 6)
    const xs = outline.map((p) => p[0])
    const ys = outline.map((p) => p[1])
    expect([Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)].map((v) => +v.toFixed(6))).toEqual([-0.1, 4.1, -0.1, 3.1])
  })

  it('uses the standard wall when the room has no thickness of its own', () => {
    expect(area(roomRoofOutline(room({ wallThickness: undefined })))).toBeCloseTo(4.23 * 3.23, 6)
  })

  it('is just the outline for a turned room, whose walls are built inside it', () => {
    expect(area(roomRoofOutline(room({ rotation: 30 })))).toBeCloseTo(12, 6)
    expect(area(roomRoofOutline(room({ shape: 'quad' })))).toBeCloseTo(12, 6)
  })

  it('follows an L-shaped room round its notch', () => {
    const l = room({ shape: 'L', notchWidth: 2, notchHeight: 1 })
    expect(roomRoofOutline(l)).toHaveLength(6)
    expect(area(roomRoofOutline(l))).toBeGreaterThan(10) // (a notch of 2 x 1 out of 4 x 3, plus the walls round it)
    expect(area(roomRoofOutline(l))).toBeLessThan(11.5)
  })

  it('is nothing for a room with no size', () => {
    expect(roomRoofOutline(room({ width: 0 }))).toBeNull()
  })
})

describe('roofPlan', () => {
  it('is empty for an empty house, and ignores a room with broken numbers', () => {
    expect(roofPlan([])).toEqual([])
    expect(roofPlan([room({ x: NaN }), room({ width: 'wide' })])).toEqual([])
  })

  it('puts one roof over a lone room, with its edge wall all round, painted like the room', () => {
    const plan = roofPlan([room()])
    expect(plan).toHaveLength(1)
    expect(plan[0].level).toBe(0)
    expect(roofArea(plan[0])).toBeCloseTo(4.2 * 3.2, 6)
    expect(plan[0].parapets).toHaveLength(4)
    expect(wallLength(plan[0])).toBeCloseTo(2 * (4.2 + 3.2), 6)
    expect(new Set(plan[0].parapets.map((edge) => edge.color))).toEqual(new Set(['#f5f0eb']))
  })

  it("paints the edge wall in the room's wall colour (an outside colour kept by an older plan counts for nothing)", () => {
    const plan = roofPlan([room({ wallColor: '#aa5522', exteriorColor: '#112233' })])
    expect(plan[0].parapets.every((edge) => edge.color === '#aa5522')).toBe(true)
  })

  it('has an edge wall the thickness of a parapet, on the roof side of the outline', () => {
    const [edge] = roofPlan([room()])[0].parapets
    const [from, to, innerTo, innerFrom] = edge.quad
    // (how far each inner corner is from the line along the outline: the corners are mitred, so it is the sideways distance)
    const across = ([x, y]) => Math.abs((to[0] - from[0]) * (y - from[1]) - (to[1] - from[1]) * (x - from[0])) / length(edge)
    expect(across(innerFrom)).toBeCloseTo(PARAPET_THICKNESS, 6)
    expect(across(innerTo)).toBeCloseTo(PARAPET_THICKNESS, 6)
    // (the roof is inside the outline: every inner corner is within the room grown by half a wall)
    ;[innerFrom, innerTo].forEach(([x, y]) => {
      expect(x).toBeGreaterThanOrEqual(-0.1 - 1e-9)
      expect(x).toBeLessThanOrEqual(4.1 + 1e-9)
      expect(y).toBeGreaterThanOrEqual(-0.1 - 1e-9)
      expect(y).toBeLessThanOrEqual(3.1 + 1e-9)
    })
  })

  it('has no edge wall between two rooms side by side, only round the two together', () => {
    const plan = roofPlan([room(), room({ id: 2, x: 4 })])
    expect(plan).toHaveLength(1)
    expect(wallLength(plan[0])).toBeCloseTo(2 * (8.2 + 3.2), 6) // the outline of 8 x 3 plus a wall's half each side
    expect(plan[0].parapets.map((edge) => edge.color).every(Boolean)).toBe(true)
  })

  it('splits an L-shaped room into convex pieces that cover it exactly once', () => {
    const l = room({ shape: 'L', notchWidth: 2, notchHeight: 1 })
    const [level] = roofPlan([l])
    expect(level.pieces.length).toBeGreaterThan(1)
    level.pieces.forEach((piece) => expect(isConvex(piece)).toBe(true))
    expect(roofArea(level)).toBeCloseTo(area(roomRoofOutline(l)), 6)
  })

  it('roofs a turned room too', () => {
    const [level] = roofPlan([room({ rotation: 45 })])
    expect(roofArea(level)).toBeCloseTo(12, 6)
    expect(level.parapets).toHaveLength(4)
  })

  it('has no roof under a room above (that room\'s floor is the roof), only on the top floor', () => {
    const plan = roofPlan([room(), room({ id: 2, level: 1 })])
    expect(plan.map((level) => level.level)).toEqual([1])
    expect(roofArea(plan[0])).toBeCloseTo(4.2 * 3.2, 6)
  })

  it('roofs the part of a lower floor that has nothing above it, as a terrace', () => {
    // a 8 x 3 floor with a room over its left half: the right half is open to the sky
    const plan = roofPlan([room({ width: 8 }), room({ id: 2, level: 1, width: 4 })])
    const ground = plan.find((level) => level.level === 0)
    const top = plan.find((level) => level.level === 1)
    expect(roofArea(top)).toBeCloseTo(4.2 * 3.2, 6)
    // the lower roof runs from where the room above ends (grown by half a wall: 4.1) to the far wall (8.1)
    expect(roofArea(ground)).toBeCloseTo((8.1 - 4.1) * 3.2, 5)
    ground.pieces.forEach(([...piece]) => piece.forEach(([x]) => expect(x).toBeGreaterThanOrEqual(4.1 - 1e-6)))
  })

  it('does not put an edge wall where the room above stands: its own wall rises from the roof there', () => {
    const plan = roofPlan([room({ width: 8 }), room({ id: 2, level: 1, width: 4 })])
    const ground = plan.find((level) => level.level === 0)
    // round the open part: far end (3.2) and the two long sides (4 each, from where the upper room ends); the near end is under it
    expect(wallLength(ground)).toBeCloseTo(3.2 + 4 + 4, 5)
  })

  it('has no lower roof at all when the room above is as big, and no stray slivers where outlines nearly meet', () => {
    const plan = roofPlan([room(), room({ id: 2, level: 1, width: 4.005 })])
    expect(plan.map((level) => level.level)).toEqual([1])
  })

  it('leaves a hole in the roof over a stair that comes up to it (a way onto the terrace)', () => {
    const withStair = room({ stairs: [] })
    withStair.stairs = [newStair(withStair, 's1')]
    const bare = roofPlan([room()])[0]
    const open = roofPlan([withStair])[0]
    expect(roofArea(open)).toBeLessThan(roofArea(bare) - 1)
    open.pieces.forEach((piece) => expect(isConvex(piece)).toBe(true))
  })

  it('keeps the stair\'s hole where a floor above does cover the rest of the room', () => {
    const lower = room({ width: 8 })
    lower.stairs = [newStair({ ...lower, width: 4 }, 's1')]
    const upper = room({ id: 2, level: 1, width: 4 })
    const ground = roofPlan([lower, upper]).find((level) => level.level === 0)
    expect(roofArea(ground)).toBeCloseTo((8.1 - 4.1) * 3.2, 5) // (the stair is under the room above: nothing more to cut)
  })

  it('lists the floors from the lowest', () => {
    const plan = roofPlan([room({ id: 3, level: 2, width: 2 }), room({ width: 8 }), room({ id: 2, level: 1, width: 4 })])
    expect(plan.map((level) => level.level)).toEqual([0, 1, 2])
  })
})

describe('roofInputs', () => {
  it('leaves out what does not change the roof, so moving a chair or hanging a picture does not rebuild it', () => {
    const a = room({ furniture: [{ id: 'f', x: 1, y: 1 }], doors: [{ id: 'd' }], pictures: [], name: 'One' })
    const b = room({ furniture: [{ id: 'f', x: 2, y: 2 }], doors: [], pictures: [{ id: 'p' }], name: 'Two', floorColor: '#000000' })
    expect(JSON.stringify(roofInputs([a]))).toBe(JSON.stringify(roofInputs([b])))
  })

  it('changes with what the roof is built from', () => {
    const before = JSON.stringify(roofInputs([room()]))
    ;[{ width: 5 }, { x: 1 }, { level: 1 }, { rotation: 10 }, { wallColor: '#000000' }, { wallThickness: 0.3 }].forEach((change) =>
      expect(JSON.stringify(roofInputs([room(change)]))).not.toBe(before)
    )
  })

  it('gives a plan from the saved text the same as from the rooms themselves', () => {
    const rooms = [room({ width: 8, stairs: [newStair(room({ width: 8 }), 's')] }), room({ id: 2, level: 1, width: 4 })]
    expect(roofPlan(JSON.parse(JSON.stringify(roofInputs(rooms))))).toEqual(roofPlan(rooms))
  })
})
