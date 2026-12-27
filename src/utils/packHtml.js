// The plan pack for an architect, written as one web page that the browser prints (its print dialog can "Save as PDF", so there is no
// PDF library): a cover with the brief, a plan for each floor, a 3D picture, the rooms and areas, the doors and windows, and a
// checklist to measure on site. Every page carries the not-a-construction-drawing note. This file is the writing; planPack.js gets the
// pictures and opens the window. Everything that came from a person (names, the brief, what was measured) goes through escapeHtml.
import { DISCLAIMER } from '../constants/disclaimer'
import { levelCount, levelName, roomsOnLevel } from '../constants/levels'
import { briefSections } from './brief'
import { AREA_UNIT, areaText, houseAreas } from './areas'
import { GROUP_TITLES, STANDARD_DOOR_HEIGHT, groupedItems, measureItems, openingSchedule } from './measureList'
import { escapeHtml, formatArea } from './planSheet'
import { LOAD_BEARING_NOTE, structuralNotes } from './structure'
import { planQuantities } from './quantities'
import { quantitiesHtml } from './quantitiesHtml'
import { formatLength } from './units'

const esc = escapeHtml
const cap = (text) => text.charAt(0).toUpperCase() + text.slice(1)

// everything the pages look like. A4 on its side (a plan is wider than it is tall); each section starts a page; the note is the footer of a
// table that holds the whole pack, because a browser repeats a table's footer on every page it prints and makes room for it (a box
// fixed to the foot of the page lands in the margin, or at the top of the next page).
const STYLE = `
  @page { size: A4 landscape; margin: 12mm; }
  * { box-sizing: border-box; }
  html { -webkit-print-color-adjust: exact; print-color-adjust: exact; }
  body { margin: 0; font: 12px/1.45 'Noto Sans', -apple-system, 'Segoe UI', Roboto, sans-serif; color: #111; background: #fff; }
  h1 { font-size: 30px; line-height: 1.15; margin: 0 0 4px; overflow-wrap: anywhere; }
  h2 { font-size: 18px; margin: 0 0 10px; padding-bottom: 5px; border-bottom: 3px solid #ffda1a; break-after: avoid; }
  h3 { font-size: 12px; margin: 14px 0 4px; text-transform: uppercase; letter-spacing: 0.5px; color: #444; break-after: avoid; }
  p { margin: 0 0 8px; }
  .page { break-after: page; }
  .page:last-of-type { break-after: auto; }
  .muted { color: #555; }
  .small { font-size: 11px; }
  .cover { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 1.5fr); gap: 10mm; align-items: start; }
  .kicker { font-size: 12px; font-weight: 700; letter-spacing: 1px; text-transform: uppercase; color: #444; margin: 0 0 6px; }
  .facts { margin: 14px 0; padding: 0; list-style: none; }
  .facts li { padding: 4px 0; border-bottom: 1px solid #ddd; }
  .facts b { display: inline-block; min-width: 34mm; }
  .scan { display: flex; align-items: center; gap: 8px; margin-top: 12px; font-size: 11px; line-height: 1.4; break-inside: avoid; }
  .scan img { width: 26mm; height: 26mm; image-rendering: pixelated; flex-shrink: 0; }
  .scan small { display: block; color: #555; overflow-wrap: anywhere; }
  .brief { border: 1.5px solid #111; border-radius: 6px; padding: 5mm 6mm; }
  .brief h2 { font-size: 15px; }
  .brief dl { margin: 0; columns: 2; column-gap: 8mm; }
  .brief dt { font-size: 10.5px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.4px; color: #444; margin-top: 8px; break-after: avoid; }
  .brief dt:first-child { margin-top: 0; }
  .brief dd { margin: 1px 0 0; white-space: pre-wrap; overflow-wrap: anywhere; break-inside: avoid; }
  figure { margin: 0; text-align: center; }
  figure img { display: block; margin: 0 auto; max-width: 100%; max-height: 138mm; object-fit: contain; border: 1px solid #ccc; }
  figcaption { margin-top: 6px; font-size: 11px; color: #555; }
  .missing { border: 1.5px dashed #888; border-radius: 6px; padding: 12mm 8mm; text-align: center; color: #444; }
  table { border-collapse: collapse; width: 100%; font-size: 12px; }
  .page th, .page td { text-align: left; padding: 4px 8px; border-bottom: 1px solid #ccc; vertical-align: top; overflow-wrap: anywhere; }
  .page th { font-size: 10.5px; text-transform: uppercase; letter-spacing: 0.4px; color: #444; }
  thead { display: table-header-group; }
  tr, figure { break-inside: avoid; }
  .page td.num, .page th.num { text-align: right; white-space: nowrap; }
  tr.total td, tr.total th { font-weight: 700; border-bottom: 1.5px solid #111; }
  .page tr.group th { background: #f1f1f1; font-size: 11px; color: #111; padding-top: 6px; break-after: avoid; }
  .page th[scope='row'] { font-size: 12px; text-transform: none; letter-spacing: 0; color: #111; font-weight: 400; }
  .page tr.total th[scope='row'] { font-weight: 700; }
  .box { display: inline-block; width: 5mm; height: 5mm; border: 1.5px solid #111; border-radius: 1px; text-align: center; line-height: 4mm; font-size: 11px; font-weight: 700; vertical-align: middle; }
  .page td.tick { width: 9mm; }
  .page td.measured { width: 42mm; }
  .checks td, .checks th { padding-top: 3px; padding-bottom: 3px; }
  .swatch { display: inline-block; width: 3mm; height: 3mm; margin-right: 5px; border: 1px solid #111; vertical-align: middle; }
  .notes { margin: 0 0 6px; padding-left: 5mm; }
  .page table.bill { table-layout: fixed; }
  .bill th:nth-child(1) { width: 27%; } .bill th:nth-child(2) { width: 24%; } .bill th:nth-child(3) { width: 25%; } .bill th:nth-child(4) { width: 12%; } .bill th:nth-child(5) { width: 12%; }
  .page td.price .blank { height: 4mm; }
  .blank { display: block; border-bottom: 1px solid #111; height: 5mm; }
  .filled { display: block; border-bottom: 1px solid #111; min-height: 5mm; font-weight: 700; }
  table.frame { width: 100%; border-collapse: collapse; }
  table.frame > tbody > tr, table.frame > tfoot > tr { break-inside: auto; }
  table.frame > tbody > tr > td, table.frame > tfoot > tr > td { padding: 0; border: 0; }
  table.frame > tfoot { display: table-footer-group; }
  .disclaimer { margin: 3mm 0 0; padding-top: 2mm; border-top: 1px solid #aaa; font-size: 9.5px; line-height: 1.35; color: #444; }
  .toolbar { display: none; }
  @media screen {
    body { padding: 12px; max-width: 1100px; margin: 0 auto; }
    .page { padding-bottom: 18px; margin-bottom: 18px; border-bottom: 2px dashed #bbb; }
    .toolbar { display: flex; flex-wrap: wrap; gap: 8px; align-items: center; position: sticky; top: 0; z-index: 2; padding: 8px 0; background: #fff; border-bottom: 1px solid #ccc; margin-bottom: 14px; }
    .toolbar button { min-height: 44px; padding: 0 16px; font: inherit; font-weight: 700; border-radius: 4px; border: 1px solid #0058a3; background: #0058a3; color: #fff; cursor: pointer; }
    .toolbar button.plain { background: #fff; color: #111; border-color: #767676; }
    .toolbar span { flex: 1 1 220px; font-size: 12px; color: #444; }
    .scroll { overflow-x: auto; }
    table.frame { table-layout: fixed; }
  }
  @media screen and (max-width: 720px) { .cover { grid-template-columns: 1fr; } .brief dl { columns: 1; } h1 { font-size: 24px; } .scroll table { min-width: 620px; } .page th, .page td { overflow-wrap: normal; } }
`

export const shell = (title, body) => `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>${esc(title)}</title>
<style>${STYLE}</style></head>
<body>
  <div class="toolbar"><button id="pack-print" type="button">Print, or save as PDF</button><button id="pack-close" type="button" class="plain">Close</button><span>In the print window, choose "Save as PDF" as the printer to get a file you can send.</span></div>
<table class="frame"><tbody><tr><td>
${body}
</td></tr></tbody><tfoot><tr><td><p class="disclaimer">${esc(DISCLAIMER)}</p></td></tr></tfoot></table>
</body></html>`

// one floor's or the home's carpet, built-up and rooms-added-up figures for the "Area" table
function areaRows(rooms, unit) {
  const areas = houseAreas(rooms)
  const several = levelCount(rooms) > 1
  return [
    ...(several ? areas.floors.map((floor) => ({ label: levelName(floor.level), carpet: floor.carpet, builtUp: floor.builtUp, rooms: floor.roomsTotal })) : []),
    { label: 'Whole home', carpet: areas.carpet, builtUp: areas.builtUp, rooms: areas.roomsTotal, strong: true },
  ].map((row) => ({ ...row, carpet: areaText(row.carpet, unit), builtUp: areaText(row.builtUp, unit), rooms: areaText(row.rooms, unit) }))
}

const shapeNote = (room) => (room.shape === 'L' ? ' (L-shaped)' : room.shape === 'quad' ? ' (four-sided)' : '')

function coverHtml({ title, dateText, rooms, unit, brief, qr }) {
  const areas = houseAreas(rooms)
  const floors = levelCount(rooms)
  const sections = briefSections(brief)
  return `<section class="page">
  <div class="cover">
    <div>
      <p class="kicker">Plan pack for my architect</p>
      <h1>${esc(title)}</h1>
      <p class="muted">${esc(dateText)} · drawn with HomeVision</p>
      <ul class="facts">
        <li><b>Floors</b> ${floors}</li>
        <li><b>Rooms</b> ${rooms.length}</li>
        <li><b>Carpet area</b> ${esc(areaText(areas.carpet, unit))}</li>
        <li><b>Built-up area</b> ${esc(areaText(areas.builtUp, unit))}</li>
        <li><b>Sizes shown in</b> ${esc({ m: 'metres', yd: 'yards', ft: 'feet', in: 'inches' }[unit] ?? unit)}</li>
      </ul>
      <p class="small muted">Inside: a plan of each floor, a 3D picture, the rooms and areas, the doors and windows, the shopping list and quantities, and a checklist for measuring on site.</p>${qr ? `
      <div class="scan"><img src="${esc(qr.imageUrl)}" alt="QR code to open this plan"><span>Scan to open this plan in 3D<small>${esc(qr.link)}</small></span></div>` : ''}
    </div>
    <div class="brief">
      <h2>The brief</h2>${
        sections.length > 0
          ? `
      <dl>${sections.map(({ label, text }) => `<dt>${esc(label)}</dt><dd>${esc(text)}</dd>`).join('')}</dl>`
          : `
      <p class="muted">No brief has been written for this plan yet.</p>`
      }
    </div>
  </div>
</section>`
}

function pictureHtml({ heading, caption, imageUrl, alt, missing }) {
  return `<section class="page">
  <h2>${esc(heading)}</h2>
  ${
    imageUrl
      ? `<figure><img src="${esc(imageUrl)}" alt="${esc(alt)}"><figcaption>${esc(caption)}</figcaption></figure>`
      : `<div class="missing">${esc(missing)}</div>`
  }
</section>`
}

function roomsHtml(rooms, unit) {
  const areas = houseAreas(rooms)
  const several = levelCount(rooms) > 1
  const rows = areas.floors
    .map((floor) => {
      const onFloor = roomsOnLevel(rooms, floor.level)
      const figures = new Map(floor.rooms.map((room) => [room.id, room]))
      const lines = onFloor
        .map((room) => `<tr><td>${esc(room.name)}${esc(shapeNote(room))}</td><td>${esc(`${formatLength(room.width, unit)} × ${formatLength(room.height, unit)}`)}</td><td class="num">${esc(formatArea(figures.get(room.id)?.area ?? 0, unit))}</td><td class="num">${esc(areaText(figures.get(room.id)?.carpet ?? 0, unit))}</td></tr>`)
        .join('')
      const head = several ? `<tr class="group"><th colspan="4">${esc(levelName(floor.level))}</th></tr>` : ''
      const sub = several && onFloor.length > 0 ? `<tr class="total"><td colspan="2">${esc(levelName(floor.level))}, rooms added up</td><td class="num">${esc(formatArea(floor.roomsTotal, unit))}</td><td class="num">${esc(areaText(floor.carpet, unit))}</td></tr>` : ''
      return onFloor.length > 0 ? head + lines + sub : ''
    })
    .join('')
  const area = areaRows(rooms, unit)
    .map((row) => `<tr${row.strong ? ' class="total"' : ''}><th scope="row">${esc(row.label)}</th><td class="num">${esc(row.carpet)}</td><td class="num">${esc(row.builtUp)}</td><td class="num">${esc(row.rooms)}</td></tr>`)
    .join('')
  return `<section class="page">
  <h2>Rooms and areas</h2>
  <div class="scroll"><table>
    <thead><tr><th>Room</th><th>Size, wall to wall</th><th class="num">Floor area</th><th class="num">Carpet area</th></tr></thead>
    <tbody>${rows}</tbody>
  </table></div>
  <h3>Area, floor by floor</h3>
  <div class="scroll"><table>
    <thead><tr><th>&nbsp;</th><th class="num">Carpet</th><th class="num">Built-up</th><th class="num">Rooms added up</th></tr></thead>
    <tbody>${area}</tbody>
  </table></div>
  <p class="small muted" style="margin-top:8px"><b>Carpet area</b> is the floor you can walk on, inside the walls. <b>Built-up area</b> is the carpet area plus the walls, out to the outer face of the outside walls. <b>Rooms added up</b> is each room's width × depth as drawn, from the middle of one wall to the middle of the next. Doors and windows are not taken out of the walls. This measures the drawing; it is not a legal figure. Areas are in ${esc(AREA_UNIT[unit] ?? unit)}.</p>
</section>`
}

function openingsHtml(rooms, unit) {
  const rows = openingSchedule(rooms)
  const mark = { door: 0, window: 0 }
  const lines = rows
    .map((row) => {
      mark[row.kind] += 1
      return `<tr><td>${row.kind === 'door' ? 'D' : 'W'}${mark[row.kind]}</td><td>${esc(row.name)}</td><td>${esc(cap(row.where))}</td><td class="num">${esc(formatLength(row.width, unit))}</td><td class="num">${esc(formatLength(row.height, unit))}</td><td class="num">${row.sill === null ? '–' : esc(formatLength(row.sill, unit))}</td></tr>`
    })
    .join('')
  return `<section class="page">
  <h2>Doors and windows</h2>${
    rows.length === 0
      ? `
  <p class="muted">There are no doors or windows on the plan yet.</p>`
      : `
  <div class="scroll"><table>
    <thead><tr><th>No.</th><th>What</th><th>Where</th><th class="num">Width</th><th class="num">Height</th><th class="num">Sill above floor</th></tr></thead>
    <tbody>${lines}</tbody>
  </table></div>
  <p class="small muted" style="margin-top:8px">Width is the opening in the wall. Every door is drawn ${esc(formatLength(STANDARD_DOOR_HEIGHT, unit))} tall, because the plan has no door height of its own. The sill is how high the bottom of a window is above the floor.</p>`
  }
</section>`
}

// the columns, beams and walls marked load-bearing, room by room, with the plain note that they are the person's own marks and not an engineering check;
// nothing at all (no page) when nothing is marked
export function structureHtml(rooms, unit) {
  const rows = structuralNotes(rooms, unit).flatMap(({ room, floor, columns, beams, walls }) => [
    ...columns.map(({ text }) => `<tr><td>${esc(floor + room.name)}</td><td>Column</td><td>${esc(cap(text))}</td></tr>`),
    ...beams.map(({ detail }) => `<tr><td>${esc(floor + room.name)}</td><td>Beam</td><td>${esc(cap(detail))}</td></tr>`),
    ...walls.map(({ name }) => `<tr><td>${esc(floor + room.name)}</td><td>Wall marked load-bearing</td><td>${esc(name)}: do not move</td></tr>`),
  ])
  if (rows.length === 0) return ''
  return `<section class="page">
  <h2>Structural notes</h2>
  <p class="small muted">The columns and beams drawn on the plan, and the walls marked "load-bearing — do not move", room by room. Columns and beams are measured to their middle, from the room's left and top walls; a beam hangs from the ceiling, its depth down.</p>
  <div class="scroll"><table>
    <thead><tr><th>Room</th><th>What</th><th>Where, and how big</th></tr></thead>
    <tbody>${rows.join('')}</tbody>
  </table></div>
  <p class="small" style="margin-top:8px"><b>${esc(LOAD_BEARING_NOTE)}</b></p>
</section>`
}

// the measuring checklist as a section: a box to tick and a line to write what was found, or what has already been ticked and written
export function checklistHtml(rooms, unit, checks = {}, plot = null) {
  const items = measureItems(rooms, unit, plot)
  const body = groupedItems(items)
    .map(
      ({ group, items: inGroup }) => `<tr class="group"><th colspan="4">${esc(GROUP_TITLES[group])}</th></tr>${inGroup
        .map((item) => {
          const state = checks[item.key]
          return `<tr><td class="tick"><span class="box">${state?.done ? '✓' : ''}</span></td><td>${esc(item.what)}</td><td>${esc(item.plan)}</td><td class="measured">${state?.measured ? `<span class="filled">${esc(state.measured)}</span>` : '<span class="blank"></span>'}</td></tr>`
        })
        .join('')}`
    )
    .join('')
  return `<section class="page">
  <h2>Measuring checklist</h2>
  <p class="small muted">Take this to the site. Measure each thing, tick the box and write down what you find. Where it differs from the plan, tell your architect before anything is built or bought.</p>
  <div class="scroll"><table class="checks">
    <thead><tr><th></th><th>What to measure</th><th>The plan says</th><th>Measured on site</th></tr></thead>
    <tbody>${body}</tbody>
  </table></div>${items.some((item) => item.group === 'structure') ? `
  <p class="small muted" style="margin-top:8px">${esc(LOAD_BEARING_NOTE)}</p>` : ''}
</section>`
}

// the shopping list and quantities on their own, as a page to print
export function quantitiesPageHtml({ title, dateText, rooms, unit }) {
  return shell(`${title} — shopping list and quantities`, `<p class="kicker">${esc(title)} · ${esc(dateText)}</p>\n${quantitiesHtml(planQuantities(rooms, unit))}`)
}

// the checklist on its own, as a page to print
export function checklistPageHtml({ title, dateText, rooms, unit, checks, plot = null }) {
  return shell(
    `${title} — measuring checklist`,
    `<p class="kicker">${esc(title)} · ${esc(dateText)}</p>\n${checklistHtml(rooms, unit, checks, plot)}`
  )
}

// the whole pack. `floors` is [{ level, imageUrl }] (a floor whose picture could not be made has none); `housePictureUrl` the 3D picture or null.
export function packHtml({ title, dateText, rooms, unit, north, brief, plot = null, floors, housePictureUrl, checks, qr }) {
  const several = levelCount(rooms) > 1
  const pictureOf = new Map(floors.map((floor) => [floor.level, floor.imageUrl]))
  const northText = north === null || north === undefined ? 'North is not set on this plan.' : `North points ${north}° clockwise from the top of the page.`
  const floorPages = Array.from({ length: levelCount(rooms) }, (_, level) => level)
    .filter((level) => roomsOnLevel(rooms, level).length > 0)
    .map((level) =>
      pictureHtml({
        heading: several ? `Plan: ${levelName(level)}` : 'Plan',
        caption: `Room sizes are wall to wall, in ${{ m: 'metres', yd: 'yards', ft: 'feet', in: 'inches' }[unit] ?? unit}. The scale bar is under the plan. ${northText}`,
        imageUrl: pictureOf.get(level) ?? null,
        alt: several ? `Plan of ${levelName(level).toLowerCase()}` : 'Floor plan',
        missing: "The picture of this floor couldn't be added. Open the 2D plan in HomeVision and make the pack again.",
      })
    )
    .join('\n')
  return shell(
    `${title} — plan pack`,
    [
      coverHtml({ title, dateText, rooms, unit, brief, qr }),
      floorPages,
      pictureHtml({
        heading: '3D view',
        caption: 'The plan built in 3D, seen from above and a little to the side. Colours, furniture, doors and windows are as in the plan.',
        imageUrl: housePictureUrl,
        alt: '3D view of the house',
        missing: "The 3D picture couldn't be added. Open the 3D view in HomeVision and make the pack again.",
      }),
      roomsHtml(rooms, unit),
      openingsHtml(rooms, unit),
      structureHtml(rooms, unit),
      quantitiesHtml(planQuantities(rooms, unit)),
      checklistHtml(rooms, unit, checks, plot),
    ].join('\n')
  )
}
