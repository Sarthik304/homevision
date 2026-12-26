// What Supabase's errors become on screen: plain words, and for "forgot password", words that are the same whether or not the
// address has an account, so asking cannot be used to find out who has one.

import { MIN_PASSWORD_LENGTH } from './passwordRules'

// shown for every address once the request has gone through. Supabase sends no email, and says nothing different, for an
// address with no account; this says no more than it does.
export const RESET_SENT_TITLE = 'Check your email'
export const resetSentText = (email) =>
  `If there is an account for ${email}, we have sent it a link to choose a new password. It can take a minute or two to arrive, so look in your spam folder too. The link works once, and only for a short while.`

const text = (error) => `${error?.message ?? ''}`.toLowerCase()
const isOffline = (error) => error?.status === 0 || error?.name === 'AuthRetryableFetchError' || /failed to fetch|network|load failed/.test(text(error))

// -> { ok: true } when the request counts as made (an address that was asked for a moment ago counts too: Supabase answers that
// one only for an address that has an account, so showing it would give the answer away), or { ok: false, message }
export function resetRequestOutcome(error) {
  if (!error) return { ok: true }
  if (isOffline(error)) return { ok: false, message: "We couldn't reach the server. Check your connection and try again." }
  if (/security purposes|only request this after/.test(text(error))) return { ok: true }
  if (error.status === 429 || /rate limit|too many/.test(text(error))) {
    return { ok: false, message: 'Lots of emails are being sent right now. Wait a few minutes, then try again.' }
  }
  return { ok: false, message: "We couldn't send the email just now. Please try again in a moment." }
}

// -> { message, expired } for a password that could not be changed. `expired`: the sign-in (from the email link, or an old one)
// is no longer good, so trying again with the same form cannot work.
export function passwordUpdateOutcome(error) {
  const code = error?.code ?? ''
  const said = text(error)
  if (code === 'same_password' || /different from the old password/.test(said)) {
    return { message: "That is the password you already have. Choose a new one.", expired: false }
  }
  if (code === 'weak_password' || /weak|at least \d+ characters|should contain/.test(said)) {
    const reasons = Array.isArray(error?.reasons) ? error.reasons : []
    if (reasons.includes('pwned')) return { message: 'That password has appeared in a list of leaked passwords. Choose a different one.', expired: false }
    if (reasons.length === 1 && reasons[0] === 'length') return { message: `Your password needs at least ${MIN_PASSWORD_LENGTH} characters.`, expired: false }
    return { message: 'That password is too easy to guess. Try a longer one, with a mix of letters and numbers.', expired: false }
  }
  if (code === 'session_not_found' || code === 'session_expired' || error?.name === 'AuthSessionMissingError' || /session missing|session.*(expired|not found)/.test(said)) {
    return { message: 'Your sign-in has run out. Ask for a new link, or sign in again.', expired: true }
  }
  if (code === 'reauthentication_needed' || /reauthenticat/.test(said)) {
    return { message: 'For your safety, sign out and sign in again, then change your password.', expired: false }
  }
  if (isOffline(error)) return { message: "We couldn't reach the server. Check your connection and try again.", expired: false }
  if (error?.status === 429 || /rate limit|too many/.test(said)) return { message: 'Too many tries just now. Wait a minute, then try again.', expired: false }
  return { message: "We couldn't change your password just now. Please try again in a moment.", expired: false }
}
