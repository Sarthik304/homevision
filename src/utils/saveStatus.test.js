import { describe, expect, it } from 'vitest'
import { saveStatus } from './saveStatus'

const base = { saving: false, failed: false, unsaved: false, savedAt: null, everSaved: false }

describe('saveStatus', () => {
  it('says so while a save is on its way, whatever else is true', () => {
    expect(saveStatus({ ...base, saving: true, failed: true, unsaved: true })).toEqual({ text: 'Saving…', tone: 'muted' })
  })

  it('says when the last save did not go through', () => {
    expect(saveStatus({ ...base, failed: true, unsaved: true })).toEqual({ text: "Couldn't save", tone: 'danger' })
  })

  it('tells a plan never saved to the account from one changed since it was', () => {
    expect(saveStatus({ ...base, unsaved: true }).text).toBe('Not saved yet')
    expect(saveStatus({ ...base, unsaved: true, everSaved: true }).text).toBe('Unsaved changes')
  })

  it('gives the time of the last save, in the reader\'s own clock', () => {
    const at = new Date(2026, 11, 25, 14, 41).getTime()
    const { text, tone } = saveStatus({ ...base, savedAt: at, everSaved: true })
    expect(text).toBe(`Saved ${new Date(at).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}`)
    expect(text).toMatch(/^Saved \d/)
    expect(tone).toBe('ok')
  })

  it('just says Saved for a design opened from the account and left as it was', () => {
    expect(saveStatus({ ...base, everSaved: true })).toEqual({ text: 'Saved', tone: 'ok' })
  })
})
