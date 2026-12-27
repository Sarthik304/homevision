import { Line } from 'react-konva'
import { LOW_LINE_WIDTH, lowMarkColour, lowWallLayout, lowWallText } from '../../utils/lowWallMark'
import FurnitureLabel from './FurnitureLabel'

// How the plan shows a wall that is set lower than the rest: a dotted line along the wall's outer face, with "Low 1.2 m" written beside the longest
// solid stretch of it (where it goes is worked out in utils/lowWallMark.js). Both are part of the drawing, not an editing aid, so they are in the
// saved picture, the printed sheet and the SVG. They take no clicks (listening is off), so the wall stays what is picked up and dragged. A wall
// marked load-bearing keeps its orange stripes and words on the room side (see LoadBearingMark); this goes on the other side, so the two never overlap.
const DASH = [2.5, 2.5] // the length of a dash and of the gap after it, in the plan's pixels

// `metres` is how high the wall is and `unit` the plan's unit; the rest is as for lowWallLayout
export default function LowWallMark({ metres, unit, color, ...wall }) {
  const ink = lowMarkColour(color)
  const { lines, label } = lowWallLayout(wall)
  return (
    <>
      {lines.map((points, i) => (
        <Line key={`low-${i}`} points={points} stroke={ink} strokeWidth={LOW_LINE_WIDTH} dash={DASH} listening={false} name="low-wall-mark" />
      ))}
      {label && <FurnitureLabel text={lowWallText(metres, unit)} x={label.x} y={label.y} width={label.width} height={label.height} rotation={label.rotation} fill={ink} halo={color.bg} />}
    </>
  )
}
