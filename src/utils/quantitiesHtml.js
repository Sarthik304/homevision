// The shopping list and quantities as a section of a printed page (the plan pack, or a page of its own): a table for each list with an
// empty Price column to write in. Everything that came from a person (room names, furniture names) goes through escapeHtml, and a
// colour is only ever written as a checked hex value. The sums are in quantities.js; packHtml.js puts this into its page.
import { unitsSentence } from './quantities'
import { escapeHtml } from './planSheet'

const esc = escapeHtml

const swatch = (colour) => (/^#[0-9a-f]{3,8}$/i.test(colour) ? `<span class="swatch" style="background:${colour}"></span>` : '')

function rowHtml(r) {
  const item = r.colour ? `${swatch(r.colour)}${esc(r.item)}<span class="muted"> ${esc(r.colour)}</span>` : esc(r.item)
  return `<tr><td>${item}</td><td>${esc(r.size)}</td><td>${esc(r.detail)}</td><td class="num">${esc(r.shown)}</td><td class="price"><span class="blank"></span></td></tr>`
}

function tableHtml(section) {
  let last = null
  const body = section.rows
    .map((r) => {
      const heading = r.group && r.group !== last ? `<tr class="group"><th colspan="5">${esc(r.group)}</th></tr>` : ''
      last = r.group
      return heading + rowHtml(r)
    })
    .join('')
  return `<div class="scroll"><table class="bill">
    <thead><tr><th>Item</th><th>Size</th><th>Where, and notes</th><th class="num">Quantity</th><th class="price">Price</th></tr></thead>
    <tbody>${body}</tbody>
  </table></div>`
}

// the section for `bill` (what planQuantities gives); `heading` is its title
export function quantitiesHtml(bill, heading = 'Shopping list and quantities') {
  if (bill.empty) {
    return `<section class="page">
  <h2>${esc(heading)}</h2>
  <p class="muted">There is nothing to count yet: the plan has no rooms.</p>
</section>`
  }
  const sections = bill.sections
    .map(
      (section) => `<h3>${esc(section.title)}</h3>
  <p class="small muted">${esc(section.note)}</p>${section.rows.length > 0 ? `\n  ${tableHtml(section)}` : `\n  <p class="muted">${esc(section.empty)}</p>`}`
    )
    .join('\n  ')
  return `<section class="page">
  <h2>${esc(heading)}</h2>
  <p class="small muted">${esc(unitsSentence(bill.unit))}</p>
  <ul class="small muted notes">${bill.notes.map((note) => `<li>${esc(note)}</li>`).join('')}</ul>
  ${sections}
</section>`
}
