import { describe, expect, it } from 'vitest'
import { checkNewPassword, MIN_PASSWORD_LENGTH } from './passwordRules'

describe('checkNewPassword', () => {
  it('accepts a password of the minimum length that is typed twice the same', () => {
    expect(checkNewPassword('a'.repeat(MIN_PASSWORD_LENGTH), 'a'.repeat(MIN_PASSWORD_LENGTH))).toBeNull()
  })

  it('says a short password is too short, in plain words that give the number', () => {
    expect(checkNewPassword('abc', 'abc')).toBe(`Your password needs at least ${MIN_PASSWORD_LENGTH} characters.`)
  })

  it('says when the two boxes differ (and checks length first)', () => {
    expect(checkNewPassword('secret1', 'secret2')).toMatch(/don't match/)
    expect(checkNewPassword('abc', 'abd')).toMatch(/at least/)
  })

  it('matches the sign-up rule (Supabase\'s default minimum of 6)', () => {
    expect(MIN_PASSWORD_LENGTH).toBe(6)
  })
})
