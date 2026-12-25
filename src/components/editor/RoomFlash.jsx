import { useEffect, useRef } from 'react'
import Konva from 'konva'
import { Line } from 'react-konva'

// A brief wash of colour over a room that was just added, fading out, so it is plain where it landed.
// (Left out for anyone who has asked their device for less motion: the room is selected all the same.)
export default function RoomFlash({ points, color, onDone }) {
  const line = useRef(null)
  useEffect(() => {
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      onDone()
      return
    }
    const tween = new Konva.Tween({ node: line.current, duration: 1, opacity: 0, easing: Konva.Easings.EaseIn, onFinish: onDone })
    tween.play()
    return () => tween.destroy()
  }, []) // eslint-disable-line react-hooks/exhaustive-deps
  return <Line ref={line} name="room-flash" points={points} closed fill={color} stroke={color} strokeWidth={3} opacity={0.5} listening={false} />
}
