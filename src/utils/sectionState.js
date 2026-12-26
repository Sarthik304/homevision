// Which sections of the side panel the person has folded away, kept in this browser so the panel looks the same next visit.
// One entry per section, `{ "doors": false }`; only a choice the person made is stored, so a section nobody touched keeps
// following its default. Anything unreadable (storage blocked, a hand-edited value) just means "use the defaults".
export const SECTIONS_KEY = 'homevision:sections'

export function readSections() {
  try {
    const parsed = JSON.parse(localStorage.getItem(SECTIONS_KEY) ?? '{}')
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {}
  } catch {
    return {}
  }
}

export function isSectionOpen(id, defaultOpen = true) {
  const saved = readSections()[id]
  return typeof saved === 'boolean' ? saved : defaultOpen
}

export function saveSectionOpen(id, open) {
  try {
    localStorage.setItem(SECTIONS_KEY, JSON.stringify({ ...readSections(), [id]: Boolean(open) }))
  } catch {
    // storage full or blocked: the section still folds, it just isn't remembered
  }
}
