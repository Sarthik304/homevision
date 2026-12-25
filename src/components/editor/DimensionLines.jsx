import { forwardRef } from 'react'
import { Group, Line, Rect, Text } from 'react-konva'
import { SCALE, PADDING } from '../../constants/floorPlan'
import { LABEL_FONT, LABEL_LINE, roomLabel } from '../../utils/roomLabels'
import { CHAR_WIDTH, DIMENSION_GAP, LABEL_HEIGHT, houseExtent, wallLabels, wallLengthText, wallSegments } from '../../utils/dimensionLines'

const TICK = 5 // pixels either way of a dimension line's end
const TEXT_SIZE = 11

// one dimension line: a line with a tick at each end and its length in a pill on top, drawn at its own screen size
// round a middle point, running across or (turned a quarter) up and down; `length` is in screen pixels
function Dimension({ x, y, length, text, vertical, zoom, color }) {
  const width = text.length * CHAR_WIDTH + 10
  if (length < width + 16) return null // too short on screen to carry its own number
  return (
    <Group x={x} y={y} rotation={vertical ? -90 : 0} scaleX={1 / zoom} scaleY={1 / zoom}>
      <Line points={[-length / 2, 0, length / 2, 0]} stroke={color.muted} strokeWidth={1.25} />
      <Line points={[-length / 2, -TICK, -length / 2, TICK]} stroke={color.muted} strokeWidth={1.25} />
      <Line points={[length / 2, -TICK, length / 2, TICK]} stroke={color.muted} strokeWidth={1.25} />
      <Rect x={-width / 2} y={-LABEL_HEIGHT / 2} width={width} height={LABEL_HEIGHT} fill={color.bg} cornerRadius={3} />
      <Text text={text} x={-width / 2} y={-LABEL_HEIGHT / 2} width={width} height={LABEL_HEIGHT} align="center" verticalAlign="middle" wrap="none" fontSize={TEXT_SIZE} fontStyle="bold" fill={color.text} />
    </Group>
  )
}

// The measurements on the plan, all drawn over everything else and out of the way of the pointer: the whole house's
// width (along the top) and depth (down the left), and the length of every wall of the selected rooms, written just
// inside it. Everything is worked out from the rooms as they are right now, so it follows a room being dragged or
// resized. The group is handed back so the picture saved from the plan can leave it out (it paints the house's
// own dimensions onto the picture).
const DimensionLines = forwardRef(function DimensionLines({ rooms, selectedRoomIds, unit, zoom, color, showRoomLabels }, ref) {
  const house = houseExtent(rooms)
  if (!house) return null
  const toPixels = SCALE * zoom
  const across = (house.right - house.left) * toPixels
  const down = (house.bottom - house.top) * toPixels
  const gap = DIMENSION_GAP / zoom

  const selected = rooms.filter((room) => selectedRoomIds.includes(room.id))
  return (
    <Group ref={ref} listening={false}>
      <Dimension
        x={((house.left + house.right) / 2) * SCALE + PADDING}
        y={house.top * SCALE + PADDING - gap}
        length={across}
        text={wallLengthText(house.right - house.left, unit)}
        zoom={zoom}
        color={color}
      />
      <Dimension
        x={house.left * SCALE + PADDING - gap}
        y={((house.top + house.bottom) / 2) * SCALE + PADDING}
        length={down}
        text={wallLengthText(house.bottom - house.top, unit)}
        vertical
        zoom={zoom}
        color={color}
      />

      {selected.flatMap((room) => {
        // keep clear of the room's own name and size, when they are showing
        const name = showRoomLabels ? roomLabel(room, unit, zoom) : null
        const avoid = name ? [{ x: name.x, y: name.y, width: name.width, height: name.lines.length * LABEL_LINE }] : []
        return wallLabels(wallSegments(room), unit, zoom, avoid).map((label, i) => (
          <Group key={`${room.id}-${i}`} x={label.x * SCALE + PADDING} y={label.y * SCALE + PADDING} scaleX={1 / zoom} scaleY={1 / zoom}>
            <Text
              text={label.text}
              x={-label.width / 2}
              y={-LABEL_HEIGHT / 2}
              width={label.width}
              height={LABEL_HEIGHT}
              align="center"
              verticalAlign="middle"
              wrap="none"
              fontSize={LABEL_FONT - 1}
              fontStyle="bold"
              fill={color.brand}
              stroke={color.bg} // a halo, so the number reads over furniture and any floor colour
              strokeWidth={3}
              lineJoin="round"
              fillAfterStrokeEnabled
              perfectDrawEnabled={false}
            />
          </Group>
        ))
      })}
    </Group>
  )
})

export default DimensionLines
