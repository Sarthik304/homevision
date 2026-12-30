// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, cleanup, renderHook } from '@testing-library/react'
import { Texture } from 'three'
import { useFloorLay, useNaturalPatch } from './useNaturalLook'
import useNaturalLookStore from '../../store/useNaturalLookStore'
import { naturalTextureHolders, sharedNaturalTexture } from '../../utils/naturalTextures'
import { floorSpec, wallSpec } from '../../utils/naturalLook'

const spec = wallSpec({ seed: 'a', side: 1, length: 4 })

beforeEach(() => {
  localStorage.clear()
  useNaturalLookStore.setState({ on: true })
})
afterEach(cleanup)

describe('useNaturalPatch', () => {
  it('gives a patch for a spec when the look is on, the same one for the same spec', () => {
    const { result, rerender } = renderHook(({ s }) => useNaturalPatch(s), { initialProps: { s: spec } })
    expect(result.current.key).toBeTruthy()
    const first = result.current
    rerender({ s: { ...spec } }) // (a new object with the same numbers)
    expect(result.current).toBe(first)
    rerender({ s: floorSpec('room') })
    expect(result.current).not.toBe(first)
  })

  it('gives nothing when the look is off, or there is no spec: the material is then exactly the plain one', () => {
    useNaturalLookStore.setState({ on: false })
    expect(renderHook(() => useNaturalPatch(spec)).result.current).toBeNull()
    useNaturalLookStore.setState({ on: true })
    expect(renderHook(() => useNaturalPatch(null)).result.current).toBeNull()
  })

  it('follows the switch while mounted', () => {
    const { result } = renderHook(() => useNaturalPatch(spec))
    expect(result.current).not.toBeNull()
    act(() => useNaturalLookStore.getState().setNaturalLook(false))
    expect(result.current).toBeNull()
    act(() => useNaturalLookStore.getState().setNaturalLook(true))
    expect(result.current).not.toBeNull()
  })

  it('shares one picture between every surface and lets go of it when the last one goes', () => {
    const base = naturalTextureHolders().plaster ?? 0
    const a = renderHook(() => useNaturalPatch(spec))
    const b = renderHook(() => useNaturalPatch(floorSpec('r')))
    expect(naturalTextureHolders().plaster).toBe(base + 2)
    expect(sharedNaturalTexture('plaster')).toBe(sharedNaturalTexture('plaster'))
    a.unmount()
    expect(naturalTextureHolders().plaster).toBe(base + 1)
    b.unmount()
    expect(naturalTextureHolders().plaster).toBe(base)
  })

  it('holds no picture while the look is off', () => {
    useNaturalLookStore.setState({ on: false })
    const base = naturalTextureHolders().plaster ?? 0
    renderHook(() => useNaturalPatch(spec))
    expect(naturalTextureHolders().plaster ?? 0).toBe(base)
  })
})

describe('useFloorLay', () => {
  const made = () => {
    const texture = new Texture()
    texture.repeat.set(4, 3)
    return texture
  }
  const snapshot = (t) => [t.repeat.x, t.repeat.y, t.offset.x, t.offset.y, t.rotation, t.center.x, t.center.y]

  it('lays a room’s pattern from a place of its own, the same every time, different in another room', () => {
    const one = made()
    const same = made()
    const other = made()
    renderHook(() => useFloorLay(one, 'room-1'))
    renderHook(() => useFloorLay(same, 'room-1'))
    renderHook(() => useFloorLay(other, 'room-2'))
    expect(snapshot(one)).toEqual(snapshot(same))
    expect(snapshot(one)).not.toEqual(snapshot(other))
    expect(one.offset.x).toBeGreaterThanOrEqual(0)
    expect(one.offset.x).toBeLessThan(1)
    expect([0, Math.PI / 2]).toContain(one.rotation) // (the boards run one way or the other, never at an odd angle)
  })

  it('swaps its repeats when the pattern is turned a quarter, so a tile stays square', () => {
    for (let n = 0; n < 12; n++) {
      const texture = made()
      renderHook(() => useFloorLay(texture, `room-${n}`))
      expect(texture.rotation === 0 ? [texture.repeat.x, texture.repeat.y] : [texture.repeat.y, texture.repeat.x]).toEqual([4, 3])
    }
  })

  it('leaves a floor as it was with the look off, and puts it back when the look goes off or the room goes', () => {
    const texture = made()
    const before = snapshot(texture)
    useNaturalLookStore.setState({ on: false })
    const hook = renderHook(() => useFloorLay(texture, 'room-1'))
    expect(snapshot(texture)).toEqual(before)
    act(() => useNaturalLookStore.getState().setNaturalLook(true))
    expect(snapshot(texture)).not.toEqual(before)
    act(() => useNaturalLookStore.getState().setNaturalLook(false))
    expect(snapshot(texture)).toEqual(before)
    act(() => useNaturalLookStore.getState().setNaturalLook(true))
    hook.unmount()
    expect(snapshot(texture)).toEqual(before)
  })

  it('does nothing for a plain floor (no texture)', () => {
    expect(() => renderHook(() => useFloorLay(null, 'room-1'))).not.toThrow()
  })
})
