import { forwardRef } from 'react'
import { Group, Text } from 'react-konva'
import { SCALE, PADDING } from '../../constants/floorPlan'
import { LABEL_FONT, LABEL_LINE, roomLabel } from '../../utils/roomLabels'

// Each room's name and size written on the plan, over everything else and out of the way of the pointer. A
// label is drawn at its own screen size (the group is scaled back by the plan's zoom), so it stays readable
// at any zoom, and is left out of a room too small to hold it. The group is handed back so the picture saved
// from the plan can leave the labels out (it has its own, sized for the picture).
const RoomLabels = forwardRef(function RoomLabels({ rooms, unit, zoom, color }, ref) {
  return (
    <Group ref={ref} listening={false}>
      {rooms.map((room) => {
        const label = roomLabel(room, unit, zoom)
        if (!label) return null
        const top = (-label.lines.length * LABEL_LINE) / 2
        return (
          <Group key={room.id} x={label.x * SCALE + PADDING} y={label.y * SCALE + PADDING} scaleX={1 / zoom} scaleY={1 / zoom}>
            {label.lines.map((line, i) => (
              <Text
                key={i}
                text={line}
                x={-label.width / 2}
                y={top + i * LABEL_LINE}
                width={label.width}
                height={LABEL_LINE}
                align="center"
                verticalAlign="middle"
                wrap="none"
                fontSize={i === 0 ? LABEL_FONT : LABEL_FONT - 1}
                fontStyle={i === 0 ? 'bold' : 'normal'}
                fill={i === 0 ? color.text : color.muted}
                stroke={color.bg} // a halo, so the text reads over furniture and any floor colour
                strokeWidth={3}
                lineJoin="round"
                fillAfterStrokeEnabled
                perfectDrawEnabled={false}
              />
            ))}
          </Group>
        )
      })}
    </Group>
  )
})

export default RoomLabels
