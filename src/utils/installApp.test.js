import { describe, expect, it } from 'vitest'
import { installChoice, isInstalledApp, isIphoneOrIpad } from './installApp'

describe('isIphoneOrIpad', () => {
  it('knows an iPhone and an iPad', () => {
    expect(isIphoneOrIpad({ userAgent: 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) Safari' })).toBe(true)
    expect(isIphoneOrIpad({ userAgent: 'Mozilla/5.0 (iPad; CPU OS 16_0 like Mac OS X) Safari' })).toBe(true)
  })

  it('knows a newer iPad, which calls itself a Mac but has a touch screen', () => {
    expect(isIphoneOrIpad({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform: 'MacIntel', maxTouchPoints: 5 })).toBe(true)
  })

  it('is not fooled by a Mac, a PC or an Android phone', () => {
    expect(isIphoneOrIpad({ userAgent: 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', platform: 'MacIntel', maxTouchPoints: 0 })).toBe(false)
    expect(isIphoneOrIpad({ userAgent: 'Mozilla/5.0 (Linux; Android 14; Pixel 8) Chrome/120', platform: 'Linux armv8l', maxTouchPoints: 5 })).toBe(false)
    expect(isIphoneOrIpad()).toBe(false)
  })
})

describe('isInstalledApp', () => {
  it('is true when it was opened from the home screen on an iPhone, or in a standalone window elsewhere', () => {
    expect(isInstalledApp({ standalone: true })).toBe(true)
    expect(isInstalledApp({}, (query) => ({ matches: query === '(display-mode: standalone)' }))).toBe(true)
  })

  it('is false in an ordinary browser tab', () => {
    expect(isInstalledApp({ standalone: false }, () => ({ matches: false }))).toBe(false)
    expect(isInstalledApp({}, null)).toBe(false)
  })
})

describe('installChoice', () => {
  it('offers the button where the browser has offered to install', () => {
    expect(installChoice({ canPrompt: true, installed: false, iphone: false })).toBe('prompt')
  })

  it('explains it in words on an iPhone', () => {
    expect(installChoice({ canPrompt: false, installed: false, iphone: true })).toBe('iphone')
  })

  it('offers nothing once it is installed, or in a browser that cannot', () => {
    expect(installChoice({ canPrompt: true, installed: true, iphone: false })).toBeNull()
    expect(installChoice({ canPrompt: false, installed: true, iphone: true })).toBeNull()
    expect(installChoice({ canPrompt: false, installed: false, iphone: false })).toBeNull()
  })
})
