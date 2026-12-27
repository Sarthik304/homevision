import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { PAGE_PATH, SITE_URL, softwareApplicationJsonLd } from './publicPages'
import { PUBLIC_FILES, STATIC_PAGES } from './serviceWorkerPlugin'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const robots = read('public/robots.txt')
const sitemap = read('public/sitemap.xml')
const vercel = JSON.parse(read('vercel.json'))
const app = new JSDOM(read('index.html')).window.document

describe('robots.txt', () => {
  it('lets every crawler in and points to the sitemap on the real host', () => {
    const lines = robots.split('\n').map((line) => line.trim()).filter(Boolean)
    expect(lines).toContain('User-agent: *')
    expect(lines).toContain('Allow: /')
    expect(lines).toContain(`Sitemap: ${SITE_URL}/sitemap.xml`)
    expect(lines.filter((line) => /^disallow:\s*\S/i.test(line))).toEqual([]) // (allow all: nothing is shut out)
  })
})

describe('sitemap.xml', () => {
  const xml = new JSDOM(sitemap, { contentType: 'application/xml' }).window.document

  it('is well-formed sitemap XML', () => {
    expect(xml.documentElement.nodeName).toBe('urlset')
    expect(xml.documentElement.namespaceURI).toBe('http://www.sitemaps.org/schemas/sitemap/0.9')
    expect(xml.querySelector('parsererror')).toBeNull()
  })

  it('lists the app and the How it works page, on the real production host, and nothing else', () => {
    const locs = [...xml.getElementsByTagName('loc')].map((loc) => loc.textContent)
    expect(locs).toEqual([`${SITE_URL}/`, `${SITE_URL}${PAGE_PATH}`])
    expect(SITE_URL).toBe('https://homevision-beta.vercel.app')
  })

  it('does not list an address that has no file behind it', () => {
    expect(existsSync(new URL('../public/how-it-works/index.html', import.meta.url))).toBe(true)
    expect(existsSync(new URL('../index.html', import.meta.url))).toBe(true)
  })
})

describe('the app\'s own page (index.html)', () => {
  it('has a canonical address, and JSON-LD that matches the one on the How it works page', () => {
    expect(app.querySelector('link[rel="canonical"]').getAttribute('href')).toBe(`${SITE_URL}/`)
    const ld = JSON.parse(app.querySelector('script[type="application/ld+json"]').textContent)
    expect(ld).toEqual(softwareApplicationJsonLd())
  })

  it('tells a visitor with no JavaScript what the app is, and links to the page that needs none', () => {
    const note = app.querySelector('body > noscript')
    expect(note.textContent).toMatch(/floor plan/i)
    expect(note.textContent).toMatch(/3D/)
    expect(note.querySelector('a').getAttribute('href')).toBe(PAGE_PATH)
  })

  it('still runs only its own module script: the JSON-LD is data, not code', () => {
    const scripts = [...app.querySelectorAll('script')].map((s) => s.getAttribute('type'))
    expect(scripts.sort()).toEqual(['application/ld+json', 'module'])
    expect(app.querySelector('script[type="module"]').getAttribute('src')).toBe('/src/main.jsx')
  })
})

describe('vercel.json and the plain pages', () => {
  const csp = Object.fromEntries(
    vercel.headers
      .flatMap((rule) => rule.headers)
      .find((header) => header.key === 'Content-Security-Policy')
      .value.split(';')
      .map((part) => part.trim().split(/\s+/))
      .map(([name, ...sources]) => [name, sources])
  )

  it('has no rewrite that could swallow /how-it-works/, /robots.txt or /sitemap.xml, and adds no redirect (a redirect from /how-it-works could match the slash address too and loop; every link to the page uses the slash)', () => {
    // (Vercel serves a file from /public before any rewrite, but if a catch-all is ever added, this is the reminder to check it still leaves these alone)
    expect(vercel.rewrites ?? []).toEqual([])
    expect(vercel.redirects ?? []).toEqual([])
    ;['public/how-it-works/index.html', 'public/robots.txt', 'public/sitemap.xml'].forEach((file) => expect(existsSync(new URL(`../${file}`, import.meta.url))).toBe(true))
  })

  it('lets the plain page run under the policy it already has: its styles, images and icons are all from the same site, and no script runs', () => {
    expect(csp['default-src']).toEqual(["'self'"])
    expect(csp['script-src']).toEqual(["'self'"]) // (not loosened: neither the page nor the JSON-LD needs more)
    expect(csp['style-src']).toContain("'self'")
    expect(csp['img-src']).toContain("'self'")
    const page = new JSDOM(read('public/how-it-works/index.html')).window.document
    expect(page.querySelectorAll('script:not([type="application/ld+json"])')).toHaveLength(0)
    expect(page.querySelector('link[rel="stylesheet"]').getAttribute('href')).toBe('/how-it-works/how-it-works.css')
    expect(existsSync(new URL('../public/how-it-works/how-it-works.css', import.meta.url))).toBe(true)
  })
})

describe('the service worker\'s list of files and pages', () => {
  it('only names files that exist, and the plain pages are real files under /public', () => {
    PUBLIC_FILES.forEach((file) => expect(existsSync(new URL(`../public/${file}`, import.meta.url)), file).toBe(true))
    STATIC_PAGES.forEach((page) => expect(existsSync(new URL(`../public${page}index.html`, import.meta.url)), page).toBe(true))
    expect(STATIC_PAGES).toContain(PAGE_PATH)
  })
})
