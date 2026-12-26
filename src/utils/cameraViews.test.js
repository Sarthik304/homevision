import { describe, expect, it } from 'vitest'
import { PerspectiveCamera } from 'three'
import { VIEW_PRESETS, ROOM_VIEW, aimCamera, blendViews, directionOf, easeInOut, presetOf, roomBox, roundView, viewOfBox, withinDistance } from './cameraViews'

const HOUSE = { width: 13, depth: 8, height: 6.2 }
const LENS = { fovDegrees: 50, aspect: 16 / 9 }
const distance = ({ position, target }) => Math.hypot(...directionOf({ position, target }))

describe('the ready-made views', () => {
  it('are the corner, top, front and side, in that order', () => {
    expect(VIEW_PRESETS.map((p) => p.key)).toEqual(['corner', 'top', 'front', 'side'])
    expect(VIEW_PRESETS.map((p) => p.label)).toEqual(['Corner', 'Top', 'Front', 'Side'])
    VIEW_PRESETS.forEach((p) => expect(p.title.length).toBeGreaterThan(10))
  })

  it('look at the middle of the house from the side they say', () => {
    const at = (key) => viewOfBox(HOUSE, presetOf(key).direction, LENS)
    const top = at('top')
    expect(top.position[1]).toBeGreaterThan(top.target[1] + 5)
    expect(Math.abs(top.position[0])).toBeLessThan(0.01) // straight above
    expect(top.position[2]).toBeGreaterThan(0) // (a hair toward the bottom of the plan, so up the screen is up the plan)
    const front = at('front')
    expect(front.position[2]).toBeGreaterThan(front.target[2] + 5) // from the bottom edge of the plan
    expect(Math.abs(front.position[0])).toBeLessThan(0.01)
    expect(front.position[1] - front.target[1]).toBeGreaterThan(0) // a little above
    expect(front.position[1] - front.target[1]).toBeLessThan(distance(front) * 0.3)
    const side = at('side')
    expect(side.position[0]).toBeGreaterThan(side.target[0] + 5) // from the right of the plan
    const corner = at('corner')
    expect(corner.position.every((n, i) => n > corner.target[i] || i === 1)).toBe(true)
  })

  it('fall back to the corner for a name they do not know', () => {
    expect(presetOf('nonsense').key).toBe('corner')
  })

  it('fit the whole house in view, with the top view leaving more room than the corner', () => {
    const near = distance(viewOfBox(HOUSE, presetOf('corner').direction, LENS, { margin: presetOf('corner').margin }))
    const far = distance(viewOfBox(HOUSE, presetOf('corner').direction, LENS, { margin: 1.4 }))
    expect(far).toBeGreaterThan(near)
    expect(presetOf('top').margin).toBeGreaterThan(presetOf('corner').margin)
  })
})

describe('viewOfBox', () => {
  it('moves the view to where the box stands', () => {
    const home = viewOfBox(HOUSE, [1, 1, 1], LENS)
    const away = viewOfBox(HOUSE, [1, 1, 1], LENS, { at: [10, 3, -4] })
    expect(away.target).toEqual([home.target[0] + 10, home.target[1] + 3, home.target[2] - 4])
    expect(away.position[0] - away.target[0]).toBeCloseTo(home.position[0] - home.target[0], 6)
  })

  it('never goes nearer or farther than the controls allow', () => {
    const tiny = viewOfBox({ width: 1, depth: 1, height: 1 }, ROOM_VIEW.direction, LENS, { limits: { minDistance: 5, maxDistance: 100 } })
    expect(distance(tiny)).toBeCloseTo(5, 6)
    const huge = viewOfBox({ width: 400, depth: 400, height: 3 }, [1, 1, 1], LENS, { limits: { minDistance: 5, maxDistance: 100 } })
    expect(distance(huge)).toBeCloseTo(100, 6)
  })
})

describe('withinDistance', () => {
  it('keeps the line of sight and the target, and leaves a view alone that is already in range', () => {
    const view = { position: [3, 4, 0], target: [0, 0, 0] }
    expect(withinDistance(view, { minDistance: 1, maxDistance: 10 })).toEqual(view)
    const pushed = withinDistance(view, { minDistance: 10 })
    expect(pushed.target).toEqual([0, 0, 0])
    expect(pushed.position[0] / pushed.position[1]).toBeCloseTo(0.75, 6)
    expect(distance(pushed)).toBeCloseTo(10, 6)
  })
})

describe('blendViews', () => {
  const corner = { position: [10, 10, 10], target: [0, 3, 0] }
  const front = { position: [0, 4, 20], target: [0, 3, 0] }

  it('starts at the first view and ends at the second', () => {
    const start = blendViews(corner, front, 0)
    const end = blendViews(corner, front, 1)
    start.position.forEach((n, i) => expect(n).toBeCloseTo(corner.position[i], 6))
    end.position.forEach((n, i) => expect(n).toBeCloseTo(front.position[i], 6))
    end.target.forEach((n, i) => expect(n).toBeCloseTo(front.target[i], 6))
  })

  it('swings round the house instead of through it, going the short way round', () => {
    // from the right-hand side to the left: half way is in front or behind, never through the middle
    const right = { position: [15, 4, 0.5], target: [0, 3, 0] }
    const left = { position: [-15, 4, 0.5], target: [0, 3, 0] }
    const middle = blendViews(right, left, 0.5)
    expect(Math.hypot(middle.position[0], middle.position[2])).toBeGreaterThan(10)
    // and a turn from just left of straight ahead to just right of it does not go the long way round
    const a = { position: [-1, 4, 15], target: [0, 3, 0] }
    const b = { position: [1, 4, 15], target: [0, 3, 0] }
    expect(blendViews(a, b, 0.5).position[2]).toBeGreaterThan(14)
  })

  it('eases: slow at each end, quicker in the middle', () => {
    expect(easeInOut(0)).toBe(0)
    expect(easeInOut(1)).toBe(1)
    expect(easeInOut(0.1)).toBeLessThan(0.1)
    expect(easeInOut(0.5)).toBeCloseTo(0.5, 6)
  })
})

describe('roomBox', () => {
  it('stands the room on its floor, in the 3D scene', () => {
    const { box, at } = roomBox({ x: 2, y: 3, width: 4, height: 6 }, { elevation: 3.2, offset: [-5, -4] })
    expect(box).toEqual({ width: 4, depth: 6, height: 3 })
    expect(at).toEqual([-1, 3.2, 2])
  })

  it('is as wide as a turned room looks from above', () => {
    const { box } = roomBox({ x: 0, y: 0, width: 4, height: 6, rotation: 90 })
    expect(box.width).toBeCloseTo(6, 6)
    expect(box.depth).toBeCloseTo(4, 6)
    expect(roomBox({ x: 0, y: 0, width: 4, height: 4, rotation: 45 }).box.width).toBeCloseTo(4 * Math.SQRT2, 6)
  })
})

describe('roundView', () => {
  it('keeps centimetres', () => {
    expect(roundView({ position: [1.23456, 2, 3.999], target: [0.004, 0, 0.006] })).toEqual({ position: [1.23, 2, 4], target: [0, 0, 0.01] })
  })
})

describe('aimCamera', () => {
  it('points the camera at a view and then puts it back exactly as it was', () => {
    const camera = new PerspectiveCamera(50, 1.5, 0.1, 1000)
    camera.position.set(20, 20, 20)
    camera.lookAt(0, 3, 0)
    const before = { position: camera.position.toArray(), quaternion: camera.quaternion.toArray() }
    const putBack = aimCamera(camera, { position: [0, 30, 0.001], target: [0, 0, 0] })
    expect(camera.position.toArray()).toEqual([0, 30, 0.001])
    expect(camera.quaternion.toArray()).not.toEqual(before.quaternion)
    putBack()
    expect(camera.position.toArray()).toEqual(before.position)
    camera.quaternion.toArray().forEach((n, i) => expect(n).toBeCloseTo(before.quaternion[i], 9))
  })
})
