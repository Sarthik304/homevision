import { describe, expect, it } from 'vitest'
import { PAINT_COLOURS, PAINT_RANGES } from '../constants/paintColours'
import { MAX_CODE_LENGTH, MAX_NAME_LENGTH, MAX_NOTES, cleanColourList, cleanColourNames, cleanNote, hexToRgb, normalizeHex, noteInRooms, noteOf, noteText, pushColour, rgbToHex, withNote } from './paintColours'
import { colourDescription } from './colourName'

describe('a colour as a hex', () => {
  it('is lower case with six digits, whichever way it was written', () => {
    expect(normalizeHex('#D8C3A0')).toBe('#d8c3a0')
    expect(normalizeHex('d8c3a0')).toBe('#d8c3a0')
    expect(normalizeHex(' #dc4 ')).toBe('#ddcc44')
  })

  it('is nothing when it is not a colour', () => {
    ;['', '#12', '#12345', '#1234567', 'red', '#gg0000', null, undefined, 5, {}].forEach((v) => expect(normalizeHex(v)).toBeNull())
  })

  it('goes to three numbers and back', () => {
    expect(hexToRgb('#d8c3a0')).toEqual({ r: 216, g: 195, b: 160 })
    expect(hexToRgb('nope')).toBeNull()
    expect(rgbToHex({ r: 216, g: 195, b: 160 })).toBe('#d8c3a0')
    expect(rgbToHex({ r: 0, g: 0, b: 0 })).toBe('#000000')
  })

  it('keeps three numbers to 0 to 255, and is nothing when one is not a number', () => {
    expect(rgbToHex({ r: 300, g: -5, b: 12.6 })).toBe('#ff000d')
    expect(rgbToHex({ r: 1, g: '', b: 3 })).toBeNull()
    expect(rgbToHex({ r: 1, g: 'x', b: 3 })).toBeNull()
  })
})

describe('the starter names', () => {
  it('are plain names for real colours, each one once, and not any maker\'s range', () => {
    expect(PAINT_COLOURS.length).toBeGreaterThanOrEqual(24)
    PAINT_COLOURS.forEach((c) => expect(normalizeHex(c.hex)).toBe(c.hex))
    expect(new Set(PAINT_COLOURS.map((c) => c.name)).size).toBe(PAINT_COLOURS.length)
    expect(new Set(PAINT_COLOURS.map((c) => c.hex)).size).toBe(PAINT_COLOURS.length)
    PAINT_RANGES.forEach((range) => {
      expect(range.brand).toBeNull()
      range.colours.forEach((c) => expect('code' in c).toBe(false)) // (no code is made up for a colour)
    })
  })
})

describe('the name and code written for a colour', () => {
  it('is tidied: one line, no stray spaces, not too long, and nothing when nothing is written', () => {
    expect(cleanNote({ name: '  Warm \n beige ', code: ' AP 7841 ' })).toEqual({ name: 'Warm beige', code: 'AP 7841' })
    expect(cleanNote({ name: 'x'.repeat(99), code: 'y'.repeat(99) })).toEqual({ name: 'x'.repeat(MAX_NAME_LENGTH), code: 'y'.repeat(MAX_CODE_LENGTH) })
    expect(cleanNote({ code: '7841' })).toEqual({ code: '7841' })
    ;[{ name: '  ', code: '' }, {}, null, 'text', 5, []].forEach((v) => expect(cleanNote(v)).toBeNull())
  })

  it('reads as words, with the code after the name', () => {
    expect(noteText({ name: 'Warm beige', code: 'AP 7841' })).toBe('Warm beige, code AP 7841')
    expect(noteText({ name: 'Warm beige' })).toBe('Warm beige')
    expect(noteText({ code: '7841' })).toBe('code 7841')
    expect(noteText(null)).toBe('')
  })

  it('is found by the colour, in whichever way the colour is written, and only for that colour', () => {
    const room = { colourNames: { '#d8c3a0': { name: 'Warm beige' } } }
    expect(noteOf(room, '#D8C3A0')).toEqual({ name: 'Warm beige' })
    expect(noteOf(room, '#d8c3a1')).toBeNull() // (changed even a little, the colour is not the one that was named)
    expect(noteOf({}, '#d8c3a0')).toBeNull()
    expect(noteOf(room, 'nope')).toBeNull()
    expect(noteInRooms([{}, room, { colourNames: { '#d8c3a0': { name: 'Other' } } }], '#d8c3a0')).toEqual({ name: 'Warm beige' })
    expect(noteInRooms([{}], '#d8c3a0')).toBeNull()
  })

  it('is set on a room without touching the room it was given, and the same words change nothing', () => {
    const room = { id: 1, wallColor: '#d8c3a0' }
    const named = withNote(room, '#D8C3A0', { name: 'Warm beige', code: '7841' })
    expect(named.colourNames).toEqual({ '#d8c3a0': { name: 'Warm beige', code: '7841' } })
    expect(room.colourNames).toBeUndefined()
    expect(named.wallColor).toBe('#d8c3a0') // (the colour itself is not touched)
    expect(withNote(named, '#d8c3a0', { name: 'Warm beige', code: '7841' })).toBe(named)
    expect(withNote(room, '#d8c3a0', null)).toBe(room)
    expect(withNote(room, 'nope', { name: 'x' })).toBe(room)
  })

  it('is taken away by writing nothing, and the room has no list at all once none is left', () => {
    const named = withNote({ id: 1 }, '#d8c3a0', { name: 'Warm beige' })
    const cleared = withNote(named, '#d8c3a0', { name: '', code: '' })
    expect('colourNames' in cleared).toBe(false)
    const two = withNote(named, '#112233', { code: 'X1' })
    expect(Object.keys(withNote(two, '#d8c3a0', null).colourNames)).toEqual(['#112233'])
  })

  it('keeps to a limit by letting the oldest go', () => {
    let room = { id: 1 }
    for (let i = 0; i < MAX_NOTES + 3; i += 1) room = withNote(room, `#0000${i.toString(16).padStart(2, '0')}`, { name: `Colour ${i}` })
    expect(Object.keys(room.colourNames)).toHaveLength(MAX_NOTES)
    expect(room.colourNames['#000000']).toBeUndefined()
    expect(room.colourNames[`#0000${(MAX_NOTES + 2).toString(16).padStart(2, '0')}`]).toBeDefined()
  })

  it('is read back from a file: real colours only, tidied, and nothing when none is left', () => {
    expect(cleanColourNames({ '#D8C3A0': { name: ' Beige ' }, junk: { name: 'x' }, '#112233': {} })).toEqual({ '#d8c3a0': { name: 'Beige' } })
    expect(cleanColourNames({ junk: 1 })).toBeUndefined()
    ;[null, 'x', 5, [1]].forEach((v) => expect(cleanColourNames(v)).toBeUndefined())
  })

  it('is what a screen reader hears for the swatch, in place of the rough name', () => {
    expect(colourDescription('#D8C3A0')).toBe('Currently beige (#d8c3a0)')
    expect(colourDescription('#D8C3A0', { name: 'Warm beige', code: 'AP 7841' })).toBe('Currently Warm beige, code AP 7841 (#d8c3a0)')
  })
})

describe('recent and favourite colours', () => {
  it('puts a colour first, once, and goes no further than the limit', () => {
    expect(pushColour(['#111111', '#222222'], '#222222', 5)).toEqual(['#222222', '#111111'])
    expect(pushColour(['#111111', '#222222', '#333333'], 'ABCDEF', 3)).toEqual(['#abcdef', '#111111', '#222222'])
    const list = ['#111111']
    expect(pushColour(list, 'nope', 3)).toBe(list)
  })

  it('is read back clean: real colours, no repeats, kept to the limit', () => {
    expect(cleanColourList(['#ABC', '#aabbcc', 'x', 5, '#112233'], 2)).toEqual(['#aabbcc', '#112233'])
    expect(cleanColourList('nope', 3)).toEqual([])
  })
})
