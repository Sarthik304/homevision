// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// a fresh copy of the store, as when the page is opened again
const open = async () => {
  vi.resetModules()
  return (await import('./useRoofStore')).default
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('the roof preference', () => {
  it('starts with the roof off', async () => {
    expect((await open()).getState().mode).toBe('off')
  })

  it('is kept in the browser and comes back when the page is opened again', async () => {
    const store = await open()
    store.getState().setRoofMode('terrace')
    expect(JSON.parse(localStorage.getItem('homevision:roof'))).toEqual({ mode: 'terrace' })
    expect((await open()).getState().mode).toBe('terrace')

    store.getState().setRoofMode('roof')
    expect((await open()).getState().mode).toBe('roof')
    store.getState().setRoofMode('off')
    expect((await open()).getState().mode).toBe('off')
  })

  it('ignores a way of looking it does not know, and a damaged entry', async () => {
    const store = await open()
    store.getState().setRoofMode('pitched')
    expect(store.getState().mode).toBe('off')
    expect(localStorage.getItem('homevision:roof')).toBeNull()

    localStorage.setItem('homevision:roof', '{"mode":"gable"}')
    expect((await open()).getState().mode).toBe('off')
    localStorage.setItem('homevision:roof', 'not json')
    expect((await open()).getState().mode).toBe('off')
    localStorage.setItem('homevision:roof', 'null')
    expect((await open()).getState().mode).toBe('off')
  })

  it('still works for the visit when the browser will not keep it', async () => {
    const store = await open()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    expect(() => store.getState().setRoofMode('terrace')).not.toThrow()
    expect(store.getState().mode).toBe('terrace')
  })

  it('is not part of the autosaved design or the saved-design format', async () => {
    const { writeAutosave } = await import('../utils/autosave')
    const store = await open()
    store.getState().setRoofMode('terrace')
    writeAutosave({ rooms: [], unit: 'ft', darkMode: false, lightTone: 'neutral', roomLabels: true, dimensionLines: false, north: null })
    expect(localStorage.getItem('homevision:autosave')).not.toMatch(/roof|terrace/i)
  })
})
