// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { fireEvent, render, screen } from '@testing-library/react'
import WalkJoystick from './WalkJoystick'

const COLOR = { bg: '#fff', text: '#000', brand: '#0058a3' }
const SIZE = 100 // knob 42 -> travel 29

let moveInputRef

beforeEach(() => {
  moveInputRef = { current: { forward: 0, strafe: 0, run: false } }
})

function renderStick() {
  render(<WalkJoystick moveInputRef={moveInputRef} size={SIZE} color={COLOR} />)
  const stick = screen.getByRole('application', { name: 'Walking joystick' })
  // jsdom has no layout: say where the stick is (centre at 50, 50)
  stick.getBoundingClientRect = () => ({ left: 0, top: 0, width: SIZE, height: SIZE, right: SIZE, bottom: SIZE })
  return stick
}

const touch = (type, stick, x, y, pointerId = 1) => fireEvent(stick, Object.assign(new Event(type, { bubbles: true }), { clientX: x, clientY: y, pointerId }))

describe('WalkJoystick', () => {
  it('walks forward when pushed up and stops when let go', () => {
    const stick = renderStick()
    touch('pointerdown', stick, 50, 0)
    expect(moveInputRef.current.forward).toBeCloseTo(1)
    expect(moveInputRef.current.strafe).toBeCloseTo(0)

    touch('pointerup', stick, 50, 0)
    expect(moveInputRef.current).toMatchObject({ forward: 0, strafe: 0 })
  })

  it('follows the thumb as it slides, and steps sideways when pushed right', () => {
    const stick = renderStick()
    touch('pointerdown', stick, 50, 50)
    touch('pointermove', stick, 100, 50)
    expect(moveInputRef.current.strafe).toBeCloseTo(1)

    touch('pointermove', stick, 0, 50)
    expect(moveInputRef.current.strafe).toBeCloseTo(-1)
  })

  it('walks slower when pushed only partway', () => {
    const stick = renderStick()
    touch('pointerdown', stick, 50, 50 - 14)
    expect(moveInputRef.current.forward).toBeGreaterThan(0)
    expect(moveInputRef.current.forward).toBeLessThan(1)
  })

  it('ignores a second finger while one is already steering', () => {
    const stick = renderStick()
    touch('pointerdown', stick, 50, 0, 1)
    touch('pointerdown', stick, 50, 100, 2)
    touch('pointermove', stick, 50, 100, 2)
    expect(moveInputRef.current.forward).toBeCloseTo(1)
  })

  it('does not touch the Run setting', () => {
    moveInputRef.current.run = true
    const stick = renderStick()
    touch('pointerdown', stick, 50, 0)
    touch('pointerup', stick, 50, 0)
    expect(moveInputRef.current.run).toBe(true)
  })
})
