// The walkthrough's little map: a plan of the floor you are on, fitted into a box, with where you are on it.
// Framework-free, for testing; WalkMinimap draws what this works out.
import { levelOf } from '../constants/levels'
import { outlineOf, roomAt } from './walkPlaces'

export const MAP_PADDING = 6 // px of margin round the plan

// How the floor `level` of `rooms` is laid out in a box at most `maxWidth` × `maxHeight` px (the plan fills the box as far
// as its shape allows): { width, height, scale (px per metre), rooms: [{ id, name, fill, points: [[px, py]…] }], toMap(x, z)
// -> [px, py], toHouse(px, py) -> { x, z } } — or null when the floor has no rooms.
export function minimapLayout(rooms, level, { maxWidth, maxHeight, padding = MAP_PADDING }) {
  const onFloor = rooms.filter((room) => levelOf(room) === level)
  if (onFloor.length === 0) return null
  const outlines = onFloor.map((room) => outlineOf(room))
  const xs = outlines.flatMap((outline) => outline.map((p) => p.x))
  const zs = outlines.flatMap((outline) => outline.map((p) => p.z))
  const minX = Math.min(...xs)
  const minZ = Math.min(...zs)
  const spanX = Math.max(1, Math.max(...xs) - minX)
  const spanZ = Math.max(1, Math.max(...zs) - minZ)
  const scale = Math.min((maxWidth - padding * 2) / spanX, (maxHeight - padding * 2) / spanZ)
  const toMap = (x, z) => [padding + (x - minX) * scale, padding + (z - minZ) * scale]
  return {
    width: Math.ceil(spanX * scale + padding * 2),
    height: Math.ceil(spanZ * scale + padding * 2),
    scale,
    rooms: onFloor.map((room, i) => ({ id: room.id, name: room.name, fill: room.floorColor, points: outlines[i].map((p) => toMap(p.x, p.z)) })),
    toMap,
    toHouse: (px, py) => ({ x: minX + (px - padding) / scale, z: minZ + (py - padding) / scale }),
  }
}

// the room on floor `level` under a point (px, py) of the map, if any
export function roomOnMap(layout, rooms, level, px, py) {
  const { x, z } = layout.toHouse(px, py)
  return roomAt(rooms, level, x, z)
}

const WEDGE_REACH = 17 // px: how far the view cone on the map reaches
const WEDGE_HALF_ANGLE = 0.8 // radians either side of straight ahead
const DOT_RADIUS = 4.5

// Draws the map on a 2D canvas context, at the layout's size: each room filled with its floor colour and outlined as its
// walls, the room you are in picked out, and you as a dot with a cone for the way you face. `you` is { x, z, yaw } in house
// coordinates (or null before the walk has begun); yaw 0 faces -Z and you face (-sin yaw, -cos yaw), which on the plan
// (x across, z down) is the same direction on the map.
export function drawMinimap(ctx, layout, { you, currentRoomId, color }) {
  ctx.clearRect(0, 0, layout.width, layout.height)
  ctx.lineJoin = 'round'
  layout.rooms.forEach((room) => {
    ctx.beginPath()
    room.points.forEach(([px, py], i) => (i === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py)))
    ctx.closePath()
    ctx.fillStyle = room.fill ?? color.surface
    ctx.fill()
    if (room.id === currentRoomId) {
      ctx.fillStyle = color.brand
      ctx.globalAlpha = 0.3
      ctx.fill()
      ctx.globalAlpha = 1
    }
    ctx.strokeStyle = room.id === currentRoomId ? color.brand : color.text
    ctx.lineWidth = room.id === currentRoomId ? 2.5 : 1.25
    ctx.stroke()
  })
  if (!you) return
  const [px, py] = layout.toMap(you.x, you.z)
  const heading = Math.atan2(-Math.cos(you.yaw), -Math.sin(you.yaw)) // (the angle of the way you face, on the map)
  ctx.beginPath()
  ctx.moveTo(px, py)
  ctx.arc(px, py, WEDGE_REACH, heading - WEDGE_HALF_ANGLE, heading + WEDGE_HALF_ANGLE)
  ctx.closePath()
  ctx.fillStyle = color.brand
  ctx.globalAlpha = 0.35
  ctx.fill()
  ctx.globalAlpha = 1
  ctx.beginPath()
  ctx.arc(px, py, DOT_RADIUS, 0, Math.PI * 2)
  ctx.fillStyle = color.brand
  ctx.fill()
  ctx.lineWidth = 1.75
  ctx.strokeStyle = color.bg
  ctx.stroke()
}
