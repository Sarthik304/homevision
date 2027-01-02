import { SECTIONS_KEY } from '../utils/sectionState'

// Every part of the side panel, by the id its open/closed choice is kept under. Most of the panel starts folded, so a test that
// looks inside a part calls `openAllSections()` first (in its beforeEach, after `localStorage.clear()`).
export const PANEL_PART_IDS = ['floors', 'rooms', 'area', 'furniture', 'light-air', 'paint', 'walls', 'flooring', 'openings', 'stairs', 'structure', 'size', 'plot', 'copy-flip', 'vastu', 'architect']

// `leaveFolded`: ids to keep folded (a test that counts the panel's live status lines leaves 'copy-flip' folded: it has one of its own)
export function openAllSections(leaveFolded = []) {
  localStorage.setItem(SECTIONS_KEY, JSON.stringify(Object.fromEntries(PANEL_PART_IDS.map((id) => [id, !leaveFolded.includes(id)]))))
}
