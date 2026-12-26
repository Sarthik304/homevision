// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { enterFullscreen, escapeWasForFullscreen, fullscreenElement, fullscreenSupported, leaveFullscreen } from './fullscreen'

afterEach(() => {
  delete document.fullscreenElement
  delete document.exitFullscreen
})

describe('fullscreenSupported', () => {
  it('is whether the browser allows full screen, standard or Safari-prefixed (an iPhone says no)', () => {
    expect(fullscreenSupported({ fullscreenEnabled: true })).toBe(true)
    expect(fullscreenSupported({ webkitFullscreenEnabled: true })).toBe(true)
    expect(fullscreenSupported({ fullscreenEnabled: false })).toBe(false)
    expect(fullscreenSupported({})).toBe(false)
  })
})

describe('fullscreenElement', () => {
  it('is what is full screen now, standard or prefixed, or null', () => {
    const el = {}
    expect(fullscreenElement({ fullscreenElement: el })).toBe(el)
    expect(fullscreenElement({ webkitFullscreenElement: el })).toBe(el)
    expect(fullscreenElement({})).toBeNull()
  })
})

describe('enterFullscreen', () => {
  it('asks the element, and says whether the browser agreed', async () => {
    const element = { requestFullscreen: vi.fn().mockResolvedValue(undefined) }
    expect(await enterFullscreen(element)).toBe(true)
    expect(element.requestFullscreen).toHaveBeenCalled()
    expect(await enterFullscreen({ webkitRequestFullscreen: vi.fn() })).toBe(true)
  })

  it('says no, quietly, when the browser refuses or has no full screen', async () => {
    expect(await enterFullscreen({ requestFullscreen: vi.fn().mockRejectedValue(new Error('not allowed')) })).toBe(false)
    expect(await enterFullscreen({})).toBe(false)
    expect(await enterFullscreen(null)).toBe(false)
  })
})

describe('leaveFullscreen', () => {
  it('leaves only when something is full screen', async () => {
    const exit = vi.fn().mockResolvedValue(undefined)
    await leaveFullscreen({ exitFullscreen: exit })
    expect(exit).not.toHaveBeenCalled()
    await leaveFullscreen({ exitFullscreen: exit, fullscreenElement: {} })
    expect(exit).toHaveBeenCalledTimes(1)
  })
})

describe('escapeWasForFullscreen', () => {
  it('is true, and leaves full screen, when the press comes while still in it', () => {
    const exit = vi.fn().mockResolvedValue(undefined)
    expect(escapeWasForFullscreen(0, { fullscreenElement: {}, exitFullscreen: exit })).toBe(true)
    expect(exit).toHaveBeenCalled()
  })

  it('is true for a press just after full screen was left (the browser took that Escape), false later', () => {
    const left = performance.now()
    document.dispatchEvent(new Event('fullscreenchange')) // (no element is full screen in jsdom: it just left)
    expect(escapeWasForFullscreen(left + 100)).toBe(true)
    expect(escapeWasForFullscreen(left + 5000)).toBe(false)
  })

  it('is false when full screen has not been used at all', () => {
    expect(escapeWasForFullscreen(performance.now() + 1e6, {})).toBe(false)
  })
})
