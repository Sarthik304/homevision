// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { MAX_NAME, MAX_NOTE, MAX_RATE, MAX_RATE_KEYS, RATES_KEY, SYMBOLS, cleanRate, cleanRates, cleanText, emptyRates, parseRateText, rateCount, rateFromShown, rateText, rateToShown, rateUnit, readRates, withRate, writeRates } from './costRates'

beforeEach(() => localStorage.clear())
afterEach(() => vi.restoreAllMocks())

describe('a rate that can be used', () => {
  it('is a finite number from nothing up to the most there is', () => {
    expect(cleanRate(0)).toBe(0)
    expect(cleanRate(85.5)).toBe(85.5)
    expect(cleanRate(MAX_RATE)).toBe(MAX_RATE)
  })

  it('is not text, a negative, a number too big, or one that is not a number', () => {
    ;['85', '', null, undefined, -1, MAX_RATE + 1, NaN, Infinity, -Infinity, [], {}, true].forEach((bad) => expect(cleanRate(bad)).toBeNull())
  })
})

describe('cleaning what was kept', () => {
  it('starts empty, with the rupee, when there is nothing or it is not an object', () => {
    ;[undefined, null, 'rates', 5, [], true].forEach((raw) => expect(cleanRates(raw)).toEqual(emptyRates()))
    expect(emptyRates()).toEqual({ symbol: '\u20B9', name: '', note: '', rates: {} })
  })

  it('keeps good rates, with the side that was not typed as null', () => {
    const kept = cleanRates({ symbol: '$', name: 'Pune', note: 'From the quote', rates: { 'floor:marble': { low: 120, high: 150 }, paintIn: { low: 12 }, 'door:main': { high: 9000 }, brick: { low: 0, high: 0 } } })
    expect(kept.symbol).toBe('$')
    expect(kept.name).toBe('Pune')
    expect(kept.note).toBe('From the quote')
    expect(kept.rates).toEqual({ 'floor:marble': { low: 120, high: 150 }, paintIn: { low: 12, high: null }, 'door:main': { low: null, high: 9000 }, brick: { low: 0, high: 0 } })
  })

  it('drops rates that are text, negative, too big, not finite, or have nothing in them', () => {
    const kept = cleanRates({ rates: { a1: { low: '5', high: '6' }, a2: { low: -4, high: -1 }, a3: { low: 1e12 }, a4: { low: NaN }, a5: {}, a6: null, a7: 5, a8: [1, 2], a9: { low: -1, high: 7 } } })
    expect(kept.rates).toEqual({ a9: { low: null, high: 7 } })
  })

  it('drops keys that are not names of a kind of thing', () => {
    const kept = cleanRates({ rates: { '': { low: 1 }, ' x': { low: 1 }, '<script>': { low: 1 }, [`k${'x'.repeat(80)}`]: { low: 1 }, __proto__: { low: 1 }, 'furn:ceiling-light': { low: 1 } } })
    expect(Object.keys(kept.rates)).toEqual(['furn:ceiling-light'])
  })

  it('knows only the symbols on offer, and the rupee when it is something else', () => {
    SYMBOLS.forEach(({ symbol }) => expect(cleanRates({ symbol }).symbol).toBe(symbol))
    expect(cleanRates({ symbol: '\u00A5' }).symbol).toBe('\u20B9')
    expect(cleanRates({ symbol: 5 }).symbol).toBe('\u20B9')
    expect(cleanRates({ symbol: '' }).symbol).toBe('') // (no symbol is a choice)
  })

  it('keeps the name and the note short, as plain text', () => {
    const kept = cleanRates({ name: `  A  ${'long '.repeat(40)}`, note: 'x'.repeat(MAX_NOTE + 50) })
    expect(kept.name.length).toBeLessThanOrEqual(MAX_NAME)
    expect(kept.name.startsWith('A long')).toBe(true)
    expect(kept.note).toHaveLength(MAX_NOTE)
    expect(cleanRates({ name: 5, note: { a: 1 } })).toMatchObject({ name: '', note: '' })
  })

  it('takes control characters out of the name, and out of the note except its line breaks', () => {
    expect(cleanText('a\u0000b\u001Fc\u007Fd', 20)).toBe('a b c d')
    expect(cleanText('one\r\ntwo\rthree\nfour\ttab\u0001x', 100, true)).toBe('one\ntwo\nthree\nfour tab x')
    expect(cleanText('line\nbreak', 100)).toBe('line break') // (a name is one line)
  })

  it('keeps no more kinds than there is room for', () => {
    const rates = Object.fromEntries(Array.from({ length: MAX_RATE_KEYS + 100 }, (_, i) => [`k${i}`, { low: 1, high: 2 }]))
    expect(Object.keys(cleanRates({ rates }).rates)).toHaveLength(MAX_RATE_KEYS)
  })
})

describe('keeping them in this browser', () => {
  it('reads back what was written, cleaned', () => {
    const rates = { symbol: '\u00A3', name: 'Mine', note: 'n', rates: { paintIn: { low: 10, high: 14 } } }
    expect(writeRates(rates)).toBe(true)
    expect(readRates()).toEqual(rates)
    expect(JSON.parse(localStorage.getItem(RATES_KEY)).rates.paintIn).toEqual({ low: 10, high: 14 })
  })

  it('writes only clean rates, whatever it is given', () => {
    writeRates({ symbol: '?', rates: { paintIn: { low: -5, high: 'x' }, brick: { low: 3, high: null } } })
    expect(readRates()).toEqual({ symbol: '\u20B9', name: '', note: '', rates: { brick: { low: 3, high: null } } })
  })

  it('reads nothing, not an error, when there is nothing, it is not JSON, or it is damaged', () => {
    expect(readRates()).toEqual(emptyRates())
    localStorage.setItem(RATES_KEY, '{not json')
    expect(readRates()).toEqual(emptyRates())
    localStorage.setItem(RATES_KEY, JSON.stringify({ symbol: '$', rates: { paintIn: { low: '5', high: -2 }, brick: { low: 4 } } }))
    expect(readRates()).toEqual({ symbol: '$', name: '', note: '', rates: { brick: { low: 4, high: null } } })
  })

  it('says so when the browser will not keep them (blocked or full), and reads nothing when it will not give them', () => {
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new Error('full')
    })
    expect(writeRates(emptyRates())).toBe(false)
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new Error('blocked')
    })
    expect(readRates()).toEqual(emptyRates())
  })

  it('is not in the plan: it has its own key and nothing else is written', () => {
    writeRates({ rates: { paintIn: { low: 1, high: 2 } } })
    expect(Object.keys(localStorage)).toEqual(['homevision:rates'])
  })
})

describe('setting one rate', () => {
  it('sets a side, keeps the other, and takes a kind out when neither is left', () => {
    let rates = emptyRates()
    rates = withRate(rates, 'paintIn', 'low', 10)
    expect(rates.rates).toEqual({ paintIn: { low: 10, high: null } })
    rates = withRate(rates, 'paintIn', 'high', 14)
    expect(rates.rates.paintIn).toEqual({ low: 10, high: 14 })
    rates = withRate(rates, 'paintIn', 'low', null)
    expect(rates.rates.paintIn).toEqual({ low: null, high: 14 })
    rates = withRate(rates, 'paintIn', 'high', null)
    expect(rates.rates).toEqual({})
    expect(rateCount(rates)).toBe(0)
  })

  it('does not change what it was given, and keeps zero as a rate', () => {
    const before = withRate(emptyRates(), 'brick', 'low', 0)
    const after = withRate(before, 'brick', 'high', 5)
    expect(before.rates.brick).toEqual({ low: 0, high: null })
    expect(after.rates.brick).toEqual({ low: 0, high: 5 })
    expect(rateCount(after)).toBe(1)
  })
})

describe('the unit a rate is typed in', () => {
  it('is the plan\'s unit, except that inches show square feet', () => {
    expect(['m', 'ft', 'yd', 'in'].map(rateUnit)).toEqual(['m', 'ft', 'yd', 'ft'])
  })

  it.each(['m', 'ft', 'yd', 'in'])('comes back as typed after being kept and shown again, in %s', (unit) => {
    ;[85, 0.5, 1234.5678, 12, 0, 100000, 0.0125].forEach((typed) => {
      const kept = rateFromShown('area', typed, unit)
      expect(rateToShown('area', kept, unit)).toBe(typed)
      expect(rateText('area', kept, unit)).toBe(String(typed))
    })
  })

  it('keeps a rate per square metre whatever it was typed in, so the unit never changes the money', () => {
    const perSquareFoot = rateFromShown('area', 85, 'ft')
    near(perSquareFoot, 85 / 0.09290304)
    // the same stored rate said in the other units
    near(rateToShown('area', perSquareFoot, 'm'), 914.9, 1)
    near(rateToShown('area', perSquareFoot, 'yd'), 765, 3)
    near(rateToShown('area', perSquareFoot, 'in'), 85) // (a plan in inches shows square feet)
    expect(rateFromShown('area', 100, 'm')).toBe(100)
  })

  it('does not convert a rate per piece', () => {
    ;['m', 'ft', 'yd', 'in'].forEach((unit) => {
      expect(rateFromShown('count', 9000, unit)).toBe(9000)
      expect(rateToShown('count', 9000, unit)).toBe(9000)
    })
  })

  it('shows nothing for no rate', () => {
    expect(rateText('area', null, 'ft')).toBe('')
    expect(rateText('area', undefined, 'ft')).toBe('')
    expect(rateText('count', 0, 'ft')).toBe('0')
  })
})

function near(value, expected, places = 6) {
  expect(value).toBeCloseTo(expected, places)
}

describe('reading what was typed in a rate field', () => {
  it('reads numbers, a number with a point, and a point on its way to being one', () => {
    expect(parseRateText('85')).toEqual({ ok: true, value: 85 })
    expect(parseRateText('85.')).toEqual({ ok: true, value: 85 })
    expect(parseRateText('.5')).toEqual({ ok: true, value: 0.5 })
    expect(parseRateText('0')).toEqual({ ok: true, value: 0 })
    expect(parseRateText('12.75')).toEqual({ ok: true, value: 12.75 })
  })

  it('reads an empty field, or only a point, as no rate yet (nothing is lost while typing)', () => {
    expect(parseRateText('')).toEqual({ ok: true, value: null })
    expect(parseRateText('  ')).toEqual({ ok: true, value: null })
    expect(parseRateText('.')).toEqual({ ok: true, value: null })
    expect(parseRateText(undefined)).toEqual({ ok: true, value: null })
  })

  it('ignores commas and spaces, as in 1,200 or 1 200', () => {
    expect(parseRateText('1,200')).toEqual({ ok: true, value: 1200 })
    expect(parseRateText('12,34,567.5')).toEqual({ ok: true, value: 1234567.5 })
    expect(parseRateText('1 200')).toEqual({ ok: true, value: 1200 })
  })

  it('does not read what is not a number', () => {
    ;['abc', '-5', '1.2.3', '5e3', '\u20B95', '1/2', 'NaN'].forEach((text) => expect(parseRateText(text)).toEqual({ ok: false }))
  })
})
