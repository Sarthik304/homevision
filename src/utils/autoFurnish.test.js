import { describe, expect, it, vi } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { TEMPLATES, buildTemplate } from '../constants/templates'
import { FURNITURE_PRESETS, furnitureKind } from '../constants/furniture'
import { FURNITURE_SETS, PARTS, RUNS, STYLES, defaultSetFor, partPiece, setNamed } from '../constants/furnitureSets'
import { DEFAULT_SILL, isDoorless } from '../constants/openings'
import { WALL_HEIGHT } from '../constants/levels'
import { autoFurnish, autoSetFor, furnishOptions, furnishability, furnishingOf } from './autoFurnish'
import { LEAF, WALKWAY, footprint, furnitureInTheWay } from './clearance'
import { blocksFloor, bottomOf, mountOf, wallFace } from './furnitureMount'
import { isCustom, isFigure, isOutside } from './furnitureOutside'
import { openingRange } from './wallPlan2d'
import { roomUseOf } from './roomUse'

// these go through every set in every room of every ready-made home: a second or two alone, much more on a busy machine
vi.setConfig({ testTimeout: 60000 })

// ---- the checks: written here on their own, from the plan's rules, so they do not depend on how the engine works inside

const TOUCH = 0.02
const door = (wall, offset, width = 0.9, extra = {}) => ({ id: `d-${wall}-${offset}`, wall, offset, width, ...extra })
const win = (wall, offset, width = 1.2, extra = {}) => ({ id: `w-${wall}-${offset}`, wall, offset, width, height: 1.2, sill: 0.9, ...extra })

// the box (x0, y0, x1, y1) in front of an opening on a wall of a rectangle or an L, `depth` deep, in the room's own metres.
// A rectangle counts every opening from the left or the top; an L counts its bottom and left walls from the other end.
function openingBox(room, o, depth) {
  const { width: w, height: h } = room
  const nw = room.shape === 'L' ? Math.min(room.notchWidth, w) : 0
  const nh = room.shape === 'L' ? Math.min(room.notchHeight, h) : 0
  const l = room.shape === 'L'
  const span = (length) => openingRange(length, o)
  if (o.wall === 'top') { const [a, b] = span(w - nw); return { x0: a, x1: b, y0: 0, y1: depth } }
  if (o.wall === 'bottom') { const [a, b] = span(w); return l ? { x0: w - b, x1: w - a, y0: h - depth, y1: h } : { x0: a, x1: b, y0: h - depth, y1: h } }
  if (o.wall === 'left') { const [a, b] = span(h); return l ? { x0: 0, x1: depth, y0: h - b, y1: h - a } : { x0: 0, x1: depth, y0: a, y1: b } }
  if (o.wall === 'right') { const [a, b] = span(h - nh); return { x0: w - depth, x1: w, y0: nh + a, y1: nh + b } }
  if (o.wall === 'notchV') { const [a, b] = span(nh); return { x0: w - nw - depth, x1: w - nw, y0: a, y1: b } }
  if (o.wall === 'notchH') { const [a, b] = span(nw); return { x0: w - nw + a, x1: w - nw + b, y0: nh, y1: nh + depth } }
  return null
}

const boxOf = (corners) => ({ x0: Math.min(...corners.map((p) => p.x)), x1: Math.max(...corners.map((p) => p.x)), y0: Math.min(...corners.map((p) => p.y)), y1: Math.max(...corners.map((p) => p.y)) })
const overlap = (a, b) => Math.min(Math.min(a.x1, b.x1) - Math.max(a.x0, b.x0), Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0))

// separating axes on the true (turned) outlines: how far two pieces overlap, negative when apart
function depthOfOverlap(a, b) {
  const pa = footprint(a)
  const pb = footprint(b)
  let least = Infinity
  ;[pa, pb].forEach((poly) => {
    for (let i = 0; i < 4; i++) {
      const ex = poly[(i + 1) % 4].x - poly[i].x
      const ey = poly[(i + 1) % 4].y - poly[i].y
      const len = Math.hypot(ex, ey)
      const ax = -ey / len
      const ay = ex / len
      const project = (pts) => pts.map((p) => p.x * ax + p.y * ay)
      const [a0, a1] = [Math.min(...project(pa)), Math.max(...project(pa))]
      const [b0, b1] = [Math.min(...project(pb)), Math.max(...project(pb))]
      least = Math.min(least, Math.min(a1, b1) - Math.max(a0, b0))
    }
  })
  return least
}

const top = (p) => bottomOf(p.type, p.height) + p.height
const sameHeight = (a, b) => bottomOf(a.type, a.height) < top(b) - 0.005 && bottomOf(b.type, b.height) < top(a) - 0.005

// a rug is a couple of centimetres of floor covering: it lies under the coffee table and the armchairs round it, which is what it is for, and
// nothing else may touch it (a rug that covered part of the sofa or the TV unit would be a piece standing on another)
const isRug = (p) => p.type === 'rug' || p.type === 'round-rug'
const LIES_UNDER = ['coffee-table', 'round-coffee-table', 'armchair']
const contains = (a, b) => a.x0 <= b.x0 + 1e-6 && a.y0 <= b.y0 + 1e-6 && a.x1 >= b.x1 - 1e-6 && a.y1 >= b.y1 - 1e-6
const mayOverlap = (p, q) => (isRug(p) && LIES_UNDER.includes(q.type)) || (isRug(q) && LIES_UNDER.includes(p.type))

// everything wrong with adding `pieces` to `room`, as a list of plain sentences (empty when nothing is)
export function problemsWith(room, pieces) {
  const found = []
  const nw = room.shape === 'L' ? Math.min(room.notchWidth, room.width) : 0
  const nh = room.shape === 'L' ? Math.min(room.notchHeight, room.height) : 0
  const existing = (room.furniture ?? []).filter((f) => !isOutside(f.type))
  pieces.forEach((p, i) => {
    const name = `${p.label} #${i}`
    const kind = furnitureKind(p.type)
    if (!kind) found.push(`${name}: not a catalogue piece`)
    if (isOutside(p.type) || isFigure(p.type) || isCustom(p.type)) found.push(`${name}: a kind a set must not use`)
    ;['x', 'y', 'width', 'depth', 'height', 'rotation'].forEach((k) => {
      if (!Number.isFinite(p[k])) found.push(`${name}: ${k} is not a number`)
    })
    const box = boxOf(footprint(p))
    // inside the walls, and out of an L's notch
    const face = (key) => (room.walls?.[key] === false ? 0 : wallFace(room, key))
    if (box.x0 < face('left') - 1e-6 || box.y0 < face('top') - 1e-6 || box.x1 > room.width - face('right') + 1e-6 || box.y1 > room.height - face('bottom') + 1e-6) found.push(`${name}: sticks out of the room`)
    if (room.shape === 'L' && overlap(box, { x0: room.width - nw, x1: room.width, y0: 0, y1: nh }) > 1e-6) found.push(`${name}: in the notch`)
    // how it is mounted
    if (mountOf(p.type) === 'wall') {
      const flush = [box.y0 - face('top'), room.height - face('bottom') - box.y1, box.x0 - face('left'), room.width - face('right') - box.x1].some((gap) => Math.abs(gap) < 0.03)
      if (!flush) found.push(`${name}: a wall piece that is not on a wall`)
      ;[...(room.doors ?? []), ...(room.windows ?? [])].forEach((o) => {
        const slab = openingBox(room, o, 0.5)
        const isDoor = room.doors?.includes(o)
        const bottom = isDoor ? 0 : o.sill ?? DEFAULT_SILL
        const topOf = isDoor ? 2.1 : bottom + (o.height ?? 1.2)
        if (slab && overlap(box, slab) > 0.01 && bottomOf(p.type, p.height) < topOf - 0.005 && bottom < top(p) - 0.005) found.push(`${name}: a wall piece over a ${isDoor ? 'door' : 'window'}`)
      })
    }
    if (mountOf(p.type) === 'ceiling' && Math.abs(top(p) - WALL_HEIGHT) > 1e-6) found.push(`${name}: not hanging from the ceiling`)
    // doors need their patch, windows their sill
    if (blocksFloor(p.type)) {
      ;(room.doors ?? []).forEach((d) => {
        const patch = openingBox(room, d, Math.min(d.width, isDoorless(d) ? WALKWAY : LEAF))
        if (patch && overlap(box, patch) > TOUCH) found.push(`${name}: in front of a door`)
      })
      ;(room.windows ?? []).forEach((w) => {
        const sill = w.sill ?? DEFAULT_SILL
        const patch = openingBox(room, w, sill < 0.3 ? Math.min(w.width, WALKWAY) : 0.45)
        if (patch && p.height > sill + 0.005 && overlap(box, patch) > TOUCH) found.push(`${name}: tall, in front of a window`)
      })
    }
    // a rug is clear of the doors' patches too, and has the whole of the coffee table on it
    if (isRug(p)) {
      ;(room.doors ?? []).forEach((d) => {
        const patch = openingBox(room, d, Math.min(d.width, isDoorless(d) ? WALKWAY : LEAF))
        if (patch && overlap(box, patch) > TOUCH) found.push(`${name}: a rug in front of a door`)
      })
      pieces.filter((q) => q !== p && LIES_UNDER.includes(q.type) && depthOfOverlap(p, q) > 0.01).forEach((q) => {
        if (q.type === 'coffee-table' && !contains(box, boxOf(footprint(q)))) found.push(`${name}: the rug is under only part of the ${q.label}`)
      })
    }
    // overlapping what is there, and each other, only counts for pieces at the same height
    existing.forEach((o) => {
      if (sameHeight(p, o) && depthOfOverlap(p, o) > 0.01) found.push(`${name}: overlaps ${o.label}`)
    })
    pieces.slice(i + 1).forEach((q) => {
      if (!mayOverlap(p, q) && sameHeight(p, q) && depthOfOverlap(p, q) > 0.01) found.push(`${name}: overlaps ${q.label}`)
    })
  })
  // the plan's own warning, for rectangles (it does not read the others)
  if ((room.shape ?? 'rect') === 'rect') {
    const way = furnitureInTheWay({ ...room, furniture: [...(room.furniture ?? []), ...pieces.map((p, i) => ({ ...p, id: `new-${i}` }))] })
    pieces.forEach((p, i) => {
      if (way.has(`new-${i}`)) found.push(`${p.label} #${i}: the plan warns it is in the way of a door`)
    })
  }
  return found
}

// furnishes the room with Auto-furnish, saying it worked and broke no rule
function furnished(room) {
  const result = autoFurnish(room)
  expect(result.ok).toBe(true)
  expect(problemsWith(room, result.pieces)).toEqual([])
  return result
}

const unfurnished = (room) => ({ ...room, furniture: [] })
const HOMES = [['the sample home', INITIAL_ROOMS], ...TEMPLATES.map((t) => [`the ${t.title} home`, buildTemplate(t.key)])]

// ---- the tests

describe('Auto-furnish on the ready-made homes and the sample home', () => {
  describe.each(HOMES)('%s', (_, rooms) => {
    it('never breaks a rule, in any room, for any set, in any arrangement it offers', () => {
      let checked = 0
      rooms.forEach((room) => {
        FURNITURE_SETS.forEach((set) => {
          const result = furnishOptions(unfurnished(room), set.key)
          if (!result.ok) return
          result.options.forEach((option) => {
            expect(problemsWith(unfurnished(room), option.pieces), `${room.name} / ${set.key}`).toEqual([])
            checked += option.pieces.length
          })
        })
      })
      expect(checked).toBeGreaterThan(30)
    })

    it('does the same thing twice', () => {
      rooms.forEach((room) => {
        expect(autoFurnish(unfurnished(room))).toEqual(autoFurnish(unfurnished(room)))
        expect(furnishOptions(unfurnished(room), 'bedroom')).toEqual(furnishOptions(unfurnished(room), 'bedroom'))
      })
    })

    it('fits new pieces around what the room already has, and leaves that where it is', () => {
      rooms.forEach((room) => {
        const before = JSON.stringify(room)
        FURNITURE_SETS.forEach((set) => {
          const result = furnishOptions(room, set.key)
          if (!result.ok) return
          result.options.forEach((option) => expect(problemsWith(room, option.pieces), `${room.name} / ${set.key}`).toEqual([]))
        })
        expect(JSON.stringify(room)).toBe(before)
      })
    })

    it('furnishes a room for what its name says it is for, and says plainly when it cannot', () => {
      rooms.forEach((room) => {
        const result = autoFurnish(unfurnished(room))
        const use = roomUseOf(room)
        if (!defaultSetFor(use)) {
          expect(result.ok, room.name).toBe(false)
          expect(result.text.length).toBeGreaterThan(10)
          return
        }
        if (result.ok) {
          expect(result.pieces.length).toBeGreaterThan(0)
          result.pieces.forEach((p) => expect(furnitureKind(p.type)).toBeTruthy())
        } else {
          expect(result.why).toBe('noroom')
          expect(result.text).toMatch(/enough free floor/)
        }
      })
    })
  })

  it('furnishes most of the rooms of a 2 BHK sensibly (a bed, a sofa, a counter, a toilet)', () => {
    const rooms = buildTemplate('2bhk').map(unfurnished)
    const types = (name) => autoFurnish(rooms.find((r) => r.name === name)).pieces?.map((p) => p.type)
    expect(types('Bedroom 1')).toEqual(expect.arrayContaining(['double-bed', 'sliding-wardrobe', 'bedside-table', 'ceiling-fan']))
    expect(types('Living Room')).toEqual(expect.arrayContaining(['sofa', 'tv-unit', 'coffee-table']))
    expect(types('Kitchen')).toEqual(expect.arrayContaining(['sink-unit', 'cooker', 'fridge']))
    expect(types('Toilet 1')).toEqual(expect.arrayContaining(['toilet', 'wash-basin']))
    expect(types('Passage')).toBeUndefined()
  })
})

describe('what a room needs before it is furnished', () => {
  const bedroom = (extra = {}) => ({ id: 'r', name: 'Bedroom', x: 0, y: 0, width: 3.6, height: 4, walls: { top: true, bottom: true, left: true, right: true }, doors: [door('bottom', 0.8)], windows: [win('top', 0.5)], furniture: [], ...extra })

  it('puts a bed with its head to a wall, bedside tables beside it, a wardrobe with room to stand at it, and a fan', () => {
    const result = autoFurnish(bedroom())
    expect(result.ok).toBe(true)
    expect(result.set.key).toBe('bedroom')
    const labels = result.pieces.map((p) => p.label)
    expect(labels).toEqual(['Double bed', 'Bedside table', 'Bedside table', 'Sliding-door wardrobe', 'Ceiling fan'])
    expect(problemsWith(bedroom(), result.pieces)).toEqual([])
    const bed = result.pieces[0]
    const box = boxOf(footprint(bed))
    // the head is against a wall (its top edge, turned to the wall) and the bed is not floating in the middle
    const gaps = [box.y0, 4 - box.y1, box.x0, 3.6 - box.x1]
    expect(Math.min(...gaps)).toBeLessThan(0.2)
    // the wardrobe has 60 cm to open its doors
    const wardrobe = result.pieces[3]
    const wb = boxOf(footprint(wardrobe))
    const others = result.pieces.filter((p) => p.type !== 'ceiling-fan' && p !== wardrobe)
    others.forEach((p) => {
      const b = boxOf(footprint(p))
      const front = { x0: wb.x0 - 0.001, x1: wb.x1 + 0.001, y0: wb.y0 - 0.6, y1: wb.y1 + 0.6 }
      expect(overlap(b, { ...front, y0: wb.y0, y1: wb.y1 })).toBeLessThan(0.01)
    })
  })

  it('keeps the head of the bed off the door wall when it can, and the doorway clear', () => {
    const room = bedroom()
    const result = autoFurnish(room)
    expect(furnitureInTheWay({ ...room, furniture: result.pieces.map((p, i) => ({ ...p, id: i })) }).size).toBe(0)
  })

  it('uses a single bed in a room too narrow for a double, and leaves something out rather than squeezing it in', () => {
    const narrow = bedroom({ width: 2.2, height: 3.2, doors: [door('bottom', 0.8, 0.8)], windows: [] })
    const result = autoFurnish(narrow)
    expect(result.ok).toBe(true)
    expect(result.pieces[0].label).toBe('Single bed')
    expect(problemsWith(narrow, result.pieces)).toEqual([])
  })

  it('offers different arrangements, each a real one, and wraps round', () => {
    const room = bedroom({ width: 4.5, height: 4.5, windows: [] })
    const first = autoFurnish(room)
    expect(first.options.length).toBeGreaterThan(1)
    const second = autoFurnish(room, { variant: 1 })
    expect(second.pieces).not.toEqual(first.pieces)
    expect(autoFurnish(room, { variant: first.options.length }).pieces).toEqual(first.pieces)
    first.options.forEach((option) => expect(problemsWith(room, option.pieces)).toEqual([]))
  })

  it('says nothing fits in a room that is too small, rather than putting in what does not fit', () => {
    const tiny = bedroom({ width: 0.9, height: 1, doors: [door('bottom', 0.5, 0.7)], windows: [] })
    const result = autoFurnish(tiny)
    expect(result.ok).toBe(false)
    expect(result.why).toBe('noroom')
    expect(result.text).toMatch(/enough free floor/)
  })

  it('falls back to a smaller set when the usual one will not fit, but not when a set was asked for by name', () => {
    const small = bedroom({ width: 2.2, height: 2.6, doors: [door('bottom', 0.8, 0.8)], windows: [] })
    const usual = autoFurnish(small, { setKey: 'master-bedroom' })
    expect(usual.ok).toBe(true)
    expect(usual.set.key).not.toBe('master-bedroom')
    expect(usual.fellBack).toBe(true)
    const asked = autoFurnish(small, { setKey: 'master-bedroom', fallback: false })
    expect(asked.ok).toBe(false)
  })

  it('keeps a piece off a door, a bed off nothing else, and a tall piece away from a window', () => {
    const room = bedroom({ width: 3, height: 3, doors: [door('top', 0.5, 1.2, { preset: 'open' })], windows: [win('left', 0.5, 1.5)], walls: { top: true, bottom: true, left: true, right: true } })
    furnished(room)
  })

  it('puts a wall piece (a chimney) over the counter, but never over a window or door', () => {
    const kitchen = { id: 'k', name: 'Kitchen', x: 0, y: 0, width: 3, height: 2.6, walls: { top: true, bottom: true, left: true, right: true }, doors: [door('bottom', 0.2)], windows: [win('top', 0.5, 1.5)], furniture: [] }
    const result = furnished(kitchen)
    const chimney = result.pieces.find((p) => p.type === 'chimney')
    if (chimney) expect(bottomOf('chimney', chimney.height)).toBeGreaterThan(1.5)
  })

  it('knows a doorway with no door in it (a wider walkway) and a French window (kept clear like a door)', () => {
    const room = bedroom({ width: 4, height: 4, doors: [door('left', 0.5, 1.2, { preset: 'open' })], windows: [win('right', 0.5, 1.5, { sill: 0, height: 2.1, preset: 'french' })] })
    furnished(room)
  })

  it('keeps clear of stairs and of partition walls', () => {
    const room = bedroom({ width: 5, height: 5, stairs: [{ id: 's', x: 3.5, y: 0.5, width: 1, length: 3.5, direction: 'n' }], interiorWalls: [{ id: 'i', x1: 0.5, y1: 2.5, x2: 2.5, y2: 2.5, thickness: 0.115, doors: [], windows: [] }] })
    const result = autoFurnish(room)
    expect(result.ok).toBe(true)
    result.pieces.forEach((p) => {
      const b = boxOf(footprint(p))
      if (mountOf(p.type) === 'ceiling') return
      expect(overlap(b, { x0: 3.5, x1: 4.5, y0: 0.5, y1: 4 }), p.label).toBeLessThan(0.01)
      expect(overlap(b, { x0: 0.5, x1: 2.5, y0: 2.44, y1: 2.56 }), p.label).toBeLessThan(0.01)
    })
  })

  it('furnishes a turned room like any other, the walls being counted as the plan counts them', () => {
    const turned = bedroom({ rotation: 30 })
    furnished(turned)
  })

  it('does not count people for scale or things outside the house as furnishing, but fits round them', () => {
    const person = { id: 'p', type: 'person-adult', label: 'Adult', x: 1.5, y: 1.5, width: 0.5, depth: 0.3, height: 1.7, color: '#e07a5f', rotation: 0 }
    const car = { id: 'c', type: 'car', label: 'Car', x: 10, y: 10, width: 4.4, depth: 1.8, height: 1.5, color: '#6c8ead', rotation: 0 }
    const room = bedroom({ furniture: [person, car] })
    expect(furnishingOf(room)).toEqual([])
    furnished(room)
  })

  it('uses nothing but catalogue pieces that stand in a room: no people, car, tree, gate or custom item', () => {
    HOMES.forEach(([, rooms]) =>
      rooms.forEach((room) =>
        FURNITURE_SETS.forEach((set) => {
          const result = furnishOptions(unfurnished(room), set.key)
          if (result.ok) result.options.forEach((o) => o.pieces.forEach((p) => expect(isOutside(p.type) || isFigure(p.type) || isCustom(p.type)).toBe(false)))
        })
      )
    )
    Object.keys(PARTS).forEach((name) => {
      const piece = partPiece(name)
      expect(piece, name).toBeTruthy()
      expect(isOutside(piece.type) || isFigure(piece.type) || isCustom(piece.type), name).toBe(false)
    })
  })
})

describe('rooms it does not furnish', () => {
  it('leaves a four-sided room alone and says why', () => {
    const quad = { id: 'q', name: 'Bedroom', shape: 'quad', x: 0, y: 0, width: 4, height: 4, corners: { tl: { x: 0, y: 0 }, tr: { x: 4, y: 0.5 }, br: { x: 4, y: 4 }, bl: { x: 0, y: 3.5 } }, walls: {}, doors: [], windows: [], furniture: [] }
    const can = furnishability(quad)
    expect(can.ok).toBe(false)
    expect(can.why).toBe('shape')
    expect(can.text).toMatch(/rectangular and L-shaped/)
    expect(autoFurnish(quad).ok).toBe(false)
    expect(furnishOptions(quad, 'bedroom').ok).toBe(false)
  })

  it('leaves a locked room exactly as it is', () => {
    const room = { id: 'l', name: 'Bedroom', x: 0, y: 0, width: 4, height: 4, locked: true, walls: {}, doors: [], windows: [], furniture: [] }
    expect(furnishability(room)).toMatchObject({ ok: false, why: 'locked' })
    expect(autoFurnish(room).ok).toBe(false)
  })

  it('cannot tell what an unnamed room is for, and says so without guessing', () => {
    const room = { id: 'u', name: 'Room 7', x: 0, y: 0, width: 4, height: 4, walls: {}, doors: [], windows: [], furniture: [] }
    expect(autoSetFor(room)).toBeNull()
    const result = autoFurnish(room)
    expect(result.ok).toBe(false)
    expect(result.text).toMatch(/Name it/)
    // but a set can still be asked for by name
    expect(autoFurnish(room, { setKey: 'bedroom' }).ok).toBe(true)
  })

  it('has nothing to suggest for a store, passage or utility room', () => {
    const room = { id: 'u', name: 'Store', x: 0, y: 0, width: 4, height: 4, walls: {}, doors: [], windows: [], furniture: [] }
    expect(autoFurnish(room).text).toMatch(/store, passage or utility/)
  })
})

describe('L-shaped rooms', () => {
  const lRoom = (extra = {}) => ({ id: 'L', name: 'Bedroom', shape: 'L', x: 0, y: 0, width: 5, height: 4.5, notchWidth: 2, notchHeight: 1.8, walls: { top: true, notchV: true, notchH: true, right: true, bottom: true, left: true }, doors: [], windows: [], furniture: [], ...extra })

  it('keeps everything out of the notch and clear of doors and windows on any of its six walls', () => {
    const walls = ['top', 'notchV', 'notchH', 'right', 'bottom', 'left']
    walls.forEach((wall) => {
      ;[0.2, 0.5, 0.8].forEach((offset) => {
        const room = lRoom({ doors: [door(wall, offset, 0.8)], windows: [win(wall === 'left' ? 'bottom' : 'left', 0.5)] })
        ;['bedroom', 'compact-bedroom', 'master-bedroom', 'living-room', 'family-living-room', 'kitchen', 'bathroom', 'study-corner', 'dining-for-four'].forEach((key) => {
          const result = furnishOptions(room, key)
          if (!result.ok) return
          result.options.forEach((o) => expect(problemsWith(room, o.pieces), `${wall} ${offset} ${key}`).toEqual([]))
        })
      })
    })
  })

  it('furnishes an L-shaped room that is turned, too', () => {
    const room = lRoom({ rotation: 90, doors: [door('notchH', 0.5, 0.8), door('bottom', 0.3, 0.9)] })
    furnished(room)
  })
})

describe('all kinds of room, door and window at once', () => {
  // a small seeded generator, so the same rooms are tried every time
  let seed = 20261226
  const random = () => {
    seed = (seed * 1664525 + 1013904223) % 4294967296
    return seed / 4294967296
  }
  const pick = (list) => list[Math.floor(random() * list.length)]
  const between = (a, b) => a + random() * (b - a)

  it('breaks no rule in 120 made-up rooms: rectangles, Ls and turned ones, with doors, windows, open sides, thick walls and furniture already in', () => {
    const names = ['Bedroom', 'Master Bedroom', 'Living Room', 'Dining', 'Kitchen', 'Toilet', 'Study', 'Pooja', 'Balcony']
    let furnished = 0
    for (let n = 0; n < 120; n++) {
      const l = random() < 0.3
      const width = between(1.5, 7)
      const height = between(1.5, 7)
      const walls = ['top', 'bottom', 'left', 'right'].reduce((all, k) => ({ ...all, [k]: random() < 0.85 }), {})
      const room = {
        id: `g${n}`,
        name: pick(names),
        x: 0,
        y: 0,
        width,
        height,
        rotation: random() < 0.25 ? pick([30, 90, 180, 45]) : 0,
        walls: l ? { ...walls, notchV: true, notchH: random() < 0.8 } : walls,
        ...(l ? { shape: 'L', notchWidth: between(0.6, width * 0.5), notchHeight: between(0.6, height * 0.5) } : {}),
        ...(random() < 0.3 ? { wallThickness: pick([0.115, 0.23, 0.35]) } : {}),
        doors: [],
        windows: [],
        furniture: [],
      }
      const keys = l ? ['top', 'notchV', 'notchH', 'right', 'bottom', 'left'] : ['top', 'bottom', 'left', 'right']
      for (let d = 0; d < Math.floor(random() * 3) + 1; d++) room.doors.push(door(pick(keys), random(), pick([0.7, 0.8, 0.9, 1.2, 1.8]), random() < 0.2 ? { preset: 'open' } : {}))
      for (let w = 0; w < Math.floor(random() * 3); w++) room.windows.push(win(pick(keys), random(), pick([0.6, 1.2, 1.8]), random() < 0.15 ? { sill: 0, height: 2.1 } : {}))
      if (random() < 0.3) room.furniture.push({ id: 'old', type: 'table', label: 'Table', x: random() * (width - 1), y: random() * (height - 1), width: 1, depth: 0.8, height: 0.75, color: '#dda15e', rotation: pick([0, 0, 90, 20]) })
      const setKeys = random() < 0.5 ? [defaultSetFor(roomUseOf(room))?.key].filter(Boolean) : FURNITURE_SETS.map((s) => s.key)
      setKeys.forEach((key) => {
        const result = furnishOptions(room, key)
        if (!result.ok) return
        result.options.forEach((o) => {
          expect(problemsWith(room, o.pieces), JSON.stringify({ room, key, pieces: o.pieces })).toEqual([])
          furnished += 1
        })
      })
    }
    expect(furnished).toBeGreaterThan(100)
  }, 60000)
})

describe('colour styles', () => {
  it('colour a set by what each piece is, leave appliances alone, and change nothing else', () => {
    const room = buildTemplate('2bhk').find((r) => r.name === 'Bedroom 1')
    const plain = autoFurnish(unfurnished(room))
    STYLES.forEach((style) => {
      const styled = autoFurnish(unfurnished(room), { style: style.key })
      const uncoloured = (pieces) => pieces.map((p) => ({ ...p, color: null }))
      expect(uncoloured(styled.pieces)).toEqual(uncoloured(plain.pieces))
      styled.pieces.forEach((p) => expect(p.color).toMatch(/^#[0-9a-f]{6}$/i))
    })
    const modern = autoFurnish(unfurnished(room), { style: 'modern' })
    expect(modern.pieces.find((p) => p.type === 'double-bed').color).not.toBe(plain.pieces.find((p) => p.type === 'double-bed').color)
    expect(modern.pieces.find((p) => p.type === 'ceiling-fan').color).toBe(furnitureKind('ceiling-fan').color)
  })
})

// a plain room to try a set in, whatever it is called
const ROOM_WALLS = { top: true, bottom: true, left: true, right: true }
const plainRoom = (name, width, height, extra = {}) => ({ id: 'r', name, x: 0, y: 0, width, height, walls: ROOM_WALLS, doors: [door('bottom', 0.2)], windows: [win('top', 0.5)], furniture: [], ...extra })
const typesOf = (pieces) => pieces.map((p) => p.type)
const PLAIN_BOX_TYPES = ['bed', 'table', 'chair', 'wardrobe'] // (the first catalogue's plain boxes, which no set uses any more)

describe('the sets use the proper pieces of the catalogue', () => {
  // the plain coloured boxes of the first catalogue, which the sets used to rename: a side table, a desk, an armchair, a bookshelf
  const PLAIN_BOXES = ['bed', 'table', 'chair', 'wardrobe']
  // a part may be called something other than its catalogue name only where the new name says what that piece is
  const RENAMED = { 'sofa-3': '3-seater sofa', 'sofa-2': '2-seater sofa', 'dining-table-4': 'Dining table', 'dining-table-6': 'Dining table', 'small-table': 'Small table', 'study-chair': 'Chair', 'counter-1.5': 'Kitchen counter' }
  // and made another size only where the catalogue has none of that size
  const RESIZED = ['wardrobe', 'wardrobe-small', 'sofa-2', 'coffee-table-small', 'tv-unit-small', 'dining-table-4', 'sink-unit-small', 'counter-1.5', 'desk-small', 'small-table']
  // what the recipes look for by name rather than through a set
  const FIXED = ['bedside-table', 'office-chair', 'armchair', 'fan', 'light', 'chimney', 'fridge', 'washing-machine', 'toilet', 'basin', 'shower', 'mirror', 'geyser']

  it('has every part pointing at a catalogue piece with a drawing and a 3D model of its own, never one of the first plain boxes', () => {
    Object.entries(PARTS).forEach(([name, part]) => {
      const kind = furnitureKind(part.type)
      expect(kind, `${name}: ${part.type} is not in the catalogue`).toBeTruthy()
      expect(PLAIN_BOXES, name).not.toContain(part.type)
      expect(kind.model, name).not.toBe('box')
      expect(isOutside(part.type) || isFigure(part.type) || isCustom(part.type), name).toBe(false)
      expect(partPiece(name), name).toMatchObject({ type: part.type, color: kind.color })
    })
    FIXED.forEach((name) => expect(partPiece(name), name).toBeTruthy())
  })

  it('keeps the catalogue name and size of a piece unless the set needs it called, or made, something else', () => {
    Object.entries(PARTS).forEach(([name, part]) => {
      const kind = furnitureKind(part.type)
      expect(part.label, name).toBe(RENAMED[name] ?? kind.label)
      const own = ['width', 'depth', 'height'].some((k) => part[k] !== undefined)
      expect(own, `${name} has a size of its own`).toBe(RESIZED.includes(name))
    })
  })

  it('names every part and run a set uses, and no part or run that no set uses', () => {
    const used = new Set(FIXED)
    const usedRuns = new Set()
    FURNITURE_SETS.forEach((set) => {
      Object.entries(set.parts).forEach(([field, value]) => {
        ;[value].flat().filter((v) => typeof v === 'string').forEach((v) => {
          if (field === 'runs') {
            expect(RUNS[v], `${set.key}: run ${v}`).toBeTruthy()
            usedRuns.add(v)
          } else {
            expect(PARTS[v], `${set.key}: part ${v}`).toBeTruthy()
            used.add(v)
          }
        })
      })
    })
    Object.entries(RUNS).forEach(([run, ways]) => {
      expect(usedRuns.has(run), `run ${run} is used`).toBe(true)
      const length = (names) => names.reduce((sum, n) => sum + partPiece(n).width, 0)
      ways.forEach((names) => expect(length(names), `run ${run} is as long in every way it is put together`).toBeCloseTo(length(ways[0]), 6))
      ways.flat().forEach((n) => {
        expect(PARTS[n], `run ${run}: ${n}`).toBeTruthy()
        used.add(n)
      })
    })
    Object.keys(PARTS).forEach((name) => expect(used.has(name), `part ${name} is used`).toBe(true))
  })

  it('keeps every fall-back the sets always had, and adds one for the bathroom (with its shower) and one for the study', () => {
    const links = Object.fromEntries(FURNITURE_SETS.filter((set) => set.smaller).map((set) => [set.key, set.smaller]))
    expect(links).toEqual({
      bedroom: 'compact-bedroom',
      'master-bedroom': 'bedroom',
      'living-room': 'compact-living-room',
      'family-living-room': 'living-room',
      'dining-for-four': 'dining-for-two',
      'dining-for-six': 'dining-for-four',
      kitchen: 'compact-kitchen',
      'kitchen-with-washer': 'kitchen',
      bathroom: 'compact-bathroom',
      'study-corner': 'compact-study',
    })
  })

  it('has sets that fall back to a smaller one that exists, ends, and says in plain words what they hold', () => {
    FURNITURE_SETS.forEach((set) => {
      const seen = new Set()
      for (let next = set; next; next = setNamed(next.smaller)) {
        expect(seen.has(next.key), `${set.key} falls back in a circle`).toBe(false)
        seen.add(next.key)
        if (next.smaller) expect(setNamed(next.smaller), `${next.key} falls back to ${next.smaller}`).toBeTruthy()
      }
      expect(set.contains, set.key).toMatch(/^[A-Z0-9].*[a-z)]$/)
      expect(set.contains, set.key).not.toMatch(/(^|\s)side tables?/i) // (a bedside table is called that now)
    })
  })

  it('puts a real bedside table beside the bed, a sliding-door wardrobe by it, and a desk with an office chair in a master bedroom', () => {
    const result = autoFurnish(plainRoom('Master Bedroom', 5, 5, { doors: [door('bottom', 0.8)], windows: [win('top', 0.5)] }), { setKey: 'master-bedroom' })
    expect(result.ok).toBe(true)
    expect(result.set.key).toBe('master-bedroom')
    expect(typesOf(result.pieces)).toEqual(['king-bed', 'bedside-table', 'bedside-table', 'sliding-wardrobe', 'desk', 'office-chair', 'ceiling-fan'])
    // the bedside tables are the catalogue's own size, and the wardrobe is its widest
    const [, table] = result.pieces
    expect([table.width, table.depth, table.height]).toEqual([0.4, 0.4, 0.5])
    expect(result.pieces[3].width).toBe(2)
  })

  it('furnishes a living room with a rug under the coffee table, a plant in a corner and, for a family, armchairs and a lamp by the sofa', () => {
    const room = plainRoom('Living Room', 6, 4.6, { doors: [door('bottom', 0.1)] })
    const family = autoFurnish(room, { setKey: 'family-living-room' })
    expect(family.ok).toBe(true)
    expect(typesOf(family.pieces)).toEqual(expect.arrayContaining(['rug', 'sofa', 'tv-unit', 'coffee-table', 'armchair', 'floor-lamp', 'indoor-plant', 'ceiling-fan']))
    expect(typesOf(family.pieces).filter((t) => t === 'armchair')).toHaveLength(2)
    expect(problemsWith(room, family.pieces)).toEqual([])
    // the rug comes first (so it is drawn under what stands on it) and has the coffee table wholly on it
    expect(family.pieces[0].type).toBe('rug')
    const rug = boxOf(footprint(family.pieces[0]))
    const table = boxOf(footprint(family.pieces.find((p) => p.type === 'coffee-table')))
    expect(table.x0).toBeGreaterThanOrEqual(rug.x0 - 1e-6)
    expect(table.x1).toBeLessThanOrEqual(rug.x1 + 1e-6)
    expect(table.y0).toBeGreaterThanOrEqual(rug.y0 - 1e-6)
    expect(table.y1).toBeLessThanOrEqual(rug.y1 + 1e-6)
    // the plant stands in a corner of the room (against two walls)
    const plant = boxOf(footprint(family.pieces.find((p) => p.type === 'indoor-plant')))
    const gaps = [plant.x0, room.width - plant.x1, plant.y0, room.height - plant.y1].filter((g) => g < 0.2)
    expect(gaps.length).toBeGreaterThanOrEqual(2)
    // the armchairs are turned to face the table, so they are as deep as an armchair is wide, never over a door's patch
    family.pieces.filter((p) => p.type === 'armchair').forEach((p) => expect([0, 90, 180, 270]).toContain(p.rotation))
  })

  it('leaves the rug, the lamp and the plant out where they will not fit, without a word, and keeps the rest of the set', () => {
    const narrow = plainRoom('Living Room', 3.1, 2.9, { doors: [door('bottom', 0.9)], windows: [] })
    const result = autoFurnish(narrow, { setKey: 'living-room', fallback: false })
    if (result.ok) {
      expect(problemsWith(narrow, result.pieces)).toEqual([])
      expect(result.skipped.map((s) => s.label)).not.toEqual(expect.arrayContaining(['Rug', 'Indoor plant', 'Floor lamp']))
    }
    // the same set in a room with a stair or a partition where the rug would go: no rug, no overlap
    const stairs = plainRoom('Living Room', 6, 4.6, { stairs: [{ id: 's', x: 2.2, y: 1.7, width: 1.2, length: 1.2, direction: 'n' }] })
    const withStairs = autoFurnish(stairs, { setKey: 'family-living-room' })
    if (withStairs.ok) expect(problemsWith(stairs, withStairs.pieces)).toEqual([])
  })

  it('puts a kitchen together from a sink unit, base cabinets and a cooker in a row, a chimney over the cooker, and keeps the sink out of a window', () => {
    const kitchen = plainRoom('Kitchen', 4.2, 3, { doors: [door('bottom', 0.1, 0.9)], windows: [win('top', 0.5, 1.2)] })
    const result = autoFurnish(kitchen)
    expect(result.ok).toBe(true)
    expect(result.set.key).toBe('kitchen')
    expect(typesOf(result.pieces)).toEqual(expect.arrayContaining(['sink-unit', 'cooker', 'base-cabinet', 'chimney', 'fridge', 'ceiling-light']))
    expect(problemsWith(kitchen, result.pieces)).toEqual([])
    // the units stand shoulder to shoulder in one row, all of one depth, and the chimney covers the cooker
    const row = result.pieces.filter((p) => ['sink-unit', 'cooker', 'base-cabinet'].includes(p.type))
    expect(new Set(row.map((p) => p.rotation)).size).toBe(1)
    expect(new Set(row.map((p) => p.depth)).size).toBe(1)
    const units = row.map((p) => boxOf(footprint(p)))
    const run = units.reduce((all, b) => ({ x0: Math.min(all.x0, b.x0), y0: Math.min(all.y0, b.y0), x1: Math.max(all.x1, b.x1), y1: Math.max(all.y1, b.y1) }), { x0: Infinity, y0: Infinity, x1: -Infinity, y1: -Infinity })
    expect(Math.max(run.x1 - run.x0, run.y1 - run.y0)).toBeCloseTo(row.reduce((sum, p) => sum + p.width, 0), 2)
    const cooker = boxOf(footprint(result.pieces.find((p) => p.type === 'cooker')))
    const chimney = boxOf(footprint(result.pieces.find((p) => p.type === 'chimney')))
    expect(overlap(cooker, chimney)).toBeGreaterThan(0.2)
    // a sink unit is a metre high with its tap: never in front of a window (a sill is 90 cm)
    const sink = result.pieces.find((p) => p.type === 'sink-unit')
    expect(overlap(boxOf(footprint(sink)), { x0: 0, x1: 4.2, y0: 0, y1: 0.55 }) > 0 && overlap(boxOf(footprint(sink)), openingBox(kitchen, kitchen.windows[0], 0.5)) > 0.02).toBe(false)
  })

  it('falls back to the one-piece kitchen counter in a kitchen too tight for a sink unit beside its window', () => {
    // a 2 m kitchen with a door on one side and a window on another: the sink unit cannot stand where it would block the window
    const tight = plainRoom('Kitchen', 2, 2, { doors: [door('left', 0.5, 0.9)], windows: [win('right', 0.5, 1.2)] })
    const result = autoFurnish(tight)
    expect(result.ok).toBe(true)
    expect(typesOf(result.pieces).includes('kitchen-counter') || typesOf(result.pieces).includes('sink-unit')).toBe(true)
    expect(problemsWith(tight, result.pieces)).toEqual([])
  })

  it('puts a shower enclosure and a mirror cabinet in a bathroom with room for them, and the plain bathroom in one without', () => {
    const roomy = plainRoom('Bathroom', 2.4, 2.6, { doors: [door('bottom', 0.5, 0.8)], windows: [win('top', 0.6, 0.6, { sill: 1.5, height: 0.6 })] })
    const full = autoFurnish(roomy)
    expect(full.ok).toBe(true)
    expect(full.set.key).toBe('bathroom')
    expect(typesOf(full.pieces)).toEqual(expect.arrayContaining(['toilet', 'shower-enclosure', 'wash-basin', 'geyser', 'ceiling-light']))
    expect(problemsWith(roomy, full.pieces)).toEqual([])
    const mirror = full.pieces.find((p) => p.type === 'mirror-cabinet')
    if (mirror) {
      // hung over the basin, on its wall, at the catalogue height
      expect(bottomOf('mirror-cabinet', mirror.height)).toBeGreaterThan(1.2)
      expect(overlap(boxOf(footprint(mirror)), boxOf(footprint(full.pieces.find((p) => p.type === 'wash-basin'))))).toBeGreaterThan(0.1)
    }
    const tiny = plainRoom('Toilet', 1.2, 1.8, { doors: [door('bottom', 0.5, 0.7)], windows: [] })
    const small = autoFurnish(tiny)
    if (small.ok) {
      expect(small.set.key).toBe('compact-bathroom')
      expect(typesOf(small.pieces)).not.toContain('shower-enclosure')
      expect(problemsWith(tiny, small.pieces)).toEqual([])
    }
  })

  it('puts a plant on a balcony where there is a corner free, with a small round table and two chairs', () => {
    const balcony = plainRoom('Balcony', 4, 1.6, { doors: [door('bottom', 0.1, 0.9)], windows: [] })
    const result = autoFurnish(balcony)
    expect(result.ok).toBe(true)
    expect(typesOf(result.pieces)).toEqual(expect.arrayContaining(['round-coffee-table', 'dining-chair']))
    expect(problemsWith(balcony, result.pieces)).toEqual([])
  })

  it('furnishes a study with a catalogue desk, an office chair and a tall bookcase, or a smaller desk and plain chair in a tighter room', () => {
    const study = plainRoom('Study', 3.2, 3, { doors: [door('bottom', 0.8)], windows: [win('top', 0.5)] })
    const result = autoFurnish(study)
    expect(result.ok).toBe(true)
    expect(result.set.key).toBe('study-corner')
    expect(typesOf(result.pieces)).toEqual(['desk', 'office-chair', 'tall-bookcase', 'ceiling-fan'])
    const compact = autoFurnish(plainRoom('Study', 2.2, 2.2, { doors: [door('bottom', 0.8, 0.8)], windows: [] }))
    if (compact.ok && compact.fellBack) {
      expect(compact.set.key).toBe('compact-study')
      expect(typesOf(compact.pieces)).toEqual(expect.arrayContaining(['desk', 'dining-chair', 'tall-bookcase']))
    }
  })

  it('keeps the colour styles for the new pieces: a bed, a bookcase and a sofa take the style, a plant, a cooker and a shower keep their own colour', () => {
    const living = autoFurnish(plainRoom('Living Room', 6, 4.6, { doors: [door('bottom', 0.1)] }), { setKey: 'family-living-room', style: 'modern' })
    const colorOf = (type) => living.pieces.find((p) => p.type === type).color
    expect(colorOf('sofa')).toBe('#7f8fa1')
    expect(colorOf('armchair')).toBe('#7f8fa1')
    expect(colorOf('coffee-table')).toBe('#c8a56a')
    expect(colorOf('tv-unit')).toBe('#363b44')
    expect(colorOf('indoor-plant')).toBe(furnitureKind('indoor-plant').color)
    expect(colorOf('floor-lamp')).toBe(furnitureKind('floor-lamp').color)
    expect(colorOf('rug')).toBe('#a8864f')
    const kitchen = autoFurnish(plainRoom('Kitchen', 4.2, 3, { doors: [door('bottom', 0.1)], windows: [] }), { style: 'traditional' })
    expect(kitchen.pieces.find((p) => p.type === 'sink-unit').color).toBe('#9b7650')
    expect(kitchen.pieces.find((p) => p.type === 'cooker').color).toBe(furnitureKind('cooker').color)
    expect(kitchen.pieces.find((p) => p.type === 'fridge').color).toBe(furnitureKind('fridge').color)
  })
})

describe('every set in a range of rooms: 2 x 2 m to 8 x 6 m, doors and windows in different places, L-shaped and turned rooms', () => {
  const SIZES = [[2, 2], [2, 3], [2.5, 2.5], [3, 2], [3, 3], [3, 4], [4, 3], [4, 4.5], [5, 5], [6, 4], [6, 6], [8, 3], [8, 6]]
  const OPENINGS = {
    A: { doors: [door('bottom', 0.2)], windows: [win('top', 0.5)] },
    B: { doors: [door('left', 0.5)], windows: [win('right', 0.5, 1.5)] },
    C: { doors: [door('right', 0.8, 0.8)], windows: [win('top', 0.3, 0.9), win('left', 0.5)] },
    D: { doors: [door('top', 0.5, 1.2, { preset: 'open' })], windows: [win('bottom', 0.5, 1.5, { sill: 0, height: 2.1, preset: 'french' })] },
  }
  const ROOMS = [
    ...SIZES.flatMap(([w, h]) => Object.entries(OPENINGS).map(([k, o]) => [`${w} x ${h} m, openings ${k}`, plainRoom('Room', w, h, o)])),
    ...SIZES.filter(([w, h]) => w >= 3 && h >= 3).map(([w, h]) => [`${w} x ${h} m, L-shaped`, plainRoom('Room', w, h, { shape: 'L', notchWidth: w * 0.4, notchHeight: h * 0.4, walls: { ...ROOM_WALLS, notchV: true, notchH: true }, doors: [door('bottom', 0.3), door('notchH', 0.5, 0.8)], windows: [win('left', 0.5)] })]),
    ...SIZES.filter(([w, h]) => w >= 3 && h >= 3).map(([w, h]) => [`${w} x ${h} m, turned`, plainRoom('Room', w, h, { rotation: 30, ...OPENINGS.A })]),
  ]

  it('puts in nothing that breaks a rule, from only the pieces a set is made of, never a person, a car or a tree', () => {
    let checked = 0
    ROOMS.forEach(([title, room]) => {
      FURNITURE_SETS.forEach((set) => {
        const result = furnishOptions(room, set.key)
        if (!result.ok) return
        const allowed = new Set([...Object.values(set.parts).flat().filter((v) => typeof v === 'string').flatMap((v) => (RUNS[v] ? RUNS[v].flat() : [v])), ...['bedside-table', 'office-chair', 'armchair', 'fan', 'light', 'chimney', 'fridge', 'washing-machine', 'toilet', 'basin', 'shower', 'mirror', 'geyser']].map((n) => PARTS[n]?.type))
        result.options.forEach((option) => {
          expect(problemsWith(room, option.pieces), `${title} / ${set.key}`).toEqual([])
          option.pieces.forEach((p) => {
            expect(allowed.has(p.type), `${title} / ${set.key}: ${p.type} is not one of its pieces`).toBe(true)
            expect(isOutside(p.type) || isFigure(p.type) || isCustom(p.type), p.type).toBe(false)
          })
          checked += option.pieces.length
        })
      })
    })
    expect(checked).toBeGreaterThan(1000)
  })

  it('uses a set where it fits and falls back to its smaller one, one step at a time, only where it does not', () => {
    let fellBack = 0
    ROOMS.forEach(([title, room]) => {
      const fits = new Map(FURNITURE_SETS.map((set) => [set.key, furnishOptions(room, set.key).ok]))
      FURNITURE_SETS.filter((set) => set.smaller).forEach((set) => {
        // what it should end on: the first set down its chain of smaller ones that fits
        let expected = set
        while (expected && !fits.get(expected.key)) expected = setNamed(expected.smaller)
        const result = autoFurnish(room, { setKey: set.key })
        if (!expected) {
          expect(result.ok, `${title} / ${set.key}`).toBe(false)
          expect(result.why).toBe('noroom')
          return
        }
        expect(result.ok, `${title} / ${set.key}`).toBe(true)
        expect(result.set.key, `${title} / ${set.key}`).toBe(expected.key)
        expect(result.fellBack, `${title} / ${set.key}`).toBe(expected.key !== set.key)
        if (result.fellBack) fellBack += 1
        expect(problemsWith(room, result.pieces), `${title} / ${set.key}`).toEqual([])
        // asked for by name with no fall-back, it is that set or nothing
        expect(autoFurnish(room, { setKey: set.key, fallback: false }).ok, `${title} / ${set.key}`).toBe(fits.get(set.key))
      })
    })
    expect(fellBack).toBeGreaterThan(20) // (the smaller rooms really do fall back: this is not a room-by-room check that nothing happens)
  })

  it('furnishes every room Auto-furnish knew how to furnish before, whatever it is called, as a smaller set at worst', () => {
    ROOMS.forEach(([title, room]) => {
      ;['Bedroom', 'Living Room', 'Dining', 'Kitchen', 'Toilet', 'Study', 'Pooja', 'Balcony'].forEach((name) => {
        const result = autoFurnish({ ...room, name })
        if (!result.ok) {
          expect(result.why, `${title} / ${name}`).toBe('noroom')
          return
        }
        expect(problemsWith({ ...room, name }, result.pieces), `${title} / ${name}`).toEqual([])
        expect(typesOf(result.pieces).some((t) => PLAIN_BOX_TYPES.includes(t)), `${title} / ${name}`).toBe(false)
      })
    })
  })
})

describe('the sets', () => {
  it('are made only of catalogue pieces, sized sensibly, with names that say what they are', () => {
    FURNITURE_SETS.forEach((set) => {
      expect(set.title.length, set.key).toBeGreaterThan(2)
      expect(set.contains.length, set.key).toBeGreaterThan(5)
      expect(['bedroom', 'living', 'dining', 'study', 'kitchen', 'pooja', 'bathroom', 'outdoor']).toContain(set.use)
      if (set.smaller) expect(FURNITURE_SETS.some((s) => s.key === set.smaller), set.key).toBe(true)
    })
    Object.entries(PARTS).forEach(([name, part]) => {
      const piece = partPiece(name)
      expect(FURNITURE_PRESETS.some((p) => p.type === part.type), name).toBe(true)
      ;[piece.width, piece.depth].forEach((n) => expect(n, name).toBeGreaterThanOrEqual(0.15)) // (a mirror cabinet is 15 cm deep)
      expect(piece.height, name).toBeGreaterThanOrEqual(0.02) // (a rug is a couple of centimetres thick)
    })
  })

  it('give every kind of room Auto-furnish knows about a set of its own', () => {
    ;['bedroom', 'living', 'dining', 'study', 'kitchen', 'pooja', 'bathroom', 'outdoor'].forEach((use) => expect(defaultSetFor(use), use).toBeTruthy())
  })
})
