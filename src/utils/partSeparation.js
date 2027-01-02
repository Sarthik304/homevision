// Keeps two faces of one piece of furniture from sharing a plane.
//
// A piece is a handful of boxes (and cylinders) placed by fractions of its size. Where a door panel is flush with the body it is
// set in, or a shelf's back is as far back as the frame's, two faces of different colours lie in exactly the same plane. The graphics
// card cannot say which is in front, so it guesses pixel by pixel and the edge flickers as the view moves. `separateParts` gives the
// later of the two (the one drawn "on top" in the list) a face a hair proud of the other, so the same one always wins.
//
// Everything here is in metres; the parts go in and come out as fractions of the piece, like the catalogue's own.

export const PART_GAP = 0.0015 // metres: how far proud the winning face is put (far less than the eye can see, far more than depth rounding)
const MIN_OVERLAP = 0.0005 // metres: faces that only touch along an edge, or miss each other, cannot fight
const PASSES = 4 // a nudge can bring a face up against a third part's: a few passes settle them

const AXES = ['x', 'y', 'z']

// a part as a box in metres ({ min, max }, world axes) and which of its faces are flat and can fight:
// a box has all six, an upright cylinder its top and bottom, a lying one its front and back. A part that is turned by something other than
// a quarter turn, or is round, soft or pointed, has none.
function boundsOf(part, width, height, depth) {
  const turn = (((part.ry ?? 0) % 360) + 360) % 360
  if (turn % 90 !== 0) return null
  const quarter = (turn / 90) % 2 === 1
  const shape = part.s ?? 'box'
  const lyingDown = part.ax === 'z'
  // the part's size along the world's x, y and z (a quarter turn swaps its width and depth)
  let size
  if (lyingDown) {
    if (turn !== 0) return null // (a cylinder on its side and turned as well: leave it be)
    size = [part.w * width, part.h * height, part.d * depth]
  } else {
    size = quarter ? [part.d * depth, part.h * height, part.w * width] : [part.w * width, part.h * height, part.d * depth]
  }
  const centre = [part.x * width, part.y * height, part.z * depth]
  let faces
  if (shape === 'box') faces = [0, 1, 2]
  else if (shape === 'cyl') faces = [lyingDown ? 2 : 1]
  else return null
  return { centre, size, faces, quarter, lyingDown }
}

const lowOf = (b, k) => b.centre[k] - b.size[k] / 2
const highOf = (b, k) => b.centre[k] + b.size[k] / 2

// how far the two boxes overlap along axis k
const overlapOn = (a, b, k) => Math.min(highOf(a, k), highOf(b, k)) - Math.max(lowOf(a, k), lowOf(b, k))

// the parts with their faces moved apart (the same list back, untouched, when none needed it)
export function separateParts(parts, width, height, depth, gap = PART_GAP) {
  if (!Array.isArray(parts) || parts.length < 2) return parts
  const bounds = parts.map((part) => boundsOf(part, width, height, depth))
  let moved = false
  for (let pass = 0; pass < PASSES; pass++) {
    let again = false
    for (let i = 1; i < parts.length; i++) {
      const a = bounds[i]
      if (!a) continue
      for (let j = 0; j < i; j++) {
        const b = bounds[j]
        if (!b) continue
        for (const k of a.faces) {
          if (!b.faces.includes(k)) continue
          // the faces can only fight where the two parts cover the same patch of that plane
          const others = [0, 1, 2].filter((n) => n !== k)
          if (others.some((n) => overlapOn(a, b, n) <= MIN_OVERLAP)) continue
          for (const side of [1, -1]) {
            const mine = side > 0 ? highOf(a, k) : lowOf(a, k)
            const theirs = side > 0 ? highOf(b, k) : lowOf(b, k)
            const proud = side * (mine - theirs) // how far my face stands out beyond theirs (negative: it is behind it)
            if (Math.abs(mine - theirs) >= gap || proud >= gap - 1e-9) continue
            // lengthen my part outward until its face stands `gap` beyond theirs
            const push = gap - proud
            a.size[k] += push
            a.centre[k] += (side * push) / 2
            moved = true
            again = true
          }
        }
      }
    }
    if (!again) break
  }
  if (!moved) return parts
  return parts.map((part, i) => {
    const b = bounds[i]
    if (!b) return part
    const [sx, sy, sz] = b.size
    const [cx, cy, cz] = b.centre
    const swap = b.quarter && !b.lyingDown
    return {
      ...part,
      x: cx / width,
      y: cy / height,
      z: cz / depth,
      w: (swap ? sz : sx) / width,
      h: sy / height,
      d: (swap ? sx : sz) / depth,
    }
  })
}

// the pairs of parts (by index) that still share a plane, for the catalogue test: [] when the piece is clean
export function clashingParts(parts, width, height, depth, gap = PART_GAP) {
  const bounds = parts.map((part) => boundsOf(part, width, height, depth))
  const clashes = []
  for (let i = 0; i < parts.length; i++) {
    for (let j = i + 1; j < parts.length; j++) {
      const a = bounds[i]
      const b = bounds[j]
      if (!a || !b) continue
      for (const k of a.faces) {
        if (!b.faces.includes(k)) continue
        if ([0, 1, 2].some((n) => n !== k && overlapOn(a, b, n) <= MIN_OVERLAP)) continue
        for (const side of [1, -1]) {
          const mine = side > 0 ? highOf(a, k) : lowOf(a, k)
          const theirs = side > 0 ? highOf(b, k) : lowOf(b, k)
          if (Math.abs(mine - theirs) < gap * 0.999) clashes.push({ a: i, b: j, axis: AXES[k], side })
        }
      }
    }
  }
  return clashes
}
