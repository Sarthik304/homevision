// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest'
import { sanitizeRooms } from './sanitizeRooms'
import { flipRoomContent } from './flipRoom'
import { copyRooms } from './copyRooms'
import { toStoredPlan, fromStoredPlan } from './storedPlan'
import { readPlanFile, planFileText } from './planFile'
import { makePlanLink, packedPlanIn, unpackPlan } from './planLink'
import { readAutosave, writeAutosave } from './autosave'
import { splitRoom } from './roomSplitMerge'
import { reshapeStair } from './stairs'
import { newOutsideStair } from './stairsOutside'

// What a stair's look (finish, rail, risers) goes through, and that it comes out the other end the same: sanitizing, mirroring, copying,
// saving a plan (the saved design, a plan link, a plan file, the copy the browser keeps), reshaping and splitting a room.
const room = { id: 'r', name: 'Living', x: 0, y: 0, width: 8, height: 6, walls: { top: true, bottom: true, left: true, right: true }, doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [] }
const styled = { id: 's', x: 2, y: 1, width: 1, length: 4.5, direction: 'n', finish: 'steel', rail: 'glass', risers: 'open' }
const withStair = (stair) => ({ ...room, stairs: [stair] })
const LOOK = { finish: 'steel', rail: 'glass', risers: 'open' }

describe('a stair\'s look is kept', () => {
  beforeEach(() => localStorage.clear())

  it('by sanitizing: valid values stay, bad ones and the usual ones are dropped', () => {
    const [kept] = sanitizeRooms([withStair(styled)])
    expect(kept.stairs[0]).toMatchObject(LOOK)
    const [dropped] = sanitizeRooms([withStair({ ...styled, finish: 'gold', rail: 5, risers: 'half' })])
    ;['finish', 'rail', 'risers'].forEach((key) => expect(key in dropped.stairs[0]).toBe(false))
    const [usual] = sanitizeRooms([withStair({ ...styled, finish: 'wood', rail: 'bar', risers: 'closed' })])
    ;['finish', 'rail', 'risers'].forEach((key) => expect(key in usual.stairs[0]).toBe(false))
    // and a stair that is not written with any of them is left exactly as it was
    const plain = { id: 's', x: 2, y: 1, width: 1, length: 4.5, direction: 'n' }
    expect(sanitizeRooms([withStair(plain)])[0].stairs[0]).toEqual(plain)
  })

  it('by sanitizing, once it has been sanitized: doing it again changes nothing', () => {
    const once = sanitizeRooms([withStair(styled), withStair({ ...styled, id: 't', turn: 'spiral-left', finish: 'concrete' })].map((r, i) => ({ ...r, id: `r${i}` })))
    expect(sanitizeRooms(once)).toEqual(once)
  })

  it('by a flip, either way, and on its way back', () => {
    ;['x', 'y'].forEach((axis) => {
      const flipped = flipRoomContent(withStair(styled), axis)
      expect(flipped.stairs[0]).toMatchObject(LOOK)
      expect(flipRoomContent(flipped, axis).stairs[0]).toEqual(styled)
    })
  })

  it('by a copy, on the same floor and onto another, and by a mirrored copy', () => {
    const own = withStair(styled)
    const same = copyRooms([own], ['r'], {})
    expect(same.copies[0].stairs[0]).toMatchObject(LOOK)
    const mirrored = copyRooms([own], ['r'], { count: 2, mirror: true })
    mirrored.copies.forEach((copy) => expect(copy.stairs[0]).toMatchObject(LOOK))
    // (a copy onto another floor leaves its stairs behind, as it always did: nothing to keep there)
    expect(copyRooms([own], ['r'], { toLevel: 1 }).copies[0].stairs).toBeUndefined()
  })

  it('in the saved design, the plan file, the plan link and the copy kept in the browser', async () => {
    const rooms = sanitizeRooms([withStair(styled)])
    expect(fromStoredPlan(toStoredPlan(rooms, null)).rooms[0].stairs[0]).toMatchObject(LOOK)
    expect(fromStoredPlan(JSON.parse(JSON.stringify(toStoredPlan(rooms, 30, 1, null, null)))).rooms[0].stairs[0]).toMatchObject(LOOK)
    expect(readPlanFile(planFileText({ name: 'Mine', rooms, unit: 'm' })).rooms[0].stairs[0]).toMatchObject(LOOK)
    const { url } = await makePlanLink({ name: 'Mine', rooms }, 'https://homevision.example/')
    expect((await unpackPlan(packedPlanIn(url))).rooms[0].stairs[0]).toMatchObject(LOOK)
    writeAutosave({ rooms, unit: 'm', darkMode: false, lightTone: 'warm', roomLabels: true, dimensionLines: false })
    expect(readAutosave().rooms[0].stairs[0]).toMatchObject(LOOK)
  })

  it('when the stair is reshaped, and when its room is split in two', () => {
    const reshaped = { ...styled, ...reshapeStair(styled, 'u-left') }
    expect(reshaped).toMatchObject({ ...LOOK, turn: 'u-left' })
    const split = splitRoom([withStair(styled)], 'r', { axis: 'down', at: 6 })
    expect(split.ok).toBe(true)
    const stairs = split.rooms.flatMap((r) => r.stairs ?? [])
    expect(stairs).toHaveLength(1)
    expect(stairs[0]).toMatchObject(LOOK)
  })

  it('and an outside stair is in a plan that survives all of it: concrete, flush, and the same after the round trip', async () => {
    const outside = newOutsideStair(room, [room], 'left', 's')
    const rooms = sanitizeRooms([withStair(outside)])
    expect(rooms[0].stairs[0]).toEqual(outside)
    const { url } = await makePlanLink({ name: 'Mine', rooms }, 'https://homevision.example/')
    expect((await unpackPlan(packedPlanIn(url))).rooms[0].stairs[0]).toEqual(outside)
    expect(flipRoomContent(withStair(outside), 'x').stairs[0]).toMatchObject({ direction: 'w', finish: 'concrete' })
  })
})
