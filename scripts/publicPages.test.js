import { describe, expect, it } from 'vitest'
import { readFileSync } from 'node:fs'
import { JSDOM } from 'jsdom'
import { TEMPLATES, TEMPLATE_CARDS, buildTemplate } from '../src/constants/templates'
import { DISCLAIMER, DISCLAIMER_SHORT } from '../src/constants/disclaimer'
import { HELP_TOPICS } from '../src/constants/helpTopics'
import { areaText as appAreaText } from '../src/utils/areas'
import { METERS_PER_FOOT } from '../src/utils/units'
import { FOOTER_LINE, PAGE_DESCRIPTION, PAGE_TITLE, PAGE_URL, areaSquareFeet, areaText, buildPageData, faqItems, isPhotoImportPaused, plotText, renderHowItWorks, softwareApplicationJsonLd } from './publicPages'

const read = (path) => readFileSync(new URL(`../${path}`, import.meta.url), 'utf8')
const committed = read('public/how-it-works/index.html')
const dom = new JSDOM(committed).window.document

const photoImportPaused = isPhotoImportPaused({ navbarSource: read('src/components/ui/Navbar.jsx'), startScreenSource: read('src/components/ui/StartScreen.jsx') })
const data = buildPageData({ TEMPLATES, buildTemplate, DISCLAIMER, DISCLAIMER_SHORT, HELP_TOPICS }, { photoImportPaused })

// what a visitor can read: the page without its scripts and tags
const visibleText = (document) => {
  const body = document.body.cloneNode(true)
  body.querySelectorAll('script, svg').forEach((node) => node.remove())
  return body.textContent.replace(/\s+/g, ' ')
}

describe('the committed How it works page and the app\'s ready-made homes', () => {
  it('is exactly what the build writes today: if this fails, run `node scripts/buildPublicPages.mjs` and commit the page', () => {
    expect(committed).toBe(renderHowItWorks(data))
  })

  it('has a card for every ready-made home, in the app\'s order, with the app\'s plot, area and room count', () => {
    const cards = [...dom.querySelectorAll('.home')]
    expect(cards.map((card) => card.dataset.home)).toEqual(TEMPLATES.map((t) => t.key))
    TEMPLATE_CARDS.forEach((home, i) => {
      const card = cards[i]
      expect(card.querySelector('h3').textContent).toBe(home.title)
      expect(Number(card.dataset.plotWidth)).toBe(home.plot[0])
      expect(Number(card.dataset.plotDepth)).toBe(home.plot[1])
      expect(Number(card.dataset.areaSqft)).toBe(home.plot[0] * home.plot[1])
      expect(Number(card.dataset.rooms)).toBe(home.roomCount)
      const facts = Object.fromEntries([...card.querySelectorAll('.facts div')].map((row) => [row.querySelector('dt').textContent, row.querySelector('dd').textContent]))
      expect(facts.Plot).toBe(`${home.plot[0]} × ${home.plot[1]} ft`)
      expect(facts.Rooms).toBe(String(home.roomCount))
      // the same words the app's own cards use for the area (600 sq ft)
      expect(facts.Area.startsWith(appAreaText(home.plot[0] * home.plot[1] * METERS_PER_FOOT * METERS_PER_FOOT, 'ft'))).toBe(true)
      expect(card.querySelectorAll('svg rect.room')).toHaveLength(home.roomCount)
      expect(card.querySelector('.room-names').textContent.split(', ')).toEqual(Object.keys(TEMPLATES[i].rooms))
    })
  })

  it('says a number once and nothing else about size: the home cards are the only place plots and areas appear', () => {
    const outside = visibleText(dom).replace(/\d[\d,]* × \d+ ft|[\d,]+ sq ft \(about [\d,]+ m²\)/g, '')
    expect(outside).not.toMatch(/sq ft|\bm²/)
  })

  it('draws each plan from the room rectangles, inside its own plot outline', () => {
    TEMPLATES.forEach((template) => {
      const svg = dom.querySelector(`[data-home="${template.key}"] svg`)
      const [plotW, plotH] = template.plot
      const rects = [...svg.querySelectorAll('rect.room')].map((r) => ['x', 'y', 'width', 'height'].map((a) => Number(r.getAttribute(a))))
      expect(rects).toEqual(Object.values(template.rooms).map(([x1, y1, x2, y2]) => [x1, y1, x2 - x1, y2 - y1]))
      rects.forEach(([x, y, w, h]) => expect(x >= 0 && y >= 0 && x + w <= plotW && y + h <= plotH).toBe(true))
      expect(svg.getAttribute('role')).toBe('img')
      expect(svg.getAttribute('aria-label')).toContain(`${Object.keys(template.rooms).length} rooms`)
    })
  })
})

describe('what the page says', () => {
  it('has one h1, a skip link to the main part, and the usual landmarks', () => {
    expect(dom.documentElement.lang).toBe('en')
    expect(dom.querySelectorAll('h1')).toHaveLength(1)
    expect(dom.querySelector('a.skip').getAttribute('href')).toBe('#main')
    expect(dom.querySelector('main#main')).not.toBeNull()
    expect(dom.querySelector('header')).not.toBeNull()
    expect(dom.querySelector('footer')).not.toBeNull()
    // every section has a heading it is labelled by, and headings never skip a level
    dom.querySelectorAll('section').forEach((section) => expect(dom.getElementById(section.getAttribute('aria-labelledby'))).not.toBeNull())
    const levels = [...dom.querySelectorAll('h1, h2, h3')].map((h) => Number(h.tagName[1]))
    levels.forEach((level, i) => expect(i === 0 ? level === 1 : level <= levels[i - 1] + 1).toBe(true))
  })

  it('gives every image a text alternative and every link somewhere to go', () => {
    dom.querySelectorAll('img').forEach((img) => expect(img.hasAttribute('alt')).toBe(true))
    dom.querySelectorAll('svg[role="img"]').forEach((svg) => expect(svg.getAttribute('aria-label')).toBeTruthy())
    dom.querySelectorAll('a').forEach((a) => expect(a.getAttribute('href')).toMatch(/^(\/|#)/))
  })

  it('has the promise, an Open HomeVision button to the app, three steps and the footer line', () => {
    expect(visibleText(dom)).toContain('Draw your home in 2D, walk through the same house in 3D, and share it with your architect.')
    const open = [...dom.querySelectorAll('a.button')]
    expect(open.length).toBeGreaterThanOrEqual(2)
    open.forEach((a) => {
      expect(a.textContent).toBe('Open HomeVision')
      expect(a.getAttribute('href')).toBe('/')
    })
    expect(dom.querySelectorAll('ol.steps > li')).toHaveLength(3)
    expect(dom.querySelector('footer').textContent).toContain(FOOTER_LINE)
    expect([...dom.querySelectorAll('footer a')].some((a) => a.getAttribute('href') === '/')).toBe(true)
  })

  it('answers the questions with the app\'s own disclaimer and Help answers', () => {
    const answers = [...dom.querySelectorAll('details')].map((d) => d.textContent.replace(/\s+/g, ' '))
    const answerOf = (id) => HELP_TOPICS.find((t) => t.id === id).answer
    expect(answers[0]).toContain(DISCLAIMER)
    expect(answers[1]).toContain(DISCLAIMER_SHORT)
    expect(answers.join(' ')).toContain(answerOf('files'))
    expect(answers.join(' ')).toContain(answerOf('save'))
    expect(answers.join(' ')).toContain(answerOf('offline-install'))
    expect(answers.join(' ')).toContain(answerOf('units'))
    dom.querySelectorAll('details').forEach((d) => expect(d.querySelector('summary')).not.toBeNull())
  })

  it('only says photo import is paused while the app still says "coming soon" for it', () => {
    const asked = visibleText(dom).includes('Can I upload a photo or PDF of my floor plan?')
    expect(asked).toBe(photoImportPaused)
    expect(photoImportPaused).toBe(true) // (today it is paused: when it is switched on, this page's question must go, and this line with it)
    expect(faqItems({ ...data, photoImportPaused: false }).map(([q]) => q).join('|')).not.toMatch(/photo/i)
  })

  it('has no prices, team or story, testimonials, contact or support details, privacy or terms text, analytics or filler', () => {
    expect(visibleText(dom)).not.toMatch(/pric(e|es|ing)|₹|\bRs\b|\$\d|testimonial|contact us|support@|e-?mail us|privacy policy|terms (of|and)|about us|our story|our team|coming soon|analytics|subscribe|refund|cookie/i)
    expect(committed).not.toMatch(/<script(?![^>]*application\/ld\+json)/i) // (no script of any kind to run, so no tracker either)
  })

  it('is plain: no scripts to run, no inline styles, nothing loaded from another site', () => {
    expect(committed).not.toMatch(/<style|\sstyle=|\son[a-z]+=|<iframe|<form|<link[^>]+rel="(preload|modulepreload)"/i)
    const fetched = [...dom.querySelectorAll('link[rel="stylesheet"], link[rel~="icon"], link[rel="apple-touch-icon"], img[src], script[src]')].map((n) => n.getAttribute('href') ?? n.getAttribute('src'))
    expect(fetched.length).toBeGreaterThan(0)
    fetched.forEach((url) => expect(url).toMatch(/^\//)) // (the same site, which the policy in vercel.json allows)
  })
})

describe('what the page tells a search engine or a chat app', () => {
  const meta = (selector) => dom.querySelector(selector)?.getAttribute('content')

  it('has its own title and description, a canonical address and the Open Graph and Twitter tags', () => {
    expect(dom.title).toBe(PAGE_TITLE)
    expect(PAGE_TITLE.length).toBeLessThanOrEqual(70)
    expect(meta('meta[name="description"]')).toBe(PAGE_DESCRIPTION)
    expect(PAGE_DESCRIPTION.length).toBeLessThanOrEqual(160)
    expect(dom.querySelector('link[rel="canonical"]').getAttribute('href')).toBe(PAGE_URL)
    expect(meta('meta[property="og:url"]')).toBe(PAGE_URL)
    expect(meta('meta[property="og:title"]')).toBe(PAGE_TITLE)
    expect(meta('meta[property="og:description"]')).toBe(PAGE_DESCRIPTION)
    expect(meta('meta[property="og:image"]')).toBe('https://homevision-beta.vercel.app/og-image.png')
    expect(meta('meta[property="og:image:alt"]')).toBeTruthy()
    expect(meta('meta[name="twitter:card"]')).toBe('summary_large_image')
    expect(meta('meta[name="twitter:title"]')).toBe(PAGE_TITLE)
    expect(meta('meta[name="twitter:image"]')).toBe('https://homevision-beta.vercel.app/og-image.png')
  })

  it('does not share its title with the app\'s page', () => {
    expect(read('index.html')).not.toContain(`<title>${PAGE_TITLE}</title>`)
  })

  it('has JSON-LD that says what the app is: free, on the web, with no invented ratings', () => {
    const ld = JSON.parse(dom.querySelector('script[type="application/ld+json"]').textContent)
    expect(ld).toEqual(softwareApplicationJsonLd())
    expect(ld['@type']).toBe('SoftwareApplication')
    expect(ld.offers.price).toBe('0')
    expect(ld.isAccessibleForFree).toBe(true)
    expect(JSON.stringify(ld)).not.toMatch(/aggregateRating|ratingValue|"review"/)
  })
})

describe('the page-building helpers', () => {
  it('writes sizes the way the app\'s cards do', () => {
    expect(plotText([30, 40])).toBe('30 × 40 ft')
    expect(areaSquareFeet([30, 40])).toBe(1200)
    expect(areaText([30, 40])).toBe('1,200 sq ft (about 111 m²)')
  })

  it('escapes anything that came from the data', () => {
    const odd = { ...data, homes: [{ ...data.homes[0], title: '<b>"1" & 2</b>', rooms: [{ name: 'A<i>', x: 0, y: 0, width: 5, height: 5, fill: '#fff" onload="x' }] }] }
    const html = renderHowItWorks(odd)
    expect(html).not.toContain('<b>"1"')
    expect(html).toContain('&lt;b&gt;&quot;1&quot; &amp; 2&lt;/b&gt;')
    expect(html).not.toMatch(/fill="#fff" onload/)
  })

  it('recognises photo import being switched off or on from the app\'s own wording', () => {
    expect(isPhotoImportPaused({ navbarSource: 'Work in progress — coming soon.', startScreenSource: 'From a photo. Coming soon.' })).toBe(true)
    expect(isPhotoImportPaused({ navbarSource: '<ImportPhotoModal />', startScreenSource: 'From a photo. Coming soon.' })).toBe(false)
  })
})
