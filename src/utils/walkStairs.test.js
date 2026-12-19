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
const floors = [0, 1].map((level) => buildLevelSegments(rooms, level))
const stairs = allStairs(rooms)

// a walker who starts at (x, z) with feet at height y and takes steps of (dx, dz), as the walkthrough does
function walk(start, step, count) {
  let { x, z, y } = start
  const trail = []
  for (let i = 0; i < count; i++) {
    const level = levelAtHeight(y, 2)
    const moved = resolveCollisions({ x: x + step.dx, z: z + step.dz }, floors[level])
    x = moved.x
    z = moved.z
    y = groundHeightAt(stairs, x, z, y, 2)
    trail.push({ x, z, y })
  }
  return trail
}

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
