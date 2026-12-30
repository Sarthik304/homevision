import { describe, expect, it } from 'vitest'
import { joinMessage, joinRooms, splitRoom } from './roomSplitMerge'
import { DEFAULT_PAPER_SIZE } from './wallPapers'
import { namedRoom as room } from './qToZTestHelpers'

const paper = (src, extra) => ({ src: `data:image/png;base64,${src}`, mode: 'fill', size: DEFAULT_PAPER_SIZE, ...extra })

describe('wallpaper when two rooms are joined', () => {
  it('follows the walls, as the colours do: the first room\'s on a wall they share a line of, the other\'s where the first has no wall', () => {
    const a = room(1, 'A', 0, 0, 5, 4, { wallPapers: { 'top:inside': paper('AAAA'), 'left:outside': paper('BBBB') } })
    const b = room(2, 'B', 5, 0, 3, 4, { wallPapers: { 'top:inside': paper('CCCC'), 'bottom:outside': paper('DDDD'), 'right:inside': paper('EEEE') } })
    const joined = joinRooms([a, b], 1, 2).rooms[0]
    expect(joined.wallPapers).toEqual({ 'top:inside': paper('AAAA'), 'left:outside': paper('BBBB'), 'right:inside': paper('EEEE') })
  })

  it('takes the wallpaper of the wall between the rooms away with the wall, and says how many went', () => {
    const a = room(1, 'A', 0, 0, 5, 4, { wallPapers: { 'right:inside': paper('AAAA'), 'top:inside': paper('BBBB') } })
    const b = room(2, 'B', 5, 0, 3, 4, { wallPapers: { 'left:inside': paper('CCCC'), 'left:outside': paper('DDDD') } })
    const result = joinRooms([a, b], 1, 2)
    expect(result.rooms[0].wallPapers).toEqual({ 'top:inside': paper('BBBB') })
    expect(result.lostPapers).toBe(3)
    expect(joinMessage(result)).toContain('3 wallpapers on a wall that went was taken off.')
    expect(joinMessage({ ...result, lostPapers: 1 })).toContain('A wallpaper on a wall that went was taken off.')
    expect(joinMessage({ ...result, lostPapers: 0 })).not.toContain('wallpaper')
  })

  it('writes no field when no wallpaper is left, and keeps the ones on walls inside the rooms', () => {
    const wall = { id: 'w', x1: 1, y1: 1, x2: 3, y2: 1, thickness: 0.1, doors: [], windows: [], pictures: [], papers: { front: paper('FFFF') } }
    const a = room(1, 'A', 0, 0, 5, 4, { interiorWalls: [wall] })
    const b = room(2, 'B', 5, 0, 3, 4)
    const joined = joinRooms([a, b], 1, 2).rooms[0]
    expect('wallPapers' in joined).toBe(false)
    expect(joined.interiorWalls[0].papers).toEqual({ front: paper('FFFF') })
    expect(joinRooms([a, b], 1, 2).lostPapers).toBe(0)
  })
})

describe('wallpaper when a room is split', () => {
  const bedroom = room(1, 'Bedroom', 2, 3, 6, 4, {
    wallPapers: { 'top:inside': paper('AAAA'), 'bottom:inside': paper('BBBB'), 'bottom:outside': paper('CCCC'), 'left:inside': paper('DDDD'), 'right:outside': paper('EEEE') },
  })

  it('goes with the walls each room keeps: the new wall has none, and a wall that is cut across keeps its wallpaper in both', () => {
    const { first, second } = splitRoom([bedroom], 1, { axis: 'across', at: 2 })
    expect(first.wallPapers).toEqual({ 'top:inside': paper('AAAA'), 'left:inside': paper('DDDD'), 'right:outside': paper('EEEE') }) // (its bottom is the new wall)
    expect(second.wallPapers).toEqual({ 'bottom:inside': paper('BBBB'), 'bottom:outside': paper('CCCC'), 'left:inside': paper('DDDD'), 'right:outside': paper('EEEE') }) // (its top is)
  })

  it('does the same for a wall running down, and writes no field for a room left with none', () => {
    const { first, second } = splitRoom([bedroom], 1, { axis: 'down', at: 2 })
    expect(Object.keys(first.wallPapers).sort()).toEqual(['bottom:inside', 'bottom:outside', 'left:inside', 'top:inside']) // (its right is the new wall)
    expect(Object.keys(second.wallPapers).sort()).toEqual(['bottom:inside', 'bottom:outside', 'right:outside', 'top:inside']) // (its left is)
    const plain = splitRoom([room(1, 'Plain', 0, 0, 6, 4)], 1, { axis: 'across', at: 2 })
    expect('wallPapers' in plain.first).toBe(false)
  })

  it('keeps the wallpaper on a wall inside the room, with the wall', () => {
    const wall = { id: 'w', x1: 4, y1: 0.5, x2: 4, y2: 1.5, thickness: 0.1, doors: [], windows: [], pictures: [], papers: { back: paper('FFFF') } }
    const { first, second } = splitRoom([room(1, 'R', 0, 0, 6, 4, { interiorWalls: [wall] })], 1, { axis: 'across', at: 2 })
    expect(first.interiorWalls[0].papers).toEqual({ back: paper('FFFF') })
    expect(second.interiorWalls).toEqual([])
  })
})
