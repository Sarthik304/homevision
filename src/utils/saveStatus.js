// The few words beside the Save button: what is true of the design right now, in plain language.
//   saving    — a save is on its way
//   failed    — the last save did not go through
//   unsaved   — the plan has changed since it was last saved (or was never saved to the account)
//   savedAt   — when this session last saved it (a time in milliseconds), if it has
//   everSaved — it is a design in the account already (as opposed to the sample home or a draft)
// -> { text, tone }, tone being 'muted', 'ok' or 'danger'
export function saveStatus({ saving, failed, unsaved, savedAt, everSaved }) {
  if (saving) return { text: 'Saving…', tone: 'muted' }
  if (failed) return { text: "Couldn't save", tone: 'danger' }
  if (unsaved) return { text: everSaved ? 'Unsaved changes' : 'Not saved yet', tone: 'muted' }
  if (savedAt) return { text: `Saved ${new Date(savedAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`, tone: 'ok' }
  return { text: 'Saved', tone: 'ok' }
}
