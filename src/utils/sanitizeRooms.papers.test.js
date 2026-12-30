import { describe, expect, it } from 'vitest'
import { sanitizeRooms } from './sanitizeRooms'
import { MAX_PAPER_CHARS, MAX_WALL_PAPERS, countPapers } from './wallPapers'
import { fromStoredPlan, toStoredPlan } from './storedPlan'

const PIXEL = 'data:image/png;base64,iVBORw0KGgo='
const bare = (overrides = {}) => ({ id: 'r1', name: 'Room', x: 0, y: 0, width: 4, height: 3, ...overrides })
const paper = (extra) => ({ src: PIXEL, mode: 'fill', size: 0.6, ...extra })
const wall = (extra) => ({ id: 'w1', x1: 1, y1: 1, x2: 3, y2: 1, thickness: 0.1, ...extra })

describe('wallpapers coming from a file, a link or the browser', () => {
  it('are kept exactly as they are when they are good, on a room\'s walls and on walls inside it', () => {
    const wallPapers = { 'top:inside': paper(), 'left:outside': paper({ mode: 'tile', size: 1.2 }) }
    const [room] = sanitizeRooms([bare({ wallPapers, interiorWalls: [wall({ papers: { front: paper(), back: paper({ mode: 'tile' }) } })] })])
    expect(room.wallPapers).toEqual(wallPapers)
    expect(room.interiorWalls[0].papers).toEqual({ front: paper(), back: paper({ mode: 'tile' }) })
  })

  it('leave nothing written for a room or wall that has none, so a plan without wallpaper is saved as it always was', () => {
    const [room] = sanitizeRooms([bare({ interiorWalls: [wall()] })])
    expect('wallPapers' in room).toBe(false)
    expect('papers' in room.interiorWalls[0]).toBe(false)
    const [empty] = sanitizeRooms([bare({ wallPapers: {}, interiorWalls: [wall({ papers: {} })] })])
    expect('wallPapers' in empty).toBe(false)
    expect('papers' in empty.interiorWalls[0]).toBe(false)
  })

  it('drop one whose photo is a web address or not a picture, the same check as a picture\'s', () => {
    const [room] = sanitizeRooms([
      bare({ wallPapers: { 'top:inside': paper({ src: 'https://example.com/a.png' }), 'top:outside': paper({ src: 'javascript:alert(1)' }), 'left:inside': paper({ src: 'data:text/html;base64,AA' }), 'right:inside': paper() } }),
    ])
    expect(room.wallPapers).toEqual({ 'right:inside': paper() })
  })

  it('drop everything that is not a wallpaper on a wall the room has: other keys, other faces, other types', () => {
    const [room] = sanitizeRooms([bare({ wallPapers: { 'notchV:inside': paper(), 'top:both': paper(), top: paper(), 'top:inside': 'a photo', 'left:inside': [paper()] } })])
    expect('wallPapers' in room).toBe(false)
    expect(sanitizeRooms([bare({ wallPapers: 'yes' })])[0].wallPapers).toBeUndefined()
    expect(sanitizeRooms([bare({ interiorWalls: [wall({ papers: { middle: paper(), front: 5 } })] })])[0].interiorWalls[0].papers).toBeUndefined()
  })

  it('keep an L-shaped room\'s papers on its six walls and drop one on a wall a rectangle has no part of', () => {
    const [l] = sanitizeRooms([bare({ shape: 'L', notchWidth: 1, notchHeight: 1, wallPapers: { 'notchV:inside': paper(), 'notchH:outside': paper() } })])
    expect(Object.keys(l.wallPapers)).toEqual(['notchV:inside', 'notchH:outside'])
    const [rect] = sanitizeRooms([bare({ wallPapers: { 'notchV:inside': paper(), 'top:inside': paper() } })])
    expect(Object.keys(rect.wallPapers)).toEqual(['top:inside'])
  })

  it('put a mode we do not have back to filling the wall and a size back within limits, and write nothing else', () => {
    const [room] = sanitizeRooms([bare({ wallPapers: { 'top:inside': { src: PIXEL, mode: 'sparkle', size: 500, extra: '<img onerror>' }, 'top:outside': { src: PIXEL, mode: 'tile', size: -1 } } })])
    expect(room.wallPapers['top:inside']).toEqual({ src: PIXEL, mode: 'fill', size: 3 })
    expect(room.wallPapers['top:outside']).toEqual({ src: PIXEL, mode: 'tile', size: 0.2 })
  })

  it('drop a photo longer than a wallpaper may hold', () => {
    const [room] = sanitizeRooms([bare({ wallPapers: { 'top:inside': paper({ src: `${PIXEL}${'A'.repeat(MAX_PAPER_CHARS)}` }) } })])
    expect('wallPapers' in room).toBe(false)
  })

  it('hold no more than a plan may, the rooms listed last losing theirs first', () => {
    const faces = ['top', 'bottom', 'left', 'right'].flatMap((key) => [`${key}:inside`, `${key}:outside`])
    const many = (id) => bare({ id, wallPapers: Object.fromEntries(faces.map((key) => [key, paper()])) })
    const rooms = sanitizeRooms([many('a'), many('b'), many('c')])
    expect(countPapers(rooms)).toBe(MAX_WALL_PAPERS)
    expect(Object.keys(rooms[0].wallPapers)).toHaveLength(8)
    expect(Object.keys(rooms[1].wallPapers)).toHaveLength(2)
    expect('wallPapers' in rooms[2]).toBe(false)
  })

  it('survive being saved in a design and opened again, and a design with none comes back as it was', () => {
    const rooms = sanitizeRooms([bare({ wallPapers: { 'top:inside': paper({ mode: 'tile', size: 0.8 }) } })])
    const opened = fromStoredPlan(JSON.parse(JSON.stringify(toStoredPlan(rooms, null))))
    expect(opened.rooms).toEqual(rooms)
    const plain = sanitizeRooms([bare()])
    expect(JSON.stringify(plain)).not.toContain('apers')
  })
})
