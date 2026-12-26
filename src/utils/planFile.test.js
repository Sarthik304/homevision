// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { downloadPlanFile, planFileName, planFileText, readPlanFile, PLAN_FILE_VERSION } from './planFile'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { buildTemplate } from '../constants/templates'

const NOW = new Date('2026-12-26T10:00:00Z')

describe('planFileText', () => {
  it('says what it is, what its numbers mean, and carries every room', () => {
    const data = JSON.parse(planFileText({ name: 'Plan A', rooms: INITIAL_ROOMS, unit: 'ft' }, NOW))
    expect(data).toMatchObject({ format: 'homevision-plan', version: PLAN_FILE_VERSION, name: 'Plan A', exportedAt: '2026-12-26T10:00:00.000Z', units: { geometry: 'metres', shownIn: 'ft' } })
    expect(data.scale).toMatch(/1 unit = 1 metre/)
    expect(data.rooms).toHaveLength(INITIAL_ROOMS.length)
  })

  it('names a plan with no name', () => {
    expect(JSON.parse(planFileText({ name: '  ', rooms: [], unit: 'm' }, NOW)).name).toBe('My floor plan')
  })

  it('is spread over lines, so a person can read it', () => {
    expect(planFileText({ name: 'A', rooms: [], unit: 'm' }, NOW).split('\n').length).toBeGreaterThan(5)
  })
})

describe('planFileName', () => {
  it('is safe on any disk', () => {
    expect(planFileName('My floor plan')).toBe('my-floor-plan.homevision.json')
    expect(planFileName('  Plan: A/B?  ')).toBe('plan-a-b.homevision.json')
    expect(planFileName('')).toBe('floor-plan.homevision.json')
    expect(planFileName('日本語')).toBe('floor-plan.homevision.json')
  })
})

describe('readPlanFile', () => {
  const file = (rooms, extra = {}) => JSON.stringify({ format: 'homevision-plan', version: 1, name: 'Plan A', units: { shownIn: 'ft' }, rooms, ...extra })

  it('gives back what was written: the sample home and each ready-made home survive a trip through a file', () => {
    for (const rooms of [INITIAL_ROOMS, buildTemplate('2bhk'), buildTemplate('4bhk')]) {
      const back = readPlanFile(planFileText({ name: 'Plan A', rooms, unit: 'ft' }, NOW))
      expect(back.name).toBe('Plan A')
      expect(back.unit).toBe('ft')
      expect(back.rooms).toEqual(rooms)
    }
  })

  it('writes which way north points, in words a person can follow, and reads it back', () => {
    const text = planFileText({ name: 'Plan A', rooms: INITIAL_ROOMS, unit: 'ft', north: 40 }, NOW)
    expect(JSON.parse(text).north).toBe(40)
    expect(JSON.parse(text).scale).toMatch(/north.*clockwise from the top of the plan/)
    expect(readPlanFile(text).north).toBe(40)
    expect(JSON.parse(planFileText({ name: 'Plan A', rooms: INITIAL_ROOMS, unit: 'ft' }, NOW)).north).toBeNull()
    expect(readPlanFile(planFileText({ name: 'Plan A', rooms: INITIAL_ROOMS, unit: 'ft' }, NOW)).north).toBeNull()
    expect(readPlanFile(file(INITIAL_ROOMS, { north: 'up' })).north).toBeNull() // a file edited by hand
    expect(readPlanFile(file(INITIAL_ROOMS, { north: 450 })).north).toBe(90)
    expect(readPlanFile(file(INITIAL_ROOMS)).north).toBeNull() // a file from before north
  })

  it('writes how far the walls are lowered in 3D, in words a person can follow, and reads it back', () => {
    const text = planFileText({ name: 'Plan A', rooms: INITIAL_ROOMS, unit: 'ft', cutHeight: 1.2 }, NOW)
    expect(JSON.parse(text).cutHeight).toBe(1.2)
    expect(JSON.parse(text).scale).toMatch(/cutHeight.*3D view.*metres above each floor/)
    expect(readPlanFile(text).cutHeight).toBe(1.2)
    expect(JSON.parse(planFileText({ name: 'Plan A', rooms: INITIAL_ROOMS, unit: 'ft' }, NOW)).cutHeight).toBeNull()
    expect(readPlanFile(planFileText({ name: 'Plan A', rooms: INITIAL_ROOMS, unit: 'ft' }, NOW)).cutHeight).toBeNull()
    expect(readPlanFile(file(INITIAL_ROOMS, { cutHeight: 'low' })).cutHeight).toBeNull() // a file edited by hand
    expect(readPlanFile(file(INITIAL_ROOMS, { cutHeight: 40 })).cutHeight).toBeNull() // (higher than the walls: full walls)
    expect(readPlanFile(file(INITIAL_ROOMS)).cutHeight).toBeNull() // a file from before the cutaway
  })

  it('writes the plot, in words a person can follow, and reads it back', () => {
    const plot = { x: -1, y: 2, width: 9.144, height: 12.192 }
    const text = planFileText({ name: 'Plan A', rooms: INITIAL_ROOMS, unit: 'ft', plot }, NOW)
    expect(JSON.parse(text).plot).toEqual(plot)
    expect(JSON.parse(text).scale).toMatch(/plot is the land the house stands on.*top-left corner.*in metres/)
    expect(readPlanFile(text).plot).toEqual(plot)
    expect(JSON.parse(planFileText({ name: 'Plan A', rooms: INITIAL_ROOMS, unit: 'ft' }, NOW)).plot).toBeNull()
    expect(readPlanFile(planFileText({ name: 'Plan A', rooms: INITIAL_ROOMS, unit: 'ft' }, NOW)).plot).toBeNull()
    expect(readPlanFile(file(INITIAL_ROOMS, { plot: 'big' })).plot).toBeNull() // a file edited by hand
    expect(readPlanFile(file(INITIAL_ROOMS, { plot: { x: 0, y: 0, width: -3, height: 4 } })).plot).toBeNull()
    expect(readPlanFile(file(INITIAL_ROOMS, { plot: { x: 0, y: 0, width: 5000, height: 4 } })).plot).toMatchObject({ width: 1000 })
    expect(readPlanFile(file(INITIAL_ROOMS)).plot).toBeNull() // a file from before plots
    expect(readPlanFile(JSON.stringify(INITIAL_ROOMS)).plot).toBeNull() // a plain list of rooms
  })

  it('writes the brief for the architect, says what it is, and reads it back cleaned', () => {
    const brief = { adults: 2, children: 1, mustHave: 'A pooja room', budget: '40 to 50 lakh' }
    const text = planFileText({ name: 'Plan A', rooms: INITIAL_ROOMS, unit: 'ft', brief }, NOW)
    expect(JSON.parse(text).brief).toEqual(brief)
    expect(JSON.parse(text).scale).toMatch(/brief is what the person wrote for their architect/)
    expect(readPlanFile(text).brief).toEqual(brief)
    expect(JSON.parse(planFileText({ name: 'Plan A', rooms: INITIAL_ROOMS, unit: 'ft' }, NOW)).brief).toBeNull()
    expect(readPlanFile(planFileText({ name: 'Plan A', rooms: INITIAL_ROOMS, unit: 'ft' }, NOW)).brief).toBeNull()
    expect(readPlanFile(file(INITIAL_ROOMS, { brief: 'hello' })).brief).toBeNull() // a file edited by hand
    expect(readPlanFile(file(INITIAL_ROOMS, { brief: { mustHave: 'ok\u0000\u202E', evil: '<script>' } })).brief).toEqual({ mustHave: 'ok' })
    expect(readPlanFile(file(INITIAL_ROOMS)).brief).toBeNull() // a file from before the brief
    expect(readPlanFile(JSON.stringify(INITIAL_ROOMS)).brief).toBeNull() // a plain list of rooms
  })

  it('opens a plain list of rooms too', () => {
    const back = readPlanFile(JSON.stringify(INITIAL_ROOMS))
    expect(back.rooms).toHaveLength(INITIAL_ROOMS.length)
    expect(back.name).toBe('My floor plan')
    expect(back.unit).toBeNull()
  })

  it('keeps an empty plan', () => {
    expect(readPlanFile(file([])).rooms).toEqual([])
  })

  it('says so when it is not JSON, or not a plan', () => {
    expect(() => readPlanFile('hello')).toThrow(/isn't a HomeVision plan file/)
    expect(() => readPlanFile('42')).toThrow(/isn't a HomeVision plan file/)
    expect(() => readPlanFile('null')).toThrow(/isn't a HomeVision plan file/)
    expect(() => readPlanFile(JSON.stringify({ format: 'something-else', rooms: [] }))).toThrow(/isn't a HomeVision plan file/)
  })

  it('says to update for a file from a newer version', () => {
    expect(() => readPlanFile(file([], { version: 99 }))).toThrow(/newer version/)
  })

  it('says the plan is damaged when it has no list of rooms', () => {
    expect(() => readPlanFile(file(null))).toThrow(/damaged/)
    expect(() => readPlanFile(JSON.stringify({ format: 'homevision-plan', version: 1 }))).toThrow(/damaged/)
  })

  it('cleans what it reads, like a design from a link: a room with a missing list or a nonsense size does not get through as it was', () => {
    const back = readPlanFile(file([{ id: 'r1', name: 'Hall', x: 0, y: 0, width: 'wide', height: 4 }]))
    expect(Number.isFinite(back.rooms[0].width)).toBe(true)
    expect(Array.isArray(back.rooms[0].doors)).toBe(true)
  })

  it('ignores a unit it does not know, and cuts a long name', () => {
    const back = readPlanFile(file([], { units: { shownIn: 'furlongs' }, name: 'x'.repeat(200) }))
    expect(back.unit).toBeNull()
    expect(back.name).toHaveLength(80)
  })

  it('refuses a file too big to be a plan', () => {
    expect(() => readPlanFile('x'.repeat(26_000_000))).toThrow(/too big/)
  })
})

describe('downloadPlanFile', () => {
  afterEach(() => vi.restoreAllMocks())

  it('hands the browser a .homevision.json file holding the plan', async () => {
    let blob = null
    URL.createObjectURL = vi.fn((b) => ((blob = b), 'blob:test'))
    URL.revokeObjectURL = vi.fn()
    const click = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function () {
      expect(this.download).toBe('plan-a.homevision.json')
      expect(this.href).toContain('blob:test')
    })
    downloadPlanFile({ name: 'Plan A', rooms: INITIAL_ROOMS, unit: 'm' })
    expect(click).toHaveBeenCalledTimes(1)
    expect(blob.type).toBe('application/json')
    expect(JSON.parse(await blob.text()).rooms).toHaveLength(INITIAL_ROOMS.length)
  })
})
