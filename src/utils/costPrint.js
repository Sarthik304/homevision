// Opens the cost estimate as a page of its own with the print dialog (which can "Save as PDF"), the way the shopping list does
// (planPack.js): from the plan as it is now and the rates in `settings`. Must be called straight from a click.
// -> { ok: true } | { ok: false, reason: 'empty' | 'blocked' }
import useHouseStore from '../store/useHouseStore'
import { costPageHtml } from './costHtml'
import { dateText, designTitle, showAndPrint } from './planPack'

export function openCostEstimate(settings) {
  const { rooms, unit } = useHouseStore.getState()
  if (rooms.length === 0) return { ok: false, reason: 'empty' }
  const sheet = window.open('', '_blank')
  if (!sheet) return { ok: false, reason: 'blocked' }
  showAndPrint(sheet, costPageHtml({ title: designTitle(), dateText: dateText(), rooms, unit, settings }))
  return { ok: true }
}
