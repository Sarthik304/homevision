import { Text } from 'react-konva'
import { FURNITURE_LABEL } from '../../utils/konvaSvg'
import { labelFit } from '../../utils/furnitureLabel'

// A custom item's name written on its box in the 2D plan: along the longer side of the box, turned with it, in a size that fits the box
// (it grows with the plan's zoom, like the box). Nothing is written on a box too small to hold a readable name. It takes no clicks, so the
// box stays what is picked up and dragged. `x`, `y` is the middle of the box and `width`, `height` its size, in the plan's pixels.
export default function FurnitureLabel({ text, x, y, width, height, rotation, fill, halo }) {
  const fit = labelFit(width, height)
  if (!fit || !text) return null
  return (
    <Text
      name={FURNITURE_LABEL}
      text={text}
      x={x}
      y={y}
      offsetX={fit.length / 2}
      offsetY={fit.thickness / 2}
      rotation={rotation + fit.turn}
      width={fit.length}
      height={fit.thickness}
      align="center"
      verticalAlign="middle"
      wrap="none"
      ellipsis
      fontSize={fit.size}
      fontStyle="bold"
      fill={fill}
      stroke={halo}
      strokeWidth={fit.size / 4}
      lineJoin="round"
      fillAfterStrokeEnabled
      perfectDrawEnabled={false}
      listening={false}
    />
  )
}
