import { describe, expect, it } from 'vitest'
import { sanitizeRooms } from './sanitizeRooms'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { twoRoomState } from '../test/fixtureRooms'

const PIXEL = 'data:image/png;base64,iVBORw0KGgo='
const bare = (overrides = {}) => ({ id: 'r1', name: 'Room', x: 0, y: 0, width: 4, height: 3, ...overrides })

describe('sanitizeRooms', () => {
  it('leaves the built-in layout exactly as it is', () => {
    expect(sanitizeRooms(INITIAL_ROOMS)).toEqual(INITIAL_ROOMS)
  })

  it('leaves the two-room fixture exactly as it is', () => {
    const { rooms } = twoRoomState()
    expect(sanitizeRooms(rooms)).toEqual(rooms)
  })

  it('keeps a lock (only ever `true`), and drops anything else that was put in its place', () => {
    expect(sanitizeRooms([bare({ locked: true })])[0].locked).toBe(true)
    ;[false, 'yes', 1, null, {}].forEach((locked) => expect('locked' in sanitizeRooms([bare({ locked })])[0]).toBe(false))
    expect('locked' in sanitizeRooms([bare()])[0]).toBe(false)
  })

  it('rejects anything that is not a list', () => {
    expect(sanitizeRooms(null)).toBeNull()
    expect(sanitizeRooms({ rooms: [] })).toBeNull()
    expect(sanitizeRooms('rooms')).toBeNull()
  })

  it('drops entries that are not rooms', () => {
    expect(sanitizeRooms([null, 5, 'x', bare()])).toHaveLength(1)
  })

  it('fills in the lists a room needs so nothing downstream hits undefined', () => {
    const [room] = sanitizeRooms([bare()])
    expect(room).toMatchObject({ doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [] })
    expect(room.walls).toEqual({ top: true, bottom: true, left: true, right: true })
  })

  it('replaces sizes that are missing, not numbers, or absurd', () => {
    const [room] = sanitizeRooms([bare({ width: 'wide', height: NaN, x: Infinity })])
    expect(room.width).toBe(4)
    expect(room.height).toBe(4)
    expect(room.x).toBe(0)
    expect(sanitizeRooms([bare({ width: 1e9, height: -3 })])[0]).toMatchObject({ width: 500, height: 0.5 })
  })

  it('keeps door and window offsets within the wall', () => {
    const [room] = sanitizeRooms([bare({ doors: [{ id: 'd', wall: 'top', offset: 7, width: 0.9 }], windows: [{ id: 'w', wall: 'nowhere', offset: -2 }] })])
    expect(room.doors[0].offset).toBe(1)
    expect(room.windows[0]).toMatchObject({ offset: 0, wall: 'top' })
    expect(room.windows[0].width).toBeGreaterThan(0)
  })

  it('keeps a door or window\'s kind and a window\'s sill, and drops what is not a kind we have or a number', () => {
    const [room] = sanitizeRooms([
      bare({
        doors: [{ id: 'a', wall: 'top', offset: 0.5, width: 1, preset: 'main' }, { id: 'b', wall: 'top', offset: 0.5, width: 1, preset: 'castle-gate' }, { id: 'c', wall: 'top', offset: 0.5, width: 1, preset: 'sliding' }],
        windows: [
          { id: 'w1', wall: 'top', offset: 0.5, width: 1.5, height: 2.1, preset: 'french', sill: 0 },
          { id: 'w2', wall: 'top', offset: 0.5, width: 1, height: 1, sill: 'high', preset: 7 },
          { id: 'w3', wall: 'top', offset: 0.5, width: 1, height: 1, sill: -4 },
          { id: 'w4', wall: 'top', offset: 0.5, width: 1, height: 1, sill: 1e9 },
        ],
      }),
    ])
    expect(room.doors.map((d) => d.preset)).toEqual(['main', undefined, undefined])
    expect(room.windows[0]).toMatchObject({ preset: 'french', sill: 0 })
    expect(room.windows[1].preset).toBeUndefined()
    expect(room.windows[1].sill).toBeUndefined() // not a number: the usual sill applies
    expect(room.windows[2].sill).toBe(0)
    expect(room.windows[3].sill).toBe(500)
  })

  it('leaves a design saved before kinds and sills as it was', () => {
    const [room] = sanitizeRooms([bare({ doors: [{ id: 'd', wall: 'top', offset: 0.5, width: 0.9 }], windows: [{ id: 'w', wall: 'top', offset: 0.5, width: 1.2, height: 1.2 }] })])
    expect(room.doors[0]).toEqual({ id: 'd', wall: 'top', offset: 0.5, width: 0.9 })
    expect(room.windows[0]).toEqual({ id: 'w', wall: 'top', offset: 0.5, width: 1.2, height: 1.2 })
  })

  it('only keeps pictures embedded in the design, not web addresses', () => {
    const [room] = sanitizeRooms([
      bare({
        pictures: [
          { id: 'a', wall: 'top', src: PIXEL, offset: 0.5, width: 0.6, height: 0.4, bottom: 1 },
          { id: 'b', wall: 'top', src: 'https://tracker.example/pixel.png' },
          { id: 'c', wall: 'top', src: 'javascript:alert(1)' },
        ],
        interiorWalls: [{ id: 'iw', x1: 0, y1: 0, x2: 2, y2: 0, pictures: [{ id: 'd', src: 'http://x/y.png' }] }],
      }),
    ])
    expect(room.pictures.map((p) => p.id)).toEqual(['a'])
    expect(room.interiorWalls[0].pictures).toEqual([])
  })

  it('swaps invalid colours for defaults and trims long names', () => {
    const [room] = sanitizeRooms([bare({ wallColor: 'url(javascript:x)', floorColor: '#abc', name: 'x'.repeat(500) })])
    expect(room.wallColor).toBe('#ffffff')
    expect(room.floorColor).toBe('#abc')
    expect(room.name).toHaveLength(80)
  })

  it('keeps a known floor finish and replaces an unknown one with plain', () => {
    expect(sanitizeRooms([bare({ floorMaterial: 'wood' })])[0].floorMaterial).toBe('wood')
    expect(sanitizeRooms([bare({ floorMaterial: 'lava' })])[0].floorMaterial).toBe('plain')
    expect('floorMaterial' in sanitizeRooms([bare()])[0]).toBe(false) // old designs stay as they were
  })

  it('keeps the four outdoor floors (concrete, flagstone, gravel, lawn) and replaces a look-alike with plain', () => {
    ;['concrete', 'flagstone', 'gravel', 'grass'].forEach((key) => expect(sanitizeRooms([bare({ floorMaterial: key })])[0].floorMaterial).toBe(key))
    ;['Grass', 'lawn', 'concrete ', '__proto__'].forEach((key) => expect(sanitizeRooms([bare({ floorMaterial: key })])[0].floorMaterial).toBe('plain'))
  })

  it('keeps a valid outside wall colour and drops an invalid one', () => {
    expect(sanitizeRooms([bare({ exteriorColor: '#336699' })])[0].exteriorColor).toBe('#336699')
    expect('exteriorColor' in sanitizeRooms([bare({ exteriorColor: 'red; background:url(x)' })])[0]).toBe(false)
    expect('exteriorColor' in sanitizeRooms([bare()])[0]).toBe(false)
  })

  it('keeps a whole-number floor and drops anything else, putting the room on the ground floor', () => {
    expect(sanitizeRooms([bare({ level: 2 })])[0].level).toBe(2)
    ;[-1, 1.5, 'up', 99, null].forEach((level) => expect('level' in sanitizeRooms([bare({ level })])[0]).toBe(false))
    expect('level' in sanitizeRooms([bare()])[0]).toBe(false)
  })

  it('keeps stairs, repairing sizes and positions, and drops stairs that are not objects', () => {
    const [room] = sanitizeRooms([bare({ stairs: [{ id: 's1', x: 1, y: 1, width: 1, length: 4, direction: 'e' }, 'junk', { id: 's2', x: 'far', width: 99, length: -1, direction: 'up' }] })])
    expect(room.stairs).toHaveLength(2)
    expect(room.stairs[0]).toMatchObject({ id: 's1', direction: 'e' })
    expect(room.stairs[1].direction).toBe('n')
    expect(room.stairs[1].width).toBeLessThanOrEqual(3)
    expect(Number.isFinite(room.stairs[1].x)).toBe(true)
    expect('stairs' in sanitizeRooms([bare()])[0]).toBe(false)
  })

  it('keeps a stair that stands outside its room where it is, and brings an absurd position back to the limit', () => {
    const [room] = sanitizeRooms([bare({ stairs: [{ id: 's1', x: -2.5, y: 9, width: 1, length: 4, direction: 'n' }, { id: 's2', x: 1e6, y: 1, width: 1, length: 4, direction: 'n' }] })])
    expect(room.stairs[0]).toMatchObject({ x: -2.5, y: 9 })
    expect(room.stairs[1].x).toBeLessThan(100)
  })

  it('keeps a stair that turns, and drops a turn it does not know', () => {
    const [room] = sanitizeRooms([bare({ stairs: [{ id: 's1', x: 0, y: 0, width: 1, length: 2.4, direction: 'n', turn: 'left' }, { id: 's2', x: 0, y: 0, width: 1, length: 4, direction: 'n', turn: 'around' }] })])
    expect(room.stairs[0].turn).toBe('left')
    expect('turn' in room.stairs[1]).toBe(false)
  })

  it('keeps a door that opens the other way, and drops anything else in that place', () => {
    const [room] = sanitizeRooms([bare({ doors: [{ id: 'a', wall: 'top', offset: 0.5, width: 0.9, flip: true }, { id: 'b', wall: 'top', offset: 0.5, width: 0.9, flip: 'yes' }, { id: 'c', wall: 'top', offset: 0.5, width: 0.9, flip: false }] })])
    expect(room.doors[0].flip).toBe(true)
    expect('flip' in room.doors[1]).toBe(false)
    expect('flip' in room.doors[2]).toBe(false)
  })

  it('loads a piece of furniture of any kind, the new catalogue ones and kinds this version has never heard of, as it was saved', () => {
    const furniture = ['pooja-unit', 'curtain', 'ceiling-fan', 'split-ac', 'geyser', 'washing-machine', 'chimney', 'a-kind-from-the-future'].map((type, i) => ({
      id: `f${i}`, type, label: type, x: 0.5, y: 0.5, width: 1, depth: 0.5, height: 1.2, color: '#abcdef', rotation: 0,
    }))
    expect(sanitizeRooms([bare({ furniture })])[0].furniture).toEqual(furniture)
  })

  it('still mends the size of a catalogue piece that was damaged', () => {
    const [room] = sanitizeRooms([bare({ furniture: [{ id: 'f', type: 'ceiling-fan', label: 'Ceiling fan', x: 1, y: 1, width: 'wide', depth: NaN, height: -3, color: '#fff', rotation: 0 }] })])
    expect(room.furniture[0]).toMatchObject({ type: 'ceiling-fan', width: 1, depth: 1, height: 0.01 })
  })

  it('caps how many rooms load', () => {
    const many = Array.from({ length: 300 }, (_, i) => bare({ id: i }))
    expect(sanitizeRooms(many)).toHaveLength(200)
  })

  it('keeps a custom item with the name it was given, and a car standing far outside its room, as saved', () => {
    const furniture = [
      { id: 'c1', type: 'custom', label: 'Our sofa', x: 0.5, y: 0.5, width: 2.1, depth: 0.95, height: 0.85, color: '#b8c0cc', rotation: 90 },
      { id: 'c2', type: 'car', label: 'Car', x: -3, y: 9.5, width: 4.4, depth: 1.8, height: 1.5, color: '#6c8ead', rotation: 0 },
    ]
    expect(sanitizeRooms([bare({ furniture })])[0].furniture).toEqual(furniture)
  })

  it('mends the name, the kind and the colour of a piece of furniture that has none or a damaged one, and keeps a name to its length', () => {
    const [room] = sanitizeRooms([
      bare({
        furniture: [
          { id: 'a', type: 'custom', label: 42, x: 0, y: 0, width: 1, depth: 1, height: 1, color: 'url(javascript:1)', rotation: 0 },
          { id: 'b', type: { evil: true }, label: 'x'.repeat(500), x: 0, y: 0, width: 1, depth: 1, height: 1, rotation: 0 },
        ],
      }),
    ])
    expect(room.furniture[0]).toMatchObject({ label: 'Furniture', color: '#b8c0cc' })
    expect(room.furniture[1]).toMatchObject({ type: 'item', color: '#b8c0cc' })
    expect(room.furniture[1].label).toHaveLength(80)
  })

})

describe('sanitizeRooms: colours of single walls and the names written for colours', () => {
  it('keeps the colour of a wall that is one, and drops one that is not', () => {
    const [room] = sanitizeRooms([bare({ wallColors: { top: '#aabbcc', left: 'red', right: 5, bottom: null } })])
    expect(room.wallColors).toEqual({ top: '#aabbcc' })
    const wall = { id: 'w', x1: 0, y1: 0, x2: 2, y2: 0 }
    const [kept, dropped] = sanitizeRooms([bare({ interiorWalls: [{ ...wall, color: '#112233' }, { ...wall, id: 'x', color: 'javascript:1' }] })])[0].interiorWalls
    expect(kept.color).toBe('#112233')
    expect('color' in dropped).toBe(false)
  })

  it('keeps the colour of an outside face and of the back of a wall inside a room, and drops one that is not a colour', () => {
    const [room] = sanitizeRooms([bare({ outsideColors: { top: '#aabbcc', left: 'red', right: 5 } })])
    expect(room.outsideColors).toEqual({ top: '#aabbcc' })
    expect('outsideColors' in sanitizeRooms([bare({ outsideColors: { top: 'red' } })])[0]).toBe(false) // (none left: nothing is written)
    expect('outsideColors' in sanitizeRooms([bare()])[0]).toBe(false)
    const wall = { id: 'w', x1: 0, y1: 0, x2: 2, y2: 0 }
    const [kept, dropped] = sanitizeRooms([bare({ interiorWalls: [{ ...wall, frontColor: '#112233', backColor: '#445566' }, { ...wall, id: 'x', frontColor: 'red', backColor: 'javascript:1' }] })])[0].interiorWalls
    expect([kept.frontColor, kept.backColor]).toEqual(['#112233', '#445566'])
    expect(['frontColor' in dropped, 'backColor' in dropped]).toEqual([false, false])
  })

  it('keeps the names and codes written for real colours, tidied, and drops the rest', () => {
    const [room] = sanitizeRooms([bare({ colourNames: { '#D8C3A0': { name: '  Warm   beige ', code: 'AP 7841' }, '#abc': { code: 'X1' }, nope: { name: 'x' }, '#112233': { name: '' }, '#445566': 'text', '#778899': { name: 'a'.repeat(90) } } })])
    expect(room.colourNames).toEqual({ '#d8c3a0': { name: 'Warm beige', code: 'AP 7841' }, '#aabbcc': { code: 'X1' }, '#778899': { name: 'a'.repeat(40) } })
  })

  it('leaves a plan with no names exactly as it was, and drops a list that is not one', () => {
    expect('colourNames' in sanitizeRooms([bare()])[0]).toBe(false)
    ;[null, 5, 'x', [1], {}].forEach((colourNames) => expect('colourNames' in sanitizeRooms([bare({ colourNames })])[0]).toBe(false))
  })
})

describe('sanitizeRooms: wall finishes', () => {
  it('keeps the finish of a room\'s inside and outside walls when it is one we have', () => {
    const [room] = sanitizeRooms([bare({ wallFinish: 'brick', outerFinish: 'tiles' })])
    expect(room).toMatchObject({ wallFinish: 'brick', outerFinish: 'tiles' })
  })

  it('keeps the four worn finishes (lap siding, weathered plaster, roughcast, bare concrete) on either side', () => {
    ;['siding', 'weathered', 'roughcast', 'concrete'].forEach((key) => {
      const [room] = sanitizeRooms([bare({ wallFinish: key, outerFinish: key })])
      expect(room).toMatchObject({ wallFinish: key, outerFinish: key })
    })
  })

  it('leaves out a finish that is not one we have (a made-up name, plain, another kind of value), so the walls are plain paint', () => {
    ;['marble-slab', 'plain', 'Brick', '', 5, null, true, {}, ['brick'], 'grass', 'Siding'].forEach((value) => {
      const [room] = sanitizeRooms([bare({ wallFinish: value, outerFinish: value })])
      expect('wallFinish' in room).toBe(false)
      expect('outerFinish' in room).toBe(false)
    })
  })

  it('keeps one side\'s finish when the other side\'s is bad, and writes nothing for a room that has none', () => {
    const [room] = sanitizeRooms([bare({ wallFinish: 'stone', outerFinish: 'gold' })])
    expect(room.wallFinish).toBe('stone')
    expect('outerFinish' in room).toBe(false)
    const [plain] = sanitizeRooms([bare()])
    expect('wallFinish' in plain).toBe(false)
    expect('outerFinish' in plain).toBe(false)
  })
})

describe('sanitizeRooms: paint finishes', () => {
  it('keeps the paint finish of a room\'s inside and outside walls when it is one we have', () => {
    ;['satin', 'gloss', 'metallic', 'velvet', 'sand', 'peel', 'stipple'].forEach((key) => {
      const [room] = sanitizeRooms([bare({ wallPaint: key, outerPaint: key })])
      expect(room).toMatchObject({ wallPaint: key, outerPaint: key })
    })
  })

  it('leaves out a finish that is not one we have (matt, a wall finish, a made-up name, another kind of value), so the paint is matt', () => {
    ;['matt', 'plain', 'brick', 'chrome', 'Gloss', '', 5, null, true, {}, ['gloss']].forEach((value) => {
      const [room] = sanitizeRooms([bare({ wallPaint: value, outerPaint: value })])
      expect('wallPaint' in room).toBe(false)
      expect('outerPaint' in room).toBe(false)
    })
  })

  it('keeps one side\'s finish when the other side\'s is bad, and writes nothing for a room that has none', () => {
    const [room] = sanitizeRooms([bare({ wallPaint: 'sand', outerPaint: 'chrome' })])
    expect(room.wallPaint).toBe('sand')
    expect('outerPaint' in room).toBe(false)
    const [plain] = sanitizeRooms([bare()])
    expect('wallPaint' in plain).toBe(false)
    expect('outerPaint' in plain).toBe(false)
  })

  it('does not take a paint finish for a wall finish, or the other way round', () => {
    const [room] = sanitizeRooms([bare({ wallFinish: 'gloss', outerFinish: 'gloss', wallPaint: 'brick', outerPaint: 'brick' })])
    ;['wallFinish', 'outerFinish', 'wallPaint', 'outerPaint'].forEach((key) => expect(key in room).toBe(false))
  })
})
