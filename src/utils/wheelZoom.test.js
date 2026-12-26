import { describe, expect, it } from 'vitest'
import { GESTURE_PAUSE_MS, GESTURE_REACH, holdAtFit, wheelZoomFactor } from './wheelZoom'

describe('wheelZoomFactor', () => {
  it('zooms in for a wheel turned away from you and out for one turned towards you', () => {
    expect(wheelZoomFactor({ deltaY: -100 })).toBeGreaterThan(1)
    expect(wheelZoomFactor({ deltaY: 100 })).toBeLessThan(1)
    expect(wheelZoomFactor({ deltaY: 0 })).toBe(1)
  })

  it('makes one mouse-wheel notch about as big as a zoom button (15%), not bigger', () => {
    expect(wheelZoomFactor({ deltaY: -100 })).toBeCloseTo(1.16, 2)
    expect(wheelZoomFactor({ deltaY: 100 })).toBeCloseTo(1 / 1.16, 2)
  })

  it('counts a big turn no more than a notch, so a fast wheel cannot leap', () => {
    expect(wheelZoomFactor({ deltaY: 5000 })).toBeCloseTo(wheelZoomFactor({ deltaY: 100 }), 6)
    expect(wheelZoomFactor({ deltaY: -400 })).toBeCloseTo(wheelZoomFactor({ deltaY: -100 }), 6)
  })

  it('takes a trackpad\'s many small events as small steps that add up to one smooth zoom', () => {
    let scale = 1
    for (let i = 0; i < 10; i += 1) scale *= wheelZoomFactor({ deltaY: 4 })
    expect(scale).toBeGreaterThan(0.9)
    expect(scale).toBeLessThan(1)
    // the old fixed 15% per event would have taken ten events from 300% to about 74%
    expect(300 * scale).toBeGreaterThan(270)
  })

  it('counts a pinch (Ctrl down) as a livelier zoom than a scroll of the same size', () => {
    expect(wheelZoomFactor({ deltaY: -5, ctrlKey: true })).toBeGreaterThan(wheelZoomFactor({ deltaY: -5 }))
  })

  it('reads a wheel that counts in lines or pages, and ignores nonsense', () => {
    expect(wheelZoomFactor({ deltaY: 3, deltaMode: 1 })).toBeCloseTo(wheelZoomFactor({ deltaY: 48 }), 6)
    expect(wheelZoomFactor({ deltaY: 1, deltaMode: 2 })).toBeCloseTo(wheelZoomFactor({ deltaY: 100 }), 6)
    expect(wheelZoomFactor({ deltaY: NaN })).toBe(1)
    expect(wheelZoomFactor()).toBe(1)
  })
})

describe('holdAtFit', () => {
  const FIT = 1
  const step = (state, scale, from, now) => holdAtFit({ scale, from, fit: FIT, gesture: state?.gesture ?? null, now })

  it('lets a zoom that stays on one side of the fit zoom through', () => {
    expect(step(null, 2.5, 3, 0).scale).toBe(2.5)
    expect(step(null, 0.4, 0.5, 0).scale).toBe(0.4)
  })

  it('stops a zoom out at the fit zoom, even when one event would go well past it', () => {
    expect(step(null, 0.64, 2, 0).scale).toBe(FIT)
  })

  it('stops a zoom in at the fit zoom too', () => {
    expect(step(null, 2, 0.5, 0).scale).toBe(FIT)
  })

  it('keeps holding for the rest of the gesture, then lets a new gesture go on past', () => {
    let state = step(null, 0.9, 1.2, 0)
    expect(state.scale).toBe(FIT)
    state = step(state, 0.8, FIT, GESTURE_PAUSE_MS - 1)
    expect(state.scale).toBe(FIT)
    state = step(state, 0.7, FIT, GESTURE_PAUSE_MS * 2)
    expect(state.scale).toBe(0.7) // (a pause: this is a new gesture, which began at the fit zoom)
  })

  it('lets the gesture turn back the way it came', () => {
    let state = step(null, 0.9, 1.2, 0)
    state = step(state, 1.3, FIT, 50)
    expect(state.scale).toBe(1.3)
  })

  it('does not hold anything for a gesture that starts exactly at the fit zoom', () => {
    expect(step(null, 0.8, FIT, 0).scale).toBe(0.8)
    expect(step(null, 1.2, FIT, 0).scale).toBe(1.2)
  })

  it('never zooms by more than GESTURE_REACH times in one gesture, however fast the wheel is spun, and goes on after a pause', () => {
    let scale = 0.5
    let state = null
    for (let i = 0; i < 40; i += 1) {
      state = holdAtFit({ scale: scale * 0.86, from: scale, fit: 0.1, gesture: state?.gesture ?? null, now: i * 5 })
      scale = state.scale
    }
    expect(scale).toBeCloseTo(0.5 / GESTURE_REACH, 6)
    state = holdAtFit({ scale: scale * 0.86, from: scale, fit: 0.1, gesture: state.gesture, now: 40 * 5 + GESTURE_PAUSE_MS + 1 })
    expect(state.scale).toBeCloseTo(scale * 0.86, 6)
  })
})
