import { getLPolygon } from '../../constants/lshape'
import { isOverhead } from '../../utils/furnitureMount'
import { isOutside } from '../../utils/furnitureOutside'
import { roomEdges, spanOf } from '../../utils/roomSpace'

// A small drawing of one room from above, for the furnish dialog: its walls, the doors and windows, what is in it already (grey) and the
// pieces about to be added (in their colours). It is only a picture of what the dialog proposes: nothing here changes the plan.
// Drawn in the room's own metres, turned by nothing, whatever way the room is turned on the plan.
export default function FurnishPreview({ room, pieces, color, label }) {
  const { width, height } = room
  const pad = Math.max(width, height) * 0.04
  const outline = room.shape === 'L' ? getLPolygon(width, height, Math.min(room.notchWidth ?? 0, width), Math.min(room.notchHeight ?? 0, height)) : [{ x: 0, y: 0 }, { x: width, y: 0 }, { x: width, y: height }, { x: 0, y: height }]
  const stroke = Math.max(width, height) * 0.012
  const edges = roomEdges(room)
  const line = (edge, a, b) => (edge.axis === 'h' ? { x1: a, y1: edge.c, x2: b, y2: edge.c } : { x1: edge.c, y1: a, x2: edge.c, y2: b })
  const openings = (kind) =>
    (room[kind] ?? []).flatMap((item) => {
      const edge = edges.find((e) => e.key === item.wall)
      if (!edge) return []
      const [a, b] = spanOf(edge, item)
      return [{ id: item.id, ...line(edge, a, b) }]
    })
  const standing = (item, index, own) => {
    const turn = `rotate(${item.rotation ?? 0} ${item.x + item.width / 2} ${item.y + item.depth / 2})`
    return (
      <rect
        key={`${own ? 'new' : 'old'}-${item.id ?? index}`}
        x={item.x}
        y={item.y}
        width={item.width}
        height={item.depth}
        transform={turn}
        fill={own ? item.color : 'none'}
        fillOpacity={own ? 0.9 : 0}
        stroke={own ? color.text : color.muted}
        strokeWidth={stroke * (own ? 0.7 : 0.6)}
        strokeDasharray={isOverhead(item.type, item.height) ? `${stroke * 2} ${stroke * 1.5}` : undefined}
        rx={stroke}
      >
        <title>{item.label}</title>
      </rect>
    )
  }
  return (
    <svg
      viewBox={`${-pad} ${-pad} ${width + pad * 2} ${height + pad * 2}`}
      role="img"
      aria-label={label}
      style={{ display: 'block', width: '100%', maxHeight: 240, background: color.surface, borderRadius: 6 }}
    >
      <polygon points={outline.map((p) => `${p.x},${p.y}`).join(' ')} fill={color.bg} stroke={color.text} strokeWidth={stroke * 1.6} strokeLinejoin="round" />
      {openings('windows').map((w) => (
        <line key={`w-${w.id}`} x1={w.x1} y1={w.y1} x2={w.x2} y2={w.y2} stroke={color.brand} strokeWidth={stroke * 2.2} />
      ))}
      {openings('doors').map((d) => (
        <line key={`d-${d.id}`} x1={d.x1} y1={d.y1} x2={d.x2} y2={d.y2} stroke={color.bg} strokeWidth={stroke * 3} />
      ))}
      {(room.furniture ?? []).filter((item) => !isOutside(item.type)).map((item, i) => standing(item, i, false))}
      {pieces.map((item, i) => standing(item, i, true))}
    </svg>
  )
}
