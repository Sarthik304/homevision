// Is a piece of furniture standing where a door needs room? A door needs the patch of floor in front of it, as deep as
// the door is wide (its leaf swings through that, and people walk through it). Rectangular rooms only: the other shapes
// name their walls differently, and are left alone. Pure maths, in the room's own metres (x right, y down, from its top-left corner).

import { DOOR_PRESETS, isDoorless, presetLabel } from '../constants/openings'
import { openingRange } from './wallPlan2d'
import { blocksFloor } from './furnitureMount'

const TOUCH = 0.02 // metres: furniture that only brushes the patch is not in the way
export const WALKWAY = 0.9 // metres: how far in front of a doorway with no door in it is kept clear to walk through
export const LEAF = 1 // metres: the most a door leaf swings (a wide opening is a double or sliding door, not one huge leaf)

// the four corners of a piece of furniture, turned about its middle the way the plan draws it
export function footprint(item) {
  const cx = item.x + item.width / 2
  const cy = item.y + item.depth / 2
  const turn = ((item.rotation ?? 0) * Math.PI) / 180
  const cos = Math.cos(turn)
  const sin = Math.sin(turn)
  const hw = item.width / 2
  const hd = item.depth / 2
  return [[-hw, -hd], [hw, -hd], [hw, hd], [-hw, hd]].map(([x, y]) => ({ x: cx + x * cos - y * sin, y: cy + x * sin + y * cos }))
}

// the patch of floor in front of a door on one of a rectangular room's four walls: { x, y, w, h }, or null for any other wall
// (as deep as the door is wide, but no more than a metre; a walkway's depth for a doorway with no door in it)
export function doorZone(room, door) {
  const across = door.wall === 'top' || door.wall === 'bottom' ? room.width : door.wall === 'left' || door.wall === 'right' ? room.height : null
  if (across == null) return null
  const [from, to] = openingRange(across, door)
  const reach = Math.min(door.width, isDoorless(door) ? WALKWAY : LEAF) // (a door's leaf swings as far as it is wide)
  return {
    top: { x: from, y: 0, w: to - from, h: reach },
    bottom: { x: from, y: room.height - reach, w: to - from, h: reach },
    left: { x: 0, y: from, w: reach, h: to - from },
    right: { x: room.width - reach, y: from, w: reach, h: to - from },
  }[door.wall]
}

// whether a turned rectangle (its corners) and an upright one overlap by more than a brush (separating axes)
function overlapsZone(corners, zone) {
  const axes = [{ x: 1, y: 0 }, { x: 0, y: 1 }, { x: corners[1].x - corners[0].x, y: corners[1].y - corners[0].y }, { x: corners[3].x - corners[0].x, y: corners[3].y - corners[0].y }]
  const zoneCorners = [{ x: zone.x, y: zone.y }, { x: zone.x + zone.w, y: zone.y }, { x: zone.x + zone.w, y: zone.y + zone.h }, { x: zone.x, y: zone.y + zone.h }]
  return axes.every((axis) => {
    const length = Math.hypot(axis.x, axis.y)
    if (length === 0) return true
    const project = (points) => points.map((p) => (p.x * axis.x + p.y * axis.y) / length)
    const a = project(corners)
    const b = project(zoneCorners)
    return Math.min(...a) < Math.max(...b) - TOUCH && Math.min(...b) < Math.max(...a) - TOUCH
  })
}

// what to call a door in a warning: "the Main door", or "a doorway" for one with no kind
const nameOf = (door) => presetLabel(DOOR_PRESETS, door) ?? 'doorway'

// for each piece of furniture in the room that stands in front of one of its doors: the doors it is in the way of
// -> Map of furniture id -> [{ id, name }]
export function furnitureInTheWay(room) {
  const found = new Map()
  if (room.shape && room.shape !== 'rect') return found
  const zones = (room.doors ?? []).map((door) => ({ door, zone: doorZone(room, door) })).filter((z) => z.zone)
  ;(room.furniture ?? []).forEach((item) => {
    if (!blocksFloor(item.type)) return // (a fan or a light overhead, a curtain, an AC on the wall: not in the way of walking in)
    const corners = footprint(item)
    const blocked = zones.filter(({ zone }) => overlapsZone(corners, zone)).map(({ door }) => ({ id: door.id, name: nameOf(door) }))
    if (blocked.length) found.set(item.id, blocked)
  })
  return found
}

// the sentence for it: "In the way of the Main door." / "In the way of a doorway and the Bedroom door."
export function inTheWayText(doors) {
  const names = doors.map((d) => (d.name === 'doorway' ? 'a doorway' : `the ${d.name}`))
  const list = names.length > 1 ? `${names.slice(0, -1).join(', ')} and ${names.at(-1)}` : names[0]
  return `In the way of ${list}.`
}
