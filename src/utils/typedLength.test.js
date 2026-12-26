import { describe, expect, it } from 'vitest'
import { parseTypedLength, showPosition } from './typedLength'

describe('a length typed into a field', () => {
  it('is read in the plan’s unit and kept in metres', () => {
    expect(parseTypedLength('10', 'ft')).toBe(3.048)
    expect(parseTypedLength('2.5', 'm')).toBe(2.5)
    expect(parseTypedLength('36', 'in')).toBe(0.9144)
    expect(parseTypedLength('1', 'yd')).toBe(0.9144)
  })

  it('takes a comma for the point, spaces round it, and a minus sign', () => {
    expect(parseTypedLength(' 12,5 ', 'm')).toBe(12.5)
    expect(parseTypedLength('-3', 'm')).toBe(-3)
    expect(parseTypedLength('.5', 'm')).toBe(0.5)
  })

  it('is null for anything that is not a number', () => {
    ;['', '   ', 'abc', '1.2.3', '12 ft', '--1', null, undefined].forEach((text) => expect(parseTypedLength(text, 'm')).toBeNull())
  })
})

describe('showing a position', () => {
  it('is the number in the plan’s unit, fine enough to see an inch or a centimetre, with no trailing zeros', () => {
    expect(showPosition(3.048, 'ft')).toBe('10')
    expect(showPosition(3.0734, 'ft')).toBe('10.083')
    expect(showPosition(1.01, 'm')).toBe('1.01')
    expect(showPosition(0, 'm')).toBe('0')
    expect(showPosition(0.0254, 'in')).toBe('1')
  })
})
