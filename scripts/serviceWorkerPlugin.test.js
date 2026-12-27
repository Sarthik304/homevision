import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import vm from 'node:vm'
import { renderServiceWorker, PUBLIC_FILES, STATIC_PAGES } from './serviceWorkerPlugin'

const template = readFileSync(new URL('../sw/service-worker.template.js', import.meta.url), 'utf8')
const lines = (source) => JSON.parse(source.match(/const PRECACHE = (\[[\s\S]*?\])\n/)[1])

describe('renderServiceWorker', () => {
  const built = ['assets/index-aaa.js', 'assets/index-bbb.css', 'assets/HouseViewer-ccc.js']

  it('fills in both placeholders and leaves valid JavaScript', () => {
    const source = renderServiceWorker(template, built)
    expect(source).not.toContain('__VERSION__')
    expect(source).not.toContain('__PRECACHE__')
    expect(() => new vm.Script(source)).not.toThrow()
  })

  it('saves the page, every built file and the public files', () => {
    const urls = lines(renderServiceWorker(template, built))
    expect(urls).toContain('/')
    built.forEach((file) => expect(urls).toContain(`/${file}`))
    PUBLIC_FILES.forEach((file) => expect(urls).toContain(`/${file}`)) // the manifest, the icons and the logo, which live in /public
    expect(urls).toContain('/manifest.webmanifest')
    expect(urls).toContain('/logo-small.png')
  })

  it('also saves the plain How it works page and its styles, and tells the worker which pages are plain ones', () => {
    const source = renderServiceWorker(template, built)
    expect(lines(source)).toContain('/how-it-works/')
    expect(lines(source)).toContain('/how-it-works/how-it-works.css')
    expect(source).toContain(`const STATIC_PAGES = ${JSON.stringify(STATIC_PAGES)}`)
    expect(STATIC_PAGES).toEqual(['/how-it-works/'])
  })

  it('has the same version however the files are ordered, and a new one when they change', () => {
    const version = (files) => renderServiceWorker(template, files).match(/const VERSION = '(\w+)'/)[1]
    expect(version(built)).toBe(version([...built].reverse()))
    expect(version(built)).not.toBe(version([...built, 'assets/new-ddd.js']))
  })
})
