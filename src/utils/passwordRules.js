// The one rule for a new password, shared by the sign-up form, the "choose a new password" form and Account, so the three
// cannot disagree. It matches Supabase's own default minimum (6); a project set up with a stricter rule says so itself, and
// that message is shown (see authMessages.js).
export const MIN_PASSWORD_LENGTH = 6

export const PASSWORD_HINT = `At least ${MIN_PASSWORD_LENGTH} characters.`

// what is wrong with a new password and its repeat, in plain words, or null when it is fine
export function checkNewPassword(password, confirm) {
  if (password.length < MIN_PASSWORD_LENGTH) return `Your password needs at least ${MIN_PASSWORD_LENGTH} characters.`
  if (password !== confirm) return "The two passwords don't match. Type the same one in both boxes."
  return null
}
