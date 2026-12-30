import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { RepeatWrapping, SRGBColorSpace, Texture, TextureLoader } from 'three'
import { holdPaperTexture, paperTextureCount, textureAspect } from './paperTextures'

// the loader is replaced by one that finishes when the test says so: `finish(src)` is the photo having been read
const loading = new Map()
beforeEach(() => {
  loading.clear()
  vi.spyOn(TextureLoader.prototype, 'load').mockImplementation((src, onLoad, _progress, onError) => {
    const texture = new Texture()
    loading.set(src, { texture, onLoad, onError })
    return texture
  })
})
afterEach(() => vi.restoreAllMocks())
const finish = (src, image = { width: 800, height: 400 }) => {
  const { texture, onLoad } = loading.get(src)
  texture.image = image
  onLoad(texture)
  return texture
}

describe('the textures of wallpaper photos', () => {
  it('are one for each photo, however many wall faces use it, read once', () => {
    const a = vi.fn()
    const b = vi.fn()
    const releaseA = holdPaperTexture('data:image/png;base64,ONE', a)
    const releaseB = holdPaperTexture('data:image/png;base64,ONE', b)
    expect(TextureLoader.prototype.load).toHaveBeenCalledTimes(1)
    const texture = finish('data:image/png;base64,ONE')
    expect(a).toHaveBeenCalledWith(texture)
    expect(b).toHaveBeenCalledWith(texture)
    expect(paperTextureCount()).toBe(1)
    releaseA()
    releaseB()
  })

  it('are told a photo is ready at once when it already is', () => {
    const release = holdPaperTexture('data:image/png;base64,TWO', () => {})
    const texture = finish('data:image/png;base64,TWO')
    const late = vi.fn()
    const releaseLate = holdPaperTexture('data:image/png;base64,TWO', late)
    expect(late).toHaveBeenCalledWith(texture)
    release()
    releaseLate()
  })

  it('are set up for a photo: its own colours (not washed out), repeating, and a modest sharpness', () => {
    const release = holdPaperTexture('data:image/png;base64,THREE', () => {})
    const texture = finish('data:image/png;base64,THREE')
    expect(texture.colorSpace).toBe(SRGBColorSpace)
    expect([texture.wrapS, texture.wrapT]).toEqual([RepeatWrapping, RepeatWrapping])
    expect(texture.anisotropy).toBeLessThanOrEqual(4)
    release()
  })

  it('are freed from the graphics card when the last wall face using one lets go, and not before', () => {
    const src = 'data:image/png;base64,FOUR'
    const releaseA = holdPaperTexture(src, () => {})
    const releaseB = holdPaperTexture(src, () => {})
    const texture = finish(src)
    const dispose = vi.spyOn(texture, 'dispose')
    releaseA()
    releaseA() // (a second let-go from the same wall counts for nothing)
    expect(dispose).not.toHaveBeenCalled()
    expect(paperTextureCount()).toBe(1)
    releaseB()
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(paperTextureCount()).toBe(0)
  })

  it('are freed when a photo that was still being read is let go before it arrives, and nobody is told', () => {
    const src = 'data:image/png;base64,FIVE'
    const ready = vi.fn()
    const release = holdPaperTexture(src, ready)
    release()
    const { texture } = loading.get(src)
    const dispose = vi.spyOn(texture, 'dispose')
    finish(src)
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(ready).not.toHaveBeenCalled()
    expect(paperTextureCount()).toBe(0)
  })

  it('leave the wall in its paint when a photo cannot be read', () => {
    const ready = vi.fn()
    const release = holdPaperTexture('data:image/png;base64,SIX', ready)
    expect(() => loading.get('data:image/png;base64,SIX').onError(new Error('bad'))).not.toThrow()
    expect(ready).not.toHaveBeenCalled()
    release()
  })

  it('tell a photo\'s proportions: width over height, and square when there is no picture yet', () => {
    expect(textureAspect({ image: { width: 800, height: 400 } })).toBe(2)
    expect(textureAspect({ image: { naturalWidth: 300, naturalHeight: 600, width: 1, height: 1 } })).toBe(0.5)
    expect(textureAspect(new Texture())).toBe(1)
    expect(textureAspect(null)).toBe(1)
  })
})
