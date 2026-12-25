// What "My designs" does with the list it has: find designs by name, put them in order, and say in plain words when each was
// last edited and whether its link is on. Only sums and words, apart from the screen, for testing.
import { expiryTag, linkState } from './shareExpiry'

export const SORT_CHOICES = [
  { key: 'newest', label: 'Last edited' },
  { key: 'oldest', label: 'Oldest edited' },
  { key: 'name', label: 'Name A–Z' },
  { key: 'name-desc', label: 'Name Z–A' },
  { key: 'shared', label: 'Shared first' },
]
export const DEFAULT_SORT = 'newest'

const time = (design) => {
  const t = Date.parse(design.updated_at)
  return Number.isFinite(t) ? t : 0
}
const byName = (a, b) => (a.name ?? '').localeCompare(b.name ?? '', undefined, { sensitivity: 'base', numeric: true })
const newestFirst = (a, b) => time(b) - time(a)

// designs whose name has every word typed (whatever the capital letters); all of them for an empty search
export function searchDesigns(designs, query) {
  const words = (query ?? '').toLowerCase().split(/\s+/).filter(Boolean)
  if (words.length === 0) return designs
  return designs.filter((design) => {
    const name = (design.name ?? '').toLowerCase()
    return words.every((word) => name.includes(word))
  })
}

// a sorted copy (the list in the store is left as it is). Ties fall back to the most recently edited first.
export function sortDesigns(designs, key = DEFAULT_SORT, now = Date.now()) {
  const rank = { live: 0, expired: 1, off: 2 }
  const compare = {
    newest: newestFirst,
    oldest: (a, b) => time(a) - time(b),
    name: (a, b) => byName(a, b) || newestFirst(a, b),
    'name-desc': (a, b) => byName(b, a) || newestFirst(a, b),
    shared: (a, b) => rank[linkState(a, now)] - rank[linkState(b, now)] || newestFirst(a, b),
  }[key] ?? newestFirst
  return [...designs].sort((a, b) => compare(a, b) || newestFirst(a, b))
}

const plural = (count, one, many = `${one}s`) => `${count} ${count === 1 ? one : many}`
const startOfDay = (ms) => new Date(ms).setHours(0, 0, 0, 0)

// "Edited just now" / "Edited 5 min ago" / "Edited 3 hours ago" / "Edited yesterday" / "Edited 4 days ago" / "Edited 12 Dec 2026"
export function editedText(iso, now = Date.now(), locale) {
  const at = Date.parse(iso)
  if (!Number.isFinite(at)) return ''
  const minutes = Math.floor((now - at) / 60000)
  if (minutes < 1) return 'Edited just now' // (also a clock that is a little behind the server's)
  const days = Math.round((startOfDay(now) - startOfDay(at)) / 86400000)
  if (days <= 0) return minutes < 60 ? `Edited ${minutes} min ago` : `Edited ${plural(Math.floor(minutes / 60), 'hour')} ago`
  if (days === 1) return 'Edited yesterday'
  if (days < 7) return `Edited ${days} days ago`
  return `Edited ${new Date(at).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric' })}`
}

// the exact time, for a tooltip
export function editedFullText(iso, locale) {
  const at = Date.parse(iso)
  return Number.isFinite(at) ? new Date(at).toLocaleString(locale, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' }) : ''
}

// -> { state: 'off' | 'live' | 'expired', text } for the card: whether its link is on, and until when
export function shareStatus(design, now = Date.now(), locale) {
  const state = linkState(design, now)
  if (state === 'off') return { state, text: 'Not shared' }
  if (state === 'expired') return { state, text: 'Link expired' }
  const until = expiryTag(design, now, locale)
  return { state, text: until ? `Shared by link, ${until}` : 'Shared by link' }
}

// "6 rooms · 2 floors" (a plan with no rooms: "No rooms yet")
export function roomsText({ roomCount, floors }) {
  if (!roomCount) return 'No rooms yet'
  return floors > 1 ? `${plural(roomCount, 'room')} · ${plural(floors, 'floor')}` : plural(roomCount, 'room')
}
