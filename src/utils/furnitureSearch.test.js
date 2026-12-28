import { describe, expect, it } from 'vitest'
import { groupFurniture, searchFurniture, searchWords } from './furnitureSearch'
import { FURNITURE_CATEGORIES, FURNITURE_PRESETS } from '../constants/furniture'

const found = (query) => searchFurniture(FURNITURE_PRESETS, query).map((p) => p.label)

describe('searchWords', () => {
  it('splits what was typed into lower-case words, ignoring spaces and punctuation', () => {
    expect(searchWords('  Ceiling,  FAN! ')).toEqual(['ceiling', 'fan'])
  })

  it('drops a plural s, but not the one in a word like glass or in a short word', () => {
    expect(searchWords('lights fans AC glass')).toEqual(['light', 'fan', 'ac', 'glass'])
  })

  it('is empty for nothing, or for only spaces and punctuation', () => {
    expect(searchWords('')).toEqual([])
    expect(searchWords('   ')).toEqual([])
    expect(searchWords('?!')).toEqual([])
    expect(searchWords(undefined)).toEqual([])
  })

  it('keeps a word in Hindi whole', () => {
    expect(searchWords('मंदिर')).toEqual(['मंदिर'])
  })
})

describe('searchFurniture', () => {
  it('gives the whole catalogue, in its own order, for an empty search', () => {
    expect(searchFurniture(FURNITURE_PRESETS, '')).toBe(FURNITURE_PRESETS)
    expect(searchFurniture(FURNITURE_PRESETS, '   ')).toBe(FURNITURE_PRESETS)
  })

  it('finds a piece by its name, whatever the case, and by the start of a word', () => {
    expect(found('sofa')).toContain('Sofa')
    expect(found('SOFA')).toContain('Sofa')
    expect(found('war')[0]).toBe('Wardrobe') // (the plain wardrobe first, then the sliding-door one)
    expect(found('  fridge ')).toEqual(['Fridge'])
  })

  it('finds a piece by another name for it', () => {
    expect(found('mandir')).toEqual(['Pooja unit'])
    expect(found('temple')).toEqual(['Pooja unit'])
    expect(found('puja')).toEqual(['Pooja unit'])
    expect(found('मंदिर')).toEqual(['Pooja unit'])
    expect(found('almirah')).toEqual(['Wardrobe'])
    expect(found('air conditioner')).toEqual(['Split AC'])
    expect(found('refrigerator')).toEqual(['Fridge'])
    expect(found('water heater')).toEqual(['Geyser'])
    expect(found('hood')).toEqual(['Chimney'])
    expect(found('commode')).toEqual(['Toilet'])
  })

  it('finds an AC, and fans, and lights', () => {
    expect(found('AC')).toEqual(['Split AC'])
    expect(found('ac')).toEqual(['Split AC']) // (not the fans and lights it is listed with)
    expect(found('fan')).toEqual(['Ceiling fan'])
    expect(found('fans')).toEqual(['Ceiling fan'])
    expect(found('light').sort()).toEqual(['Ceiling light', 'Pendant light'].sort())
    expect(found('lights')).toEqual(found('light'))
    expect(found('curtains')).toEqual(['Curtain'])
    expect(found('washer')[0]).toBe('Washing machine') // (the dishwasher is found too, as "dish washer")
  })

  it('needs every word typed to match', () => {
    expect(found('ceiling fan')).toEqual(['Ceiling fan'])
    expect(found('ceiling light')[0]).toBe('Ceiling light')
    expect(found('ceiling banana')).toEqual([])
  })

  it('puts a match on the name before a match on another name', () => {
    const labels = found('table') // (the Table itself, then the pieces that only say "table" somewhere else)
    expect(labels[0]).toBe('Table')
  })

  it('finds nothing for a word that is not in the catalogue, and says so with an empty list', () => {
    expect(found('xyz')).toEqual([])
    expect(found('hoverboard')).toEqual([])
  })

  it('finds the pieces for a room', () => {
    expect(found('bathroom').sort()).toEqual(['Bathtub', 'Geyser', 'Mirror cabinet', 'Shower enclosure', 'Toilet', 'Vanity unit', 'Wash basin', 'Washing machine'].sort())
    expect(found('kitchen')).toEqual(expect.arrayContaining(['Kitchen counter', 'Fridge', 'Chimney']))
    expect(found('bedroom')).toEqual(expect.arrayContaining(['Bed', 'Wardrobe']))
  })

  it('does not change the list it is given', () => {
    const copy = [...FURNITURE_PRESETS]
    searchFurniture(FURNITURE_PRESETS, 'fan')
    expect(FURNITURE_PRESETS).toEqual(copy)
  })

  it('finds every piece in the catalogue by its own name', () => {
    FURNITURE_PRESETS.forEach((p) => expect(searchFurniture(FURNITURE_PRESETS, p.label)[0].type).toBe(p.type))
  })
})

describe('groupFurniture', () => {
  it('lists the pieces by group, in the order of the groups, and leaves out an empty one', () => {
    const groups = groupFurniture(FURNITURE_PRESETS, FURNITURE_CATEGORIES)
    expect(groups.map((g) => g.category)).toEqual(FURNITURE_CATEGORIES)
    expect(groups.flatMap((g) => g.items)).toHaveLength(FURNITURE_PRESETS.length)
    expect(groupFurniture(FURNITURE_PRESETS.filter((p) => p.category === 'Bedroom'), FURNITURE_CATEGORIES).map((g) => g.category)).toEqual(['Bedroom'])
  })

  it('puts a piece with no group, or one nobody listed, last under "More"', () => {
    const groups = groupFurniture([{ type: 'a', category: 'Bedroom' }, { type: 'b' }, { type: 'c', category: 'Garage' }], ['Bedroom'])
    expect(groups.map((g) => [g.category, g.items.map((i) => i.type)])).toEqual([['Bedroom', ['a']], ['More', ['b', 'c']]])
  })
})
