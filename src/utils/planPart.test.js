import { describe, expect, it } from 'vitest'
import { openingsToLeftOutRooms, partChoices, partName, planPart } from './planPart'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { unpackPlan, makePlanLink, packedPlanIn } from './planLink'
import { planFileText, readPlanFile } from './planFile'

const room = (id, extra = {}) => ({ id, name: `Room ${id}`, x: 0, y: 0, width: 4, height: 4, doors: [], windows: [], ...extra })
// two rooms side by side on the ground floor sharing a doorway (d1) and a window (w1), and a bedroom upstairs
const house = [
  room('a', { name: 'Kitchen', doors: [{ id: 'd1', wall: 'right', offset: 0.5, width: 0.9 }, { id: 'd2', wall: 'top', offset: 0.3, width: 0.9 }], windows: [{ id: 'w1', wall: 'right', offset: 0.8, width: 1, height: 1 }] }),
  room('b', { name: 'Hall', x: 4, doors: [{ id: 'd1', wall: 'left', offset: 0.5, width: 0.9 }], windows: [{ id: 'w1', wall: 'left', offset: 0.8, width: 1, height: 1 }] }),
  room('c', { name: 'Bedroom', level: 1 }),
]

describe('planPart', () => {
  it('keeps just the rooms asked for, in their own order, with their floors', () => {
    expect(planPart(house, ['c', 'a']).map((r) => r.id)).toEqual(['a', 'c'])
    expect(planPart(house, ['c'])[0].level).toBe(1)
  })

  it('leaves a door between a kept room and a left-out one as an opening in the kept room, in the same place', () => {
    const [kitchen] = planPart(house, ['a'])
    expect(kitchen.doors.map((d) => d.id)).toEqual(['d1', 'd2'])
    expect(kitchen.doors[0]).toEqual(house[0].doors[0])
    expect(kitchen.windows[0]).toEqual(house[0].windows[0])
  })

  it('does not touch the plan it was made from', () => {
    const before = JSON.stringify(house)
    planPart(house, ['a'])
    expect(JSON.stringify(house)).toBe(before)
  })

  it('has no repeated ids except the two halves of an opening that both rooms are still in', () => {
    const ids = (rooms) => rooms.flatMap((r) => [r.id, ...r.doors.map((d) => d.id), ...r.windows.map((w) => w.id)])
    const alone = ids(planPart(house, ['a']))
    expect(new Set(alone).size).toBe(alone.length)
    const both = planPart(house, ['a', 'b'])
    expect(both.flatMap((r) => r.doors.map((d) => d.id)).filter((id) => id === 'd1')).toHaveLength(2) // (still one shared opening)
  })

  it('every room of the sample home can be shared alone, with unique ids', () => {
    INITIAL_ROOMS.forEach((r) => {
      const [only] = planPart(INITIAL_ROOMS, [r.id])
      const ids = [only.id, ...only.doors.map((d) => d.id), ...only.windows.map((w) => w.id), ...only.furniture.map((f) => f.id)]
      expect(new Set(ids).size).toBe(ids.length)
    })
  })
})

describe('openingsToLeftOutRooms', () => {
  it('counts the doors and windows that used to lead into a room that is left out', () => {
    expect(openingsToLeftOutRooms(house, ['a'])).toBe(2) // d1 and w1
    expect(openingsToLeftOutRooms(house, ['b'])).toBe(2)
    expect(openingsToLeftOutRooms(house, ['a', 'b'])).toBe(0)
    expect(openingsToLeftOutRooms(house, ['c'])).toBe(0)
  })
})

describe('partChoices', () => {
  it('offers the selected room by name', () => {
    expect(partChoices({ rooms: house, selectedRoomIds: ['a'], activeLevel: 0 })[0]).toMatchObject({ key: 'selected', label: 'Just Kitchen', what: 'just "Kitchen"', name: 'Kitchen', roomIds: ['a'] })
  })

  it('offers several selected rooms together', () => {
    const [choice] = partChoices({ rooms: house, selectedRoomIds: ['a', 'b'], activeLevel: 0 })
    expect(choice).toMatchObject({ label: 'Just the 2 rooms I picked', what: 'just the 2 rooms you picked', name: '2 rooms', roomIds: ['a', 'b'] })
  })

  it('offers the floor on screen when the house has more than one floor', () => {
    const choices = partChoices({ rooms: house, selectedRoomIds: [], activeLevel: 1 })
    expect(choices).toHaveLength(1)
    expect(choices[0]).toMatchObject({ key: 'floor', name: 'Level 1', roomIds: ['c'] })
    expect(partChoices({ rooms: house, selectedRoomIds: ['a'], activeLevel: 0 }).map((c) => c.key)).toEqual(['selected', 'floor'])
  })

  it('offers nothing for a one-floor house with nothing picked, and ignores a selection that is no longer there', () => {
    expect(partChoices({ rooms: [room('a')], selectedRoomIds: [], activeLevel: 0 })).toEqual([])
    expect(partChoices({ rooms: [room('a')], selectedRoomIds: ['gone'], activeLevel: 0 })).toEqual([])
  })
})

describe('partName', () => {
  it('says it is part of the plan', () => {
    expect(partName('My floor plan', 'Kitchen')).toBe('Part of My floor plan: Kitchen')
    expect(partName('  ', 'Kitchen')).toBe('Part of my floor plan: Kitchen')
  })

  it('stays within what a link keeps, and still starts with "Part of"', () => {
    const name = partName('x'.repeat(200), 'y'.repeat(100))
    expect(name.length).toBeLessThanOrEqual(80)
    expect(name.startsWith('Part of x')).toBe(true)
  })
})

describe('a part travels like a whole plan', () => {
  it('goes through a link and comes out as the same rooms, floors and openings', async () => {
    const part = planPart(house, ['a', 'c'])
    const made = await makePlanLink({ name: partName('Flat', 'Kitchen'), rooms: part }, 'https://app.test/')
    const plan = await unpackPlan(packedPlanIn(made.url))
    expect(plan.rooms.map((r) => r.id)).toEqual(['a', 'c'])
    expect(plan.rooms[1].level).toBe(1)
    expect(plan.rooms[0].doors.map((d) => d.id)).toEqual(['d1', 'd2'])
    expect(plan.name).toBe('Part of Flat: Kitchen')
    expect(plan.plot).toBeNull()
    expect(plan.brief).toBeNull()
  })

  it('goes through a file too', () => {
    const part = planPart(house, ['a'])
    const read = readPlanFile(planFileText({ name: partName('Flat', 'Kitchen'), rooms: part, unit: 'ft' }))
    expect(read.rooms.map((r) => r.id)).toEqual(['a'])
    expect(read.rooms[0].windows[0].id).toBe('w1')
    expect(read.name).toBe('Part of Flat: Kitchen')
  })
})
