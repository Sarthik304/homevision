import { afterEach, describe, expect, it, vi } from 'vitest'
import { holdNaturalTexture, naturalTextureHolders, naturalTexturesMade, sharedNaturalTexture } from './naturalTextures'

afterEach(() => vi.restoreAllMocks())

describe('the shared noise pictures', () => {
  it('give back the same texture object every time, so nothing is made twice', () => {
    const first = sharedNaturalTexture('plaster')
    expect(first).toBeTruthy()
    expect(sharedNaturalTexture('plaster')).toBe(first)
    const lawn = sharedNaturalTexture('lawn')
    expect(lawn).not.toBe(first)
    expect(sharedNaturalTexture('lawn')).toBe(lawn)
    expect(naturalTexturesMade()).toBe(2)
  })

  it('are plain data repeated across a surface: no colour decoding, wrapped, with mips', () => {
    const texture = sharedNaturalTexture('plaster')
    expect(texture.colorSpace).toBe('') // (NoColorSpace: n is a multiplier, not a colour)
    expect(texture.wrapS).toBe(1000) // RepeatWrapping
    expect(texture.wrapT).toBe(1000)
    expect(texture.generateMipmaps).toBe(true)
    expect(texture.image.width).toBe(256)
  })

  it('know nothing of a name they do not have', () => {
    expect(sharedNaturalTexture('marble')).toBeNull()
    expect(holdNaturalTexture('marble')()).toBeUndefined()
  })

  it('are taken off the graphics card when the last surface using one lets go, and only then', () => {
    const texture = sharedNaturalTexture('plaster')
    const dispose = vi.spyOn(texture, 'dispose')
    const before = naturalTextureHolders().plaster
    const releaseA = holdNaturalTexture('plaster')
    const releaseB = holdNaturalTexture('plaster')
    expect(naturalTextureHolders().plaster).toBe(before + 2)
    releaseA()
    releaseA() // (letting go twice counts once)
    expect(naturalTextureHolders().plaster).toBe(before + 1)
    expect(dispose).not.toHaveBeenCalled()
    releaseB()
    expect(naturalTextureHolders().plaster).toBe(before)
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(sharedNaturalTexture('plaster')).toBe(texture) // (kept: it goes back on when a surface wants it again)
  })
})
