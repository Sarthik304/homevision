import { describe, expect, it } from 'vitest'
import colourName, { colourDescription } from './colourName'

describe('colourName', () => {
  it.each([
    ['#ffffff', 'white'],
    ['#000000', 'black'],
    ['#f4f1ed', 'off-white'], // the sample home's wall colour
    ['#888888', 'grey'],
    ['#dddddd', 'light grey'],
    ['#333333', 'dark grey'],
    ['#ff0000', 'red'],
    ['#0058a3', 'blue'],
    ['#8ecae6', 'light blue'],
    ['#0b2a4a', 'dark blue'],
    ['#2e8b57', 'green'],
    ['#c8a882', 'beige'], // wood-plank floor
    ['#6b4423', 'brown'],
    ['#fff', 'white'],
  ])('%s is %s', (hex, name) => expect(colourName(hex)).toBe(name))

  it('does not fail on something that is not a colour', () => {
    expect(colourName('')).toBe('a custom colour')
    expect(colourName(undefined)).toBe('a custom colour')
    expect(colourName('rebeccapurple')).toBe('a custom colour')
  })

  it('makes a sentence with the exact value after the name', () => {
    expect(colourDescription('#8ECAE6')).toBe('Currently light blue (#8ecae6)')
  })
})
