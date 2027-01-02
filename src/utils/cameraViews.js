// Ready-made camera angles for the 3D view, and the maths that moves the camera from one angle to another. A "view" is where the
// camera stands and what it looks at: { position: [x, y, z], target: [x, y, z] }, in the 3D scene's metres. Nothing here is part of
// a design (see savedViews.js for the angles people keep); it only decides where the camera goes.
import { NEAR_MIN } from './depthRange'
import { fitCameraToBox } from './cameraFit'

// the ways to look at the house: which side the camera stands on (from the house's middle to the camera) and how high
// (`margin` is how much room is left round the house: the corner is how the view opens, and the others leave a little more, since the
// buttons over the view would otherwise sit on the edges of a house that fills it)
export const VIEW_PRESETS = [
  { key: 'corner', label: 'Corner', title: 'From a corner, a little above: how the 3D view opens', direction: [1, 1, 1], margin: 1.12 },
  // (a hair off straight above, so "up the screen" still means up the plan)
  { key: 'top', label: 'Top', title: 'Straight down on the house, the way the plan is drawn', direction: [0, 1, 0.0001], margin: 1.3 },
  { key: 'front', label: 'Front', title: 'Face on, from the bottom edge of the plan, a little above', direction: [0, 0.2, 1], margin: 1.25 },
  { key: 'side', label: 'Side', title: 'From the right-hand side of the plan, a little above', direction: [1, 0.2, 0], margin: 1.25 },
]
// looking at one room: steeper than the corner, so the walls in front do not hide the room
export const ROOM_VIEW = { direction: [0.5, 1.3, 0.7], margin: 1.3 }

export const GLIDE_SECONDS = 0.7 // how long the camera takes to get to a new angle

const round = (n) => Math.round(n * 100) / 100

// The camera for a box ({ width, depth, height }, standing on the floor at `at` = [x, y, z], the middle of its base): seen from
// `direction`, as close as still shows all of it. `lens` is { fovDegrees, aspect }; the distance stays within `limits`.
export function viewOfBox(box, direction, lens, { at = [0, 0, 0], limits = {}, margin } = {}) {
  const fit = fitCameraToBox(box, { ...lens, direction, ...(margin ? { margin } : {}) })
  const view = {
    position: [fit.position[0] + at[0], fit.position[1] + at[1], fit.position[2] + at[2]],
    target: [fit.target[0] + at[0], fit.target[1] + at[1], fit.target[2] + at[2]],
  }
  return withinDistance(view, limits)
}

export const presetOf = (key) => VIEW_PRESETS.find((preset) => preset.key === key) ?? VIEW_PRESETS[0]

// the same view, pulled in or pushed out along the line of sight so the camera is no nearer than `minDistance`, no farther than `maxDistance`
export function withinDistance({ position, target }, { minDistance = 0, maxDistance = Infinity } = {}) {
  const offset = [position[0] - target[0], position[1] - target[1], position[2] - target[2]]
  const distance = Math.hypot(...offset)
  if (distance === 0) return { position, target }
  const wanted = Math.min(maxDistance, Math.max(minDistance, distance))
  if (wanted === distance) return { position, target }
  const k = wanted / distance
  return { position: [target[0] + offset[0] * k, target[1] + offset[1] * k, target[2] + offset[2] * k], target }
}

// which way the camera looks from, as a direction (target -> camera), so a new box can be fitted from the same side
export function directionOf({ position, target }) {
  return [position[0] - target[0], position[1] - target[1], position[2] - target[2]]
}

// A view as the camera goes round its target: distance, sideways angle and how far down it looks from straight above.
// Moving between two views this way swings the camera round the house instead of straight through it.
function toOrbit({ position, target }) {
  const [x, y, z] = directionOf({ position, target })
  const radius = Math.hypot(x, y, z) || 1
  return { target, radius, polar: Math.acos(Math.min(1, Math.max(-1, y / radius))), azimuth: Math.atan2(x, z) }
}

function fromOrbit({ target, radius, polar, azimuth }) {
  const flat = radius * Math.sin(polar)
  return { target, position: [target[0] + flat * Math.sin(azimuth), target[1] + radius * Math.cos(polar), target[2] + flat * Math.cos(azimuth)] }
}

// a view `t` of the way (0 to 1) from `a` to `b`, going round the target by the shorter way
export function blendViews(a, b, t) {
  const from = toOrbit(a)
  const to = toOrbit(b)
  let turn = to.azimuth - from.azimuth
  turn -= Math.round(turn / (2 * Math.PI)) * 2 * Math.PI // (the short way round)
  const mix = (p, q) => p + (q - p) * t
  return fromOrbit({
    target: [mix(from.target[0], to.target[0]), mix(from.target[1], to.target[1]), mix(from.target[2], to.target[2])],
    radius: mix(from.radius, to.radius),
    polar: mix(from.polar, to.polar),
    azimuth: from.azimuth + turn * t,
  })
}

export const easeInOut = (t) => t * t * (3 - 2 * t)

// the room as a box standing on its floor: how big it looks from above (turned rooms are wider that way) and the middle of its base,
// in the house's own coordinates (the floor's height is `lift` higher when the floors are spread apart)
export function roomBox(room, { elevation = 0, offset = [0, 0], wallHeight = 3 } = {}) {
  const turn = ((room.rotation ?? 0) * Math.PI) / 180
  const cos = Math.abs(Math.cos(turn))
  const sin = Math.abs(Math.sin(turn))
  return {
    box: { width: room.width * cos + room.height * sin, depth: room.width * sin + room.height * cos, height: wallHeight },
    at: [room.x + room.width / 2 + offset[0], elevation, room.y + room.height / 2 + offset[1]],
  }
}

// Points a camera at a view for a moment, to draw a picture from there; the returned function puts the camera back exactly as it was.
// (It does not touch the orbit controls, so whoever is looking around does not notice.)
export function aimCamera(camera, { position, target }) {
  const saved = { position: camera.position.clone(), quaternion: camera.quaternion.clone(), near: camera.near }
  camera.position.set(...position)
  camera.lookAt(...target)
  camera.near = Math.min(camera.near, NEAR_MIN) // (the live view's near plane may suit where the camera is now, not where this picture is taken from)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld(true)
  return () => {
    camera.position.copy(saved.position)
    camera.quaternion.copy(saved.quaternion)
    camera.near = saved.near
    camera.updateProjectionMatrix()
    camera.updateMatrixWorld(true)
  }
}

// a view with its numbers rounded to centimetres, for keeping
export const roundView = ({ position, target }) => ({ position: position.map(round), target: target.map(round) })
