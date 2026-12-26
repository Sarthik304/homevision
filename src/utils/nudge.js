// Moving what is selected on the plan with the arrow keys: how far one press goes, and where a room or a piece of furniture lands.
// Framework-free for unit testing. Geometry is kept in metres whatever unit the plan shows (see units.js).
import { METERS_PER_FOOT } from './units'
import { tidy } from './snapGrid'
import { holdPiece } from './furnitureOutside'

const INCH = METERS_PER_FOOT / 12

// the arrow keys, as the way they push: [across, down]
export const ARROW_DIRECTIONS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }

// how far a press goes, in metres: `small` for a plain press, `big` with Shift held.
// With no grid it is 1 inch / 1 cm, and 6 inches / 10 cm with Shift (a plan in metres counts in centimetres, any other in inches).
// With the grid on a press is one grid step, so a room goes from line to line, and Shift is five of them. `grid` is that step in
// metres (null when the grid is off): rooms are put on its lines; a piece of furniture just moves that far.
export function nudgeSteps(unit, gridMetres = null) {
  if (gridMetres) return { small: tidy(gridMetres), big: tidy(gridMetres * 5), grid: gridMetres }
  return unit === 'm' ? { small: 0.01, big: 0.1, grid: null } : { small: tidy(INCH), big: tidy(6 * INCH), grid: null }
}

const EPS = 1e-6

// where `value` ends up after a press in direction `way` (-1 or 1): `step` further along, or with the grid on the next line of it
// in that direction (so a room that is a little off the grid lands on it) and then the rest of the step
export function nudgeValue(value, way, { step, grid = null }) {
  if (!way) return value
  if (!grid) return tidy(value + way * step)
  const lines = value / grid
  const first = way > 0 ? (Math.floor(lines + EPS) + 1) * grid : (Math.ceil(lines - EPS) - 1) * grid
  return tidy(first + way * Math.max(0, step - grid))
}

// the same push in a room's own directions, for a room turned on the plan (screen right is not the room's right any more)
export function inRoomDirections([dx, dy], rotation = 0) {
  const turn = ((rotation % 360) + 360) % 360
  if (turn === 0) return [dx, dy]
  const rad = (-turn * Math.PI) / 180
  const clean = (n) => (Math.abs(n) < 1e-9 ? 0 : n)
  return [clean(dx * Math.cos(rad) - dy * Math.sin(rad)), clean(dx * Math.sin(rad) + dy * Math.cos(rad))]
}

const lockedMessage = (rooms, group) =>
  group
    ? `“${rooms[0].name}” is locked, so the group can’t be moved — unlock it first.`
    : `“${rooms[0].name}” is locked — unlock it to move it.`

// What one arrow press does to the selection: a piece of furniture when one is picked, else the selected rooms.
// -> null (nothing to move), { locked: 'message' } (a locked room is in the way), { kind: 'rooms', moves: [{ id, x, y }] } or
// { kind: 'furniture', roomId, furnitureId, x, y }; either with `same: true` when nothing would move (a piece at the room's wall).
export function planNudge(state, key, { shift = false, unit = 'ft', gridMetres = null } = {}) {
  const direction = ARROW_DIRECTIONS[key]
  if (!direction) return null
  const steps = nudgeSteps(unit, gridMetres)
  const step = shift ? steps.big : steps.small
  const { rooms, selectedRoomId, selectedRoomIds = [], selectedFurnitureId } = state

  if (selectedFurnitureId) {
    const room = rooms.find((r) => (r.furniture ?? []).some((f) => f.id === selectedFurnitureId))
    const item = room?.furniture.find((f) => f.id === selectedFurnitureId)
    if (item) {
      const [dx, dy] = inRoomDirections(direction, room.rotation ?? 0)
      // (furniture just moves: it is not put on the grid; kept inside the room, unless it is a car, a tree or the like)
      const kept = holdPiece(item.type, room, tidy(item.x + dx * step), tidy(item.y + dy * step), item.width, item.depth)
      const { x, y } = kept
      return { kind: 'furniture', roomId: room.id, furnitureId: item.id, x, y, same: x === item.x && y === item.y }
    }
  }

  const ids = selectedRoomIds.length > 0 ? selectedRoomIds : selectedRoomId ? [selectedRoomId] : []
  const picked = ids.map((id) => rooms.find((r) => r.id === id)).filter(Boolean)
  if (picked.length === 0) return null
  const locked = picked.filter((r) => r.locked)
  if (locked.length > 0) return { locked: lockedMessage(locked, picked.length > 1) }

  // the whole group goes the same way: its first room lands where the rule says (on a grid line, with the grid on) and the rest
  // keep their places around it
  const [dx, dy] = direction
  const anchor = picked[0]
  const along = (value, way) => nudgeValue(value, way, { step, grid: steps.grid }) - value
  const moveX = dx ? along(anchor.x, dx) : 0
  const moveY = dy ? along(anchor.y, dy) : 0
  const moves = picked.map((r) => ({ id: r.id, x: tidy(r.x + moveX), y: tidy(r.y + moveY) }))
  return { kind: 'rooms', moves, same: moves.every((m, i) => m.x === picked[i].x && m.y === picked[i].y) }
}

// the length of one press, in words ("1 in", "10 cm", "2 ft 6 in"), for the help panel
export function stepWords(metres, unit) {
  if (unit === 'm') {
    const cm = Math.round(metres * 1000) / 10
    return cm >= 100 ? `${Math.round(cm) / 100} m` : `${cm} cm`
  }
  const inches = Math.round((metres / INCH) * 10) / 10
  if (inches >= 12 && Number.isInteger(inches)) return inches % 12 === 0 ? `${inches / 12} ft` : `${Math.floor(inches / 12)} ft ${inches % 12} in`
  return `${inches} in`
}
