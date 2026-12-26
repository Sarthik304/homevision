import { describe, expect, it } from 'vitest'
import { passwordUpdateOutcome, resetRequestOutcome, resetSentText } from './authMessages'

describe('resetRequestOutcome', () => {
  it('counts a request that went through as made', () => {
    expect(resetRequestOutcome(null)).toEqual({ ok: true })
  })

  it('counts "asked again too soon" as made too: that answer is only given for an address with an account, so showing it would give the account away', () => {
    const tooSoon = { status: 429, code: 'over_email_send_rate_limit', message: 'For security purposes, you can only request this after 52 seconds.' }
    expect(resetRequestOutcome(tooSoon)).toEqual({ ok: true })
  })

  it('says plainly when the server cannot be reached', () => {
    expect(resetRequestOutcome({ name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch' }).message).toMatch(/connection/)
  })

  it('says plainly when too many emails are being sent', () => {
    const outcome = resetRequestOutcome({ status: 429, message: 'email rate limit exceeded' })
    expect(outcome.ok).toBe(false)
    expect(outcome.message).toMatch(/few minutes/)
  })

  it('says something plain for anything else, never the server\'s own words', () => {
    const outcome = resetRequestOutcome({ status: 500, message: 'Error sending recovery email: smtp: connection refused' })
    expect(outcome.ok).toBe(false)
    expect(outcome.message).not.toMatch(/smtp/)
  })

  it('is worded the same whatever address was typed (only the address itself is repeated)', () => {
    expect(resetSentText('a@b.com').replace('a@b.com', '')).toBe(resetSentText('someone@else.org').replace('someone@else.org', ''))
    expect(resetSentText('a@b.com')).toMatch(/If there is an account/)
  })
})

describe('passwordUpdateOutcome', () => {
  it('says a password that is the same as the old one is the same', () => {
    expect(passwordUpdateOutcome({ code: 'same_password', message: 'New password should be different from the old password.' }).message).toMatch(/already have/)
  })

  it('turns a weak-password refusal into advice', () => {
    expect(passwordUpdateOutcome({ code: 'weak_password', message: 'Password is known to be weak', reasons: ['pwned'] }).message).toMatch(/leaked/)
    expect(passwordUpdateOutcome({ code: 'weak_password', message: 'weak', reasons: ['length'] }).message).toMatch(/at least 6/)
    expect(passwordUpdateOutcome({ code: 'weak_password', message: 'weak', reasons: [] }).message).toMatch(/longer/)
  })

  it('knows when the sign-in itself has run out (an old or used link), so the form cannot work again', () => {
    const outcome = passwordUpdateOutcome({ name: 'AuthSessionMissingError', message: 'Auth session missing!' })
    expect(outcome.expired).toBe(true)
    expect(outcome.message).toMatch(/new link|sign in again/)
  })

  it('asks for a fresh sign-in when Supabase wants one before a change', () => {
    const outcome = passwordUpdateOutcome({ code: 'reauthentication_needed', message: 'Password update requires reauthentication' })
    expect(outcome.expired).toBe(false)
    expect(outcome.message).toMatch(/sign in again/)
  })

  it('says plainly when the server cannot be reached', () => {
    expect(passwordUpdateOutcome({ name: 'AuthRetryableFetchError', status: 0, message: 'Failed to fetch' }).message).toMatch(/connection/)
  })
})
