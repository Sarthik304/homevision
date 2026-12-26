// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'

const KEY = 'homevision:colours'

// a fresh copy of the store each time, as if the page had just been opened
async function open() {
  vi.resetModules()
  return (await import('./useColourStore')).default
}

beforeEach(() => localStorage.clear())

describe('recent and favourite colours', () => {
  it('start empty on a first visit', async () => {
    const store = await open()
    expect(store.getState().recent).toEqual([])
    expect(store.getState().favourites).toEqual([])
  })

  it('remember the colours used, newest first, and keep them for the next visit', async () => {
    const store = await open()
    store.getState().addRecent('#112233')
    store.getState().addRecent('#445566')
    store.getState().addRecent('#112233')
    expect(store.getState().recent).toEqual(['#112233', '#445566'])
    expect((await open()).getState().recent).toEqual(['#112233', '#445566'])
  })

  it('keep a favourite until it is let go, and say which it was', async () => {
    const store = await open()
    expect(store.getState().toggleFavourite('#ABCDEF')).toBe(true)
    expect(store.getState().favourites).toEqual(['#abcdef'])
    expect((await open()).getState().favourites).toEqual(['#abcdef'])
    expect(store.getState().toggleFavourite('#abcdef')).toBe(false)
    expect(store.getState().favourites).toEqual([])
    expect(store.getState().toggleFavourite('not a colour')).toBe(false)
  })

  it('are read safely when what is stored is damaged, and still work when storage is blocked', async () => {
    localStorage.setItem(KEY, '{broken')
    expect((await open()).getState().recent).toEqual([])
    localStorage.setItem(KEY, JSON.stringify({ recent: ['#111111', 'x', 7], favourites: 'no' }))
    const store = await open()
    expect(store.getState().recent).toEqual(['#111111'])
    expect(store.getState().favourites).toEqual([])
    const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('full') })
    store.getState().addRecent('#222222')
    expect(store.getState().recent[0]).toBe('#222222') // (kept for this visit)
    blocked.mockRestore()
  })
})
