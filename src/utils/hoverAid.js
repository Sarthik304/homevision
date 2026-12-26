import { alongWall, bandPoints, boxPoints, openingUnder } from './hoverShapes'

// The soft highlight on whatever the mouse rests on: a room, a piece of furniture, a wall, or a door or window on one.
//
// It is ONE shape, on the plan's layer, that moves to wherever the mouse is. Nothing is drawn again from React as the mouse moves
// about: the shape under the mouse tells this where it is (see the handlers below), and only the highlight changes. It never takes a
// click or a touch (so it cannot get in the way of anything under it), and it is named 'editing-aid' (left out of the SVG drawing) and
// 'snap-aid' (hidden while the saved picture and the printed sheet are made), and has no points while it is off.
//
// A mouse only: where there is no hover (a touch screen) nothing here does anything, and an event from a finger or a pen is ignored.

export const NO_POINTS = []
let aid = null // the Konva line that is the highlight
let shownFor = null // what it is showing now (a key), so a mouse moving about on the same thing changes nothing

const canHover = () => typeof window !== 'undefined' && window.matchMedia?.('(hover: hover) and (pointer: fine)').matches === true
const fromMouse = (e) => canHover() && (e.evt?.pointerType ?? 'mouse') === 'mouse'

export const hoverAid = {
  attach(node) {
    aid = node
    shownFor = null
  },
  detach(node) {
    if (aid === node) aid = null
  },

  // shows the highlight over the shape `points` (flat [x, y, ...], in `node`'s own pixels) describes
  show(node, points, key) {
    if (!aid || points.length < 6) return
    if (key != null && key === shownFor && aid.visible()) return
    const layer = aid.getLayer()
    if (!layer) return
    const toLayer = node.getAbsoluteTransform(layer)
    const placed = []
    for (let i = 0; i < points.length; i += 2) {
      const p = toLayer.point({ x: points[i], y: points[i + 1] })
      placed.push(p.x, p.y)
    }
    aid.points(placed)
    aid.visible(true)
    shownFor = key ?? null
    layer.batchDraw()
  },

  hide() {
    shownFor = null
    if (!aid || !aid.visible()) return
    aid.visible(false)
    aid.points(NO_POINTS)
    aid.getLayer()?.batchDraw()
  },
}

// ---- what the shapes of the plan call, spread onto them ----

// a room's group: the pointer came over it or something in it. A selected room is not tinted (it has its own look), and shapes
// that show a highlight of their own (furniture, walls: they carry a `planKind`) are left to do so.
export function overRoom(e, roomId, selected) {
  if (!fromMouse(e) || selected || e.target.getAttr('planKind')) return
  const group = e.currentTarget
  const floor = group.getChildren()[0] // (the floor is drawn first: a Rect, or a Line round the corners of an L or four-sided room)
  if (!floor) return
  hoverAid.show(group, floor.className === 'Rect' ? boxPoints(floor.width(), floor.height()) : floor.points(), `room:${roomId}`)
}

// the pointer left a room's group or something in it: whatever comes next shows its own highlight
export const outOfRoom = () => hoverAid.hide()

// a piece of furniture (a Rect, turned about its middle)
export function overFurniture(e, furnitureId, selected) {
  if (!fromMouse(e) || selected) return
  hoverAid.show(e.target, boxPoints(e.target.width(), e.target.height()), `furniture:${furnitureId}`)
}

// A wall's click target, for the mouse moving along it: the door or window it is over, else the whole wall (not when it is the wall
// selected). `wall` is { key, from, to, openings: [{ id, start, end }] } with the openings in pixels along the wall.
export function overWall(e, wall, { selected = false } = {}) {
  if (!fromMouse(e)) return
  const at = e.target.getRelativePointerPosition()
  if (!at) return
  const opening = openingUnder(wall.openings, alongWall(wall.from, wall.to, at))
  if (opening) hoverAid.show(e.target, bandPoints(wall.from, wall.to, opening.start, opening.end, 8), `${wall.key}:${opening.id}`)
  else if (!selected) hoverAid.show(e.target, bandPoints(wall.from, wall.to, 0, Math.hypot(wall.to.x - wall.from.x, wall.to.y - wall.from.y), 6), `${wall.key}`)
  else hoverAid.hide()
}
