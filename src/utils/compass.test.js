import { describe, expect, it } from 'vitest'
import { bearingFrom, facingName, joinWords, planAngle, pointName, pointOf } from './compass'

describe('planAngle', () => {
  it('measures a direction on the plan clockwise from the top of it', () => {
    expect(planAngle(0, -1)).toBe(0) // up the page
    expect(planAngle(1, 0)).toBe(90) // to the right
    expect(planAngle(0, 1)).toBe(180) // down
    expect(planAngle(-1, 0)).toBe(270) // to the left
    expect(Math.round(planAngle(1, -1))).toBe(45)
  })
})

describe('bearingFrom and pointName', () => {
  it('turns a way on the plan into a way on the compass, whatever way north points', () => {
    expect(pointName(bearingFrom(0, 0))).toBe('north') // up, with north up
    expect(pointName(bearingFrom(90, 0))).toBe('east')
    expect(pointName(bearingFrom(180, 0))).toBe('south')
    expect(pointName(bearingFrom(270, 0))).toBe('west')
    expect(pointName(bearingFrom(0, 90))).toBe('west') // north to the right: up is west
    expect(pointName(bearingFrom(90, 90))).toBe('north')
    expect(pointName(bearingFrom(0, 180))).toBe('south')
    expect(pointName(bearingFrom(0, 40))).toBe('north-west') // 40 degrees: up is 40 degrees anticlockwise of north
  })

  it('divides the compass into eighths and wraps round', () => {
    expect(pointOf(0)).toBe(0)
    expect(pointOf(359)).toBe(0)
    expect(pointOf(22)).toBe(0)
    expect(pointOf(23)).toBe(1)
    expect(pointOf(-90)).toBe(6)
    expect(pointOf(720 + 135)).toBe(3)
  })
})

describe('facingName', () => {
  it('never guesses: no north, no direction', () => {
    expect(facingName(0, null)).toBeNull()
    expect(facingName(0, undefined)).toBeNull()
    expect(facingName(0, NaN)).toBeNull()
    expect(facingName(0, 0)).toBe('north')
    expect(facingName(0, 180)).toBe('south')
  })
})

describe('joinWords', () => {
  it('writes a list for a sentence', () => {
    expect(joinWords([])).toBe('')
    expect(joinWords(['east'])).toBe('east')
    expect(joinWords(['east', 'south'])).toBe('east and south')
    expect(joinWords(['north', 'east', 'south'])).toBe('north, east and south')
  })
})
