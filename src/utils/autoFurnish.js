// Putting furniture in a room for the person: given a room and a set (constants/furnitureSets.js), work out where each piece goes.
//
// What it promises, for every piece it puts in (checked by utils/autoFurnish.test.js on every ready-made home and the sample home):
//   - it stands inside the room's walls (inside an L's two arms, never in its notch), and is the way up its own kind stands: a wall piece
//     (chimney, geyser) hangs on a wall, a ceiling piece hangs from the ceiling, the rest stand on the floor with their backs to a wall
//   - nothing stands where a door needs room (the same patch utils/clearance.js warns about), nor a piece taller than a window's sill in
//     front of the window, and a wall piece is never over a door or a window
//   - it overlaps nothing already in the room, nor anything else it puts in (a fan over a bed is fine: they are at different heights)
//   - what is already in the room is never moved, and stairs and partition walls are kept clear of
//   - people can still walk between the room's doors
// It is deterministic: the same room and the same choices give the same answer, with no randomness. If a piece does not fit it is left
// out (and said so), rather than squeezed in. A room whose shape is not understood (a four-sided one) gets nothing, and says why.
// Nothing here touches the store: the pieces come back as plain objects, ready for `addFurnitureSet` to put in.

import { FURNITURE_SETS, defaultSetFor, partPiece, setNamed, styledColor } from '../constants/furnitureSets'
import { doorsConnected, freeAhead, overlaps, problemWith, roomSpace, specOf } from './roomSpace'
import { roomUseOf } from './roomUse'
import { isFigure, isOutside } from './furnitureOutside'

const WALL_ORDER = ['top', 'bottom', 'left', 'right'] // (the walls a piece may stand against, in the order a tie is broken)
const OPPOSITE = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }
const TURN = { top: 0, right: 90, bottom: 180, left: 270 } // how a piece is turned so that its back is to that wall (its back is its top edge on the plan)
const FACING = { down: 0, left: 90, up: 180, right: 270 } // how it is turned to look down the plan, to the left, up it or to the right
const STEP = 0.02 // metres: how finely a stretch of wall is looked along
const TUCK = 0.03 // metres: between a bed and its side tables, a table and its chairs
const OPEN_EDGE_PENALTY = 3 // a piece with its back to a side that has no wall is the poorer choice
const PIECE_VALUE = 3 // each piece that fits makes a layout better than one that left it out
const MAX_OPTIONS = 6

// ---- where a piece can stand

// one wall of the floor as a line to place things along: `a` runs along it, `d` is how far out from it; `rect` is the box of that stretch
function frameOf(space, key) {
  const { x0, y0, x1, y1 } = space.bounds
  if (key === 'top') return { key, lo: x0, hi: x1, deep: y1 - y0, turn: TURN.top, rect: (a, d, la, ld) => ({ x0: a, x1: a + la, y0: y0 + d, y1: y0 + d + ld }) }
  if (key === 'bottom') return { key, lo: x0, hi: x1, deep: y1 - y0, turn: TURN.bottom, rect: (a, d, la, ld) => ({ x0: a, x1: a + la, y1: y1 - d, y0: y1 - d - ld }) }
  if (key === 'left') return { key, lo: y0, hi: y1, deep: x1 - x0, turn: TURN.left, rect: (a, d, la, ld) => ({ y0: a, y1: a + la, x0: x0 + d, x1: x0 + d + ld }) }
  return { key, lo: y0, hi: y1, deep: x1 - x0, turn: TURN.right, rect: (a, d, la, ld) => ({ y0: a, y1: a + la, x1: x1 - d, x0: x1 - d - ld }) }
}

const NOTHING = { placed: [], skipped: [], score: 0 }

// A piece fits in `box` when it breaks no rule (see the top of this file), the floor in front of what is already in stays free, and, when it
// has one, so does the floor in front of it (`access`: a box that must be free of furniture, stairs and walls).
function fits(space, layout, spec, box, access = null) {
  if (problemWith(space, spec, box, layout.placed)) return false
  if (spec.floor && layout.placed.some((p) => p.access && overlaps(box, p.access))) return false
  if (access) {
    const { bounds } = space
    if (access.x0 < bounds.x0 - 1e-6 || access.y0 < bounds.y0 - 1e-6 || access.x1 > bounds.x1 + 1e-6 || access.y1 > bounds.y1 + 1e-6) return false
    if (space.blocks.some((b) => overlaps(access, b.rect))) return false
    if (space.existing.concat(layout.placed).some((o) => o.walkBy && overlaps(access, o.box))) return false
  }
  return true
}

// the stretches of a wall a piece can stand in: [{ from, to }], the lowest and highest `a` that fit, looking every STEP
function runsAlong(space, layout, spec, frame, accessDepth) {
  const last = frame.hi - spec.width
  if (last < frame.lo - 1e-9) return []
  const runs = []
  let open = null
  for (let a = frame.lo; ; a += STEP) {
    const at = Math.min(a, last)
    const box = frame.rect(at, 0, spec.width, spec.depth)
    const access = accessDepth ? frame.rect(at, spec.depth, spec.width, accessDepth) : null
    if (fits(space, layout, spec, box, access)) {
      if (open) open.to = at
      else open = { from: at, to: at }
    } else if (open) {
      runs.push(open)
      open = null
    }
    if (a >= last) break
  }
  if (open) runs.push(open)
  return runs
}

// Everywhere a piece can stand with its back to a wall: [{ key, a, box, access, rotation, spec, score }].
//   walls   which walls to try (the walls that exist, or when there are none, all four)
//   style   'centre' (as near the middle of the wall as the floor allows) or 'snug' (pushed up against a corner, a door's patch, another piece)
//   access  how much open floor it needs in front of it (its doors open, you stand at it)
//   score   how good a place is, higher is better; accept(cand) turns a place down
//   open    'also' to try sides with no wall as well (at a cost)
function against(space, layout, piece, { walls = WALL_ORDER, style = 'centre', access = 0, score = () => 0, accept = () => true, open = 'ifNone' } = {}) {
  const spec = specOf(piece.type, piece)
  const anyWall = WALL_ORDER.some((key) => space.wallOn(key))
  const tryWalls = open === 'also' || !anyWall ? walls : walls.filter((key) => space.wallOn(key)) // (a room with no wall at all is furnished against its edges)
  const found = []
  tryWalls.forEach((key) => {
    const frame = frameOf(space, key)
    runsAlong(space, layout, spec, frame, access).forEach((run) => {
      const middle = (frame.lo + frame.hi) / 2 - spec.width / 2
      const spots = style === 'snug' ? [run.from, run.to] : [Math.min(run.to, Math.max(run.from, middle))]
      spots.forEach((a) => {
        if (found.some((c) => c.key === key && Math.abs(c.a - a) < 1e-6)) return
        const box = frame.rect(a, 0, spec.width, spec.depth)
        const cand = { key, a, box, rotation: frame.turn, spec, frame, access: access ? frame.rect(a, spec.depth, spec.width, access) : null, score: 0 }
        if (!accept(cand)) return
        cand.score = score(cand) - (space.wallOn(key) ? 0 : OPEN_EDGE_PENALTY)
        found.push(cand)
      })
    })
  })
  return found
}

const byScore = (a, b) => b.score - a.score // (a stable sort: a tie keeps the order the places were found in)
const best = (cands) => [...cands].sort(byScore)[0] ?? null

// a place for a piece of any turn, from the middle of its box: a candidate like those above, or null when it does not fit
function freeAt(space, layout, piece, cx, cy, turn, access = 0) {
  const spec = specOf(piece.type, piece)
  const sideways = turn === 90 || turn === 270
  const w = sideways ? spec.depth : spec.width
  const d = sideways ? spec.width : spec.depth
  const box = { x0: cx - w / 2, x1: cx + w / 2, y0: cy - d / 2, y1: cy + d / 2 }
  const front = { 0: 'y1', 90: 'x0', 180: 'y0', 270: 'x1' }[turn]
  const ahead = access
    ? {
        y1: { ...box, y0: box.y1, y1: box.y1 + access },
        x0: { ...box, x1: box.x0, x0: box.x0 - access },
        y0: { ...box, y1: box.y0, y0: box.y0 - access },
        x1: { ...box, x0: box.x1, x1: box.x1 + access },
      }[front]
    : null
  return fits(space, layout, spec, box, ahead) ? { key: null, box, rotation: turn, spec, access: ahead, score: 0 } : null
}

// a piece hanging from the ceiling, as near `around` as it can: a candidate, or null
function overhead(space, layout, piece, around = null) {
  const spec = specOf(piece.type, piece)
  const { bounds } = space
  const cx = around?.x ?? (bounds.x0 + bounds.x1) / 2
  const cy = around?.y ?? (bounds.y0 + bounds.y1) / 2
  const at = (x, y) => ({ x0: x - spec.width / 2, x1: x + spec.width / 2, y0: y - spec.depth / 2, y1: y + spec.depth / 2 })
  const ok = (x, y) => fits(space, layout, spec, at(x, y))
  if (ok(cx, cy)) return { key: null, box: at(cx, cy), rotation: 0, spec, access: null, score: 0 }
  const spots = []
  for (let x = bounds.x0 + spec.width / 2; x <= bounds.x1 - spec.width / 2 + 1e-9; x += 0.1) {
    for (let y = bounds.y0 + spec.depth / 2; y <= bounds.y1 - spec.depth / 2 + 1e-9; y += 0.1) spots.push({ x, y, d: Math.hypot(x - cx, y - cy) })
  }
  const spot = spots.sort((p, q) => p.d - q.d).find((s) => ok(s.x, s.y))
  return spot ? { key: null, box: at(spot.x, spot.y), rotation: 0, spec, access: null, score: 0 } : null
}

// ---- layouts

const put = (layout, piece, cand, tag = null) => ({
  ...layout,
  placed: [...layout.placed, { piece, spec: cand.spec, box: cand.box, rotation: cand.rotation, key: cand.key, access: cand.access ?? null, bottom: cand.spec.bottom, top: cand.spec.top, walkBy: cand.spec.walkBy, floor: cand.spec.floor, tag }],
  score: layout.score + cand.score + PIECE_VALUE,
})
const skip = (layout, piece, why) => ({ ...layout, skipped: [...layout.skipped, { label: piece.label, why }] })
const NO_ROOM = 'there was no room for it'

// puts a piece where it fits best, or notes that it was left out
function placeOrSkip(layout, piece, cands, why = NO_ROOM) {
  const cand = best(cands)
  return cand ? put(layout, piece, cand) : skip(layout, piece, why)
}

// where a piece of the layout stands: the middle of its box, along its wall
const middleOf = (box) => ({ x: (box.x0 + box.x1) / 2, y: (box.y0 + box.y1) / 2 })

// the walls with a door on them, and whether `key` has one
const hasDoor = (space, key) => space.openings.some((o) => o.kind === 'door' && o.wall === key)
const windowsBehind = (space, box) => space.openings.filter((o) => o.kind === 'window' && overlaps(box, o.rect)).length

// how far from the middle of its wall a place is (0 for exactly centred)
const offCentre = (c) => Math.abs(c.a - ((c.frame.lo + c.frame.hi) / 2 - c.spec.width / 2))

// the side a piece with its back to `key` looks out of, as the box side that faces the room
const FRONT_SIDE = { top: 'bottom', bottom: 'top', left: 'right', right: 'left' }

// ---- bedrooms

const bedside = (p) => Math.max(p.spec.width, p.spec.depth) <= 0.6 && p.spec.height <= 0.65 // (a bedside table does not stop you walking along the bed)

// how many of the bed's two long sides have room to stand beside it (0.6 m)
function bedSides(space, layout, bed) {
  const sides = bed.key === 'top' || bed.key === 'bottom' ? ['left', 'right'] : ['top', 'bottom']
  const others = layout.placed.filter((p) => p !== bed && !bedside(p))
  return sides.filter((side) => freeAhead(space, bed.box, side, others, 0.6) >= 0.6 - 1e-6).length
}

function bedroom({ space, parts }) {
  const found = []
  for (const bedName of parts.beds) {
    const bed = partPiece(bedName)
    WALL_ORDER.forEach((key) => {
      const heads = against(space, NOTHING, bed, {
        walls: [key],
        score: (c) => 2 * (hasDoor(space, OPPOSITE[key]) ? 1 : 0) - (hasDoor(space, key) ? 1 : 0) - 1.5 * windowsBehind(space, c.box) - 0.4 * offCentre(c),
      })
      ;[...heads].sort(byScore).slice(0, 2).forEach((head) => {
        let layout = put(NOTHING, bed, head, 'bed')
        const bedItem = layout.placed[0]
        const frame = head.frame
        // the side tables, at the head of the bed, one each side
        const table = partPiece('side-table')
        const sides = [frame.rect(head.a + bed.width + TUCK, 0, table.width, table.depth), frame.rect(head.a - TUCK - table.width, 0, table.width, table.depth)]
        let wanted = parts.sideTables
        sides.forEach((box) => {
          if (wanted === 0) return
          const spec = specOf(table.type, table)
          if (fits(space, layout, spec, box)) {
            layout = put(layout, table, { key: head.key, box, rotation: frame.turn, spec, score: 0 })
            wanted -= 1
          }
        })
        for (let i = 0; i < wanted; i++) layout = skip(layout, table, NO_ROOM)
        const bedKept = (cand, piece) => bedSides(space, put(layout, piece, cand), bedItem) >= 1 // (a wardrobe never leaves the bed with no side to get in by)
        // the wardrobe: the biggest that leaves room for its doors to open (60 cm), else a smaller one, else none
        let placedWardrobe = false
        for (const name of parts.wardrobes) {
          if (placedWardrobe) break
          const wardrobe = partPiece(name)
          const cands = against(space, layout, wardrobe, {
            style: 'snug',
            access: 0.6,
            accept: (c) => bedKept(c, wardrobe),
            score: (c) => Math.min(freeAhead(space, c.box, FRONT_SIDE[c.key], layout.placed, 1.2), 1.2) + (c.key === head.key ? 0 : 0.5) - (windowsBehind(space, c.box) ? 0.5 : 0),
          })
          if (cands.length) {
            layout = put(layout, wardrobe, best(cands), 'wardrobe')
            placedWardrobe = true
          }
        }
        if (!placedWardrobe) layout = skip(layout, partPiece(parts.wardrobes[0]), 'there was no room for its doors to open')
        // a desk with a chair, in a bigger bedroom
        parts.extras.forEach((name) => {
          const desk = partPiece(name)
          const chair = partPiece('desk-chair')
          const cands = against(space, layout, desk, { style: 'snug', accept: (c) => bedKept(c, desk), score: (c) => (c.key === head.key ? 0 : 0.5) })
          const placed = [...cands].sort(byScore).find((c) => {
            const f = c.frame
            const spot = f.rect(c.a + (desk.width - chair.width) / 2, desk.depth, chair.width, chair.depth)
            const withDesk = put(layout, desk, c, 'extra')
            return fits(space, withDesk, specOf(chair.type, chair), spot) && bedSides(space, put(withDesk, chair, { key: null, box: spot, rotation: 0, spec: specOf(chair.type, chair), score: 0 }), bedItem) >= 1
          })
          if (!placed) return void (layout = skip(layout, desk, NO_ROOM))
          const spot = placed.frame.rect(placed.a + (desk.width - chair.width) / 2, desk.depth, chair.width, chair.depth)
          layout = put(layout, desk, placed, 'extra')
          layout = put(layout, chair, { key: null, box: spot, rotation: TURN[OPPOSITE[placed.key]], spec: specOf(chair.type, chair), score: 0 })
        })
        if (parts.fan) {
          const fan = partPiece('fan')
          const cand = overhead(space, layout, fan)
          layout = cand ? put(layout, fan, cand) : skip(layout, fan, NO_ROOM)
        }
        const sides2 = bedSides(space, layout, layout.placed.find((p) => p.tag === 'bed'))
        found.push({ ...layout, ok: sides2 >= 1, score: layout.score + 1.5 * sides2 })
      })
    })
    if (found.some((l) => l.ok)) break // (the first bed that fits: a smaller bed is for when the big one does not)
  }
  return found
}

// ---- living rooms

function living({ space, parts }) {
  const sofa = partPiece(parts.sofa)
  const tv = partPiece(parts.tv)
  const table = partPiece(parts.table)
  const found = []
  WALL_ORDER.forEach((key) => {
    const seats = against(space, NOTHING, sofa, {
      walls: [key],
      open: 'also',
      score: (c) => -0.4 * offCentre(c) - (hasDoor(space, key) ? 0.5 : 0) - 0.5 * windowsBehind(space, c.box),
    })
    ;[...seats].sort(byScore).slice(0, 2).forEach((seat) => {
      let layout = put(NOTHING, sofa, seat, 'sofa')
      const across = OPPOSITE[key]
      // the TV unit on the wall facing the sofa, as straight across from it as the floor allows
      const sofaMiddle = seat.a + sofa.width / 2
      const tvCands = against(space, layout, tv, {
        walls: [across],
        open: 'also',
        score: (c) => -1 * Math.abs(c.a + tv.width / 2 - sofaMiddle) - (hasDoor(space, across) ? 0.3 : 0),
      })
      const tvCand = best(tvCands)
      const room = seat.frame.deep // how far apart the two walls are
      const view = room - sofa.depth - (tvCand ? tv.depth : 0) // between the sofa's front and the TV unit's
      if (tvCand) layout = put(layout, tv, tvCand, 'tv')
      else layout = skip(layout, tv, NO_ROOM)
      // the coffee table, centred on the sofa, a little way out from it
      let tableAt = null
      if (view >= 1.4) {
        const f = seat.frame
        const gap = 0.45
        const along = sofaMiddle - table.width / 2
        const box = f.rect(along, sofa.depth + gap, table.width, table.depth)
        tableAt = fits(space, layout, specOf(table.type, table), box) ? { key: null, box, rotation: f.turn, spec: specOf(table.type, table), score: 0 } : null
      }
      layout = tableAt ? put(layout, table, tableAt, 'table') : skip(layout, table, view < 1.4 ? 'the room is not deep enough' : NO_ROOM)
      // armchairs either side of the coffee table, turned to face it
      if (parts.armchairs && tableAt) {
        const chair = partPiece('armchair')
        const f = seat.frame
        const sideTurn = { top: [270, 90], bottom: [270, 90], left: [0, 180], right: [0, 180] }[key] // (the one on the low side of the wall faces up it, the other down it)
        const at = (offset) => f.rect(offset, sofa.depth + 0.45 + (table.depth - chair.depth) / 2, chair.width, chair.depth)
        const spots = [at(sofaMiddle - table.width / 2 - 0.15 - chair.width), at(sofaMiddle + table.width / 2 + 0.15)]
        spots.forEach((box, i) => {
          const spec = specOf(chair.type, chair)
          if (fits(space, layout, spec, box)) layout = put(layout, chair, { key: null, box, rotation: sideTurn[i], spec, score: 0 })
          else layout = skip(layout, chair, NO_ROOM)
        })
      }
      if (parts.fan) {
        const fan = partPiece('fan')
        const cand = overhead(space, layout, fan)
        layout = cand ? put(layout, fan, cand) : skip(layout, fan, NO_ROOM)
      }
      const viewScore = view >= 1.8 && view <= 4.5 ? 1 : view >= 1.2 ? 0 : -2
      found.push({ ...layout, ok: layout.placed.some((p) => p.tag === 'tv'), score: layout.score + viewScore })
    })
  })
  return found
}

// ---- dining rooms

function dining({ space, parts }) {
  const table = partPiece(parts.table)
  const chair = partPiece('chair')
  const found = []
  const { bounds } = space
  const middle = { x: (bounds.x0 + bounds.x1) / 2, y: (bounds.y0 + bounds.y1) / 2 }
  const tableSpec = specOf(table.type, table)
  for (let n = parts.chairs; n >= 2 && found.length === 0; n -= 2) {
    // two chairs can also go at the table's ends, or both along one side, which is how a table fits a narrow room
    const modes = n === 2 ? ['sides', 'ends', 'first side', 'second side'] : ['sides']
    ;[true, false].forEach((along) => {
      // `along`: the table's long side runs left-right
      const tw = along ? table.width : table.depth
      const td = along ? table.depth : table.width
      let top = null
      modes.forEach((mode) => {
        for (let cx = bounds.x0 + tw / 2; cx <= bounds.x1 - tw / 2 + 1e-9; cx += 0.1) {
          for (let cy = bounds.y0 + td / 2; cy <= bounds.y1 - td / 2 + 1e-9; cy += 0.1) {
            const tb = { x0: cx - tw / 2, x1: cx + tw / 2, y0: cy - td / 2, y1: cy + td / 2 }
            let layout = NOTHING
            if (!fits(space, layout, tableSpec, tb)) continue
            layout = put(layout, table, { key: null, box: tb, rotation: along ? 0 : 90, spec: tableSpec, score: 0 }, 'table')
            let all = true
            chairsAround(tb, along, n, chair, mode).forEach(({ x, y, turn }) => {
              const c = all ? freeAt(space, layout, chair, x, y, turn) : null
              if (c) layout = put(layout, chair, c, 'chair')
              else all = false
            })
            if (!all) continue
            const envelope = layout.placed.reduce((e, p) => ({ x0: Math.min(e.x0, p.box.x0), x1: Math.max(e.x1, p.box.x1), y0: Math.min(e.y0, p.box.y0), y1: Math.max(e.y1, p.box.y1) }), { x0: Infinity, x1: -Infinity, y0: Infinity, y1: -Infinity })
            const roomy = Math.min(envelope.x0 - bounds.x0, bounds.x1 - envelope.x1, envelope.y0 - bounds.y0, bounds.y1 - envelope.y1)
            const score = Math.min(roomy, 1) * 1.5 - Math.hypot(cx - middle.x, cy - middle.y) * 0.5 + (along === (bounds.x1 - bounds.x0 >= bounds.y1 - bounds.y0) ? 0.3 : 0) - (mode === 'sides' ? 0 : 0.5)
            if (!top || score > top.score + 1e-9) top = { layout: { ...layout, score: layout.score + score }, score }
          }
        }
      })
      if (top) {
        let layout = top.layout
        if (parts.fan) {
          const fan = partPiece('fan')
          const cand = overhead(space, layout, fan, middleOf(layout.placed[0].box))
          layout = cand ? put(layout, fan, cand) : skip(layout, fan, NO_ROOM)
        }
        for (let i = 0; i < parts.chairs - n; i++) layout = skip(layout, chair, NO_ROOM)
        found.push({ ...layout, ok: doorsConnected(space, layout.placed) })
      }
    })
  }
  return found
}

// where `n` chairs go round a table (its box), as { x, y, turn } for the middle of each, by `mode`: 'sides' along both long sides (and at the
// ends for a fifth and sixth), 'ends' one at each short end, 'first side' / 'second side' both along one long side
function chairsAround(box, along, n, chair, mode = 'sides') {
  const length = along ? box.x1 - box.x0 : box.y1 - box.y0
  const cx = (box.x0 + box.x1) / 2
  const cy = (box.y0 + box.y1) / 2
  const reach = TUCK + chair.depth / 2
  // the long sides, as the place along them and the way a chair there faces: [first side, second side]
  const onSide = (s, t) =>
    along
      ? s === 0 ? { x: box.x0 + length * t, y: box.y0 - reach, turn: FACING.down } : { x: box.x0 + length * t, y: box.y1 + reach, turn: FACING.up }
      : s === 0 ? { x: box.x0 - reach, y: box.y0 + length * t, turn: FACING.right } : { x: box.x1 + reach, y: box.y0 + length * t, turn: FACING.left }
  const ends = along
    ? [{ x: box.x0 - reach, y: cy, turn: FACING.right }, { x: box.x1 + reach, y: cy, turn: FACING.left }]
    : [{ x: cx, y: box.y0 - reach, turn: FACING.down }, { x: cx, y: box.y1 + reach, turn: FACING.up }]
  if (mode === 'ends') return ends.slice(0, n)
  if (mode === 'first side' || mode === 'second side') return [0.3, 0.7].map((t) => onSide(mode === 'first side' ? 0 : 1, t)).slice(0, n)
  const perSide = n === 2 ? 1 : 2
  const out = []
  for (let s = 0; s < 2; s++) for (let i = 0; i < perSide; i++) out.push(onSide(s, (i + 0.5) / perSide))
  if (n >= 6) out.push(...ends)
  return out.slice(0, n)
}

// ---- kitchens

function kitchen({ space, parts }) {
  const found = []
  for (const counterName of parts.counters) {
    const counter = partPiece(counterName)
    WALL_ORDER.forEach((key) => {
      const options = ['0.8', '0.6'].flatMap((reach) =>
        against(space, NOTHING, counter, {
          walls: [key],
          style: 'snug',
          access: Number(reach),
          score: (c) => 0.5 * windowsBehind(space, c.box) - (hasDoor(space, key) ? 1 : 0) + 0.1 * (c.frame.hi - c.frame.lo) + (c.a <= c.frame.lo + 0.2 || c.a >= c.frame.hi - counter.width - 0.2 ? 0.5 : 0) - (reach === '0.8' ? 0 : 1),
        })
      )
      ;[...options].sort(byScore).slice(0, 2).forEach((cand) => {
        let layout = put(NOTHING, counter, cand, 'counter')
        const counterItem = layout.placed[0]
        if (parts.chimney) {
          const chimney = partPiece('chimney')
          const spec = specOf(chimney.type, chimney)
          const f = cand.frame
          const spots = []
          for (let a = cand.a; a <= cand.a + counter.width - chimney.width + 1e-9; a += STEP) spots.push(a)
          const centre = cand.a + (counter.width - chimney.width) / 2
          const a = spots.filter((s) => fits(space, layout, spec, f.rect(s, 0, chimney.width, chimney.depth))).sort((p, q) => Math.abs(p - centre) - Math.abs(q - centre))[0]
          layout = a === undefined ? skip(layout, chimney, 'a window or door is where it would go') : put(layout, chimney, { key, box: f.rect(a, 0, chimney.width, chimney.depth), rotation: f.turn, spec, score: 0 })
        }
        if (parts.fridge) {
          const fridge = partPiece('fridge')
          layout = placeOrSkip(layout, fridge, against(space, layout, fridge, {
            style: 'snug',
            access: 0.6,
            score: (c) => (overlaps({ ...c.box, x0: c.box.x0 - 0.05, x1: c.box.x1 + 0.05, y0: c.box.y0 - 0.05, y1: c.box.y1 + 0.05 }, counterItem.box, 0.001) ? 0.5 : 0) + (c.key === key ? 0 : 0.2),
          }))
        }
        if (parts.washingMachine) {
          const washer = partPiece('washing-machine')
          layout = placeOrSkip(layout, washer, against(space, layout, washer, { style: 'snug', access: 0.6 }))
        }
        if (parts.light) {
          const light = partPiece('light')
          const cand2 = overhead(space, layout, light)
          layout = cand2 ? put(layout, light, cand2) : skip(layout, light, NO_ROOM)
        }
        found.push({ ...layout, ok: doorsConnected(space, layout.placed) })
      })
    })
    if (found.some((l) => l.ok)) break
  }
  return found
}

// ---- bathrooms

function bathroom({ space, parts }) {
  const found = []
  const toilet = partPiece('toilet')
  WALL_ORDER.forEach((key) => {
    // a toilet wants a hand's width each side of it where it can, and 55 cm in front
    const roomy = (c) => freeAhead(space, c.box, key === 'top' || key === 'bottom' ? 'left' : 'top', [], 0.2) >= 0.15 && freeAhead(space, c.box, key === 'top' || key === 'bottom' ? 'right' : 'bottom', [], 0.2) >= 0.15
    const spots = ['strict', 'relaxed'].flatMap((mode) => against(space, NOTHING, toilet, { walls: [key], access: mode === 'strict' ? 0.55 : 0.45, accept: mode === 'strict' ? roomy : () => true, score: (c) => -offCentre(c) * 0.3 - (hasDoor(space, key) ? 0.5 : 0) - (mode === 'strict' ? 0 : 1) }))
    ;[...spots].sort(byScore).slice(0, 2).forEach((cand) => {
      let layout = put(NOTHING, toilet, cand, 'toilet')
      if (parts.basin) {
        const basin = partPiece('basin')
        layout = placeOrSkip(layout, basin, against(space, layout, basin, { style: 'snug', access: 0.45, score: (c) => (c.key === key ? 0 : 0.5) }))
      }
      if (parts.geyser) {
        const geyser = partPiece('geyser')
        const spec = specOf(geyser.type, geyser)
        const cands = WALL_ORDER.filter((k) => space.wallOn(k)).flatMap((k) => {
          const f = frameOf(space, k)
          const out = []
          for (let a = f.lo; a <= f.hi - geyser.width + 1e-9; a += 0.05) {
            const box = f.rect(a, 0, geyser.width, geyser.depth)
            if (fits(space, layout, spec, box)) out.push({ key: k, a, box, rotation: f.turn, spec, frame: f, access: null, score: (k === key ? 1 : 0) - offCentre({ a, frame: f, spec }) * 0.2 })
          }
          return out
        })
        layout = placeOrSkip(layout, geyser, cands, 'every wall has a door or window on it')
      }
      if (parts.light) {
        const light = partPiece('light')
        const c = overhead(space, layout, light)
        layout = c ? put(layout, light, c) : skip(layout, light, NO_ROOM)
      }
      found.push({ ...layout, ok: doorsConnected(space, layout.placed) })
    })
  })
  return found
}

// ---- study, pooja, balcony

function study({ space, parts }) {
  const desk = partPiece(parts.desk)
  const chair = partPiece(parts.chair)
  const found = []
  WALL_ORDER.forEach((key) => {
    const cands = against(space, NOTHING, desk, { walls: [key], style: 'snug', score: (c) => -(hasDoor(space, key) ? 1 : 0) + 0.7 * windowsBehind(space, c.box) })
    ;[...cands].sort(byScore).slice(0, 2).forEach((cand) => {
      const f = cand.frame
      const spot = f.rect(cand.a + (desk.width - chair.width) / 2, desk.depth, chair.width, chair.depth)
      const chairSpec = specOf(chair.type, chair)
      let layout = put(NOTHING, desk, cand, 'desk')
      if (!fits(space, layout, chairSpec, spot)) return
      layout = put(layout, chair, { key: null, box: spot, rotation: TURN[OPPOSITE[key]], spec: chairSpec, score: 0 })
      const shelf = partPiece(parts.shelf)
      layout = placeOrSkip(layout, shelf, against(space, layout, shelf, { style: 'snug', access: 0.6, score: (c) => (c.key === key ? 0 : 0.4) }))
      if (parts.fan) {
        const fan = partPiece('fan')
        const c = overhead(space, layout, fan)
        layout = c ? put(layout, fan, c) : skip(layout, fan, NO_ROOM)
      }
      found.push({ ...layout, ok: doorsConnected(space, layout.placed) })
    })
  })
  return found
}

function pooja({ space, parts }) {
  const unit = partPiece(parts.unit)
  const cands = ['0.6', '0.45'].flatMap((reach) =>
    against(space, NOTHING, unit, { style: 'centre', access: Number(reach), score: (c) => -(hasDoor(space, c.key) ? 1 : 0) - offCentre(c) * 0.3 - (reach === '0.6' ? 0 : 1) })
  )
  return [...cands].sort(byScore).slice(0, MAX_OPTIONS).map((cand) => ({ ...put(NOTHING, unit, cand, 'pooja'), ok: true }))
}

function balcony({ space, parts }) {
  const table = partPiece(parts.table)
  const chair = partPiece(parts.chair)
  const found = []
  const cands = against(space, NOTHING, table, { style: 'centre', score: (c) => -offCentre(c) * 0.3 })
  ;[...cands].sort(byScore).slice(0, 3).forEach((cand) => {
    let layout = put(NOTHING, table, cand, 'table')
    const f = cand.frame
    const chairSpec = specOf(chair.type, chair)
    let wanted = parts.chairs
    ;[f.rect(cand.a + table.width + TUCK, 0, chair.width, chair.depth), f.rect(cand.a - TUCK - chair.width, 0, chair.width, chair.depth)].forEach((box) => {
      if (wanted > 0 && fits(space, layout, chairSpec, box)) {
        layout = put(layout, chair, { key: cand.key, box, rotation: f.turn, spec: chairSpec, score: 0 })
        wanted -= 1
      }
    })
    if (wanted === parts.chairs) return // (a table with no chair is not a set)
    for (let i = 0; i < wanted; i++) layout = skip(layout, chair, NO_ROOM)
    found.push({ ...layout, ok: true })
  })
  return found
}

const RECIPES = { bedroom, living, dining, kitchen, bathroom, study, pooja, balcony }

// ---- the answers

// whether a room can be furnished at all: { ok: true } or { ok: false, why: 'shape' | 'locked', text }
export function furnishability(room) {
  if (!room) return { ok: false, why: 'none', text: 'There is no room selected.' }
  if (room.locked === true) return { ok: false, why: 'locked', text: 'This room is locked, so it is left as it is. Unlock it to furnish it.' }
  if (!roomSpace(room)) return { ok: false, why: 'shape', text: 'Auto-furnish works for rectangular and L-shaped rooms. This room has four free corners, so add its furniture from the list below.' }
  return { ok: true }
}

// the pieces a room already has that count as furnishing it (people for scale and things outside the house do not)
export const furnishingOf = (room) => (room?.furniture ?? []).filter((item) => !isOutside(item.type) && !isFigure(item.type))

// the set Auto-furnish starts from for this room: null when its name does not say what it is for, or it is for something with no set
export function autoSetFor(room) {
  return defaultSetFor(roomUseOf(room))
}

// a piece as the plan keeps it: its middle is the middle of its box (the box is how it stands, turned), x and y are its top-left corner unturned
const mm = (n) => Math.round(n * 1000) / 1000
function toPiece(placed, style) {
  const { piece, box, rotation } = placed
  const cx = (box.x0 + box.x1) / 2
  const cy = (box.y0 + box.y1) / 2
  return { type: piece.type, label: piece.label, x: mm(cx - piece.width / 2), y: mm(cy - piece.depth / 2), width: piece.width, depth: piece.depth, height: piece.height, color: styledColor(style, piece.role, piece.color), rotation }
}

const signature = (layout) => layout.placed.map((p) => `${p.piece.label}@${p.key ?? `free${p.rotation}`}`).sort().join('|')

// Every arrangement of one set in one room, best first (at most MAX_OPTIONS, each really different: the main pieces on different walls):
// { ok: true, set, options: [{ pieces, skipped, score }] }, or { ok: false, why, text } when the room cannot be furnished or the set will not fit.
export function furnishOptions(room, setKey, { style = 'catalogue' } = {}) {
  const can = furnishability(room)
  if (!can.ok) return can
  const set = setNamed(setKey)
  if (!set) return { ok: false, why: 'noset', text: 'There is no such set.' }
  const space = roomSpace(room)
  const seen = new Set()
  const layouts = RECIPES[set.recipe]({ space, parts: set.parts })
    .filter((layout) => layout.ok && layout.placed.length > 0)
    .map((layout, index) => ({ layout, index }))
    .sort((a, b) => b.layout.score - a.layout.score || a.index - b.index)
    .map(({ layout }) => layout)
    .filter((layout) => {
      const key = signature(layout)
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .slice(0, MAX_OPTIONS)
  if (layouts.length === 0) return { ok: false, why: 'noroom', text: `There is not enough free floor for the ${set.title.toLowerCase()} set here, with the doors, windows and what is already in the room kept clear.` }
  return { ok: true, set, options: layouts.map((layout) => ({ pieces: layout.placed.map((p) => toPiece(p, style)), skipped: layout.skipped, score: layout.score })) }
}

// Auto-furnish: the set for what the room is for (or `setKey`), falling back to a smaller set when it will not fit. The same room and choices
// always give the same answer. `variant` picks one of the arrangements (it wraps round). `fallback: false` tries only the set asked for.
// -> { ok: true, set, fellBack, options, variant, pieces, skipped } or { ok: false, why, text }
export function autoFurnish(room, { setKey = null, variant = 0, style = 'catalogue', fallback = true } = {}) {
  const can = furnishability(room)
  if (!can.ok) return can
  const start = setKey ? setNamed(setKey) : autoSetFor(room)
  if (!start) {
    const named = roomUseOf(room)
    return { ok: false, why: 'unknown', text: named === 'service' ? 'There is nothing to suggest for a store, passage or utility room. You can still pick a set to add, or add pieces from the list.' : 'We cannot tell from its name what this room is for. Name it Bedroom, Living Room, Kitchen and so on, or pick a set to add.' }
  }
  let last = null
  for (let set = start, tried = 0; set && tried < FURNITURE_SETS.length; set = fallback && set.smaller ? setNamed(set.smaller) : null, tried++) {
    const result = furnishOptions(room, set.key, { style })
    if (result.ok) {
      const chosen = result.options[((variant % result.options.length) + result.options.length) % result.options.length]
      return { ok: true, set: result.set, fellBack: set.key !== start.key, options: result.options, variant: result.options.indexOf(chosen), pieces: chosen.pieces, skipped: chosen.skipped }
    }
    last = result
  }
  return last ?? { ok: false, why: 'noroom', text: 'There is not enough free floor here.' }
}
