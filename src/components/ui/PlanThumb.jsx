import { getRoomWorldPolygon } from '../../utils/quadGeometry'

// A small drawing of a plan: each room's floor and outline, for the cards of the ready-made homes and of the saved designs.
// Rooms of any shape and turn are drawn (an L, a four-sided room, a room turned to any angle), and the picture is fitted to
// the rooms wherever they sit. `size` is the square it fits into (a number of pixels, or "100%" to fill its container).
export default function PlanThumb({ rooms, color, size = 84, label = 'Plan of the home' }) {
  const shapes = rooms.map((room) => ({ id: room.id, fill: room.floorColor ?? color.surface, points: getRoomWorldPolygon(room) }))
  const xs = shapes.flatMap((shape) => shape.points.map((p) => p.x))
  const ys = shapes.flatMap((shape) => shape.points.map((p) => p.y))
  const left = xs.length ? Math.min(...xs) : 0
  const top = ys.length ? Math.min(...ys) : 0
  const width = xs.length ? Math.max(...xs) - left : 1
  const height = ys.length ? Math.max(...ys) - top : 1
  const span = Math.max(width, height, 0.1)
  const margin = span * 0.03
  return (
    <svg
      viewBox={`${left - margin} ${top - margin} ${width + margin * 2} ${height + margin * 2}`}
      width={size}
      height={size}
      role="img"
      aria-label={label}
      style={{ flex: 'none', display: 'block' }}
    >
      {shapes.map((shape, i) => (
        <polygon
          key={`${shape.id}-${i}`}
          points={shape.points.map((p) => `${p.x},${p.y}`).join(' ')}
          fill={shape.fill}
          stroke={color.text}
          strokeWidth={span * 0.012}
          strokeLinejoin="round"
        />
      ))}
    </svg>
  )
}
