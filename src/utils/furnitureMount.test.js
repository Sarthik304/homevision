import { describe, expect, it } from 'vitest'
import { THIN_PIECE_PX, blocksFloor, bottomOf, isOverhead, mountNote, mountOf, placeMounted, thinPieceHitStroke, wallFace } from './furnitureMount'
import { WALL_HEIGHT } from '../constants/levels'

describe('mountOf', () => {
  it('is the floor for the first pieces and for a kind nobody knows', () => {
    ;['bed', 'sofa', 'wardrobe', 'washing-machine', 'hoverboard', undefined].forEach((type) => expect(mountOf(type)).toBe('floor'))
  })

  it('is the wall for an AC, a geyser, a chimney and a curtain, and the ceiling for a fan and the lights', () => {
    ;['split-ac', 'geyser', 'chimney', 'curtain'].forEach((type) => expect(mountOf(type)).toBe('wall'))
    ;['ceiling-fan', 'ceiling-light', 'pendant-light'].forEach((type) => expect(mountOf(type)).toBe('ceiling'))
  })
})

describe('bottomOf', () => {
  it('is 0 for a piece on the floor', () => {
    expect(bottomOf('bed', 0.6)).toBe(0)
    expect(bottomOf('hoverboard', 5)).toBe(0)
  })

  it('hangs a ceiling piece so its top meets the ceiling, whatever size it is made', () => {
    expect(bottomOf('ceiling-fan', 0.5)).toBeCloseTo(WALL_HEIGHT - 0.5)
    expect(bottomOf('ceiling-fan', 0.8)).toBeCloseTo(WALL_HEIGHT - 0.8)
    expect(bottomOf('ceiling-fan', 9)).toBe(0) // (never below the floor)
  })

  it('keeps a wall piece where it is fixed, and under the ceiling if it is made taller', () => {
    expect(bottomOf('split-ac', 0.3)).toBe(2.3)
    expect(bottomOf('split-ac', 0.6)).toBe(2.3)
    expect(bottomOf('split-ac', 1.5)).toBeCloseTo(WALL_HEIGHT - 1.5)
  })
})

describe('blocksFloor', () => {
  it('is true for what stands on the floor and false for what hangs above it, so a fan never stops you walking', () => {
    expect(blocksFloor('sofa')).toBe(true)
    expect(blocksFloor('washing-machine')).toBe(true)
    expect(blocksFloor('hoverboard')).toBe(true)
    ;['ceiling-fan', 'ceiling-light', 'pendant-light', 'split-ac', 'geyser', 'chimney', 'curtain'].forEach((type) => expect(blocksFloor(type)).toBe(false))
  })
})

describe('isOverhead', () => {
  it('is true for what starts high up, and false for the floor and for a curtain that reaches down to it', () => {
    expect(isOverhead('ceiling-fan', 0.5)).toBe(true)
    expect(isOverhead('split-ac', 0.3)).toBe(true)
    expect(isOverhead('geyser', 0.55)).toBe(true)
    expect(isOverhead('curtain', 2.6)).toBe(false)
    expect(isOverhead('sofa', 0.8)).toBe(false)
  })
})

describe('mountNote', () => {
  it('says how a piece is fixed, in the unit being used', () => {
    expect(mountNote('ceiling-fan', 0.5, 'm')).toBe('Hangs from the ceiling.')
    expect(mountNote('split-ac', 0.3, 'm')).toBe('Fixed to the wall, 2.3m up.')
    expect(mountNote('split-ac', 0.3, 'ft')).toBe('Fixed to the wall, 7.55ft up.')
    expect(mountNote('curtain', 2.6, 'm')).toBe('Hangs on the wall.')
  })

  it('says nothing about a piece on the floor', () => {
    expect(mountNote('sofa', 0.8, 'm')).toBeNull()
    expect(mountNote('hoverboard', 0.8, 'm')).toBeNull()
  })
})

describe('wallFace', () => {
  it('is half a wall for a plain room, whose walls are drawn on its edge line, and a whole wall for a turned one', () => {
    expect(wallFace({ width: 4, height: 3 }, 'top')).toBeCloseTo(0.115)
    expect(wallFace({ width: 4, height: 3, rotation: 30 }, 'top')).toBeCloseTo(0.23)
    expect(wallFace({ width: 4, height: 3, shape: 'quad' }, 'bottom')).toBeCloseTo(0.23)
  })

  it('follows the wall thickness chosen for the room', () => {
    expect(wallFace({ width: 4, height: 3, wallThickness: 0.4 }, 'top')).toBeCloseTo(0.2)
  })

  it('is nothing where that side has no wall', () => {
    expect(wallFace({ width: 4, height: 3, walls: { top: false, bottom: true, left: true, right: true } }, 'top')).toBe(0)
    expect(wallFace({ width: 4, height: 3, walls: { top: false, bottom: true, left: true, right: true } }, 'bottom')).toBeCloseTo(0.115)
  })
})

describe('placeMounted', () => {
  const room = { width: 4, height: 3 }
  const ac = { width: 0.9, depth: 0.25 }

  it('leaves a piece that is not on a wall where it was going', () => {
    expect(placeMounted('sofa', room, { x: 1, y: 1 }, { width: 2, depth: 0.9 })).toEqual({ x: 1, y: 1, rotation: 0 })
    expect(placeMounted('ceiling-fan', room, { x: 1.4, y: 0.9 }, { width: 1.2, depth: 1.2 }, { x: 2, y: 1.5 })).toEqual({ x: 1.4, y: 0.9, rotation: 0 })
  })

  it('puts a wall piece against the top wall, back to it, when it is just added', () => {
    expect(placeMounted('split-ac', room, { x: 1.55, y: 1.375 }, ac)).toEqual({ x: 1.55, y: 0.115, rotation: 0 })
  })

  it('puts it against whichever of the top and bottom walls is nearer where it was dropped, turned to face into the room', () => {
    expect(placeMounted('split-ac', room, { x: 0.3, y: 0.4 }, ac, { x: 0.75, y: 0.5 })).toEqual({ x: 0.3, y: 0.115, rotation: 0 })
    const low = placeMounted('split-ac', room, { x: 0.3, y: 2 }, ac, { x: 0.75, y: 2.4 })
    expect(low).toMatchObject({ x: 0.3, rotation: 180 })
    expect(low.y).toBeCloseTo(3 - 0.115 - 0.25)
  })

  it('goes right to the edge where there is no wall to stand it against', () => {
    expect(placeMounted('split-ac', { ...room, walls: { top: false, bottom: true, left: true, right: true } }, { x: 1, y: 1 }, ac).y).toBe(0)
  })

  it('leaves it alone in a room too shallow to fit it', () => {
    expect(placeMounted('split-ac', { width: 4, height: 0.2 }, { x: 1, y: 0 }, ac)).toEqual({ x: 1, y: 0, rotation: 0 })
  })
})

describe('thinPieceHitStroke', () => {
  it('widens the click area of a thin piece (a curtain, an AC) up to an ordinary piece\'s thickness', () => {
    expect(thinPieceHitStroke(40, 3)).toBe(9) // a 2 m x 0.15 m curtain: 3 px thick -> 12 px with 9 px more
    expect(thinPieceHitStroke(18, 5)).toBe(7) // a 0.9 m x 0.25 m AC
    expect(thinPieceHitStroke(5, 40)).toBe(7) // the same piece turned
  })

  it('gives an ordinary piece no extra reach, so a small table cannot steal a click from the stairs under it', () => {
    expect(thinPieceHitStroke(20, 13.7)).toBeUndefined() // a 1 m x 0.69 m coffee table (a metre is 20 px)
    expect(thinPieceHitStroke(9, 9)).toBeUndefined() // a chair
    expect(thinPieceHitStroke(THIN_PIECE_PX, 30)).toBeUndefined() // 0.4 m thick: the line is drawn at 8 px
  })
})
