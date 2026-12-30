import { describe, expect, it } from 'vitest'
import { sanitizeRooms } from './sanitizeRooms'
import { canFlip, flipRoomContent, tidy, turnedTo } from './flipRoom'
import { interiorFaceColour, sideNames } from './wallFaces'
import { PICTURE_SRC, deepFreeze, mirrorProblems, openingFacts, paper, papered, reflection, richQuad, richRect, stairGallery, stairRoom, turned } from './copyFlipFixture'

const AXES = ['x', 'y']
// the line a room flips about when only it is flipped: through the middle of its box
const middleOf = (room, axis) => (axis === 'x' ? room.x + room.width / 2 : room.y + room.height / 2)
const plain = (extra = {}) => ({
  id: 'plain',
  name: 'Plain',
  shape: 'rect',
  x: 0,
  y: 0,
  width: 10,
  height: 6,
  walls: { top: true, bottom: true, left: true, right: true },
  wallColors: {},
  doors: [],
  windows: [],
  pictures: [],
  interiorWalls: [],
  furniture: [],
  ...extra,
})
const byId = (list, id) => list.find((item) => item.id === id)

describe('the rooms these tests use', () => {
  it('are valid designs as they stand (sanitizeRooms keeps every bit of them)', () => {
    ;[richRect(), richQuad(), turned(richRect(), 30), stairRoom()].forEach((room) => expect(sanitizeRooms([room])).toEqual([room]))
  })

  it('have every kind of stair in all four directions', () => {
    expect(stairGallery()).toHaveLength(44) // the straight one and ten turns, each in four directions
    expect(stairRoom().stairs).toHaveLength(45)
  })

  it('are told apart from a wrong flip by the world check (so a passing check means something)', () => {
    const room = richRect({ rotation: 0, level: undefined })
    const justSwapped = {
      ...room,
      doors: room.doors.map((door) => ({ ...door, wall: { top: 'top', bottom: 'bottom', left: 'right', right: 'left' }[door.wall] })), // forgot to turn the offsets round
    }
    expect(mirrorProblems([room], [justSwapped], reflection('x', middleOf(room, 'x'))).length).toBeGreaterThan(0)
    expect(mirrorProblems([room], [room], reflection('x', 5)).length).toBeGreaterThan(0)
  })
})

describe('canFlip', () => {
  it('is yes for a plain room, with or without a shape written down, and for a four-sided one', () => {
    expect(canFlip(plain())).toEqual({ ok: true, why: '' })
    const { shape: _shape, ...noShape } = plain() // eslint-disable-line no-unused-vars
    expect(canFlip(noShape).ok).toBe(true)
    expect(canFlip(richQuad()).ok).toBe(true)
  })

  it('is yes for an L-shaped room too (its mirror image is drawn as an L turned a quarter: see lFlip.js)', () => {
    expect(canFlip(plain({ name: 'Hall', shape: 'L', notchWidth: 3, notchHeight: 2 }))).toEqual({ ok: true, why: '' })
  })

  it('is no for an L-shaped room with no size for its corner, and says why in plain words with the room\'s name', () => {
    const check = canFlip(plain({ name: 'Hall', shape: 'L' }))
    expect(check.ok).toBe(false)
    expect(check.why).toBe("The L-shaped room 'Hall' has no size for its corner, so it cannot be flipped.")
  })
})

describe('flipRoomContent: the room itself', () => {
  it('makes a new room and leaves the old one alone', () => {
    const room = deepFreeze(richRect())
    const flipped = flipRoomContent(room, 'x')
    expect(flipped).not.toBe(room)
    expect(flipped.furniture).not.toBe(room.furniture)
    expect(room).toEqual(richRect())
  })

  it('keeps the room where it is, how big and how it is turned, and every plain field of it', () => {
    AXES.forEach((axis) => {
      const room = turned(richRect(), 30)
      const flipped = flipRoomContent(room, axis)
      ;['id', 'name', 'shape', 'x', 'y', 'width', 'height', 'rotation', 'level', 'wallColor', 'floorColor', 'floorMaterial', 'colourNames', 'wallFinish', 'outerFinish', 'exteriorColor', 'wallThickness', 'innerWallThickness', 'locked'].forEach((key) =>
        expect(flipped[key]).toEqual(room[key])
      )
    })
  })

  it('gives a room it cannot flip (an L with no size for its corner, or an axis it does not know) back as it was, in a new room', () => {
    const broken = plain({ shape: 'L', furniture: [{ id: 'f', type: 'chair', label: 'Chair', x: 1, y: 1, width: 1, depth: 1, height: 1, color: '#ffffff', rotation: 0 }] })
    const same = flipRoomContent(broken, 'x')
    expect(same).toEqual(broken)
    expect(same).not.toBe(broken)
    expect(flipRoomContent(plain(), 'diagonal')).toEqual(plain())
    expect(flipRoomContent(plain({ shape: 'L', notchWidth: 3, notchHeight: 2 }), 'diagonal')).toEqual(plain({ shape: 'L', notchWidth: 3, notchHeight: 2 }))
  })

  it('hands an L-shaped room to lFlip.js, which draws it as an L the other way up (its box and notch trade width and height)', () => {
    const flipped = flipRoomContent(plain({ shape: 'L', notchWidth: 3, notchHeight: 2, rotation: 0 }), 'x')
    expect([flipped.width, flipped.height, flipped.notchWidth, flipped.notchHeight, flipped.rotation]).toEqual([6, 10, 2, 3, 270])
  })

  it('does not add a field the room did not have', () => {
    const flipped = flipRoomContent(plain(), 'y')
    expect(Object.keys(flipped).sort()).toEqual(Object.keys(plain()).sort())
  })
})

describe('flipRoomContent: twice is the room as it was', () => {
  const cases = [
    ['a plain room', papered(richRect())],
    ['a four-sided room', papered(richQuad())],
    ['a turned plain room', turned(papered(richRect()), 30)],
    ['a turned four-sided room', turned(papered(richQuad()), 135)],
    ['a room with every stair', stairRoom()],
  ]
  cases.forEach(([label, room]) => {
    AXES.forEach((axis) => {
      it(`${label}, ${axis === 'x' ? 'left to right' : 'top to bottom'}`, () => {
        const once = flipRoomContent(room, axis)
        const twice = flipRoomContent(once, axis)
        expect(twice).toEqual(room)
        expect(JSON.stringify(twice)).toBe(JSON.stringify(room)) // (the same keys in the same order, so a saved plan does not look changed)
        expect(once).not.toEqual(room) // (and once does flip it)
      })
    })
  })

  it('also when the numbers have many decimals (anything up to nine decimals comes back to the last digit)', () => {
    const room = plain({ furniture: [{ id: 'f', type: 'table', label: 'Table', x: 1.234567891, y: 0.123456789, width: 0.7, depth: 0.3333, height: 0.75, color: '#dda15e', rotation: 12.3 }], doors: [{ id: 'd', wall: 'top', offset: 0.3, width: 0.9 }] })
    AXES.forEach((axis) => expect(flipRoomContent(flipRoomContent(room, axis), axis)).toEqual(room))
  })

  it('and a number with computer noise on it (0.1 + 0.2) comes back as the tidy number: within a billionth of what it was', () => {
    const room = plain({ doors: [{ id: 'd', wall: 'top', offset: 0.1 + 0.2, width: 0.9 }] })
    AXES.forEach((axis) => expect(flipRoomContent(flipRoomContent(room, axis), axis).doors[0].offset).toBeCloseTo(0.3, 12))
  })
})

describe('flipRoomContent: where everything ends up on the plan', () => {
  const rooms = [
    ['a plain room', papered(richRect({ level: undefined }))],
    ['a four-sided room', papered(richQuad({ level: undefined }))],
    ['a room with no wall switched off but one with nothing on it', richRect({ walls: { top: true, bottom: true, left: true, right: false }, doors: richRect().doors.filter((d) => d.wall !== 'right'), windows: richRect().windows.filter((w) => w.wall !== 'right'), pictures: [], wallColors: { top: '#112233' } })],
  ]
  rooms.forEach(([label, room]) => {
    AXES.forEach((axis) => {
      it(`${label}, ${axis === 'x' ? 'left to right' : 'top to bottom'}: doors, windows, pictures, inside walls, furniture, columns, beams, stairs and wall settings are where a mirror puts them`, () => {
        const flipped = flipRoomContent(room, axis)
        expect(mirrorProblems([room], [flipped], reflection(axis, middleOf(room, axis)))).toEqual([])
      })
    })
  })

  it('does that for every stair the app has, in every direction, on a plain room and on a four-sided one', () => {
    const quad = { ...stairRoom(), id: 'q', shape: 'quad', corners: { tl: { x: 0, y: 0 }, tr: { x: 40, y: 0 }, br: { x: 40, y: 60 }, bl: { x: 0, y: 60 } } }
    ;[stairRoom(), quad].forEach((room) =>
      AXES.forEach((axis) => expect(mirrorProblems([room], [flipRoomContent(room, axis)], reflection(axis, middleOf(room, axis)))).toEqual([]))
    )
  })
})

describe('flipRoomContent: along a wall, as the plan counts it', () => {
  // a door 30 % along each wall of a 10 x 6 room, and what it is after a flip
  const room = plain({ doors: ['top', 'bottom', 'left', 'right'].map((wall) => ({ id: wall, wall, offset: 0.3, width: 0.9 })) })
  const flip = (axis) => Object.fromEntries(flipRoomContent(room, axis).doors.map((d) => [d.id, [d.wall, d.offset]]))

  it('turns a door round along the top and bottom walls when flipping left to right, and moves the left and right ones across, keeping their place', () => {
    expect(flip('x')).toEqual({ top: ['top', 0.7], bottom: ['bottom', 0.7], left: ['right', 0.3], right: ['left', 0.3] })
  })

  it('turns a door round along the left and right walls when flipping top to bottom, and moves the top and bottom ones across, keeping their place', () => {
    expect(flip('y')).toEqual({ top: ['bottom', 0.3], bottom: ['top', 0.3], left: ['left', 0.7], right: ['right', 0.7] })
  })

  it('puts a door 30 % along the top wall 70 % along the top wall (the middle of it 3 m from the left, then 3 m from the right)', () => {
    const before = openingFacts(room, [room], room.doors[0])
    const flipped = flipRoomContent(room, 'x')
    const after = openingFacts(flipped, [flipped], flipped.doors[0])
    expect(before.middle.x).toBeCloseTo(3, 9)
    expect(after.middle.x).toBeCloseTo(7, 9)
    expect(after.middle.y).toBeCloseTo(before.middle.y, 9)
  })

  it('counts every wall of a four-sided room clockwise, so a mirror turns every opening round', () => {
    const quad = plain({ shape: 'quad', corners: { tl: { x: 1, y: 0 }, tr: { x: 10, y: 0 }, br: { x: 9, y: 6 }, bl: { x: 0, y: 6 } }, doors: ['top', 'bottom', 'left', 'right'].map((wall) => ({ id: wall, wall, offset: 0.3, width: 0.9 })) })
    const turnedRound = (axis) => Object.fromEntries(flipRoomContent(quad, axis).doors.map((d) => [d.id, [d.wall, d.offset]]))
    expect(turnedRound('x')).toEqual({ top: ['top', 0.7], bottom: ['bottom', 0.7], left: ['right', 0.7], right: ['left', 0.7] })
    expect(turnedRound('y')).toEqual({ top: ['bottom', 0.7], bottom: ['top', 0.7], left: ['left', 0.7], right: ['right', 0.7] })
  })

  it('keeps the middle of an opening that is pushed in from the end of its wall at the end it was at, and the opening as wide as it was', () => {
    const near = plain({ doors: [{ id: 'near-start', wall: 'top', offset: 0.02, width: 0.9 }, { id: 'near-end', wall: 'top', offset: 0.99, width: 0.9 }], windows: [{ id: 'win', wall: 'bottom', offset: 0.01, width: 1.2, height: 1.2 }] })
    const flipped = flipRoomContent(near, 'x')
    // (drawn from 0 to 0.9, then from 9.55 to 10 and a bit of the way: where the plan puts them, and so where they are mirrored to)
    expect(byId(flipped.doors, 'near-start').offset).toBeCloseTo(0.955, 9)
    expect(byId(flipped.doors, 'near-end').offset).toBeCloseTo(0.045, 9)
    expect(byId(flipped.windows, 'win').offset).toBeCloseTo(0.94, 9)
    const start = openingFacts(near, [near], near.doors[0])
    const mirrored = openingFacts(flipped, [flipped], flipped.doors[0])
    expect(mirrored.middle.x).toBeCloseTo(10 - start.middle.x, 9)
    expect(mirrored.end.x - mirrored.start.x).toBeCloseTo(start.end.x - start.start.x, 9)
  })

  it('does not push a picture in: pictures hang where they are, even past the end of the wall', () => {
    const hung = plain({ pictures: [{ id: 'p', wall: 'top', offset: 0.02, width: 0.6, height: 0.4, bottom: 1.2, src: PICTURE_SRC }] })
    expect(flipRoomContent(hung, 'x').pictures[0].offset).toBeCloseTo(0.98, 9)
  })
})

describe('flipRoomContent: doors and their leaves', () => {
  const door = { id: 'd', wall: 'top', offset: 0.3, width: 0.9 }

  it('keeps a door swinging into its room (or out of it when it was set to open the other way)', () => {
    const room = plain({ doors: [door, { ...door, id: 'out', offset: 0.7, flip: true }] })
    AXES.forEach((axis) => {
      const flipped = flipRoomContent(room, axis)
      expect(byId(flipped.doors, 'd').flip).toBeUndefined()
      expect(byId(flipped.doors, 'out').flip).toBe(true)
    })
    // (and the swing is where a mirror puts it: the world check above also looks at the way every leaf swings)
  })

  it('hangs the leaf at the start of the new opening as the wall is drawn, which is the other end from a mirror image: the model has no other place for it', () => {
    const room = plain({ doors: [door] }) // opening from 2.55 to 3.45 along the top wall, hinged at its left end, 2.55
    const before = openingFacts(room, [room], room.doors[0])
    const flipped = flipRoomContent(room, 'x')
    const after = openingFacts(flipped, [flipped], flipped.doors[0]) // opening from 6.55 to 7.45
    expect(before.start.x).toBeCloseTo(2.55, 9)
    expect(after.start.x).toBeCloseTo(6.55, 9) // still at the left end of its opening ...
    expect(10 - before.start.x).toBeCloseTo(7.45, 9) // ... where a true mirror image would have it at the right end
    expect(after.middle.x).toBeCloseTo(10 - before.middle.x, 9)
  })

  it('mirrors the hinge of a door in a wall inside the room, and turns it over so that it swings to the mirrored side', () => {
    const inner = { id: 'w', x1: 2, y1: 1, x2: 8, y2: 1, thickness: 0.1, doors: [{ id: 'id', offset: 0.25, width: 0.9 }, { id: 'id2', offset: 0.75, width: 0.9, flip: true }], windows: [], pictures: [] }
    const room = plain({ interiorWalls: [inner] })
    AXES.forEach((axis) => {
      const flipped = flipRoomContent(room, axis)
      expect(byId(flipped.interiorWalls[0].doors, 'id').flip).toBe(true)
      expect(byId(flipped.interiorWalls[0].doors, 'id2').flip).toBeUndefined()
      expect(mirrorProblems([room], [flipped], reflection(axis, middleOf(room, axis)))).toEqual([]) // (that includes the hinge of each)
    })
  })

  it('keeps a wall inside the room going from the same end to the same end, with its openings in the same place along it', () => {
    const inner = { id: 'w', x1: 2, y1: 1, x2: 8, y2: 4, thickness: 0.1, doors: [], windows: [{ id: 'win', offset: 0.3, width: 1, height: 1 }], pictures: [] }
    const flipped = flipRoomContent(plain({ interiorWalls: [inner] }), 'x').interiorWalls[0]
    expect([flipped.x1, flipped.y1, flipped.x2, flipped.y2]).toEqual([8, 1, 2, 4])
    expect(flipped.windows[0].offset).toBe(0.3)
  })
})

describe('flipRoomContent: the walls and everything kept by wall', () => {
  const room = plain({
    walls: { top: true, bottom: false, left: true, right: false },
    wallColors: { top: '#111111', left: '#222222' },
    wallHeights: { bottom: 1.2, right: 0.9 },
    loadBearing: { top: true, left: true },
    doors: [{ id: 'd', wall: 'left', offset: 0.5, width: 0.9 }],
    windows: [{ id: 'w', wall: 'top', offset: 0.5, width: 1, height: 1 }],
    pictures: [{ id: 'p', wall: 'left', offset: 0.5, width: 0.6, height: 0.4, bottom: 1.2, src: PICTURE_SRC }],
  })

  it('swaps left and right when flipping left to right', () => {
    const flipped = flipRoomContent(room, 'x')
    expect(flipped.walls).toEqual({ top: true, bottom: false, left: false, right: true })
    expect(flipped.wallColors).toEqual({ top: '#111111', right: '#222222' })
    expect(flipped.wallHeights).toEqual({ bottom: 1.2, left: 0.9 })
    expect(flipped.loadBearing).toEqual({ top: true, right: true })
    expect([flipped.doors[0].wall, flipped.windows[0].wall, flipped.pictures[0].wall]).toEqual(['right', 'top', 'right'])
  })

  it('swaps top and bottom when flipping top to bottom', () => {
    const flipped = flipRoomContent(room, 'y')
    expect(flipped.walls).toEqual({ top: false, bottom: true, left: true, right: false })
    expect(flipped.wallColors).toEqual({ bottom: '#111111', left: '#222222' })
    expect(flipped.wallHeights).toEqual({ top: 1.2, right: 0.9 })
    expect(flipped.loadBearing).toEqual({ bottom: true, left: true })
    expect([flipped.doors[0].wall, flipped.windows[0].wall, flipped.pictures[0].wall]).toEqual(['left', 'bottom', 'left'])
  })

  it('leaves a field the room does not have out (a plain room gets no heights, marks, columns, beams or stairs)', () => {
    const flipped = flipRoomContent(plain(), 'x')
    ;['wallHeights', 'loadBearing', 'columns', 'beams', 'stairs', 'corners'].forEach((key) => expect(flipped).not.toHaveProperty(key))
  })

  it('moves the wall settings to where the walls are on the plan', () => {
    AXES.forEach((axis) => expect(mirrorProblems([room], [flipRoomContent(room, axis)], reflection(axis, middleOf(room, axis)))).toEqual([]))
  })
})

describe('flipRoomContent: the wallpaper on each face of a wall', () => {
  const [a, b] = [paper('fill', 0.6, 'AAAA'), paper('tile', 0.8, 'BBBB')]
  const papered = plain({ wallPapers: { 'top:inside': a, 'left:outside': b, 'bottom:outside': a } })

  it('goes with its wall, on the same face: left and right trade places left to right, top and bottom top to bottom', () => {
    expect(flipRoomContent(papered, 'x').wallPapers).toEqual({ 'top:inside': a, 'right:outside': b, 'bottom:outside': a })
    expect(flipRoomContent(papered, 'y').wallPapers).toEqual({ 'bottom:inside': a, 'left:outside': b, 'top:outside': a })
  })

  it('swaps front and back on a wall inside the room, in a mirror either way', () => {
    const wall = { id: 'w', x1: 1, y1: 2, x2: 5, y2: 2, thickness: 0.1, papers: { front: a, back: b }, doors: [], windows: [], pictures: [] }
    const room = plain({ interiorWalls: [wall] })
    ;['x', 'y'].forEach((axis) => expect(flipRoomContent(room, axis).interiorWalls[0].papers).toEqual({ front: b, back: a }))
    const onlyFront = plain({ interiorWalls: [{ ...wall, papers: { front: a } }] })
    expect(flipRoomContent(onlyFront, 'x').interiorWalls[0].papers).toEqual({ back: a })
  })

  it('leaves a room with no wallpaper with none (not even an empty list), and does not change the room it was given', () => {
    expect(flipRoomContent(plain(), 'x')).not.toHaveProperty('wallPapers')
    expect(papered.wallPapers).toEqual({ 'top:inside': a, 'left:outside': b, 'bottom:outside': a })
  })
})

describe('flipRoomContent: the paint on each face of a wall', () => {
  const faced = plain({
    wallColors: { top: '#111111', left: '#222222' },
    outsideColors: { top: '#aa0000', left: '#00aa00', bottom: '#0000aa' },
  })

  it('moves the paint on the outside of a wall with the wall, as the paint on its inside: left and right trade places left to right', () => {
    expect(flipRoomContent(faced, 'x').outsideColors).toEqual({ top: '#aa0000', right: '#00aa00', bottom: '#0000aa' })
    expect(flipRoomContent(faced, 'x').wallColors).toEqual({ top: '#111111', right: '#222222' })
  })

  it('and top and bottom trade places top to bottom', () => {
    expect(flipRoomContent(faced, 'y').outsideColors).toEqual({ bottom: '#aa0000', left: '#00aa00', top: '#0000aa' })
    expect(flipRoomContent(faced, 'y').wallColors).toEqual({ bottom: '#111111', left: '#222222' })
  })

  it('does the same for a four-sided room, and leaves a room with no outside paint with none (not even an empty list)', () => {
    const quad = richQuad({ level: undefined })
    expect(flipRoomContent(quad, 'x').outsideColors).toEqual({ top: '#aa1100', left: '#0044aa', bottom: '#119933' })
    expect(flipRoomContent(plain(), 'x')).not.toHaveProperty('outsideColors')
  })

  it('keeps the outside paint of the whole room (the outside wall colour) as it is', () => {
    expect(flipRoomContent({ ...faced, exteriorColor: '#abcdef' }, 'x').exteriorColor).toBe('#abcdef')
  })

  // a wall drawn from (3, 0.5) down to (3, 3): its front is the side on its left, and its back the side on its right
  const upright = { id: 'w', x1: 3, y1: 0.5, x2: 3, y2: 3, thickness: 0.1, frontColor: '#ff0000', backColor: '#0000ff', doors: [], windows: [], pictures: [] }

  it('trades the front and the back of a wall inside the room, so each side keeps its paint in the world', () => {
    const before = plain({ interiorWalls: [upright] })
    const flippedRoom = flipRoomContent(before, 'x')
    const flipped = flippedRoom.interiorWalls[0]
    expect([flipped.frontColor, flipped.backColor]).toEqual(['#0000ff', '#ff0000'])
    // as a person sees it: the wall is drawn downwards, so its front is its left side and its back its right. The red side faced left before ...
    expect(sideNames(upright)).toEqual(['Left', 'Right'])
    expect(interiorFaceColour(before, upright, 'front')).toBe('#ff0000')
    // ... and the mirror makes it face right: it is the back of the flipped wall, which is drawn downwards still
    expect(sideNames(flipped)).toEqual(['Left', 'Right'])
    expect(interiorFaceColour(flippedRoom, flipped, 'back')).toBe('#ff0000')
    expect(interiorFaceColour(flippedRoom, flipped, 'front')).toBe('#0000ff')
  })

  it('puts the paint on the side that faces the mirrored way, whichever way the wall runs or the room is flipped', () => {
    const walls = [
      { id: 'across', x1: 1, y1: 2, x2: 6, y2: 2, frontColor: '#ff0000', backColor: '#0000ff' },
      { id: 'up', x1: 3, y1: 4, x2: 3, y2: 1, frontColor: '#ff0000', backColor: '#0000ff' },
      { id: 'slant', x1: 1, y1: 1, x2: 5, y2: 4, frontColor: '#ff0000', backColor: '#0000ff' },
      { id: 'backwards', x1: 8, y1: 5, x2: 2, y2: 3, frontColor: '#ff0000', backColor: '#0000ff' },
    ].map((wall) => ({ ...wall, thickness: 0.1, doors: [], windows: [], pictures: [] }))
    const room = plain({ interiorWalls: walls })
    AXES.forEach((axis) => expect(mirrorProblems([room], [flipRoomContent(room, axis)], reflection(axis, middleOf(room, axis))), axis).toEqual([]))
    // (and the check can tell: leaving the two paints where they were is a wrong flip)
    const unswapped = { ...room, interiorWalls: flipRoomContent(room, 'x').interiorWalls.map((wall, i) => ({ ...wall, frontColor: walls[i].frontColor, backColor: walls[i].backColor })) }
    expect(mirrorProblems([room], [unswapped], reflection('x', middleOf(room, 'x'))).length).toBeGreaterThan(0)
  })

  it('swaps a wall that has only a front paint into one with only a back paint, and the other way round', () => {
    const onlyFront = flipRoomContent(plain({ interiorWalls: [{ ...upright, backColor: undefined }].map(({ backColor, ...rest }) => rest) }), 'y').interiorWalls[0] // eslint-disable-line no-unused-vars
    expect(onlyFront).not.toHaveProperty('frontColor')
    expect(onlyFront.backColor).toBe('#ff0000')
    const { frontColor, ...rest } = upright // eslint-disable-line no-unused-vars
    const onlyBack = flipRoomContent(plain({ interiorWalls: [rest] }), 'x').interiorWalls[0]
    expect(onlyBack).not.toHaveProperty('backColor')
    expect(onlyBack.frontColor).toBe('#0000ff')
  })

  it('leaves the one colour of an older wall as it is: it stands for both sides', () => {
    const old = { id: 'w', x1: 3, y1: 0.5, x2: 3, y2: 3, thickness: 0.1, color: '#aabbcc', doors: [], windows: [], pictures: [] }
    AXES.forEach((axis) => {
      const flipped = flipRoomContent(plain({ interiorWalls: [old] }), axis).interiorWalls[0]
      expect(flipped.color).toBe('#aabbcc')
      expect(flipped).not.toHaveProperty('frontColor')
      expect(flipped).not.toHaveProperty('backColor')
    })
  })

  it('gives back the same wall, field for field and in the same order, when flipped twice', () => {
    AXES.forEach((axis) => {
      const room = plain({ interiorWalls: [upright, { ...upright, id: 'v', frontColor: '#00ff00', backColor: undefined }].map((w) => Object.fromEntries(Object.entries(w).filter(([, v]) => v !== undefined))) })
      const twice = flipRoomContent(flipRoomContent(room, axis), axis)
      expect(JSON.stringify(twice)).toBe(JSON.stringify(room))
    })
  })

  it('is valid for sanitizeRooms, which keeps every paint', () => {
    const room = richRect({ level: undefined })
    AXES.forEach((axis) => {
      const flipped = flipRoomContent(room, axis)
      expect(sanitizeRooms([flipped])).toEqual([flipped])
    })
  })
})

describe('flipRoomContent: furniture', () => {
  const piece = (id, x, y, rotation, extra = {}) => ({ id, type: 'sofa', label: 'Sofa', x, y, width: 2, depth: 0.9, height: 0.8, color: '#c77dff', rotation, ...extra })
  const room = plain({ furniture: [piece('a', 1, 0.5, 0), piece('b', 6, 2, 90), piece('c', 3, 4, 22.5), piece('d', 4, 1, 135), piece('e', 0.5, 3, 270), piece('f', 5, 5, 180)] })

  it('puts a piece where a mirror would, as wide and deep as it was', () => {
    const flipped = flipRoomContent(room, 'x')
    expect(flipped.furniture.map((p) => [p.x, p.y, p.width, p.depth])).toEqual([[7, 0.5, 2, 0.9], [2, 2, 2, 0.9], [5, 4, 2, 0.9], [4, 1, 2, 0.9], [7.5, 3, 2, 0.9], [3, 5, 2, 0.9]])
    const down = flipRoomContent(room, 'y')
    expect(down.furniture.map((p) => [p.x, p.y])).toEqual([[1, 4.6], [6, 3.1], [3, 1.1], [4, 4.1], [0.5, 2.1], [5, 0.1]])
  })

  it('turns a piece by -r when flipping left to right and by 180 - r when flipping top to bottom, so it faces the way a mirror shows', () => {
    expect(flipRoomContent(room, 'x').furniture.map((p) => p.rotation)).toEqual([0, 270, 337.5, 225, 90, 180])
    expect(flipRoomContent(room, 'y').furniture.map((p) => p.rotation)).toEqual([180, 90, 157.5, 45, 270, 0])
  })

  it('does not mirror the pieces\' own drawings: a piece keeps its type, label, size and colour', () => {
    const flipped = flipRoomContent(room, 'x')
    flipped.furniture.forEach((p, i) => expect({ ...p, x: 0, y: 0, rotation: 0 }).toEqual({ ...room.furniture[i], x: 0, y: 0, rotation: 0 }))
  })

  it('keeps a piece standing outside the room outside it, at the same distance from the mirrored side', () => {
    const outside = plain({ furniture: [piece('car', 11, 1, 0, { type: 'car', width: 4.4, depth: 1.8 }), piece('tree', -4, -3, 0)] })
    const flipped = flipRoomContent(outside, 'x')
    expect(flipped.furniture[0].x).toBeCloseTo(10 - 11 - 4.4, 9) // 1 m to the right of the room became 1 m to the left of it
    expect(flipped.furniture[1].x).toBeCloseTo(10 + 4 - 2, 9)
    expect(flipRoomContent(outside, 'y').furniture[1].y).toBeCloseTo(6 + 3 - 0.9, 9)
  })

  it('writes a turn for a piece that had none only when it has to', () => {
    const none = plain({ furniture: [{ id: 'f', type: 'chair', label: 'Chair', x: 1, y: 1, width: 1, depth: 1, height: 1, color: '#ffffff' }] })
    expect(flipRoomContent(none, 'x').furniture[0]).not.toHaveProperty('rotation')
    expect(flipRoomContent(none, 'y').furniture[0].rotation).toBe(180)
  })
})

describe('flipRoomContent: stairs', () => {
  const stair = (extra) => ({ id: 's', x: 2, y: 1, width: 1, length: 3, direction: 'n', ...extra })
  const flipped = (s, axis) => flipRoomContent(plain({ stairs: [s] }), axis).stairs[0]

  it('turns the way a straight flight climbs only across the mirror: left and right trade places when flipping left to right, up and down when flipping top to bottom', () => {
    expect(flipped(stair({ direction: 'e' }), 'x').direction).toBe('w')
    expect(flipped(stair({ direction: 'w' }), 'x').direction).toBe('e')
    expect(flipped(stair({ direction: 'n' }), 'x').direction).toBe('n')
    expect(flipped(stair({ direction: 's' }), 'x').direction).toBe('s')
    expect(flipped(stair({ direction: 'n' }), 'y').direction).toBe('s')
    expect(flipped(stair({ direction: 's' }), 'y').direction).toBe('n')
    expect(flipped(stair({ direction: 'e' }), 'y').direction).toBe('e')
    expect(flipped(stair({ direction: 'w' }), 'y').direction).toBe('w')
  })

  it('gives each shape its other hand: the L, the U, the spiral and the two with winders', () => {
    const turns = {
      left: 'right',
      right: 'left',
      'u-left': 'u-right',
      'u-right': 'u-left',
      'spiral-left': 'spiral-right',
      'spiral-right': 'spiral-left',
      'winder-left': 'winder-right',
      'winder-right': 'winder-left',
      'half-winder-left': 'half-winder-right',
      'half-winder-right': 'half-winder-left',
    }
    Object.entries(turns).forEach(([turn, other]) => {
      AXES.forEach((axis) => expect(flipped(stair({ turn }), axis).turn).toBe(other))
    })
    expect(flipped(stair({}), 'x')).not.toHaveProperty('turn')
  })

  it('moves the footprint to the mirrored place, as big as it was', () => {
    const straight = flipped(stair({ x: 2, y: 1 }), 'x') // 1 m across: 2 to 3 in a 10 m room becomes 7 to 8
    expect([straight.x, straight.y, straight.width, straight.length]).toEqual([7, 1, 1, 3])
    const spiral = flipped(stair({ x: 1, y: 2, turn: 'spiral-right', width: 1 }), 'y') // 2.3 m across, in a 6 m room
    expect(spiral.y).toBeCloseTo(6 - 2 - 2.3, 9)
    const l = flipped(stair({ turn: 'left', x: 0.5, y: 0.5, length: 2, width: 1, direction: 'e' }), 'x') // 3 x 3
    expect(l.x).toBeCloseTo(6.5, 9)
  })

  it('moves a stair that stands outside the room to the mirrored place outside it', () => {
    expect(flipped(stair({ x: -4, y: 1 }), 'x').x).toBe(10 + 4 - 1)
    expect(flipped(stair({ x: 11, y: 1 }), 'x').x).toBe(10 - 11 - 1)
  })
})

describe('flipRoomContent: a four-sided room\'s corners', () => {
  const quad = plain({ shape: 'quad', corners: { tl: { x: 1, y: 0 }, tr: { x: 10, y: 0.5 }, br: { x: 9, y: 6 }, bl: { x: 0, y: 5 } } })

  it('swaps the corners left to right: top left becomes top right', () => {
    expect(flipRoomContent(quad, 'x').corners).toEqual({ tl: { x: 0, y: 0.5 }, tr: { x: 9, y: 0 }, br: { x: 10, y: 5 }, bl: { x: 1, y: 6 } })
  })

  it('swaps the corners top to bottom: top left becomes bottom left', () => {
    expect(flipRoomContent(quad, 'y').corners).toEqual({ tl: { x: 0, y: 1 }, tr: { x: 9, y: 0 }, br: { x: 10, y: 5.5 }, bl: { x: 1, y: 6 } })
  })

  it('keeps the four keys in the order tl, tr, br, bl', () => {
    AXES.forEach((axis) => expect(Object.keys(flipRoomContent(quad, axis).corners)).toEqual(['tl', 'tr', 'br', 'bl']))
  })

  it('leaves a four-sided room with no corners written down with none', () => {
    const none = plain({ shape: 'quad' })
    expect(flipRoomContent(none, 'x')).not.toHaveProperty('corners')
  })
})

describe('flipRoomContent: columns, beams and what is valid afterwards', () => {
  it('moves a column and a beam to the mirrored place', () => {
    const room = plain({ columns: [{ id: 'c', x: 2, y: 1.5, size: 0.45, round: true }], beams: [{ id: 'b', x1: 1, y1: 1, x2: 4, y2: 5, width: 0.23, depth: 0.3 }] })
    const across = flipRoomContent(room, 'x')
    expect(across.columns).toEqual([{ id: 'c', x: 8, y: 1.5, size: 0.45, round: true }])
    expect(across.beams).toEqual([{ id: 'b', x1: 9, y1: 1, x2: 6, y2: 5, width: 0.23, depth: 0.3 }])
    const down = flipRoomContent(room, 'y')
    expect(down.columns[0].y).toBe(4.5)
    expect(down.beams[0]).toMatchObject({ y1: 5, y2: 1, x1: 1, x2: 4 })
  })

  it('gives rooms that sanitizeRooms would keep exactly as they are', () => {
    ;[richRect(), richQuad(), turned(richRect(), 30), stairRoom()].forEach((room) => AXES.forEach((axis) => expect(sanitizeRooms([flipRoomContent(room, axis)])).toEqual([flipRoomContent(room, axis)])))
  })

  it('writes plain numbers: never -0, never more than a billionth of a metre', () => {
    const text = JSON.stringify(flipRoomContent(richRect(), 'x'))
    expect(text).not.toMatch(/-0[,}\]]/)
    expect(tidy(-1e-12)).toBe(0)
    expect(Object.is(tidy(-1e-12), 0)).toBe(true)
    expect(turnedTo(-90)).toBe(270)
    expect(turnedTo(0)).toBe(0)
    expect(turnedTo(360)).toBe(0)
  })
})
