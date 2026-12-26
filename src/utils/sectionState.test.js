// @vitest-environment jsdom
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { isSectionOpen, readSections, saveSectionOpen, SECTIONS_KEY } from './sectionState'

beforeEach(() => localStorage.clear())

describe('which side-panel sections are folded away', () => {
  it('follows the default until the person chooses, and remembers a choice by section', () => {
    expect(isSectionOpen('doors')).toBe(true)
    expect(isSectionOpen('doors', false)).toBe(false)

    saveSectionOpen('doors', false)
    saveSectionOpen('stairs', true)

    expect(isSectionOpen('doors')).toBe(false)
    expect(isSectionOpen('stairs', false)).toBe(true)
    expect(JSON.parse(localStorage.getItem(SECTIONS_KEY))).toEqual({ doors: false, stairs: true })
  })

  it('treats anything unreadable as "use the defaults"', () => {
    for (const junk of ['not json', '[1,2]', 'null', '"text"', '{"doors":"no"}']) {
      localStorage.setItem(SECTIONS_KEY, junk)
      expect(isSectionOpen('doors')).toBe(true)
    }
    localStorage.setItem(SECTIONS_KEY, 'not json')
    saveSectionOpen('doors', false) // a bad value is replaced, not fatal
    expect(readSections()).toEqual({ doors: false })
  })

  it('still works when the browser will not let it store anything', () => {
    const blocked = vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => { throw new Error('quota') })
    expect(() => saveSectionOpen('doors', false)).not.toThrow()
    blocked.mockRestore()
    const unreadable = vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => { throw new Error('denied') })
    expect(isSectionOpen('doors')).toBe(true)
    unreadable.mockRestore()
  })
})
