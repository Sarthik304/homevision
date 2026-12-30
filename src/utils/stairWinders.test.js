import { describe, expect, it } from 'vitest'
import {
  MAX_TURNED_LENGTH,
  STAIR_RISER,
  STAIR_STEPS,
  WINDER_ANGLE,
  WINDER_POST,
  allStairs,
  ceilingOutlines,
  clampStair,
  heightOnFlights,
  reshapeStair,
  stairColumn,
  stairEdges,
  stairFlights,
  stairHeading,
  stairOutline,
  stairParts,
  stairPath,
  stairRails,
  stairSize,
  stairSteps,
  stairTreadLines,
  stairTurn,
  stairwellOutlines,
  placeStair,
} from './stairs'
import { standsOutside } from './stairsOutside'
import { buildLevelSegments, buildStairSegments, resolveCollisions } from './walkGeometry'
import { groundHeightAt, levelAtHeight } from './walkLevels'
import { sanitizeRooms } from './sanitizeRooms'
import { flipRoomContent } from './flipRoom'
import { STOREY_HEIGHT } from '../constants/levels'

// 1 m flights of 2.4 m: an L is a 3.4 m square, a U is 2 m across and 3.4 m along; either goes north and turns left to start with
const stair = (extra = {}) => ({ id: 's', x: 0, y: 0, width: 1, length: 2.4, direction: 'n', turn: 'winder-left', ...extra })
const room = (extra = {}) => ({ id: 1, x: 0, y: 0, width: 12, height: 12, ...extra })
const box = (part) => [part.x0, part.y0, part.x1, part.y1].map((v) => Math.round(v * 1000) / 1000)
const DIRECTIONS = ['n', 'e', 's', 'w']
const FANS = [
  { name: 'L-shaped with winders', hands: ['winder-left', 'winder-right'], winders: 3, flights: [7, 8], half: false },
  { name: 'U-shaped with winders', hands: ['half-winder-left', 'half-winder-right'], winders: 6, flights: [6, 6], half: true },
]
const EVERY = FANS.flatMap((fan) => fan.hands.flatMap((turn) => DIRECTIONS.map((direction) => ({ ...fan, turn, direction }))))

const area = (poly) => Math.abs(poly.reduce((sum, p, i) => sum + p.x * poly[(i + 1) % poly.length].y - poly[(i + 1) % poly.length].x * p.y, 0)) / 2
// is a point inside a convex polygon, wound either way
function inConvex(poly, x, y) {
  let sign = 0
  return poly.every((p, i) => {
    const q = poly[(i + 1) % poly.length]
    const side = (q.x - p.x) * (y - p.y) - (q.y - p.y) * (x - p.x)
    if (Math.abs(side) < 1e-12) return true
    if (sign === 0) sign = Math.sign(side)
    return Math.sign(side) === sign
  })
}
const flightRect = (part) => [{ x: part.x0, y: part.y0 }, { x: part.x1, y: part.y0 }, { x: part.x1, y: part.y1 }, { x: part.x0, y: part.y1 }]

describe('winder stairs: shape', () => {
  it('are in the list of shapes, and a stair of one is kept as it is', () => {
    ;['winder-left', 'winder-right', 'half-winder-left', 'half-winder-right'].forEach((turn) => {
      expect(stairTurn(stair({ turn }))).toBe(turn)
      expect(clampStair(room(), stair({ turn })).turn).toBe(turn)
    })
  })

  it('have the footprint of the L and the U: a (flight + width) square, and 2 widths across', () => {
    DIRECTIONS.forEach((direction) => {
      expect(stairSize(stair({ direction }))).toEqual({ w: 3.4, h: 3.4 })
      expect(stairSize(stair({ direction, turn: 'winder-right' }))).toEqual(stairSize(stair({ direction, turn: 'right' })))
      expect(stairSize(stair({ direction, turn: 'half-winder-left' }))).toEqual(stairSize(stair({ direction, turn: 'u-left' })))
    })
    expect(stairSize(stair({ direction: 'n', turn: 'half-winder-left' }))).toEqual({ w: 2, h: 3.4 })
    expect(stairSize(stair({ direction: 'e', turn: 'half-winder-left' }))).toEqual({ w: 3.4, h: 2 })
  })

  it('is a flight of 7, a fan of 3 winders and a flight of 8 (going north and turning left)', () => {
    const parts = stairParts(stair())
    expect(parts.map(box)).toEqual([[2.4, 1, 3.4, 3.4], [2.4, 0, 3.4, 1], [0, 0, 2.4, 1]])
    expect(parts.map((p) => p.heading)).toEqual(['n', null, 'w'])
    expect(parts.map((p) => p.kind)).toEqual([undefined, 'winder', undefined])
    expect(parts.map((p) => p.steps)).toEqual([7, 3, 8])
    // the corner of the L the fan turns round is the pivot, and the fan starts along the foot of its square, turning anticlockwise
    expect(parts[1]).toMatchObject({ pivotX: 2.4, pivotY: 1, start: 0, dir: -1 })
  })

  it('is a flight of 6, a fan of 6 winders and a flight of 6 for the U (going north and coming back on the left)', () => {
    const parts = stairParts(stair({ turn: 'half-winder-left' }))
    expect(parts.map(box)).toEqual([[1, 1, 2, 3.4], [0, 0, 2, 1], [0, 1, 1, 3.4]])
    expect(parts.map((p) => p.heading)).toEqual(['n', null, 's'])
    expect(parts.map((p) => p.steps)).toEqual([6, 6, 6])
    expect(parts[1]).toMatchObject({ pivotX: 1, pivotY: 1, start: 0, dir: -1 })
  })

  it('turns right as the mirror image', () => {
    const left = stairParts(stair())
    const right = stairParts(stair({ turn: 'winder-right' }))
    expect(right.map(box)).toEqual([[0, 1, 1, 3.4], [0, 0, 1, 1], [1, 0, 3.4, 1]])
    expect(right[2].heading).toBe('e')
    expect(right[1]).toMatchObject({ pivotX: 1, pivotY: 1, dir: 1 })
    expect(Math.cos(right[1].start)).toBeCloseTo(-Math.cos(left[1].start), 9)
    expect(Math.sin(right[1].start)).toBeCloseTo(Math.sin(left[1].start), 9)
  })

  it('has as many risers as a storey needs, in a flight, the winders and the other flight', () => {
    EVERY.forEach(({ turn, direction, winders, flights }) => {
      const parts = stairParts(stair({ turn, direction }))
      expect(parts.map((p) => p.steps)).toEqual([flights[0], winders, flights[1]])
      expect(parts.reduce((sum, p) => sum + p.steps, 0)).toBe(STAIR_STEPS)
      expect(parts[0].from).toBe(0)
      expect(parts[1].from).toBe(parts[0].to)
      expect(parts[2].from).toBe(parts[1].to)
      expect(parts[2].to).toBe(1)
    })
  })

  it('stands in the footprint, in every direction and either hand, covering it once with no overlap', () => {
    EVERY.forEach(({ turn, direction }) => {
      const s = stair({ turn, direction })
      const parts = stairParts(s)
      const wedges = stairSteps(s).filter((block) => block.poly).map((block) => block.poly)
      const flights = parts.filter((p) => p.kind !== 'winder')
      const fan = parts.find((p) => p.kind === 'winder')
      // the wedges fill the fan's rectangle exactly
      expect(wedges.reduce((sum, w) => sum + area(w), 0)).toBeCloseTo((fan.x1 - fan.x0) * (fan.y1 - fan.y0), 9)
      // ...and each point of the footprint is in one piece (a step), or none when it is in the empty corner of the L
      const { w, h } = stairSize(s)
      const pieces = [...flights.map(flightRect), ...wedges]
      const rects = parts.map(flightRect)
      let checked = 0
      for (let x = 0.0123; x < w; x += 0.0371) {
        for (let y = 0.0177; y < h; y += 0.0371) {
          const on = pieces.filter((piece) => inConvex(piece, x, y)).length
          const inside = rects.some((rect) => inConvex(rect, x, y)) ? 1 : 0
          if (on !== inside) throw new Error(`${turn} ${direction}: ${on} pieces at ${x.toFixed(3)}, ${y.toFixed(3)}`)
          checked++
        }
      }
      expect(checked).toBeGreaterThan(1000)
      // nothing sticks out of the footprint
      pieces.flat().forEach((p) => {
        expect(p.x).toBeGreaterThan(-1e-9)
        expect(p.y).toBeGreaterThan(-1e-9)
        expect(p.x).toBeLessThan(w + 1e-9)
        expect(p.y).toBeLessThan(h + 1e-9)
      })
    })
  })

  it('turns each way and each direction the way the L and the U do: the same first flight heading, the last heading a quarter or a half turn on', () => {
    const quarter = { n: 'e', e: 's', s: 'w', w: 'n' }
    const opposite = { n: 's', e: 'w', s: 'n', w: 'e' }
    const left = { n: 'w', e: 'n', s: 'e', w: 's' }
    DIRECTIONS.forEach((direction) => {
      const heads = (turn) => stairParts(stair({ turn, direction })).filter((p) => p.heading).map((p) => p.heading)
      expect(heads('winder-left')).toEqual([direction, left[direction]])
      expect(heads('winder-right')).toEqual([direction, quarter[direction]])
      expect(heads('half-winder-left')).toEqual([direction, opposite[direction]])
      expect(heads('half-winder-right')).toEqual([direction, opposite[direction]])
      ;[['winder-left', 'left'], ['winder-right', 'right'], ['half-winder-left', 'u-left'], ['half-winder-right', 'u-right']].forEach(([fanned, plain]) => {
        // (the flights are exactly where the L's and the U's are: only what lies between them is different)
        const a = stairParts(stair({ turn: fanned, direction })).filter((p) => p.heading).map(box)
        const b = stairParts(stair({ turn: plain, direction })).filter((p) => p.heading).map(box)
        expect(a).toEqual(b)
      })
    })
  })

  it('starts the fan along the foot of the first flight and ends it along the foot of the second, whichever way it points', () => {
    EVERY.forEach(({ turn, direction }) => {
      const parts = stairParts(stair({ turn, direction }))
      const fan = parts[1]
      const across = Math.min(fan.x1 - fan.x0, fan.y1 - fan.y0) / 2 // half a flight's width
      const sweep = fan.steps * WINDER_ANGLE
      const at = (angle, back) => ({ x: fan.pivotX + across * Math.cos(angle) + back.x * 0.01, y: fan.pivotY + across * Math.sin(angle) + back.y * 0.01 })
      const first = parts[0]
      const last = parts[2]
      const through = (part, p) => p.x > part.x0 && p.x < part.x1 && p.y > part.y0 && p.y < part.y1
      const behind = stairHeading(first.heading)
      const ahead = stairHeading(last.heading)
      // the middle of the fan's first edge, a step back into the first flight, is in it; the middle of its last, a step on into the second, is in that
      expect(through(first, at(fan.start, { x: -behind.x, y: -behind.y }))).toBe(true)
      expect(through(last, at(fan.start + fan.dir * sweep, ahead))).toBe(true)
    })
  })
})

describe('winder stairs: steps and height', () => {
  it('build a block per step, each one riser above the one before, ending level with the floor above', () => {
    EVERY.forEach(({ turn, direction }) => {
      const steps = stairSteps(stair({ turn, direction }))
      expect(steps).toHaveLength(STAIR_STEPS)
      steps.forEach((block, i) => expect(block.top).toBeCloseTo((i + 1) * STAIR_RISER, 9)) // no jump, no flat landing
      expect(steps.at(-1).top).toBeCloseTo(STOREY_HEIGHT, 9)
    })
  })

  it('make a wedge of each winder: three for the L, six for the U, each convex with a corner at the pivot', () => {
    ;[['winder-left', 3], ['half-winder-right', 6]].forEach(([turn, count]) => {
      const s = stair({ turn })
      const fan = stairParts(s)[1]
      const wedges = stairSteps(s).filter((b) => b.poly)
      expect(wedges).toHaveLength(count)
      wedges.forEach((wedge) => {
        expect(wedge.poly[0]).toEqual({ x: fan.pivotX, y: fan.pivotY })
        expect(wedge.poly.length).toBeGreaterThanOrEqual(3)
        expect(wedge.poly.length).toBeLessThanOrEqual(4)
      })
    })
  })

  it('turn each winder by 30 degrees, from the pivot', () => {
    ;['winder-left', 'half-winder-left', 'winder-right'].forEach((turn) => {
      const s = stair({ turn })
      const fan = stairParts(s)[1]
      stairSteps(s)
        .filter((b) => b.poly)
        .forEach((block, i) => {
          const [pivot, first, ...rest] = block.poly
          const last = rest.at(-1)
          const angle = (p) => Math.atan2(p.y - pivot.y, p.x - pivot.x)
          const sameAngle = (a, b) => expect(Math.abs(Math.sin((a - b) / 2))).toBeLessThan(1e-6) // (angles are the same going round, -180 and 180 degrees too)
          sameAngle(angle(first), fan.start + fan.dir * i * WINDER_ANGLE)
          sameAngle(angle(last), fan.start + fan.dir * (i + 1) * WINDER_ANGLE)
        })
    })
  })

  it('draw a line for each step in the flights and a line out from the pivot between the winders', () => {
    expect(stairTreadLines(stair())).toHaveLength(6 + 2 + 7) // the flights have one less than their steps, the fan one less than its winders
    expect(stairTreadLines(stair({ turn: 'half-winder-left' }))).toHaveLength(5 + 5 + 5)
    const fan = stairParts(stair())[1]
    const lines = stairTreadLines(stair()).filter(([x0, y0]) => x0 === fan.pivotX && y0 === fan.pivotY)
    expect(lines).toHaveLength(2)
    lines.forEach(([, , x1, y1]) => {
      expect(Math.min(Math.abs(x1 - fan.x0), Math.abs(x1 - fan.x1), Math.abs(y1 - fan.y0), Math.abs(y1 - fan.y1))).toBeLessThan(1e-9) // out to the edge of its square
    })
  })

  // a room with the stair at (4, 3) in a 12 m square, so the heights come out in house coordinates
  const house = (extra = {}) => ({ r: room(), s: stair({ x: 4, y: 3, ...extra }) })
  const heightAt = ({ r, s }, x, y) => heightOnFlights(stairFlights(r, s), x, y)

  it('is flat-out the right height on each flight: from nothing at the foot to the fan\'s first edge', () => {
    const h = house()
    expect(heightAt(h, 7.9, 6.4)).toBeCloseTo(0, 9) // the foot of the first flight (x 6.4-7.4, y 4-6.4 going north), at the south end
    expect(heightAt(h, 6.9, 4)).toBeCloseTo((7 / STAIR_STEPS) * STOREY_HEIGHT, 9) // its head, where the winders start
    expect(heightAt(h, 6.9, 5.2)).toBeCloseTo((3.5 / STAIR_STEPS) * STOREY_HEIGHT, 9) // half way up it
  })

  it('gives the height of the winder you stand on from the fan angle: a third of the way round is the next riser up', () => {
    const h = house()
    // the pivot is (6.4, 4); the fan runs from east (the first flight's head) round to north (the second flight's foot) in 90 degrees
    const at = (degrees, distance) => heightAt(h, 6.4 + distance * Math.cos((-degrees * Math.PI) / 180), 4 + distance * Math.sin((-degrees * Math.PI) / 180))
    const risers = (height) => height / STAIR_RISER
    expect(risers(at(0.01, 0.5))).toBeCloseTo(7, 1)
    expect(risers(at(30, 0.5))).toBeCloseTo(8, 6)
    expect(risers(at(60, 0.5))).toBeCloseTo(9, 6)
    expect(risers(at(89.99, 0.5))).toBeCloseTo(10, 1)
    // it is by angle only, not by how far out you are
    expect(at(45, 0.3)).toBeCloseTo(at(45, 0.9), 9)
    // and the height of the winder you are on lies between the step below it and its own top
    stairSteps(h.s)
      .filter((b) => b.poly)
      .forEach((block) => {
        const middle = block.poly.reduce((c, p) => ({ x: c.x + p.x / block.poly.length, y: c.y + p.y / block.poly.length }), { x: 0, y: 0 })
        const y = heightAt(h, middle.x + 4, middle.y + 3)
        expect(y).toBeLessThanOrEqual(block.top + 1e-9)
        expect(y).toBeGreaterThanOrEqual(block.top - STAIR_RISER - 1e-9)
      })
  })

  it('goes on up the second flight from the top winder to the floor above', () => {
    const h = house()
    expect(heightAt(h, 6.4, 3.5)).toBeCloseTo((10 / STAIR_STEPS) * STOREY_HEIGHT, 9) // the second flight's foot (x 4-6.4, y 3-4, rising west)
    expect(heightAt(h, 4, 3.5)).toBeCloseTo(STOREY_HEIGHT, 9) // its head
  })

  it('is not there in the corner the L leaves empty', () => {
    expect(heightAt(house(), 5, 6)).toBe(null)
  })

  it('climbs without a jump along the arrow, whichever way it points and turns', () => {
    EVERY.forEach(({ turn, direction }) => {
      const h = { r: room(), s: stair({ turn, direction, x: 4, y: 3 }) }
      const path = stairPath(h.s).map((p) => ({ x: p.x + 4, y: p.y + 3 }))
      let before = null
      let samples = 0
      path.slice(0, -1).forEach((from, i) => {
        const to = path[i + 1]
        const length = Math.hypot(to.x - from.x, to.y - from.y)
        const count = Math.max(1, Math.ceil(length / 0.01))
        for (let k = 0; k <= count; k++) {
          const y = heightAt(h, from.x + ((to.x - from.x) * k) / count, from.y + ((to.y - from.y) * k) / count)
          expect(y).not.toBe(null)
          if (before !== null) {
            expect(y).toBeGreaterThanOrEqual(before - 1e-9) // (never down)
            expect(y - before).toBeLessThan(0.01) // and no jump
          }
          before = y
          samples++
        }
      })
      expect(samples).toBeGreaterThan(100)
    })
  })
})

describe('winder stairs: openings and fences', () => {
  it('outline the same as the L and the U, so the opening above is the same shape', () => {
    const flat = (outline) => outline.map((p) => `${p.x},${p.y}`).join(' ')
    expect(flat(stairOutline(stair()))).toBe('0,0 3.4,0 3.4,3.4 2.4,3.4 2.4,1 0,1')
    expect(flat(stairOutline(stair({ turn: 'half-winder-left' })))).toBe('0,0 2,0 2,3.4 0,3.4')
    DIRECTIONS.forEach((direction) =>
      [['winder-left', 'left'], ['winder-right', 'right'], ['half-winder-left', 'u-left'], ['half-winder-right', 'u-right']].forEach(([fanned, plain]) =>
        expect(stairOutline(stair({ turn: fanned, direction }))).toEqual(stairOutline(stair({ turn: plain, direction })))
      )
    )
  })

  it('cuts the floor above and the ceiling below as the footprint, the L or the U', () => {
    const lower = room({ id: 1, stairs: [stair({ x: 2, y: 2 })] })
    const upper = room({ id: 2, level: 1, stairs: [] })
    const opening = stairwellOutlines([lower, upper], upper)
    expect(opening).toHaveLength(1)
    expect(opening[0]).toHaveLength(6) // an L
    expect(ceilingOutlines(lower)).toHaveLength(1)
    expect(ceilingOutlines(lower)[0]).toHaveLength(6)
    const u = room({ id: 1, stairs: [stair({ x: 2, y: 2, turn: 'half-winder-right' })] })
    expect(stairwellOutlines([u, upper], upper)[0]).toHaveLength(4) // a rectangle
  })

  it('cuts the opening for a stair in a turned room, too', () => {
    const lower = room({ id: 1, rotation: 90, stairs: [stair({ x: 2, y: 2 })] })
    const upper = room({ id: 2, level: 1, stairs: [] })
    const opening = stairwellOutlines([lower, upper], upper)
    expect(opening).toHaveLength(1)
    expect(opening[0].length).toBeGreaterThanOrEqual(6)
  })

  it('fence all round except the foot and the head, and between the flights of the U', () => {
    const l = stairEdges(stairFlights(room(), stair({ x: 1, y: 1 })))
    expect(l.sides).toHaveLength(4) // the L's outline is six sides, and two of them are the foot and the head
    expect(l.foot).toMatchObject({ ax: 3.4, bx: 4.4, az: 4.4, bz: 4.4 })
    expect(l.head).toMatchObject({ ax: 1, bx: 1, az: 1, bz: 2 })
    const u = stairEdges(stairFlights(room(), stair({ x: 1, y: 1, turn: 'half-winder-left' })))
    expect(u.sides.some((s) => s.ax === 2 && s.bx === 2 && Math.abs(s.az - s.bz) > 1)).toBe(true) // the line between the flights
  })

  it('fence the walkthrough on the floor it starts from and the floor it reaches', () => {
    const ground = { ...room(), shape: 'rect', rotation: 0, walls: { top: false, bottom: false, left: false, right: false }, doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], stairs: [stair({ x: 4, y: 3 })] }
    const upper = { ...ground, id: 2, level: 1, stairs: [] }
    expect(buildStairSegments([ground, upper], 0)).toHaveLength(5) // four sides and the head
    expect(buildStairSegments([ground, upper], 1)).toHaveLength(5) // four sides and the foot
  })
})

describe('winder stairs: rails and the post', () => {
  it('rail both sides of each flight and round the fan, in a bar for each stretch of its outer edge', () => {
    expect(stairRails(stair())).toHaveLength(2 + 2 + 4) // (the fan: 1 + 2 + 1, the middle winder takes in the corner)
    expect(stairRails(stair({ turn: 'half-winder-left' }))).toHaveLength(2 + 2 + 8) // (1 + 2 + 1 + 1 + 2 + 1)
  })

  it('run along the outer edge of the fan only, none along the inner corner', () => {
    const s = stair()
    const fan = stairParts(s)[1]
    const rails = stairRails(s)
    // the L's fan: its east and north sides are open. Its rails are the ones that lie wholly over the fan's square
    const over = (x, z) => x > fan.x0 - 1e-9 && x < fan.x1 + 1e-9 && z > fan.y0 - 1e-9 && z < fan.y1 + 1e-9
    const round = rails.filter((r) => over(r.ax, r.az) && over(r.bx, r.bz))
    expect(round).toHaveLength(4)
    round.forEach((r) => {
      ;[[r.ax, r.az], [r.bx, r.bz]].forEach(([x, z]) => {
        const onEast = Math.abs(x - (fan.x1 - 0.03)) < 1e-9
        const onNorth = Math.abs(z - (fan.y0 + 0.03)) < 1e-9
        expect(onEast || onNorth).toBe(true)
      })
    })
  })

  it('climb with the fan: each joint is at the height of the steps there, a rail\'s height above them, and joined to the next', () => {
    EVERY.forEach(({ turn, direction }) => {
      const s = stair({ turn, direction })
      const parts = stairParts(s)
      const fan = parts[1]
      const rails = stairRails(s)
      expect(Math.min(...rails.flatMap((r) => [r.ay, r.by]))).toBeCloseTo(0.9, 9)
      expect(Math.max(...rails.flatMap((r) => [r.ay, r.by]))).toBeCloseTo(STOREY_HEIGHT + 0.9, 9)
      // no gap: each end of a rail round the fan is at the end of another, at the same height and place (the flights' inner rails end at the post)
      const ends = rails.flatMap((r) => [{ x: r.ax, y: r.ay, z: r.az }, { x: r.bx, y: r.by, z: r.bz }])
      const over = (p) => p.x > fan.x0 - 0.04 && p.x < fan.x1 + 0.04 && p.z > fan.y0 - 0.04 && p.z < fan.y1 + 0.04
      const post = stairColumn(s)
      ends
        .filter((p) => over(p) && Math.hypot(p.x - post.x, p.z - post.y) > 0.1) // (the ends of the inner rails are at the post)
        .forEach((p) => {
          const meets = ends.filter((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.05 && Math.abs(q.y - p.y) < 0.01)
          expect(meets.length).toBeGreaterThanOrEqual(2) // itself and the rail it joins
        })
    })
    // the L's fan rail at each ray, in risers above the first winder's foot
    const rails = stairRails(stair())
    const heights = [...new Set(rails.flatMap((r) => [r.ay, r.by]).map((y) => Math.round(((y - 0.9) / STAIR_RISER) * 100) / 100))]
    ;[7, 8, 8.5, 9, 10].forEach((risers) => expect(heights).toContain(risers))
  })

  it('stand a post at the inner corner, just clear of both edges, up to the top of the rail there', () => {
    const l = stair()
    const post = stairColumn(l)
    expect(post.radius).toBe(WINDER_POST)
    expect(post.x).toBeCloseTo(2.4 + WINDER_POST, 9) // the pivot is (2.4, 1)
    expect(post.y).toBeCloseTo(1 - WINDER_POST, 9)
    expect(post.height).toBeCloseTo((10 / STAIR_STEPS) * STOREY_HEIGHT + 0.9, 9)
    const u = stairColumn(stair({ turn: 'half-winder-left' })) // the pivot is (1, 1), in the middle of the U's inner edge
    expect(u.x).toBeCloseTo(1, 9)
    expect(u.y).toBeCloseTo(1 - WINDER_POST, 9)
    expect(u.height).toBeCloseTo((12 / STAIR_STEPS) * STOREY_HEIGHT + 0.9, 9)
  })

  it('keep the post inside the footprint, for every direction and hand', () => {
    EVERY.forEach(({ turn, direction }) => {
      const s = stair({ turn, direction })
      const { w, h } = stairSize(s)
      const post = stairColumn(s)
      expect(post.x - post.radius).toBeGreaterThanOrEqual(-1e-9)
      expect(post.y - post.radius).toBeGreaterThanOrEqual(-1e-9)
      expect(post.x + post.radius).toBeLessThanOrEqual(w + 1e-9)
      expect(post.y + post.radius).toBeLessThanOrEqual(h + 1e-9)
    })
  })

  it('has no post with no railing and solid steps, and one that only holds up the winders with no railing and open steps', () => {
    expect(stairColumn(stair({ rail: 'none' }))).toBe(null)
    const support = stairColumn(stair({ rail: 'none', risers: 'open' }))
    expect(support.height).toBeCloseTo((10 / STAIR_STEPS) * STOREY_HEIGHT, 9)
    expect(stairColumn(stair({ rail: 'glass' })).height).toBeGreaterThan(support.height)
    expect(stairColumn(stair({ turn: 'left' }))).toBe(null) // the plain L has none
  })

  it('draw the way up as a line round the fan, half a flight\'s width from the pivot, joining the middle of both flights', () => {
    const path = stairPath(stair())
    const fan = stairParts(stair())[1]
    expect(path.length).toBeGreaterThan(10)
    const round = path.slice(1, -1)
    round.forEach((p) => expect(Math.hypot(p.x - fan.pivotX, p.y - fan.pivotY)).toBeCloseTo(0.5, 9))
    expect(round[0].x).toBeCloseTo(2.9, 9) // the middle of the first flight
    expect(round.at(-1).y).toBeCloseTo(0.5, 9) // the middle of the second
    expect(path[0].y).toBeGreaterThan(3) // starts near the foot of the first flight
    expect(path.at(-1).x).toBeLessThan(0.7) // and ends near the head of the second
    const u = stairPath(stair({ turn: 'half-winder-left' }))
    expect(u[1].x).toBeCloseTo(1.5, 9)
    expect(u.at(-2).x).toBeCloseTo(0.5, 9)
  })
})

describe('winder stairs: changing and keeping the shape', () => {
  it('keeps each flight\'s length going between the L, the U and their winder versions, and halves a straight run', () => {
    expect(reshapeStair({ ...stair(), turn: 'left', length: 2.4 }, 'winder-left')).toEqual({ turn: 'winder-left', length: 2.4 })
    expect(reshapeStair({ ...stair(), length: 2.4 }, 'left')).toEqual({ turn: 'left', length: 2.4 })
    expect(reshapeStair({ ...stair(), turn: 'u-right', length: 2.4 }, 'half-winder-right')).toEqual({ turn: 'half-winder-right', length: 2.4 })
    expect(reshapeStair({ ...stair(), length: 2.4 }, 'half-winder-left')).toEqual({ turn: 'half-winder-left', length: 2.4 })
    expect(reshapeStair({ ...stair(), turn: undefined, length: 4.5 }, 'winder-right')).toEqual({ turn: 'winder-right', length: 2.25 })
    expect(reshapeStair({ ...stair(), length: 2.4 }, null)).toEqual({ turn: null, length: 4.8 })
    expect(reshapeStair({ ...stair(), turn: 'spiral-left' }, 'winder-left').length).toBeGreaterThanOrEqual(1.5)
  })

  it('holds each flight to the same limit as the L\'s, and keeps a valid width', () => {
    expect(clampStair(room(), stair({ length: 9 })).length).toBe(MAX_TURNED_LENGTH)
    expect(clampStair(room(), stair({ turn: 'half-winder-left', length: 9 })).length).toBe(MAX_TURNED_LENGTH)
    expect(clampStair(room(), stair({ width: 9 })).width).toBe(3)
  })

  it('survive being saved and loaded, and the style fields with them', () => {
    const saved = sanitizeRooms([room({ stairs: [stair({ turn: 'half-winder-right', finish: 'steel', rail: 'glass', risers: 'open' }), stair({ id: 't', turn: 'winder-left' }), stair({ id: 'u', turn: 'winders' })] })])
    expect(saved[0].stairs.map((s) => s.turn)).toEqual(['half-winder-right', 'winder-left', undefined]) // an unknown shape is a straight stair
    expect(saved[0].stairs[0]).toMatchObject({ finish: 'steel', rail: 'glass', risers: 'open' })
  })

  it('mirror in a flip: the other hand, the other way round on the plan', () => {
    ;['winder-left', 'half-winder-left'].forEach((turn) => {
      const original = { ...room({ id: 7, width: 20, height: 20, stairs: [stair({ x: 2, y: 3, turn })] }), walls: { top: true, bottom: true, left: true, right: true } }
      const flipped = flipRoomContent(original, 'x').stairs[0]
      expect(flipped.turn).toBe(turn.replace('left', 'right'))
      expect(flipRoomContent({ ...original, stairs: [flipped] }, 'x').stairs[0]).toMatchObject({ turn, x: 2, y: 3 })
      // the fan itself is the mirror image: its pivot is where the pivot was, mirrored
      const before = stairParts(original.stairs[0])[1]
      const after = stairParts(flipped)[1]
      const size = stairSize(original.stairs[0])
      expect(flipped.x + after.pivotX).toBeCloseTo(20 - (original.stairs[0].x + before.pivotX), 9)
      expect(flipped.y + after.pivotY).toBeCloseTo(original.stairs[0].y + before.pivotY, 9)
      expect(size.w).toBeGreaterThan(0)
    })
  })

  it('climb the same in a room that is turned, wherever the turn carries the stair', () => {
    ;['winder-right', 'half-winder-left'].forEach((turn) => {
      const plain = room({ id: 1, stairs: [stair({ x: 4, y: 3, turn })] })
      const turnedRoom = { ...plain, rotation: 35 }
      const [flat] = allStairs([plain])
      const [carried] = allStairs([turnedRoom])
      const fan = flat.flights[1]
      // points over the first flight, round the fan and over the last flight, in the room's own frame
      const middle = (part) => ({ x: (part.x0 + part.x1) / 2, y: (part.y0 + part.y1) / 2 })
      const centre = middle(fan)
      const nearPivot = { x: fan.pivotX + 0.4 * (centre.x - fan.pivotX), y: fan.pivotY + 0.4 * (centre.y - fan.pivotY) }
      const at = [middle(flat.flights[0]), nearPivot, centre, middle(flat.flights[2])]
      at.forEach((p) => {
        const house = carried.turn(p.x, p.y) // where the turn carries it in the house
        expect(groundHeightAt([carried], house.x, house.y, 0, 2)).toBeCloseTo(groundHeightAt([flat], p.x, p.y, 0, 2), 9)
        expect(heightOnFlights(flat.flights, p.x, p.y)).toBeGreaterThan(0) // (it is on the stair, off the floor)
      })
    })
  })

  it('settle flush against the outside of a wall when dragged to it, like any stair', () => {
    ;['winder-left', 'half-winder-right'].forEach((turn) => {
      const r = room({ width: 6, height: 6 })
      const s = stair({ turn, direction: 'w' })
      const { w, h } = stairSize(s)
      const nearRight = placeStair(r, s, 6.1, 1) // dragged to 10 cm beyond the right-hand wall
      expect(nearRight.x).toBe(6) // and it settles against it
      expect(standsOutside(r, { ...s, x: nearRight.x, y: nearRight.y })).toBe(true)
      expect(placeStair(r, s, 6 - w + 0.05, 1).x).toBe(6 - w) // inside, flush against the same wall
      expect(placeStair(r, s, 1, 6 - h + 0.1).y).toBe(6 - h)
    })
  })

  it('are listed with the stairs of the house, with their parts', () => {
    const [entry] = allStairs([room({ stairs: [stair({ x: 1, y: 2 })] })])
    expect(entry.flights.map((p) => p.kind)).toEqual([undefined, 'winder', undefined])
    expect(entry.flights[1]).toMatchObject({ pivotX: 3.4, pivotY: 3 }) // in the house: moved with the stair
    expect(entry.rect).toEqual({ x0: 1, y0: 2, x1: 4.4, y1: 5.4 })
  })
})

// ---- the walkthrough: a person walks up the stair by following its arrow, and down again
describe('winder stairs: walking', () => {
  const walkthrough = (turn, direction) => {
    const noWalls = { top: false, bottom: false, left: false, right: false }
    const base = { x: 0, y: 0, width: 14, height: 14, shape: 'rect', rotation: 0, walls: noWalls, doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [] }
    const ground = { ...base, id: 1, stairs: [stair({ x: 5, y: 5, turn, direction })] }
    const upper = { ...base, id: 2, level: 1, stairs: [] }
    const rooms = [ground, upper]
    const floors = [0, 1].map((level) => buildLevelSegments(rooms, level))
    const stairs = allStairs(rooms)
    const flights = stairs[0].flights
    const heads = stairHeading(flights.at(-1).heading)
    const feet = stairHeading(flights[0].heading)
    const path = stairPath(ground.stairs[0]).map((p) => ({ x: p.x + 5, z: p.y + 5 }))
    // walks from `start` through each waypoint and on (in `after`'s direction) for `extra` steps, as the walkthrough does: collide, then stand on what is below
    const walk = (start, waypoints, after, extra) => {
      let { x, z, y } = start
      const trail = [{ x, z, y }]
      const step = (tx, tz) => {
        const d = Math.hypot(tx - x, tz - z)
        const moved = resolveCollisions({ x: x + ((tx - x) / d) * Math.min(0.05, d), z: z + ((tz - z) / d) * Math.min(0.05, d) }, floors[levelAtHeight(y, 2)])
        x = moved.x
        z = moved.z
        y = groundHeightAt(stairs, x, z, y, 2)
        trail.push({ x, z, y })
      }
      waypoints.forEach((p) => {
        for (let guard = 0; Math.hypot(p.x - x, p.z - z) > 0.06 && guard < 400; guard++) step(p.x, p.z)
      })
      for (let i = 0; i < extra; i++) step(x + after.x, z + after.y)
      return trail
    }
    return { path, walk, feet, heads }
  }

  EVERY.forEach(({ turn, direction, name }) => {
    it(`climbs the ${name}, ${turn} going ${direction}, from the foot to the floor above without a step too high, and back down`, () => {
      const { path, walk, feet, heads } = walkthrough(turn, direction)
      const first = path[0]
      const last = path.at(-1)
      const start = { x: first.x - feet.x * 1.2, z: first.z - feet.y * 1.2, y: 0 } // a little before the foot, on the floor
      const up = walk(start, path, heads, 40)
      up.forEach((p, i) => {
        if (i === 0) return
        expect(p.y - up[i - 1].y).toBeGreaterThanOrEqual(-1e-9)
        expect(p.y - up[i - 1].y).toBeLessThan(0.06) // (a step the walker can climb)
      })
      expect(up.at(-1).y).toBeCloseTo(STOREY_HEIGHT, 6)
      expect(levelAtHeight(up.at(-1).y, 2)).toBe(1)
      // it followed the arrow: never pushed far off it by a fence
      path.forEach((p) => expect(up.some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 0.08)).toBe(true))

      const top = { x: last.x + heads.x * 1.2, z: last.z + heads.y * 1.2, y: STOREY_HEIGHT }
      const down = walk(top, [...path].reverse(), feet.x === 0 && feet.y === 0 ? { x: 0, y: 0 } : { x: -feet.x, y: -feet.y }, 40)
      down.forEach((p, i) => {
        if (i === 0) return
        expect(p.y - down[i - 1].y).toBeLessThanOrEqual(1e-9)
        expect(down[i - 1].y - p.y).toBeLessThan(0.06)
      })
      expect(down.at(-1).y).toBeCloseTo(0, 6)
    })
  })

  it('cannot cut across the corner the L leaves empty', () => {
    const { walk } = walkthrough('winder-left', 'n')
    // the stair is at (5, 5), 3.4 m square: the first flight is x 7.4-8.4, so x 5-7.4 beside it is empty and fenced
    const trail = walk({ x: 6, z: 8, y: 0 }, [{ x: 7.9, z: 8 }], { x: 0, y: 0 }, 0)
    expect(trail.at(-1).x).toBeLessThan(7.4 - 0.25)
    expect(trail.at(-1).y).toBe(0)
  })
})
