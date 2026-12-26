// The brief: what the person wants from their home, in their own words, to hand to an architect together with the plan. It belongs to
// the design, like which way north points: it is kept with the plan in the browser, in a saved design, in a plan file and in a plan
// link, and is nothing but short pieces of text and a few small numbers. A plan link carries the plan in the address, so the whole
// brief is kept short (BRIEF_MAX_CHARS of text in all). `null` means "no brief", which is what every plan made before this existed has.
//
// It is text from outside (a link, a file, a database row), so it is cleaned on the way in: control characters out, lengths capped,
// anything else dropped. It is never put into a page as HTML: wherever it is shown, it is escaped first.

export const BRIEF_MAX_CHARS = 2000 // the text of all the written answers added together
export const MAX_COUNT = 20 // the most of anything you can say you need (people, bedrooms…)

// the small numbers: people who will live there, and rooms wanted
export const COUNT_FIELDS = [
  { key: 'adults', label: 'Adults', group: 'people' },
  { key: 'children', label: 'Children', group: 'people' },
  { key: 'elders', label: 'Older people', group: 'people' },
  { key: 'bedrooms', label: 'Bedrooms', group: 'rooms' },
  { key: 'bathrooms', label: 'Bathrooms', group: 'rooms' },
]

// the written answers, in the order they are asked (and printed). `max` is the most one of them may take of the shared total.
export const TEXT_FIELDS = [
  { key: 'mustHave', label: 'Must-haves', hint: 'What the home cannot do without, such as a pooja room, parking for two cars or a store room.', max: 500, rows: 4 },
  { key: 'niceToHave', label: 'Nice to have', hint: 'Good if there is space and money for them.', max: 300, rows: 3 },
  { key: 'dislikes', label: 'Things you do not want', hint: 'Anything you have seen and disliked, or that has not worked for you before.', max: 300, rows: 3 },
  { key: 'budget', label: 'Budget, roughly', hint: 'Any words you like, such as "40 to 50 lakh" or "about $200,000".', max: 100, rows: 1 },
  { key: 'style', label: 'Style and look you like', hint: 'Bright and open, traditional, modern, wooden floors…', max: 300, rows: 3 },
  { key: 'needs', label: 'Vastu, access and other needs', hint: 'Directions to follow, step-free access for an older person, anything the plan has to respect.', max: 300, rows: 3 },
  { key: 'site', label: 'About the plot or site', hint: 'Which side the road is on, neighbours, slope, trees, anything you know about the ground.', max: 300, rows: 3 },
  { key: 'questions', label: 'Questions for your architect', hint: 'Things you want answered before building starts.', max: 400, rows: 4 },
  { key: 'notes', label: 'Anything else', hint: 'Anything else your architect should know.', max: 300, rows: 3 },
]

export const BRIEF_QUESTIONS = COUNT_FIELDS.length + TEXT_FIELDS.length

const TEXT_BY_KEY = Object.fromEntries(TEXT_FIELDS.map((field) => [field.key, field]))

const isObject = (value) => value !== null && typeof value === 'object' && !Array.isArray(value)

// Control characters, and the invisible marks that turn text back to front, are not text anyone wrote on purpose; a new line is
// kept (at most one blank line in a row) and a tab is a space.
// eslint-disable-next-line no-control-regex
const NOT_TEXT = /[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F-\u009F\u202A-\u202E\u2066-\u2069\uFEFF]/g

// what a person typed, tidied: never longer than `max`, never ending half-way through a character
export function cleanText(value, max) {
  if (typeof value !== 'string') return ''
  let text = value.replace(/\r\n?/g, '\n').replace(/\t/g, ' ').replace(NOT_TEXT, '').replace(/[ ]+\n/g, '\n').replace(/\n{3,}/g, '\n\n').trim()
  if (text.length > max) {
    text = text.slice(0, max)
    const last = text.charCodeAt(text.length - 1)
    if (last >= 0xd800 && last <= 0xdbff) text = text.slice(0, -1) // (half of a pair: an emoji cut in two)
    text = text.trimEnd()
  }
  return text
}

// a whole number from 0 to MAX_COUNT, or null for anything else (an empty box, "two", a number that makes no sense)
export function cleanCount(value) {
  if (typeof value !== 'number' || !Number.isFinite(value)) return null
  return Math.min(MAX_COUNT, Math.max(0, Math.round(value)))
}

// Anything -> a brief, or null when there is nothing in it. Only the fields a brief has are kept, each cleaned, and the written
// answers together never run past BRIEF_MAX_CHARS (the later ones are cut short first).
export function cleanBrief(value) {
  if (!isObject(value)) return null
  const brief = {}
  COUNT_FIELDS.forEach(({ key }) => {
    const count = cleanCount(value[key])
    if (count !== null) brief[key] = count
  })
  let left = BRIEF_MAX_CHARS
  TEXT_FIELDS.forEach(({ key, max }) => {
    const text = cleanText(value[key], Math.min(max, left))
    if (text) {
      brief[key] = text
      left -= text.length
    }
  })
  return Object.keys(brief).length > 0 ? brief : null
}

// how many characters of written answers a brief has (for "1,240 of 2,000")
export function briefLength(brief) {
  return TEXT_FIELDS.reduce((sum, { key }) => sum + (brief?.[key]?.length ?? 0), 0)
}

// how many of the questions have an answer
export function answeredCount(brief) {
  return brief ? Object.keys(brief).length : 0
}

// do two briefs say the same? (so typing a letter and deleting it again is not a change)
export function sameBrief(a, b) {
  if (!a && !b) return true // (nothing written is nothing written, whether it is null or not there at all)
  if (!a || !b) return false
  const keys = Object.keys(a)
  return keys.length === Object.keys(b).length && keys.every((key) => a[key] === b[key])
}

// What the form works with: every field as a string (a number box holds "" or "2"), so it can show what is being typed.
export function formFromBrief(brief) {
  return Object.fromEntries([...COUNT_FIELDS, ...TEXT_FIELDS].map(({ key }) => [key, brief?.[key] === undefined ? '' : String(brief[key])]))
}

// the form -> a brief (or null when it is empty): a number box that is empty or not a number is left out
export function briefFromForm(form) {
  const counts = Object.fromEntries(
    COUNT_FIELDS.map(({ key }) => [key, typeof form[key] === 'string' && /^\s*\d+\s*$/.test(form[key]) ? Number(form[key]) : null])
  )
  return cleanBrief({ ...form, ...counts })
}

// the most the written answer `key` may be, given the others: its own limit, and what is left of the shared total
export function roomFor(key, form) {
  const others = TEXT_FIELDS.reduce((sum, field) => (field.key === key ? sum : sum + cleanText(form[field.key], field.max).length), 0)
  return Math.max(0, Math.min(TEXT_BY_KEY[key].max, BRIEF_MAX_CHARS - others))
}

const plural = (n, one, many) => `${n} ${n === 1 ? one : many}`

// the brief written out as sections for a page: [{ label, text }], only for what has been answered, in the order of the form
export function briefSections(brief) {
  if (!brief) return []
  const sections = []
  const people = [
    brief.adults !== undefined && plural(brief.adults, 'adult', 'adults'),
    brief.children !== undefined && plural(brief.children, 'child', 'children'),
    brief.elders !== undefined && plural(brief.elders, 'older person', 'older people'),
  ].filter(Boolean)
  if (people.length > 0) sections.push({ label: 'Who will live here', text: people.join(', ') })
  const rooms = [
    brief.bedrooms !== undefined && plural(brief.bedrooms, 'bedroom', 'bedrooms'),
    brief.bathrooms !== undefined && plural(brief.bathrooms, 'bathroom', 'bathrooms'),
  ].filter(Boolean)
  if (rooms.length > 0) sections.push({ label: 'Rooms wanted', text: rooms.join(', ') })
  TEXT_FIELDS.forEach(({ key, label }) => {
    if (brief[key]) sections.push({ label, text: brief[key] })
  })
  return sections
}
