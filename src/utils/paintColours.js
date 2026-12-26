// Colours as people and painters talk about them: the colour itself is always a hex ("#d8c3a0"), saved as it always was; a NAME and a CODE
// ("Warm beige", "code 7841") are notes about that hex, kept with the room (`room.colourNames`, { "#d8c3a0": { name, code } }) and shown next to
// the colour. A note belongs to a hex, so it shows exactly while the colour is that hex and goes quiet the moment the colour is changed
// to another (it is never wrong, and a colour with no note just shows its hex). Framework-free, for testing.

export const MAX_NAME_LENGTH = 40
export const MAX_CODE_LENGTH = 24
export const MAX_NOTES = 24 // per room: the colours a room has are a handful; this only stops a hand-made file from growing one without end

const HEX = /^#?([0-9a-f]{3}|[0-9a-f]{6})$/i
const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

// "#D8C3A0", "d8c3a0" and "#dc4" are all colours: -> "#d8c3a0" (lower case, six digits), or null when it is not one
export function normalizeHex(value) {
  if (typeof value !== 'string') return null
  const match = HEX.exec(value.trim())
  if (!match) return null
  const six = match[1].length === 3 ? [...match[1]].map((c) => c + c).join('') : match[1]
  return `#${six.toLowerCase()}`
}

export function hexToRgb(hex) {
  const full = normalizeHex(hex)
  if (!full) return null
  return { r: parseInt(full.slice(1, 3), 16), g: parseInt(full.slice(3, 5), 16), b: parseInt(full.slice(5, 7), 16) }
}

const channel = (value) => Math.max(0, Math.min(255, Math.round(Number(value))))

// three numbers from 0 to 255 -> "#rrggbb"; null when one is not a number
export function rgbToHex({ r, g, b }) {
  const parts = [r, g, b]
  if (parts.some((v) => v === '' || v === null || v === undefined || !Number.isFinite(Number(v)))) return null
  return `#${parts.map((v) => channel(v).toString(16).padStart(2, '0')).join('')}`
}

// text a person typed, kept to a name or a code: one line, no stray spaces, no longer than it should be
const oneLine = (value, max) => (typeof value === 'string' ? value.replace(/\s+/g, ' ').trim().slice(0, max) : '')

// { name?, code? } with only what is written, or null when neither is
export function cleanNote(note) {
  if (!isObject(note)) return null
  const name = oneLine(note.name, MAX_NAME_LENGTH)
  const code = oneLine(note.code, MAX_CODE_LENGTH)
  return name || code ? { ...(name ? { name } : {}), ...(code ? { code } : {}) } : null
}

// a room's notes as they were loaded: only those about a real colour and with something written; undefined when there are none
export function cleanColourNames(value) {
  if (!isObject(value)) return undefined
  const out = {}
  Object.keys(value).forEach((key) => {
    const hex = normalizeHex(key)
    const note = cleanNote(value[key])
    if (hex && note && Object.keys(out).length < MAX_NOTES) out[hex] = note
  })
  return Object.keys(out).length > 0 ? out : undefined
}

// the note about `hex` in this room: { name?, code? }, or null
export const noteOf = (room, hex) => {
  const key = normalizeHex(hex)
  return key ? (room?.colourNames?.[key] ?? null) : null
}

// the first note about `hex` in any of these rooms (rooms that paint the same colour may have been given different words: the first wins)
export const noteInRooms = (rooms, hex) => rooms.map((room) => noteOf(room, hex)).find(Boolean) ?? null

// "Warm beige, code 7841" (either part alone when that is all there is); '' for no note
export function noteText(note) {
  if (!note) return ''
  return [note.name, note.code ? `code ${note.code}` : ''].filter(Boolean).join(', ')
}

// the room with its note about `hex` set to `note` (null or empty: taken away). The room itself when nothing would change.
export function withNote(room, hex, note) {
  const key = normalizeHex(hex)
  if (!key) return room
  const kept = cleanNote(note)
  const now = room.colourNames?.[key] ?? null
  if (JSON.stringify(now) === JSON.stringify(kept)) return room
  const next = { ...(room.colourNames ?? {}) }
  delete next[key]
  if (kept) next[key] = kept // (a changed note moves to the end, so the oldest are the ones dropped past the limit)
  const keys = Object.keys(next)
  keys.slice(0, Math.max(0, keys.length - MAX_NOTES)).forEach((k) => delete next[k])
  const { colourNames: _unused, ...rest } = room // eslint-disable-line no-unused-vars
  return Object.keys(next).length > 0 ? { ...rest, colourNames: next } : rest
}

// ---- the colours a person has used lately, and the ones they keep (both live in this browser: see store/useColourStore.js)

export const MAX_RECENT = 10
export const MAX_FAVOURITES = 16

// the list with `hex` first and no repeats, no longer than `max`
export function pushColour(list, hex, max) {
  const key = normalizeHex(hex)
  if (!key) return list
  return [key, ...list.filter((h) => h !== key)].slice(0, max)
}

// a stored list read back: only real colours, no repeats, no longer than `max`
export function cleanColourList(value, max) {
  if (!Array.isArray(value)) return []
  const seen = new Set()
  const out = []
  value.forEach((item) => {
    const hex = normalizeHex(item)
    if (hex && !seen.has(hex) && out.length < max) {
      seen.add(hex)
      out.push(hex)
    }
  })
  return out
}
