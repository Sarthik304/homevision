import { describe, expect, it } from 'vitest'
import { formatMoney, formatRange, formatSpan, groupDigits } from './costMoney'

const RUPEE = '\u20B9'

describe('digits grouped the Indian way with the rupee', () => {
  it.each([
    [0, '0'],
    [7, '7'],
    [999, '999'],
    [1000, '1,000'],
    [12345, '12,345'],
    [100000, '1,00,000'],
    [123456, '1,23,456'],
    [1234567, '12,34,567'],
    [12345678, '1,23,45,678'],
    [123456789, '12,34,56,789'],
    [1234567890, '1,23,45,67,890'],
  ])('%s is %s', (value, text) => expect(groupDigits(value, RUPEE)).toBe(text))
})

describe('digits grouped in threes with any other symbol, or none', () => {
  it.each([
    [999, '999'],
    [1000, '1,000'],
    [123456, '123,456'],
    [1234567, '1,234,567'],
    [1234567890, '1,234,567,890'],
  ])('%s is %s', (value, text) => {
    ;['$', '\u00A3', '\u20AC', ''].forEach((symbol) => expect(groupDigits(value, symbol)).toBe(text))
  })
})

describe('money', () => {
  it('has the symbol in front, and no decimals: rough figures in whole units', () => {
    expect(formatMoney(1234567, RUPEE)).toBe('\u20B912,34,567')
    expect(formatMoney(1234567, '$')).toBe('$1,234,567')
    expect(formatMoney(1234567.4, '\u00A3')).toBe('\u00A31,234,567')
    expect(formatMoney(1234567.5, '\u20AC')).toBe('\u20AC1,234,568')
    expect(formatMoney(1234, '')).toBe('1,234')
    expect(formatMoney(0, RUPEE)).toBe('\u20B90')
  })

  it('puts a minus before the symbol', () => {
    expect(formatMoney(-5000, RUPEE)).toBe('-\u20B95,000')
  })

  it('is a dash for no number, never NaN', () => {
    ;[null, undefined, NaN, Infinity, 'x'].forEach((bad) => expect(formatMoney(bad, RUPEE)).toBe('\u2014'))
  })
})

describe('a range', () => {
  it('says low to high, and one figure when they are the same', () => {
    expect(formatRange(1234567, 1400000, RUPEE)).toBe('\u20B912,34,567 to \u20B914,00,000')
    expect(formatRange(5000, 5000, '$')).toBe('$5,000')
    expect(formatRange(null, null, '$')).toBe('\u2014')
    expect(formatRange(5, null, '$')).toBe('\u2014')
  })

  it('has a short form for a narrow list', () => {
    expect(formatSpan(1000, 2000, '$')).toBe('$1,000 \u2013 $2,000')
    expect(formatSpan(1000, 1000, '$')).toBe('$1,000')
    expect(formatSpan(null, null, '$')).toBe('no rate')
  })
})
