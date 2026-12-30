import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { MAX_LEVELS } from '../constants/levels'
import { MAX_COPIES, MAX_ROOMS, copyRooms } from './copyRooms'
import { houseExtent } from './dimensionLines'
import { deepFreeze, mirrorProblems, openingFacts, reflection, richL, richQuad, richRect, stairRoom, turned } from './copyFlipFixture'
import { sanitizeRooms } from './sanitizeRooms'
import { adjacentWalls, repairSharedOpenings } from './sharedOpenings'

const WALLS = { top: true, bottom: true, left: true, right: true }
const room = (id, name, x, y, width, height, extra = {}) => ({ id, name, shape: 'rect', x, y, width, height, rotation: 0, wallColor: '#ffffff', floorColor: '#d4c5a9', walls: { ...WALLS }, wallColors: {}, doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], ...extra })
const byId = (rooms, id) => rooms.find((r) => r.id === id)

// two flats' worth of rooms: a bedroom and a bathroom side by side with one doorway between them, and a corridor under both that the
// bathroom has a doorway into. Pick the bedroom and the bathroom and you pick a block 7 m wide and 4 m tall.
function layout() {
  return [
    room('bed', 'Bedroom 1', 0, 0, 4, 4, {
      doors: [{ id: 'bed-bath', wall: 'right', offset: 0.5, width: 0.9 }, { id: 'bed-front', wall: 'left', offset: 0.3, width: 0.9, flip: true }],
      windows: [{ id: 'bed-window', wall: 'top', offset: 0.5, width: 1.2, height: 1.2 }],
      furniture: [{ id: 'bed-bed', type: 'bed', label: 'Bed', x: 0.5, y: 0.5, width: 1.6, depth: 2, height: 0.6, color: '#8ecae6', rotation: 90 }],
    }),
    room('bath', 'Bathroom', 4, 0, 3, 4, {
      doors: [{ id: 'bed-bath', wall: 'left', offset: 0.5, width: 0.9 }, { id: 'bath-corridor', wall: 'bottom', offset: 0.4, width: 0.9 }],
      windows: [{ id: 'bath-window', wall: 'right', offset: 0.5, width: 0.6, height: 0.6 }],
    }),
    room('corridor', 'Corridor', 0, 4, 7, 2, { doors: [{ id: 'bath-corridor', wall: 'top', offset: 5.2 / 7, width: 0.9 }] }),
  ]
}

// everything with an id in a list of rooms, as "kind:id"
function idsIn(rooms) {
  const out = []
  const add = (kind, list) => (list ?? []).forEach((item) => out.push(`${kind}:${item.id}`))
  rooms.forEach((r) => {
    out.push(`room:${r.id}`)
    ;['doors', 'windows', 'pictures', 'furniture', 'stairs', 'columns', 'beams'].forEach((kind) => add(kind, r[kind]))
    ;(r.interiorWalls ?? []).forEach((wall) => {
      out.push(`wall:${wall.id}`)
      ;['doors', 'windows', 'pictures'].forEach((kind) => add(kind, wall[kind]))
    })
  })
  return out
}

// what a room is made of, without the things a copy changes (ids, name, place, lock)
function content(r) {
  const { id: _id, name: _name, x: _x, y: _y, locked: _locked, ...rest } = JSON.parse(JSON.stringify(r, (key, value) => (key === 'id' ? undefined : value))) // eslint-disable-line no-unused-vars
  return rest
}

// the copies in blocks, one block for each copy of the picked rooms
const blocksOf = (copies, size) => Array.from({ length: copies.length / size }, (_, k) => copies.slice(k * size, (k + 1) * size))

describe('copyRooms: how many and where', () => {
  it('makes one copy of each picked room, and nothing else', () => {
    const result = copyRooms(layout(), ['bed', 'bath'], {})
    expect(result.ok).toBe(true)
    expect(result.why).toBe('')
    expect(result.copies).toHaveLength(2)
    expect(result.copies.map((r) => r.shape)).toEqual(['rect', 'rect'])
    expect(result.copies.some((r) => ['bed', 'bath', 'corridor'].includes(r.id))).toBe(false)
  })

  it('puts the first copy right next to the picked rooms, to the right unless told otherwise, so that the two touch (no gap)', () => {
    const { copies } = copyRooms(layout(), ['bed', 'bath'], {})
    expect(copies.map((r) => [r.x, r.y, r.width, r.height])).toEqual([[7, 0, 4, 4], [11, 0, 3, 4]])
  })

  it('goes one whole block further for each copy, and `gap` metres more', () => {
    const touching = copyRooms(layout(), ['bed', 'bath'], { count: 3 }).copies
    expect(touching.map((r) => r.x)).toEqual([7, 11, 14, 18, 21, 25])
    const apart = copyRooms(layout(), ['bed', 'bath'], { count: 3, gap: 1.5 }).copies
    expect(apart.map((r) => r.x)).toEqual([8.5, 12.5, 17, 21, 25.5, 29.5])
  })

  it('goes left, above or below as well, a block at a time', () => {
    const at = (direction, gap = 0) => copyRooms(layout(), ['bed', 'bath'], { direction, count: 2, gap }).copies.map((r) => [r.x, r.y])
    expect(at('left')).toEqual([[-7, 0], [-3, 0], [-14, 0], [-10, 0]])
    expect(at('down')).toEqual([[0, 4], [4, 4], [0, 8], [4, 8]])
    expect(at('up', 1)).toEqual([[0, -5], [4, -5], [0, -10], [4, -10]])
  })

  it('makes the first copy touch the picked rooms: its wall is where theirs is', () => {
    ;['right', 'left', 'up', 'down'].forEach((direction) => {
      const [original, copy] = [houseExtent([byId(layout(), 'bed'), byId(layout(), 'bath')]), houseExtent(copyRooms(layout(), ['bed', 'bath'], { direction }).copies)]
      const touching = { right: copy.left - original.right, left: original.left - copy.right, down: copy.top - original.bottom, up: original.top - copy.bottom }
      expect(touching[direction]).toBeCloseTo(0, 9)
    })
  })

  it('makes copies that share a wall with the picked rooms when there is no gap (as the app sees it), and none when there is one', () => {
    const rooms = layout()
    const wallsOf = (all, id, key) => adjacentWalls(all, byId(all, id), key).map((link) => [link.room.name, link.wallKey])
    const touching = copyRooms(rooms, ['bed', 'bath'], {}).copies
    expect(wallsOf([...rooms, ...touching], 'bath', 'right')).toEqual([['Bedroom 1 (2)', 'left']])
    const below = copyRooms(rooms, ['bed', 'bath'], { direction: 'down' }).copies
    expect(wallsOf([...rooms.slice(0, 2), ...below], 'bath', 'bottom')).toEqual([['Bathroom (2)', 'top']])
    const apart = copyRooms(rooms, ['bed', 'bath'], { gap: 0.5 }).copies
    expect(wallsOf([...rooms, ...apart], 'bath', 'right')).toEqual([])
    const copyAndCopy = blocksOf(copyRooms(rooms, ['bed', 'bath'], { count: 2 }).copies, 2)
    expect(wallsOf(copyAndCopy.flat(), copyAndCopy[0][1].id, 'right')).toEqual([['Bedroom 1 (3)', 'left']])
  })

  it('measures a turned room by where its corners really are on the plan, and a four-sided one by its outline', () => {
    const upright = [turned(room('t', 'Tall', 0, 0, 6, 2), 90)] // turns about its middle (3, 1): it covers 2 to 4 across and -2 to 4 up and down
    expect(copyRooms(upright, ['t'], { direction: 'right' }).copies[0].x).toBe(2) // a step of 2 m, not 6
    expect(copyRooms(upright, ['t'], { direction: 'down' }).copies[0].y).toBe(6)
    const quad = richQuad({ x: 0, y: 0, level: undefined })
    expect(copyRooms([quad], [quad.id], {}).copies[0].x).toBe(8) // its outline is 8 wide
  })

  it('keeps the picked rooms in the order they are on the plan, whatever order they were picked in, and ignores ids that are not rooms', () => {
    const { copies } = copyRooms(layout(), ['bath', 'nobody', 'bed'], {})
    expect(copies.map((r) => r.name.replace(/ \(\d+\)$/, ''))).toEqual(['Bedroom 1', 'Bathroom'])
  })

  it('keeps each copy on the floor its room is on, when the picked rooms are upstairs', () => {
    const upstairs = layout().map((r) => ({ ...r, level: 2 }))
    expect(copyRooms(upstairs, ['bed', 'bath'], { count: 2 }).copies.map((r) => r.level)).toEqual([2, 2, 2, 2])
  })

  it('moves everything picked as one block, when the picked rooms are on different floors', () => {
    const rooms = [room('g', 'Ground', 0, 0, 4, 4), room('u', 'Upstairs', 1, 0, 4, 4, { level: 1 })]
    const { copies } = copyRooms(rooms, ['g', 'u'], {})
    expect(copies.map((r) => [r.x, r.level])).toEqual([[5, undefined], [6, 1]])
  })
})

describe('copyRooms: mirrored copies', () => {
  const direction = { right: 'x', left: 'x', down: 'y', up: 'y' }
  // the line copy k shares with copy k - 1 (copy 0 is the picked rooms): the middle of the gap
  const lineBetween = (box, way, k, step, gap) => ({ right: box.right + (k - 1) * step + gap / 2, left: box.left - (k - 1) * step - gap / 2, down: box.bottom + (k - 1) * step + gap / 2, up: box.top - (k - 1) * step - gap / 2 })[way]

  it('makes each copy the mirror image of the one before it across the line they share, and so the second faces the way the picked rooms do', () => {
    const rooms = [richRect({ id: 'a', x: 0, y: 0, level: undefined }), richQuad({ id: 'b', x: 8, y: 1, level: undefined }), turned(richRect({ id: 'c', x: 0, y: 12, level: undefined }), 30)]
    const picked = rooms.map((r) => r.id)
    ;['right', 'left', 'down', 'up'].forEach((way) => {
      ;[0, 0.75].forEach((gap) => {
        const result = copyRooms(rooms, picked, { direction: way, count: 3, gap, mirror: true })
        expect(result.ok, way).toBe(true)
        const box = houseExtent(rooms)
        const step = (direction[way] === 'x' ? box.right - box.left : box.bottom - box.top) + gap
        const blocks = [rooms, ...blocksOf(result.copies, rooms.length)]
        for (let k = 1; k < blocks.length; k += 1) {
          expect(mirrorProblems(blocks[k - 1], blocks[k], reflection(direction[way], lineBetween(box, way, k, step, gap))), `${way} gap ${gap} copy ${k}`).toEqual([])
        }
        // (so the second is the first one's mirror image, which is the picked rooms' own again, moved two blocks along)
        expect(blocks[2].map(content)).toEqual(rooms.map(content))
        expect(blocks[1].map(content)).not.toEqual(rooms.map(content))
      })
    })
  })

  it('puts every copy where an unmirrored one would be: mirroring changes how it faces, not where it is', () => {
    const rooms = layout().slice(0, 2)
    const plain = copyRooms(rooms, ['bed', 'bath'], { count: 3, gap: 0.5 }).copies
    const mirrored = copyRooms(rooms, ['bed', 'bath'], { count: 3, gap: 0.5, mirror: true }).copies
    const box = (list) => houseExtent(blocksOf(list, 2)[0])
    blocksOf(plain, 2).forEach((block, k) => {
      const [a, b] = [houseExtent(block), houseExtent(blocksOf(mirrored, 2)[k])]
      ;['left', 'right', 'top', 'bottom'].forEach((side) => expect(b[side]).toBeCloseTo(a[side], 9))
    })
    expect(box(plain).left).toBeCloseTo(7.5, 9)
  })

  it('keeps a doorway the copied rooms share one doorway in a mirrored copy, in one place', () => {
    const { copies } = copyRooms(layout(), ['bed', 'bath'], { mirror: true })
    const [bed, bath] = copies
    const here = bed.doors[0] // (the doorway to the bathroom, as the bedroom lists it)
    const there = bath.doors.find((d) => d.id === here.id)
    expect(there).toBeDefined()
    expect(here.id).not.toBe('bed-bath')
    const a = openingFacts(bed, copies, here)
    const b = openingFacts(bath, copies, there)
    expect(a.middle.x).toBeCloseTo(b.middle.x, 6)
    expect(a.middle.y).toBeCloseTo(b.middle.y, 6)
    expect(a.middle.x).toBeCloseTo(10, 6) // (mirrored across the line at 7: the bathroom is now 7 to 10 and the bedroom 10 to 14, with their doorway in the wall at 10)
    expect(a.middle.y).toBeCloseTo(2, 6)
  })

  it('leaves nothing for the app\'s own repair of shared doorways to mend, in the copies or beside the rooms they were made from', () => {
    ;[{}, { mirror: true }, { mirror: true, count: 3, direction: 'down' }, { toLevel: 1 }].forEach((option) => {
      const { copies } = copyRooms(layout(), ['bed', 'bath'], option)
      expect(repairSharedOpenings(copies), JSON.stringify(option)).toEqual(copies)
      const beside = [...layout().slice(0, 2), ...copies] // (on the same floor: the copies stand against the rooms they were made from)
      if (option.toLevel === undefined) expect(repairSharedOpenings(beside)).toEqual(beside)
    })
  })

  it('mirrors an L-shaped room too, as part of a block of mixed rooms: each copy is the mirror image of the one before, about the middle of the gap', () => {
    const l = richL({ id: 'hall', level: undefined, rotation: 0, doors: [], windows: [], pictures: [] })
    const rooms = [l, { ...richRect({ id: 'a', level: undefined, rotation: 0 }), x: l.x + l.width }, { ...turned(richQuad({ id: 'q', level: undefined }), 30), x: l.x, y: l.y + l.height + 3 }]
    ;[['right', 'x'], ['left', 'x'], ['down', 'y'], ['up', 'y']].forEach(([direction, axis]) => {
      const result = copyRooms(rooms, ['hall', 'a', 'q'], { mirror: true, direction, gap: 1.5, count: 3 })
      expect(result.ok, `${direction}: ${result.why}`).toBe(true)
      expect(result.copies).toHaveLength(9)
      const box = houseExtent(rooms)
      const step = (axis === 'x' ? box.right - box.left : box.bottom - box.top) + 1.5
      const sign = direction === 'right' || direction === 'down' ? 1 : -1
      const edge = axis === 'x' ? (sign > 0 ? box.right : box.left) : sign > 0 ? box.bottom : box.top
      // (each copy is the mirror image of the one before it about the middle of the gap between them, the first one of the rooms it was made from)
      const set = (k) => (k === 0 ? rooms : result.copies.slice((k - 1) * 3, k * 3))
      ;[1, 2, 3].forEach((k) => expect(mirrorProblems(set(k - 1), set(k), reflection(axis, edge + sign * ((k - 1) * step + 0.75))), `${direction}, copy ${k}`).toEqual([]))
      expect(sanitizeRooms(result.copies)).toEqual(result.copies)
    })
    expect(copyRooms(rooms, ['hall', 'a'], {}).ok).toBe(true) // (and an unmirrored copy of an L is fine)
  })

  it('mirrors an L-shaped room onto another floor, in the same place: the mirror image about the middle of the block', () => {
    // (the stairs and the pieces standing outside the house are not repeated on another floor)
    const l = richL({ id: 'hall', level: undefined, rotation: 0, stairs: [], furniture: richL().furniture.filter((piece) => !['car', 'tree'].includes(piece.type)) })
    ;['left', 'up'].forEach((direction) => {
      const result = copyRooms([l], ['hall'], { mirror: true, toLevel: 2, direction })
      expect(result.ok).toBe(true)
      const axis = direction === 'left' ? 'x' : 'y'
      const box = houseExtent([l])
      expect(mirrorProblems([{ ...l, level: 2 }], result.copies, reflection(axis, axis === 'x' ? (box.left + box.right) / 2 : (box.top + box.bottom) / 2))).toEqual([])
      expect(result.copies[0].level).toBe(2)
    })
  })
})

describe('copyRooms: the paint on each face of a wall', () => {
  const rooms = [richRect({ id: 'a', x: 0, y: 0, level: undefined }), turned(richQuad({ id: 'b', x: 9, y: 1, level: undefined }), 30)]

  it('copies the outside paint and the front and back of every wall inside as they are, sharing nothing with the original', () => {
    const { copies } = copyRooms(rooms, ['a', 'b'], { count: 2 })
    copies.forEach((copy, i) => {
      const original = rooms[i % 2]
      expect(copy.outsideColors).toEqual(original.outsideColors)
      expect(copy.outsideColors).not.toBe(original.outsideColors)
      const [one, other] = [copy.interiorWalls.find((w) => w.frontColor), original.interiorWalls.find((w) => w.frontColor)]
      expect([one.frontColor, one.backColor]).toEqual([other.frontColor, other.backColor])
    })
  })

  it('moves the outside paint with the walls in a mirrored copy, and trades the front and back of the walls inside, so every paint is on the same side in the world', () => {
    ;['right', 'down'].forEach((way) => {
      const axis = way === 'right' ? 'x' : 'y'
      const { copies } = copyRooms(rooms, ['a', 'b'], { direction: way, mirror: true })
      const box = houseExtent(rooms)
      const line = axis === 'x' ? box.right : box.bottom
      expect(mirrorProblems(rooms, copies, reflection(axis, line))).toEqual([])
      const first = copies[0]
      expect(first.outsideColors).toEqual(axis === 'x' ? { top: '#aa1100', left: '#0044aa', bottom: '#119933' } : { bottom: '#aa1100', right: '#0044aa', top: '#119933' })
      const wall = first.interiorWalls.find((w) => w.frontColor)
      expect([wall.frontColor, wall.backColor]).toEqual(['#2222cc', '#cc2222'])
    })
  })

  it('leaves the single colour of an older wall inside as it is, in a mirrored copy too', () => {
    const { copies } = copyRooms(rooms, ['a'], { mirror: true })
    expect(copies[0].interiorWalls.find((w) => w.color).color).toBe('#aabbcc')
  })
})

describe('copyRooms: ids', () => {
  it('gives every room, door, window, picture, wall inside a room, piece of furniture, stair, column and beam an id of its own', () => {
    const rooms = [richRect({ id: 'a', x: 0, y: 0 }), richQuad({ id: 'b', x: 9, y: 0 })]
    const { copies } = copyRooms(rooms, ['a', 'b'], { count: 3 })
    const before = idsIn(rooms)
    const made = idsIn(copies)
    expect(made).toHaveLength(before.length * 3)
    expect(new Set([...before, ...made]).size).toBe(before.length + made.length) // none the same as the picked rooms' or as another copy's
  })

  it('does that for every wall inside, with the doors, windows and pictures on them', () => {
    const rich = richRect()
    const { copies } = copyRooms([rich], [rich.id], {})
    const wall = copies[0].interiorWalls[0]
    expect(wall.id).not.toBe(rich.interiorWalls[0].id)
    expect(wall.doors[0].id).not.toBe(rich.interiorWalls[0].doors[0].id)
    expect(wall.windows[0].id).not.toBe(rich.interiorWalls[0].windows[0].id)
    expect(wall.pictures[0].id).not.toBe(rich.interiorWalls[0].pictures[0].id)
  })

  it('keeps a doorway two copied rooms share a doorway the two copies share (one new id, in both), and not the original one', () => {
    const { copies } = copyRooms(layout(), ['bed', 'bath'], { count: 2 })
    const [bed1, bath1, bed2, bath2] = copies
    const shared = (a, b) => a.doors.map((d) => d.id).filter((id) => b.doors.some((other) => other.id === id))
    expect(shared(bed1, bath1)).toHaveLength(1)
    expect(shared(bed2, bath2)).toHaveLength(1)
    expect(shared(bed1, bath1)[0]).not.toBe('bed-bath') // not the original's
    expect(shared(bed1, bath1)[0]).not.toBe(shared(bed2, bath2)[0]) // and not the next copy's
    expect(shared(bed1, bath2)).toEqual([])
    expect(shared(bed1, byId(layout(), 'bed'))).toEqual([])
  })

  it('gives a doorway shared with a room that was not copied an id of its own: the copy has a doorway in a wall, and it is shared with nothing', () => {
    const rooms = layout()
    const { copies } = copyRooms(rooms, ['bed', 'bath'], {})
    const door = copies[1].doors.find((d) => d.wall === 'bottom')
    expect(door.id).not.toBe('bath-corridor')
    expect(rooms.some((r) => r.doors.some((d) => d.id === door.id))).toBe(false)
    expect(copies.filter((r) => r.doors.some((d) => d.id === door.id))).toHaveLength(1)
  })

  it('also when the rooms have numbers for ids, as the sample home does (nothing is left with an old id)', () => {
    const rooms = INITIAL_ROOMS
    const { copies, ok } = copyRooms(rooms, rooms.map((r) => r.id), { count: 2, direction: 'down' })
    expect(ok).toBe(true)
    const before = new Set(idsIn(rooms)) // (a doorway two rooms share is in the list twice, and is one id)
    const made = new Set(idsIn(copies))
    expect([...made].filter((id) => before.has(id))).toEqual([])
    expect(made.size).toBe(before.size * 2) // each old id became one new id in each of the two copies
    expect(sanitizeRooms(copies)).toEqual(copies)
  })
})

describe('copyRooms: names', () => {
  it('calls the copies "Bedroom 1 (2)", "Bedroom 1 (3)"...', () => {
    const { copies } = copyRooms(layout(), ['bed'], { count: 3 })
    expect(copies.map((r) => r.name)).toEqual(['Bedroom 1 (2)', 'Bedroom 1 (3)', 'Bedroom 1 (4)'])
  })

  it('does not use a name some room on the plan already has, whatever floor it is on or how it is written', () => {
    const rooms = [...layout(), room('x', 'Bedroom 1 (2)', 20, 0, 3, 3), room('y', 'bedroom 1 (3)', 20, 5, 3, 3, { level: 1 })]
    const { copies } = copyRooms(rooms, ['bed'], { count: 2 })
    expect(copies.map((r) => r.name)).toEqual(['Bedroom 1 (4)', 'Bedroom 1 (5)'])
  })

  it('names a copy of a copy after the first room, not "Bedroom 1 (2) (2)"', () => {
    const once = copyRooms(layout(), ['bed'], {}).copies[0]
    const twice = copyRooms([...layout(), once], [once.id], {}).copies[0]
    expect(twice.name).toBe('Bedroom 1 (3)')
  })

  it('gives every room on the plan a different name after any of it', () => {
    const rooms = layout()
    const options = [{ count: 4 }, { count: 2, mirror: true, direction: 'up' }, { toLevel: 1 }]
    options.forEach((option) => {
      const all = [...rooms, ...copyRooms(rooms, ['bed', 'bath', 'corridor'], option).copies]
      const names = all.map((r) => r.name.toLowerCase())
      expect(new Set(names).size).toBe(names.length)
    })
  })

  it('keeps a long name within the limit a name can have, and still different from the others', () => {
    const long = 'L'.repeat(80)
    const { copies } = copyRooms([room('l', long, 0, 0, 3, 3)], ['l'], { count: 3 })
    expect(copies.map((r) => r.name.length)).toEqual([80, 80, 80])
    expect(new Set(copies.map((r) => r.name)).size).toBe(3)
    expect(copies[0].name.endsWith(' (2)')).toBe(true)
    expect(sanitizeRooms(copies)).toEqual(copies)
  })

  it('names a room that has no name "Room (2)"', () => {
    expect(copyRooms([room('n', undefined, 0, 0, 3, 3)], ['n'], {}).copies[0].name).toBe('Room (2)')
  })
})

describe('copyRooms: what a copy is', () => {
  const rich = [richRect({ id: 'a', x: 0, y: 0 }), richQuad({ id: 'b', x: 9, y: 0 })]

  it('has everything the room has (every field, the same way round), in a place of its own, with a new id and a new name', () => {
    const { copies } = copyRooms(rich, ['a', 'b'], { count: 2 })
    blocksOf(copies, 2).forEach((block, k) => {
      block.forEach((copy, i) => {
        expect(content(copy)).toEqual(content(rich[i]))
        expect(copy.id).not.toBe(rich[i].id)
        expect(copy.name).not.toBe(rich[i].name)
        expect(copy.x).toBeCloseTo(rich[i].x + (k + 1) * 17, 9) // 17: the block is 17 m wide (0 to 7, and 9 to 17)
        expect(copy.y).toBe(rich[i].y)
      })
    })
  })

  it('starts unlocked, though the room was locked', () => {
    expect(rich[0].locked).toBe(true)
    copyRooms(rich, ['a', 'b'], { mirror: true }).copies.forEach((copy) => expect(copy).not.toHaveProperty('locked'))
    copyRooms(rich, ['a', 'b'], { toLevel: 3 }).copies.forEach((copy) => expect(copy).not.toHaveProperty('locked'))
  })

  it('shares nothing with the room it was made from: changing the copy later cannot change the room', () => {
    const { copies } = copyRooms(rich, ['a', 'b'], {})
    ;[0, 1].forEach((i) => {
      const [original, copy] = [rich[i], copies[i]]
      ;['walls', 'wallColors', 'wallHeights', 'loadBearing', 'colourNames', 'doors', 'windows', 'pictures', 'interiorWalls', 'furniture', 'stairs', 'columns', 'beams'].forEach((key) => expect(copy[key]).not.toBe(original[key]))
      expect(copy.interiorWalls[0].doors[0]).not.toBe(original.interiorWalls[0].doors[0])
      expect(copy.furniture[0]).not.toBe(original.furniture[0])
    })
    expect(copies[1].corners).not.toBe(rich[1].corners)
    expect(copies[1].corners.tl).not.toBe(rich[1].corners.tl)
  })

  it('keeps the stairs and the pieces standing outside the house when the copy is on the same floor', () => {
    const { copies } = copyRooms([richRect({ id: 'a', x: 0, y: 0 })], ['a'], {})
    expect(copies[0].stairs).toHaveLength(5)
    expect(copies[0].furniture.map((p) => p.type)).toEqual(['bed', 'sofa', 'table', 'chair', 'wardrobe', 'car', 'tree'])
  })

  it('writes plain rooms: ones that sanitizeRooms would keep exactly as they are, for every way of copying', () => {
    const ground = [richRect({ id: 'a', x: 0, y: 0, level: undefined }), turned(richQuad({ id: 'b', x: 9, y: 0, level: undefined }), 30), stairRoom({ id: 's', x: 40, y: 0 }), ...layout().map((r) => ({ ...r, x: r.x + 50 }))]
    const upstairs = ground.map((r) => ({ ...r, level: 1 }))
    const cases = [[ground, {}], [ground, { count: 3, gap: 1 }], [ground, { direction: 'up', mirror: true, count: 3 }], [ground, { direction: 'left', mirror: true, gap: 2 }], [ground, { toLevel: 2 }], [upstairs, { toLevel: 0, mirror: true }]]
    cases.forEach(([rooms, option]) => {
      const result = copyRooms(rooms, rooms.map((r) => r.id), option)
      expect(result.ok, JSON.stringify(option)).toBe(true)
      expect(sanitizeRooms(result.copies)).toEqual(result.copies)
    })
  })
})

describe('copyRooms: to another floor', () => {
  const rooms = [richRect({ id: 'a', x: 0, y: 0, level: undefined }), richQuad({ id: 'b', x: 9, y: 0, level: undefined })]

  it('puts the copy on that floor at the same place, as big and as turned, and with the same fields', () => {
    const result = copyRooms(rooms, ['a', 'b'], { toLevel: 2 })
    expect(result.ok).toBe(true)
    result.copies.forEach((copy, i) => {
      expect(copy.level).toBe(2)
      expect([copy.x, copy.y, copy.width, copy.height, copy.rotation]).toEqual([rooms[i].x, rooms[i].y, rooms[i].width, rooms[i].height, rooms[i].rotation])
    })
  })

  it('writes the ground floor as no floor at all, as the app does', () => {
    const upstairs = rooms.map((r) => ({ ...r, level: 1 }))
    const { copies } = copyRooms(upstairs, ['a', 'b'], { toLevel: 0 })
    copies.forEach((copy) => expect(copy).not.toHaveProperty('level'))
  })

  it('keeps the doors, windows, furniture, columns, beams, walls inside and load-bearing marks, and leaves out the stairs and the pieces outside the house', () => {
    const { copies } = copyRooms(rooms, ['a'], { toLevel: 1 })
    const [copy] = copies
    const original = rooms[0]
    expect(copy).not.toHaveProperty('stairs')
    expect(copy.furniture.map((p) => p.type)).toEqual(['bed', 'sofa', 'table', 'chair', 'wardrobe'])
    expect(content({ ...copy, level: undefined, furniture: [] })).toEqual(content({ ...original, stairs: undefined, furniture: [] }))
    expect(copy.furniture.map(({ id: _id, ...rest }) => rest)).toEqual(original.furniture.slice(0, 5).map(({ id: _id, ...rest }) => rest)) // eslint-disable-line no-unused-vars
    expect(copy.columns).toHaveLength(2)
    expect(copy.beams).toHaveLength(2)
    expect(copy.interiorWalls[0].doors).toHaveLength(1)
    expect(copy.loadBearing).toEqual({ top: true, right: true })
  })

  it('says what was left out', () => {
    expect(copyRooms(rooms, ['a'], { toLevel: 1 }).note).toBe('Left out of the copy: 5 staircases and 2 pieces standing outside the house, which are not repeated on another floor.')
    const one = [richRect({ id: 'a', level: undefined, stairs: [rooms[0].stairs[0]], furniture: rooms[0].furniture.filter((p) => p.type !== 'car') })]
    expect(copyRooms(one, ['a'], { toLevel: 1 }).note).toBe('Left out of the copy: 1 staircase and 1 piece standing outside the house, which are not repeated on another floor.')
    expect(copyRooms(layout(), ['bed'], { toLevel: 1 }).note).toBe('')
    expect(copyRooms(rooms, ['a'], {}).note).toBe('') // (on the same floor nothing is left out)
  })

  it('keeps a doorway the copied rooms share one doorway, with a new id', () => {
    const { copies } = copyRooms(layout(), ['bed', 'bath'], { toLevel: 1 })
    const door = copies[0].doors.find((d) => d.wall === 'right')
    expect(door.id).not.toBe('bed-bath')
    expect(copies[1].doors.some((d) => d.id === door.id)).toBe(true)
    const a = openingFacts(copies[0], copies, door)
    const b = openingFacts(copies[1], copies, copies[1].doors.find((d) => d.id === door.id))
    expect(a.middle.x).toBeCloseTo(b.middle.x, 6)
    expect(a.middle.y).toBeCloseTo(b.middle.y, 6)
  })

  it('does not look at the direction, the gap or the count (it is one copy, where the rooms are)', () => {
    const result = copyRooms(layout(), ['bed', 'bath'], { toLevel: 1, direction: 'sideways', gap: -4, count: 99 })
    expect(result.ok).toBe(true)
    expect(result.copies.map((r) => [r.x, r.y, r.level])).toEqual([[0, 0, 1], [4, 0, 1]])
  })

  it('can be mirrored too, about its own middle (the direction then says left to right or top to bottom)', () => {
    const picked = layout().slice(0, 2)
    const box = houseExtent(picked)
    const there = (copies) => copies.map((r) => ({ ...r, level: 0 })) // (the copy is upstairs: only the floor differs from a mirror image)
    const across = copyRooms(layout(), ['bed', 'bath'], { toLevel: 1, mirror: true })
    expect(mirrorProblems(picked, there(across.copies), reflection('x', (box.left + box.right) / 2))).toEqual([])
    const down = copyRooms(layout(), ['bed', 'bath'], { toLevel: 1, mirror: true, direction: 'down' })
    expect(mirrorProblems(picked, there(down.copies), reflection('y', (box.top + box.bottom) / 2))).toEqual([])
  })

  it('can go to a floor that already has rooms on it', () => {
    const both = [...layout(), room('up', 'Upstairs', 0, 0, 4, 4, { level: 1 })]
    expect(copyRooms(both, ['bed'], { toLevel: 1 }).ok).toBe(true)
  })

  it('is refused for a floor there is not, or that is not a whole number', () => {
    ;[-1, MAX_LEVELS, MAX_LEVELS + 3, 1.5, '2', Number.NaN].forEach((toLevel) => {
      const result = copyRooms(layout(), ['bed'], { toLevel })
      expect(result).toEqual({ ok: false, copies: [], why: `A house can have floors 0 (the ground floor) to ${MAX_LEVELS - 1}.`, note: '' })
    })
    expect(copyRooms(layout(), ['bed'], { toLevel: MAX_LEVELS - 1 }).ok).toBe(true)
  })

  it('is refused for the floor the rooms are already on, and for rooms that are on different floors', () => {
    expect(copyRooms(layout(), ['bed'], { toLevel: 0 }).why).toBe('These rooms are already on that floor.')
    const split = [room('g', 'Ground', 0, 0, 4, 4), room('u', 'Upstairs', 0, 0, 4, 4, { level: 1 })]
    expect(copyRooms(split, ['g', 'u'], { toLevel: 2 }).why).toBe('The rooms you picked are on different floors, so they cannot all be copied to one floor.')
  })
})

describe('copyRooms: what it will not do', () => {
  const refused = (why) => ({ ok: false, copies: [], why, note: '' })

  it('makes nothing when no room is picked, or none that is on the plan', () => {
    ;[[], ['nobody'], undefined, null].forEach((ids) => expect(copyRooms(layout(), ids, {})).toEqual(refused('Pick at least one room to copy.')))
  })

  it('makes from 1 to 20 copies, and says so otherwise', () => {
    const why = `You can make from 1 to ${MAX_COPIES} copies at a time.`
    ;[0, -1, 21, 2.5, '3', Number.NaN, null].forEach((count) => expect(copyRooms(layout(), ['bed'], { count })).toEqual(refused(why)))
    expect(copyRooms(layout(), ['bed'], { count: 1 }).ok).toBe(true)
    expect(copyRooms(layout(), ['bed'], { count: 20 }).copies).toHaveLength(20)
    expect(MAX_COPIES).toBe(20)
  })

  it('wants a gap of 0 or more metres', () => {
    const why = 'The gap between the copies has to be 0 or more.'
    ;[-0.5, Number.NaN, Infinity, '1'].forEach((gap) => expect(copyRooms(layout(), ['bed'], { gap })).toEqual(refused(why)))
    expect(copyRooms(layout(), ['bed'], { gap: 0 }).ok).toBe(true)
  })

  it('wants a side to put the copies: right, left, above or below', () => {
    ;['sideways', 'north', 7, null].forEach((direction) => expect(copyRooms(layout(), ['bed'], { direction }).why).toBe('Choose which side the copies go: right, left, above or below.'))
  })

  it('does not make a plan that has more rooms than a design keeps (sanitizeRooms keeps 200 and drops the rest)', () => {
    const many = Array.from({ length: 150 }, (_, i) => room(`r${i}`, `Room ${i}`, i * 5, 0, 4, 4))
    const result = copyRooms(many, many.slice(0, 51).map((r) => r.id), {})
    expect(result).toEqual(refused('A plan can hold up to 200 rooms, and this would make 201.'))
    expect(copyRooms(many, many.slice(0, 50).map((r) => r.id), {}).ok).toBe(true)
    // (the limit here is the one sanitizeRooms.js has)
    const kept = sanitizeRooms(Array.from({ length: MAX_ROOMS + 1 }, (_, i) => room(`r${i}`, `Room ${i}`, 0, 0, 4, 4)))
    expect(kept).toHaveLength(MAX_ROOMS)
    expect(MAX_ROOMS).toBe(200)
  })
})

describe('copyRooms: the inputs, and speed', () => {
  it('never changes what it was given, however deep, for any way of copying', () => {
    const rooms = deepFreeze([richRect({ id: 'a', x: 0, y: 0, level: undefined }), turned(richQuad({ id: 'b', x: 9, y: 0, level: undefined }), 30), stairRoom({ id: 's', x: 40, y: 0 }), ...layout().map((r) => ({ ...r, x: r.x + 50 }))])
    const picked = rooms.map((r) => r.id)
    ;[{}, { count: 3, gap: 1 }, { mirror: true, count: 2, direction: 'down' }, { toLevel: 2 }, { toLevel: 3, mirror: true }].forEach((option) => expect(copyRooms(rooms, deepFreeze(picked), deepFreeze(option)).ok).toBe(true))
  })

  it('makes 20 copies of a lot of rooms quickly', () => {
    const rooms = [richRect({ id: 'a', x: 0, y: 0 }), richQuad({ id: 'b', x: 9, y: 0 }), turned(richRect({ id: 'c', x: 20, y: 0 }), 45), stairRoom({ id: 's', x: 40, y: 0 })]
    const started = performance.now()
    ;[false, true].forEach((mirror) => {
      const result = copyRooms(rooms, rooms.map((r) => r.id), { count: 20, mirror, gap: 0.2 })
      expect(result.ok).toBe(true)
      expect(result.copies).toHaveLength(80)
    })
    expect(performance.now() - started).toBeLessThan(1500)
  })
})

describe('copyRooms: wallpaper', () => {
  const photo = (tail) => ({ src: `data:image/png;base64,iVBORw0KGgo${tail}`, mode: 'fill', size: 0.6 })
  const room = (id, x, count) => ({ ...richRect({ id, x, y: 0, level: undefined }), wallPapers: Object.fromEntries(['top', 'bottom', 'left', 'right'].slice(0, count).map((wall, i) => [`${wall}:inside`, photo(`A00${i}`)])) })

  it('goes with a copy while the plan has room for it', () => {
    const result = copyRooms([room('a', 0, 3)], ['a'], { count: 2 })
    expect(result.copies.map((copy) => Object.keys(copy.wallPapers).length)).toEqual([3, 3])
    expect(result.note).toBe('')
  })

  it('is left off the copies, not the rooms that were there, once the plan holds as many as it can, and the copies are still valid', () => {
    const rooms = [room('a', 0, 4)]
    const result = copyRooms(rooms, ['a'], { count: 3 })
    expect(result.copies.map((copy) => Object.keys(copy.wallPapers ?? {}).length)).toEqual([4, 2, 0]) // (4 + 4 + 2 = 10)
    expect(result.note).toBe('6 wallpapers were left off the copies: a plan holds up to 10.')
    expect(copyRooms(rooms, ['a'], { count: 2 }).note).toBe('2 wallpapers were left off the copies: a plan holds up to 10.')
    expect(sanitizeRooms([...rooms, ...result.copies])).toEqual([...rooms, ...result.copies])
  })
})
