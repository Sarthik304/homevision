import { describe, expect, it } from 'vitest'
import { setUpTwoRoomHouse } from '../test/houseHarness'
import { DEFAULT_PAPER_SIZE, MAX_WALL_PAPERS, countPapers } from '../utils/wallPapers'

const { store, getRoom, later } = setUpTwoRoomHouse()

const SRC = 'data:image/jpeg;base64,/9j/AAAA'
const paper = (extra) => ({ src: SRC, mode: 'fill', size: DEFAULT_PAPER_SIZE, ...extra })

describe('wallpaper on a room\'s own walls', () => {
  it('goes on the face asked for, in one step of undo, and the paint colours are not touched', () => {
    const colours = [getRoom(1).wallColor, getRoom(1).wallColors]
    expect(store().setWallPaper(1, 'top', ['inside'], paper())).toEqual({ ok: true })
    expect(getRoom(1).wallPapers).toEqual({ 'top:inside': paper() })
    expect([getRoom(1).wallColor, getRoom(1).wallColors]).toEqual(colours)
    expect('wallPapers' in getRoom(2)).toBe(false)
    store().undo()
    expect('wallPapers' in getRoom(1)).toBe(false)
    store().redo()
    expect(getRoom(1).wallPapers['top:inside']).toEqual(paper())
  })

  it('goes on both faces of a wall in the same single step', () => {
    store().setWallPaper(1, 'left', ['inside', 'outside'], paper({ mode: 'tile', size: 0.4 }))
    expect(Object.keys(getRoom(1).wallPapers).sort()).toEqual(['left:inside', 'left:outside'])
    store().undo()
    expect('wallPapers' in getRoom(1)).toBe(false)
  })

  it('is its own step even right after another edit, so one undo takes only the wallpaper off', () => {
    store().updateWallColor(1, 'top', '#ff0000', 'inside')
    store().setWallPaper(1, 'top', ['inside'], paper()) // (no pause between the two)
    store().undo()
    expect('wallPapers' in getRoom(1)).toBe(false)
    expect(getRoom(1).wallColors.top).toBe('#ff0000')
  })

  it('is changed from Wallpaper to Pattern and back, and given a size, each change one step', () => {
    store().setWallPaper(1, 'top', ['inside'], paper())
    later()
    store().updateWallPaper(1, 'top', ['inside'], { mode: 'tile' })
    later()
    store().updateWallPaper(1, 'top', ['inside'], { mode: 'fill' })
    expect(getRoom(1).wallPapers['top:inside'].mode).toBe('fill')
    store().undo()
    expect(getRoom(1).wallPapers['top:inside'].mode).toBe('tile')
    store().undo()
    expect(getRoom(1).wallPapers['top:inside'].mode).toBe('fill')
    expect(getRoom(1).wallPapers['top:inside'].size).toBe(DEFAULT_PAPER_SIZE) // (a size is kept through the changes)
  })

  it('takes the typing of a size as one step, however many keys it was', () => {
    store().setWallPaper(1, 'top', ['inside'], paper({ mode: 'tile' }))
    later()
    ;[0.2, 0.25, 0.3, 0.35].forEach((size) => {
      store().updateWallPaper(1, 'top', ['inside'], { size })
      later(16)
    })
    expect(getRoom(1).wallPapers['top:inside'].size).toBe(0.35)
    store().undo()
    expect(getRoom(1).wallPapers['top:inside'].size).toBe(DEFAULT_PAPER_SIZE)
    expect(getRoom(1).wallPapers['top:inside'].mode).toBe('tile')
  })

  it('is taken off one face at a time, and the field goes with the last, by one step of undo each', () => {
    store().setWallPaper(1, 'top', ['inside', 'outside'], paper())
    later()
    store().removeWallPaper(1, 'top', ['inside'])
    expect(Object.keys(getRoom(1).wallPapers)).toEqual(['top:outside'])
    later()
    store().removeWallPaper(1, 'top', ['outside'])
    expect('wallPapers' in getRoom(1)).toBe(false)
    store().undo()
    expect(Object.keys(getRoom(1).wallPapers)).toEqual(['top:outside'])
    store().undo()
    expect(Object.keys(getRoom(1).wallPapers).sort()).toEqual(['top:inside', 'top:outside'])
  })

  it('stays when the wall is painted: painting a side does not take its wallpaper off', () => {
    store().setWallPaper(1, 'top', ['inside'], paper())
    later()
    store().updateWallColor(1, 'top', '#00ff00', 'both')
    expect(getRoom(1).wallPapers['top:inside']).toEqual(paper())
    expect(getRoom(1).wallColors.top).toBe('#00ff00')
  })

  it('does nothing, and says why, for a room or face that is not there (no step in undo)', () => {
    expect(store().setWallPaper(99, 'top', ['inside'], paper())).toEqual({ ok: false, reason: 'none' })
    expect(store().setWallPaper(1, 'top', ['front'], paper()).ok).toBe(false)
    expect(store().updateWallPaper(1, 'top', ['inside'], { mode: 'tile' }).ok).toBe(false) // (nothing there to change)
    expect(store().removeWallPaper(1, 'top', ['inside'])).toEqual({ ok: true }) // (taking off what is not there leaves the plan as it was)
    expect(store().canUndo).toBe(false)
  })

  it('stops at the most a plan may hold, saying so, and leaves the plan as it was', () => {
    const faces = [[1, 'top'], [1, 'bottom'], [1, 'left'], [1, 'right'], [2, 'top']]
    faces.forEach(([id, key]) => {
      later()
      store().setWallPaper(id, key, ['inside', 'outside'], paper())
    })
    expect(countPapers(store().rooms)).toBe(MAX_WALL_PAPERS)
    const before = store().rooms
    later()
    expect(store().setWallPaper(2, 'bottom', ['inside'], paper())).toEqual({ ok: false, reason: 'limit' })
    expect(store().rooms).toBe(before)
  })
})

describe('wallpaper on a wall drawn inside a room', () => {
  const withWall = () => {
    store().addInteriorWall(1)
    later()
    return getRoom(1).interiorWalls[0].id
  }

  it('goes on its front or back, by the wall\'s id, and is changed and removed the same way', () => {
    const id = withWall()
    store().setWallPaper(1, id, ['front'], paper())
    expect(getRoom(1).interiorWalls[0].papers).toEqual({ front: paper() })
    later()
    store().updateWallPaper(1, id, ['front'], { mode: 'tile', size: 1 })
    expect(getRoom(1).interiorWalls[0].papers.front).toEqual(paper({ mode: 'tile', size: 1 }))
    later()
    store().setWallPaper(1, id, ['back'], paper())
    later()
    store().removeWallPaper(1, id, ['front', 'back'])
    expect('papers' in getRoom(1).interiorWalls[0]).toBe(false)
    store().undo()
    expect(Object.keys(getRoom(1).interiorWalls[0].papers).sort()).toEqual(['back', 'front'])
  })

  it('goes with the wall when the wall is taken away', () => {
    const id = withWall()
    store().setWallPaper(1, id, ['front'], paper())
    store().removeInteriorWall(1, id)
    expect(countPapers(store().rooms)).toBe(0)
  })
})

describe('copies of rooms and floors', () => {
  it('a copy of a room keeps the wallpaper on its walls and on its inside walls', () => {
    store().addInteriorWall(1)
    later()
    const wall = getRoom(1).interiorWalls[0].id
    store().setWallPaper(1, 'top', ['outside'], paper())
    later()
    store().setWallPaper(1, wall, ['back'], paper({ mode: 'tile' }))
    later()
    store().duplicateRoom(1)
    const copy = store().rooms[store().rooms.length - 1]
    expect(copy.wallPapers).toEqual({ 'top:outside': paper() })
    expect(copy.interiorWalls[0].papers).toEqual({ back: paper({ mode: 'tile' }) })
  })

  it('a copy that would take the plan over the limit leaves the extra wallpapers off, rather than losing them when the plan is next opened', () => {
    ;[[1, 'top'], [1, 'bottom'], [1, 'left'], [1, 'right'], [2, 'top']].forEach(([id, key]) => {
      store().setWallPaper(id, key, ['inside', 'outside'], paper())
      later()
    })
    store().duplicateRoom(2)
    expect(countPapers(store().rooms)).toBe(MAX_WALL_PAPERS)
    expect('wallPapers' in store().rooms[store().rooms.length - 1]).toBe(false)
  })

  it('a new floor starts with the outlines of the rooms below, plain: no wallpaper goes up with them', () => {
    store().setWallPaper(1, 'top', ['inside'], paper())
    later()
    store().updateWallColor(1, 'top', '#112233', 'inside')
    later()
    store().addLevel()
    const upstairs = store().rooms.find((room) => room.level === 1 && room.name === 'Living Room')
    expect(upstairs).toBeDefined()
    expect('wallPapers' in upstairs).toBe(false)
    expect(upstairs.wallColors.top).toBe('#112233') // (the colours do)
  })
})
