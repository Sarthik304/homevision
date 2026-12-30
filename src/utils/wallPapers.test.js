import { describe, expect, it } from 'vitest'
import {
  DEFAULT_PAPER_SIZE,
  MAX_PAPER_CHARS,
  MAX_PAPER_SIZE,
  MAX_WALL_PAPERS,
  MIN_PAPER_SIZE,
  boundaryPaper,
  cleanBoundaryPapers,
  cleanInteriorPapers,
  cleanPaper,
  countPapers,
  interiorPaper,
  limitPapers,
  paperFaces,
  paperKey,
  patchPaper,
  setPaper,
} from './wallPapers'
import { rectRoom } from './qToZTestHelpers'

const SRC = 'data:image/png;base64,AAAA'
const paper = (extra) => ({ src: SRC, mode: 'fill', size: DEFAULT_PAPER_SIZE, ...extra })
const wall = { id: 'w1', x1: 1, y1: 1, x2: 4, y2: 1, thickness: 0.1, doors: [], windows: [], pictures: [] }
const rooms = () => [rectRoom(1, 0, 0, 5, 4, { interiorWalls: [{ ...wall }] }), rectRoom(2, 6, 0, 5, 4)]
const room = (list, id) => list.find((r) => r.id === id)

describe('the faces a choice covers', () => {
  it('is one face, or both of the wall\'s', () => {
    expect(paperFaces('boundary', 'inside')).toEqual(['inside'])
    expect(paperFaces('boundary', 'both')).toEqual(['inside', 'outside'])
    expect(paperFaces('interior', 'front')).toEqual(['front'])
    expect(paperFaces('interior', 'both')).toEqual(['front', 'back'])
  })

  it('reads a room\'s wallpaper by wall and face, and a wall\'s by face', () => {
    const r = { wallPapers: { [paperKey('top', 'outside')]: paper() } }
    expect(boundaryPaper(r, 'top', 'outside')).toEqual(paper())
    expect(boundaryPaper(r, 'top', 'inside')).toBeNull()
    expect(boundaryPaper({}, 'top', 'inside')).toBeNull()
    expect(interiorPaper({ papers: { back: paper() } }, 'back')).toEqual(paper())
    expect(interiorPaper({}, 'front')).toBeNull()
  })
})

describe('cleaning a wallpaper that came from outside', () => {
  it('keeps a good one as it is', () => {
    expect(cleanPaper(paper({ mode: 'tile', size: 1.5 }))).toEqual(paper({ mode: 'tile', size: 1.5 }))
  })

  it('drops one with no embedded photo: an address, nothing, or the wrong kind of file', () => {
    expect(cleanPaper(null)).toBeNull()
    expect(cleanPaper({ mode: 'fill' })).toBeNull()
    expect(cleanPaper(paper({ src: 'https://example.com/x.png' }))).toBeNull()
    expect(cleanPaper(paper({ src: 'data:text/html;base64,AAAA' }))).toBeNull()
    expect(cleanPaper([paper()])).toBeNull()
  })

  it('drops a photo that is longer than a wallpaper may hold', () => {
    expect(cleanPaper(paper({ src: `${SRC}${'A'.repeat(MAX_PAPER_CHARS)}` }))).toBeNull()
  })

  it('puts a mode it does not know back to filling the wall, and a size back within limits', () => {
    expect(cleanPaper(paper({ mode: 'sparkle' })).mode).toBe('fill')
    expect(cleanPaper(paper({ size: 0 })).size).toBe(MIN_PAPER_SIZE)
    expect(cleanPaper(paper({ size: 99 })).size).toBe(MAX_PAPER_SIZE)
    expect(cleanPaper(paper({ size: 'big' })).size).toBe(DEFAULT_PAPER_SIZE)
    expect(cleanPaper(paper({ size: NaN })).size).toBe(DEFAULT_PAPER_SIZE)
  })

  it('writes nothing it was not given: only the photo, the mode and the size', () => {
    expect(Object.keys(cleanPaper({ ...paper(), evil: '<script>' })).sort()).toEqual(['mode', 'size', 'src'])
  })

  it('keeps a room\'s wallpaper only for the walls it has, on a face we know, and says undefined for none', () => {
    const value = { 'top:inside': paper(), 'top:outside': paper({ mode: 'tile' }), 'notchH:inside': paper(), 'top:sideways': paper(), 'bottom:inside': { src: 'x' } }
    expect(cleanBoundaryPapers(value, ['top', 'bottom', 'left', 'right'])).toEqual({ 'top:inside': paper(), 'top:outside': paper({ mode: 'tile' }) })
    expect(cleanBoundaryPapers({ 'bottom:inside': { src: 'x' } }, ['bottom'])).toBeUndefined()
    expect(cleanBoundaryPapers('nope', ['top'])).toBeUndefined()
    expect(cleanBoundaryPapers(undefined, ['top'])).toBeUndefined()
  })

  it('keeps a wall\'s wallpaper only for its front and back', () => {
    expect(cleanInteriorPapers({ front: paper(), back: { src: 'x' }, middle: paper() })).toEqual({ front: paper() })
    expect(cleanInteriorPapers({})).toBeUndefined()
    expect(cleanInteriorPapers(null)).toBeUndefined()
  })
})

describe('the most wallpapers a plan may hold', () => {
  const full = (count) => {
    const map = Object.fromEntries(Array.from({ length: count }, (_, i) => [paperKey(['top', 'bottom', 'left', 'right'][i % 4], i < 4 ? 'inside' : 'outside'), paper({ size: 0.3 + i / 100 })]))
    return map
  }

  it('is ten, because each one is a whole photo kept in every saved copy of the plan', () => {
    expect(MAX_WALL_PAPERS).toBe(10)
  })

  it('counts faces of rooms\' own walls and of walls inside rooms', () => {
    const list = [rectRoom(1, 0, 0, 5, 4, { wallPapers: full(3), interiorWalls: [{ ...wall, papers: { front: paper(), back: paper() } }] }), rectRoom(2, 6, 0, 5, 4)]
    expect(countPapers(list)).toBe(5)
    expect(countPapers([])).toBe(0)
  })

  it('leaves a plan within it exactly as it is (the same objects)', () => {
    const list = [rectRoom(1, 0, 0, 5, 4, { wallPapers: full(8) })]
    expect(limitPapers(list)).toBe(list)
  })

  it('takes the wallpapers over the limit off the rooms listed last, a room\'s own walls before its inner walls, and writes no empty field', () => {
    const list = [
      rectRoom(1, 0, 0, 5, 4, { wallPapers: full(8), interiorWalls: [{ ...wall, papers: { front: paper(), back: paper() } }, { ...wall, id: 'w2', papers: { front: paper() } }] }),
      rectRoom(2, 6, 0, 5, 4, { wallPapers: full(2) }),
    ]
    const kept = limitPapers(list)
    expect(countPapers(kept)).toBe(MAX_WALL_PAPERS)
    expect(Object.keys(kept[0].wallPapers)).toHaveLength(8)
    expect(kept[0].interiorWalls[0].papers).toEqual({ front: paper(), back: paper() })
    expect('papers' in kept[0].interiorWalls[1]).toBe(false)
    expect('wallPapers' in kept[1]).toBe(false)
  })
})

describe('putting a wallpaper on, changing it and taking it off', () => {
  it('puts it on the faces asked for, and nothing on the others', () => {
    const { ok, rooms: next } = setPaper(rooms(), 1, 'top', ['inside'], paper())
    expect(ok).toBe(true)
    expect(room(next, 1).wallPapers).toEqual({ 'top:inside': paper() })
    expect('wallPapers' in room(next, 2)).toBe(false)
  })

  it('puts it on both faces of a wall, and on a wall inside a room by its id', () => {
    const next = setPaper(setPaper(rooms(), 1, 'left', ['inside', 'outside'], paper({ mode: 'tile' })).rooms, 1, 'w1', ['front'], paper()).rooms
    expect(Object.keys(room(next, 1).wallPapers).sort()).toEqual(['left:inside', 'left:outside'])
    expect(room(next, 1).interiorWalls[0].papers).toEqual({ front: paper() })
  })

  it('cleans what it is given, so a size or mode out of range never gets in', () => {
    const next = setPaper(rooms(), 1, 'top', ['inside'], paper({ size: 50, mode: 'x' })).rooms
    expect(room(next, 1).wallPapers['top:inside']).toEqual(paper({ size: MAX_PAPER_SIZE }))
    expect(setPaper(rooms(), 1, 'top', ['inside'], { src: 'https://example.com/a.png' }).ok).toBe(false)
  })

  it('replaces the wallpaper that was on a face', () => {
    const first = setPaper(rooms(), 1, 'top', ['inside'], paper()).rooms
    const next = setPaper(first, 1, 'top', ['inside'], paper({ mode: 'tile', size: 1 })).rooms
    expect(room(next, 1).wallPapers).toEqual({ 'top:inside': paper({ mode: 'tile', size: 1 }) })
  })

  it('takes it off one face and leaves the other, and the field goes with the last one', () => {
    const both = setPaper(rooms(), 1, 'top', ['inside', 'outside'], paper()).rooms
    const one = setPaper(both, 1, 'top', ['inside'], null).rooms
    expect(Object.keys(room(one, 1).wallPapers)).toEqual(['top:outside'])
    const none = setPaper(one, 1, 'top', ['outside'], null).rooms
    expect('wallPapers' in room(none, 1)).toBe(false)
    const inner = setPaper(setPaper(rooms(), 1, 'w1', ['back'], paper()).rooms, 1, 'w1', ['back'], null).rooms
    expect('papers' in room(inner, 1).interiorWalls[0]).toBe(false)
  })

  it('changes the mode, size or photo of one that is there, and leaves a face with none alone', () => {
    const start = setPaper(rooms(), 1, 'top', ['inside'], paper()).rooms
    const tiled = patchPaper(start, 1, 'top', ['inside', 'outside'], { mode: 'tile', size: 0.9 })
    expect(tiled.ok).toBe(true)
    expect(room(tiled.rooms, 1).wallPapers).toEqual({ 'top:inside': paper({ mode: 'tile', size: 0.9 }) })
    const other = patchPaper(tiled.rooms, 1, 'top', ['inside'], { src: 'data:image/jpeg;base64,BBBB' }).rooms
    expect(room(other, 1).wallPapers['top:inside'].src).toBe('data:image/jpeg;base64,BBBB')
    expect(room(other, 1).wallPapers['top:inside'].mode).toBe('tile')
    expect(patchPaper(start, 1, 'top', ['outside'], { mode: 'tile' }).ok).toBe(false)
    expect(patchPaper(start, 1, 'top', ['inside'], { src: 'https://example.com/a.png' }).ok).toBe(false)
  })

  it('says why not for a wall or face that is not there, leaving the plan as it was', () => {
    const start = rooms()
    expect(setPaper(start, 99, 'top', ['inside'], paper())).toEqual({ ok: false, reason: 'none', rooms: start })
    expect(setPaper(start, 1, 'top', ['front'], paper()).ok).toBe(false) // (a room's own wall has no front)
    expect(setPaper(start, 1, 'w1', ['inside'], paper()).ok).toBe(false) // (and a wall inside a room has no inside)
    expect(setPaper(start, 1, 'top', [], paper()).ok).toBe(false)
  })

  it('refuses an eleventh, saying so, and still allows a change that takes none more', () => {
    let list = rooms()
    ;[[1, 'top'], [1, 'bottom'], [1, 'left'], [1, 'right'], [2, 'top']].forEach(([id, key]) => {
      list = setPaper(list, id, key, ['inside', 'outside'], paper()).rooms
    })
    expect(countPapers(list)).toBe(MAX_WALL_PAPERS)
    const refused = setPaper(list, 2, 'right', ['inside'], paper())
    expect(refused).toEqual({ ok: false, reason: 'limit', rooms: list })
    expect(setPaper(list, 1, 'top', ['inside'], paper({ mode: 'tile' })).ok).toBe(true) // (replacing one is not adding one)
    expect(setPaper(list, 1, 'top', ['inside'], null).ok).toBe(true) // (taking one off always works)
    const roomOne = setPaper(list, 1, 'top', ['inside'], null).rooms
    expect(setPaper(roomOne, 2, 'right', ['inside'], paper()).ok).toBe(true) // (and then there is room again)
  })
})
