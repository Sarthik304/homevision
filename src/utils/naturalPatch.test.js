import { describe, expect, it } from 'vitest'
import { Vector4 } from 'three'
import { NATURAL_STREAKS, makeNaturalPatch } from './naturalPatch'
import { floorSpec, groundSpec, wallSpec } from './naturalLook'
import { sharedNaturalTexture } from './naturalTextures'

const texture = sharedNaturalTexture('plaster')
const compile = (patch) => {
  const shader = { uniforms: {}, vertexShader: 'void main() {\n#include <begin_vertex>\n}', fragmentShader: 'void main() {\n#include <color_fragment>\n}' }
  patch.props.onBeforeCompile(shader)
  return shader
}
const windowed = wallSpec({ seed: 'w', side: 1, windows: [{ start: 1, end: 2, sill: 0.9 }], length: 5 })
const plain = wallSpec({ seed: 'w', side: 1, length: 5 })

describe('the shader patch of a surface', () => {
  it('gives a material key and the two props that wear the look', () => {
    const patch = makeNaturalPatch(plain, texture)
    expect(typeof patch.key).toBe('string')
    expect(typeof patch.props.onBeforeCompile).toBe('function')
    expect(typeof patch.props.customProgramCacheKey()).toBe('string')
  })

  it('adds the picture, the strengths and the band to the material’s own uniforms, from the spec', () => {
    const { uniforms } = compile(makeNaturalPatch(plain, texture))
    expect(uniforms.uNatMap.value).toBe(texture)
    expect(uniforms.uNatAmp.value.toArray()).toEqual(plain.amp)
    expect(uniforms.uNatBand.value).toEqual(new Vector4(...plain.band))
    expect(uniforms.uNatBand2.value).toEqual(new Vector4(...plain.band2))
    expect(uniforms.uNatSide.value).toBe(1)
    const xf = uniforms.uNatXf.value
    expect(Math.hypot(xf.x, xf.y)).toBeCloseTo(1 / plain.size) // (the turn keeps the size)
    expect([xf.z, xf.w]).toEqual([plain.x, plain.y])
    expect(uniforms.uNatWin).toBeUndefined()
  })

  it('adds its lines to both shaders, with the defines first, and nothing else of the standard shader is lost', () => {
    const shader = compile(makeNaturalPatch(windowed, texture))
    expect(shader.vertexShader.startsWith('#define NAT_PLANE 0')).toBe(true)
    expect(shader.fragmentShader).toContain(`#define NAT_STREAKS ${NATURAL_STREAKS}`)
    expect(shader.vertexShader).toContain('#include <begin_vertex>')
    expect(shader.fragmentShader).toContain('#include <color_fragment>')
    expect(shader.fragmentShader).toContain('diffuseColor.rgb *=')
    expect(shader.uniforms.uNatWin.value).toBeInstanceOf(Float32Array)
    expect(shader.uniforms.uNatWin.value.length).toBe(NATURAL_STREAKS * 4)
  })

  it('shares one compiled shader between surfaces of the same kind, and not between different kinds', () => {
    const key = (spec) => makeNaturalPatch(spec, texture).props.customProgramCacheKey()
    expect(key(plain)).toBe(key(wallSpec({ seed: 'another wall', side: -1, length: 9 })))
    expect(key(plain)).not.toBe(key(windowed))
    expect(key(plain)).not.toBe(key(floorSpec('r')))
    expect(key(plain)).not.toBe(key(wallSpec({ seed: 'w', finish: true, side: 1 })))
    expect(key(groundSpec('lawn', [0, 0]))).not.toBe(key(floorSpec('r'))) // (the lawn lays its picture twice)
  })

  it('makes a fresh material key when the spec changes, and the same one when it does not', () => {
    expect(makeNaturalPatch(plain, texture).key).toBe(makeNaturalPatch({ ...plain }, texture).key)
    expect(makeNaturalPatch(plain, texture).key).not.toBe(makeNaturalPatch(wallSpec({ seed: 'z', side: 1, length: 5 }), texture).key)
  })
})
