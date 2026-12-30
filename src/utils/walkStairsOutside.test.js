import { describe, expect, it } from 'vitest'
import { buildLevelSegments, resolveCollisions } from './walkGeometry'
import { groundHeightAt, levelAtHeight } from './walkLevels'
import { allStairs } from './stairs'
import { newOutsideStair } from './stairsOutside'
import { STOREY_HEIGHT } from '../constants/levels'

// A walk up a stair that stands OUTSIDE the house, against the right-hand wall of a ground-floor room, and onto the floor above, where
// it arrives at a doorway in that wall (or at the edge of an open area). The walkthrough works from the stairs' own shapes, whichever room
// they belong to, so a stair outside is climbed like any other: this holds that down.
const walls = { top: true, bottom: true, left: true, right: true }
const base = { shape: 'rect', rotation: 0, doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [] }
const ground = { ...base, id: 1, name: 'Living', x: 0, y: 0, width: 8, height: 6, walls, stairs: [] }

function plan(upper) {
  const stair = newOutsideStair(ground, [ground, upper], 'right', 'out')
  return [{ ...ground, stairs: [stair] }, upper]
}

// a walker in `rooms` who starts at (x, z) with feet at height y and takes steps of (dx, dz), as the walkthrough does
function walkerIn(rooms) {
  const floors = [0, 1].map((level) => buildLevelSegments(rooms, level))
  const stairs = allStairs(rooms)
  return (start, step, count) => {
    let { x, z, y } = start
    const trail = []
    for (let i = 0; i < count; i++) {
      const moved = resolveCollisions({ x: x + step.dx, z: z + step.dz }, floors[levelAtHeight(y, 2)])
      x = moved.x
      z = moved.z
      y = groundHeightAt(stairs, x, z, y, 2)
      trail.push({ x, z, y })
    }
    return trail
  }
}

describe('walking up a stair outside the house', () => {
  // the stair stands at x 8 to 12.5, y 2.5 to 3.5, climbing west to its head at the wall (x = 8)
  const terrace = { ...base, id: 2, name: 'Terrace', level: 1, x: 0, y: 0, width: 8, height: 6, walls: { ...walls, right: false }, stairs: [] }

  it('climbs it from the ground outside to the height of the floor above', () => {
    const walk = walkerIn(plan(terrace))
    const trail = walk({ x: 12.9, z: 3, y: 0 }, { dx: -0.05, dz: 0 }, 140)
    expect(trail[0].y).toBeCloseTo(0, 6) // on the ground outside, before the stair
    const onTop = trail.find((p) => p.x < 8.2)
    expect(onTop.y).toBeGreaterThan(STOREY_HEIGHT - 0.3) // nearly at the top at the wall
    expect(trail.at(-1).y).toBeCloseTo(STOREY_HEIGHT, 6) // and on the upper floor
    expect(levelAtHeight(trail.at(-1).y, 2)).toBe(1)
    trail.forEach((p, i) => i > 0 && expect(p.y - trail[i - 1].y).toBeLessThan(0.1)) // never a jump
  })

  it('steps off its head onto an open area on that floor, and in', () => {
    const walk = walkerIn(plan(terrace))
    const last = walk({ x: 12.9, z: 3, y: 0 }, { dx: -0.05, dz: 0 }, 200).at(-1)
    expect(last.x).toBeLessThan(7) // came off the head and went on into the open area
    expect(last.y).toBeCloseTo(STOREY_HEIGHT, 6)
  })

  it('goes in at a doorway of the upper room at the head of the stair, and not through the plain wall beside it', () => {
    const withDoor = { ...terrace, name: 'Bedroom', walls, doors: [{ id: 'd', wall: 'right', offset: 0.5, width: 0.9 }] } // y = 3 is the middle of the 6 m wall
    const walk = walkerIn(plan(withDoor))
    const through = walk({ x: 12.9, z: 3, y: 0 }, { dx: -0.05, dz: 0 }, 200).at(-1)
    expect(through.x).toBeLessThan(7.5) // in
    expect(through.y).toBeCloseTo(STOREY_HEIGHT, 6)
    // from the top of a stair with no doorway there, the wall stops you
    const noDoor = { ...withDoor, doors: [] }
    const blocked = walkerIn(plan(noDoor))({ x: 12.9, z: 3, y: 0 }, { dx: -0.05, dz: 0 }, 200).at(-1)
    expect(blocked.x).toBeGreaterThan(7.9)
    expect(blocked.y).toBeGreaterThan(STOREY_HEIGHT - 0.4) // (it climbed, and stands at the wall, a body's width short of the very top)
    expect(levelAtHeight(blocked.y, 2)).toBe(1)
  })

  it('cannot step in from the side of the flight, or walk in under the floor above from the head', () => {
    const walk = walkerIn(plan(terrace))
    const fromSide = walk({ x: 10, z: 1.5, y: 0 }, { dx: 0, dz: 0.05 }, 40).at(-1)
    expect(fromSide.z).toBeLessThan(2.5) // stopped by the rail
    expect(fromSide.y).toBe(0)
    const fromWall = walk({ x: 7.9, z: 3, y: 0 }, { dx: 0.05, dz: 0 }, 20).at(-1) // (inside the room, at the head's end, heading out)
    expect(fromWall.y).toBe(0) // the head is closed on the floor it starts from
  })
})
