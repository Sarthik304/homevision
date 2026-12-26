// Finding a piece of furniture by typing. A query matches a piece by the start of any word in its name or in its other names
// ("almirah" for the wardrobe, "air conditioner" for the AC, "mandir" for the pooja unit, "kitchen" for the fridge); every word
// typed has to match something, and the best matches (the name first) come first. Case, spare spaces, punctuation and a plural "s" do not matter.

// the words of some text: lower case, split at anything that is not a letter, digit or a mark that belongs to a letter
// (so Hindi words, with their vowel signs, stay whole), each without a plural "s"
function wordsOf(text) {
  return String(text ?? '')
    .normalize('NFC')
    .toLowerCase()
    .split(/[^\p{L}\p{N}\p{M}]+/u)
    .filter(Boolean)
    .map((word) => (word.length > 3 && word.endsWith('s') && !word.endsWith('ss') ? word.slice(0, -1) : word))
}

// how well one typed word matches a piece, 0 for not at all: the name beats another name
function wordScore(word, preset) {
  const label = wordsOf(preset.label)
  if (label.includes(word)) return 100
  if (label.some((w) => w.startsWith(word))) return 80
  const other = (preset.keywords ?? []).flatMap(wordsOf)
  if (other.includes(word)) return 60
  if (other.some((w) => w.startsWith(word))) return 50
  return 0
}

// the words someone typed, ready for matching ([] when there is nothing to search for)
export const searchWords = (query) => wordsOf(query)

// the presets that match `query`, best first (the catalogue's own order among equals); all of them for an empty query
export function searchFurniture(presets, query) {
  const words = searchWords(query)
  if (words.length === 0) return presets
  return presets
    .map((preset, index) => {
      const scores = words.map((word) => wordScore(word, preset))
      return { preset, index, score: scores.every((s) => s > 0) ? scores.reduce((a, b) => a + b, 0) : 0 }
    })
    .filter((hit) => hit.score > 0)
    .sort((a, b) => b.score - a.score || a.index - b.index)
    .map((hit) => hit.preset)
}

// the presets as [{ category, items }] in the order of `categories`, leaving out a group with nothing in it, and putting a
// preset with no (or an unknown) group last under "More"
export function groupFurniture(presets, categories) {
  const groups = categories.map((category) => ({ category, items: presets.filter((p) => p.category === category) }))
  const rest = presets.filter((p) => !categories.includes(p.category))
  if (rest.length) groups.push({ category: 'More', items: rest })
  return groups.filter((g) => g.items.length > 0)
}
