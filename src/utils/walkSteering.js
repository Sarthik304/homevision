// Tap-to-walk: where a tap on the view lands on the floor, and how to turn and step toward it.
// Framework-free so it can be tested without a 3D scene. Yaw follows the walkthrough's convention:
// yaw 0 faces -Z, and the facing direction is (-sin yaw, -cos yaw).

export const MAX_TAP_DISTANCE = 8 // px a pointer may wander and still count as a tap, not a look-drag
export const MAX_TAP_MS = 350
export const MAX_WALK_TARGET = 14 // metres: a tap further off than this (or at the sky) is ignored
export const ARRIVED_WITHIN = 0.2 // metres

export const isTap = ({ distance, ms }) => distance <= MAX_TAP_DISTANCE && ms <= MAX_TAP_MS

// A double-tap (or double-click) on the view: a second tap within this long, and this close to the first, which is how the 3D view
// tells a double-click on a wall from two single ones. In the walkthrough it edits what you point at instead of walking to it.
export const DOUBLE_TAP_MS = 350
export const DOUBLE_TAP_DISTANCE = 30 // px between the two taps (a finger lands in a slightly different place the second time)
export const isDoubleTap = (first, second) =>
  Boolean(first) && second.time - first.time <= DOUBLE_TAP_MS && Math.hypot(second.x - first.x, second.y - first.y) <= DOUBLE_TAP_DISTANCE

// where a ray from `origin` along `direction` meets the floor (y = 0), as { x, z }, or null if it
// points at or above the horizon, or lands too far away to walk to
export function floorPointFromRay(origin, direction, maxDistance = MAX_WALK_TARGET) {
  if (direction.y >= -1e-6) return null
  const t = -origin.y / direction.y
  if (t <= 0) return null
  const x = origin.x + direction.x * t
  const z = origin.z + direction.z * t
  return Math.hypot(x - origin.x, z - origin.z) > maxDistance ? null : { x, z }
}

const wrapAngle = (angle) => Math.atan2(Math.sin(angle), Math.cos(angle)) // into -π…π

// One frame of heading for the target: turn toward it by at most `maxTurn` radians, and say how much
// to step forward (0-1) — nothing while still facing well away, full speed once lined up.
export function steerToward(position, yaw, target, maxTurn) {
  const dx = target.x - position.x
  const dz = target.z - position.z
  const distance = Math.hypot(dx, dz)
  if (distance < 1e-6) return { yaw, forward: 0, distance }
  const wanted = Math.atan2(-dx, -dz)
  const difference = wrapAngle(wanted - yaw)
  const turn = Math.max(-maxTurn, Math.min(maxTurn, difference))
  const left = Math.abs(difference - turn)
  return { yaw: yaw + turn, forward: Math.max(0, 1 - left / (Math.PI / 2)), distance }
}
