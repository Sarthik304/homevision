// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest'
import { GROUP_TITLES, MAX_MEASURED, STANDARD_DOOR_HEIGHT, groupedItems, measureItems, openingSchedule, readChecks, writeChecks } from './measureList'
import { INITIAL_ROOMS } from '../constants/initialLayout'

const room = (extra) => ({ id: 'r1', name: 'Hall', x: 0, y: 0, width: 4, height: 3, shape: 'rect', ...extra })

afterEach(() => localStorage.clear())

describe('measureItems', () => {
  it('is nothing for an empty plan', () => {
    expect(measureItems([], 'm')).toEqual([])
  })

  it('says what the plot is once there is one, and that it is not on the plan until then', () => {
    const plotRow = (plot) => measureItems([room()], 'm', plot).find((i) => i.key === 'other:plot').plan
    expect(plotRow(null)).toBe('not on the plan')
    expect(plotRow({ x: 0, y: 0, width: 9, height: 12 })).toMatch(/^9(\.0)? × 12(\.0)? m$/)
  })

  it('lists the overall size, each room, and the things to check that the plan cannot know', () => {
    const items = measureItems([room(), room({ id: 'r2', name: 'Study', x: 4, width: 2, height: 3 })], 'm')
    expect(items.find((i) => i.key === 'house:0:width').plan).toBe('6.0m')
    expect(items.find((i) => i.key === 'house:0:depth').plan).toBe('3.0m')
    expect(items.find((i) => i.key === 'room:r1')).toMatchObject({ group: 'rooms', what: 'Hall: width × depth', plan: '4.0m × 3.0m' })
    expect(items.find((i) => i.key === 'room:r2').plan).toBe('2.0m × 3.0m')
    expect(items.filter((i) => i.group === 'other').map((i) => i.key)).toEqual(['other:ceiling', 'other:thickness', 'other:columns', 'other:plot'])
    expect(items.find((i) => i.key === 'other:ceiling').plan).toBe('3.0m')
  })

  it('writes sizes in the unit the plan is shown in', () => {
    expect(measureItems([room()], 'ft').find((i) => i.key === 'room:r1').plan).toBe('13.12ft × 9.84ft')
  })

  it('asks for the corner cut out of an L-shaped room, and all four sides of a four-sided one', () => {
    const l = room({ shape: 'L', width: 6, height: 5, notchWidth: 2, notchHeight: 2 })
    expect(measureItems([l], 'm').find((i) => i.key === 'room:r1').plan).toBe('6.0m × 5.0m; cut-out 2.0m × 2.0m')
    const corners = { tl: { x: 0, y: 0 }, tr: { x: 4, y: 0 }, br: { x: 4, y: 3 }, bl: { x: 0, y: 4 } }
    const quad = room({ shape: 'quad', corners })
    expect(measureItems([quad], 'm').find((i) => i.key === 'room:r1').plan).toBe('4.0m, 3.0m, 4.1m, 4.0m')
  })

  it('has each door and window once, with its sizes, even when it is in the wall of two rooms', () => {
    const a = room({ doors: [{ id: 'd1', wall: 'right', offset: 0.5, width: 0.9 }], windows: [{ id: 'w1', wall: 'top', offset: 0.5, width: 1.2, height: 1.2, sill: 0.9 }] })
    const b = room({ id: 'r2', name: 'Study', x: 4, width: 2, doors: [{ id: 'd1', wall: 'left', offset: 0.5, width: 0.9 }] })
    const items = measureItems([a, b], 'm')
    expect(items.filter((i) => i.group === 'doors')).toHaveLength(1)
    expect(items.find((i) => i.key === 'door:d1')).toMatchObject({ what: 'Door, in the wall between Hall and Study: width of the opening', plan: '0.9m' })
    expect(items.find((i) => i.key === 'window:w1').plan).toBe('1.2m × 1.2m, sill 0.9m')
  })

  it('names the floor when the house has more than one', () => {
    const upstairs = room({ id: 'r2', name: 'Loft', level: 1 })
    const items = measureItems([room(), upstairs], 'm')
    expect(items.find((i) => i.key === 'room:r2').what).toBe('Level 1, Loft: width × depth')
    expect(items.find((i) => i.key === 'house:1:width').what).toMatch(/^Level 1: Overall width/)
  })

  it('lists the walls drawn inside a room, with their length', () => {
    const walled = room({ interiorWalls: [{ id: 'iw1', x1: 0, y1: 1, x2: 3, y2: 1 }] })
    expect(measureItems([walled], 'm').find((i) => i.key === 'wall:r1:iw1')).toMatchObject({ group: 'walls', plan: '3.0m' })
  })

  it('keeps the same keys for the same plan, and every key is different', () => {
    const keys = measureItems(INITIAL_ROOMS, 'ft').map((i) => i.key)
    expect(new Set(keys).size).toBe(keys.length)
    expect(measureItems(INITIAL_ROOMS, 'm').map((i) => i.key)).toEqual(keys)
  })
})

describe('openingSchedule', () => {
  it('gives each door (drawn at the standard height) and window once, with its place and size', () => {
    const rows = openingSchedule([room({ doors: [{ id: 'd1', wall: 'top', offset: 0.5, width: 0.9, preset: 'bedroom' }], windows: [{ id: 'w1', wall: 'left', offset: 0.5, width: 1.5, height: 2.1, sill: 0, preset: 'french' }] })])
    expect(rows).toEqual([
      expect.objectContaining({ kind: 'door', name: 'Bedroom door', where: 'on the top wall of Hall', width: 0.9, height: STANDARD_DOOR_HEIGHT, sill: null }),
      expect.objectContaining({ kind: 'window', name: 'French window', width: 1.5, height: 2.1, sill: 0 }),
    ])
  })

  it('uses the usual sill and height for a window drawn before they could be set', () => {
    const [row] = openingSchedule([room({ windows: [{ id: 'w1', wall: 'top', offset: 0.5, width: 1 }] })])
    expect(row).toMatchObject({ name: 'Window', height: 1.2, sill: 0.9 })
  })

  it('is empty when there are none', () => {
    expect(openingSchedule([room()])).toEqual([])
  })

  it('has the sample home\'s sixteen openings', () => {
    expect(openingSchedule(INITIAL_ROOMS)).toHaveLength(16)
  })
})

describe('groupedItems', () => {
  it('splits the items by group in the order of the titles, and leaves out an empty group', () => {
    const groups = groupedItems(measureItems([room()], 'm'))
    expect(groups.map((g) => g.group)).toEqual(['house', 'rooms', 'other'])
    expect(groups[0].title).toBe(GROUP_TITLES.house)
  })
})

describe('the ticks and what was measured', () => {
  it('keeps them for the plan they belong to, and not for another', () => {
    expect(writeChecks('d1', { 'room:r1': { done: true, measured: '4.02 m' } })).toBe(true)
    expect(readChecks('d1')).toEqual({ 'room:r1': { done: true, measured: '4.02 m' } })
    expect(readChecks('d2')).toEqual({})
  })

  it('forgets an item that is unticked and has nothing written', () => {
    writeChecks('d1', { a: { done: false, measured: '' }, b: { done: false, measured: '3 m' } })
    expect(readChecks('d1')).toEqual({ b: { done: false, measured: '3 m' } })
  })

  it('keeps what was written short, as plain text on one line', () => {
    writeChecks('d1', { a: { done: true, measured: `12\n${'x'.repeat(100)}\u202E` } })
    const { measured } = readChecks('d1').a
    expect(measured.length).toBeLessThanOrEqual(MAX_MEASURED)
    expect(measured).not.toMatch(/[\n\u202E]/)
  })

  it('is nothing for damaged storage', () => {
    localStorage.setItem('homevision:measure-checks', '{oops')
    expect(readChecks('d1')).toEqual({})
    localStorage.setItem('homevision:measure-checks', JSON.stringify({ d1: { a: 'yes', b: { done: 'true', measured: 5 } } }))
    expect(readChecks('d1')).toEqual({})
  })

  it('keeps only the plans last worked on', () => {
    for (let i = 0; i < 25; i += 1) writeChecks(`d${i}`, { a: { done: true, measured: '' } })
    expect(readChecks('d0')).toEqual({})
    expect(readChecks('d24')).toEqual({ a: { done: true, measured: '' } })
  })
})
