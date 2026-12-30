import { describe, expect, it } from 'vitest'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { getLPolygon } from '../constants/lshape'
import { canFlip, flipRoomContent } from './flipRoom'
import { flipRoomAbout, flipRooms } from './flipLayout'
import { flipLRoom } from './lFlip'
import { getRoomWorldPolygon } from './quadGeometry'
import { sanitizeRooms } from './sanitizeRooms'
import { deepFreeze, mirrorProblems, paperedL, reflection, richL, richRect, stairL, turned } from './copyFlipFixture'

const AXES = ['x', 'y']
const TURNS = [0, 90, 180, 270, 37] // (an L has four ways up, and a room can be turned any other way too)
const words = (axis) => (axis === 'x' ? 'left to right' : 'top to bottom')
// the line a room flips about when only it is flipped: through the middle of its box
const middleOf = (room, axis) => (axis === 'x' ? room.x + room.width / 2 : room.y + room.height / 2)
const sameSet = (a, b) => a.length === b.length && a.every((p) => b.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-6))

describe('the L-shaped rooms these tests use', () => {
  it('are valid designs as they stand (sanitizeRooms keeps every bit of them)', () => {
    ;[richL(), turned(richL(), 37), paperedL(richL()), stairL()].forEach((room) => expect(sanitizeRooms([room])).toEqual([room]))
  })

  it('have a door, a window and a picture on each of the six walls', () => {
    const room = richL()
    ;['top', 'notchV', 'notchH', 'right', 'bottom', 'left'].forEach((wall) => {
      expect(room.doors.some((item) => item.wall === wall) || room.windows.some((item) => item.wall === wall)).toBe(true)
      expect(room.pictures.some((item) => item.wall === wall)).toBe(true)
    })
    expect(new Set([...room.doors, ...room.windows].map((item) => item.wall)).size).toBe(6)
  })

  it('are told apart from a wrong flip by the world check (so a passing check means something)', () => {
    const room = richL({ rotation: 0 })
    const flipped = flipLRoom(room, 'x')
    expect(mirrorProblems([room], [flipped], reflection('x', middleOf(room, 'x')))).toEqual([])
    // the same room with the offsets not turned round, with the walls not traded, with the pieces not turned, and the notch not swapped
    const keepsOffsets = { ...flipped, doors: flipped.doors.map((door, i) => ({ ...door, offset: room.doors[i].offset })) }
    const keepsWalls = { ...flipped, doors: flipped.doors.map((door, i) => ({ ...door, wall: room.doors[i].wall })) }
    const keepsTurn = { ...flipped, furniture: flipped.furniture.map((piece, i) => ({ ...piece, rotation: room.furniture[i].rotation })) }
    const keepsNotch = { ...flipped, notchWidth: room.notchWidth, notchHeight: room.notchHeight }
    ;[keepsOffsets, keepsWalls, keepsTurn, keepsNotch].forEach((wrong) => expect(mirrorProblems([room], [wrong], reflection('x', middleOf(room, 'x'))).length).toBeGreaterThan(0))
  })
})

describe('canFlip, for an L-shaped room', () => {
  it('is yes, so an L can be flipped and mirrored like any other room', () => {
    expect(canFlip(richL())).toEqual({ ok: true, why: '' })
    expect(canFlip(turned(richL(), 37))).toEqual({ ok: true, why: '' })
  })

  it('is no only for an L that has no size for its corner, and says so with the room\'s name', () => {
    const { notchWidth: _gone, ...broken } = richL({ name: 'Hall' }) // eslint-disable-line no-unused-vars
    expect(canFlip(broken)).toEqual({ ok: false, why: "The L-shaped room 'Hall' has no size for its corner, so it cannot be flipped." })
  })
})

describe('flipLRoom: the room as the app draws it', () => {
  it('works the corner out by hand: an L 9 x 7 with a 3 x 2.5 corner flipped left to right is 7 x 9 with a 2.5 x 3 corner, turned a quarter back', () => {
    const room = richL({ rotation: 0 })
    const flipped = flipLRoom(room, 'x')
    expect([flipped.x, flipped.y, flipped.width, flipped.height, flipped.notchWidth, flipped.notchHeight, flipped.rotation]).toEqual([3, 2, 7, 9, 2.5, 3, 270])
    // (the old L runs (2,3) (8,3) (8,5.5) (11,5.5) (11,10) (2,10); its mirror image about x = 6.5 is this, with the corner missing at the top left)
    expect(sameSet(getRoomWorldPolygon(flipped), [{ x: 11, y: 3 }, { x: 5, y: 3 }, { x: 5, y: 5.5 }, { x: 2, y: 5.5 }, { x: 2, y: 10 }, { x: 11, y: 10 }])).toBe(true)
  })

  it('does the same top to bottom: 7 x 9 with a 2.5 x 3 corner, turned a quarter the other way', () => {
    const room = richL({ rotation: 0 })
    const flipped = flipLRoom(room, 'y')
    expect([flipped.x, flipped.y, flipped.width, flipped.height, flipped.notchWidth, flipped.notchHeight, flipped.rotation]).toEqual([3, 2, 7, 9, 2.5, 3, 90])
    // (mirrored about y = 6.5: (2,10) (8,10) (8,7.5) (11,7.5) (11,3) (2,3), with the corner missing at the bottom right)
    expect(sameSet(getRoomWorldPolygon(flipped), [{ x: 2, y: 10 }, { x: 8, y: 10 }, { x: 8, y: 7.5 }, { x: 11, y: 7.5 }, { x: 11, y: 3 }, { x: 2, y: 3 }])).toBe(true)
  })

  it('is still an L: the shape the app draws has the corner missing at the top right of its box', () => {
    TURNS.forEach((turn) =>
      AXES.forEach((axis) => {
        const room = richL({ rotation: turn })
        const flipped = flipLRoom(room, axis)
        expect(flipped.shape).toBe('L')
        expect(getLPolygon(flipped.width, flipped.height, flipped.notchWidth, flipped.notchHeight)).toHaveLength(6)
        expect(flipped.notchWidth).toBe(room.notchHeight)
        expect(flipped.notchHeight).toBe(room.notchWidth)
        expect([flipped.width, flipped.height]).toEqual([room.height, room.width])
      })
    )
  })

  it('keeps the middle of the box where it was, and turns the room by -r minus a quarter (left to right) or -r plus a quarter (top to bottom)', () => {
    TURNS.forEach((turn) => {
      const room = richL({ rotation: turn })
      const middle = { x: room.x + room.width / 2, y: room.y + room.height / 2 }
      AXES.forEach((axis) => {
        const flipped = flipLRoom(room, axis)
        expect(flipped.x + flipped.width / 2).toBeCloseTo(middle.x, 9)
        expect(flipped.y + flipped.height / 2).toBeCloseTo(middle.y, 9)
        expect(flipped.rotation).toBeCloseTo((((-turn + (axis === 'x' ? -90 : 90)) % 360) + 360) % 360, 9)
      })
    })
  })

  it('moves the middle to its mirror image when a line is given', () => {
    const room = richL({ rotation: 0 })
    const left = flipLRoom(room, 'x', 20)
    expect(left.x + left.width / 2).toBeCloseTo(2 * 20 - (room.x + room.width / 2), 9)
    expect(left.y + left.height / 2).toBeCloseTo(room.y + room.height / 2, 9)
    const up = flipLRoom(room, 'y', 0)
    expect(up.y + up.height / 2).toBeCloseTo(-(room.y + room.height / 2), 9)
    expect(up.x + up.width / 2).toBeCloseTo(room.x + room.width / 2, 9)
  })

  it('makes a new room, never touches the old one, adds no field, and keeps every plain field', () => {
    const room = deepFreeze(richL())
    AXES.forEach((axis) => {
      const flipped = flipLRoom(room, axis)
      expect(flipped).not.toBe(room)
      expect(flipped.furniture).not.toBe(room.furniture)
      expect(Object.keys(flipped).sort()).toEqual(Object.keys(room).sort())
      ;['id', 'name', 'shape', 'level', 'wallColor', 'floorColor', 'floorMaterial', 'colourNames', 'wallFinish', 'outerFinish', 'exteriorColor', 'wallThickness', 'innerWallThickness', 'locked'].forEach((key) => expect(flipped[key]).toEqual(room[key]))
    })
    expect(room).toEqual(richL())
  })

  it('is what flipRoomContent gives for an L, and what flipRoomAbout gives about its own middle', () => {
    const room = turned(richL(), 37)
    AXES.forEach((axis) => {
      expect(flipRoomContent(room, axis)).toEqual(flipLRoom(room, axis))
      expect(flipRoomAbout(room, axis, middleOf(room, axis))).toEqual(flipLRoom(room, axis))
    })
  })

  it('is valid for sanitizeRooms, which keeps all of it', () => {
    TURNS.forEach((turn) => AXES.forEach((axis) => {
      const flipped = flipLRoom(paperedL(richL({ rotation: turn })), axis)
      expect(sanitizeRooms([flipped])).toEqual([flipped])
    }))
  })
})

describe('flipLRoom: twice is the room as it was', () => {
  TURNS.forEach((turn) =>
    AXES.forEach((axis) => {
      it(`an L turned by ${turn} degrees, ${words(axis)}: every number, key and order comes back`, () => {
        const room = paperedL(richL({ rotation: turn }))
        const once = flipLRoom(room, axis)
        const twice = flipLRoom(once, axis)
        expect(twice).toEqual(room)
        expect(JSON.stringify(twice)).toBe(JSON.stringify(room))
        expect(once).not.toEqual(room)
      })
    })
  )

  it('also about a line, and for every stair there is', () => {
    ;[richL(), stairL(), turned(stairL(), 37)].forEach((room) =>
      AXES.forEach((axis) => expect(flipRoomAbout(flipRoomAbout(room, axis, 6.25), axis, 6.25)).toEqual(room))
    )
  })

  it('also when the numbers have many decimals', () => {
    const room = richL({
      x: 1.234567891,
      y: 0.123456789,
      width: 9.1234,
      height: 6.8765,
      furniture: [{ id: 'f', type: 'table', label: 'Table', x: 1.234567891, y: 0.123456789, width: 0.7, depth: 0.3333, height: 0.75, color: '#dda15e', rotation: 12.3 }],
      doors: [{ id: 'd', wall: 'top', offset: 0.3, width: 0.9 }],
      windows: [],
      pictures: [],
      interiorWalls: [],
      stairs: [],
      columns: [{ id: 'c', x: 1.123456789, y: 2.987654321 }],
      beams: [],
    })
    AXES.forEach((axis) => expect(flipLRoom(flipLRoom(room, axis), axis)).toEqual(room))
  })
})

describe('flipLRoom: where everything ends up on the plan', () => {
  TURNS.forEach((turn) =>
    AXES.forEach((axis) => {
      it(`an L turned by ${turn} degrees, ${words(axis)}: the outline, walls, doors, windows, pictures, inside walls, furniture, columns, beams, stairs and wall settings are where a mirror puts them`, () => {
        const room = paperedL(richL({ rotation: turn, level: undefined }))
        expect(mirrorProblems([room], [flipLRoom(room, axis)], reflection(axis, middleOf(room, axis)))).toEqual([])
      })
    })
  )

  it('does that for every stair the app has, in every direction, in an L, turned or not', () => {
    ;[stairL(), turned(stairL(), 90), turned(stairL(), 37)].forEach((room) =>
      AXES.forEach((axis) => expect(mirrorProblems([room], [flipLRoom(room, axis)], reflection(axis, middleOf(room, axis)))).toEqual([]))
    )
  })

  it('does it about any line, not only the middle of its own box', () => {
    TURNS.forEach((turn) =>
      AXES.forEach((axis) => {
        const room = paperedL(richL({ rotation: turn }))
        expect(mirrorProblems([room], [flipRoomAbout(room, axis, 11.5)], reflection(axis, 11.5))).toEqual([])
      })
    )
  })

  it('does it for L-shaped rooms of every size, turn and place, about any line (a property test: forty rooms picked at random from a seed)', () => {
    let seed = 7
    const next = () => ((seed = (seed * 1664525 + 1013904223) % 4294967296) / 4294967296)
    const between = (low, high) => Math.round((low + next() * (high - low)) * 100) / 100 // (to the centimetre, as a plan is)
    for (let n = 0; n < 40; n += 1) {
      const width = between(6, 14) // (and a corner that leaves every wall long enough for what is on it: one that is cut short has no mirror image, see flipRoom.js)
      const height = between(6, 14)
      const room = paperedL(
        richL({
          x: between(-10, 20),
          y: between(-10, 20),
          width,
          height,
          notchWidth: between(1.6, width - 4),
          notchHeight: between(1.6, height - 4),
          rotation: n % 5 === 0 ? 90 * (n % 4) : between(0, 360),
          level: undefined,
        })
      )
      const axis = AXES[n % 2]
      const about = between(-10, 25)
      const flipped = flipRoomAbout(room, axis, about)
      expect(mirrorProblems([room], [flipped], reflection(axis, about)), `room ${n}: ${JSON.stringify([room.x, room.y, room.width, room.height, room.notchWidth, room.notchHeight, room.rotation])}`).toEqual([])
      expect(flipRoomAbout(flipped, axis, about), `room ${n}`).toEqual(room)
    }
  })

  it('does it when a wall is switched off, or has nothing on it, or has no settings of its own', () => {
    const bare = richL({
      walls: { top: true, notchV: false, notchH: true, right: true, bottom: true, left: true },
      doors: richL().doors.filter((door) => door.wall !== 'notchV'),
      windows: richL().windows.filter((win) => win.wall !== 'notchV'),
      pictures: [],
      wallColors: { top: '#112233' },
      outsideColors: undefined,
      wallHeights: undefined,
      loadBearing: undefined,
    })
    const { outsideColors: _a, wallHeights: _b, loadBearing: _c, ...room } = bare // eslint-disable-line no-unused-vars
    AXES.forEach((axis) => expect(mirrorProblems([room], [flipLRoom(room, axis)], reflection(axis, middleOf(room, axis)))).toEqual([]))
  })

  it('finds each wall where the mirror puts it: top and right, bottom and left, and the two walls of the corner trade places', () => {
    const room = richL({ rotation: 0 })
    const found = (axis) => Object.fromEntries(flipLRoom(room, axis).doors.map((d) => [d.id, d.wall]))
    ;AXES.forEach((axis) => {
      const doors = found(axis)
      expect(doors['rich-l:d-top-1']).toBe('right')
      expect(doors['rich-l:d-right-1']).toBe('top')
      expect(doors['rich-l:d-bottom-1']).toBe('left')
      expect(doors['rich-l:d-left-1']).toBe('bottom')
      expect(doors['rich-l:d-notchV']).toBe('notchH')
      expect(doors['rich-l:d-notchH']).toBe('notchV')
    })
  })

  it('turns every opening round along its wall: an L counts its walls clockwise and a mirror runs them the other way', () => {
    const room = richL({ rotation: 0, doors: [{ id: 'a', wall: 'top', offset: 0.3, width: 0.9 }, { id: 'b', wall: 'notchV', offset: 0.6, width: 0.9 }], windows: [{ id: 'w', wall: 'left', offset: 0.2, width: 1, height: 1.2 }], pictures: [{ id: 'p', wall: 'bottom', offset: 0.1, width: 0.5, height: 0.4, bottom: 1.2, src: 'data:image/png;base64,iVBORw0KGgo=' }] })
    AXES.forEach((axis) => {
      const flipped = flipLRoom(room, axis)
      expect(flipped.doors.map((d) => [d.wall, d.offset])).toEqual([['right', 0.7], ['notchH', 0.4]])
      expect(flipped.windows.map((w) => [w.wall, w.offset])).toEqual([['bottom', 0.8]])
      expect(flipped.pictures.map((p) => [p.wall, p.offset])).toEqual([['left', 0.9]])
    })
  })

  it('keeps an opening that is pushed in from the end of its wall at the end it was at, and as wide as it was', () => {
    const room = richL({ rotation: 0, doors: [{ id: 'near', wall: 'notchV', offset: 0.02, width: 0.9 }], windows: [], pictures: [{ id: 'hung', wall: 'notchV', offset: 0.02, width: 0.5, height: 0.4, bottom: 1.2, src: 'data:image/png;base64,iVBORw0KGgo=' }] })
    const flipped = flipLRoom(room, 'x')
    // (the wall is 2.5 m long: drawn from 0 to 0.9, its middle is 0.45 m = 0.18 along, so 0.82 along once turned round; a picture is not pushed in)
    expect(flipped.doors[0].offset).toBeCloseTo(0.82, 9)
    expect(flipped.pictures[0].offset).toBeCloseTo(0.98, 9)
    expect(mirrorProblems([room], [flipped], reflection('x', middleOf(room, 'x')))).toEqual([])
  })

  it('lets a door still swing into its room, and a door that opened out still open out', () => {
    const room = richL({ rotation: 0, doors: [{ id: 'in', wall: 'right', offset: 0.5, width: 0.9 }, { id: 'out', wall: 'bottom', offset: 0.5, width: 0.9, flip: true }], windows: [], pictures: [] })
    AXES.forEach((axis) => {
      const flipped = flipLRoom(room, axis)
      expect(flipped.doors.map((d) => d.flip)).toEqual([undefined, true])
      expect(mirrorProblems([room], [flipped], reflection(axis, middleOf(room, axis)))).toEqual([])
    })
  })

  it('does not mistake a wall name that is not one of the six for one of them', () => {
    const room = richL({ wallColors: { constructor: '#112233', top: '#445566' } })
    expect(Object.keys(flipLRoom(room, 'x').wallColors)).toEqual(['constructor', 'right'])
  })
})

describe('flipRooms with an L-shaped room among others', () => {
  const rooms = () => [
    { ...richRect({ id: 'rect', level: undefined, rotation: 0 }), x: 0, y: 0 },
    { ...richL({ id: 'l', level: undefined, rotation: 0 }), x: 7, y: 0 },
    { ...turned(richL({ id: 'l-turned', level: undefined }), 37), x: 0, y: 12 },
  ]

  it('is not refused, and flips them all about the middle of their joint box, every room mirrored with the others (each keeps its place among them)', () => {
    AXES.forEach((axis) => {
      const before = rooms()
      const result = flipRooms(before, before.map((room) => room.id), axis)
      expect(result.ok).toBe(true)
      expect(result.why).toBe('')
      expect(mirrorProblems(before, result.rooms, reflection(axis, result.about))).toEqual([])
    })
  })

  it('flips only the L and leaves the rest alone when only the L is picked', () => {
    AXES.forEach((axis) => {
      const before = rooms()
      const result = flipRooms(before, ['l'], axis)
      expect(result.ok).toBe(true)
      expect(result.rooms[0]).toBe(before[0])
      expect(result.rooms[2]).toBe(before[2])
      expect(mirrorProblems([before[1]], [result.rooms[1]], reflection(axis, result.about))).toEqual([])
    })
  })

  it('comes back as it was when flipped twice, whatever else is picked with it', () => {
    AXES.forEach((axis) => {
      const before = rooms()
      const ids = before.map((room) => room.id)
      const twice = flipRooms(flipRooms(before, ids, axis).rooms, ids, axis).rooms
      expect(twice).toEqual(before)
      expect(JSON.stringify(twice)).toBe(JSON.stringify(before))
    })
  })

  it('flips the sample home, whose Bedroom 1 is an L with a toilet in its corner: both ways, with everything where a mirror puts it, and back again', () => {
    const home = INITIAL_ROOMS
    expect(home.some((room) => room.shape === 'L')).toBe(true)
    AXES.forEach((axis) => {
      const ids = home.map((room) => room.id)
      const result = flipRooms(home, ids, axis)
      expect(result.ok).toBe(true)
      expect(mirrorProblems(home, result.rooms, reflection(axis, result.about))).toEqual([])
      // (the sample's sizes are feet turned into metres, so they carry computer noise a flip tidies away: every number to a millionth)
      const approx = (value) => JSON.parse(JSON.stringify(value, (key, v) => (typeof v === 'number' ? Math.round(v * 1e6) / 1e6 + 0 : v)))
      expect(approx(flipRooms(result.rooms, ids, axis).rooms)).toEqual(approx(home))
    })
  })

  it('keeps two rooms that share a wall touching: the L and a room along its bottom wall still meet along a line', () => {
    const l = richL({ id: 'l', level: undefined, rotation: 0, doors: [], windows: [], pictures: [] })
    const under = { ...richRect({ id: 'under', level: undefined, rotation: 0, doors: [], windows: [] }), x: l.x, y: l.y + l.height, width: l.width }
    AXES.forEach((axis) => {
      const result = flipRooms([l, under], ['l', 'under'], axis)
      const [a, b] = result.rooms.map((room) => getRoomWorldPolygon(room))
      // (some corner of the L lies on the room's outline: they share a stretch of wall)
      const touching = a.some((p) => b.some((q) => Math.hypot(p.x - q.x, p.y - q.y) < 1e-6))
      expect(touching).toBe(true)
      expect(mirrorProblems([l, under], result.rooms, reflection(axis, result.about))).toEqual([])
    })
  })
})
