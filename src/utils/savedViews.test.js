// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import useDesignsStore from '../store/useDesignsStore'
import { MAX_NAME_LENGTH, MAX_VIEWS, cleanName, cleanViews, emptyViews, packView, readViews, removeView, saveView, suggestedName, togglePackView, viewsScope, writeViews } from './savedViews'

const NOW = { position: [12.3456, 9, 14], target: [0, 3, 0] }
let counter = 0
const makeId = () => `v${(counter += 1)}`

beforeEach(() => {
  localStorage.clear()
  counter = 0
})
afterEach(() => vi.restoreAllMocks())

describe('saving an angle', () => {
  it('keeps the camera as it is now, in centimetres, under the name given', () => {
    const { views, outcome, view } = saveView(emptyViews(), '  Kitchen   from the garden ', NOW, makeId)
    expect(outcome).toBe('saved')
    expect(view).toEqual({ id: 'v1', name: 'Kitchen from the garden', position: [12.35, 9, 14], target: [0, 3, 0] })
    expect(views.list).toEqual([view])
    expect(views.pack).toBeNull()
  })

  it('names it "Angle 1", "Angle 2"… when no name is given', () => {
    let views = emptyViews()
    for (let n = 0; n < 3; n += 1) views = saveView(views, '   ', NOW, makeId).views
    expect(views.list.map((v) => v.name)).toEqual(['Angle 1', 'Angle 2', 'Angle 3'])
    expect(suggestedName(views.list)).toBe('Angle 4')
    expect(suggestedName(removeView(views, 'v2').list)).toBe('Angle 2') // (the first number nobody is using)
  })

  it('cuts a long name down to what a button can show', () => {
    expect(cleanName('x'.repeat(80))).toHaveLength(MAX_NAME_LENGTH)
    expect(cleanName(42)).toBe('')
  })

  it('moves an angle that has the same name (any capitals) to where the camera is now, instead of making a second one', () => {
    const first = saveView(emptyViews(), 'Kitchen', NOW, makeId)
    const again = saveView(first.views, 'kitchen', { position: [1, 2, 3], target: [4, 5, 6] }, makeId)
    expect(again.outcome).toBe('updated')
    expect(again.views.list).toHaveLength(1)
    expect(again.views.list[0]).toMatchObject({ id: 'v1', name: 'kitchen', position: [1, 2, 3], target: [4, 5, 6] })
  })

  it('stops at ten, and says so, but still lets one be moved', () => {
    let views = emptyViews()
    for (let n = 0; n < MAX_VIEWS; n += 1) views = saveView(views, `View ${n}`, NOW, makeId).views
    const eleventh = saveView(views, 'One too many', NOW, makeId)
    expect(eleventh.outcome).toBe('full')
    expect(eleventh.views).toBe(views)
    expect(saveView(views, 'View 3', { position: [1, 1, 1], target: [0, 0, 0] }, makeId).outcome).toBe('updated')
  })
})

describe('removing and starring', () => {
  const two = () => {
    counter = 0 // (so the angles are v1 and v2 each time)
    return saveView(saveView(emptyViews(), 'A', NOW, makeId).views, 'B', NOW, makeId).views
  }

  it('removes an angle, and lets go of the star if it had it', () => {
    const starred = togglePackView(two(), 'v1')
    expect(starred.pack).toBe('v1')
    const without = removeView(starred, 'v1')
    expect(without.list.map((v) => v.name)).toEqual(['B'])
    expect(without.pack).toBeNull()
    expect(removeView(togglePackView(two(), 'v2'), 'v1').pack).toBe('v2')
  })

  it('stars one angle at a time, and the same again takes the star off', () => {
    let views = togglePackView(two(), 'v1')
    views = togglePackView(views, 'v2')
    expect(views.pack).toBe('v2')
    expect(togglePackView(views, 'v2').pack).toBeNull()
    expect(togglePackView(views, 'nope')).toBe(views)
  })
})

describe('keeping them in the browser', () => {
  it('writes and reads them back for the design they were saved for, and only that design', () => {
    const views = saveView(emptyViews(), 'Front door', NOW, makeId).views
    expect(writeViews('d1', views)).toBe(true)
    expect(readViews('d1')).toEqual(views)
    expect(readViews('d2')).toEqual(emptyViews())
    expect(JSON.parse(localStorage.getItem('homevision:views'))).toHaveProperty('d1')
  })

  it('forgets a design that has no angles left, so nothing piles up', () => {
    const views = saveView(emptyViews(), 'Front door', NOW, makeId).views
    writeViews('d1', views)
    writeViews('d1', emptyViews())
    expect(JSON.parse(localStorage.getItem('homevision:views'))).toEqual({})
  })

  it('keeps the angles of the forty most recent designs', () => {
    const views = saveView(emptyViews(), 'A', NOW, makeId).views
    for (let n = 0; n < 45; n += 1) writeViews(`d${n}`, views)
    const kept = Object.keys(JSON.parse(localStorage.getItem('homevision:views')))
    expect(kept).toHaveLength(40)
    expect(kept).toContain('d44')
    expect(kept).not.toContain('d0')
  })

  it('says so when the browser will not keep them', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    expect(writeViews('d1', saveView(emptyViews(), 'A', NOW, makeId).views)).toBe(false)
  })

  it('reads a damaged or foreign entry as nothing, and drops the bad angles from a mixed one', () => {
    localStorage.setItem('homevision:views', 'not json')
    expect(readViews('d1')).toEqual(emptyViews())
    localStorage.setItem('homevision:views', '[1,2]')
    expect(readViews('d1')).toEqual(emptyViews())
    const good = { id: 'a', name: 'Good', position: [1, 2, 3], target: [0, 0, 0] }
    const raw = {
      list: [good, { ...good, id: 'a' }, { ...good, id: 'b', name: '  ' }, { ...good, id: 'c', position: [1, 2] }, { ...good, id: 'd', target: [0, NaN, 0] }, null, { ...good, id: 7 }],
      pack: 'zzz',
    }
    expect(cleanViews(raw)).toEqual({ list: [good], pack: null })
    expect(cleanViews({ list: [good], pack: 'a' }).pack).toBe('a')
    expect(cleanViews(undefined)).toEqual(emptyViews())
  })
})

describe('the angle the plan pack uses', () => {
  it('is the starred one, as a position and target, for the design that is open', () => {
    const saved = saveView(saveView(emptyViews(), 'A', NOW, makeId).views, 'B', { position: [5, 6, 7], target: [1, 1, 1] }, makeId).views
    writeViews('plan', togglePackView(saved, 'v2'))
    expect(viewsScope()).toBe('plan')
    expect(packView()).toEqual({ position: [5, 6, 7], target: [1, 1, 1] })
    expect(packView('another design')).toBeNull()
  })

  it('is nothing until one is starred, so the pack uses the view on screen', () => {
    writeViews('plan', saveView(emptyViews(), 'A', NOW, makeId).views)
    expect(packView()).toBeNull()
  })

  it('follows the saved design that is open', () => {
    useDesignsStore.setState({ activeDesignId: 'abc' })
    try {
      expect(viewsScope()).toBe('abc')
    } finally {
      useDesignsStore.setState({ activeDesignId: null })
    }
  })
})
