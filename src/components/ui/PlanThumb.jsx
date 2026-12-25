// A small drawing of a plan: each room's floor and outline, for the cards of the ready-made homes.
export default function PlanThumb({ rooms, color, size = 84 }) {
  const width = Math.max(...rooms.map((r) => r.x + r.width))
  const height = Math.max(...rooms.map((r) => r.y + r.height))
  const margin = Math.max(width, height) * 0.03
  return (
    <svg
      viewBox={`${-margin} ${-margin} ${width + margin * 2} ${height + margin * 2}`}
      width={size}
      height={size}
      role="img"
      aria-label="Plan of the home"
      style={{ flex: 'none', display: 'block' }}
    >
      {rooms.map((r) => (
        <rect key={r.id} x={r.x} y={r.y} width={r.width} height={r.height} fill={r.floorColor} stroke={color.text} strokeWidth={Math.max(width, height) * 0.012} />
      ))}
    </svg>
  )
}
