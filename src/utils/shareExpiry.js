// What the owner of a shared design can say about its link — how long it keeps working — and what they are told about it:
// whether it works, until when, and how often it has been opened. The dates and counts live on the design's row (see
// supabase/schema.sql); this is the words and the sums, apart from the screen, for testing.

export const EXPIRY_CHOICES = [
  { key: 'never', label: 'Until I turn sharing off', days: null },
  { key: '1', label: '1 day', days: 1 },
  { key: '7', label: '7 days', days: 7 },
  { key: '30', label: '30 days', days: 30 },
]

const DAY_MS = 24 * 60 * 60 * 1000

// the moment (an ISO string) a link made now with this choice stops working; null for one that never does
export function expiryFor(key, now = Date.now()) {
  const days = EXPIRY_CHOICES.find((choice) => choice.key === key)?.days
  return days ? new Date(now + days * DAY_MS).toISOString() : null
}

// a database that has not been given the latest supabase/schema.sql sends designs without these fields
export const supportsLinkControls = (design) => 'share_expires_at' in design

// 'off' (not shared), 'expired' (shared, but its time has passed) or 'live'
export function linkState(design, now = Date.now()) {
  if (!design.is_public) return 'off'
  return design.share_expires_at && Date.parse(design.share_expires_at) <= now ? 'expired' : 'live'
}

const when = (iso, locale) => new Date(iso).toLocaleString(locale, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' })

// "Works until 3 Jan 2027, 2:30 pm" / "Expired on …" / "Works until you turn sharing off"
export function expiryText(design, now = Date.now(), locale) {
  const state = linkState(design, now)
  if (state === 'expired') return `This link stopped working on ${when(design.share_expires_at, locale)}`
  return design.share_expires_at ? `This link works until ${when(design.share_expires_at, locale)}` : 'This link works until you turn sharing off'
}

// "Not opened yet" / "Opened once, last on …" / "Opened 3 times, last on …"
export function opensText(design, locale) {
  const count = design.share_open_count ?? 0
  if (count === 0) return 'Not opened yet'
  const last = design.share_last_opened_at ? `, last on ${when(design.share_last_opened_at, locale)}` : ''
  return `${count === 1 ? 'Opened once' : `Opened ${count} times`}${last}`
}

// a short note for the list of designs: "until 3 Jan" / "expired" / "" (the usual, no end)
export function expiryTag(design, now = Date.now(), locale) {
  if (linkState(design, now) === 'expired') return 'link expired'
  return design.share_expires_at ? `until ${new Date(design.share_expires_at).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}` : ''
}
