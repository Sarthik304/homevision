// All of an account's saved designs as one file you keep: a backup, or a copy to hand on. One JSON file (a ZIP of one file each
// would need a library to make), with each design written the way a single plan file is (see planFile.js: name, rooms, units,
// which way north points, the wall cut height, the plot, the brief for the architect), plus when it was last edited. A design whose saved data cannot be read as a plan is
// still in the file, exactly as it is stored and marked, so a data download never quietly leaves one out.

import { fromStoredPlan } from './storedPlan'
import { planFileData } from './planFile'

export const DESIGNS_FILE_FORMAT = 'homevision-designs'
export const DESIGNS_FILE_VERSION = 1

const ABOUT =
  'Every design saved to this HomeVision account. Each entry in "designs" is a plan in the same form as a plan file downloaded with "Download the plan as a file" (copy one entry into its own file to open it with Open design), plus lastEdited. Sizes are in metres; "units.shownIn" is the unit the plan was being viewed in when this file was made.'

// what is wrong with a stored design that cannot be read as a plan
export const UNREADABLE_DESIGN = "This design's saved data could not be read as a plan, so it is included here exactly as it is stored."

// one design as the file holds it: { name, rooms (as stored), updated_at } -> the entry
export function designEntry({ name, rooms, updated_at: lastEdited = null }, unit, now) {
  const plan = fromStoredPlan(rooms)
  if (!plan) return { name: name ?? '', lastEdited, problem: UNREADABLE_DESIGN, stored: rooms }
  return { ...planFileData({ name, unit, rooms: plan.rooms, north: plan.north, cutHeight: plan.cutHeight, plot: plan.plot, brief: plan.brief }, now), lastEdited }
}

// the file's content. `designs` are the rows read from the database: { name, rooms, updated_at }.
export function designsFileData({ email, designs, unit }, now = new Date()) {
  return {
    format: DESIGNS_FILE_FORMAT,
    version: DESIGNS_FILE_VERSION,
    exportedAt: now.toISOString(),
    account: { email: email ?? null },
    about: ABOUT,
    count: designs.length,
    designs: designs.map((design) => designEntry(design, unit, now)),
  }
}

export function designsFileText(input, now = new Date()) {
  return JSON.stringify(designsFileData(input, now), null, 2)
}

// "homevision-designs-2026-12-26.json", with the date as it is where the person is
export function designsFileName(now = new Date()) {
  const two = (n) => String(n).padStart(2, '0')
  return `homevision-designs-${now.getFullYear()}-${two(now.getMonth() + 1)}-${two(now.getDate())}.json`
}

// hands the browser the file to save. -> { fileName, count, unreadable } (how many designs are in it, and how many of those
// could not be read as plans and went in as stored)
export function downloadDesignsFile(input, now = new Date()) {
  const data = designsFileData(input, now)
  const fileName = designsFileName(now)
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = fileName
  document.body.appendChild(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return { fileName, count: data.count, unreadable: data.designs.filter((design) => design.problem).length }
}
