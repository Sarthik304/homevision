import { describe, expect, it } from 'vitest'
import {
  FINISH_LABEL,
  FINISH_LOOK,
  RAIL_LABEL,
  RISERS_LABEL,
  STAIR_FINISHES,
  STAIR_RAILS,
  STAIR_RISERS,
  cleanStairStyle,
  isStyled,
  stairFinish,
  stairLook,
  stairRail,
  stairRisers,
} from './stairStyle'
import { clampStair } from './stairs'

const room = { x: 0, y: 0, width: 8, height: 6 }
const plain = { id: 's', x: 1, y: 1, width: 1, length: 4.5, direction: 'n' }

describe('the words', () => {
  it('has the agreed vocabulary, the usual one first', () => {
    expect(STAIR_FINISHES).toEqual(['wood', 'concrete', 'stone', 'steel'])
    expect(STAIR_RAILS).toEqual(['bar', 'glass', 'solid', 'none'])
    expect(STAIR_RISERS).toEqual(['closed', 'open'])
  })

  it('says each of them in plain words, and has a look for every finish', () => {
    STAIR_FINISHES.forEach((finish) => {
      expect(FINISH_LABEL[finish]).toBeTruthy()
      expect(FINISH_LOOK[finish].roughness).toBeGreaterThan(0)
    })
    STAIR_RAILS.forEach((rail) => expect(RAIL_LABEL[rail]).toBeTruthy())
    STAIR_RISERS.forEach((risers) => expect(RISERS_LABEL[risers]).toBeTruthy())
    expect(RISERS_LABEL.closed).toBe('Solid')
    expect(RISERS_LABEL.open).toBe('Open (see-through)')
  })

  it('keeps wood the theme colour (today\'s look) and steel only a little metal', () => {
    expect(FINISH_LOOK.wood.color).toBeNull()
    expect(FINISH_LOOK.wood.bar).toBeNull()
    expect(FINISH_LOOK.steel.metalness).toBeGreaterThan(0)
    expect(FINISH_LOOK.steel.metalness).toBeLessThanOrEqual(0.5)
    ;['wood', 'concrete', 'stone'].forEach((finish) => expect(FINISH_LOOK[finish].metalness).toBe(0))
  })
})

describe('what a stair looks like', () => {
  it('is wood, bars and solid steps when nothing is written down', () => {
    expect(stairLook(plain)).toEqual({ finish: 'wood', rail: 'bar', risers: 'closed' })
    expect(isStyled(plain)).toBe(false)
  })

  it('takes what is written down, and the usual for anything that is not a known value', () => {
    expect(stairFinish({ finish: 'steel' })).toBe('steel')
    expect(stairRail({ rail: 'glass' })).toBe('glass')
    expect(stairRisers({ risers: 'open' })).toBe('open')
    expect(stairFinish({ finish: 'gold' })).toBe('wood')
    expect(stairRail({ rail: 7 })).toBe('bar')
    expect(stairRisers({ risers: null })).toBe('closed')
    expect(isStyled({ finish: 'concrete' })).toBe(true)
    expect(isStyled({ rail: 'none' })).toBe(true)
    expect(isStyled({ risers: 'open' })).toBe(true)
  })
})

describe('cleanStairStyle', () => {
  it('keeps a style that changes the look', () => {
    const styled = { ...plain, finish: 'stone', rail: 'glass', risers: 'open' }
    expect(cleanStairStyle(styled)).toEqual(styled)
  })

  it('drops a value it does not know', () => {
    expect(cleanStairStyle({ ...plain, finish: 'marble', rail: 'chain', risers: 'half' })).toEqual(plain)
    expect(cleanStairStyle({ ...plain, finish: 3, rail: {}, risers: false })).toEqual(plain)
  })

  it('drops a value that is the usual one, so the field is only there when it changes the look', () => {
    const cleaned = cleanStairStyle({ ...plain, finish: 'wood', rail: 'bar', risers: 'closed' })
    expect(cleaned).toEqual(plain)
    expect('finish' in cleaned).toBe(false)
    expect('rail' in cleaned).toBe(false)
    expect('risers' in cleaned).toBe(false)
  })

  it('works on each field by itself and leaves everything else as it is', () => {
    expect(cleanStairStyle({ ...plain, turn: 'left', finish: 'steel', rail: 'bogus' })).toEqual({ ...plain, turn: 'left', finish: 'steel' })
  })

  it('gives a new object and leaves the one it is given', () => {
    const given = { ...plain, finish: 'wood' }
    const cleaned = cleanStairStyle(given)
    expect(cleaned).not.toBe(given)
    expect(given.finish).toBe('wood')
  })

  it('is what clampStair does to the style, so every way a stair is changed or loaded keeps it sound', () => {
    expect(clampStair(room, { ...plain, finish: 'steel', rail: 'solid', risers: 'open' })).toMatchObject({ finish: 'steel', rail: 'solid', risers: 'open' })
    const dropped = clampStair(room, { ...plain, finish: 'wood', rail: 'nonsense' })
    expect('finish' in dropped).toBe(false)
    expect('rail' in dropped).toBe(false)
  })
})
