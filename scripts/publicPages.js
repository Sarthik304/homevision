// The public "How it works" page (public/how-it-works/index.html), written out as a plain HTML string. No browser and no
// React: scripts/buildPublicPages.mjs feeds it the app's own constants (the ready-made homes, the disclaimer, the Help
// answers) and saves the result, and a test fails if the saved page and these constants ever disagree, so the numbers on
// the page cannot drift from the app.
//
// Everything the page says is true of the app today. It has no prices, no team or story, no testimonials, no contact or
// support details, no privacy policy or terms, no analytics and no scripts: those need the owner (or are not wanted).
export const SITE_URL = 'https://homevision-beta.vercel.app'
export const PAGE_PATH = '/how-it-works/'
export const PAGE_URL = `${SITE_URL}${PAGE_PATH}`
export const OG_IMAGE_URL = `${SITE_URL}/og-image.png`
export const OG_IMAGE_ALT = 'The HomeVision logo and the words: Design your floor plan in 2D, then walk through the same house in 3D.'

export const SITE_DESCRIPTION = 'Design your floor plan in 2D, then walk through the same house in 3D. Free, in your browser, works offline.'
export const PAGE_TITLE = 'How HomeVision works: draw a plan, walk through it in 3D, share it'
export const PAGE_DESCRIPTION = 'Draw a floor plan or start from a ready-made 1 to 4 BHK home, walk through the same house in 3D, then share it with your architect. Works in your browser.'
export const FOOTER_LINE = 'HomeVision is a design aid, not a construction drawing'

const SQUARE_METRES_PER_SQUARE_FOOT = 0.3048 * 0.3048

// the data for the JSON-LD block shared by the app's page and this one: the app itself, free, on the web
export function softwareApplicationJsonLd() {
  return {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'HomeVision',
    url: `${SITE_URL}/`,
    description: SITE_DESCRIPTION,
    applicationCategory: 'DesignApplication',
    operatingSystem: 'Any (web browser)',
    browserRequirements: 'Needs JavaScript and a recent web browser',
    image: OG_IMAGE_URL,
    inLanguage: 'en',
    isAccessibleForFree: true,
    offers: { '@type': 'Offer', price: '0', priceCurrency: 'INR' },
  }
}

const escapeHtml = (text) =>
  String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;').replace(/'/g, '&#39;')

// a JSON block that cannot end its own <script> tag early
const indent = (text, spaces) => text.split('\n').map((line) => (line ? ' '.repeat(spaces) + line : line)).join('\n')

const jsonForScript = (value) => JSON.stringify(value, null, 2).replace(/</g, '\\u003c')

// "20 × 30 ft" and "600 sq ft (about 56 m²)": a plot of whole feet, as the app's cards show it
export const plotText = ([width, depth]) => `${width} × ${depth} ft`
export const areaSquareFeet = ([width, depth]) => width * depth
export const areaText = (plot) => {
  const feet = areaSquareFeet(plot)
  return `${feet.toLocaleString('en-US')} sq ft (about ${Math.round(feet * SQUARE_METRES_PER_SQUARE_FOOT)} m²)`
}

// The code that opens photo import is switched off ("coming soon" in the top bar and on the start screen). True while both say so.
export function isPhotoImportPaused({ navbarSource, startScreenSource }) {
  return /coming soon/i.test(navbarSource) && /coming soon/i.test(startScreenSource)
}

// what the page needs, read from the app's constants. `constants` is { TEMPLATES, buildTemplate, DISCLAIMER, DISCLAIMER_SHORT, HELP_TOPICS }.
export function buildPageData({ TEMPLATES, buildTemplate, DISCLAIMER, DISCLAIMER_SHORT, HELP_TOPICS }, { photoImportPaused }) {
  const answers = Object.fromEntries(HELP_TOPICS.map((topic) => [topic.id, topic.answer]))
  const homes = TEMPLATES.map((template) => {
    const floorOf = Object.fromEntries(buildTemplate(template.key).map((room) => [room.name, room.floorColor]))
    const rooms = Object.entries(template.rooms).map(([name, [x1, y1, x2, y2]]) => ({ name, x: x1, y: y1, width: x2 - x1, height: y2 - y1, fill: floorOf[name] }))
    return { key: template.key, bhk: template.bhk, title: template.title, plot: template.plot, rooms }
  })
  return { homes, disclaimer: DISCLAIMER, disclaimerShort: DISCLAIMER_SHORT, answers, photoImportPaused }
}

// a small drawing of one home's plan: each room's floor colour, outlined. Feet are the drawing's units. The colours are in the
// SVG itself and the outlines in the page's own CSS file, so the page needs no inline styles.
function planSvg(home) {
  const [width, depth] = home.plot
  const margin = 0.6
  const rooms = home.rooms
    .map((room) => `<rect class="room" x="${room.x}" y="${room.y}" width="${room.width}" height="${room.height}" fill="${escapeHtml(room.fill)}"/>`)
    .join('')
  const label = `Plan of the ${home.title} home: ${home.rooms.length} rooms on a ${plotText(home.plot)} plot`
  return `<svg class="plan" viewBox="${-margin} ${-margin} ${width + margin * 2} ${depth + margin * 2}" role="img" aria-label="${escapeHtml(label)}" focusable="false">${rooms}<rect class="plot" x="0" y="0" width="${width}" height="${depth}" fill="none"/></svg>`
}

function homeCard(home) {
  const roomCount = home.rooms.length
  const names = home.rooms.map((room) => room.name).join(', ')
  return `<li class="home" data-home="${escapeHtml(home.key)}" data-plot-width="${home.plot[0]}" data-plot-depth="${home.plot[1]}" data-area-sqft="${areaSquareFeet(home.plot)}" data-rooms="${roomCount}">
  ${planSvg(home)}
  <h3>${escapeHtml(home.title)}</h3>
  <dl class="facts">
    <div><dt>Plot</dt><dd>${escapeHtml(plotText(home.plot))}</dd></div>
    <div><dt>Area</dt><dd>${escapeHtml(areaText(home.plot))}</dd></div>
    <div><dt>Rooms</dt><dd>${roomCount}</dd></div>
  </dl>
  <p class="room-names">${escapeHtml(names)}</p>
</li>`
}

// the questions: [question, [paragraphs]]. Most of the words are the app's own Help answers and disclaimer, read from its constants.
export function faqItems({ answers, disclaimer, disclaimerShort, photoImportPaused }) {
  const items = [
    ['Is it accurate enough to build from?', [disclaimer, 'The floor areas it works out are estimates from the plan, not measured figures.']],
    [
      'Does it replace an architect?',
      [`No. ${disclaimerShort} It helps you work out what you want, and the plan pack gives your architect your plan, your brief and a checklist for measuring on site.`],
    ],
    ['Which files can I download?', [answers.files, 'The plan pack for an architect (your brief, each floor, a 3D picture, the rooms and areas, and a checklist for measuring on site) can be printed or saved as a PDF from your browser, and so can a printable sheet of the plan with its sizes. You can also save a picture (PNG) of the 2D plan or the 3D view.']],
    ['Where is my plan kept?', [answers.save, 'A share link carries the plan itself, so whoever has the link can open it without an account.']],
    ['Can my architect change my plan?', ['No. A share link shows your plan as it was when you made the link. Whoever opens it can look around in 2D and 3D, and any change they make stays in their own copy: it never reaches your plan.']],
    ['Can I use it with no internet?', [answers['offline-install']]],
    ['Which units can I use?', [answers.units]],
  ]
  if (photoImportPaused) {
    items.push(['Can I upload a photo or PDF of my floor plan?', ['Not yet: importing a photo or PDF of a floor plan is paused. For now you draw the rooms yourself or start from a ready-made home, and you can open a plan file you saved from HomeVision.']])
  }
  return items
}

function faqHtml(item) {
  const [question, paragraphs] = item
  return `<details>
  <summary>${escapeHtml(question)}</summary>
  <div class="answer">${paragraphs.map((p) => `<p>${escapeHtml(p)}</p>`).join('')}</div>
</details>`
}

const STEPS = [
  {
    title: 'Draw, or start from a ready-made home',
    text: 'Add rooms on the 2D plan (rectangles, L-shapes or four-sided rooms) and drag them into place, or press Start over and pick the sample home or a ready-made 1, 2, 3 or 4 BHK home.',
  },
  {
    title: 'Make it yours',
    text: 'Add furniture, change wall colours and floors, put in doors, windows and stairs, and add more floors to the house. Then press 3D to see it from outside, or Walk through to step inside.',
  },
  {
    title: 'Share it with your architect',
    text: 'Send a link that holds your plan (no account needed), or print a plan pack or save it as a PDF. You can also download a file for CAD (DXF), a drawing (SVG), and a shopping list as a spreadsheet.',
  },
]

// the whole page. `data` is what buildPageData returns.
export function renderHowItWorks(data) {
  const faq = faqItems(data)
  const steps = indent(
    STEPS.map((step) => `<li>\n  <h3>${escapeHtml(step.title)}</h3>\n  <p>${escapeHtml(step.text)}</p>\n</li>`).join('\n'),
    10
  )
  const homes = indent(data.homes.map(homeCard).join('\n'), 10)
  const questions = indent(faq.map(faqHtml).join('\n'), 8)
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
  <title>${escapeHtml(PAGE_TITLE)}</title>
  <meta name="description" content="${escapeHtml(PAGE_DESCRIPTION)}">
  <link rel="canonical" href="${PAGE_URL}">
  <meta name="color-scheme" content="light dark">
  <meta name="theme-color" content="#ffffff" media="(prefers-color-scheme: light)">
  <meta name="theme-color" content="#1b1b1f" media="(prefers-color-scheme: dark)">
  <link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
  <link rel="apple-touch-icon" href="/apple-touch-icon.png">
  <link rel="stylesheet" href="/how-it-works/how-it-works.css">
  <meta property="og:type" content="website">
  <meta property="og:site_name" content="HomeVision">
  <meta property="og:url" content="${PAGE_URL}">
  <meta property="og:title" content="${escapeHtml(PAGE_TITLE)}">
  <meta property="og:description" content="${escapeHtml(PAGE_DESCRIPTION)}">
  <meta property="og:image" content="${OG_IMAGE_URL}">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${escapeHtml(OG_IMAGE_ALT)}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escapeHtml(PAGE_TITLE)}">
  <meta name="twitter:description" content="${escapeHtml(PAGE_DESCRIPTION)}">
  <meta name="twitter:image" content="${OG_IMAGE_URL}">
  <meta name="twitter:image:alt" content="${escapeHtml(OG_IMAGE_ALT)}">
  <script type="application/ld+json">
${jsonForScript(softwareApplicationJsonLd())}
  </script>
</head>
<body>
  <a class="skip" href="#main">Skip to the main content</a>
  <header class="bar">
    <div class="wrap bar-row">
      <a class="brand" href="/"><img src="/logo-small.png" width="32" height="32" alt=""><span>HomeVision</span></a>
      <a class="button" href="/">Open HomeVision</a>
    </div>
  </header>
  <main id="main">
    <section class="hero" aria-labelledby="hero-title">
      <div class="wrap">
        <h1 id="hero-title">Design your floor plan, then walk through it</h1>
        <p class="promise">Draw your home in 2D, walk through the same house in 3D, and share it with your architect.</p>
        <p><a class="button big" href="/">Open HomeVision</a></p>
        <p class="note">It works in your browser, and you can start without an account.</p>
      </div>
    </section>

    <section id="how" aria-labelledby="how-title">
      <div class="wrap">
        <h2 id="how-title">How it works</h2>
        <ol class="steps">
${steps}
        </ol>
      </div>
    </section>

    <section id="homes" aria-labelledby="homes-title">
      <div class="wrap">
        <h2 id="homes-title">Ready-made homes</h2>
        <p>Start from a furnished home with its doors and windows already in. Every room is an ordinary room you can change. In the app, press Start over and choose one.</p>
        <ul class="homes">
${homes}
        </ul>
      </div>
    </section>

    <section id="questions" aria-labelledby="questions-title">
      <div class="wrap">
        <h2 id="questions-title">Questions</h2>
${questions}
        <p class="end"><a class="button big" href="/">Open HomeVision</a></p>
      </div>
    </section>
  </main>
  <footer>
    <div class="wrap">
      <p>${escapeHtml(FOOTER_LINE)}</p>
      <p><a href="/">Back to the app</a></p>
    </div>
  </footer>
</body>
</html>
`
}
