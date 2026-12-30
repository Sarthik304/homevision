// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { heldStairMaterials, holdStairMaterials, releaseStairMaterials } from './stairMaterials'
import { FINISH_LOOK, GLASS_LOOK } from '../../utils/stairStyle'
import { heldStairTextures } from '../../utils/stairTextures'

const original = HTMLCanvasElement.prototype.getContext
beforeEach(() => {
  HTMLCanvasElement.prototype.getContext = () => new Proxy({}, { get: () => () => {}, set: () => true }) // (a canvas that takes any drawing)
})
afterEach(() => {
  HTMLCanvasElement.prototype.getContext = original
})

describe('the stair materials', () => {
  it('are shared by every stair that looks the same: one material, however many stairs', () => {
    const a = holdStairMaterials('concrete', '#c9a27a', '#f6f4f0')
    const b = holdStairMaterials('concrete', '#c9a27a', '#f6f4f0')
    expect(a.steps).toBe(b.steps)
    expect(a.bar).toBe(b.bar)
    expect(a.glass).toBe(b.glass)
    releaseStairMaterials(a)
    releaseStairMaterials(b)
  })

  it('differ by finish, and carry the finish\'s own colour, roughness and metal', () => {
    const concrete = holdStairMaterials('concrete', '#c9a27a', '#f6f4f0')
    const steel = holdStairMaterials('steel', '#c9a27a', '#f6f4f0')
    expect(concrete.steps).not.toBe(steel.steps)
    expect(concrete.steps.color.getHexString()).toBe(FINISH_LOOK.concrete.color.slice(1))
    expect(steel.steps.metalness).toBe(FINISH_LOOK.steel.metalness)
    expect(steel.steps.roughness).toBe(FINISH_LOOK.steel.roughness)
    releaseStairMaterials(concrete)
    releaseStairMaterials(steel)
  })

  it('draw wood in the theme\'s own stair colour and its bars in the theme\'s trim colour, as stairs always were', () => {
    const wood = holdStairMaterials('wood', '#c9a27a', '#f6f4f0')
    expect(wood.steps.color.getHexString()).toBe('c9a27a')
    expect(wood.bar.color.getHexString()).toBe('f6f4f0')
    expect(wood.bar.metalness).toBe(0)
    releaseStairMaterials(wood)
    const dark = holdStairMaterials('wood', '#9a7b5b', '#d9d9de') // (the dark theme's colours: another material)
    expect(dark.steps.color.getHexString()).toBe('9a7b5b')
    releaseStairMaterials(dark)
  })

  it('make glass a see-through, two-sided panel that does not write depth', () => {
    const held = holdStairMaterials('wood', '#c9a27a', '#f6f4f0')
    expect(held.glass.transparent).toBe(true)
    expect(held.glass.opacity).toBe(GLASS_LOOK.opacity)
    expect(held.glass.opacity).toBeLessThan(0.5)
    expect(held.glass.side).toBe(2) // DoubleSide
    expect(held.glass.depthWrite).toBe(false)
    releaseStairMaterials(held)
  })

  it('give a finish its picture, held while the material lives', () => {
    const held = holdStairMaterials('stone', '#c9a27a', '#f6f4f0')
    expect(held.steps.map).toBeTruthy()
    expect(heldStairTextures()).toBe(1)
    releaseStairMaterials(held)
    expect(heldStairTextures()).toBe(0)
  })

  it('are freed when the last stair using them goes, and not before, and the cache is empty again', () => {
    const a = holdStairMaterials('steel', '#c9a27a', '#f6f4f0')
    const b = holdStairMaterials('steel', '#c9a27a', '#f6f4f0')
    const dispose = vi.spyOn(a.steps, 'dispose')
    releaseStairMaterials(a)
    expect(dispose).not.toHaveBeenCalled()
    releaseStairMaterials(b)
    expect(dispose).toHaveBeenCalledTimes(1)
    expect(heldStairMaterials()).toBe(0)
    expect(heldStairTextures()).toBe(0)
  })
})
