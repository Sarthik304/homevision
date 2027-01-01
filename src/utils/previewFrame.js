// What a furniture picture (components/ui/FurniturePreview.jsx) looks at, as plain numbers: the box a piece fills, where the camera stands
// so that the piece fills the picture with a little room round it, and how a soft-edged patch of wall or ceiling is faded. Framework-free
// and in metres, so the framing can be checked without a browser.
import { WALL_HEIGHT } from '../constants/levels'

export const PREVIEW_WIDTH = 192 // pixels: one size for every picture, made once and shown smaller (sharp on a phone's 3x screen at 56 px wide)
export const PREVIEW_HEIGHT = 144 // (4 : 3, the shape of the box FurniturePreview keeps in the list)
export const PREVIEW_ASPECT = PREVIEW_WIDTH / PREVIEW_HEIGHT
export const PREVIEW_FOV = 24 // degrees, top to bottom: a long lens, so a sofa is not bent out of shape near the camera
export const PREVIEW_MARGIN = 0.06 // the share of the picture left empty round the piece, on each side

const RAD = Math.PI / 180
const FLAT_BELOW = 0.1 // a piece lower than this, as a share of its longest side, is flat (a rug): seen from higher up, or it would be a line

// How the piece is built, which decides what is drawn for it: 'parts' (a list of simple parts), 'lego-bed' and 'lego-sofa' (the two first
// toys, drawn by hand in Room3D.jsx), 'box' (a plain coloured box: the table, the chair, a piece of a kind this version does not know)
// or 'custom' (the box you give a name and a size to: no picture of its own, it has no shape to show).
export function pieceKind(preset) {
  if (preset?.custom) return 'custom'
  if (Array.isArray(preset?.model)) return 'parts'
  if (preset?.model === 'lego-bed') return 'lego-bed'
  if (preset?.model === 'sofa') return 'lego-sofa'
  return 'box'
}

// the key one picture is kept under: a piece's type, and what would change how it looks (its size and colour, should the catalogue change)
export const previewKey = (preset) => `${preset.type}|${preset.width}|${preset.depth}|${preset.height}|${preset.color}`

// how high above the floor the underside of a piece is (the same rule as utils/furnitureMount.js bottomOf, read from the preset itself)
export function liftOf(preset) {
  if (preset.mount === 'ceiling') return Math.max(0, WALL_HEIGHT - preset.height)
  if (preset.mount === 'wall') return Math.max(0, Math.min(preset.elevation ?? 0, WALL_HEIGHT - preset.height))
  return 0
}

// the box one part fills, turned about the upright by `ry` degrees (its corners, so the turned box is held whole); [min, max]. A cylinder lying along z
// (`ax`) is drawn turned a quarter about x, which lands it in the same box as an upright one of the same width, height and depth.
export function partBox(part, width, height, depth) {
  const sx = part.w * width
  const sy = (part.h * height) / 2
  const sz = (part.d * depth) / 2
  const turn = (part.ry ?? 0) * RAD
  const cos = Math.abs(Math.cos(turn))
  const sin = Math.abs(Math.sin(turn))
  const hx = (sx / 2) * cos + sz * sin
  const hz = (sx / 2) * sin + sz * cos
  const cx = part.x * width
  const cy = part.y * height
  const cz = part.z * depth
  return [
    [cx - hx, cy - sy, cz - hz],
    [cx + hx, cy + sy, cz + hz],
  ]
}

// the box a piece fills in the picture's world: x across, y up, z towards the front; the middle of its footprint is the origin and its underside
// is at `liftOf` (a fan hangs near the ceiling, an AC is up the wall). A list of parts is measured part by part; anything else fills its size.
export function pieceBox(preset) {
  const { width, height, depth } = preset
  const lift = liftOf(preset)
  let min = [-width / 2, 0, -depth / 2]
  let max = [width / 2, height, depth / 2]
  if (pieceKind(preset) === 'parts' && preset.model.length > 0) {
    const boxes = preset.model.map((part) => partBox(part, width, height, depth))
    min = [0, 1, 2].map((k) => Math.min(...boxes.map((b) => b[0][k])))
    max = [0, 1, 2].map((k) => Math.max(...boxes.map((b) => b[1][k])))
  }
  return { min: [min[0], min[1] + lift, min[2]], max: [max[0], max[1] + lift, max[2]] }
}

// where the camera stands to look at a piece: from the front and a little to the right (three quarters), and from above for a piece on the floor
// (and higher for a flat one, a rug), from near eye height for one on the wall, from below for one on the ceiling, the way it is seen in a room
export function viewFor(preset, box = pieceBox(preset)) {
  const size = [0, 1, 2].map((k) => box.max[k] - box.min[k])
  const flat = size[1] < Math.max(size[0], size[2]) * FLAT_BELOW
  if (preset.mount === 'ceiling') return { azimuth: 32, elevation: -16 }
  if (preset.mount === 'wall') return { azimuth: 30, elevation: 12 }
  return { azimuth: 35, elevation: flat ? 52 : 28 }
}

const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const unit = (a) => {
  const n = Math.hypot(...a) || 1
  return [a[0] / n, a[1] / n, a[2] / n]
}

export const boxCorners = ({ min, max }) => [0, 1, 2, 3, 4, 5, 6, 7].map((i) => [i & 1 ? max[0] : min[0], i & 2 ? max[1] : min[1], i & 4 ? max[2] : min[2]])
export const boxMiddle = ({ min, max }) => [0, 1, 2].map((k) => (min[k] + max[k]) / 2)

// The camera that fits `box` in the picture: `azimuth` degrees round from the front (towards +x), `elevation` degrees above the level (negative: below),
// a lens of `fov` degrees top to bottom, and `margin` of the picture's width and height left free. It stands as close as the whole box allows, and the
// box is centred in the picture (the near corners of a box look bigger than the far ones, which pushes the middle off a little: a few rounds put it back).
// -> { position, target, fov, near, far, distance }
export function fitCamera(box, { azimuth = 35, elevation = 28, fov = PREVIEW_FOV, aspect = PREVIEW_ASPECT, margin = PREVIEW_MARGIN } = {}) {
  const az = azimuth * RAD
  const el = elevation * RAD
  const toCamera = [Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)]
  const forward = [-toCamera[0], -toCamera[1], -toCamera[2]]
  const right = unit(cross(forward, [0, 1, 0]))
  const up = cross(right, forward)
  const tanV = Math.tan((fov * RAD) / 2) * (1 - margin * 2)
  const tanH = tanV * aspect
  const middle = boxMiddle(box)
  const corners = boxCorners(box)
  let pan = [0, 0] // (along `right` and `up`, metres)
  let distance = 1
  for (let round = 0; round < 6; round++) {
    const target = [0, 1, 2].map((k) => middle[k] + right[k] * pan[0] + up[k] * pan[1])
    const seen = corners.map((corner) => {
      const d = sub(corner, target)
      return [dot(d, right), dot(d, up), dot(d, forward)]
    })
    distance = Math.max(0.2, ...seen.map(([x, y, z]) => Math.max(Math.abs(x) / tanH, Math.abs(y) / tanV) - z))
    distance = Math.max(distance, ...seen.map(([, , z]) => 0.1 - z)) // (never inside the box)
    const xs = seen.map(([x, , z]) => x / (distance + z))
    const ys = seen.map(([, y, z]) => y / (distance + z))
    const off = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2]
    if (Math.abs(off[0]) < 1e-4 && Math.abs(off[1]) < 1e-4) break
    pan = [pan[0] + off[0] * distance, pan[1] + off[1] * distance]
  }
  const target = [0, 1, 2].map((k) => middle[k] + right[k] * pan[0] + up[k] * pan[1])
  const radius = Math.hypot(...sub(box.max, box.min)) / 2
  return {
    position: [0, 1, 2].map((k) => target[k] + toCamera[k] * distance),
    target,
    fov,
    near: Math.max(0.05, distance - radius * 1.5),
    far: distance + radius * 2 + 10,
    distance,
    radius,
  }
}

// where a picture's corners land, as -1 to 1 across and up the picture (for checking a fit): [[x, y], ...]
export function project(camera, point) {
  const forward = unit(sub(camera.target, camera.position))
  const right = unit(cross(forward, [0, 1, 0]))
  const up = cross(right, forward)
  const d = sub(point, camera.position)
  const depth = dot(d, forward)
  const tanV = Math.tan((camera.fov * RAD) / 2)
  return [dot(d, right) / (depth * tanV * PREVIEW_ASPECT), dot(d, up) / (depth * tanV)]
}

// The light for a picture, as directions to stand the lights in, round the box's middle: the key light from the front-left and above (the camera is
// front-right, so the shaded side is the far one and the shadow falls behind and to the right), a fill on the other side, a rim from behind.
// A piece on the ceiling is lit from the level instead, because its underside is what is seen.
export function lightRig(preset) {
  const aim = (az, el) => [Math.sin(az * RAD) * Math.cos(el * RAD), Math.sin(el * RAD), Math.cos(az * RAD) * Math.cos(el * RAD)]
  const ceiling = preset.mount === 'ceiling'
  return {
    key: aim(-42, ceiling ? 12 : 52),
    fill: aim(62, ceiling ? 4 : 18),
    rim: aim(170, 30),
  }
}

// How much of a patch of wall or ceiling shows, at `u` and `v` across and up it (0 to 1): full in the middle and fading to nothing at the edges, so
// it reads as a piece of wall that carries on, not as a board. `fade` is how much of each side the fade takes.
export function patchAlpha(u, v, fade = 0.4) {
  const edge = (t) => {
    const s = Math.min(1, Math.max(0, Math.min(t, 1 - t) / fade))
    return s * s * (3 - 2 * s)
  }
  return edge(u) * edge(v)
}

// the patch drawn behind a piece fixed to a wall, or over one hung from the ceiling: the piece's box, and room on every side to fade out in
export function patchBox(box, kind) {
  const w = box.max[0] - box.min[0]
  const h = box.max[1] - box.min[1]
  const d = box.max[2] - box.min[2]
  const room = Math.max(0.2, Math.max(w, kind === 'wall' ? h : d) * 0.45)
  return kind === 'wall'
    ? { x: (box.min[0] + box.max[0]) / 2, y: (box.min[1] + box.max[1]) / 2, z: box.min[2] - 0.01, width: w + room * 2, height: h + room * 2 }
    : { x: (box.min[0] + box.max[0]) / 2, y: box.max[1] + 0.01, z: (box.min[2] + box.max[2]) / 2, width: w + room * 2, depth: d + room * 2 }
}
