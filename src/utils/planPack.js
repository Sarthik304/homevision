// Making the plan pack for an architect, and the measuring checklist on its own: opens a page (the browser's own print dialog is how it
// becomes a PDF, so there is nothing to install) and fills it. The writing of the page is in packHtml.js; the pictures come from the
// two views (planPictures.js). The 2D plan and the 3D view are never both on the screen, so to get both pictures this briefly shows
// the one that is not, then puts back the view, the floor and the selection as they were.
import useHouseStore from '../store/useHouseStore'
import useDesignsStore from '../store/useDesignsStore'
import { levelCount, roomsOnLevel } from '../constants/levels'
import { canMakeFloorPictures, canMakeHousePicture, makeFloorPicture, makeHousePicture } from './planPictures'
import { checklistPageHtml, packHtml, quantitiesPageHtml } from './packHtml'
import { readChecks } from './measureList'
import { escapeHtml } from './planSheet'
import { qrPng } from './qrCode'
import { linkState } from './shareExpiry'
import { shareLinkFor } from './shareLink'

const DEFAULT_TITLE = 'My floor plan'
const SHOW_3D_FOR = 20000 // milliseconds to wait for the 3D view to come up (its code is loaded the first time)
const SHOW_2D_FOR = 6000

const wait = (ms) => new Promise((resolve) => setTimeout(resolve, ms))

// two frames, so what was just changed has been drawn (a hidden tab never gets a frame: it stops waiting after a moment)
const frames = () =>
  new Promise((resolve) => {
    const giveUp = setTimeout(resolve, 150)
    requestAnimationFrame(() => requestAnimationFrame(() => (clearTimeout(giveUp), resolve())))
  })

async function until(test, limit) {
  const end = Date.now() + limit
  while (!test()) {
    if (Date.now() > end) return false
    await wait(50)
  }
  return true
}

const NO_SELECTION = { selectedRoomId: null, selectedRoomIds: [], selectedInteriorWallId: null, selectedBoundaryWallKey: null, selectedFurnitureId: null }

// -> { floors: [{ level, imageUrl }], house: dataUrl | null }: the picture of each floor that has rooms, and of the house in 3D. A picture that
// could not be made is left out, and the pack says so on its page.
export async function gatherPictures(rooms) {
  const store = useHouseStore
  const before = store.getState()
  const start = { view: before.activeView, level: before.activeLevel, selection: Object.fromEntries(Object.keys(NO_SELECTION).map((key) => [key, before[key]])) }
  const levels = Array.from({ length: levelCount(rooms) }, (_, level) => level).filter((level) => roomsOnLevel(rooms, level).length > 0)
  const found = { floors: [], house: null }

  const floors = async () => {
    if (!canMakeFloorPictures()) {
      store.getState().setActiveView('2d')
      if (!(await until(canMakeFloorPictures, SHOW_2D_FOR))) return
    }
    await frames()
    store.setState(NO_SELECTION) // (no handles or highlights in a picture)
    for (const level of levels) {
      try {
        const imageUrl = await makeFloorPicture(level)
        if (imageUrl) found.floors.push({ level, imageUrl })
      } catch {
        // that floor goes without its picture
      }
    }
  }
  const house = async () => {
    if (!canMakeHousePicture()) {
      store.getState().setActiveView('3d')
      if (!(await until(canMakeHousePicture, SHOW_3D_FOR))) return
      await wait(1500) // (it frames the house, then draws it, once it is up)
    }
    try {
      found.house = makeHousePicture() ?? null
    } catch {
      // the pack goes without its 3D picture
    }
  }

  try {
    for (const step of before.activeView === '3d' ? [house, floors] : [floors, house]) await step()
  } finally {
    const now = store.getState()
    if (now.activeView !== start.view) {
      now.setActiveView(start.view)
      await frames()
    }
    store.getState().setActiveLevel(start.level)
    store.setState(start.selection)
  }
  return found
}

// a QR code for the link of the design being edited: only when it is a saved design whose link is switched on and has not run out.
// Null when there is none, or it cannot be made.
async function shareQr() {
  const { activeDesignId, designs } = useDesignsStore.getState()
  const design = designs.find((d) => d.id === activeDesignId)
  if (!design?.is_public || linkState(design) === 'expired') return null
  const link = shareLinkFor(design.id)
  try {
    const imageUrl = await qrPng(link, { cell: 6 })
    return imageUrl ? { imageUrl, link } : null
  } catch {
    return null
  }
}

export const dateText = () => new Date().toLocaleDateString(undefined, { day: 'numeric', month: 'long', year: 'numeric' })

// what the design is called: the saved design's name, or the shared one's
export function designTitle() {
  const { activeDesignName, sharedDesign } = useDesignsStore.getState()
  return activeDesignName ?? sharedDesign?.name ?? DEFAULT_TITLE
}

// the ticks and notes of a checklist belong to the design they were made for
export const checklistScope = () => useDesignsStore.getState().activeDesignId ?? 'plan'

const waitingPage = (text) =>
  `<!doctype html><html lang="en"><head><meta charset="utf-8"><title>${escapeHtml(text)}</title></head><body style="font:16px sans-serif;padding:24px"><p>${escapeHtml(text)}</p></body></html>`

// Writes `html` into the window and prints it once it is in (the page asks for the print dialog from here, not from a script inside it,
// which a strict Content-Security-Policy would not allow). Its two buttons are wired up here for the same reason.
export function showAndPrint(sheet, html) {
  sheet.document.open() // (opening a page again erases the listeners it had, so this comes before them)
  sheet.document.write(html)
  sheet.addEventListener('load', () => {
    sheet.document.getElementById('pack-print')?.addEventListener('click', () => sheet.print())
    sheet.document.getElementById('pack-close')?.addEventListener('click', () => sheet.close())
    setTimeout(() => sheet.print(), 400)
  })
  sheet.document.close()
}

// opens the plan pack and the print dialog -> { ok: true } | { ok: false, reason: 'empty' | 'walking' | 'blocked' | 'failed' }.
// Must be called straight from a click: the window is opened first, while the click is still the thing that asked for it.
export async function openPlanPack() {
  const { rooms, activeView, walking } = useHouseStore.getState()
  if (rooms.length === 0) return { ok: false, reason: 'empty' }
  if (walking && activeView === '3d') return { ok: false, reason: 'walking' }
  const sheet = window.open('', '_blank')
  if (!sheet) return { ok: false, reason: 'blocked' }
  sheet.document.write(waitingPage('Making your plan pack…'))
  sheet.document.close()
  try {
    const { floors, house } = await gatherPictures(rooms)
    const state = useHouseStore.getState() // (read again: the views were switched meanwhile, which can change nothing about the plan, but this is what is printed)
    const qr = await shareQr()
    showAndPrint(
      sheet,
      packHtml({
        title: designTitle(),
        dateText: dateText(),
        rooms: state.rooms,
        unit: state.unit,
        north: state.north,
        brief: state.brief,
        plot: state.plot,
        floors,
        housePictureUrl: house,
        checks: readChecks(checklistScope()),
        qr,
      })
    )
    return { ok: true }
  } catch {
    sheet.document.open()
    sheet.document.write(waitingPage("Couldn't make the plan pack. Close this window and try again."))
    sheet.document.close()
    return { ok: false, reason: 'failed' }
  }
}

// opens the measuring checklist on its own, ticked as it is now, and the print dialog -> { ok: true } | { ok: false, reason: 'empty' | 'blocked' }
export function openChecklist() {
  const { rooms, unit, plot } = useHouseStore.getState()
  if (rooms.length === 0) return { ok: false, reason: 'empty' }
  const sheet = window.open('', '_blank')
  if (!sheet) return { ok: false, reason: 'blocked' }
  showAndPrint(sheet, checklistPageHtml({ title: designTitle(), dateText: dateText(), rooms, unit, checks: readChecks(checklistScope()), plot }))
  return { ok: true }
}

// opens the shopping list and quantities on their own, and the print dialog -> { ok: true } | { ok: false, reason: 'empty' | 'blocked' }
export function openQuantities() {
  const { rooms, unit } = useHouseStore.getState()
  if (rooms.length === 0) return { ok: false, reason: 'empty' }
  const sheet = window.open('', '_blank')
  if (!sheet) return { ok: false, reason: 'blocked' }
  showAndPrint(sheet, quantitiesPageHtml({ title: designTitle(), dateText: dateText(), rooms, unit }))
  return { ok: true }
}

// the plain sentence for why a pack or checklist did not open
export function whyNotOpened(reason) {
  return (
    {
      empty: 'There is nothing to put in it yet: add a room to the plan first.',
      walking: 'Leave the walkthrough first (press Esc), then make the pack.',
      blocked: 'Your browser blocked the new window. Allow pop-ups for this site, then try again.',
      failed: "Couldn't make it. Try again.",
    }[reason] ?? "Couldn't make it. Try again."
  )
}
