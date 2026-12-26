// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

// a fresh copy of the store, as when the page is opened again
const open = async () => {
  vi.resetModules()
  return (await import('./useGridStore')).default
}

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('the grid preference', () => {
  it('starts with the grid off and a middle step', async () => {
    const store = await open()
    expect(store.getState()).toMatchObject({ on: false, step: 'medium' })
  })

  it('is kept in the browser and comes back when the page is opened again', async () => {
    const store = await open()
    store.getState().toggleGrid()
    store.getState().setGridStep('coarse')
    expect(JSON.parse(localStorage.getItem('homevision:grid'))).toEqual({ on: true, step: 'coarse' })

    const again = await open()
    expect(again.getState()).toMatchObject({ on: true, step: 'coarse' })
    again.getState().toggleGrid()
    expect((await open()).getState().on).toBe(false)
  })

  it('ignores a step it does not know, and a damaged entry', async () => {
    const store = await open()
    store.getState().setGridStep('huge')
    expect(store.getState().step).toBe('medium')
    expect(localStorage.getItem('homevision:grid')).toBeNull()

    localStorage.setItem('homevision:grid', '{"on":"yes","step":7}')
    expect((await open()).getState()).toMatchObject({ on: false, step: 'medium' })
    localStorage.setItem('homevision:grid', 'not json')
    expect((await open()).getState()).toMatchObject({ on: false, step: 'medium' })
  })

  it('still works for the visit when the browser will not keep it', async () => {
    const store = await open()
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    expect(() => store.getState().toggleGrid()).not.toThrow()
    expect(store.getState().on).toBe(true)
  })

  it('is not part of the autosaved design or the saved-design format', async () => {
    const { writeAutosave } = await import('../utils/autosave')
    const store = await open()
    store.getState().toggleGrid()
    writeAutosave({ rooms: [], unit: 'ft', darkMode: false, lightTone: 'neutral', roomLabels: true, dimensionLines: false, north: null })
    expect(localStorage.getItem('homevision:autosave')).not.toMatch(/grid/i)
  })
})
