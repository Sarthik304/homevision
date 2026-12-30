import { describe, expect, it } from 'vitest'
import { WALL_FINISHES, WALL_FINISH_KEYS, cleanWallFinish, roomFinish, wallFinishOf } from './wallFinishes'
import { BRICKS_ACROSS, BRICK_COURSES, PANELS_ACROSS, STONE_COURSES, TILES_ACROSS, WALL_PATTERNS, WALL_PATTERN_SIZE } from '../utils/wallTextures'

const finish = (key) => WALL_FINISHES.find((f) => f.key === key)

describe('the wall finishes', () => {
  it('are brick, stone cladding, wood panelling, small tiles, plaster texture, lap siding, weathered plaster, roughcast and bare concrete, each with a short key and a plain name', () => {
    expect(WALL_FINISHES.map((f) => [f.key, f.name])).toEqual([
      ['brick', 'Brick'],
      ['stone', 'Stone cladding'],
      ['wood', 'Wood panelling'],
      ['tiles', 'Tiles (small)'],
      ['plaster', 'Plaster texture'],
      ['siding', 'Lap siding'],
      ['weathered', 'Weathered plaster'],
      ['roughcast', 'Roughcast (stucco)'],
      ['concrete', 'Bare concrete'],
    ])
    expect(new Set(WALL_FINISH_KEYS).size).toBe(WALL_FINISHES.length)
    expect(WALL_FINISH_KEYS).not.toContain('plain') // (plain paint is not a finish: it is nothing written down)
  })

  it('are all drawn by a pattern we have, in a real size, and none carries a maker\'s name or code', () => {
    WALL_FINISHES.forEach((f) => {
      expect(WALL_PATTERNS).toContain(f.pattern)
      expect(f.tile).toHaveLength(2)
      f.tile.forEach((metres) => {
        expect(metres).toBeGreaterThan(0.1)
        expect(metres).toBeLessThan(5)
      })
      // the four worn finishes cover 2 m or more before they repeat; the older ones are under a metre
      expect(Math.max(...f.tile) >= 2).toBe(['siding', 'weathered', 'roughcast', 'concrete'].includes(f.key))
      expect(f.roughness).toBeGreaterThan(0)
      expect(f.roughness).toBeLessThanOrEqual(1)
      expect(Object.keys(f).sort()).toEqual(['key', 'name', 'pattern', 'roughness', 'tile', ...(f.suggest ? ['suggest'] : [])].sort())
    })
  })

  it('are drawn at the real size of their parts: a brick course is 7.5 cm, a small tile 20 cm', () => {
    const near = (a, b) => expect(a).toBeCloseTo(b, 6)
    near(finish('brick').tile[1] / BRICK_COURSES, 0.075) // a course of bricks, mortar and all
    near(finish('brick').tile[0] / BRICKS_ACROSS, 0.225) // one brick along
    near(finish('tiles').tile[0] / TILES_ACROSS, 0.2)
    near(finish('tiles').tile[1] / TILES_ACROSS, 0.2)
    near(finish('wood').tile[0] / PANELS_ACROSS, 0.1) // a board 10 cm wide
    expect(STONE_COURSES.reduce((sum, px) => sum + px, 0)).toBe(WALL_PATTERN_SIZE) // the courses of stone fill the picture exactly, so it repeats
    STONE_COURSES.forEach((px) => {
      const metres = (px / WALL_PATTERN_SIZE) * finish('stone').tile[1]
      expect(metres).toBeGreaterThan(0.1) // stone courses of 12 to 18 cm
      expect(metres).toBeLessThan(0.2)
    })
  })

  it('offer a usual colour only where there is one, as a name and a colour', () => {
    expect(WALL_FINISHES.filter((f) => f.suggest).map((f) => f.key)).toEqual(['brick', 'stone', 'wood', 'siding', 'weathered', 'roughcast', 'concrete'])
    WALL_FINISHES.filter((f) => f.suggest).forEach((f) => expect(f.suggest.hex).toMatch(/^#[0-9a-f]{6}$/))
  })

  it('are looked up by key, and anything else is plain paint', () => {
    expect(wallFinishOf('brick').name).toBe('Brick')
    ;['plain', 'granite', undefined, null, 4, '__proto__', 'constructor'].forEach((key) => expect(wallFinishOf(key)).toBeNull())
  })

  it('are cleaned to a key we have, or nothing', () => {
    expect(cleanWallFinish('tiles')).toBe('tiles')
    ;['siding', 'weathered', 'roughcast', 'concrete'].forEach((key) => expect(cleanWallFinish(key)).toBe(key))
    ;['plain', 'TILES', ' tiles', undefined, null, 4, {}, [], 'toString'].forEach((value) => expect(cleanWallFinish(value)).toBeUndefined())
  })

  it('are read off a room by side', () => {
    const room = { wallFinish: 'brick', outerFinish: 'stone' }
    expect(roomFinish(room, 'inside').key).toBe('brick')
    expect(roomFinish(room, 'outside').key).toBe('stone')
    expect(roomFinish({}, 'inside')).toBeNull()
    expect(roomFinish({ wallFinish: 'nope' }, 'inside')).toBeNull()
    expect(roomFinish(undefined, 'outside')).toBeNull()
  })
})
