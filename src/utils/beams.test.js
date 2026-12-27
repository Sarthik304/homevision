import { describe, expect, it } from 'vitest'
import { WALL_HEIGHT } from '../constants/levels'
import {
  BEAM_PRESETS,
  DEFAULT_BEAM_DEPTH,
  DEFAULT_BEAM_WIDTH,
  MAX_BEAMS,
  MIN_BEAM_LENGTH,
  beamCorners,
  beamDepth,
  beamDetail,
  beamLength,
  beamSectionText,
  beamSpan,
  beamText,
  beamWidth,
  cleanBeamDepth,
  cleanBeamWidth,
  cleanBeams,
  copyOfBeam,
  freeBeamSpot,
  holdBeam,
  holdBeams,
  isBeamPreset,
  newBeam,
  patchedBeam,
  structuralNotes,
  structureCounts,
  tooShortBeamText,
} from './structure'
import { sanitizeRooms } from './sanitizeRooms'
import { INITIAL_ROOMS } from '../constants/initialLayout'

const frame = { width: 6, height: 4 }
const beam = (fields = {}) => ({ id: 'b1', x1: 0, y1: 2, x2: 6, y2: 2, width: 0.23, depth: 0.3, ...fields })
const room = (fields = {}) => ({
  id: 'r1', name: 'Hall', x: 0, y: 0, width: 6, height: 4, shape: 'rect', rotation: 0, walls: { top: true, bottom: true, left: true, right: true }, wallColor: '#ffffff', floorColor: '#d4c5a9',
  wallColors: {}, doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], ...fields,
})

describe('beam sizes', () => {
  it('keeps a width and a depth to the centimetre between the smallest and the biggest, and has none for anything else', () => {
    expect(cleanBeamWidth(0.234)).toBe(0.23)
    expect(cleanBeamWidth(0.01)).toBe(0.1)
    expect(cleanBeamWidth(5)).toBe(0.6)
    expect(cleanBeamDepth(0.456)).toBe(0.46)
    expect(cleanBeamDepth(9)).toBe(1)
    ;['wide', NaN, Infinity, null, undefined].forEach((value) => {
      expect(cleanBeamWidth(value)).toBeNull()
      expect(cleanBeamDepth(value)).toBeNull()
    })
  })

  it('is the usual 23 x 30 cm unless the beam says otherwise', () => {
    expect(beamWidth({})).toBe(DEFAULT_BEAM_WIDTH)
    expect(beamDepth({})).toBe(DEFAULT_BEAM_DEPTH)
    expect(beamWidth({ width: 0.3 })).toBe(0.3)
    expect(beamDepth({ depth: 'deep' })).toBe(DEFAULT_BEAM_DEPTH)
  })

  it('offers 23 x 30 and 23 x 45 cm first, and knows which one a beam is', () => {
    expect(BEAM_PRESETS.slice(0, 2).map((p) => [p.width, p.depth])).toEqual([[0.23, 0.3], [0.23, 0.45]])
    expect(isBeamPreset(beam(), BEAM_PRESETS[0])).toBe(true)
    expect(isBeamPreset(beam({ depth: 0.45 }), BEAM_PRESETS[0])).toBe(false)
    expect(isBeamPreset(beam({ depth: 0.45 }), BEAM_PRESETS[1])).toBe(true)
  })

  it('writes the section width first, in the plan unit: centimetres for metres, whole and half inches otherwise', () => {
    expect(beamSectionText(0.23, 0.3, 'm')).toBe('23 × 30 cm')
    expect(beamSectionText(0.23, 0.45, 'ft')).toBe('9 × 18 in') // (a section a button offers is written as its button is)
    expect(beamSectionText(0.23, 0.46, 'ft')).toBe('9 × 18 in')
    expect(beamSectionText(0.25, 0.4, 'ft')).toBe('10 × 15.5 in') // (one that is not: to the nearest half inch)
    expect(beamSectionText(0.3048, 0.6096, 'in')).toBe('12 × 24 in')
  })
})

describe('where a beam is', () => {
  it('measures its length end to end, slanted ones too', () => {
    expect(beamLength(beam())).toBe(6)
    expect(beamLength(beam({ x1: 1, y1: 1, x2: 4, y2: 5 }))).toBe(5)
  })

  it('is a band as wide as the beam, along the line between its ends', () => {
    const corners = beamCorners(beam({ x1: 1, y1: 2, x2: 5, y2: 2, width: 0.4 }))
    expect(corners.map((c) => [c.x, c.y])).toEqual([[1, 2.2], [5, 2.2], [5, 1.8], [1, 1.8]])
    const slanted = beamCorners(beam({ x1: 0, y1: 0, x2: 3, y2: 4, width: 0.2 }))
    const side = Math.hypot(slanted[0].x - slanted[3].x, slanted[0].y - slanted[3].y)
    expect(side).toBeCloseTo(0.2, 9)
    expect(Math.hypot(slanted[1].x - slanted[0].x, slanted[1].y - slanted[0].y)).toBeCloseTo(5, 9)
  })

  it('hangs from the ceiling by its depth, and the wall cut takes the top off it, and takes all of it when the cut is lower than its underside', () => {
    expect(beamSpan(beam({ depth: 0.45 }))).toEqual({ bottom: WALL_HEIGHT - 0.45, top: WALL_HEIGHT })
    expect(beamSpan(beam(), 2.8)).toEqual({ bottom: WALL_HEIGHT - 0.3, top: 2.8 })
    expect(beamSpan(beam(), 1.5)).toBeNull()
    expect(beamSpan(beam(), WALL_HEIGHT - 0.3)).toBeNull()
    expect(beamSpan(beam(), null)).toEqual({ bottom: WALL_HEIGHT - 0.3, top: WALL_HEIGHT })
  })
})

describe('keeping a beam inside its room', () => {
  it('puts each end inside the room, to the millimetre, and leaves the section alone', () => {
    expect(holdBeam(frame, beam({ x1: -2, y1: 9, x2: 7.0004, y2: 1.2346, width: 0.4 }))).toMatchObject({ x1: 0, y1: 4, x2: 6, y2: 1.235, width: 0.4 })
  })

  it('slides a beam along when its room is made smaller, so it keeps its length, and gives back the same list when nothing had to move', () => {
    const list = [beam({ x1: 1, y1: 3, x2: 5, y2: 3 })]
    expect(holdBeams({ ...frame, beams: list })).toBe(list)
    const [moved] = holdBeams({ width: 4.5, height: 2, beams: list })
    expect(moved).toMatchObject({ x1: 0.5, x2: 4.5, y1: 2, y2: 2 })
    expect(beamLength(moved)).toBe(4)
  })

  it('shortens a beam longer than the room, and takes out one left shorter than a beam can be', () => {
    const [shorter] = holdBeams({ width: 3, height: 4, beams: [beam({ x1: 0, x2: 6 })] })
    expect(shorter).toMatchObject({ x1: 0, x2: 3 })
    expect(holdBeams({ width: 0.2, height: 4, beams: [beam({ x1: 0, x2: 6 })] })).toEqual([])
  })

  it('has nothing to say about a room without beams', () => {
    expect(holdBeams({ ...frame })).toBeUndefined()
    expect(holdBeams({ ...frame, beams: [] })).toEqual([])
  })
})

describe('cleaning the beams of a room read from a file or a link', () => {
  it('keeps real beams, writes the width and depth, and drops anything else in them', () => {
    const [kept] = cleanBeams([{ id: 'b1', x1: 0.5, y1: 1, x2: 5.5, y2: 1, width: 0.3, depth: 0.45, junk: 1 }], frame)
    expect(kept).toEqual({ id: 'b1', x1: 0.5, y1: 1, x2: 5.5, y2: 1, width: 0.3, depth: 0.45 })
  })

  it('has no beams for no list, an empty list or only junk, so nothing is written down', () => {
    ;[undefined, null, 'beams', 7, {}, [], ['x', null, 3], [{ id: 'b', x1: 'a', y1: 0, x2: 1, y2: 1 }]].forEach((list) => expect(cleanBeams(list, frame)).toBeUndefined())
  })

  it('needs all four numbers: it does not guess where a beam is', () => {
    expect(cleanBeams([{ id: 'a', x1: 1, y1: 1, x2: 4 }, { id: 'b', x1: NaN, y1: 1, x2: 4, y2: 1 }, { id: 'c', x1: 1, y1: 1, x2: Infinity, y2: 1 }], frame)).toBeUndefined()
  })

  it('puts the ends of a beam that sticks out of the room inside it', () => {
    const [kept] = cleanBeams([{ id: 'out', x1: -3, y1: 2, x2: 90, y2: 2 }], frame)
    expect(kept).toMatchObject({ x1: 0, x2: 6, y1: 2, y2: 2 })
  })

  it('drops a beam that is too short to be a beam, also when keeping it inside the room made it so', () => {
    expect(cleanBeams([{ id: 'dot', x1: 2, y1: 2, x2: 2.1, y2: 2 }, { id: 'zero', x1: 2, y1: 2, x2: 2, y2: 2 }], frame)).toBeUndefined()
    expect(cleanBeams([{ id: 'out', x1: 40, y1: 2, x2: 50, y2: 2 }], frame)).toBeUndefined()
    expect(cleanBeams([{ id: 'ok', x1: 1, y1: 2, x2: 1 + MIN_BEAM_LENGTH, y2: 2 }], frame)).toHaveLength(1)
  })

  it('puts a sane width and depth on a beam, whatever it says', () => {
    const [kept] = cleanBeams([{ id: 'b', x1: 0, y1: 1, x2: 4, y2: 1, width: -5, depth: 'deep' }], frame)
    expect([kept.width, kept.depth]).toEqual([0.1, DEFAULT_BEAM_DEPTH])
    const [huge] = cleanBeams([{ id: 'b', x1: 0, y1: 1, x2: 4, y2: 1, width: 90, depth: 90 }], frame)
    expect([huge.width, huge.depth]).toEqual([0.6, 1])
  })

  it('keeps no more than the most a room can hold', () => {
    const many = Array.from({ length: 50 }, (_, i) => ({ id: `b${i}`, x1: 0, y1: 0.1 + i * 0.07, x2: 5, y2: 0.1 + i * 0.07 }))
    expect(cleanBeams(many, { width: 6, height: 5 })).toHaveLength(MAX_BEAMS)
  })

  it('gives a beam its own id when two share one or one has none, and drops the same beam written twice (either way round)', () => {
    const kept = cleanBeams(
      [
        { id: 'same', x1: 0, y1: 1, x2: 5, y2: 1 },
        { id: 'same', x1: 0, y1: 2, x2: 5, y2: 2 },
        { x1: 0, y1: 3, x2: 5, y2: 3 },
        { id: 'twice', x1: 0, y1: 1.004, x2: 5, y2: 1 },
        { id: 'turned', x1: 5, y1: 1, x2: 0, y2: 1 },
      ],
      frame
    )
    expect(kept).toHaveLength(3)
    expect(new Set(kept.map((b) => b.id)).size).toBe(3)
    expect(kept[0].id).toBe('same')
  })

  it('keeps two beams that cross, or run side by side', () => {
    expect(cleanBeams([{ id: 'a', x1: 0, y1: 2, x2: 6, y2: 2 }, { id: 'b', x1: 3, y1: 0, x2: 3, y2: 4 }, { id: 'c', x1: 0, y1: 3, x2: 6, y2: 3 }], frame)).toHaveLength(3)
  })
})

describe('when the plan is loaded', () => {
  it('keeps beams through the clean-up, and a room with none has no field', () => {
    const [kept] = sanitizeRooms([room({ beams: [beam()] })])
    expect(kept.beams).toEqual([beam()])
    const [plain] = sanitizeRooms([room()])
    expect('beams' in plain).toBe(false)
    const [empty] = sanitizeRooms([room({ beams: [] })])
    expect('beams' in empty).toBe(false)
    const [junk] = sanitizeRooms([room({ beams: 'beams' })])
    expect('beams' in junk).toBe(false)
  })

  it('keeps beams inside a room that was made smaller in the file, and leaves the sample home and every older plan exactly as it was', () => {
    const [kept] = sanitizeRooms([room({ width: 4, beams: [beam({ x1: 0, x2: 6 })] })])
    expect(kept.beams[0]).toMatchObject({ x1: 0, x2: 4 })
    expect(sanitizeRooms(INITIAL_ROOMS)).toEqual(INITIAL_ROOMS)
    INITIAL_ROOMS.forEach((r) => expect('beams' in r).toBe(false))
  })
})

describe('putting a new beam in a room', () => {
  const lines = (list) => list.map((b) => [b.x1, b.y1, b.x2, b.y2])

  it('goes across the room the long way, wall to wall, a third of the way across (the middle is where the room is named), in the usual section', () => {
    const made = newBeam(room(), {}, 'n')
    expect(made).toEqual({ id: 'n', x1: 0, y1: 1.333, x2: 6, y2: 1.333, width: 0.23, depth: 0.3 })
    expect(newBeam(room({ width: 3, height: 7 }), {}, 'n')).toMatchObject({ x1: 1, y1: 0, x2: 1, y2: 7 }) // (a tall room: along it)
  })

  it('has the section it is given, kept to what a beam can be', () => {
    expect(newBeam(room(), { width: 0.23, depth: 0.45 }, 'n')).toMatchObject({ width: 0.23, depth: 0.45 })
    expect(newBeam(room(), { width: 99, depth: -1 }, 'n')).toMatchObject({ width: 0.6, depth: 0.1 })
  })

  it('goes beside the beams that are already there, not on top of them', () => {
    const first = newBeam(room(), {}, 'a')
    const second = newBeam(room({ beams: [first] }), {}, 'b')
    expect(lines([first])[0]).toEqual([0, 1.333, 6, 1.333])
    expect(second.y1).not.toBe(first.y1)
    expect(Math.abs(second.y1 - first.y1)).toBeGreaterThanOrEqual(0.25)
    expect(second.y1).toBe(second.y2)
    const third = newBeam(room({ beams: [first, second] }), {}, 'c')
    expect([first.y1, second.y1]).not.toContain(third.y1)
  })

  it('falls back to the middle when the room is full of beams', () => {
    const full = Array.from({ length: 12 }, (_, i) => beam({ id: `b${i}`, y1: 0.4 + i * 0.28, y2: 0.4 + i * 0.28 }))
    const made = newBeam(room({ beams: full }), {}, 'late')
    expect(made.x2 - made.x1).toBeGreaterThanOrEqual(MIN_BEAM_LENGTH)
    expect(made.y1).toBe(made.y2)
  })

  it('stays out of the notch of an L-shaped room', () => {
    // (the notch is the top right corner: 3 wide and 2 deep, so the middle line of this 6 x 4 room runs along y = 2, the notch's lower edge)
    const l = room({ shape: 'L', notchWidth: 3, notchHeight: 3 })
    const made = newBeam(l, {}, 'n')
    expect(made.x2 - made.x1).toBeGreaterThanOrEqual(MIN_BEAM_LENGTH)
    // both ends, and the middle, are in the room
    const inside = (x, y) => !(x > 3 && y < 3) || x === 3
    expect(inside(made.x1, made.y1)).toBe(true)
    expect(inside((made.x1 + made.x2) / 2, made.y1)).toBe(true)
    expect(inside(made.x2, made.y2)).toBe(true)
  })

  it('finds a place in a room too small for a beam, rather than none', () => {
    const made = newBeam(room({ width: 0.4, height: 0.4 }), {}, 'tiny')
    expect(Number.isFinite(made.x1 + made.y1 + made.x2 + made.y2)).toBe(true)
  })

  it('freeBeamSpot gives only the ends', () => {
    expect(Object.keys(freeBeamSpot(room())).sort()).toEqual(['x1', 'x2', 'y1', 'y2'])
  })
})

describe('copying a beam', () => {
  it('puts the copy a little way to one side, the same size, with an id of its own', () => {
    const copy = copyOfBeam(room(), beam({ y1: 1, y2: 1 }), 'copy')
    expect(copy).toMatchObject({ id: 'copy', x1: 0, x2: 6, width: 0.23, depth: 0.3 })
    expect(Math.abs(copy.y1 - 1)).toBeCloseTo(0.38, 9)
    expect(copy.y1).toBe(copy.y2)
  })

  it('goes to the other side when the first has no room, and stays inside the room', () => {
    const copy = copyOfBeam(room(), beam({ y1: 4, y2: 4 }), 'copy')
    expect(copy.y1).toBeCloseTo(3.62, 9)
    const slanted = copyOfBeam(room(), beam({ x1: 0, y1: 0, x2: 6, y2: 4 }), 'slant')
    ;[slanted.x1, slanted.x2].forEach((x) => expect(x >= 0 && x <= 6).toBe(true))
    ;[slanted.y1, slanted.y2].forEach((y) => expect(y >= 0 && y <= 4).toBe(true))
  })
})

describe('changing a beam', () => {
  it('puts a typed end in, kept inside the room', () => {
    const next = patchedBeam(room(), beam(), { x2: 99, y1: 1.5 })
    expect(next).toMatchObject({ x1: 0, y1: 1.5, x2: 6, y2: 2 })
  })

  it('keeps the section to what a beam can be, and writes both always', () => {
    const next = patchedBeam(room(), { id: 'b', x1: 0, y1: 1, x2: 4, y2: 1 }, { depth: 0.456 })
    expect([next.width, next.depth]).toEqual([0.23, 0.46])
    expect(patchedBeam(room(), beam(), { width: 0 }).width).toBe(0.1)
  })

  it('gives back the very same beam when the change would leave it too short, so the caller can say why', () => {
    const original = beam()
    expect(patchedBeam(room(), original, { x2: 0.1 })).toBe(original)
    expect(patchedBeam(room(), original, { x1: 6 })).toBe(original)
    expect(tooShortBeamText('m')).toBe('A beam has to be at least 0.3m long. Move its other end first.')
  })
})

describe('writing beams down for the architect', () => {
  const house = () => [room({ beams: [beam(), beam({ id: 'b2', x1: 3, y1: 0, x2: 3, y2: 4, depth: 0.45 })] }), room({ id: 'r2', name: 'Study', x: 6 })]

  it('says the section, the length, that it is under the ceiling, and where it starts and ends', () => {
    expect(beamDetail(beam(), 'm')).toBe('23 × 30 cm (wide × deep), 6.0m long, under the ceiling, starts 0.0m from the left wall and 2.0m from the top wall and ends 6.0m from the left wall and 2.0m from the top wall')
    expect(beamText(beam(), 'm').startsWith('Beam 23 × 30 cm')).toBe(true)
  })

  it('writes the place in the unit the plan is shown in', () => {
    expect(beamDetail(beam({ x1: 0, y1: 0.3048, x2: 3.048, y2: 0.3048, width: 0.3048, depth: 0.6096 }), 'ft')).toBe(
      '12 × 24 in (wide × deep), 10.00ft long, under the ceiling, starts 0.00ft from the left wall and 1.00ft from the top wall and ends 10.00ft from the left wall and 1.00ft from the top wall'
    )
  })

  it('lists the beams with the columns and walls in the structural notes, only for rooms that have any', () => {
    const notes = structuralNotes(house(), 'm')
    expect(notes).toHaveLength(1)
    expect(notes[0].beams.map((b) => b.id)).toEqual(['b1', 'b2'])
    expect(notes[0].beams[1].detail).toContain('23 × 45 cm')
    expect(notes[0].columns).toEqual([])
    expect(structuralNotes([room({ beams: [beam()] })], 'm')).toHaveLength(1) // (a room with only a beam still has notes)
    expect(structuralNotes([room()], 'm')).toEqual([])
  })

  it('counts them', () => {
    expect(structureCounts(house())).toEqual({ columns: 0, beams: 2, walls: 0 })
  })
})
