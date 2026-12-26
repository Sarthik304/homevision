import { describe, expect, it } from 'vitest'
import { BRIEF_MAX_CHARS, MAX_COUNT, TEXT_FIELDS, answeredCount, briefFromForm, briefLength, briefSections, cleanBrief, cleanCount, cleanText, formFromBrief, roomFor, sameBrief } from './brief'

describe('cleanText', () => {
  it('keeps ordinary writing as it is, and trims the ends', () => {
    expect(cleanText('  A pooja room, and parking for two cars.  ', 100)).toBe('A pooja room, and parking for two cars.')
  })

  it('keeps new lines (at most one blank line in a row) and turns tabs into spaces', () => {
    expect(cleanText('one\r\ntwo\n\n\n\n\nthree\tfour', 100)).toBe('one\ntwo\n\nthree four')
  })

  it('removes control characters and the marks that turn text back to front', () => {
    expect(cleanText('a\u0000b\u0007c\u202Ed\u2066e\u007Ff', 100)).toBe('abcdef')
  })

  it('is never longer than the limit, and never ends half-way through a pair of characters', () => {
    expect(cleanText('abcdefgh', 5)).toBe('abcde')
    expect(cleanText('ab😀cd', 3)).toBe('ab') // the emoji is two code units: cutting after its first would leave half of it
  })

  it('is empty for anything that is not text', () => {
    expect(cleanText(42, 10)).toBe('')
    expect(cleanText(null, 10)).toBe('')
    expect(cleanText({ toString: () => 'x' }, 10)).toBe('')
  })
})

describe('cleanCount', () => {
  it('is a whole number from 0 up to the most there can be', () => {
    expect(cleanCount(2)).toBe(2)
    expect(cleanCount(0)).toBe(0)
    expect(cleanCount(2.6)).toBe(3)
    expect(cleanCount(-4)).toBe(0)
    expect(cleanCount(999)).toBe(MAX_COUNT)
  })

  it('is null for anything that is not a number', () => {
    expect(cleanCount('2')).toBeNull()
    expect(cleanCount(NaN)).toBeNull()
    expect(cleanCount(Infinity)).toBeNull()
    expect(cleanCount(undefined)).toBeNull()
  })
})

describe('cleanBrief', () => {
  it('is null for nothing, for something that is not a brief, and for a brief with nothing in it', () => {
    expect(cleanBrief(null)).toBeNull()
    expect(cleanBrief(undefined)).toBeNull()
    expect(cleanBrief('text')).toBeNull()
    expect(cleanBrief([1, 2])).toBeNull()
    expect(cleanBrief({})).toBeNull()
    expect(cleanBrief({ mustHave: '   ', adults: 'two' })).toBeNull()
  })

  it('keeps what is answered, and only that', () => {
    expect(cleanBrief({ adults: 2, children: 0, mustHave: 'A pooja room', style: '', secret: 'x' })).toEqual({ adults: 2, children: 0, mustHave: 'A pooja room' })
  })

  it('keeps a zero (no children is an answer)', () => {
    expect(cleanBrief({ children: 0 })).toEqual({ children: 0 })
  })

  it('caps each answer at its own limit', () => {
    const budget = TEXT_FIELDS.find((field) => field.key === 'budget')
    expect(cleanBrief({ budget: 'x'.repeat(5000) }).budget).toHaveLength(budget.max)
  })

  it('keeps all the written answers together within the total, cutting the later ones short', () => {
    const long = Object.fromEntries(TEXT_FIELDS.map(({ key, max }) => [key, 'a'.repeat(max)]))
    const brief = cleanBrief(long)
    expect(briefLength(brief)).toBe(BRIEF_MAX_CHARS)
    expect(brief.mustHave).toHaveLength(500) // the first ones are whole...
    expect(brief.notes).toBeUndefined() // ...and the last has nothing left
  })

  it('does not trust numbers or text of the wrong kind', () => {
    expect(cleanBrief({ adults: '2', mustHave: 7, budget: { a: 1 } })).toBeNull()
  })
})

describe('briefLength, answeredCount and sameBrief', () => {
  it('counts the letters written, and the questions answered', () => {
    const brief = { adults: 2, mustHave: 'abc', style: 'de' }
    expect(briefLength(brief)).toBe(5)
    expect(answeredCount(brief)).toBe(3)
    expect(briefLength(null)).toBe(0)
    expect(answeredCount(null)).toBe(0)
  })

  it('says two briefs are the same when they say the same, and nothing and nothing are the same', () => {
    expect(sameBrief({ adults: 2, notes: 'a' }, { notes: 'a', adults: 2 })).toBe(true)
    expect(sameBrief({ adults: 2 }, { adults: 3 })).toBe(false)
    expect(sameBrief({ adults: 2 }, { adults: 2, children: 1 })).toBe(false)
    expect(sameBrief(null, null)).toBe(true)
    expect(sameBrief(null, undefined)).toBe(true)
    expect(sameBrief(null, { adults: 1 })).toBe(false)
  })
})

describe('the form and the brief', () => {
  it('turns a brief into what a form holds (everything a string) and back', () => {
    const brief = { adults: 2, children: 0, bedrooms: 3, mustHave: 'A pooja room', budget: '40 to 50 lakh' }
    const form = formFromBrief(brief)
    expect(form.adults).toBe('2')
    expect(form.children).toBe('0')
    expect(form.elders).toBe('')
    expect(form.mustHave).toBe('A pooja room')
    expect(briefFromForm(form)).toEqual(brief)
  })

  it('leaves out a number box that is empty, or is not a whole number', () => {
    expect(briefFromForm({ ...formFromBrief(null), adults: '', children: 'two', elders: '1.5', bedrooms: ' 3 ' })).toEqual({ bedrooms: 3 })
  })

  it('is null for an empty form', () => {
    expect(briefFromForm(formFromBrief(null))).toBeNull()
  })

  it('says how much one answer may still take, given the rest', () => {
    const form = formFromBrief(null)
    expect(roomFor('mustHave', form)).toBe(500)
    const full = { ...form, niceToHave: 'a'.repeat(300), dislikes: 'a'.repeat(300), style: 'a'.repeat(300), needs: 'a'.repeat(300), site: 'a'.repeat(300), questions: 'a'.repeat(400) }
    expect(roomFor('mustHave', full)).toBe(100) // 2000 less the 1900 the others take
    expect(roomFor('notes', { ...full, mustHave: 'a'.repeat(500) })).toBe(0)
  })
})

describe('briefSections', () => {
  it('is nothing for no brief', () => {
    expect(briefSections(null)).toEqual([])
  })

  it('writes the people and the rooms in words, then each answer under its question, in order', () => {
    const sections = briefSections({ adults: 2, children: 1, elders: 0, bedrooms: 1, bathrooms: 2, mustHave: 'Parking', questions: 'Can we add a floor later?' })
    expect(sections).toEqual([
      { label: 'Who will live here', text: '2 adults, 1 child, 0 older people' },
      { label: 'Rooms wanted', text: '1 bedroom, 2 bathrooms' },
      { label: 'Must-haves', text: 'Parking' },
      { label: 'Questions for your architect', text: 'Can we add a floor later?' },
    ])
  })

  it('leaves out what was not answered', () => {
    expect(briefSections({ budget: 'About $200,000' })).toEqual([{ label: 'Budget, roughly', text: 'About $200,000' }])
  })
})
