import { Fragment } from 'react'
import { Circle, Line, Rect } from 'react-konva'
import { SCALE } from '../../constants/floorPlan'
import { beamColour, beamCorners, beamLength, columnSize, holdColumn, isRoundColumn, markColour } from '../../utils/structure'
import FurnitureLabel from './FurnitureLabel'

// How the plan shows the structure marks. All are part of the drawing, not an editing aid, so they are in the saved picture, the printed sheet
// and the SVG: a column is a solid square or circle, a wall marked load-bearing is striped in orange with "Load-bearing" beside it, and a beam is a
// dashed purple band (it is above the floor, so dashed, as the plan shows what hangs overhead) with "Beam" along it.

const SNAP = 0.05 // metres: a dragged column settles on this grid
const HIT_MOUSE = 8 // how far past a column's edge a mouse can pick it up, in the plan's pixels
const HIT_TOUCH = 22 // and a finger (a column is only a few pixels across on a phone's plan)
const hitWidth = () => (typeof window !== 'undefined' && window.matchMedia?.('(pointer: coarse)').matches ? HIT_TOUCH : HIT_MOUSE)

const STRIPE = [2.5, 3.5] // the length of a stripe and of the gap after it, in the plan's pixels
const LABEL_THICKNESS = 12
const LABEL_LENGTH = 96
const MIN_LABEL_ROOM = 44 // a stretch of wall shorter than this has no room for the words

// The stripes over the solid stretches of one wall, and the words by the longest of them. `from` is where the wall starts and `u` the unit vector
// along it (in the plan's pixels), `n` the unit vector at right angles that the words are put on the side of, `shift` how far the wall's middle
// is along `n` from `from` (a wall built just inside its outline), `width` how thick the wall is drawn and `stretches` the parts of it with no
// door in them, as [start, end] along the wall.
export function LoadBearingMark({ from, u, n, shift = 0, width, stretches, color }) {
  const ink = markColour(color)
  const at = (along, across) => [from.x + u[0] * along + n[0] * across, from.y + u[1] * along + n[1] * across]
  const longest = stretches.reduce((best, stretch) => (stretch[1] - stretch[0] > best[1] - best[0] ? stretch : best), [0, 0])
  const room = longest[1] - longest[0]
  const angle = (Math.atan2(u[1], u[0]) * 180) / Math.PI
  const upright = angle > 90 || angle <= -90 ? angle + 180 : angle // (the words are never upside down)
  const [labelX, labelY] = at((longest[0] + longest[1]) / 2, shift + width / 2 + LABEL_THICKNESS / 2 + 3)
  return (
    <>
      {stretches.map(([start, end], i) => {
        const [x1, y1] = at(start, shift)
        const [x2, y2] = at(end, shift)
        return <Line key={`stripe-${i}`} points={[x1, y1, x2, y2]} stroke={ink} strokeWidth={width + 2} dash={STRIPE} listening={false} name="load-bearing-stripe" />
      })}
      {room >= MIN_LABEL_ROOM && (
        <FurnitureLabel text="Load-bearing" x={labelX} y={labelY} width={Math.min(LABEL_LENGTH, room - 6)} height={LABEL_THICKNESS} rotation={upright} fill={ink} halo={color.bg} />
      )}
    </>
  )
}

// The room's columns, in the room's own pixels (its top-left corner is the origin). A click picks one (and the room), a drag moves it, kept inside
// the room. `onSelect(roomId, columnId)` and `onMove(roomId, columnId, { x, y })` are the editor's; `cursor` is the mouse-pointer props for a
// shape that can be dragged.
export function RoomColumns({ room, selectedColumnId, color, onSelect, onMove, cursor = {} }) {
  return (room.columns ?? []).map((column) => {
    const side = columnSize(column) * SCALE
    const selected = column.id === selectedColumnId
    const where = (e) => {
      const held = holdColumn(room, { ...column, x: e.target.x() / SCALE, y: e.target.y() / SCALE })
      e.target.x(held.x * SCALE)
      e.target.y(held.y * SCALE)
      return held
    }
    const settle = (e) => {
      const held = where(e)
      onMove(room.id, column.id, { x: Math.round(held.x / SNAP) * SNAP, y: Math.round(held.y / SNAP) * SNAP })
    }
    const pick = (e) => {
      e.cancelBubble = true
      onSelect(room.id, column.id)
    }
    const common = {
      name: 'plan-column',
      x: column.x * SCALE,
      y: column.y * SCALE,
      fill: color.text,
      stroke: selected ? color.brand : color.bg,
      strokeWidth: selected ? 2.5 : 1,
      hitStrokeWidth: hitWidth(), // (a slim column is still easy to pick up)
      draggable: true,
      onClick: pick,
      onTap: pick,
      onDragMove: where,
      onDragEnd: settle,
      ...cursor,
    }
    return isRoundColumn(column) ? <Circle key={column.id} radius={side / 2} {...common} /> : <Rect key={column.id} offsetX={side / 2} offsetY={side / 2} width={side} height={side} {...common} />
  })
}

// The room's beams, in the room's own pixels (its top-left corner is the origin): each a faint band with a dashed edge, along the line from one end to
// the other, drawn over everything in the room as the plan draws what is overhead. They take no clicks (listening is off), so what is under them
// is still what is picked up and dragged; a beam is picked in the Structure card, and the one picked is outlined in the brand colour.
const BEAM_DASH = [5, 3]
const BEAM_LABEL_THICKNESS = 12
const MIN_BEAM_LABEL_ROOM = 44 // a beam shorter than this (in pixels) has no room for the word
const BEAM_LABEL_LENGTH = 40

export function RoomBeams({ room, selectedBeamId, color }) {
  const ink = beamColour(color)
  return (room.beams ?? []).map((beam) => {
    const points = beamCorners(beam).flatMap((corner) => [corner.x * SCALE, corner.y * SCALE])
    const selected = beam.id === selectedBeamId
    const lengthPx = beamLength(beam) * SCALE
    const angle = (Math.atan2(beam.y2 - beam.y1, beam.x2 - beam.x1) * 180) / Math.PI
    const upright = angle > 90 || angle <= -90 ? angle + 180 : angle // (the word is never upside down)
    return (
      <Fragment key={beam.id}>
        <Line points={points} closed fill={ink} opacity={0.18} listening={false} name="plan-beam" />
        <Line points={points} closed stroke={selected ? color.brand : ink} strokeWidth={selected ? 2.2 : 1.3} dash={BEAM_DASH} lineJoin="round" listening={false} name="plan-beam-edge" />
        {lengthPx >= MIN_BEAM_LABEL_ROOM && (
          <FurnitureLabel text="Beam" x={((beam.x1 + beam.x2) / 2) * SCALE} y={((beam.y1 + beam.y2) / 2) * SCALE} width={Math.min(BEAM_LABEL_LENGTH, lengthPx - 6)} height={BEAM_LABEL_THICKNESS} rotation={upright} fill={ink} halo={color.bg} />
        )}
      </Fragment>
    )
  })
}
