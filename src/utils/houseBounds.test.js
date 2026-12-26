import { describe, expect, it } from 'vitest'
import { houseBounds } from './houseBounds'

const room = (extra = {}) => ({ id: 1, x: 2, y: 1, width: 6, height: 8, ...extra })
const stair = (extra = {}) => ({ id: 's', x: 1, y: 1, width: 1, length: 4, direction: 'n', ...extra })

describe('houseBounds', () => {
  it('has nothing for an empty house', () => {
    expect(houseBounds([])).toBeNull()
  })

  it('is the box round all the rooms', () => {
    expect(houseBounds([room(), room({ id: 2, x: 8, y: 0, width: 4, height: 3 })])).toEqual({ minX: 2, maxX: 12, minY: 0, maxY: 9 })
  })

  it('is not changed by a stair inside a room', () => {
    expect(houseBounds([room({ stairs: [stair()] })])).toEqual({ minX: 2, maxX: 8, minY: 1, maxY: 9 })
  })

  it('takes in a stair standing outside the house', () => {
    const right = houseBounds([room({ stairs: [stair({ x: 6, y: 1 })] })]) // against the right wall, outside: house x 8-9
    expect(right).toEqual({ minX: 2, maxX: 9, minY: 1, maxY: 9 })
    const above = houseBounds([room({ stairs: [stair({ x: 1, y: -4 })] })]) // 4 m long, above the top wall
    expect(above).toEqual({ minX: 2, maxX: 8, minY: -3, maxY: 9 })
  })

  it('takes in the plot when there is one, and leaves the box alone when there is not', () => {
    const plot = { x: -3, y: 2, width: 20, height: 4 } // wider than the house, inside it from top to bottom
    expect(houseBounds([room()], plot)).toEqual({ minX: -3, maxX: 17, minY: 1, maxY: 9 })
    expect(houseBounds([room()], null)).toEqual(houseBounds([room()]))
    expect(houseBounds([room()], { x: 3, y: 2, width: 2, height: 2 })).toEqual(houseBounds([room()])) // (a plot inside the house)
  })

  it('has the plot to show for a plan with no rooms, and nothing with neither', () => {
    expect(houseBounds([], { x: 1, y: 2, width: 9, height: 12 })).toEqual({ minX: 1, maxX: 10, minY: 2, maxY: 14 })
    expect(houseBounds([], null)).toBeNull()
  })

  it('takes in a stair belonging to any room', () => {
    const rooms = [room(), room({ id: 2, x: 20, y: 0, width: 3, height: 3, stairs: [stair({ x: -2, y: 5 })] })]
    expect(houseBounds(rooms).maxY).toBe(9) // that stair (x 18-19, y 5-9) is inside the first room's span
    expect(houseBounds(rooms)).toMatchObject({ minX: 2, maxX: 23 })
  })

  it('takes in a car or a tree standing outside the house only when asked to, and the plan view asks', () => {
    const car = { id: 'c', type: 'car', x: 0, y: 9, width: 4.4, depth: 1.8, height: 1.5, rotation: 0 } // room y 1-9, so this is house y 10-11.8
    const rooms = [room({ furniture: [car, { id: 's', type: 'sofa', x: 1, y: 1, width: 2, depth: 1, height: 1, rotation: 0 }] })]
    expect(houseBounds(rooms)).toEqual({ minX: 2, maxX: 8, minY: 1, maxY: 9 })
    expect(houseBounds(rooms, null, true).maxY).toBeCloseTo(11.8)
    expect(houseBounds(rooms, null, true).minX).toBe(2)
  })

})
