import { afterEach, describe, expect, it, vi } from 'vitest'
import { canSaveSvg, registerSvgSaver, saveSvg } from './planExport'

let unregister = null
afterEach(() => {
  unregister?.()
  unregister = null
})

describe('saving the plan as an SVG drawing', () => {
  it('cannot while the 2D plan is not on the screen', async () => {
    expect(canSaveSvg()).toBe(false)
    expect(await saveSvg()).toEqual({ ok: false, reason: 'not-2d' })
  })

  it('asks the editor once it has said it can', async () => {
    const save = vi.fn().mockResolvedValue({ ok: true, name: 'plan.svg' })
    unregister = registerSvgSaver(save)
    expect(canSaveSvg()).toBe(true)
    expect(await saveSvg()).toEqual({ ok: true, name: 'plan.svg' })
    expect(save).toHaveBeenCalledTimes(1)
  })

  it('cannot again once the editor has gone', async () => {
    registerSvgSaver(async () => ({ ok: true, name: 'plan.svg' }))()
    expect(canSaveSvg()).toBe(false)
  })

  it('does not let an old editor take the newer one away', () => {
    const first = registerSvgSaver(async () => ({ ok: true, name: 'a.svg' }))
    unregister = registerSvgSaver(async () => ({ ok: true, name: 'b.svg' }))
    first()
    expect(canSaveSvg()).toBe(true)
  })

  it('says it failed, rather than throwing, when the editor could not make it', async () => {
    unregister = registerSvgSaver(async () => {
      throw new Error('no canvas')
    })
    expect(await saveSvg()).toEqual({ ok: false, reason: 'failed' })
  })
})
