import { describe, expect, it } from 'vitest'
import { buildLevelSegments, buildStairSegments, resolveCollisions } from './walkGeometry'
import { groundHeightAt, levelAtHeight } from './walkLevels'
import { allStairs } from './stairs'
import { STOREY_HEIGHT } from '../constants/levels'

// two open floors, 10 x 10 m, with a flight 1 m wide from y = 5.5 (foot) up to y = 1 (head), x 1-2, rising north
const noWalls = { top: false, bottom: false, left: false, right: false }
const base = { x: 0, y: 0, width: 10, height: 10, shape: 'rect', rotation: 0, walls: noWalls, doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [] }
const ground = { ...base, id: 1, stairs: [{ id: 's', x: 1, y: 1, width: 1, length: 4.5, direction: 'n' }] }
const upper = { ...base, id: 2, level: 1, stairs: [] }
const rooms = [ground, upper]

// a walker in `houseRooms` who starts at (x, z) with feet at height y and takes steps of (dx, dz), as the walkthrough does
function walkerIn(houseRooms) {
  const floors = [0, 1].map((level) => buildLevelSegments(houseRooms, level))
  const stairsIn = allStairs(houseRooms)
  return (start, step, count) => {
    let { x, z, y } = start
    const trail = []
    for (let i = 0; i < count; i++) {
      const level = levelAtHeight(y, 2)
      const moved = resolveCollisions({ x: x + step.dx, z: z + step.dz }, floors[level])
      x = moved.x
      z = moved.z
      y = groundHeightAt(stairsIn, x, z, y, 2)
      trail.push({ x, z, y })
    }
    return trail
  }
}
const walk = walkerIn(rooms)

describe('stair segments', () => {
  it('closes the sides and the head on the floor the stairs start from', () => {
    const segments = buildStairSegments(rooms, 0)
    expect(segments).toHaveLength(3)
    expect(segments.some((s) => s.az === 1 && s.bz === 1)).toBe(true) // the head, at y = 1
    expect(segments.some((s) => s.az === 5.5 && s.bz === 5.5)).toBe(false) // the foot stays open
  })

  it('closes the sides and the foot on the floor they climb to, leaving the head open to step off', () => {
    const segments = buildStairSegments(rooms, 1)
    expect(segments).toHaveLength(3)
    expect(segments.some((s) => s.az === 5.5 && s.bz === 5.5)).toBe(true)
    expect(segments.some((s) => s.az === 1 && s.bz === 1)).toBe(false)
  })

  it('has nothing for floors the flight does not touch', () => {
    expect(buildStairSegments([ground, upper, { ...upper, id: 3, level: 2 }], 2)).toEqual([])
  })
})

describe('walking up and down', () => {
  it('climbs from the foot to the upper floor, ending on it', () => {
    const trail = walk({ x: 1.5, z: 7, y: 0 }, { dx: 0, dz: -0.05 }, 200)
    const last = trail.at(-1)
    expect(last.z).toBeLessThan(1) // came off the head
    expect(last.y).toBeCloseTo(STOREY_HEIGHT, 6)
    expect(levelAtHeight(last.y, 2)).toBe(1)
    // and rose steadily, never jumping
    trail.forEach((p, i) => i > 0 && expect(p.y - trail[i - 1].y).toBeLessThan(0.1))
  })

  it('walks back down the same way', () => {
    const trail = walk({ x: 1.5, z: 0.5, y: STOREY_HEIGHT }, { dx: 0, dz: 0.05 }, 200)
    const last = trail.at(-1)
    expect(last.z).toBeGreaterThan(5.5)
    expect(last.y).toBeCloseTo(0, 6)
  })

  it('cannot step in from the side of the flight, on either floor', () => {
    const fromLeft = walk({ x: 0.2, z: 3, y: 0 }, { dx: 0.05, dz: 0 }, 60).at(-1)
    expect(fromLeft.x).toBeLessThan(1 - 0.25) // stopped by the rail
    expect(fromLeft.y).toBe(0)
    const upstairs = walk({ x: 0.2, z: 3, y: STOREY_HEIGHT }, { dx: 0.05, dz: 0 }, 60).at(-1)
    expect(upstairs.x).toBeLessThan(1 - 0.25) // and no stepping into the opening up there
    expect(upstairs.y).toBeCloseTo(STOREY_HEIGHT, 6)
  })

  it('cannot walk in under the floor above through the head of the flight, from the lower floor', () => {
    const last = walk({ x: 1.5, z: 0.2, y: 0 }, { dx: 0, dz: 0.05 }, 40).at(-1)
    expect(last.z).toBeLessThan(1 - 0.25)
    expect(last.y).toBe(0)
  })

  it('cannot fall into the opening at the foot, from the upper floor', () => {
    const last = walk({ x: 1.5, z: 8, y: STOREY_HEIGHT }, { dx: 0, dz: -0.05 }, 60).at(-1)
    expect(last.z).toBeGreaterThan(5.5 + 0.25) // stopped by the closed foot of the opening
    expect(last.y).toBeCloseTo(STOREY_HEIGHT, 6)
  })
})

// the same two floors with an L-shaped stair: 1 m flights of 2.4 m and a landing, going north and turning left,
// footprint x 4-7.4, y 2-5.4: the first flight is x 6.4-7.4 (foot at the south, y 5.4), the landing x 6.4-7.4 / y 2-3
// and the second flight x 4-6.4 / y 2-3, rising west to its head at x = 4
const lGround = { ...ground, stairs: [{ id: 'l', x: 4, y: 2, width: 1, length: 2.4, direction: 'n', turn: 'left' }] }
const lRooms = [lGround, upper]
const walkL = walkerIn(lRooms)

describe('L-shaped stair segments', () => {
  it('fences all round on the floor it starts from, except the foot', () => {
    const segments = buildStairSegments(lRooms, 0)
    expect(segments).toHaveLength(5) // the four sides and the head
    expect(segments.some((s) => s.az === 5.4 && s.bz === 5.4)).toBe(false) // the foot stays open
    expect(segments.some((s) => s.ax === 4 && s.bx === 4)).toBe(true) // the head, at the west end of the second flight
  })

  it('fences all round the opening upstairs, except the head', () => {
    const segments = buildStairSegments(lRooms, 1)
    expect(segments).toHaveLength(5) // the four sides and the foot
    expect(segments.some((s) => s.az === 5.4 && s.bz === 5.4)).toBe(true)
    expect(segments.some((s) => s.ax === 4 && s.bx === 4)).toBe(false)
  })
})

describe('walking an L-shaped stair', () => {
  const up = () => {
    const first = walkL({ x: 6.9, z: 7, y: 0 }, { dx: 0, dz: -0.05 }, 90) // up the first flight onto the landing
    const onLanding = first.at(-1)
    const second = walkL({ x: onLanding.x, z: onLanding.z, y: onLanding.y }, { dx: -0.05, dz: 0 }, 110) // turn left, up the second flight and off
    return { first, onLanding, second }
  }

  it('climbs the first flight to the landing, half way up the storey', () => {
    const { first, onLanding } = up()
    expect(onLanding.z).toBeLessThan(3) // on the landing
    expect(onLanding.y).toBeCloseTo(STOREY_HEIGHT / 2, 6)
    first.forEach((p, i) => i > 0 && expect(p.y - first[i - 1].y).toBeLessThan(0.1))
  })

  it('turns on the landing, climbs the second flight and steps off onto the upper floor', () => {
    const { second } = up()
    const last = second.at(-1)
    expect(last.x).toBeLessThan(4) // came off the head
    expect(last.y).toBeCloseTo(STOREY_HEIGHT, 6)
    expect(levelAtHeight(last.y, 2)).toBe(1)
    second.forEach((p, i) => i > 0 && expect(p.y - second[i - 1].y).toBeLessThan(0.1)) // never a jump
  })

  it('is level over the landing', () => {
    const { first } = up()
    const heights = first.filter((p) => p.z < 3).map((p) => p.y) // those on the landing
    expect(heights.length).toBeGreaterThan(5)
    heights.forEach((y) => expect(y).toBeCloseTo(STOREY_HEIGHT / 2, 6))
  })

  it('comes back down the same way', () => {
    const across = walkL({ x: 3, z: 2.5, y: STOREY_HEIGHT }, { dx: 0.05, dz: 0 }, 70) // from the upper floor into the head, down the second flight
    const onLanding = across.at(-1)
    expect(onLanding.x).toBeGreaterThan(6.4 - 0.05)
    expect(onLanding.y).toBeCloseTo(STOREY_HEIGHT / 2, 6)
    const down = walkL({ x: onLanding.x, z: onLanding.z, y: onLanding.y }, { dx: 0, dz: 0.05 }, 100)
    expect(down.at(-1).z).toBeGreaterThan(5.4)
    expect(down.at(-1).y).toBeCloseTo(0, 6)
  })

  it('cannot cut across the corner the L leaves empty, from either floor', () => {
    const below = walkL({ x: 5, z: 4.5, y: 0 }, { dx: 0.05, dz: 0 }, 60).at(-1) // towards the first flight's open side
    expect(below.x).toBeLessThan(6.4 - 0.25)
    expect(below.y).toBe(0)
    const above = walkL({ x: 5, z: 4.5, y: STOREY_HEIGHT }, { dx: 0, dz: -0.05 }, 60).at(-1) // towards the opening upstairs
    expect(above.z).toBeGreaterThan(3 + 0.25)
    expect(above.y).toBeCloseTo(STOREY_HEIGHT, 6)
  })

  it('cannot walk off the landing past its edge', () => {
    const last = walkL({ x: 6.9, z: 2.6, y: STOREY_HEIGHT / 2 }, { dx: 0, dz: -0.05 }, 40).at(-1)
    expect(last.z).toBeGreaterThan(2 + 0.25)
    expect(last.y).toBeCloseTo(STOREY_HEIGHT / 2, 6)
  })
})

// a U-shaped stair: 1 m flights of 2.4 m and a landing, going north and coming back on the left; footprint x 4-6, y 2-5.4.
// The first flight is x 5-6 (foot at the south, y 5.4) up to the landing (x 4-6, y 2-3); the second flight is x 4-5,
// coming back south, its head at y = 5.4 beside the foot
const uGround = { ...ground, stairs: [{ id: 'u', x: 4, y: 2, width: 1, length: 2.4, direction: 'n', turn: 'u-left' }] }
const uRooms = [uGround, upper]
const walkU = walkerIn(uRooms)

describe('U-shaped stair segments', () => {
  it('fences all round and between the flights, except the foot, on the floor it starts from', () => {
    const segments = buildStairSegments(uRooms, 0)
    expect(segments).toHaveLength(5) // three outer sides, the line between the flights, and the head
    expect(segments.some((s) => s.ax === 5 && s.bx === 5)).toBe(true) // the divider, at x = 5
    expect(segments.filter((s) => s.az === 5.4 && s.bz === 5.4)).toHaveLength(1) // the head; the foot (x 5-6) stays open
  })

  it('fences all round and between the flights, except the head, round the opening upstairs', () => {
    const segments = buildStairSegments(uRooms, 1)
    expect(segments).toHaveLength(5)
    expect(segments.some((s) => s.ax === 5 && s.bx === 5)).toBe(true)
    const southSide = segments.filter((s) => s.az === 5.4 && s.bz === 5.4)
    expect(southSide).toHaveLength(1)
    expect(Math.min(southSide[0].ax, southSide[0].bx)).toBe(5) // the foot (x 5-6) is closed; the head (x 4-5) is open to step off
  })
})

describe('walking a U-shaped stair', () => {
  const climb = () => {
    const up = walkU({ x: 5.5, z: 7, y: 0 }, { dx: 0, dz: -0.05 }, 90) // up the first flight onto the landing
    const onLanding = up.at(-1)
    const across = walkU(onLanding, { dx: -0.05, dz: 0 }, 20) // across the landing to the second flight
    const over = across.at(-1)
    const down = walkU(over, { dx: 0, dz: 0.05 }, 90) // and back along the second flight, off its head
    return { up, onLanding, over, down }
  }

  it('climbs the first flight to the landing, half way up the storey', () => {
    const { onLanding } = climb()
    expect(onLanding.z).toBeLessThan(3)
    expect(onLanding.y).toBeCloseTo(STOREY_HEIGHT / 2, 6)
  })

  it('crosses the landing and climbs the second flight the opposite way, stepping off onto the upper floor beside the foot', () => {
    const { over, down } = climb()
    expect(over.x).toBeLessThan(5) // over the second flight
    expect(over.y).toBeCloseTo(STOREY_HEIGHT / 2, 6)
    const last = down.at(-1)
    expect(last.z).toBeGreaterThan(5.4) // came off the head, at the south end
    expect(last.y).toBeCloseTo(STOREY_HEIGHT, 6)
    expect(levelAtHeight(last.y, 2)).toBe(1)
    down.forEach((p, i) => i > 0 && expect(p.y - down[i - 1].y).toBeLessThan(0.1))
  })

  it('cannot step from one flight to the other: they are at different heights', () => {
    const last = walkU({ x: 5.5, z: 4.4, y: (1 / 2.4) * (STOREY_HEIGHT / 2) }, { dx: -0.05, dz: 0 }, 30).at(-1) // on the first flight, heading for the second
    expect(last.x).toBeGreaterThan(5.25)
    expect(last.y).toBeLessThan(STOREY_HEIGHT / 2)
  })

  it('lets you step down onto the head from the upper floor, but not into the foot beside it', () => {
    const atHead = walkU({ x: 4.5, z: 7, y: STOREY_HEIGHT }, { dx: 0, dz: -0.05 }, 60).at(-1) // north along the second flight's centre line, from its head
    expect(atHead.z).toBeLessThan(5)
    expect(atHead.y).toBeLessThan(STOREY_HEIGHT - 0.5)
    const atFoot = walkU({ x: 5.5, z: 7, y: STOREY_HEIGHT }, { dx: 0, dz: -0.05 }, 60).at(-1) // the same, along the first flight's
    expect(atFoot.z).toBeGreaterThan(5.4 + 0.25) // stopped by the closed foot of the opening
    expect(atFoot.y).toBeCloseTo(STOREY_HEIGHT, 6)
  })
})

// the same flight in a room turned 30 degrees: in the room's own frame it is x 1-2, y 1-5 rising north (foot at y = 5), and
// the room is 10 x 10 about its middle (5, 5)
const turnedGround = { ...ground, rotation: 30, stairs: [{ id: 't', x: 1, y: 1, width: 1, length: 4, direction: 'n' }] }
const turnedRooms = [turnedGround, upper]
const walkTurned = walkerIn(turnedRooms)
const turnedEntry = allStairs(turnedRooms)[0]
const along = { dx: 0.05 * Math.sin(Math.PI / 6), dz: -0.05 * Math.cos(Math.PI / 6) } // north in the room's frame, turned

describe('stairs in a turned room', () => {
  it('fences the turned stair, at its turned place', () => {
    const segments = buildStairSegments(turnedRooms, 0)
    expect(segments).toHaveLength(3) // the sides and the head
    const head = turnedEntry.turn(1, 1)
    const headEnd = turnedEntry.turn(2, 1)
    expect(segments.some((s) => Math.abs(s.ax - head.x) < 1e-6 && Math.abs(s.az - head.y) < 1e-6 && Math.abs(s.bx - headEnd.x) < 1e-6 && Math.abs(s.bz - headEnd.y) < 1e-6)).toBe(true)
    expect(segments.every((s) => s.r === 0.04)).toBe(true)
  })

  it('climbs from the foot to the upper floor, heading the way the turned flight points', () => {
    const start = turnedEntry.turn(1.5, 7) // in the room's frame, 2 m south of the foot
    const trail = walkTurned({ x: start.x, z: start.y, y: 0 }, along, 130)
    const last = trail.at(-1)
    const head = turnedEntry.turn(1.5, 0.5)
    expect(Math.hypot(last.x - head.x, last.z - head.y)).toBeLessThan(1) // came off the head
    expect(last.y).toBeCloseTo(STOREY_HEIGHT, 6)
    expect(levelAtHeight(last.y, 2)).toBe(1)
    trail.forEach((p, i) => i > 0 && expect(p.y - trail[i - 1].y).toBeLessThan(0.1))
  })

  it('cannot step in from the side of the turned flight', () => {
    const side = turnedEntry.turn(0.2, 3) // west of the flight, in the room's frame
    const toward = { dx: 0.05 * Math.cos(Math.PI / 6), dz: 0.05 * Math.sin(Math.PI / 6) } // east, turned
    const last = walkTurned({ x: side.x, z: side.y, y: 0 }, toward, 60).at(-1)
    expect(last.y).toBe(0)
    const back = turnedEntry.unturn(last.x, last.z)
    expect(back.x).toBeLessThan(1 - 0.25) // stopped by the rail
  })
})

// a spiral stair, 1 m of tread round a 15 cm post, going north and climbing clockwise: centre (4.15, 4.15), outer radius 1.15
const spiralGround = { ...ground, stairs: [{ id: 'sp', x: 3, y: 3, width: 1, length: 4.5, direction: 'n', turn: 'spiral-right' }] }
const spiralRooms = [spiralGround, upper]
const walkSpiral = walkerIn(spiralRooms)
const centre = { x: 4.15, z: 4.15 }
const radians = (degrees) => (degrees * Math.PI) / 180
const onCircle = (degrees, radius) => ({ x: centre.x + radius * Math.cos(radians(degrees)), z: centre.z + radius * Math.sin(radians(degrees)) })

// walks a path of points, one small step at a time, as the walkthrough does
function followSpiral(start, points) {
  let state = start
  const trail = []
  points.forEach((point) => {
    state = walkSpiral(state, { dx: point.x - state.x, dz: point.z - state.z }, 1)[0]
    trail.push(state)
  })
  return trail
}

describe('spiral stair segments', () => {
  it('fences the outer edge, the post and the seam, leaving the first steps\' edges open, on the floor it starts from', () => {
    const segments = buildStairSegments(spiralRooms, 0)
    expect(segments).toHaveLength(14 + 18 + 1 + 2) // the other outer edges, the post, the seam, and the last two steps' edges (the head)
  })

  it('fences the same, but leaving the last steps\' edges open to step off, round the opening upstairs', () => {
    expect(buildStairSegments(spiralRooms, 1)).toHaveLength(14 + 18 + 1 + 2) // ...and the first two steps' edges closed
  })
})

describe('walking a spiral stair', () => {
  // from south of the stair, step on at the south (90 degrees), then round clockwise (increasing angle) most of a turn
  const climb = () => {
    const approach = [0, 1, 2, 3, 4, 5].map((i) => ({ x: centre.x, z: centre.z + 3 - i * 0.35 })) // up to the foot, heading north
    const round = Array.from({ length: 130 }, (_, i) => onCircle(90 + (340 * (i + 1)) / 130, 0.65))
    const trail = followSpiral({ x: centre.x, z: centre.z + 3, y: 0 }, [...approach, ...round])
    return { trail, round: trail.slice(approach.length) }
  }

  it('climbs round the post, rising steadily the whole way', () => {
    const { round } = climb()
    round.forEach((p, i) => i > 0 && expect(p.y - round[i - 1].y).toBeLessThan(0.1))
    expect(round.at(-1).y).toBeGreaterThan(STOREY_HEIGHT - 0.5)
    expect(Math.hypot(round.at(-1).x - centre.x, round.at(-1).z - centre.z)).toBeGreaterThan(0.45) // and kept to the steps
  })

  it('steps off over the last step onto the upper floor', () => {
    const { round } = climb()
    const end = round.at(-1)
    const outward = { dx: 0.05 * Math.cos(radians(70)), dz: 0.05 * Math.sin(radians(70)) } // out across the edge of the last step, at 70 degrees
    const off = walkSpiral(end, outward, 30).at(-1)
    expect(off.y).toBeCloseTo(STOREY_HEIGHT, 6)
    expect(Math.hypot(off.x - centre.x, off.z - centre.z)).toBeGreaterThan(1.15)
    expect(levelAtHeight(off.y, 2)).toBe(1)
  })

  it('cannot step off the side half way up', () => {
    const { round } = climb()
    const half = round[64] // about half way round
    const out = Math.atan2(half.z - centre.z, half.x - centre.x)
    const last = walkSpiral(half, { dx: 0.05 * Math.cos(out), dz: 0.05 * Math.sin(out) }, 30).at(-1)
    expect(Math.hypot(last.x - centre.x, last.z - centre.z)).toBeLessThan(1.15) // stopped by the rail
    expect(last.y).toBeGreaterThan(1)
  })

  it('cannot walk into the post', () => {
    const { round } = climb()
    const start = round[10]
    const inward = Math.atan2(centre.z - start.z, centre.x - start.x)
    const last = walkSpiral(start, { dx: 0.05 * Math.cos(inward), dz: 0.05 * Math.sin(inward) }, 30).at(-1)
    expect(Math.hypot(last.x - centre.x, last.z - centre.z)).toBeGreaterThan(0.15 + 0.2)
  })
})


describe('stairs outside the house', () => {
  // the same flight, but 1 m out from the 10 m wide floor's right-hand edge: x 11-12, rising north from y = 5.5 to y = 1
  const outsideStair = { id: 'o', x: 11, y: 1, width: 1, length: 4.5, direction: 'n' }
  const houseRooms = [{ ...ground, stairs: [outsideStair] }, upper]

  it('has its sides and its head closed on the ground, though no wall is near', () => {
    const segments = buildStairSegments(houseRooms, 0)
    expect(segments).toHaveLength(3)
    expect(segments.every((s) => s.ax >= 11 && s.bx >= 11 && s.ax <= 12 && s.bx <= 12)).toBe(true)
  })

  it('can be climbed from the grass up to the height of the floor above', () => {
    const walkOutside = walkerIn(houseRooms)
    const trail = walkOutside({ x: 11.5, z: 7, y: 0 }, { dx: 0, dz: -0.05 }, 200)
    const last = trail.at(-1)
    expect(last.z).toBeLessThan(1)
    expect(last.y).toBeCloseTo(STOREY_HEIGHT, 6)
    expect(Math.abs(last.x - 11.5)).toBeLessThan(0.5) // kept to the flight by its sides
  })

  it('has no ground height where the flight is not, so the grass beside it stays at the ground', () => {
    const stairsIn = allStairs(houseRooms)
    expect(groundHeightAt(stairsIn, 11.5, 3, 0, 2)).toBeGreaterThan(1) // on the flight
    expect(groundHeightAt(stairsIn, 13, 3, 0, 2)).toBe(0) // beside it, outside everything
  })
})
