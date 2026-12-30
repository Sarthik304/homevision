import { describe, expect, it } from 'vitest'
import { MAX_PACKED_LENGTH, makePlanLink, packedPlanIn, unpackPlan } from './planLink'
import { INITIAL_ROOMS } from '../constants/initialLayout'

const BASE = 'https://homevision.example/'
const noise = () => Array.from({ length: 4000 }, () => Math.random().toString(36).slice(2)).join('') // does not squeeze
const photo = () => `data:image/png;base64,${noise()}`

describe('a plan link, when wallpapers are what makes it too long', () => {
  it('goes without them, and says so, as it does for pictures; the rest of the plan is there', async () => {
    const wall = { id: 'w', x1: 1, y1: 1, x2: 3, y2: 1, thickness: 0.1, doors: [], windows: [], pictures: [], papers: { front: { src: photo(), mode: 'fill', size: 0.6 } } }
    const rooms = INITIAL_ROOMS.map((room, i) => (i === 0 ? { ...room, wallPapers: { 'top:inside': { src: photo(), mode: 'tile', size: 0.6 } }, interiorWalls: [wall] } : room))
    const made = await makePlanLink({ name: 'Papered', rooms }, BASE)
    expect(made.withoutPictures).toBe(true)
    expect(made.url.length).toBeLessThan(MAX_PACKED_LENGTH + 100)
    const plan = await unpackPlan(packedPlanIn(made.url))
    expect(plan.rooms).toHaveLength(rooms.length)
    expect('wallPapers' in plan.rooms[0]).toBe(false)
    expect('papers' in plan.rooms[0].interiorWalls[0]).toBe(false)
    expect(plan.rooms[0].name).toBe(rooms[0].name)
  })

  it('carries a small one in the link as it is, when it fits', async () => {
    const small = { src: 'data:image/png;base64,iVBORw0KGgo=', mode: 'fill', size: 0.6 }
    const rooms = INITIAL_ROOMS.map((room, i) => (i === 0 ? { ...room, wallPapers: { 'top:inside': small } } : room))
    const made = await makePlanLink({ name: 'Small', rooms }, BASE)
    expect(made.withoutPictures).toBe(false)
    expect((await unpackPlan(packedPlanIn(made.url))).rooms[0].wallPapers).toEqual({ 'top:inside': small })
  })
})
