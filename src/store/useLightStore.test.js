// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// a fresh copy of the store, as when the page is opened again
const open = async () => {
  vi.resetModules()
  return (await import('./useLightStore')).default
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('how the 3D view is lit, kept by the browser', () => {
  it('starts with the usual light: no time, shadows on, no night, every room on', async () => {
    const state = (await open()).getState()
    expect(state).toMatchObject({ time: null, shadows: true, night: false, off: [] })
  })

  it('keeps the time of day and the shadows, and brings them back when the page is opened again', async () => {
    const store = await open()
    expect(store.getState().setTime(17 * 60)).toBe(true)
    store.getState().setShadows(false)
    expect(JSON.parse(localStorage.getItem('homevision:light'))).toEqual({ time: 17 * 60, shadows: false })
    const again = (await open()).getState()
    expect(again.time).toBe(17 * 60)
    expect(again.shadows).toBe(false)
    store.getState().setTime(null)
    expect((await open()).getState().time).toBeNull()
  })

  it('never keeps the Night view: the 3D view does not open in the dark by surprise', async () => {
    const store = await open()
    store.getState().setNight(true)
    expect(store.getState().night).toBe(true)
    expect(localStorage.getItem('homevision:light')).toBeNull()
    expect((await open()).getState().night).toBe(false)
  })

  it('puts a time that is off the slider back on it, and ignores one that is not a time', async () => {
    const store = await open()
    store.getState().setTime(23 * 60)
    expect(store.getState().time).toBe(18 * 60)
    store.getState().setTime('noon')
    expect(store.getState().time).toBeNull()
    localStorage.setItem('homevision:light', '{"time":"late","shadows":"maybe"}')
    expect((await open()).getState()).toMatchObject({ time: null, shadows: true })
    localStorage.setItem('homevision:light', 'not json')
    expect((await open()).getState()).toMatchObject({ time: null, shadows: true })
  })

  it('still works for the visit, and says so, when the browser will not keep it', async () => {
    const store = await open()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    expect(store.getState().setTime(8 * 60)).toBe(false)
    expect(store.getState().time).toBe(8 * 60)
    expect(store.getState().setRoomLight('a', false)).toBe(false)
    expect(store.getState().off).toEqual(['a'])
  })
})

describe('the rooms with their light on, for each design', () => {
  it('switches a room off and on, and all of them, and keeps it for the design that is open', async () => {
    const store = await open()
    store.getState().openScope('d1')
    store.getState().setRoomLight('kitchen', false)
    store.getState().setRoomLight('hall', false)
    expect(store.getState().off).toEqual(['kitchen', 'hall'])
    store.getState().setRoomLight('kitchen', true)
    expect(store.getState().off).toEqual(['hall'])
    store.getState().setAllRoomLights(['kitchen', 'hall', 'porch'], false)
    expect(store.getState().off).toEqual(['kitchen', 'hall', 'porch'])
    store.getState().setAllRoomLights(['kitchen', 'hall', 'porch'], true)
    expect(store.getState().off).toEqual([])
  })

  it('has its own list for each design, and finds it again when that design is opened', async () => {
    const store = await open()
    store.getState().openScope('d1')
    store.getState().setRoomLight('kitchen', false)
    store.getState().openScope('d2')
    expect(store.getState().off).toEqual([])
    store.getState().setRoomLight('hall', false)
    store.getState().openScope('d1')
    expect(store.getState().off).toEqual(['kitchen'])
    expect((await open()).getState().scope).toBe('plan') // (a plan not saved yet)
    const again = await open()
    again.getState().openScope('d2')
    expect(again.getState().off).toEqual(['hall'])
  })

  it('keeps nothing of the plan: the plan data has no lights in it', async () => {
    const store = await open()
    store.getState().setRoomLight('kitchen', false)
    store.getState().setTime(8 * 60)
    const keys = Object.keys(localStorage)
    expect(keys.sort()).toEqual(['homevision:light', 'homevision:roomlights'])
    expect(localStorage.getItem('homevision:autosave')).toBeNull()
  })
})
