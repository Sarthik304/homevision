import { describe, expect, it } from 'vitest'
import { copyName } from './designNames'

describe('copyName', () => {
  it('adds "copy" to a name', () => {
    expect(copyName('Plan A')).toBe('Plan A copy')
  })

  it('numbers the copy when that name is taken, whatever the capital letters', () => {
    expect(copyName('Plan A', ['Plan A', 'plan a COPY'])).toBe('Plan A copy 2')
    expect(copyName('Plan A', ['Plan A copy', 'Plan A copy 2'])).toBe('Plan A copy 3')
  })

  it('does not stack the word: a copy of a copy is a numbered copy of the original', () => {
    expect(copyName('Plan A copy', ['Plan A copy'])).toBe('Plan A copy 2')
    expect(copyName('Plan A copy 2', ['Plan A copy', 'Plan A copy 2'])).toBe('Plan A copy 3')
  })

  it('copes with a missing or blank name', () => {
    expect(copyName('')).toBe('Untitled design copy')
    expect(copyName(null)).toBe('Untitled design copy')
    expect(copyName('   ')).toBe('Untitled design copy')
  })
})
