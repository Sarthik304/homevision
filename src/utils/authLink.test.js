import { describe, expect, it, vi } from 'vitest'
import { clearAuthLink, readAuthLink } from './authLink'

describe('readAuthLink', () => {
  it('knows a password-reset link that carries its sign-in', () => {
    expect(readAuthLink({ hash: '#access_token=abc&expires_in=3600&refresh_token=def&token_type=bearer&type=recovery', search: '' })).toEqual({ kind: 'recovery' })
  })

  it('knows a link that has expired or been used', () => {
    const hash = '#error=access_denied&error_code=otp_expired&error_description=Email+link+is+invalid+or+has+expired'
    expect(readAuthLink({ hash, search: '' })).toEqual({ kind: 'problem' })
  })

  it('reads the same things when they come after a "?" instead of a "#"', () => {
    expect(readAuthLink({ hash: '', search: '?error=access_denied&error_code=otp_expired' })).toEqual({ kind: 'problem' })
  })

  it('knows the link in the email that confirms a new account, and does not take it for a password reset', () => {
    expect(readAuthLink({ hash: '#access_token=abc&refresh_token=def&token_type=bearer&type=signup', search: '' })).toEqual({ kind: 'confirmed' })
  })

  it('does not call a link confirmed when it carries no sign-in', () => {
    expect(readAuthLink({ hash: '#type=signup', search: '' })).toBeNull()
  })

  it('leaves every other address alone: a plain one, a shared plan, a shared design', () => {
    expect(readAuthLink({ hash: '', search: '' })).toBeNull()
    expect(readAuthLink({ hash: '#plan=abc123', search: '' })).toBeNull()
    expect(readAuthLink({ hash: '', search: '?design=1b9d6bcd-bbfd-4b2d-9b5d-ab8dfbbd4bed' })).toBeNull()
    expect(readAuthLink(undefined)).toBeNull()
  })
})

describe('clearAuthLink', () => {
  const windowAt = (pathname, search, hash) => ({ location: { pathname, search, hash }, history: { replaceState: vi.fn() } })

  it('takes what an email link left out of the address, so a refresh does not show it again', () => {
    const win = windowAt('/', '', '#error=access_denied&error_code=otp_expired')
    clearAuthLink(win)
    expect(win.history.replaceState).toHaveBeenCalledWith(null, '', '/')
  })

  it('keeps the rest of the address', () => {
    const win = windowAt('/app', '?design=abc&error=access_denied', '')
    clearAuthLink(win)
    expect(win.history.replaceState).toHaveBeenCalledWith(null, '', '/app?design=abc')
  })

  it('does nothing to an address with no link in it', () => {
    const win = windowAt('/', '?design=abc', '#plan=xyz')
    clearAuthLink(win)
    expect(win.history.replaceState).not.toHaveBeenCalled()
  })
})
