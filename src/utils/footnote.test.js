import { describe, expect, it } from 'vitest'
import { footnoteHeight, footnoteSize, paintFootnote, wrapLines } from './footnote'

const measure = (line) => line.length * 10 // every character 10 px wide

describe('wrapLines', () => {
  it('keeps a short text on one line', () => {
    expect(wrapLines('not a drawing', 500, measure)).toEqual(['not a drawing'])
  })

  it('breaks between words so that no line is wider than the space', () => {
    const lines = wrapLines('measure on site and check every dimension', 150, measure)
    expect(lines.join(' ')).toBe('measure on site and check every dimension')
    lines.forEach((line) => expect(measure(line)).toBeLessThanOrEqual(150))
    expect(lines.length).toBeGreaterThan(1)
  })

  it('lets a word wider than the space stand alone rather than lose it', () => {
    expect(wrapLines('a verylongwordindeed b', 50, measure)).toEqual(['a', 'verylongwordindeed', 'b'])
  })

  it('is no lines for no text, and ignores extra spaces', () => {
    expect(wrapLines('', 100, measure)).toEqual([])
    expect(wrapLines('  a   b ', 500, measure)).toEqual(['a b'])
  })
})

describe('paintFootnote', () => {
  const fakeContext = () => {
    const calls = []
    return {
      calls,
      measureText: (line) => ({ width: measure(line) }),
      fillText: (...args) => calls.push(args),
      set font(value) { this._font = value },
      set fillStyle(value) { this._fill = value },
      set textAlign(value) {},
      set textBaseline(value) {},
    }
  }

  it('writes each line centred, the last one nearest the bottom', () => {
    const ctx = fakeContext()
    paintFootnote(ctx, { width: 400, height: 300 }, 'measure on site and check every dimension with your architect', { color: '#000', size: 10 })
    expect(ctx.calls.length).toBeGreaterThan(1)
    ctx.calls.forEach(([, x]) => expect(x).toBe(200))
    const ys = ctx.calls.map(([, , y]) => y)
    expect(ys).toEqual([...ys].sort((a, b) => a - b)) // top to bottom
    expect(Math.max(...ys)).toBeLessThan(300)
  })
})

describe('footnoteHeight', () => {
  it('takes more room the narrower the picture', () => {
    const text = 'measure on site and check every dimension with your architect'
    expect(footnoteHeight(text, 200, 10, measure)).toBeGreaterThan(footnoteHeight(text, 2000, 10, measure))
  })
})

describe('footnoteSize', () => {
  it('never goes below 11 px and grows with a wide picture', () => {
    expect(footnoteSize(300)).toBe(11)
    expect(footnoteSize(1800)).toBe(20)
  })
})
