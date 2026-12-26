import { Circle, Group, Line, Rect } from 'react-konva'

// The drawing on top of a catalogue piece's coloured outline in the 2D plan: a pooja unit's roof, a fan's blades, a washing
// machine's drum (shapes as fractions of the piece's footprint, see constants/furnitureFittings.js). It sits where the outline
// is, turned with it, and takes no clicks, so the outline stays what is picked up and dragged. Only rectangles, circles and
// lines are used, which are the shapes the SVG and DXF downloads understand. Each is drawn straight onto the plan
// (`perfectDrawEnabled` off): a see-through shape with both a fill and an outline would otherwise be drawn on a second
// canvas the size of the whole plan and copied over, which on a phone's sharp screen costs far more than the shape.

const FILLS = { light: { fill: '#ffffff', opacity: 0.6 }, dark: { fill: '#000000', opacity: 0.35 } }
const OUTLINE_ONLY = { opacity: 0.8 }

// `x`, `y` is the middle of the piece and `width`, `height` its size, in the plan's pixels
export default function FurniturePlanArt({ plan, x, y, width, height, rotation, stroke }) {
  const shorter = Math.min(width, height)
  return (
    <Group name="furniture-art" x={x} y={y} offsetX={width / 2} offsetY={height / 2} rotation={rotation} listening={false}>
      {plan.map((shape, i) => {
        const look = { stroke, strokeWidth: 1, perfectDrawEnabled: false, ...(FILLS[shape.fill] ?? OUTLINE_ONLY) }
        if (shape.k === 'rect') {
          return <Rect key={i} x={shape.x * width} y={shape.y * height} width={shape.w * width} height={shape.h * height} cornerRadius={1} {...look} />
        }
        if (shape.k === 'circle') {
          return <Circle key={i} x={shape.x * width} y={shape.y * height} radius={shape.r * shorter} {...look} />
        }
        return <Line key={i} points={shape.pts.map((value, n) => value * (n % 2 === 0 ? width : height))} closed={shape.closed === true} lineJoin="round" {...look} />
      })}
    </Group>
  )
}
