import { describe, expect, it } from 'vitest'
import { houseExtent } from './dimensionLines'
import { flipRoomAbout, flipRooms } from './flipLayout'
import { sanitizeRooms } from './sanitizeRooms'
import { repairSharedOpenings } from './sharedOpenings'
import { deepFreeze, mirrorProblems, openingFacts, reflection, richQuad, richRect, stairRoom, turned } from './copyFlipFixture'

const AXES = ['x', 'y']
const WALLS = { top: true, bottom: true, left: true, right: true }
const room = (id, name, x, y, width, height, extra = {}) => ({ id, name, shape: 'rect', x, y, width, height, rotation: 0, wallColor: '#ffffff', floorColor: '#d4c5a9', walls: { ...WALLS }, wallColors: {}, doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], ...extra })
const byId = (rooms, id) => rooms.find((r) => r.id === id)

// a small flat: a living room and a bedroom side by side with a doorway between them, and a passage under both with a doorway into the living room
function flat() {
  return [
    room('living', 'Living', 0, 0, 5, 4, {
      doors: [{ id: 'between', wall: 'right', offset: 0.5, width: 0.9 }, { id: 'into-passage', wall: 'bottom', offset: 0.6, width: 0.9 }, { id: 'front', wall: 'left', offset: 0.25, width: 1, flip: true }],
      windows: [{ id: 'living-window', wall: 'top', offset: 0.3, width: 1.5, height: 1.2 }],
      furniture: [{ id: 'sofa', type: 'sofa', label: 'Sofa', x: 0.4, y: 2.8, width: 2, depth: 0.9, height: 0.8, color: '#c77dff', rotation: 0 }],
    }),
    room('bedroom', 'Bedroom', 5, 0, 4, 4, {
      doors: [{ id: 'between', wall: 'left', offset: 0.5, width: 0.9 }],
      windows: [{ id: 'bedroom-window', wall: 'right', offset: 0.5, width: 1.2, height: 1.2 }],
      furniture: [{ id: 'bed', type: 'bed', label: 'Bed', x: 2, y: 0.3, width: 1.6, depth: 2, height: 0.6, color: '#8ecae6', rotation: 0 }],
    }),
    room('passage', 'Passage', 0, 4, 10, 3, { doors: [{ id: 'into-passage', wall: 'top', offset: 0.3, width: 0.9 }], windows: [{ id: 'passage-window', wall: 'bottom', offset: 0.5, width: 1.2, height: 1.2 }] }),
  ]
}

const line = (rooms, axis) => {
  const box = houseExtent(rooms)
  return axis === 'x' ? (box.left + box.right) / 2 : (box.top + box.bottom) / 2
}

describe('flipRooms: where the rooms go', () => {
  it('puts the rooms on the other side of the middle of their joint box: the living room and the bedroom trade places left to right', () => {
    const { ok, rooms } = flipRooms(flat(), ['living', 'bedroom'], 'x')
    expect(ok).toBe(true)
    expect([byId(rooms, 'living').x, byId(rooms, 'living').y]).toEqual([4, 0]) // the joint box is 0 to 9, so 5 wide at 0 becomes 5 wide at 4
    expect([byId(rooms, 'bedroom').x, byId(rooms, 'bedroom').y]).toEqual([0, 0])
  })

  it('does the same top to bottom: a room that was at the top of the box goes to the bottom of it', () => {
    const rooms = [room('a', 'A', 0, 0, 3, 2), room('b', 'B', 0, 2, 3, 5)]
    const flipped = flipRooms(rooms, ['a', 'b'], 'y').rooms
    expect([byId(flipped, 'a').x, byId(flipped, 'a').y]).toEqual([0, 5])
    expect([byId(flipped, 'b').x, byId(flipped, 'b').y]).toEqual([0, 0])
  })

  it('flips one room in place: about its own middle it stays where it is', () => {
    AXES.forEach((axis) => {
      const flipped = flipRooms(flat(), ['bedroom'], axis).rooms
      expect([byId(flipped, 'bedroom').x, byId(flipped, 'bedroom').y]).toEqual([5, 0])
    })
  })

  it('flips about a line given (`about`) instead of the middle of the box', () => {
    const left = flipRooms(flat(), ['living'], 'x', { about: 10 }).rooms
    expect(byId(left, 'living').x).toBe(15) // its right edge was at 5, 5 short of the line, so its left edge is now 5 past it
    const up = flipRooms(flat(), ['living'], 'y', { about: 0 }).rooms
    expect(byId(up, 'living').y).toBe(-4)
  })

  it('gives every room back, in the order it had, and the rooms not picked are the very same objects', () => {
    const before = flat()
    const { rooms } = flipRooms(before, ['living', 'bedroom'], 'x')
    expect(rooms.map((r) => r.id)).toEqual(['living', 'bedroom', 'passage'])
    expect(rooms[2]).toBe(before[2])
  })

  it('keeps every id: a doorway the picked rooms share is still one doorway, still listed by both, and is still in one place', () => {
    const { rooms } = flipRooms(flat(), ['living', 'bedroom'], 'x')
    const living = byId(rooms, 'living')
    const bedroom = byId(rooms, 'bedroom')
    expect(living.doors.find((d) => d.id === 'between').wall).toBe('left')
    expect(bedroom.doors.find((d) => d.id === 'between').wall).toBe('right')
    const here = openingFacts(living, rooms, living.doors.find((d) => d.id === 'between'))
    const there = openingFacts(bedroom, rooms, bedroom.doors[0])
    expect(here.middle.x).toBeCloseTo(there.middle.x, 6)
    expect(here.middle.y).toBeCloseTo(there.middle.y, 6)
    expect(here.middle.x).toBeCloseTo(4, 6) // (the wall between them is now at 4, and the doorway is still half way along it)
  })

  it('keeps every doorway the flipped rooms share in one place, whichever way they are flipped', () => {
    AXES.forEach((axis) => {
      const { rooms } = flipRooms(flat(), ['living', 'bedroom', 'passage'], axis)
      ;[['living', 'bedroom', 'between'], ['living', 'passage', 'into-passage']].forEach(([one, other, id]) => {
        const [a, b] = [byId(rooms, one), byId(rooms, other)]
        const here = openingFacts(a, rooms, a.doors.find((d) => d.id === id))
        const there = openingFacts(b, rooms, b.doors.find((d) => d.id === id))
        expect(here.middle.x, `${id} ${axis}`).toBeCloseTo(there.middle.x, 6)
        expect(here.middle.y, `${id} ${axis}`).toBeCloseTo(there.middle.y, 6)
      })
    })
  })

  it('leaves nothing for the app\'s own repair of shared doorways to mend', () => {
    AXES.forEach((axis) => {
      const flipped = flipRooms(flat(), ['living', 'bedroom', 'passage'], axis).rooms
      expect(repairSharedOpenings(flipped)).toEqual(flipped)
    })
  })

  it('says which line it flipped about, so that the plot can be flipped about the same one', () => {
    expect(flipRooms(flat(), ['living', 'bedroom'], 'x').about).toBe(4.5)
    expect(flipRooms(flat(), ['living', 'bedroom', 'passage'], 'y').about).toBe(3.5)
    expect(flipRooms(flat(), ['living'], 'x', { about: 12 }).about).toBe(12)
    expect(flipRooms(flat(), [], 'x').about).toBeNull()
  })

  it('flips every floor about the same line when the rooms are on several floors', () => {
    const rooms = [room('ground', 'Ground', 0, 0, 4, 4), room('upstairs', 'Upstairs', 2, 0, 4, 4, { level: 1 })]
    const flipped = flipRooms(rooms, ['ground', 'upstairs'], 'x').rooms
    expect(byId(flipped, 'ground').x).toBe(2) // the box is 0 to 6
    expect(byId(flipped, 'upstairs').x).toBe(0)
    expect(byId(flipped, 'upstairs').level).toBe(1)
  })
})

describe('flipRooms: turned rooms', () => {
  it('turns a room by -r, the way a mirror turns it, kept between 0 and 360', () => {
    const turns = [[0, 0], [30, 330], [45, 315], [90, 270], [135, 225], [180, 180], [270, 90], [359.5, 0.5], [22.5, 337.5]]
    turns.forEach(([before, after]) => {
      AXES.forEach((axis) => {
        const { rooms } = flipRooms([room('r', 'R', 0, 0, 4, 3, { rotation: before })], ['r'], axis)
        expect(rooms[0].rotation).toBe(after)
      })
    })
  })

  it('leaves a room with no turn written down with none, and a room with a turn of 0 with 0', () => {
    const { rooms } = flipRooms([room('a', 'A', 0, 0, 4, 3, { rotation: undefined }), room('b', 'B', 4, 0, 4, 3)], ['a', 'b'], 'x')
    expect(Object.prototype.hasOwnProperty.call(rooms[0], 'rotation') && rooms[0].rotation !== undefined).toBe(false)
    expect(rooms[1].rotation).toBe(0)
  })

  it('moves the middle of a turned room to its mirror image and mirrors what is in it, so that everything is where a mirror puts it', () => {
    const cases = [
      ['a plain room turned 30 degrees', turned(richRect({ level: undefined }), 30)],
      ['a plain room turned a quarter', turned(richRect({ level: undefined }), 90)],
      ['a four-sided room turned 135 degrees', turned(richQuad({ level: undefined }), 135)],
      ['a four-sided room turned 20 degrees', turned(richQuad({ level: undefined }), 20)],
      ['the stairs, turned 60 degrees', turned(stairRoom(), 60)],
      ['a plain room not turned', richRect({ level: undefined })],
      ['a four-sided room not turned', richQuad({ level: undefined })],
    ]
    cases.forEach(([label, one]) => {
      AXES.forEach((axis) => {
        const before = [one]
        const { rooms } = flipRooms(before, [one.id], axis)
        expect(mirrorProblems(before, rooms, reflection(axis, line(before, axis))), `${label}, ${axis}`).toEqual([])
      })
    })
  })

  it('does that for a whole layout of turned and unturned rooms of both kinds, about the middle of the joint box', () => {
    const rooms = [richRect({ level: undefined, id: 'a', x: 0, y: 0 }), turned(richQuad({ level: undefined, id: 'b', x: 12, y: 1 }), 30), turned(richRect({ level: undefined, id: 'c', x: 3, y: 12 }), 90), richQuad({ level: undefined, id: 'd', x: -10, y: 7 })]
    AXES.forEach((axis) => {
      const result = flipRooms(rooms, rooms.map((r) => r.id), axis)
      expect(result.ok).toBe(true)
      expect(mirrorProblems(rooms, result.rooms, reflection(axis, line(rooms, axis)))).toEqual([])
    })
  })
})

describe('flipRooms: the paint on each face of a wall', () => {
  it('keeps every paint on the same side of its wall in the world, for turned rooms and for each way to flip (outside paint, and the front and back of walls inside)', () => {
    const painted = (id, x, y, rotation) => turned(richRect({ level: undefined, id, x, y }), rotation)
    const rooms = [painted('a', 0, 0, 0), painted('b', 12, 1, 90), painted('c', 3, 12, 37), turned(richQuad({ level: undefined, id: 'd', x: -10, y: 7 }), 200)]
    AXES.forEach((axis) => {
      const result = flipRooms(rooms, rooms.map((r) => r.id), axis)
      expect(mirrorProblems(rooms, result.rooms, reflection(axis, line(rooms, axis))), axis).toEqual([])
      const after = byId(result.rooms, 'a')
      expect(after.outsideColors).toEqual(axis === 'x' ? { top: '#aa1100', left: '#0044aa', bottom: '#119933' } : { bottom: '#aa1100', right: '#0044aa', top: '#119933' })
      const wall = after.interiorWalls.find((w) => w.id === 'a:iw-2')
      expect([wall.frontColor, wall.backColor]).toEqual(['#2222cc', '#cc2222'])
    })
  })

  it('leaves the paint of rooms that were not picked as it was', () => {
    const rooms = [richRect({ level: undefined, id: 'a', x: 0, y: 0 }), richRect({ level: undefined, id: 'b', x: 12, y: 0 })]
    const { rooms: after } = flipRooms(rooms, ['a'], 'x')
    expect(byId(after, 'b')).toBe(rooms[1])
  })
})

describe('flipRooms: flipping twice', () => {
  it('gives back exactly the rooms there were, all of them and in every field, whichever way', () => {
    const rooms = [...flat(), richRect({ id: 'rich-a', x: 11, y: 0 }), turned(richQuad({ id: 'rich-b', x: 11, y: 8 }), 30), turned(stairRoom(), 45)]
    AXES.forEach((axis) => {
      const once = flipRooms(rooms, rooms.map((r) => r.id), axis)
      const twice = flipRooms(once.rooms, rooms.map((r) => r.id), axis)
      expect(twice.rooms).toEqual(rooms)
      expect(JSON.stringify(twice.rooms)).toBe(JSON.stringify(rooms))
    })
  })

  it('also for some of the rooms, and about a line given', () => {
    const rooms = flat()
    AXES.forEach((axis) => {
      const once = flipRooms(rooms, ['living'], axis, { about: 7.5 })
      expect(flipRooms(once.rooms, ['living'], axis, { about: 7.5 }).rooms).toEqual(rooms)
    })
  })
})

describe('flipRooms: what it will not do, and why', () => {
  it('does not flip an L-shaped room that has lost the size of its corner, says so, and changes nothing (not even the other rooms picked with it)', () => {
    const rooms = [...flat(), room('hall', 'Hall', 0, 8, 4, 4, { shape: 'L' })]
    const result = flipRooms(rooms, ['living', 'hall'], 'x')
    expect(result.ok).toBe(false)
    expect(result.why).toBe("The L-shaped room 'Hall' has no size for its corner, so it cannot be flipped.")
    expect(result.rooms).toBe(rooms)
  })

  it('flips an L-shaped room with the others: it comes out as an L the other way up, in the mirrored place', () => {
    const rooms = [...flat(), room('hall', 'Hall', 0, 8, 4, 4, { shape: 'L', notchWidth: 2, notchHeight: 1 })]
    const result = flipRooms(rooms, ['living', 'bedroom', 'passage', 'hall'], 'x')
    expect(result.ok).toBe(true)
    const hall = byId(result.rooms, 'hall')
    // (the box of the four is 10 wide, so the hall's middle, 2 from the left, goes to 8 from it; the hall is 4 wide and 4 tall, the corner 2 by 1)
    expect([hall.x, hall.y, hall.width, hall.height, hall.notchWidth, hall.notchHeight, hall.rotation]).toEqual([6, 8, 4, 4, 1, 2, 270])
    expect(mirrorProblems([rooms[3]], [hall], reflection('x', result.about))).toEqual([])
  })

  it('flips the rooms around an L-shaped one when the L is not picked', () => {
    const rooms = [...flat(), room('hall', 'Hall', 0, 8, 4, 4, { shape: 'L', notchWidth: 2, notchHeight: 2 })]
    const result = flipRooms(rooms, ['living'], 'x')
    expect(result.ok).toBe(true)
    expect(result.rooms[3]).toBe(rooms[3])
  })

  it('says so when nothing is picked, or only rooms that are not there', () => {
    const rooms = flat()
    ;[[], ['nobody'], undefined].forEach((ids) => {
      const result = flipRooms(rooms, ids, 'x')
      expect(result).toEqual({ ok: false, rooms, why: 'Pick at least one room to flip.', note: '', about: null })
    })
  })

  it('says so for a way to flip it does not know, and for a line that is not a place', () => {
    const rooms = flat()
    expect(flipRooms(rooms, ['living'], 'z').ok).toBe(false)
    expect(flipRooms(rooms, ['living'], undefined).why).toMatch(/left to right or top to bottom/)
    ;[Number.NaN, Infinity, '3', null].forEach((about) => expect(flipRooms(rooms, ['living'], 'x', { about }).ok).toBe(false))
  })

  it('says, when one half of a doorway is in a room that was not flipped, that it no longer lines up', () => {
    const only = flipRooms(flat(), ['living'], 'x')
    expect(only.ok).toBe(true)
    expect(only.note).toBe('2 doorways or windows are shared with a room that was not flipped, so they no longer line up there.') // (the doorway to the bedroom and the one to the passage)
    expect(flipRooms(flat(), ['bedroom'], 'x').note).toBe('A doorway or window is shared with a room that was not flipped, so it no longer lines up there.')
    expect(flipRooms(flat(), ['living', 'bedroom', 'passage'], 'x').note).toBe('')
  })
})

describe('flipRooms: the data it gives back', () => {
  it('never changes what it was given, however deep', () => {
    const rooms = deepFreeze([...flat(), richRect({ id: 'rich', x: 11 }), turned(richQuad({ id: 'q', x: 11, y: 9 }), 30)])
    AXES.forEach((axis) => expect(flipRooms(rooms, rooms.map((r) => r.id), axis).ok).toBe(true))
  })

  it('is valid for sanitizeRooms, which keeps all of it', () => {
    const rooms = [...flat(), richRect({ id: 'rich', x: 11 }), turned(richQuad({ id: 'q', x: 11, y: 9 }), 30), stairRoom({ x: 30, y: 30 })]
    AXES.forEach((axis) => {
      const { rooms: flipped } = flipRooms(rooms, rooms.map((r) => r.id), axis)
      expect(sanitizeRooms(flipped)).toEqual(flipped)
    })
  })

  it('writes a room as flipRoomAbout does, one at a time', () => {
    const one = richRect({ level: undefined, rotation: 30 })
    expect(flipRooms([one], [one.id], 'x', { about: 6 }).rooms[0]).toEqual(flipRoomAbout(one, 'x', 6))
  })

  it('keeps rooms that touch touching, and the whole layout the same size', () => {
    AXES.forEach((axis) => {
      const before = flat()
      const { rooms } = flipRooms(before, before.map((r) => r.id), axis)
      const was = houseExtent(before)
      const now = houseExtent(rooms)
      ;['left', 'right', 'top', 'bottom'].forEach((side) => expect(now[side]).toBeCloseTo(was[side], 9))
      // the living room still shares a wall with the bedroom: their boxes meet along a line
      const [living, bedroom] = [byId(rooms, 'living'), byId(rooms, 'bedroom')]
      const gap = axis === 'x' ? Math.min(Math.abs(living.x - (bedroom.x + bedroom.width)), Math.abs(bedroom.x - (living.x + living.width))) : Math.abs(living.y - bedroom.y)
      expect(gap).toBeCloseTo(0, 9)
    })
  })
})
