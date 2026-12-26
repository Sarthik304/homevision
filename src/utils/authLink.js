// What an email link from Supabase leaves in the address when it opens the app. With the sign-in flow this app uses, a good
// password-reset link arrives as ".../#access_token=…&type=recovery", and one that has expired or been used already as
// ".../#error=access_denied&error_code=otp_expired&error_description=…" (an address using the other flow carries the same in
// the part after "?"). Supabase's own code reads the good one and signs the person in; this reads it too, only to know what
// the link was for, so the screen can ask for a new password, or say the link no longer works.

export const LINK_PROBLEM_MESSAGE = 'This link has expired, or it has already been used. Each link works only once, and only for a short while.'

function paramsIn({ hash = '', search = '' }) {
  const params = {}
  const read = (text) => {
    try {
      new URLSearchParams(text.replace(/^[#?]/, '')).forEach((value, key) => {
        params[key] = value
      })
    } catch {
      // (not a list of name=value pairs: nothing to read)
    }
  }
  read(hash)
  read(search) // (as in Supabase: the part after "?" wins)
  return params
}

// -> { kind: 'recovery' } for a password-reset link that carries its sign-in, { kind: 'confirmed' } for the link in the email that
// confirms a new account (it signs the person in), { kind: 'problem' } for a link that failed, or null for any other address
export function readAuthLink(location) {
  const params = paramsIn(location ?? {})
  if (params.error || params.error_code || params.error_description) return { kind: 'problem' }
  if (params.access_token && params.type === 'recovery') return { kind: 'recovery' }
  if (params.access_token && params.type === 'signup') return { kind: 'confirmed' }
  return null
}

const LEFTOVERS = ['error', 'error_code', 'error_description', 'access_token', 'refresh_token', 'expires_in', 'expires_at', 'token_type', 'type', 'provider_token']

// takes what the link left in the address away, so a refresh does not show the same message again
export function clearAuthLink(win = window) {
  const { hash, search, pathname } = win.location
  const inHash = paramsIn({ hash })
  const inSearch = paramsIn({ search })
  const touched = (params) => LEFTOVERS.some((key) => key in params)
  if (!touched(inHash) && !touched(inSearch)) return
  const kept = new URLSearchParams(search.replace(/^\?/, ''))
  LEFTOVERS.forEach((key) => kept.delete(key))
  const query = kept.toString()
  win.history.replaceState(null, '', `${pathname}${query ? `?${query}` : ''}`)
}
