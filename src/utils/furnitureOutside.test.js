import { describe, expect, it } from 'vitest'
import { FURNITURE_PRESETS } from '../constants/furniture'
import { OUTSIDE_REACH, groundRoom, holdPiece, isCustom, isFigure, isOutside, outsidePieces, outsideSpot, pieceBox, pieceRange, withOutsideExtent } from './furnitureOutside'
import { blocksFloor } from './furnitureMount'

const room = (extra = {}) => ({ id: 'r1', name: 'Hall', x: 0, y: 0, width: 6, height: 5, furniture: [], ...extra })
const CAR = FURNITURE_PRESETS.find((p) => p.type === 'car')
const piece = (extra = {}) => ({ id: 'p1', type: 'car', label: 'Car', x: 0, y: 0, width: 4.4, depth: 1.8, height: 1.5, rotation: 0, ...extra })

describe('what kind a piece is', () => {
  it('knows a car, a tree and a gate as outside, a person as a figure, and the custom item as custom', () => {
    ;['car', 'two-wheeler', 'tree', 'pine-tree', 'shrub', 'gate', 'compound-wall'].forEach((type) => expect(isOutside(type)).toBe(true))
    ;['person-adult', 'person-tall', 'person-child'].forEach((type) => expect(isFigure(type)).toBe(true))
    expect(isCustom('custom')).toBe(true)
  })

  it('leaves every older piece, and a kind it does not know, as an ordinary one', () => {
    ;['bed', 'sofa', 'wardrobe', 'ceiling-fan', 'split-ac', 'hoverboard', undefined].forEach((type) => {
      expect(isOutside(type)).toBe(false)
      expect(isFigure(type)).toBe(false)
      expect(isCustom(type)).toBe(false)
    })
  })

  it('does not block a walk or a door for a person, a gate or a tree, but does for a car, a wall and a sofa', () => {
    ;['person-adult', 'person-child', 'gate', 'tree', 'pine-tree'].forEach((type) => expect(blocksFloor(type)).toBe(false))
    ;['car', 'two-wheeler', 'compound-wall', 'shrub', 'sofa', 'custom'].forEach((type) => expect(blocksFloor(type)).toBe(true))
  })
})

describe('pieceRange and holdPiece', () => {
  it('keeps an ordinary piece inside the room, as it always was', () => {
    expect(pieceRange('sofa', room(), 2, 1)).toEqual({ minX: 0, maxX: 4, minY: 0, maxY: 4 })
    expect(holdPiece('sofa', room(), -3, 9, 2, 1)).toEqual({ x: 0, y: 4 })
    expect(holdPiece('sofa', room(), 10, -1, 2, 1)).toEqual({ x: 4, y: 0 })
  })

  it('keeps a piece bigger than the room at the corner, as before', () => {
    expect(holdPiece('custom', room(), 2, 2, 8, 7)).toEqual({ x: 0, y: 0 })
  })

  it('lets an outside piece stand beyond the walls, up to a long way off', () => {
    expect(holdPiece('car', room(), -2, 8, 4.4, 1.8)).toEqual({ x: -2, y: 8 })
    expect(holdPiece('car', room(), -999, 999, 4.4, 1.8)).toEqual({ x: -OUTSIDE_REACH, y: 5 + OUTSIDE_REACH - 1.8 })
  })
})

describe('pieceBox', () => {
  it('is the piece itself for an unturned room and piece', () => {
    expect(pieceBox(room({ x: 10, y: 20 }), piece({ x: 1, y: 6 }))).toEqual({ left: 11, right: 15.4, top: 26, bottom: 27.8 })
  })

  it('follows the turn of the piece and of the room', () => {
    const turned = pieceBox(room(), piece({ x: 1, y: 6, width: 4, depth: 2, rotation: 90 }))
    expect(turned.right - turned.left).toBeCloseTo(2)
    expect(turned.bottom - turned.top).toBeCloseTo(4)
    const inTurnedRoom = pieceBox(room({ rotation: 90 }), piece({ x: 0, y: 0, width: 4, depth: 2 }))
    expect(inTurnedRoom.right - inTurnedRoom.left).toBeCloseTo(2)
  })
})

describe('outsidePieces, groundRoom and withOutsideExtent', () => {
  const rooms = [room({ furniture: [piece(), piece({ id: 'p2', type: 'sofa' })] }), room({ id: 'r2', level: 1, x: 0, y: 0 })]
  it('finds only the outside pieces', () => {
    expect(outsidePieces(rooms).map((p) => p.item.id)).toEqual(['p1'])
  })
  it('keeps a piece with a ground-floor room: the one asked for, or else the first on the ground floor', () => {
    expect(groundRoom(rooms, rooms[0])).toBe(rooms[0])
    expect(groundRoom(rooms, rooms[1])).toBe(rooms[0])
    expect(groundRoom([rooms[1]], rooms[1])).toBeNull()
  })
  it('makes a box big enough for them', () => {
    expect(withOutsideExtent({ left: 0, right: 6, top: 0, bottom: 5 }, rooms)).toEqual({ left: 0, right: 6, top: 0, bottom: 5 })
    const far = [room({ furniture: [piece({ x: -3, y: 7 })] })]
    expect(withOutsideExtent({ left: 0, right: 6, top: 0, bottom: 5 }, far)).toEqual({ left: -3, right: 6, top: 0, bottom: 8.8 })
    const alone = withOutsideExtent(null, far)
    expect([alone.left, alone.right, alone.top, alone.bottom].map((n) => Math.round(n * 100) / 100)).toEqual([-3, 1.4, 7, 8.8])
    expect(withOutsideExtent(null, [room()])).toBeNull()
  })
})

describe('outsideSpot', () => {
  const size = { width: CAR.width, depth: CAR.depth }

  it('puts the first piece in a row just below the house, at its left edge', () => {
    const spot = outsideSpot([room()], room(), size)
    expect(spot).toEqual({ x: 0, y: 5.6, rotation: 0 })
  })

  it('moves along past what is already there, so a second car does not sit on the first', () => {
    const wide = room({ width: 12 })
    const first = outsideSpot([wide], wide, size)
    const withCar = room({ width: 12, furniture: [piece({ x: first.x, y: first.y })] })
    const second = outsideSpot([withCar], withCar, size)
    expect(second.y).toBeCloseTo(first.y)
    expect(second.x).toBeGreaterThanOrEqual(first.x + 4.4 - 1e-6)
  })

  it('goes on to a row further down when the width of the house is used up', () => {
    const car = (id, x) => piece({ id, x, y: 5.6 })
    const full = room({ furniture: [car('a', 0)] }) // a 4.4 m car in a 6 m house: no second one fits beside it
    const spot = outsideSpot([full], full, size)
    expect(spot.y).toBeGreaterThan(5.6 + 1.8)
    expect(spot.x).toBeCloseTo(0)
  })

  it('stays inside the plot when it fits there, and goes below the house when it does not', () => {
    const plot = { x: -1, y: -1, width: 9, height: 12 }
    expect(outsideSpot([room()], room(), size, plot).y).toBeCloseTo(5.6)
    const tight = { x: -1, y: -1, width: 9, height: 6.5 } // the plot ends 1.5 m below the house: a car does not fit
    expect(outsideSpot([room()], room(), size, tight).y).toBeCloseTo(5.6)
  })

  it('measures from the room it is kept with, and sits square to the plan whatever way that room is turned', () => {
    const turned = room({ x: 10, y: 10, rotation: 90 })
    const spot = outsideSpot([turned], turned, size)
    expect(spot.rotation).toBe(270)
    const placed = { ...piece({ x: spot.x, y: spot.y, rotation: spot.rotation }) }
    const box = pieceBox(turned, placed)
    expect(box.right - box.left).toBeCloseTo(4.4)
    expect(box.top).toBeGreaterThan(10 + 2.5 + 2.5 + 0.5) // (below the turned room's lower edge: its middle is at y 12.5, it reaches 3 m either way)
  })

  it('works for a plan whose rooms are all on an upper floor, and for the ground floor only', () => {
    const upper = room({ level: 1, x: 0, y: 0 })
    const ground = room({ id: 'g', x: 0, y: 0, width: 4, height: 3 })
    expect(outsideSpot([upper], upper, size).y).toBeCloseTo(5.6)
    expect(outsideSpot([upper, ground], ground, size).y).toBeCloseTo(3.6) // (the house is the ground floor's)
  })
})
