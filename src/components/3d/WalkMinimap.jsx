import { useEffect, useMemo, useRef } from 'react'
import { radius } from '../../theme'
import { drawMinimap, minimapLayout, roomOnMap } from '../../utils/walkMinimap'

export const MAP_REDRAW_MS = 250 // the dot moves this often: a few times a second is plenty for a map, and costs next to nothing
const MAX_PIXEL_RATIO = 2

// The little map of the floor you are on, corner of the walk: your position and the way you face, the room you are in
// picked out, and a tap on another room takes you there. It draws on a small canvas (no outside library), and not at
// all while nothing on it has changed.
export default function WalkMinimap({ rooms, level, currentRoomId, presenceRef, offset, color, maxWidth, maxHeight, style, touch, onGoToRoom }) {
  const canvasRef = useRef(null)
  const layout = useMemo(() => minimapLayout(rooms, level, { maxWidth, maxHeight }), [rooms, level, maxWidth, maxHeight])
  const [offsetX, offsetZ] = offset

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas || !layout) return undefined
    const ratio = Math.min(MAX_PIXEL_RATIO, window.devicePixelRatio || 1)
    canvas.width = Math.round(layout.width * ratio)
    canvas.height = Math.round(layout.height * ratio)
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined
    ctx.scale(ratio, ratio)
    let drawn = null // what the last drawing showed, so an unchanged map is not drawn again
    const draw = () => {
      const you = presenceRef.current
      const at = you.active ? { x: you.x - offsetX, z: you.z - offsetZ, yaw: you.yaw ?? 0 } : null
      const key = at ? `${at.x.toFixed(2)}|${at.z.toFixed(2)}|${at.yaw.toFixed(2)}` : 'none'
      if (key === drawn) return
      drawn = key
      drawMinimap(ctx, layout, { you: at, currentRoomId, color })
    }
    draw()
    const timer = setInterval(draw, MAP_REDRAW_MS)
    return () => clearInterval(timer)
  }, [layout, currentRoomId, color, presenceRef, offsetX, offsetZ])

  if (!layout) return null

  const go = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const room = roomOnMap(layout, rooms, level, e.clientX - rect.left, e.clientY - rect.top)
    if (room && room.id !== currentRoomId) onGoToRoom(room)
  }
  const current = rooms.find((room) => room.id === currentRoomId)

  return (
    <div
      role="group"
      aria-label="Map of this floor"
      onPointerDown={(e) => e.stopPropagation()} // a press on the map is not a look-drag or a tap on the floor behind it
      style={{ position: 'absolute', zIndex: 1, padding: 6, background: color.bg, border: `1.5px solid ${color.text}`, borderRadius: radius.md, boxShadow: '0 2px 8px rgba(0,0,0,0.2)', opacity: 0.94, display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, ...style }}
    >
      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Map. ${current ? `You are in the ${current.name}.` : 'You are outside.'} ${touch ? 'Tap' : 'Click'} a room to go there.`}
        onClick={go}
        style={{ width: layout.width, height: layout.height, display: 'block', cursor: 'pointer', touchAction: 'manipulation' }}
      />
      <div style={{ fontSize: 10, lineHeight: '12px', color: color.muted, whiteSpace: 'nowrap', pointerEvents: 'none' }}>{touch ? 'Tap' : 'Click'} a room to go there</div>
    </div>
  )
}
