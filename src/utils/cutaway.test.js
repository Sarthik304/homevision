import { describe, expect, it } from 'vitest'
import { CUT_STEP, MIN_CUT_HEIGHT, cleanCutHeight, cutPictures, cutTrim, cutWindows, wallTopFor } from './cutaway'
import { fromStoredPlan, toStoredPlan } from './storedPlan'
import { WALL_HEIGHT } from '../constants/levels'

describe('cleanCutHeight', () => {
  it('keeps a cut in metres, to the centimetre', () => {
    expect(cleanCutHeight(1.2)).toBe(1.2)
    expect(cleanCutHeight(0.9)).toBe(0.9)
    expect(cleanCutHeight(1.2349)).toBe(1.23)
    expect(cleanCutHeight(2.99)).toBe(2.99)
  })

  it('does not go lower than the lowest cut', () => {
    expect(cleanCutHeight(MIN_CUT_HEIGHT)).toBe(MIN_CUT_HEIGHT)
    expect(cleanCutHeight(0.1)).toBe(MIN_CUT_HEIGHT)
    expect(cleanCutHeight(0)).toBe(MIN_CUT_HEIGHT)
    expect(cleanCutHeight(-2)).toBe(MIN_CUT_HEIGHT)
  })

  it('is null (full walls) for a cut as high as the walls, and for anything that is not a number', () => {
    expect(cleanCutHeight(WALL_HEIGHT)).toBeNull()
    expect(cleanCutHeight(WALL_HEIGHT + 1)).toBeNull()
    expect(cleanCutHeight(WALL_HEIGHT - 0.004)).toBeNull() // (rounds to a full wall)
    ;[null, undefined, NaN, Infinity, -Infinity, '1.2', {}, []].forEach((value) => expect(cleanCutHeight(value)).toBeNull())
  })

  it('has a slider step that reaches the full height from the lowest cut in whole steps', () => {
    expect((WALL_HEIGHT - MIN_CUT_HEIGHT) / CUT_STEP).toBeCloseTo(Math.round((WALL_HEIGHT - MIN_CUT_HEIGHT) / CUT_STEP), 9)
  })
})

describe('wallTopFor', () => {
  it('is the full wall unless it is cut lower', () => {
    expect(wallTopFor(null)).toBe(WALL_HEIGHT)
    expect(wallTopFor(undefined)).toBe(WALL_HEIGHT)
    expect(wallTopFor(1.2)).toBe(1.2)
    expect(wallTopFor(5)).toBe(WALL_HEIGHT)
  })
})

describe('what a lowered wall does to its fittings', () => {
  const skirting = { kind: 'skirting', y: 0, h: 0.1 }
  const frame = { kind: 'frame', y: 0, h: 2.15 }
  const header = { kind: 'frame', y: 2.1, h: 0.05 }

  it('changes nothing while the walls are full height', () => {
    ;[skirting, frame, header].forEach((piece) => expect(cutTrim(piece, null)).toEqual([piece]))
    const windows = [{ bottom: 0.9, top: 2.1 }]
    expect(cutWindows(windows, null)).toBe(windows)
    const pictures = [{ bottom: 1.4, height: 1 }]
    expect(cutPictures(pictures, null)).toBe(pictures)
  })

  it('keeps trim below the cut, cuts off trim that reaches past it, and drops trim above it', () => {
    expect(cutTrim(skirting, 1.2)).toEqual([skirting])
    expect(cutTrim(frame, 1.2)).toEqual([{ ...frame, h: 1.2 }])
    expect(cutTrim(header, 1.2)).toEqual([])
    expect(cutTrim(skirting, 0.3)).toEqual([skirting])
  })

  it('shows only the part of a window that is below the cut, and nothing of one that starts above it', () => {
    const window = { start: 1, end: 2, bottom: 0.9, top: 2.1, type: 'window' }
    expect(cutWindows([window], 1.5)).toEqual([{ ...window, top: 1.5 }])
    expect(cutWindows([window], 0.9)).toEqual([])
    expect(cutWindows([window], 0.5)).toEqual([])
    expect(cutWindows([window], 0.91)).toEqual([]) // (a sliver of glass is not worth drawing)
    expect(cutWindows([window], 2.5)).toEqual([{ ...window, top: 2.1 }])
  })

  it('hides a picture that would stick up above the wall, and keeps one that fits under it', () => {
    const low = { id: 'a', bottom: 0.3, height: 0.5 }
    const high = { id: 'b', bottom: 1.4, height: 0.6 }
    const straddling = { id: 'c', bottom: 1, height: 0.6 }
    expect(cutPictures([low, high, straddling], 1.2)).toEqual([low])
    expect(cutPictures([low, high, straddling], 1.6)).toEqual([low, straddling])
  })
})

describe('a saved design with a cut height', () => {
  const rooms = [{ id: 1, name: 'Hall', x: 0, y: 0, width: 3, height: 3, wallColor: '#ffffff', floorColor: '#cccccc' }]

  it('is the plain list of rooms, exactly as before, while north is not set and the walls are full height', () => {
    expect(toStoredPlan(rooms, null, null)).toBe(rooms)
    expect(toStoredPlan(rooms, undefined, undefined)).toBe(rooms)
    expect(toStoredPlan(rooms, null)).toBe(rooms)
  })

  it('keeps north alone as { rooms, north } exactly as before, and adds the cut height only when it is set', () => {
    expect(toStoredPlan(rooms, 40, null)).toEqual({ rooms, north: 40 })
    expect(Object.keys(toStoredPlan(rooms, 40, null))).toEqual(['rooms', 'north'])
    expect(toStoredPlan(rooms, null, 1.2)).toEqual({ rooms, cutHeight: 1.2 })
    expect(toStoredPlan(rooms, 0, 1.2)).toEqual({ rooms, north: 0, cutHeight: 1.2 })
  })

  it('reads every shape back: full walls for the older ones', () => {
    expect(fromStoredPlan(rooms)).toMatchObject({ north: null, cutHeight: null })
    expect(fromStoredPlan({ rooms, north: 40 })).toMatchObject({ north: 40, cutHeight: null })
    expect(fromStoredPlan(toStoredPlan(rooms, null, 1.2))).toMatchObject({ north: null, cutHeight: 1.2, rooms: [{ name: 'Hall' }] })
    expect(fromStoredPlan(toStoredPlan(rooms, 90, 0.6))).toMatchObject({ north: 90, cutHeight: 0.6 })
  })

  it('cleans a cut height that comes from outside, and still refuses what holds no usable rooms', () => {
    expect(fromStoredPlan({ rooms, cutHeight: 'low' }).cutHeight).toBeNull()
    expect(fromStoredPlan({ rooms, cutHeight: 99 }).cutHeight).toBeNull()
    expect(fromStoredPlan({ rooms, cutHeight: 0.01 }).cutHeight).toBe(MIN_CUT_HEIGHT)
    expect(fromStoredPlan({ rooms: 'x', cutHeight: 1.2 })).toBeNull()
  })
})
