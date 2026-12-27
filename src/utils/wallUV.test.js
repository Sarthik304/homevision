import { describe, expect, it } from 'vitest'
import { BoxGeometry } from 'three'
import { applyWallUVs, wallUV } from './wallUV'
import { boxAt, boxesToGeometry } from './mergeGeometries'
import { WALL_FINISHES } from '../constants/wallFinishes'

const BRICK = WALL_FINISHES.find((f) => f.key === 'brick').tile // 45 cm square: 6 courses of 7.5 cm, 2 bricks of 22.5 cm
const TILES = WALL_FINISHES.find((f) => f.key === 'tiles').tile // 40 cm square: 2 tiles of 20 cm
const near = (a, b) => expect(a).toBeCloseTo(b, 6)

describe('where a finish\'s picture lands on a wall, in metres', () => {
  it('runs up the wall one picture per metre of the picture\'s real height, from the floor', () => {
    near(wallUV([0, 0, 0.1], [0, 0, 1], 4, BRICK)[1], 0) // the floor: the first course of bricks sits on it
    near(wallUV([0, 0.075, 0.1], [0, 0, 1], 4, BRICK)[1], 1 / 6) // one course (7.5 cm) up is a sixth of the picture
    near(wallUV([0, 0.45, 0.1], [0, 0, 1], 4, BRICK)[1], 1) // 45 cm is the whole picture
    near(wallUV([0, 3, 0.1], [0, 0, 1], 4, BRICK)[1], 3 / 0.45) // 3 m of wall is a little over 6 pictures: 40 courses
    near(wallUV([0, 0.2, 0.1], [0, 0, 1], 4, TILES)[1], 0.5) // a small tile is 20 cm: half of its 40 cm picture
  })

  it('runs along the wall from its start corner, at the same size on a short wall as on a long one', () => {
    ;[2, 4.4, 12].forEach((length) => {
      near(wallUV([-length / 2, 1, 0.1], [0, 0, 1], length, BRICK)[0], 0) // the corner on the viewer's left
      near(wallUV([-length / 2 + 0.225, 1, 0.1], [0, 0, 1], length, BRICK)[0], 0.5) // one brick (22.5 cm) along is half the picture
      near(wallUV([-length / 2 + 0.45, 1, 0.1], [0, 0, 1], length, BRICK)[0], 1)
      near(wallUV([length / 2, 1, 0.1], [0, 0, 1], length, TILES)[0], length / 0.4) // the far end is `length` metres on
    })
  })

  it('reads left to right from both sides of a wall, never mirrored', () => {
    // (looking at the wall from the +z side, the viewer's right is +x; from the -z side it is -x)
    const front = wallUV([1, 0, 0.1], [0, 0, 1], 4, BRICK)[0] - wallUV([0, 0, 0.1], [0, 0, 1], 4, BRICK)[0]
    expect(front).toBeGreaterThan(0)
    const back = wallUV([0, 0, -0.1], [0, 0, -1], 4, BRICK)[0] - wallUV([1, 0, -0.1], [0, 0, -1], 4, BRICK)[0]
    expect(back).toBeGreaterThan(0)
    near(front, 1 / 0.45)
    near(back, 1 / 0.45)
    // and the picture starts at the viewer's left corner on the back too, which is the wall's far end
    near(wallUV([2, 0, -0.1], [0, 0, -1], 4, BRICK)[0], 0)
  })

  it('does the same for the end of a wall and its top, at real size', () => {
    near(wallUV([2, 1.35, 0.05], [1, 0, 0], 4, BRICK)[1], 3) // up the end of a wall
    expect(wallUV([2, 1, 0.1], [1, 0, 0], 4, BRICK)[0]).toBeLessThan(wallUV([2, 1, -0.1], [1, 0, 0], 4, BRICK)[0]) // seen from +x, the right is -z
    expect(wallUV([-2, 1, 0.1], [-1, 0, 0], 4, BRICK)[0]).toBeGreaterThan(wallUV([-2, 1, -0.1], [-1, 0, 0], 4, BRICK)[0])
    near(wallUV([0, 3, 0], [0, 1, 0], 4, BRICK)[0], 2 / 0.45) // the top: along the wall
  })

  it('treats a mitred end (slanted at 45 degrees) as one of the two it is nearest to, without breaking', () => {
    const [u, v] = wallUV([1, 1, 0.1], [Math.SQRT1_2, 0, Math.SQRT1_2], 4, BRICK)
    expect(Number.isFinite(u) && Number.isFinite(v)).toBe(true)
  })
})

describe('texture coordinates for a wall\'s boxes', () => {
  const uvOf = (geometry, i) => [geometry.attributes.uv.getX(i), geometry.attributes.uv.getY(i)]
  // the four vertices of one face of a BoxGeometry, in the order three makes them: +x, -x, +y, -y, +z, -z
  const face = (index) => [0, 1, 2, 3].map((n) => index * 4 + n)

  it('are laid out in metres, so a piece of wall as tall as the room covers the same bricks wherever it is', () => {
    // a 5 m long, 2.8 m high wall in one piece, and the same wall as two pieces either side of a doorway: the picture must be the same
    const whole = boxAt({ x: 0, y: 1.4, z: 0, w: 5, h: 2.8, d: 0.23 })
    applyWallUVs(whole, { length: 5, tile: BRICK })
    const [left, right] = [boxAt({ x: -1.75, y: 1.4, z: 0, w: 1.5, h: 2.8, d: 0.23 }), boxAt({ x: 1.75, y: 1.4, z: 0, w: 1.5, h: 2.8, d: 0.23 })]
    applyWallUVs(left, { length: 5, tile: BRICK })
    applyWallUVs(right, { length: 5, tile: BRICK })
    const front = face(4) // the +z face
    // the left piece starts where the whole wall does; the right piece ends where it does
    near(Math.min(...front.map((i) => uvOf(left, i)[0])), Math.min(...front.map((i) => uvOf(whole, i)[0])))
    near(Math.max(...front.map((i) => uvOf(right, i)[0])), Math.max(...front.map((i) => uvOf(whole, i)[0])))
    // and across the wall the picture runs 5 m / 0.45 m and 2.8 m / 0.45 m: nothing is stretched to fit its box
    near(Math.max(...front.map((i) => uvOf(whole, i)[0])), 5 / 0.45)
    near(Math.max(...front.map((i) => uvOf(whole, i)[1])), 2.8 / 0.45)
    near(Math.max(...front.map((i) => uvOf(left, i)[0])) - Math.min(...front.map((i) => uvOf(left, i)[0])), 1.5 / 0.45)
  })

  it('give a piece above a window the course it would have in an unbroken wall', () => {
    const above = boxAt({ x: 0, y: 2.1 + 0.35, z: 0, w: 1.2, h: 0.7, d: 0.23 }) // from 2.1 m up to 2.8 m
    applyWallUVs(above, { length: 4, tile: BRICK })
    near(Math.min(...face(4).map((i) => uvOf(above, i)[1])), 2.1 / 0.45)
    near(Math.max(...face(4).map((i) => uvOf(above, i)[1])), 2.8 / 0.45)
  })

  it('follow a lowered wall and a wall cut down by the Walls slider: the same bricks, fewer of them', () => {
    const tall = boxAt({ x: 0, y: 1.5, z: 0, w: 3, h: 3, d: 0.23 })
    const low = boxAt({ x: 0, y: 0.45, z: 0, w: 3, h: 0.9, d: 0.23 })
    applyWallUVs(tall, { length: 3, tile: BRICK })
    applyWallUVs(low, { length: 3, tile: BRICK })
    const top = (g) => Math.max(...face(4).map((i) => uvOf(g, i)[1]))
    near(top(tall), 3 / 0.45)
    near(top(low), 0.9 / 0.45)
    near(Math.min(...face(4).map((i) => uvOf(low, i)[1])), 0)
  })

  it('follow a mitred piece, whose slanted ends reach a different place than its box', () => {
    const mitred = boxAt({ x: 0, y: 1, z: 0, w: 4, h: 2, d: 0.23, face: [-1.9, 1.9] }) // the room-facing (+z) face stops 10 cm short at each end
    applyWallUVs(mitred, { length: 4, tile: BRICK })
    near(Math.min(...face(4).map((i) => uvOf(mitred, i)[0])), 0.1 / 0.45)
    near(Math.max(...face(4).map((i) => uvOf(mitred, i)[0])), 3.9 / 0.45)
    // (the back, whose face is the whole box, runs the whole wall, from the other end)
    near(Math.min(...face(5).map((i) => uvOf(mitred, i)[0])), 0)
    near(Math.max(...face(5).map((i) => uvOf(mitred, i)[0])), 4 / 0.45)
  })

  it('are left exactly as a box makes them when there is no finish', () => {
    const plain = boxesToGeometry([{ x: 1, y: 1, z: 0, w: 2, h: 2, d: 0.2 }])
    const box = new BoxGeometry(2, 2, 0.2)
    expect(Array.from(plain.attributes.uv.array)).toEqual(Array.from(box.attributes.uv.array))
  })

  it('are set, for every box, by boxesToGeometry when a finish is given, and merged with the rest', () => {
    const boxes = [
      { x: -1, y: 1.4, z: 0, w: 2, h: 2.8, d: 0.2 },
      { x: 1.5, y: 1.4, z: 0, w: 3, h: 2.8, d: 0.2 },
    ]
    const merged = boxesToGeometry(boxes, { length: 5, tile: TILES })
    expect(merged.attributes.uv.count).toBe(48)
    // the second box's +z face, from 0 m to 3 m along a wall that starts at -2.5: 2.5 m to 5.5 m, a tile (40 cm) at a time
    const second = face(4).map((i) => 24 + i)
    near(Math.min(...second.map((i) => merged.attributes.uv.getX(i))), 2.5 / 0.4)
    near(Math.max(...second.map((i) => merged.attributes.uv.getX(i))), 5.5 / 0.4)
  })
})
