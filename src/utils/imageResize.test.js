import { describe, expect, it } from 'vitest'
import { fitWithin } from './imageResize'

describe('fitWithin', () => {
  it('shrinks the longer side to the limit and keeps proportions', () => {
    expect(fitWithin(4000, 3000, 1000)).toEqual({ width: 1000, height: 750 })
    expect(fitWithin(3000, 4000, 1000)).toEqual({ width: 750, height: 1000 })
  })

  it('never enlarges a small image', () => {
    expect(fitWithin(300, 200, 1000)).toEqual({ width: 300, height: 200 })
  })

  it('never collapses a very thin image to nothing', () => {
    expect(fitWithin(10000, 2, 1000).height).toBe(1)
  })
})
