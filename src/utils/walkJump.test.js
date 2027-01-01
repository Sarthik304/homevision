import { describe, expect, it } from 'vitest'
import { GRAVITY, JUMP_SPEED, MIN_HEADROOM, buildPlatforms, ceilingOver, eyeHeightAt, platformTopAt, stepVertical } from './walkJump'
import { STEP_UP, buildWalkSegments, furnitureTop, resolveCollisions } from './walkGeometry'
import { makeRoom } from './qToZTestHelpers'
import { WALL_HEIGHT, STOREY_HEIGHT } from '../constants/levels'

const DT = 1 / 60
const table = { id: 't', type: 'large-dining-table', x: 4, y: 3, width: 1, depth: 1, height: 0.75, rotation: 0 }
const roomWith = (...furniture) => makeRoom({ furniture })
// runs the vertical physics for `seconds`, the floor at `floor`, `platform` under the walker (null for none); `jumpAt` asks for a jump on frame 0
function simulate(state, { floor = 0, platform = null, ceiling = WALL_HEIGHT, seconds = 2, jumpAt = 0 } = {}) {
  let s = state
  const path = [s]
  for (let i = 0; i < seconds * 60; i++) {
    s = stepVertical(s, { floor, platform, ceiling, dt: DT, ease: 0.2, jump: i === jumpAt })
    path.push(s)
  }
  return path
}
const standing = { y: 0, vy: 0, air: false, perch: false }

describe('stepVertical', () => {
  it('leaves a walker on the floor where they are', () => {
    expect(stepVertical(standing, { floor: 0, platform: null, ceiling: 3, dt: DT, ease: 0.2 })).toEqual(standing)
  })

  it('a jump rises about a metre, then lands on the floor again', () => {
    const path = simulate(standing)
    const apex = Math.max(...path.map((s) => s.y))
    expect(apex).toBeGreaterThan(0.9)
    expect(Math.abs(apex - JUMP_SPEED ** 2 / (2 * GRAVITY))).toBeLessThan(0.06) // (a frame at a time, a little under the exact arc)
    expect(path.at(-1)).toEqual(standing)
  })

  it('takes about 0.7 seconds in the air', () => {
    const path = simulate(standing)
    const frames = path.findIndex((s, i) => i > 0 && !s.air)
    expect(frames / 60).toBeGreaterThan(0.85 * 2 * (JUMP_SPEED / GRAVITY))
    expect(frames / 60).toBeLessThan(1.15 * 2 * (JUMP_SPEED / GRAVITY))
  })

  it('cannot jump again in the air', () => {
    let s = stepVertical(standing, { floor: 0, platform: null, ceiling: 3, dt: DT, ease: 0.2, jump: true })
    const vy = s.vy
    s = stepVertical(s, { floor: 0, platform: null, ceiling: 3, dt: DT, ease: 0.2, jump: true })
    expect(s.vy).toBeLessThan(vy) // gravity only: the second ask is ignored
  })

  it('lands on a piece of furniture it jumps onto and stays perched on it', () => {
    const path = simulate({ ...standing, y: 0.5 }, { platform: 0.75, jumpAt: -1 })
    expect(path.at(-1)).toEqual({ y: 0.75, vy: 0, air: false, perch: true })
  })

  it('walking off the edge of furniture is a fall, not a glide', () => {
    const path = simulate({ y: 0.9, vy: 0, air: false, perch: true }, { floor: 0, platform: null, jumpAt: -1 })
    expect(path[1].air).toBe(true)
    expect(path[1].y).toBeGreaterThan(0.85) // gravity is slow to start: it is not the glide of stairs
    expect(path.at(-1)).toEqual(standing)
  })

  it('steps down from a low piece with a glide', () => {
    const next = stepVertical({ y: 0.2, vy: 0, air: false, perch: true }, { floor: 0, platform: null, ceiling: 3, dt: DT, ease: 0.2 })
    expect(next.air).toBe(false)
    expect(next.y).toBeCloseTo(0.16, 5)
  })

  it('steps up onto a low piece with a glide too', () => {
    const next = stepVertical(standing, { floor: 0, platform: 0.2, ceiling: 3, dt: DT, ease: 0.2 })
    expect(next).toMatchObject({ vy: 0, air: false, perch: true })
    expect(next.y).toBeCloseTo(0.04, 9)
  })

  it('glides along a flight of stairs as it always did', () => {
    const next = stepVertical({ y: 1, vy: 0, air: false, perch: false }, { floor: 1.5, platform: null, ceiling: 3, dt: DT, ease: 0.2 })
    expect(next).toEqual({ y: 1.1, vy: 0, air: false, perch: false })
  })

  it('does not fall from a flight of stairs to a lower floor, it glides (the same as before jumping existed)', () => {
    const next = stepVertical({ y: 2, vy: 0, air: false, perch: false }, { floor: 0, platform: null, ceiling: 3, dt: DT, ease: 0.2 })
    expect(next.air).toBe(false)
  })

  it('keeps the head clear of the ceiling when jumping from a table', () => {
    const path = simulate({ y: 1, vy: 0, air: false, perch: true }, { platform: 1, ceiling: 3, jumpAt: 0 })
    expect(Math.max(...path.map((s) => s.y))).toBeLessThanOrEqual(3 - MIN_HEADROOM + 1e-9)
  })

  it('is not pushed down by a ceiling it is already past (high on a flight of stairs)', () => {
    const next = stepVertical({ y: 2.8, vy: 0, air: false, perch: false }, { floor: 2.8, platform: null, ceiling: 3, dt: DT, ease: 0.2, jump: true })
    expect(next.y).toBeGreaterThanOrEqual(2.8)
  })
})

describe('buildPlatforms and platformTopAt', () => {
  const platforms = buildPlatforms([roomWith(table)])
  it('makes a platform of each piece standing on the floor, at the height of the piece', () => {
    expect(platforms).toHaveLength(1)
    expect(platforms[0].top).toBe(0.75)
  })

  it('leaves out rugs, wall pieces, ceiling pieces and pieces with no height', () => {
    const rooms = [
      roomWith(
        { id: 'r', type: 'rug', x: 1, y: 1, width: 2, depth: 2, height: 0.02, rotation: 0 },
        { id: 'a', type: 'curtain', x: 1, y: 1, width: 1, depth: 0.3, height: 2.6, rotation: 0 },
        { id: 'c', type: 'ceiling-fan', x: 1, y: 1, width: 1, depth: 1, height: 0.5, rotation: 0 },
        { id: 'n', type: 'large-dining-table', x: 1, y: 1, width: 1, depth: 1, rotation: 0 }
      ),
    ]
    expect(buildPlatforms(rooms)).toEqual([])
  })

  it('finds the top of the piece under a point, and nothing beside it', () => {
    const [p] = platforms
    const x = p.x + p.ux * 0.5 + p.vx * 0.5
    const z = p.z + p.uz * 0.5 + p.vz * 0.5
    expect(platformTopAt(platforms, x, z, 0.5, 3)).toBe(0.75)
    expect(platformTopAt(platforms, x + 3, z, 0.5, 3)).toBeNull()
  })

  it('still counts a foot just past the edge, but not well past it', () => {
    const [p] = platforms
    const along = (d) => platformTopAt(platforms, p.x + p.ux * d + p.vx * 0.5, p.z + p.uz * d + p.vz * 0.5, 0.75, 3)
    expect(along(1.05)).toBe(0.75)
    expect(along(1.2)).toBeNull()
  })

  it('is no use to feet that cannot reach it', () => {
    const [p] = platforms
    const at = [p.x + p.ux * 0.5 + p.vx * 0.5, p.z + p.uz * 0.5 + p.vz * 0.5]
    expect(platformTopAt(platforms, ...at, 0.75 - STEP_UP - 0.01, 3)).toBeNull() // still under a step from the top
    expect(platformTopAt(platforms, ...at, 0.75 - STEP_UP, 3)).toBe(0.75)
  })

  it('leaves out a piece you would have no room to stand on under the ceiling', () => {
    const tall = buildPlatforms([roomWith({ id: 'w', type: 'sliding-wardrobe', x: 1, y: 1, width: 1, depth: 1, height: 2.5, rotation: 0 })])
    expect(platformTopAt(tall, tall[0].x + tall[0].ux / 2 + tall[0].vx / 2, tall[0].z + tall[0].uz / 2 + tall[0].vz / 2, 2.4, 3)).toBeNull()
  })

  it('works out a turned piece in its own frame', () => {
    const turned = buildPlatforms([roomWith({ ...table, width: 2, depth: 0.5, rotation: 45 })])
    const centerX = turned[0].x + (turned[0].ux * turned[0].w) / 2 + (turned[0].vx * turned[0].d) / 2
    const centerZ = turned[0].z + (turned[0].uz * turned[0].w) / 2 + (turned[0].vz * turned[0].d) / 2
    expect(platformTopAt(turned, centerX, centerZ, 0.5, 3)).toBe(0.75)
    // a point that is inside the un-turned 2 x 0.5 outline but outside the turned one
    expect(platformTopAt(turned, centerX + 0.9, centerZ, 0.5, 3)).toBeNull()
  })

  it('counts the height of the floor a piece is on', () => {
    const upstairs = buildPlatforms([makeRoom({ level: 1, furniture: [table] })])
    expect(upstairs[0].top).toBeCloseTo(STOREY_HEIGHT + 0.75, 9)
  })
})

describe('what furniture blocks depends on the feet', () => {
  const room = roomWith({ id: 'f', type: 'sofa', x: 6, y: 3, width: 1, depth: 2, height: 0.85, rotation: 0 })
  const segments = buildWalkSegments([room])
  const pushFrom = (feet) => {
    let pos = { x: 5, z: 4 }
    for (let i = 0; i < 100; i++) pos = resolveCollisions({ x: pos.x + 0.05, z: pos.z }, segments, undefined, feet)
    return pos
  }

  it('gives the top of each piece to its edges', () => {
    expect(segments.some((s) => s.top === 0.85)).toBe(true)
    expect(furnitureTop(room, room.furniture[0])).toBe(0.85)
  })

  it('stops someone on the floor, as before', () => {
    expect(pushFrom(0).x).toBeLessThan(6)
    expect(pushFrom(null).x).toBeLessThan(6)
  })

  it('lets someone whose feet are within a step of the top walk over it', () => {
    expect(pushFrom(0.85 - STEP_UP).x).toBeGreaterThan(6)
    expect(pushFrom(0.85 - STEP_UP - 0.05).x).toBeLessThan(6)
  })

  it('never lets anyone through a wall, whatever their feet', () => {
    const walls = buildWalkSegments([makeRoom()])
    let pos = { x: 3, z: 3 }
    for (let i = 0; i < 400; i++) pos = resolveCollisions({ x: pos.x + 0.05, z: pos.z }, walls, undefined, 1.2)
    expect(pos.x).toBeLessThan(12)
  })
})

describe('eyes and ceiling', () => {
  it('puts the eyes at eye height on the floor', () => {
    expect(eyeHeightAt(0, ceilingOver(0))).toBe(1.6)
    expect(eyeHeightAt(STOREY_HEIGHT, ceilingOver(1))).toBeCloseTo(STOREY_HEIGHT + 1.6, 9)
  })

  it('ducks under the ceiling on a tall piece', () => {
    expect(eyeHeightAt(1.8, ceilingOver(0))).toBeLessThan(3)
  })

  it('has no ceiling on a flight of stairs', () => {
    expect(eyeHeightAt(2.6, Infinity)).toBeCloseTo(4.2, 9)
  })
})
