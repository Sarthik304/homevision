// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// a fresh copy of the store, as when the page is opened again
const open = async () => {
  vi.resetModules()
  return (await import('./useNaturalLookStore')).default
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('the Natural look preference', () => {
  it('starts on', async () => {
    expect((await open()).getState().on).toBe(true)
  })

  it('is kept in the browser and comes back when the page is opened again', async () => {
    const store = await open()
    expect(store.getState().setNaturalLook(false)).toBe(true)
    expect(JSON.parse(localStorage.getItem('homevision:natural-look'))).toEqual({ on: false })
    expect((await open()).getState().on).toBe(false)
    store.getState().setNaturalLook(true)
    expect((await open()).getState().on).toBe(true)
  })

  it('goes back to on for a damaged entry', async () => {
    localStorage.setItem('homevision:natural-look', 'not json')
    expect((await open()).getState().on).toBe(true)
    localStorage.setItem('homevision:natural-look', 'null')
    expect((await open()).getState().on).toBe(true)
    localStorage.setItem('homevision:natural-look', '{"on":"no"}')
    expect((await open()).getState().on).toBe(true)
  })

  it('still switches when the browser will not keep the choice, and says so', async () => {
    const store = await open()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    expect(store.getState().setNaturalLook(false)).toBe(false)
    expect(store.getState().on).toBe(false)
  })

  it('is not part of any saved plan', async () => {
    const store = await open()
    store.getState().setNaturalLook(false)
    expect(Object.keys(localStorage)).toEqual(['homevision:natural-look'])
  })
})
