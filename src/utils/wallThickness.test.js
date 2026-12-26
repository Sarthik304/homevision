import { describe, expect, it } from 'vitest'
import {
  MAX_WALL_THICKNESS,
  MIN_WALL_THICKNESS,
  OUTER_WALL_THICKNESS,
  PARTITION_THICKNESS,
  cleanThickness,
  newPartitionThickness,
  newRoomThickness,
  outerThickness,
  partitionThickness,
  planThickness,
  sameThickness,
  sharedThickness,
  thicknessBoth,
  thicknessPresets,
  thicknessText,
  withPlanThickness,
  withRoomThickness,
} from './wallThickness'

const room = (id, extra = {}) => ({
  id, name: `R${id}`, x: 0, y: 0, width: 4, height: 3, shape: 'rect', rotation: 0,
  walls: { top: true, bottom: true, left: true, right: true }, doors: [], windows: [], pictures: [], interiorWalls: [], furniture: [], ...extra,
})
const partition = (thickness) => ({ id: `p${thickness}`, x1: 1, y1: 1, x2: 3, y2: 1, thickness, doors: [], windows: [], pictures: [] })

describe('how thick a wall is, when nothing was set', () => {
  it('is the usual 9 in outside wall, the same for walls shared with a neighbour, and the usual 4.5 in partition', () => {
    expect(OUTER_WALL_THICKNESS).toBe(0.23)
    expect(PARTITION_THICKNESS).toBe(0.115)
    expect(outerThickness(room(1))).toBe(0.23)
    expect(sharedThickness(room(1))).toBe(0.23)
    expect(partitionThickness({})).toBe(0.115)
  })

  it('follows what the room says, the shared walls following the outside ones until they are set apart', () => {
    expect(outerThickness(room(1, { wallThickness: 0.3 }))).toBe(0.3)
    expect(sharedThickness(room(1, { wallThickness: 0.3 }))).toBe(0.3)
    expect(sharedThickness(room(1, { wallThickness: 0.3, innerWallThickness: 0.1 }))).toBe(0.1)
    expect(outerThickness(room(1, { innerWallThickness: 0.1 }))).toBe(0.23)
  })

  it('ignores a value that is not a number', () => {
    expect(outerThickness(room(1, { wallThickness: 'thick' }))).toBe(0.23)
    expect(sharedThickness(room(1, { innerWallThickness: NaN }))).toBe(0.23)
    expect(cleanThickness('9')).toBeUndefined()
  })
})

describe('keeping a thickness to what can be built', () => {
  it('holds it between the thinnest and the thickest wall', () => {
    expect(cleanThickness(0.01)).toBe(MIN_WALL_THICKNESS)
    expect(cleanThickness(5)).toBe(MAX_WALL_THICKNESS)
    expect(cleanThickness(0.3)).toBe(0.3)
  })
})

describe('the thickness of the whole plan', () => {
  it('reads as the usual walls for a plan nobody set, and for an empty one', () => {
    expect(planThickness([room(1), room(2)])).toEqual({ outer: 0.23, inner: 0.23 })
    expect(planThickness([])).toEqual({ outer: 0.23, inner: 0.23 })
  })

  it('says "mixed" (null) where the walls differ', () => {
    expect(planThickness([room(1), room(2, { wallThickness: 0.3 })]).outer).toBeNull()
    expect(planThickness([room(1, { interiorWalls: [partition(0.115)] }), room(2)]).inner).toBeNull()
  })

  it('counts walls within two millimetres as the same wall (9 in against 230 mm)', () => {
    expect(sameThickness(0.2286, 0.23)).toBe(true)
    expect(planThickness([room(1), room(2, { wallThickness: 0.2286 })]).outer).toBe(0.23)
    expect(sameThickness(0.1143, 0.115)).toBe(true)
    expect(sameThickness(0.2, 0.23)).toBe(false)
  })
})

describe('setting the thickness of the whole plan', () => {
  const plan = [room(1, { interiorWalls: [partition(0.115)] }), room(2)]

  it('sets every outside wall, leaving the walls between rooms and the partitions as they were', () => {
    const next = withPlanThickness(plan, { outer: 0.3 })
    expect(next.map(outerThickness)).toEqual([0.3, 0.3])
    expect(next.map(sharedThickness)).toEqual([0.23, 0.23])
    expect(next[0].interiorWalls[0].thickness).toBe(0.115)
  })

  it('sets every inner wall: the walls between rooms and the partitions drawn inside rooms', () => {
    const next = withPlanThickness(plan, { inner: 0.1143 })
    expect(next.map(sharedThickness)).toEqual([0.1143, 0.1143])
    expect(next.map(outerThickness)).toEqual([0.23, 0.23])
    expect(next[0].interiorWalls[0].thickness).toBe(0.1143)
    expect(planThickness(next).inner).toBe(0.1143)
  })

  it('can set both at once', () => {
    const next = withPlanThickness(plan, { outer: 0.3, inner: 0.15 })
    expect(planThickness(next)).toEqual({ outer: 0.3, inner: 0.15 })
  })

  it('keeps the thickness to what can be built', () => {
    expect(planThickness(withPlanThickness(plan, { outer: 3, inner: 0 })).outer).toBe(MAX_WALL_THICKNESS)
    expect(planThickness(withPlanThickness(plan, { outer: 3, inner: 0 })).inner).toBe(MIN_WALL_THICKNESS)
  })

  it('writes nothing down for the usual thickness, so a plan set back to the usual is as a plan nobody set', () => {
    const back = withPlanThickness(withPlanThickness(plan, { outer: 0.3, inner: 0.1 }), { outer: 0.23, inner: 0.23 })
    back.forEach((r) => {
      expect(r.wallThickness).toBeUndefined()
      expect(r.innerWallThickness).toBeUndefined()
    })
    expect(back[0].interiorWalls[0].thickness).toBe(0.23)
  })

  it('does not write an inner thickness that is the outer one: it follows it', () => {
    const next = withPlanThickness(plan, { outer: 0.3, inner: 0.3 })
    next.forEach((r) => {
      expect(r.wallThickness).toBe(0.3)
      expect(r.innerWallThickness).toBeUndefined()
    })
  })

  it('hands back the very same rooms when the walls are that thick already, so nothing is redrawn', () => {
    const set = withPlanThickness(plan, { outer: 0.3, inner: 0.1 })
    const again = withPlanThickness(set, { outer: 0.3, inner: 0.1 })
    again.forEach((r, i) => expect(r).toBe(set[i]))
    withPlanThickness(plan, { outer: 0.23 }).forEach((r, i) => expect(r).toBe(plan[i]))
  })

  it('leaves everything else about the rooms alone', () => {
    const next = withPlanThickness(plan, { outer: 0.3 })
    expect(next[0]).toMatchObject({ id: 1, name: 'R1', width: 4, height: 3, walls: plan[0].walls })
  })
})

describe('setting one room', () => {
  it('sets all of its walls, outside and shared', () => {
    const next = withRoomThickness(room(1, { innerWallThickness: 0.1 }), 0.3)
    expect(outerThickness(next)).toBe(0.3)
    expect(sharedThickness(next)).toBe(0.3)
  })

  it('is the same room back when it is that thick already, or when the thickness is not a number', () => {
    const r = room(1, { wallThickness: 0.3 })
    expect(withRoomThickness(r, 0.3)).toBe(r)
    expect(withRoomThickness(r, 'x')).toBe(r)
  })
})

describe('a new room or partition', () => {
  it('starts as the usual in a plan nobody set', () => {
    expect(newRoomThickness([room(1), room(2)])).toEqual({})
    expect(newPartitionThickness(room(1))).toBe(0.115)
  })

  it('has the walls the rest of the plan agrees on', () => {
    const set = withPlanThickness([room(1), room(2)], { outer: 0.3, inner: 0.15 })
    expect(newRoomThickness(set)).toEqual({ wallThickness: 0.3, innerWallThickness: 0.15 })
    expect(newPartitionThickness(set[0])).toBe(0.15)
  })

  it('starts as the usual where the rooms differ, and its partitions stay the usual after only the outside walls were set', () => {
    expect(newRoomThickness([room(1), room(2, { wallThickness: 0.3 })])).toEqual({})
    expect(newPartitionThickness(withPlanThickness([room(1)], { outer: 0.3 })[0])).toBe(0.115)
  })
})

describe('saying it in words', () => {
  it('says inches on a plan in feet, yards or inches, and centimetres on a plan in metres', () => {
    expect(thicknessText(0.23, 'ft')).toBe('9 in')
    expect(thicknessText(0.115, 'yd')).toBe('4.5 in')
    expect(thicknessText(0.3048, 'in')).toBe('12 in')
    expect(thicknessText(0.23, 'm')).toBe('23 cm')
    expect(thicknessText(0.115, 'm')).toBe('11.5 cm')
    expect(thicknessText(0.1, 'm')).toBe('10 cm')
  })

  it('does not round an odd wall to a tidy one it is not', () => {
    expect(thicknessText(0.27, 'in')).toBe('10.6 in')
    expect(thicknessText(0.26, 'm')).toBe('26 cm')
    expect(thicknessText(0.263, 'm')).toBe('26.3 cm')
  })

  it('gives both at once', () => {
    expect(thicknessBoth(0.23)).toBe('9 in · 23 cm')
  })

  it('offers 4.5 in and 9 in (and two more) on an imperial plan, and 10 cm and 20 cm (and two more) on a metric one', () => {
    expect(thicknessPresets('ft').map((p) => p.label)).toEqual(['4.5 in', '6 in', '9 in', '12 in'])
    expect(thicknessPresets('m').map((p) => p.label)).toEqual(['10 cm', '11.5 cm', '20 cm', '23 cm'])
    thicknessPresets('in').forEach(({ meters }) => {
      expect(meters).toBeGreaterThanOrEqual(MIN_WALL_THICKNESS)
      expect(meters).toBeLessThanOrEqual(MAX_WALL_THICKNESS)
    })
  })

  it('has the usual walls among the sizes offered, so they show as chosen', () => {
    expect(thicknessPresets('ft').some((p) => sameThickness(p.meters, 0.23))).toBe(true)
    expect(thicknessPresets('ft').some((p) => sameThickness(p.meters, 0.115))).toBe(true)
    expect(thicknessPresets('m').some((p) => sameThickness(p.meters, 0.23))).toBe(true)
  })
})
