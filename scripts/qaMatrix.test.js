import { describe, expect, it } from 'vitest'
import { SCREEN_KEYS, SIZES, parseArgs, passed, renderContactSheet, summarise } from './qaMatrix.mjs'

const clean = { overflowX: false, tooWide: [], covered: [], behindPanel: [], errors: [], smallTargets: 0 }
const result = (over = {}) => ({ id: 'light-390x844-plan', theme: 'light', size: '390x844', sizeLabel: 'Phone, upright', screen: 'plan', label: 'plan', file: 'light/390x844/01-plan.png', checks: clean, error: null, ...over })

describe('the QA matrix sizes and screens', () => {
  it('covers the sizes that were asked for, with touch from the tablets down', () => {
    expect(SIZES.map((s) => s.name)).toEqual(['1920x1080', '1366x768', '1024x768', '820x1180', '390x844', '320x568', '844x390', '932x430', '667x375'])
    SIZES.forEach((s) => expect(s.name).toBe(`${s.width}x${s.height}`))
    expect(SIZES.filter((s) => !s.touch).map((s) => s.name)).toEqual(['1920x1080', '1366x768'])
  })

  it('has the key screens', () => {
    expect(SCREEN_KEYS).toEqual(['plan', 'room', '3d', 'walk', 'share', 'help', 'signin', 'how'])
  })
})

describe('parseArgs', () => {
  it('runs everything in light against the local preview by default', () => {
    const o = parseArgs([])
    expect(o.url).toBe('http://localhost:4173/')
    expect(o.out).toBeNull()
    expect(o.sizes).toHaveLength(SIZES.length)
    expect(o.screens).toEqual(SCREEN_KEYS)
    expect(o.themes).toEqual(['light'])
  })

  it('takes a folder, a url and lists', () => {
    const o = parseArgs(['~/qa', '--url', 'https://x.test/', '--sizes', '390x844,844x390', '--screens', 'plan,share', '--themes', 'light,dark', '--wait3d', '1000', '--scale', '2'])
    expect(o).toMatchObject({ out: '~/qa', url: 'https://x.test/', sizes: ['390x844', '844x390'], screens: ['plan', 'share'], themes: ['light', 'dark'], wait3d: 1000, scale: 2 })
  })

  it('reads the address from QA_URL', () => {
    expect(parseArgs([], { QA_URL: 'http://localhost:4999/' }).url).toBe('http://localhost:4999/')
  })

  it.each([
    [['--sizes', '100x100'], /Unknown size/],
    [['--screens', 'nope'], /Unknown screen/],
    [['--themes', 'sepia'], /Unknown theme/],
    [['--bogus'], /Unknown option/],
    [['--url'], /needs a value/],
    [['a', 'b'], /Only one folder/],
    [['--scale', '3'], /--scale/],
  ])('refuses %j', (argv, message) => {
    expect(() => parseArgs(argv)).toThrow(message)
  })
})

describe('the checks and the contact sheet', () => {
  it('passes only when every automatic check is clean', () => {
    expect(passed(result())).toBe(true)
    expect(passed(result({ checks: { ...clean, overflowX: true } }))).toBe(false)
    expect(passed(result({ checks: { ...clean, tooWide: ['x'] } }))).toBe(false)
    expect(passed(result({ checks: { ...clean, covered: ['x'] } }))).toBe(false)
    expect(passed(result({ checks: { ...clean, errors: ['x'] } }))).toBe(false)
    expect(passed(result({ error: 'could not reach this screen' }))).toBe(false)
    expect(passed(result({ checks: null }))).toBe(false)
  })

  it('treats a control behind an open panel as a note, not a failure', () => {
    const noted = result({ checks: { ...clean, behindPanel: ['button "Aa" is under div'] } })
    expect(passed(noted)).toBe(true)
    expect(summarise(noted.checks)).toContain('1 behind the open panel (a note)')
  })

  it('says what was found in words', () => {
    expect(summarise(clean)).toBe('no sideways scroll, 0 wider than the screen, 0 covered controls, 0 page errors')
    expect(summarise({ ...clean, overflowX: true, covered: ['a'] })).toContain('sideways scroll, 0 wider than the screen, 1 covered control,')
  })

  it('writes a contact sheet with a pass/fail table, every picture, and the real-device warning, with anything odd escaped', () => {
    const html = renderContactSheet(
      [result(), result({ id: 'light-390x844-share', screen: 'share', label: '<b>share</b>', checks: { ...clean, covered: ['button "Send" is under div "<x>"'] } })],
      { url: 'http://localhost:4173/', generated: '2026-12-27T00:00:00Z' }
    )
    expect(html).toContain('2 screenshots, 1 failed')
    expect(html).toContain('href="#light-390x844-share"')
    expect(html).toContain('src="light/390x844/01-plan.png"')
    expect(html).toContain('do not replace testing on a real phone and a real tablet')
    expect(html).toContain('&lt;b&gt;share&lt;/b&gt;')
    expect(html).not.toContain('<b>share</b>')
    expect(html).toContain('under div &quot;&lt;x&gt;&quot;')
  })
})
