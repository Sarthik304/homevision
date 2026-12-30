import { describe, expect, it } from 'vitest'
import { stairBodyGeometry, stairRailGeometry, withMetreUVs } from './stairMeshes'
import { STAIR_RISER, STAIR_STEPS, stairRails, stairSteps } from './stairs'
import { STAIR_DETAIL } from './stairStyle'
import { STOREY_HEIGHT } from '../constants/levels'

const straight = { id: 's', x: 0, y: 0, width: 1, length: 4.5, direction: 'n' }
const SHAPES = [
  ['straight', straight],
  ['L', { ...straight, length: 2.4, turn: 'left' }],
  ['U', { ...straight, length: 2.4, turn: 'u-right', direction: 'e' }],
  ['spiral', { ...straight, turn: 'spiral-right' }],
  ['L with winders', { ...straight, length: 2.4, turn: 'winder-left' }],
  ['U with winders', { ...straight, length: 2.4, turn: 'half-winder-right', direction: 'e' }],
]
// (the points are held to about seven digits, so sizes are compared to a hundredth of a millimetre)
const TOLERANCE = 1e-5
const range = (geometry, axis) => {
  const values = Array.from({ length: geometry.attributes.position.count }, (_, i) => geometry.attributes.position[`get${axis.toUpperCase()}`](i))
  return { min: Math.min(...values), max: Math.max(...values) }
}

describe('the steps', () => {
  it('are solid blocks as ever when nothing is set: one box for each step', () => {
    const body = stairBodyGeometry(straight)
    expect(body.attributes.position.count).toBe(STAIR_STEPS * 24)
    expect(range(body, 'y').min).toBeCloseTo(0, 5)
    expect(range(body, 'y').max).toBeCloseTo(STOREY_HEIGHT, 5)
  })

  it('are the same with the usual steps written down as with none', () => {
    expect(stairBodyGeometry({ ...straight, risers: 'closed' }).attributes.position.count).toBe(stairBodyGeometry(straight).attributes.position.count)
  })

  it('are thin slabs when open, with a gap under each, and a beam under each long side', () => {
    const open = stairBodyGeometry({ ...straight, risers: 'open' })
    // one slab for each step (24 corners) and, for each of the two sides, a piece of beam under each step (24 corners)
    expect(open.attributes.position.count).toBe(STAIR_STEPS * 24 + 2 * STAIR_STEPS * 24)
    const top = range(open, 'y').max
    expect(top).toBeCloseTo(STOREY_HEIGHT, 5)
    expect(range(open, 'y').min).toBeGreaterThanOrEqual(-TOLERANCE)
  })

  it('has a slab as thin as asked: the top step is a 4 cm slab under its tread', () => {
    const open = stairBodyGeometry({ ...straight, risers: 'open' })
    const ys = new Set()
    for (let i = 0; i < open.attributes.position.count; i++) ys.add(Math.round(open.attributes.position.getY(i) * 1e4) / 1e4)
    // the first step's tread is one riser high and its underside is a slab's thickness below that
    expect(ys.has(Math.round(STAIR_RISER * 1e4) / 1e4)).toBe(true)
    expect(ys.has(Math.round((STAIR_RISER - STAIR_DETAIL.slab) * 1e4) / 1e4)).toBe(true)
  })

  SHAPES.forEach(([name, stair]) => {
    it(`stay between the floor and the floor above, ${name}, closed or open`, () => {
      ;['closed', 'open'].forEach((risers) => {
        const y = range(stairBodyGeometry({ ...stair, risers }), 'y')
        expect(y.min).toBeGreaterThanOrEqual(-TOLERANCE)
        expect(y.max).toBeLessThanOrEqual(STOREY_HEIGHT + TOLERANCE)
      })
    })
  })

  it('open: a landing is a thicker slab on four posts', () => {
    const closed = stairBodyGeometry({ ...SHAPES[1][1] })
    const open = stairBodyGeometry({ ...SHAPES[1][1], risers: 'open' })
    expect(open.attributes.position.count).toBeGreaterThan(closed.attributes.position.count) // posts and beams as well as slabs
    // the posts reach the floor: there is geometry at floor level beyond the beams' feet
    expect(range(open, 'y').min).toBeCloseTo(0, 5)
  })

  it('winders are a wedge each, solid to the floor when closed and a thin slab with the flights\' beams when open', () => {
    const winders = { ...straight, length: 2.4, turn: 'winder-left' }
    // 15 boxes of 24 corners in the flights, two triangular wedges of 18 and a four-sided one of 24 (a top, a bottom and a face on each side)
    expect(stairBodyGeometry(winders).attributes.position.count).toBe(15 * 24 + 2 * 18 + 24)
    const open = stairBodyGeometry({ ...winders, risers: 'open' })
    expect(open.attributes.position.count).toBe(15 * 24 + 2 * 18 + 24 + 2 * 15 * 24) // (a beam under each side of the flights' steps, none under the fan)
    const y = range(open, 'y')
    expect(y.max).toBeCloseTo(STOREY_HEIGHT, 5)
    expect(y.min).toBeGreaterThanOrEqual(-TOLERANCE)
    // the top winder's slab is a slab's thickness under its tread, at the tenth riser
    const heights = new Set()
    for (let i = 0; i < open.attributes.position.count; i++) heights.add(Math.round(open.attributes.position.getY(i) * 1e4) / 1e4)
    expect(heights.has(Math.round(10 * STAIR_RISER * 1e4) / 1e4)).toBe(true)
    expect(heights.has(Math.round((10 * STAIR_RISER - STAIR_DETAIL.slab) * 1e4) / 1e4)).toBe(true)
  })

  it('lay their texture out in metres, so a picture is the same size on every step', () => {
    const body = stairBodyGeometry(straight)
    const position = body.attributes.position
    const normal = body.attributes.normal
    const uv = body.attributes.uv
    let checkedTop = false
    for (let i = 0; i < position.count; i++) {
      if (normal.getY(i) > 0.9) {
        expect(uv.getX(i)).toBeCloseTo(position.getX(i), 6)
        expect(uv.getY(i)).toBeCloseTo(position.getZ(i), 6)
        checkedTop = true
      }
    }
    expect(checkedTop).toBe(true)
    expect(withMetreUVs(null)).toBeNull()
  })

  it('count one tread for each step the plan counts', () => {
    expect(stairSteps(straight)).toHaveLength(STAIR_STEPS)
  })
})

describe('the railing', () => {
  const lines = stairRails(straight)

  it('is thin bars when nothing is set: one box for each rail line, as ever', () => {
    const { bars, glass, wall } = stairRailGeometry(straight)
    expect(bars.attributes.position.count).toBe(lines.length * 24)
    expect(glass).toBeNull()
    expect(wall).toBeNull()
  })

  it('is nothing at all with none', () => {
    expect(stairRailGeometry({ ...straight, rail: 'none' })).toEqual({ bars: null, glass: null, wall: null })
  })

  it('is a panel for each rail line under a slim bar with glass', () => {
    const { bars, glass, wall } = stairRailGeometry({ ...straight, rail: 'glass' })
    expect(glass.attributes.position.count).toBe(lines.length * 4)
    expect(bars.attributes.position.count).toBe(lines.length * 24)
    expect(wall).toBeNull()
    // the panel hangs from the rail line down 0.9 m
    const y = range(glass, 'y')
    expect(y.max - y.min).toBeGreaterThan(STAIR_DETAIL.wallHeight)
    // each panel is flat: a stair going north has its two rails along z, so the four corners of a panel share an x
    const x = glass.attributes.position
    for (let panel = 0; panel < lines.length; panel++) {
      for (let corner = 1; corner < 4; corner++) expect(x.getX(panel * 4 + corner)).toBeCloseTo(x.getX(panel * 4), 6)
    }
  })

  it('is a wall 6 cm thick and 90 cm high along each rail line with solid', () => {
    const { bars, glass, wall } = stairRailGeometry({ ...straight, rail: 'solid' })
    expect(bars).toBeNull()
    expect(glass).toBeNull()
    expect(wall.attributes.position.count).toBe(lines.length * 24)
    const x = range(wall, 'x')
    // two walls on a stair going north, each 6 cm across: the whole thing spans the stair's width (rails are inset by half the wall's thickness)
    expect(x.max - x.min).toBeCloseTo(1, 5)
    // the first rail line's wall at the foot: from the rail down 0.9 m
    const first = lines[0]
    const y = range(wall, 'y')
    expect(y.max).toBeCloseTo(Math.max(...lines.flatMap((l) => [l.ay, l.by])), 5)
    expect(y.min).toBeCloseTo(Math.min(...lines.flatMap((l) => [l.ay, l.by])) - STAIR_DETAIL.wallHeight, 5)
    expect(first).toBeTruthy()
  })

  it('follows every shape, and nothing is below the floor', () => {
    SHAPES.forEach(([, stair]) => {
      ;['bar', 'glass', 'solid'].forEach((rail) => {
        const parts = stairRailGeometry({ ...stair, rail })
        const present = Object.values(parts).filter(Boolean)
        expect(present.length).toBeGreaterThan(0)
        present.forEach((geometry) => expect(range(geometry, 'y').min).toBeGreaterThanOrEqual(-TOLERANCE))
      })
    })
  })
})
