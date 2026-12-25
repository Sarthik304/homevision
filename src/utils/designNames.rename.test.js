import { describe, expect, it } from 'vitest'
import { MAX_DESIGN_NAME, checkDesignName } from './designNames'

describe('checkDesignName', () => {
  it('gives the name back trimmed, with runs of spaces made single', () => {
    expect(checkDesignName('  Plan   A  ')).toEqual({ name: 'Plan A' })
    expect(checkDesignName('Plan\tA\nB')).toEqual({ name: 'Plan A B' })
  })

  it('asks for a name when there is none', () => {
    expect(checkDesignName('')).toEqual({ error: 'Give the design a name.' })
    expect(checkDesignName('   ')).toEqual({ error: 'Give the design a name.' })
    expect(checkDesignName(undefined)).toEqual({ error: 'Give the design a name.' })
    expect(checkDesignName(null)).toEqual({ error: 'Give the design a name.' })
  })

  it('allows a name of exactly the longest length, and says how long a longer one is', () => {
    expect(MAX_DESIGN_NAME).toBe(80)
    const longest = 'a'.repeat(MAX_DESIGN_NAME)
    expect(checkDesignName(longest)).toEqual({ name: longest })
    expect(checkDesignName(`${longest}b`).error).toBe('A name can be up to 80 characters. This one is 81.')
  })

  it('counts the length after the spaces are tidied', () => {
    const padded = `  ${'a'.repeat(MAX_DESIGN_NAME)}  `
    expect(checkDesignName(padded).name).toHaveLength(MAX_DESIGN_NAME)
  })
})
