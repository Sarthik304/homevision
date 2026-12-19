import { useRef, useState } from 'react'
import { joystickInput } from '../../utils/joystick'

const KNOB_FRACTION = 0.42 // knob diameter as a share of the stick's

// An on-screen walking stick for touch screens: put a thumb on it and push the way you want to go —
// further is faster. Writes forward/strafe (-1…1) into `moveInputRef`, which the walkthrough reads
// every frame.
export default function WalkJoystick({ moveInputRef, size, color }) {
  const activePointer = useRef(null)
  const [knob, setKnob] = useState({ x: 0, y: 0 })
  const knobSize = size * KNOB_FRACTION
  const travel = (size - knobSize) / 2

  const push = (e) => {
    const rect = e.currentTarget.getBoundingClientRect()
    const input = joystickInput(e.clientX - (rect.left + rect.width / 2), e.clientY - (rect.top + rect.height / 2), travel)
    moveInputRef.current.forward = input.forward
    moveInputRef.current.strafe = input.strafe
    setKnob({ x: input.knobX, y: input.knobY })
  }

  const release = (e) => {
    if (activePointer.current !== e.pointerId) return
    activePointer.current = null
    moveInputRef.current.forward = 0
    moveInputRef.current.strafe = 0
    setKnob({ x: 0, y: 0 })
  }

  return (
    <div
      role="application"
      aria-label="Walking joystick"
      onPointerDown={(e) => {
        e.stopPropagation() // this thumb walks; it must not also start a look-drag on the view underneath
        if (activePointer.current !== null) return
        activePointer.current = e.pointerId
        e.currentTarget.setPointerCapture?.(e.pointerId)
        push(e)
      }}
      onPointerMove={(e) => {
        e.stopPropagation()
        if (activePointer.current === e.pointerId) push(e)
      }}
      onPointerUp={(e) => {
        e.stopPropagation()
        release(e)
      }}
      onPointerCancel={release}
      onLostPointerCapture={release}
      style={{
        position: 'absolute',
        left: 'calc(16px + var(--safe-left))',
        bottom: 'calc(16px + var(--safe-bottom))',
        width: size,
        height: size,
        borderRadius: '50%',
        background: color.bg,
        border: `1.5px solid ${color.text}`,
        opacity: 0.88,
        touchAction: 'none',
        userSelect: 'none',
      }}
    >
      <div
        style={{
          position: 'absolute',
          left: '50%',
          top: '50%',
          width: knobSize,
          height: knobSize,
          marginLeft: -knobSize / 2,
          marginTop: -knobSize / 2,
          transform: `translate(${knob.x}px, ${knob.y}px)`,
          borderRadius: '50%',
          background: color.brand,
          border: `1.5px solid ${color.text}`,
          pointerEvents: 'none',
        }}
      />
    </div>
  )
}
