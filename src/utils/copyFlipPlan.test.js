import { describe, expect, it } from 'vitest'
import { MAX_LEVELS } from '../constants/levels'
import { canMirrorScope, copyPreview, newFloorLevel, planCopy, planFlip, scopeRooms, scopeSummary } from './copyFlipPlan'
import { randomRooms, rectRoom } from './qToZTestHelpers'
import { sanitizeRooms } from './sanitizeRooms'
import { deepFreeze } from './copyFlipFixture'

const room = (id, name, x, y, width, height, extra = {}) => rectRoom(id, x, y, width, height, { name, wallColor: '#ffffff', floorColor: '#d4c5a9', ...extra })
const stateOf = (rooms, extra = {}) => ({ rooms, selectedRoomIds: [], selectedRoomId: null, activeLevel: 0, plot: null, north: null, layoutVersion: 0, ...extra })

const flat = () => [room('a', 'Hall', 0, 0, 6, 4), room('b', 'Bedroom', 6, 0, 4, 4), room('c', 'Study', 0, 0, 5, 4, { level: 1 })]

describe('scopeRooms', () => {
  it('is the picked rooms for "selected", in the order they are on the plan, by the list or by the single selection, and not the ones that are gone', () => {
    const rooms = flat()
    expect(scopeRooms(stateOf(rooms, { selectedRoomIds: ['b', 'a', 'gone'] }), 'selected').rooms.map((r) => r.id)).toEqual(['a', 'b'])
    expect(scopeRooms(stateOf(rooms, { selectedRoomId: 'c' }), 'selected').rooms.map((r) => r.id)).toEqual(['c'])
  })

  it('is the rooms on the floor being edited for "floor", and every room for "plan"', () => {
    const rooms = flat()
    expect(scopeRooms(stateOf(rooms), 'floor').rooms.map((r) => r.id)).toEqual(['a', 'b'])
    expect(scopeRooms(stateOf(rooms, { activeLevel: 1 }), 'floor').rooms.map((r) => r.id)).toEqual(['c'])
    expect(scopeRooms(stateOf(rooms), 'plan').rooms).toHaveLength(3)
  })

  it('says why when there is nothing to work on, in words', () => {
    expect(scopeRooms(stateOf(flat()), 'selected')).toMatchObject({ ok: false, rooms: [], why: 'Pick a room first (click one on the plan or in the list), or choose This floor or Whole plan.' })
    expect(scopeRooms(stateOf(flat(), { activeLevel: 3 }), 'floor').why).toBe('There are no rooms on this floor yet.')
    expect(scopeRooms(stateOf([]), 'plan').why).toBe('The plan has no rooms yet.')
    expect(scopeRooms(stateOf(flat()), 'galaxy').why).toMatch(/Choose what to work on/)
  })
})

describe('scopeSummary', () => {
  it('says what each choice means right now', () => {
    const rooms = flat()
    expect(scopeSummary(stateOf(rooms, { selectedRoomIds: ['a'] }), 'selected')).toBe('"Hall" is picked.')
    expect(scopeSummary(stateOf(rooms, { selectedRoomIds: ['a', 'b'] }), 'selected')).toBe('2 rooms are picked.')
    expect(scopeSummary(stateOf(rooms), 'floor')).toBe('2 rooms on the ground floor.')
    expect(scopeSummary(stateOf(rooms, { activeLevel: 1 }), 'floor')).toBe('1 room on the level 1.')
    expect(scopeSummary(stateOf(rooms), 'plan')).toBe('3 rooms on 2 floors. Flipping the whole plan flips its plot and north arrow too.')
    expect(scopeSummary(stateOf(rooms), 'selected')).toMatch(/^Pick a room first/)
  })
})

describe('canMirrorScope', () => {
  it('is fine for plain rooms and for L-shaped ones (an L can be mirrored: see lFlip.js)', () => {
    const rooms = [...flat(), room('l', 'Living', 20, 0, 6, 6, { shape: 'L', notchWidth: 2, notchHeight: 2 })]
    expect(canMirrorScope(stateOf(rooms), 'floor')).toEqual({ ok: true, why: '' })
    expect(canMirrorScope(stateOf(rooms), 'plan')).toEqual({ ok: true, why: '' })
    expect(canMirrorScope(stateOf(rooms, { selectedRoomIds: ['l'] }), 'selected')).toEqual({ ok: true, why: '' })
    expect(canMirrorScope(stateOf(rooms), 'selected').ok).toBe(true) // (nothing picked: nothing to complain about yet)
  })

  it('names an L-shaped room that has lost the size of its corner, which has nothing to mirror', () => {
    const rooms = [...flat(), room('l', 'Living', 20, 0, 6, 6, { shape: 'L' })]
    expect(canMirrorScope(stateOf(rooms), 'floor')).toEqual({ ok: false, why: "The L-shaped room 'Living' has no size for its corner, so it cannot be flipped." })
  })
})

describe('copyPreview', () => {
  it('says what the copies will be, in one line', () => {
    expect(copyPreview({ count: 3, mirror: true, direction: 'right' })).toBe('3 copies, each a mirror image of the one before, side by side to the right, touching.')
    expect(copyPreview({ count: 2, mirror: false, direction: 'left', gap: 1.5, unit: 'm' })).toBe('2 copies, all the same way round, side by side to the left, 1.5 m apart.')
    expect(copyPreview({ count: 1, mirror: true, direction: 'up' })).toBe('1 copy, a mirror image, side by side above, touching.')
    expect(copyPreview({ count: 1, direction: 'down', gap: 3, unit: 'ft' })).toBe('1 copy, the same way round, side by side below, 9.84 ft apart.')
  })

  it('says it for a floor, existing or new', () => {
    expect(copyPreview({ toLevel: 0, levels: 2 })).toBe('1 copy on Ground floor, at the same place.')
    expect(copyPreview({ toLevel: 2, levels: 2 })).toBe('1 copy on a new floor above (Level 2), at the same place.')
    expect(copyPreview({ toLevel: 1, levels: 2, mirror: true, direction: 'down' })).toBe('1 copy on Level 1, at the same place, mirrored top to bottom.')
  })

  it('keeps to 1 to 20 copies, whatever it is given', () => {
    expect(copyPreview({ count: Number.NaN })).toMatch(/^1 copy,/)
  })
})

describe('newFloorLevel', () => {
  it('is the floor above the top one', () => {
    expect(newFloorLevel([room('a', 'A', 0, 0, 1, 1)])).toBe(1)
    expect(newFloorLevel(flat())).toBe(2)
  })
})

describe('planFlip and planCopy', () => {
  it('do not change what they are given, however deep, and say what to put in the store', () => {
    const state = deepFreeze(stateOf(flat(), { selectedRoomIds: ['a'], plot: { x: -1, y: -1, width: 20, height: 10 }, north: 30 }))
    const flip = planFlip(state, 'plan', 'x')
    expect(flip.ok).toBe(true)
    expect(Object.keys(flip.patch)).toEqual(['rooms', 'plot', 'north'])
    expect(flip.flipped).toMatchObject({ axis: 'x', about: 5, from: { north: 30 }, to: { north: 330 } })
    const copy = planCopy(state, 'selected', { count: 2, mirror: true })
    expect(copy.ok).toBe(true)
    expect(Object.keys(copy.patch).sort()).toEqual(['layoutVersion', 'rooms', 'selectedRoomId', 'selectedRoomIds'])
    expect(copy.patch.rooms.slice(0, 3)).toEqual(state.rooms)
  })

  it('only flips the rooms when it is not the whole plan', () => {
    const state = stateOf(flat(), { selectedRoomIds: ['a'], plot: { x: 0, y: 0, width: 20, height: 10 }, north: 30 })
    const { patch, flipped } = planFlip(state, 'selected', 'y')
    expect(Object.keys(patch)).toEqual(['rooms'])
    expect(flipped).toBeNull()
  })

  it('say so when a copy side by side lands on top of a room that is already there, and say nothing when it has the space', () => {
    // the hall copied to the right lands on the bedroom next to it; the bedroom copied to the right lands in the clear; a copy on another floor
    // only counts the rooms on its own floor (the study is above, so it is not in the way of anything on the ground floor)
    const blocked = planCopy(stateOf(flat(), { selectedRoomIds: ['a'] }), 'selected', { direction: 'right' })
    expect(blocked.ok).toBe(true)
    expect(blocked.message).toContain('Some of the copies stand on top of rooms that are already there: move them where you want them.')
    expect(blocked.message).not.toContain('already on the')
    const clear = planCopy(stateOf(flat(), { selectedRoomIds: ['b'] }), 'selected', { direction: 'right' })
    expect(clear.message).not.toContain('stand on top')
    expect(planCopy(stateOf(flat()), 'floor', { direction: 'right' }).message).not.toContain('stand on top')
  })

  it('refuse a copy to a floor past the limit with the words for it, and a copy of nothing', () => {
    const tower = Array.from({ length: MAX_LEVELS }, (_, level) => room(`r${level}`, `Flat ${level}`, 0, 0, 4, 4, level > 0 ? { level } : {}))
    expect(planCopy(stateOf(tower, { selectedRoomIds: ['r0'] }), 'selected', { toLevel: MAX_LEVELS }).message).toBe(`A house can have up to ${MAX_LEVELS} floors, and this one already has ${MAX_LEVELS}.`)
    expect(planCopy(stateOf(tower), 'selected', {}).ok).toBe(false)
  })
})

// ---- random plans -----------------------------------------------------------------------------------------------------------------

// every number to a millionth, so that what a flip rounds to a billionth does not count as a difference
const approx = (value) => JSON.parse(JSON.stringify(value, (key, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 + 0 : v)))
// a random plan with every doorway and window in the middle of its wall: a flip pushes one that is too near a wall's end in from it (see flipRoom.js),
// which is no longer the offset it had, so only those can come back as they were
const centred = (rooms) => rooms.map((r) => ({ ...r, doors: r.doors.map((d) => ({ ...d, offset: 0.5 })), windows: r.windows.map((w) => ({ ...w, offset: 0.5 })) }))
// (a flip of an L writes down what was only meant: that a room with no turn written down has a turn of 0, and that a stair with no direction climbs north)
const withTurn = (rooms, flipped) =>
  rooms.map((r) => (r.shape === 'L' && flipped.some((f) => f.id === r.id) ? { ...r, rotation: r.rotation ?? 0, ...(r.stairs ? { stairs: r.stairs.map((stair) => ({ ...stair, direction: stair.direction ?? 'n' })) } : {}) } : r))
const SEEDS = Array.from({ length: 80 }, (_, i) => i + 1)

describe('random plans', () => {
  it('come back unchanged when flipped twice (the whole plan, a floor or some rooms, either way), L-shaped rooms and all', () => {
    let flippable = 0
    let withL = 0
    SEEDS.forEach((seed) => {
      const rooms = centred(randomRooms(seed, seed % 2 === 0))
      const state = stateOf(rooms, { plot: { x: -3, y: -3, width: 40, height: 40 }, north: 20, selectedRoomIds: [rooms[0].id] })
      ;['plan', 'floor', 'selected'].forEach((scope) =>
        ['x', 'y'].forEach((axis) => {
          const once = planFlip(state, scope, axis)
          if (!scopeRooms(state, scope).ok) return expect(once.ok).toBe(false) // (a plan with nothing on the ground floor has nothing to flip there)
          expect(once.ok, `seed ${seed} ${scope} ${axis}: ${once.message}`).toBe(true)
          flippable += 1
          if (scopeRooms(state, scope).rooms.some((r) => r.shape === 'L')) withL += 1
          const twice = planFlip({ ...state, ...once.patch }, scope, axis)
          expect(twice.ok, `seed ${seed} ${scope} ${axis}`).toBe(true)
          expect(approx(twice.patch.rooms), `seed ${seed} ${scope} ${axis}`).toEqual(approx(withTurn(rooms, scopeRooms(state, scope).rooms)))
          if (scope === 'plan') {
            expect(twice.patch.plot).toEqual(state.plot)
            expect(twice.patch.north).toBe(state.north)
          }
        })
      )
    })
    expect(flippable).toBeGreaterThan(150)
    expect(withL).toBeGreaterThan(30) // (and a good many of them have an L in them)
  })

  it('make copies that sanitizeRooms keeps exactly as they are (and the plan they are added to), for every way of copying', () => {
    let tried = 0
    SEEDS.forEach((seed) => {
      const base = sanitizeRooms(randomRooms(seed, true))
      if (JSON.stringify(sanitizeRooms(base)) !== JSON.stringify(base)) return // (a random plan that sanitizeRooms itself would change is no test of ours)
      const state = stateOf(base)
      const top = newFloorLevel(base)
      const ways = [{ count: 3, gap: 0.5 }, { direction: 'down', count: 2 }, { toLevel: top }, { count: 3, mirror: true }, { direction: 'up', count: 2, mirror: true, gap: 1 }, { toLevel: top, mirror: true }]
      ways.forEach((options) => {
        const plan = planCopy(state, 'plan', options)
        if (!plan.ok) {
          expect(plan.message, `seed ${seed} ${JSON.stringify(options)}`).toMatch(/different floors/) // (a plan on several floors cannot all go to one floor)
          return
        }
        tried += 1
        expect(sanitizeRooms(plan.patch.rooms), `seed ${seed} ${JSON.stringify(options)}`).toEqual(plan.patch.rooms)
        expect(new Set(plan.patch.rooms.map((r) => r.id)).size).toBe(plan.patch.rooms.length)
        expect(new Set(plan.patch.rooms.map((r) => r.name.toLowerCase())).size).toBe(plan.patch.rooms.length)
      })
    })
    expect(tried).toBeGreaterThan(100)
  })

  it('make the same copies from a floor of the plan as from the plan, when it has one floor', () => {
    const rooms = flat().slice(0, 2)
    const a = planCopy(stateOf(rooms), 'floor', { count: 2, mirror: true })
    const b = planCopy(stateOf(rooms), 'plan', { count: 2, mirror: true })
    const shape = (plan) => plan.patch.rooms.map((r) => [r.name, r.x, r.y])
    expect(shape(a)).toEqual(shape(b))
  })
})
