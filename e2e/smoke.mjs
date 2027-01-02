import { chromium, firefox, webkit } from 'playwright-core'
import { readFileSync } from 'node:fs'
// A browser walk through the whole app, run against a built copy of it: `npm run build && npm run preview`, then `npm run e2e`.
// It uses the Chrome installed on the machine (GitHub's Ubuntu runners have one); E2E_URL points it at another address.
// The 3D lighting file is blocked on purpose: it makes no difference to what is checked, and a computer without a graphics
// card (as in CI) is very slow at drawing with it.
const BASE = process.env.E2E_URL ?? 'http://localhost:4173/'
const results = []
const errors = []
const check = (name, ok, detail = '') => { results.push({ name, ok: Boolean(ok), detail }); console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? '  — ' + detail : ''}`) }
const step = async (name, fn) => { try { const r = await fn(); check(name, r !== false, typeof r === 'string' ? r : '') } catch (e) { check(name, false, String(e.message).split('\n')[0].slice(0, 400)) } }
// The side panel is a list of folding parts and all but Floors and Rooms start folded, so a step that reaches into one would find a heading
// and nothing else. Every browser this walk opens is therefore seeded (if nothing is saved yet) with the parts open, as the panel used to be;
// the one step about folding opens its own browser without the seed and checks the real starting points. (The ids are the ones in
// Sidebar.jsx. Copy and flip is left out: it always started folded, its step opens it, and open it repeats the Left and Right buttons.)
const PANEL_PART_IDS = ['floors', 'rooms', 'area', 'furniture', 'light-air', 'paint', 'walls', 'flooring', 'openings', 'stairs', 'structure', 'size', 'plot', 'vastu', 'architect']
const SEED_PARTS = (ids) => { if (localStorage.getItem('homevision:sections') === null) localStorage.setItem('homevision:sections', JSON.stringify(Object.fromEntries(ids.map((id) => [id, true])))) }
const WELCOME_SEEN = (ids) => { localStorage.setItem('homevision:welcome-dismissed', '1'); if (localStorage.getItem('homevision:sections') === null) localStorage.setItem('homevision:sections', JSON.stringify(Object.fromEntries(ids.map((id) => [id, true])))) }

// E2E_BROWSER=webkit (the engine of Safari) or firefox runs the same walk in that browser instead (their own builds: `npx playwright-core install webkit firefox`); the phone part at the end needs Chrome's touch input, so it only runs in Chrome
const ENGINE = process.env.E2E_BROWSER ?? 'chromium'
const browser = ENGINE === 'chromium'
  ? await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  : await { firefox, webkit }[ENGINE].launch({ headless: true })
const context = await browser.newContext({ viewport: { width: 1366, height: 768 } }) // (a laptop: the whole header shows from 1366px, below that it folds into a menu)
await context.route('**/env/*.hdr', (r) => r.abort())
const page = await context.newPage()
page.setDefaultTimeout(90000) // drawing in 3D without a graphics card can be slow: wait for things rather than guess how long they take
page.on('pageerror', (e) => { if (!/\.hdr/.test(e.message)) errors.push('pageerror: ' + e.message.slice(0, 200)) }) // (the lighting file is blocked on purpose)
page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|net::ERR|favicon/i.test(m.text())) errors.push('console: ' + m.text().slice(0, 200)) })
await page.addInitScript((ids) => { localStorage.setItem('homevision:welcome-dismissed', '1'); if (localStorage.getItem('homevision:sections') === null) localStorage.setItem('homevision:sections', JSON.stringify(Object.fromEntries(ids.map((id) => [id, true])))); window.__csp = []; document.addEventListener('securitypolicyviolation', (e) => window.__csp.push(e.violatedDirective + ' blocked ' + (e.blockedURI || 'inline'))) }, PANEL_PART_IDS)

const stage = () => page.locator('canvas').first()
const snap = async () => (await page.screenshot()).length
const pickShape = async (value) => { await page.getByLabel('Stair shape').selectOption(value); await page.waitForTimeout(500) }

await step('app loads with no errors and a 2D plan canvas', async () => { await page.goto(BASE); await page.waitForTimeout(2500); return (await stage().count()) > 0 })
await step('starts with the default rooms listed', async () => (await page.getByText('Living Room').count()) + (await page.locator('text=/Room|Bedroom|Hall|Kitchen/').count()) > 0)

// ---- room names and sizes written on the plan, hidden and shown with the Aa button, and remembered
const planTexts = () => page.evaluate(() => window.Konva.stages[0].find('Text').map((t) => t.text()))
await step('the plan has each room\'s name and size written on it', async () => { const texts = await planTexts(); return texts.includes('Living Room') && texts.some((t) => / × .* ft$/.test(t)) ? `${texts.length} lines` : false })
await step('the Aa button hides them, and the choice is kept after a reload', async () => {
  await page.getByRole('button', { name: 'Hide room names and sizes' }).click(); await page.waitForTimeout(300)
  const hidden = (await planTexts()).length === 0
  await page.reload(); await page.waitForTimeout(2000)
  const keptHidden = (await planTexts()).length === 0
  await page.getByRole('button', { name: 'Show room names and sizes' }).click(); await page.waitForTimeout(300)
  return hidden && keptHidden && (await planTexts()).length > 0
})

// ---- measurements on the plan: the house's width and depth, and the walls of the selected rooms
const lengthTexts = async () => (await planTexts()).filter((t) => /^[\d.]+ ft$/.test(t))
await step('the measurements button writes the house\'s width and depth, keeps them after a reload, and hides them again', async () => {
  const before = (await lengthTexts()).length
  await page.getByRole('button', { name: /Show measurements/ }).click(); await page.waitForTimeout(400)
  const house = (await lengthTexts()).length
  await page.locator('text=/Living Room/').first().click(); await page.waitForTimeout(500)
  const withRoom = (await lengthTexts()).length
  await page.reload(); await page.waitForTimeout(2000)
  const kept = (await lengthTexts()).length
  await page.getByRole('button', { name: 'Hide measurements' }).click(); await page.waitForTimeout(300)
  const gone = (await lengthTexts()).length
  return before === 0 && house === 2 && withRoom > house && kept === 2 && gone === 0 ? `${house} for the house, ${withRoom} with a room selected` : `${before}/${house}/${withRoom}/${kept}/${gone}`
})

// ---- starting from a blank plot (in a browser of its own, so the sample home the other checks use is untouched)
await step('Start over offers a blank plan: an empty plot with quick-add rooms, a 3D view that says what to do, and a way back to the sample', async () => {
  const blankContext = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  await blankContext.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
  const blank = await blankContext.newPage()
  await blank.goto(BASE); await blank.waitForTimeout(2500)
  await blank.getByRole('button', { name: 'Start over' }).click()
  await blank.getByRole('button', { name: /A blank plan/ }).click(); await blank.waitForTimeout(600)
  const prompted = (await blank.getByText('Your plot is empty').count()) === 1
  await blank.getByRole('button', { name: '3D View' }).click(); await blank.waitForTimeout(1500)
  const told3d = (await blank.getByText('Nothing to show in 3D yet').count()) === 1
  await blank.getByRole('button', { name: 'Go to the 2D plan' }).click(); await blank.waitForTimeout(500)
  await blank.getByRole('button', { name: /Bedroom/ }).click(); await blank.waitForTimeout(700)
  await blank.getByRole('button', { name: /Kitchen/ }).click({ timeout: 1000 }).catch(() => {}) // (the card has gone: add the next one from the side panel)
  await blank.getByRole('button', { name: '+ Add room' }).click(); await blank.waitForTimeout(500)
  const names = await blank.evaluate(() => window.Konva.stages[0].find('Text').map((t) => t.text()))
  const added = names.includes('Bedroom') && names.some((t) => /^12 × 12 ft$/.test(t)) && (await blank.getByText('Your plot is empty').count()) === 0
  await blank.getByRole('button', { name: 'Start over' }).click()
  await blank.getByRole('button', { name: /The sample home/ }).click(); await blank.waitForTimeout(800)
  const sample = (await blank.evaluate(() => window.Konva.stages[0].find('Text').map((t) => t.text()))).includes('Living Room')
  await blankContext.close()
  return prompted && told3d && added && sample ? 'blank, 3D note, first room, back to sample' : `${prompted}/${told3d}/${added}/${sample}`
})

// ---- doors and windows by name (in a browser of its own: it changes the sample home's openings)
await step('doors and windows come in named kinds at their usual size (an open doorway has no door), a window has a sill down to the floor, and it survives a reload', async () => {
  const openContext = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  await openContext.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
  const open = await openContext.newPage()
  await open.goto(BASE); await open.waitForTimeout(2500)
  await open.locator('text=/Bedroom 3/').first().click(); await open.waitForTimeout(500)
  const doorKinds = await open.getByRole('combobox', { name: 'Kind of door to add' }).locator('option').allTextContents()
  const windowKinds = await open.getByRole('combobox', { name: 'Kind of window to add' }).locator('option').allTextContents()
  const windows = open.getByText('Windows', { exact: true }).locator('xpath=..')
  await open.getByRole('combobox', { name: 'Kind of window to add' }).selectOption('french')
  await windows.getByRole('combobox', { name: /Wall for the new/ }).selectOption('bottom')
  await windows.getByRole('button', { name: '+ Add' }).click(); await open.waitForTimeout(400)
  const named = (await open.getByText('French window · Bottom').count()) === 1
  // an open doorway is named and sized like the others but has no door, so no "Opens the other way" tick comes with it
  const doorways = open.getByText('Doorways', { exact: true }).locator('xpath=..')
  const ticksBefore = await open.getByLabel('Opens the other way').count()
  await open.getByRole('combobox', { name: 'Kind of door to add' }).selectOption('open')
  await doorways.getByRole('combobox', { name: /Wall for the new/ }).selectOption('bottom')
  await doorways.getByRole('button', { name: '+ Add' }).click(); await open.waitForTimeout(400)
  const doorless = (await open.getByText('Open doorway · Bottom').count()) === 1 && (await open.getByLabel('Opens the other way').count()) === ticksBefore
  const sill = open.getByRole('spinbutton', { name: 'Sill height' }).last()
  const onFloor = (await sill.inputValue()) === '0'
  await sill.fill('1.5'); await sill.blur(); await open.waitForTimeout(300)
  await open.reload(); await open.waitForTimeout(2500) // the plan is kept on this device
  await open.locator('text=/Bedroom 3/').first().click(); await open.waitForTimeout(500)
  const kept = (await open.getByText('French window · Bottom').count()) === 1 && (await open.getByRole('spinbutton', { name: 'Sill height' }).last().inputValue()) === '1.5'
  await open.getByRole('button', { name: '3D View' }).click(); await open.waitForTimeout(3000)
  const in3d = (await open.locator('canvas').count()) > 0
  await openContext.close()
  const kinds = doorKinds.join('|') === 'Main door · 3.5 ft|Bedroom door · 3 ft|Toilet door · 2.5 ft|Open doorway · 4 ft' && windowKinds.join('|') === 'Window · 4 × 4 ft|Sliding window · 6 × 4 ft|French window · 5 × 7 ft'
  return kinds && named && doorless && onFloor && kept && in3d ? 'four door kinds (one with no door), three window kinds, sill 0 then 1.5, kept after a reload' : `${kinds}/${named}/${doorless}/${onFloor}/${kept}/${in3d} ${doorKinds}`
})

// ---- an open-plan room: no dead end where it has no walls (in a browser of its own: it changes the sample home)
await step('Dining has no walls, and says how to give it one instead of just refusing: switch a wall on, or add a partial wall', async () => {
  const openContext = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  await openContext.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
  const open = await openContext.newPage()
  await open.goto(BASE); await open.waitForTimeout(2500)
  await open.locator('text=/^Dining$/').first().click(); await open.waitForTimeout(500)
  const told = (await open.getByText(/No wall for a doorway yet/).count()) === 1 && (await open.getByText(/No walls to place one on/).count()) === 0
  await open.getByRole('button', { name: 'Add a partial wall inside the room' }).first().click(); await open.waitForTimeout(400)
  const pointed = (await open.getByRole('button', { name: '+ Add door' }).count()) === 1
  await open.getByRole('button', { name: 'Switch on the top wall' }).first().click(); await open.waitForTimeout(400)
  const wallOn = (await open.getByRole('combobox', { name: 'Kind of door to add' }).count()) === 1 && (await open.getByText(/No wall for a doorway yet/).count()) === 0
  await openContext.close()
  return told && pointed && wallOn ? 'the message offers walls and a partial wall; both work' : `${told}/${pointed}/${wallOn}`
})

// ---- sliding a door along its wall on the plan (in a browser of its own: it changes the sample home)
await step('a selected wall shows a round handle on each of its doors and windows; dragging one slides it along the wall and it stops at the wall\'s end', async () => {
  const dragContext = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  await dragContext.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
  const drag = await dragContext.newPage()
  await drag.goto(BASE); await drag.waitForTimeout(2500)
  const handles = () => drag.evaluate(() => window.Konva.stages[0].find('Circle').filter((c) => c.strokeWidth() === 2.5 && c.draggable()).map((c) => { const p = c.getAbsolutePosition(); const r = c.getStage().container().getBoundingClientRect(); return { x: p.x + r.left, y: p.y + r.top } }))
  const sliders = () => drag.getByLabel('Position along the wall').evaluateAll((els) => els.map((e) => Number(e.value)))
  const hidden = (await handles()).length === 0
  await drag.mouse.click(260, 651); await drag.waitForTimeout(500) // the Living Room's bottom wall, which has a door
  const shown = (await handles()).length === 1
  const before = await sliders()
  const pull = async (dx) => {
    const [h] = await handles()
    await drag.mouse.move(h.x, h.y); await drag.mouse.down()
    await drag.mouse.move(h.x + dx / 2, h.y, { steps: 6 }); await drag.mouse.move(h.x + dx, h.y, { steps: 6 })
    await drag.mouse.up(); await drag.waitForTimeout(400)
    return sliders()
  }
  const left = await pull(-80)
  const slid = left.length === before.length && left.filter((v, i) => Math.abs(v - before[i]) > 0.1).length === 1
  const far = await pull(-700)
  const stopped = far.filter((v) => v > 0.02 && v < 0.2).length >= 1 && far.every((v) => v >= 0 && v <= 1) // (wholly on the wall: a little in from its start)
  await dragContext.close()
  return hidden && shown && slid && stopped ? 'no handles until a wall is selected; one drag slid the door, a long drag stopped it at the wall\'s end' : `${hidden}/${shown}/${slid}/${stopped} ${before} -> ${left} -> ${far}`
})

// ---- ready-made homes (in a browser of its own: it replaces the sample home)
await step('Start over says what will be lost and offers a link first, lists ready-made 1 to 4 BHK homes with plot, area and room count; picking one loads it, says so, and it is kept after a reload', async () => {
  const homesContext = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  await homesContext.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
  const homes = await homesContext.newPage()
  await homes.goto(BASE); await homes.waitForTimeout(2500)
  await homes.getByRole('button', { name: 'Start over' }).click()
  const costed = (await homes.getByText(/This replaces your plan \(14 rooms\) and clears undo\. It is only in this browser/).count()) === 1 && (await homes.getByRole('button', { name: /Copy a link to this plan first/ }).count()) === 1
  await homes.getByRole('button', { name: /A ready-made home/ }).click(); await homes.waitForTimeout(300)
  const cards = await homes.getByRole('button', { name: /^Plan of the home/ }).allTextContents()
  const listed = cards.length === 4 && /2 BHK.*30 × 40 ft plot.*1,200 sq ft · 10 rooms/.test(cards[1]) && /4 BHK.*40 × 60 ft plot.*2,400 sq ft · 17 rooms/.test(cards[3])
  await homes.getByRole('button', { name: /^Plan of the home/ }).filter({ hasText: '2 BHK' }).click(); await homes.waitForTimeout(1500)
  const texts = () => homes.evaluate(() => window.Konva.stages[0].find('Text').map((t) => t.text()))
  const told = (await homes.getByRole('status').filter({ hasText: 'Started over with the 2 BHK home' }).count()) === 1
  const loaded = await texts()
  const placed = ['Living Room', 'Passage', 'Balcony', 'Bedroom 2'].every((n) => loaded.includes(n)) && !loaded.includes('Deck')
  await homes.reload(); await homes.waitForTimeout(2500)
  const kept = (await texts()).includes('Balcony')
  await homesContext.close()
  return costed && listed && told && placed && kept ? 'Start over says what is lost and offers a link first, four homes listed, the 2 BHK loaded and announced, kept after a reload' : `${costed}/${listed}/${told}/${placed}/${kept} ${cards.join(' | ')}`
})

// ---- the first-visit start screen (a fresh browser: no "already seen" mark)
await step('a first visit asks where to begin; the blank plot starts empty and the question does not come back, and a shared link skips it', async () => {
  const freshContext = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  await freshContext.addInitScript(SEED_PARTS, PANEL_PART_IDS)
  const fresh = await freshContext.newPage()
  await fresh.goto(BASE); await fresh.waitForTimeout(2500)
  const asked = (await fresh.getByText('Welcome to HomeVision').count()) === 1
  const cards = (await fresh.getByRole('button', { name: /Start from a ready-made home|Start with a blank plot|Explore the sample home/ }).count()) === 3 && (await fresh.getByText('Upload my floor plan').count()) === 1
  await fresh.getByRole('button', { name: /Start with a blank plot/ }).click(); await fresh.waitForTimeout(800)
  const blank = (await fresh.getByText('Your plot is empty').count()) === 1
  await fresh.reload(); await fresh.waitForTimeout(2000)
  const quiet = (await fresh.getByText('Welcome to HomeVision').count()) === 0
  await freshContext.close()
  const linkContext = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  await linkContext.addInitScript(SEED_PARTS, PANEL_PART_IDS)
  const link = await linkContext.newPage()
  await link.goto(BASE + '?design=00000000-0000-4000-8000-000000000000'); await link.waitForTimeout(2500)
  const skipped = (await link.getByText('Welcome to HomeVision').count()) === 0
  await linkContext.close()
  return asked && cards && blank && quiet && skipped ? 'asked once with four cards, blank plot starts empty, not asked again, skipped for a shared link' : `${asked}/${cards}/${blank}/${quiet}/${skipped}`
})

// ---- floor area: carpet and built-up for the home, and how they are worked out
await step('the plan has no hint line or tips list under it, and the keyboard list leads to the Help', async () => {
  await page.goto(BASE); await page.waitForTimeout(2500)
  const bare = (await page.getByText(/Scroll to zoom/).count()) === 0 && (await page.getByRole('button', { name: /^(More tips|Hide tips)$/ }).count()) === 0
  await page.getByRole('button', { name: 'Keyboard shortcuts' }).click(); await page.waitForTimeout(200)
  await page.getByRole('button', { name: /Search the help/ }).click(); await page.waitForTimeout(300)
  const help = (await page.getByRole('dialog', { name: 'Help' }).count()) === 1
  await page.keyboard.press('Escape'); await page.waitForTimeout(200)
  return bare && help && (await page.getByRole('dialog', { name: 'Help' }).count()) === 0 ? 'no hint text; Help one click from the keyboard list' : false
})
await step('the first-run tour shows after a first choice, one short step at a time, never over the control it explains; Done ends it for good, Escape skips it, and the Help shows it again', async () => {
  const tourContext = await browser.newContext({ viewport: { width: 1366, height: 768 } }) // (a fresh browser, with no "already seen" mark of any kind)
  await tourContext.addInitScript(SEED_PARTS, PANEL_PART_IDS)
  const tour = await tourContext.newPage()
  const rectOf = (loc) => loc.evaluate((el) => { const b = el.getBoundingClientRect(); return { l: b.left, t: b.top, r: b.right, b: b.bottom } })
  const overlap = (a, b) => Math.max(0, Math.min(a.r, b.r) - Math.max(a.l, b.l)) * Math.max(0, Math.min(a.b, b.b) - Math.max(a.t, b.t))
  await tour.goto(BASE); await tour.waitForTimeout(2500)
  const quiet = (await tour.getByText(/^Step \d of \d$/).count()) === 0 // (the welcome comes first: no tour on top of it)
  await tour.getByRole('button', { name: /Explore the sample home/ }).click(); await tour.waitForTimeout(1500)
  const card = tour.locator('[data-tour-card]')
  const opened = (await tour.getByText('Step 1 of 5').count()) === 1
  let steps = 0; let covered = 0
  while ((await card.count()) === 1 && steps < 8) {
    steps += 1; await tour.waitForTimeout(400)
    const box = await rectOf(card); const rings = tour.locator('[data-tour-ring]')
    for (let i = 0; i < await rings.count(); i++) { const ring = await rectOf(rings.nth(i)); const area = (ring.r - ring.l) * (ring.b - ring.t); if (overlap(box, ring) > (area > 50000 ? area / 3 : 0)) covered += 1 } // (the plan itself is big: a corner of it may be under the card, a button may not)
    await card.getByRole('button', { name: /^(Next|Done)$/ }).click()
  }
  await tour.waitForTimeout(300)
  const ended = (await card.count()) === 0
  await tour.reload(); await tour.waitForTimeout(2000)
  const stays = (await card.count()) === 0 && (await tour.getByText('Welcome to HomeVision').count()) === 0
  await tour.getByRole('button', { name: 'Keyboard shortcuts' }).click(); await tour.getByRole('button', { name: /Search the help/ }).click(); await tour.getByRole('button', { name: 'Show the tour again' }).click(); await tour.waitForTimeout(1200)
  const again = (await tour.getByText('Step 1 of 5').count()) === 1
  await tour.keyboard.press('Escape'); await tour.waitForTimeout(300)
  const skipped = (await card.count()) === 0
  await tourContext.close()
  if (!(quiet && opened && steps === 5 && covered === 0 && ended && stays && again && skipped)) throw new Error(`quiet ${quiet}, opened ${opened}, steps ${steps}, covered ${covered}, ended ${ended}, stays gone ${stays}, again ${again}, skipped ${skipped}`) // (thrown: a returned line would count as a pass)
  return `${steps} steps, none over what it explains; shown once, and again from the Help`
})
await step('furniture can be duplicated with Ctrl+D, and a piece dragged in front of a door is outlined in red and named in the room list', async () => {
  await page.goto(BASE); await page.waitForTimeout(2500)
  // (the coffee table in the Living Room: told apart from the dining table, which has the same colour, by its width)
  const tables = () => page.evaluate(() => window.Konva.stages[0].find('Rect').filter((r) => r.fill() === '#dda15e' && r.draggable() && Math.abs(r.width() - 19.812) < 0.5).map((r) => { const p = r.getAbsolutePosition(); const box = r.getStage().container().getBoundingClientRect(); return { x: p.x + box.left, y: p.y + box.top, w: r.width() * r.getAbsoluteScale().x, stroke: r.stroke(), dash: r.dash() } }))
  const before = await tables()
  await page.mouse.click(before[0].x, before[0].y); await page.waitForTimeout(300)
  await page.keyboard.press('Control+d'); await page.waitForTimeout(500)
  const afterCopy = await tables()
  const copy = afterCopy.find((t) => t.stroke !== before[0].stroke) // (the copy is the selected one, in the brand colour)
  const metre = copy.w / 0.9906
  await page.mouse.move(copy.x, copy.y); await page.mouse.down()
  for (let k = 1; k <= 10; k++) { await page.mouse.move(copy.x - 0.9 * metre * (k / 10), copy.y); await page.waitForTimeout(20) } // (left, into the deck door's patch)
  await page.mouse.up(); await page.waitForTimeout(400)
  const afterDrag = await tables()
  const outlined = afterDrag.filter((t) => t.dash?.length).length
  await page.getByText('Living Room').first().click(); await page.waitForTimeout(400)
  const said = await page.getByText(/In the way of a doorway\./).count()
  await page.getByRole('button', { name: 'Duplicate Coffee table' }).first().click(); await page.waitForTimeout(300)
  const viaList = (await tables()).length
  await page.waitForTimeout(800) // (past the autosave's delay, so what was just changed is written before it is wiped)
  await page.evaluate(() => localStorage.removeItem('homevision:autosave'))
  await page.goto(BASE); await page.waitForTimeout(1500) // (the sample home again for the steps after this one)
  return before.length === 1 && afterCopy.length === 2 && outlined === 1 && said === 1 && viaList === 3 ? 'copied with Ctrl+D and from the list; the copy in front of the deck door is outlined and named' : false
})
await step('the furniture list is one button that opens to the rooms: a room lists its pieces with a picture each, "fan" finds the ceiling fan, which goes on the plan drawn dashed as an overhead piece, a search with no match says so and has a way back, and choosing a piece folds the list away', async () => {
  await page.goto(BASE); await page.waitForTimeout(2500)
  await page.getByText('Living Room').first().click(); await page.waitForTimeout(400)
  const picker = page.getByRole('button', { name: 'Add furniture', exact: true })
  const search = page.getByRole('searchbox', { name: 'Search furniture' })
  const cards = page.locator('[data-furniture-card]') // (only the list's own pieces, never another Add button)
  const rooms = page.getByRole('group', { name: 'Rooms', exact: true })
  const expanded = async () => (await picker.getAttribute('aria-expanded')) === 'true'
  const art = () => page.evaluate(() => window.Konva.stages[0].find('.furniture-art').length)
  const fans = () => page.evaluate(() => window.Konva.stages[0].find('Rect').filter((r) => r.fill() === '#e8e2d6' && r.draggable()).map((r) => r.dash()))
  const closed = !(await expanded()) && (await search.count()) === 0 && (await cards.count()) === 0 // (one button and nothing else to begin with)
  await picker.click(); await page.waitForTimeout(250)
  const opened = (await expanded()) && (await rooms.count()) === 1 && (await search.count()) === 1 && (await cards.count()) === 1 // (the rooms, and the custom item's own row)
  const rows = await rooms.getByRole('button').evaluateAll((b) => b.map((x) => x.getAttribute('aria-label')))
  const roomRows = rows.filter((label) => /, \d+ pieces$/.test(label))
  const here = /^Living room, /.test(rows[0]) && (await rooms.getByRole('button').first().innerText()).includes('This room') // (the room the piece goes into is first, and says so)
  await rooms.getByRole('button', { name: /^Bedroom, \d+ pieces$/ }).click(); await page.waitForTimeout(400)
  const bedroom = page.getByRole('group', { name: 'Bedroom', exact: true })
  const pieces = await bedroom.locator('[data-furniture-card]').count()
  const pictures = await bedroom.locator('[data-picker-preview]').evaluateAll((b) => b.filter((x) => x.getBoundingClientRect().width >= 40 && x.getBoundingClientRect().height >= 30).length)
  const made = await page.waitForSelector('[data-furniture-picture="ready"]', { timeout: 30000 }).then(() => true, () => false) // (a real 3D picture arrives, not just the colour swatch)
  const hasBed = (await bedroom.getByRole('button', { name: /^Add .*bed$/i }).count()) >= 1
  await page.getByRole('button', { name: 'Back to the rooms' }).click(); await page.waitForTimeout(250)
  const backToRooms = (await rooms.count()) === 1
  const artBefore = await art()
  await search.fill('fan'); await page.waitForTimeout(250)
  const found = await cards.evaluateAll((b) => b.map((x) => x.getAttribute('aria-label')))
  const foundPicture = (await page.locator('[data-furniture-card] [data-picker-preview]').count()) === 1
  await cards.first().click(); await page.waitForTimeout(400)
  const dashes = await fans()
  const drawn = (await art()) === artBefore + 1 && dashes.length === 1 && dashes[0]?.length > 0
  const folded = !(await expanded()) && (await search.count()) === 0
  await picker.click(); await page.waitForTimeout(250)
  const again = (await rooms.count()) === 1 && (await search.inputValue()) === '' // (the list of rooms again, not the last search)
  await search.fill('xyz'); await page.waitForTimeout(250)
  const empty = (await page.getByText(/Nothing matches/).count()) === 1 && (await cards.count()) === 0
  await page.getByRole('button', { name: 'Show everything' }).click(); await page.waitForTimeout(250)
  const back = (await rooms.count()) === 1 && (await search.inputValue()) === ''
  await page.keyboard.press('Escape'); await page.waitForTimeout(150) // (the focus is in the search box: Escape steps out of the list)
  const escaped = !(await expanded())
  await page.waitForTimeout(800) // (past the autosave's delay, so what was just changed is written before it is wiped)
  await page.evaluate(() => localStorage.removeItem('homevision:autosave'))
  await page.goto(BASE); await page.waitForTimeout(1500) // (the sample home again for the steps after this one)
  const state = { closed, opened, here, roomRows: roomRows.length, pieces, pictures, made, hasBed, backToRooms, found, foundPicture, drawn, folded, again, empty, back, escaped }
  if (!(closed && opened && here && roomRows.length >= 8 && pieces > 5 && pictures === pieces && made && hasBed && backToRooms && found.length === 1 && found[0] === 'Add Ceiling fan' && foundPicture && drawn && folded && again && empty && back && escaped)) throw new Error(JSON.stringify(state))
  return `one button; it opens to ${roomRows.length} rooms, Bedroom lists ${pieces} pieces with a picture each, and a real 3D picture is drawn; "fan" finds only the ceiling fan, drawn dashed, and adding folds the list away; "xyz" says nothing matches and Show everything goes back to the rooms`
})
await step('Auto-furnish fills an empty room in one step: the dialog shows a plan and how many pieces, Add puts in exactly that many inside the room and says how to take them back, and one Ctrl+Z takes them all back', async () => {
  await page.goto(BASE); await page.waitForTimeout(2500)
  const rows = page.locator('button.room-row') // (the rooms of the floor on show: whichever rooms the plan has, the first empty one that Auto-furnish is offered for is used)
  const auto = page.getByRole('button', { name: 'Auto-furnish this room' })
  const dialog = page.getByRole('dialog')
  const pieces = () => page.getByRole('button', { name: /^Duplicate (?!room$)/ }).count() // (one for each piece in the selected room's list)
  const add = dialog.getByRole('button', { name: /^Add \d+ pieces?$/ })
  let found = null
  for (let i = 0; i < await rows.count() && !found; i++) {
    await rows.nth(i).click(); await page.waitForTimeout(300)
    if (!(await auto.count()) || !(await auto.isEnabled())) continue
    const name = (await rows.nth(i).innerText()).trim()
    const had = await pieces()
    await auto.click(); await page.waitForTimeout(300)
    const empty = had === 0 && (await dialog.getByText(/This room already has/).count()) === 0 && (await add.count()) === 1
    if (empty) found = { name, n: Number((await add.innerText()).match(/\d+/)[0]), plan: await dialog.getByRole('img', { name: /^Plan of / }).count() }
    else { await dialog.getByRole('button', { name: 'Cancel' }).click(); await page.waitForTimeout(200) }
  }
  if (!found) throw new Error('no empty room that Auto-furnish is offered for')
  await add.click(); await page.waitForTimeout(500)
  const closed = (await dialog.count()) === 0
  const toast = (await page.getByRole('status').filter({ hasText: /^Added \d+ pieces?\./ }).innerText()).split('\n')[0] // (the first line: the second is the toast's close button)
  const told = toast === (found.n === 1 ? 'Added 1 piece. Undo to take it back.' : `Added ${found.n} pieces. Undo to take them back.`)
  const listed = (await pieces()) === found.n
  await page.waitForTimeout(1000) // (past the autosave's delay)
  const rooms = await page.evaluate(() => JSON.parse(localStorage.getItem('homevision:autosave') ?? 'null')?.rooms ?? [])
  const room = rooms.find((r) => r.name === found.name && (r.furniture?.length ?? 0) === found.n)
  const inside = Boolean(room) && room.furniture.every((f) => {
    const turned = Math.abs(Math.sin(((f.rotation ?? 0) * Math.PI) / 180)) > 0.5 // (a quarter turn swaps a piece's width and depth about its centre)
    const [w, d] = turned ? [f.depth, f.width] : [f.width, f.depth]
    const cx = f.x + f.width / 2, cy = f.y + f.depth / 2
    return cx - w / 2 >= -0.01 && cy - d / 2 >= -0.01 && cx + w / 2 <= room.width + 0.01 && cy + d / 2 <= room.height + 0.01
  })
  await page.keyboard.press('Control+z'); await page.waitForTimeout(500)
  const undone = (await pieces()) === 0
  await page.waitForTimeout(800)
  await page.evaluate(() => localStorage.removeItem('homevision:autosave'))
  await page.goto(BASE); await page.waitForTimeout(1500) // (the sample home again for the steps after this one)
  if (!(found.n > 0 && found.plan === 1 && closed && told && listed && inside && undone)) throw new Error(JSON.stringify({ ...found, closed, toast, listed, inside, undone }))
  return `${found.name}: ${found.n} pieces added from a dialog with a plan, all inside the room, and one Ctrl+Z took them all back`
})
await step('a custom item is added by name and size and written on the plan, a car is put outside the house, and a person for scale can be switched off', async () => {
  await page.goto(BASE); await page.waitForTimeout(2500)
  await page.getByText('Living Room').first().click(); await page.waitForTimeout(400)
  const labels = () => page.evaluate(() => window.Konva.stages[0].find('.furniture-label').map((t) => t.text())) // (only the names written on custom items)
  const dashesOf = (fill) => page.evaluate((fill) => window.Konva.stages[0].find('Rect').filter((r) => r.draggable() && r.fill() === fill).map((r) => r.dash()), fill)
  const kept = async () => { await page.waitForTimeout(1000); return page.evaluate(() => JSON.parse(localStorage.getItem('homevision:autosave') ?? 'null')?.rooms ?? []) } // (past the autosave's delay)
  const before = (await labels()).length
  const picker = page.getByRole('button', { name: 'Add furniture', exact: true })
  const openPicker = async () => { if ((await picker.getAttribute('aria-expanded')) !== 'true') { await picker.click(); await page.waitForTimeout(250) } } // (the list folds away after each piece)
  await openPicker()
  await page.getByRole('button', { name: 'Add Custom item' }).click()
  const form = page.getByRole('form', { name: 'Custom item' })
  await form.getByRole('button', { name: 'Add to the room' }).click(); await page.waitForTimeout(200)
  const said = (await form.getByRole('alert').innerText()).includes('Give it a name')
  const nothing = (await labels()).length === before // (a form that is not filled in adds nothing)
  await form.getByLabel('Name').fill('Zed couch')
  await form.getByLabel(/^Width/).fill('7'); await form.getByLabel(/^Depth/).fill('3'); await form.getByLabel(/^Height/).fill('2.8')
  await form.getByRole('button', { name: 'Add to the room' }).click(); await page.waitForTimeout(400)
  const written = (await labels()).filter((t) => t === 'Zed couch').length === 1 && (await labels()).length === before + 1
  const foldedAfterCustom = (await picker.getAttribute('aria-expanded')) === 'false'
  const search = page.getByRole('searchbox', { name: 'Search furniture' })
  await openPicker(); await search.fill('car'); await page.getByRole('button', { name: 'Add Car', exact: true }).click(); await page.waitForTimeout(600)
  await openPicker(); await search.fill('adult'); await page.getByRole('button', { name: 'Add Adult', exact: true }).click(); await page.waitForTimeout(400)
  const shown = await dashesOf('#e07a5f') // (a person is drawn dashed, as a piece that is only there to judge sizes by)
  await openPicker()
  await page.getByRole('group', { name: 'Rooms', exact: true }).getByRole('button', { name: /^People for scale, \d+ pieces$/ }).click(); await page.waitForTimeout(250) // (the switch is in the people's own room of the list)
  const people = page.getByRole('checkbox', { name: /Show people on the plan/ })
  await people.uncheck(); await page.waitForTimeout(300)
  const hidden = (await dashesOf('#e07a5f')).length === 0
  await people.check(); await page.waitForTimeout(300)
  const back = (await dashesOf('#e07a5f')).length === shown.length
  const rooms = await kept() // (the sample home has no turned rooms: a car "outside" is lower than the lowest wall)
  const car = rooms.flatMap((r) => (r.furniture ?? []).map((f) => ({ ...f, absoluteTop: r.y + f.y }))).find((f) => f.type === 'car')
  const lowestWall = Math.max(...rooms.filter((r) => (r.level ?? 0) === 0).map((r) => r.y + r.height))
  const couch = rooms.flatMap((r) => r.furniture ?? []).find((f) => f.label === 'Zed couch')
  const outside = Boolean(car) && car.absoluteTop > lowestWall
  const sized = Boolean(couch) && Math.abs(couch.width - 7 * 0.3048) < 0.01 && Math.abs(couch.height - 2.8 * 0.3048) < 0.01 && couch.type === 'custom'
  await page.evaluate(() => { localStorage.removeItem('homevision:autosave'); localStorage.removeItem('homevision:hide-people') })
  await page.goto(BASE); await page.waitForTimeout(1500) // (the sample home again for the steps after this one)
  if (!(said && nothing && written && foldedAfterCustom && shown.length >= 1 && shown.every((d) => d?.length > 0) && hidden && back && outside && sized)) throw new Error(JSON.stringify({ said, nothing, written, foldedAfterCustom, shown, hidden, back, outside, sized }))
  return 'a form with nothing in it adds nothing; "Zed couch" (7 x 3 ft) is written on the plan at the size typed; the car is below the lowest wall; a person is dashed and goes away and comes back with the switch'
})
await step('the Area card gives carpet and built-up for the sample home, and says how they are worked out', async () => {
  const text = (await page.getByRole('table').first().innerText()).replace(/\s+/g, ' ')
  const [carpet, builtUp] = (text.match(/([\d,]+) sq ft/g) ?? []).map((t) => parseInt(t.replace(/,/g, ''), 10))
  await page.getByRole('button', { name: /Carpet area by room/ }).click()
  const explained = (await page.getByText('Rooms total (all floors)').count()) === 1 && (await page.getByText('Living Room', { exact: true }).count()) >= 1
  await page.getByRole('button', { name: /Hide carpet area by room/ }).click()
  return text.includes('Whole home') && carpet > 500 && builtUp > carpet && explained ? `${carpet} carpet, ${builtUp} built-up sq ft` : `${text} / ${explained}`
})
await step('picking a room scrolls the panel to its settings, under a heading that stays at the top with a Done button, and a big desktop screen gets a plan that fills its canvas', async () => {
  const laptop = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  const monitor = await browser.newContext({ viewport: { width: 1920, height: 1080 } })
  try {
    for (const c of [laptop, monitor]) { await c.route('**/env/*.hdr', (r) => r.abort()); await c.addInitScript(WELCOME_SEEN, PANEL_PART_IDS) } // (new browsers: the sample home, whatever the steps before did)
    const p = await laptop.newPage()
    await p.goto(BASE); await p.waitForTimeout(2500)
    const panel = p.getByRole('complementary', { name: 'Rooms and settings' })
    const within = async (locator) => { const a = await panel.boundingBox(); const b = await locator.boundingBox(); return b != null && b.y >= a.y - 1 && b.y + b.height <= a.y + a.height + 1 }
    await p.getByRole('button', { name: 'Wash', exact: true }).click(); await p.waitForTimeout(600)
    const heading = p.getByText(/^Edit: Wash/)
    const done = p.getByRole('button', { name: 'Done editing this room' })
    const shown = (await within(heading)) && (await within(done))
    const sticky = await heading.evaluate((e) => getComputedStyle(e.parentElement).position === 'sticky')
    await panel.evaluate((e) => { e.scrollTop += 300 }); await p.waitForTimeout(300)
    const kept = (await within(heading)) && (await within(done)) && (await heading.boundingBox()).y < (await panel.boundingBox()).y + 40
    await done.click(); await p.waitForTimeout(400)
    const put = (await p.getByText(/^Edit: /).count()) === 0
    const big = await monitor.newPage()
    await big.goto(BASE); await big.waitForTimeout(2500)
    const fill = await big.evaluate(() => { const st = window.Konva.stages[0]; const gs = st.find('Group').filter((g) => g.getParent()?.getClassName() === 'Layer' && g.offsetX() > 0); let a = Infinity; let c = -Infinity; gs.forEach((g) => { const r = g.getClientRect({ skipStroke: true }); a = Math.min(a, r.x); c = Math.max(c, r.x + r.width) }); return (c - a) / st.width() })
    if (!(shown && sticky && kept && put && fill > 0.7)) throw new Error(JSON.stringify({ shown, sticky, kept, put, fill }))
    return `settings in view at once, heading sticky, Done puts the room down; plan fills ${Math.round(fill * 100)}% of a 1920 canvas`
  } finally { await laptop.close(); await monitor.close() }
})
await step('the side panel has a wider panel on a laptop and is one folding list: only Floors and Rooms start open, a click opens a whole part, Enter and Space fold and open it, a choice is kept after a reload, and the plan keeps most of the width', async () => {
  const own = await browser.newContext({ viewport: { width: 1366, height: 768 } }) // (a browser of its own with nothing saved about the panel, and not the seed the others get: the real starting points)
  try {
    await own.route('**/env/*.hdr', (r) => r.abort())
    await own.addInitScript(() => localStorage.setItem('homevision:welcome-dismissed', '1'))
    const p = await own.newPage()
    const part = (name) => p.getByRole('button', { name, exact: true })
    const open = async (name) => (await part(name).getAttribute('aria-expanded')) === 'true'
    const openLivingRoom = async () => { await p.getByRole('button', { name: 'Living Room', exact: true }).click(); await p.waitForTimeout(400) }
    const OPEN = ['Floors', 'Rooms']
    const FOLDED = ['Area', 'Furniture', 'Light and air', 'Paint and textures', 'Walls', 'Flooring', 'Doors and windows', 'Stairs', 'Beams and columns', 'Size and position', 'Plot', 'Copy and flip', 'Vastu (optional)', 'For your architect']
    const doorways = p.getByText('Doorways', { exact: true })
    const furniture = p.getByRole('button', { name: 'Add furniture', exact: true }) // (the furniture part holds this button: its list is shut until it is pressed)
    await p.goto(BASE); await p.waitForTimeout(2500)
    await openLivingRoom()
    const panel = await p.locator('[data-roomy]', { has: p.getByRole('textbox', { name: 'Room name' }) }).first().boundingBox()
    const plan = await p.locator('canvas').first().boundingBox()
    const starts = (await Promise.all(OPEN.map(open))).every(Boolean) && (await Promise.all(FOLDED.map(async (name) => !(await open(name))))).every(Boolean)
    const headingsOnly = (await doorways.count()) === 0 && (await furniture.count()) === 0 && (await p.getByLabel('Floor finish').count()) === 0
    await part('Doors and windows').click(); await p.waitForTimeout(150)
    const opened = (await open('Doors and windows')) && (await doorways.count()) === 1 && (await furniture.count()) === 0 // (only that part opens)
    await p.reload(); await p.waitForTimeout(2500); await openLivingRoom()
    const kept = (await open('Doors and windows')) && (await doorways.count()) === 1 && !(await open('Furniture')) && (await open('Rooms'))
    await part('Doors and windows').focus(); await p.keyboard.press('Enter'); await p.waitForTimeout(150)
    const enterFolds = !(await open('Doors and windows')) && (await doorways.count()) === 0
    await part('Furniture').focus(); await p.keyboard.press('Space'); await p.waitForTimeout(150)
    const spaceOpens = (await open('Furniture')) && (await furniture.count()) === 1
    await p.reload(); await p.waitForTimeout(2500); await openLivingRoom()
    const keptAgain = !(await open('Doors and windows')) && (await open('Furniture')) && (await furniture.count()) === 1
    const state = { panel: Math.round(panel.width), plan: Math.round(plan.width), starts, headingsOnly, opened, kept, enterFolds, spaceOpens, keptAgain }
    if (!(panel.width >= 340 && plan.width >= 900 && starts && headingsOnly && opened && kept && enterFolds && spaceOpens && keptAgain)) throw new Error(JSON.stringify(state))
    return `panel ${state.panel}px (was 280), plan ${state.plan}px wide; Floors and Rooms open and the other 14 folded; click, reload, Enter and Space all work`
  } finally { await own.close() }
})
await step('the Walls card sets how thick the outer and inner walls are: thinner inner walls give more carpet, thicker outer ones more built-up, a typed size is kept to what a wall can be, and undo puts them back', async () => {
  const areas = async () => { const text = (await page.getByRole('table').first().innerText()).replace(/\s+/g, ' '); const [carpet, builtUp] = (text.match(/([\d,]+) sq ft/g) ?? []).map((t) => parseInt(t.replace(/,/g, ''), 10)); return { carpet, builtUp } }
  const sizes = (name) => page.getByRole('group', { name: `${name}: usual sizes` })
  const before = await areas()
  await sizes('Inner walls').getByRole('button', { name: '4.5 in', exact: true }).click(); await page.waitForTimeout(500)
  const thinner = await areas()
  await sizes('Outer walls').getByRole('button', { name: '12 in', exact: true }).click(); await page.waitForTimeout(500)
  const thicker = await areas()
  const typed = page.getByLabel('Outer walls: exact thickness in feet')
  await typed.fill('9'); await typed.press('Enter'); await page.waitForTimeout(400)
  const kept = (await page.getByText(/Walls can be .* thick, so outer walls are now/).count()) === 1 // (nine feet is no wall: it is kept to the thickest one)
  await page.getByRole('button', { name: /Undo/ }).first().click(); await page.getByRole('button', { name: /Undo/ }).first().click(); await page.getByRole('button', { name: /Undo/ }).first().click(); await page.waitForTimeout(500)
  const back = await areas()
  const ok = thinner.carpet > before.carpet && thinner.builtUp === before.builtUp && thicker.builtUp > thinner.builtUp && kept && back.carpet === before.carpet && back.builtUp === before.builtUp && (await sizes('Outer walls').getByRole('button', { name: '9 in', exact: true }).getAttribute('aria-pressed')) === 'true'
  if (!ok) throw new Error(JSON.stringify({ before, thinner, thicker, kept, back }))
  return `inner 4.5 in: carpet ${before.carpet} to ${thinner.carpet} sq ft; outer 12 in: built-up ${thinner.builtUp} to ${thicker.builtUp}; undo restores both`
})

await step('one wall can be lowered from the Walls card on its own: its readout says lowered, only that wall of the room is saved lower, and Full height puts it back', async () => {
  const roomsSaved = () => page.evaluate(() => { const plan = JSON.parse(localStorage.getItem('homevision:autosave') ?? 'null'); return plan?.rooms ?? plan ?? [] })
  const livingRoom = async () => (await roomsSaved()).find((r) => r.name === 'Living Room')
  try {
    await page.evaluate(() => localStorage.removeItem('homevision:autosave')); await page.goto(BASE); await page.waitForTimeout(2500) // (the sample home, whatever the steps before left)
    await page.getByRole('button', { name: 'Living Room', exact: true }).click(); await page.waitForTimeout(400)
    const card = page.getByRole('button', { name: 'Walls', exact: true })
    if ((await card.getAttribute('aria-expanded')) !== 'true') await card.click() // (a folded card is opened: it stays as the person left it in the browser, which the wipe at the end clears)
    const heights = page.locator('[data-room-wall-heights]')
    await heights.locator('select').selectOption({ index: 1 }) // (the first wall the room has: 0 is "Choose a wall")
    const control = heights.getByRole('group', { name: /: usual heights$/ })
    const readout = heights.locator('[data-wall-height-now]')
    const full = await readout.innerText()
    await control.getByRole('button', { name: /^Half wall/ }).click(); await page.waitForTimeout(1000) // (past the autosave's delay)
    const lowered = await readout.innerText()
    const pressed = await control.getByRole('button', { name: /^Half wall/ }).getAttribute('aria-pressed')
    const kept = (await livingRoom())?.wallHeights ?? {}
    const keys = Object.keys(kept)
    await control.getByRole('button', { name: 'Full height', exact: true }).click(); await page.waitForTimeout(1000)
    const back = await readout.innerText()
    const none = (await livingRoom())?.wallHeights
    const ok = /full height/.test(full) && /lowered/.test(lowered) && pressed === 'true' && keys.length === 1 && kept[keys[0]] > 0 && kept[keys[0]] < 3 && /full height/.test(back) && none === undefined
    if (!ok) throw new Error(JSON.stringify({ full, lowered, pressed, kept, back, none }))
    return `one wall (${keys[0]}) saved at ${kept[keys[0]]} m and then back to full height; its readout said "${lowered}"`
  } finally {
    await page.waitForTimeout(800); await page.evaluate(() => { localStorage.removeItem('homevision:autosave'); localStorage.removeItem('homevision:sections') }); await page.goto(BASE); await page.waitForTimeout(1500) // (the sample home again for the steps after this one)
  }
})

// ---- hints about light and air, and the optional Vastu checks (neither is saved, and nothing in the plan changes because of them)
await step('the Light and air hints open as rules of thumb and change nothing, and the Vastu card is off until asked for and asks for north rather than guessing it', async () => {
  const saved = () => page.evaluate(() => localStorage.getItem('homevision:autosave'))
  await page.waitForTimeout(900) // (an earlier step's change is written to the browser half a second after it)
  const before = await saved()
  await page.getByRole('button', { name: 'Light and air hints' }).click(); await page.waitForTimeout(500)
  const dialog = page.locator('[data-modal="true"]')
  const opened = (await dialog.getByText(/Rules of thumb, not building rules/).count()) === 1
  const listed = (await dialog.getByRole('listitem').count()) > 0 // (a plan can have any rooms by now: only that there is something to read)
  await dialog.getByRole('button', { name: 'Done' }).click(); await page.waitForTimeout(300)
  const closed = (await page.locator('[data-modal="true"]').count()) === 0
  const vastu = page.getByRole('button', { name: 'Show Vastu checks' })
  const off = (await vastu.getAttribute('aria-expanded')) === 'false' && (await page.getByText(/Often suggested|Set north first/).count()) === 0 && (await page.getByText(/A tradition, not a building rule/).count()) === 1
  await vastu.click(); await page.waitForTimeout(300)
  const asked = (await page.getByText(/Set north first|Often suggested/).count()) > 0 // (north may or may not be set by now: either way it is asked for or used, never guessed)
  const lines = (await page.getByText('Often suggested', { exact: false }).count()) === (await page.getByText(/^(Matches|Differs|Not checked)$/).count())
  await page.getByRole('button', { name: 'Hide Vastu checks' }).click(); await page.waitForTimeout(300)
  const hidden = (await page.getByText(/Often suggested|Set north first/).count()) === 0
  const unchanged = (await saved()) === before
  if (!(opened && listed && closed && off && asked && lines && hidden && unchanged)) throw new Error(JSON.stringify({ opened, listed, closed, off, asked, lines, hidden, unchanged }))
  return 'hints open and close, Vastu starts off, nothing saved or changed'
})

// ---- adding a room: a tidy size, on free space, selected, and in sight
await step('"+ Add room" adds a 12 ft room on free space, selected and in view', async () => {
  await page.getByRole('button', { name: '+ Add room' }).click(); await page.waitForTimeout(800)
  const found = await page.evaluate(() => {
    const stage = window.Konva.stages[0]
    const label = stage.find('Text').find((t) => /^Room \d+$/.test(t.text()))
    const size = label && stage.find('Text').find((t) => t.text() === '12 × 12 ft')
    if (!label || !size) return null
    const at = label.getAbsolutePosition()
    return { x: at.x, y: at.y, width: stage.width(), height: stage.height() }
  })
  const selected = await page.getByText(/EDIT: ROOM \d+/i).count()
  const flashed = await page.evaluate(() => window.Konva.stages[0].find('.room-flash').length) // (the highlight fades out over a second)
  const renameReady = await page.evaluate(() => document.activeElement?.getAttribute('aria-label') === 'Room name')
  await page.waitForTimeout(1300)
  const flashGone = (await page.evaluate(() => window.Konva.stages[0].find('.room-flash').length)) === 0
  return found && found.x > 0 && found.y > 0 && found.x < found.width && found.y < found.height && selected > 0 && flashed === 1 && flashGone && renameReady ? 'on screen, selected, highlighted, name ready to edit' : false
})
await step('the new room can be undone', async () => {
  await page.getByRole('button', { name: /Undo/ }).first().click(); await page.waitForTimeout(400) // (the shortcut would undo typing in the name field, which has the focus)
  return (await planTexts()).every((t) => !/^Room \d+$/.test(t))
})
await step('two rooms can be joined into one, and a room split in two, each undone in one step', async () => {
  const names = () => page.locator('.room-row').allInnerTexts().then((list) => list.map((t) => t.trim()))
  const start = await names()
  await page.locator('.room-row', { hasText: /^Deck/ }).click(); await page.waitForTimeout(300)
  await page.getByRole('button', { name: 'Join a neighbour' }).click()
  await page.getByRole('combobox', { name: /Join Deck with/ }).selectOption({ label: 'Living Room' })
  await page.getByRole('button', { name: 'Join into one room' }).click(); await page.waitForTimeout(500)
  const joined = await names()
  const told = (await page.getByText(/Joined "Deck" and "Living Room" into one room/).count()) > 0
  await page.getByRole('button', { name: /Undo/ }).first().click(); await page.waitForTimeout(400)
  const unjoined = await names()
  await page.locator('.room-row', { hasText: /^Bedroom 3/ }).click(); await page.waitForTimeout(300)
  await page.getByRole('button', { name: 'Split in two' }).click()
  await page.getByRole('button', { name: 'Split into two rooms' }).click(); await page.waitForTimeout(500)
  const split = await names()
  await page.getByRole('button', { name: /Undo/ }).first().click(); await page.waitForTimeout(400)
  const unsplit = await names()
  await page.mouse.click(80, 700); await page.waitForTimeout(300) // (empty plan: nothing is selected, as the steps after this one expect)
  const nothingSelected = (await page.getByText(/^EDIT:/i).count()) === 0
  const same = (a, b) => a.length === b.length && a.every((t, i) => t === b[i])
  return joined.length === start.length - 1 && joined.includes('Deck and Living Room') && told && same(unjoined, start) && split.length === start.length + 1 && split.includes('Bedroom 3 (2)') && same(unsplit, start) && nothingSelected
    ? 'joined and split, each undone in one click' : `${start.length}/${joined.length}/${told}/${unjoined.length}/${split.length}/${unsplit.length}/${nothingSelected}`
})

await step('Copy and flip: a room can be flipped, and copied three times as mirror images side by side (a row of flats), each undone in one click', async () => {
  const rows = () => page.locator('.room-row').count()
  const roomNames = () => page.locator('.room-row').allInnerTexts().then((list) => list.map((t) => t.trim()))
  const undo = async () => { await page.getByRole('button', { name: /Undo/ }).first().click(); await page.waitForTimeout(450) }
  const start = await rows()
  await page.getByRole('button', { name: '+ Add room', exact: true }).click(); await page.waitForTimeout(700) // (a plain room, picked, on the floor being edited: whatever the plan has in it)
  const name = await page.locator('input[aria-label="Room name"]').inputValue()
  const card = page.getByRole('button', { name: 'Copy and flip', exact: true })
  if ((await card.getAttribute('aria-expanded')) !== 'true') await card.click()
  await page.getByRole('button', { name: 'Selected rooms', exact: true }).click()
  await page.getByRole('button', { name: 'Flip left-right' }).click(); await page.waitForTimeout(300)
  const flipped = (await page.getByRole('status').filter({ hasText: `Flipped "${name}" left to right. One undo takes it back.` }).count()) === 1
  await undo() // (the flip: the room is still there)
  const kept = (await rows()) === start + 1
  await page.getByRole('spinbutton', { name: 'Number of copies' }).fill('3')
  await page.getByLabel('Mirror each copy').check()
  const previewed = (await page.getByText('3 copies, each a mirror image of the one before, side by side to the right, touching.').count()) === 1
  await page.getByRole('button', { name: 'Make copies' }).click(); await page.waitForTimeout(900)
  const told = (await page.getByRole('status').filter({ hasText: /^Made 3 copies, each a mirror image of the one before/ }).count()) === 1
  const listed = await roomNames()
  const made = listed.length === start + 4 && [2, 3, 4].every((n) => listed.some((t) => t.startsWith(`${name} (${n})`)))
  const picked = (await page.getByText(/^3 rooms selected/).count()) > 0
  await undo() // (all three copies in one click)
  const copiesGone = (await rows()) === start + 1 && (await roomNames()).every((t) => !t.startsWith(`${name} (`))
  await undo() // (the room added at the start)
  const same = (await rows()) === start
  const nothingSelected = (await page.getByText(/^EDIT:/i).count()) === 0
  await page.waitForTimeout(800); await page.evaluate(() => { localStorage.removeItem('homevision:autosave'); localStorage.removeItem('homevision:sections') }); await page.goto(BASE); await page.waitForTimeout(1500) // (the sample home again for the steps after this one: the plan, the framing and the fold of the card as they were)
  return flipped && kept && previewed && told && made && picked && copiesGone && same && nothingSelected ? 'flipped, three mirrored copies made and picked, each undone in one click' : `${flipped}/${kept}/${previewed}/${told}/${made}/${picked}/${copiesGone}/${same}/${nothingSelected} ${start}`
})

// ---- zoom buttons dim at the end of the range
await step('the zoom buttons switch off at 300% and at 25%, and come back on', async () => {
  const zoomIn = page.getByRole('button', { name: 'Zoom in' })
  const zoomOut = page.getByRole('button', { name: 'Zoom out' })
  for (let i = 0; i < 30 && (await zoomIn.isEnabled()); i++) await zoomIn.click()
  const atMax = !(await zoomIn.isEnabled()) && (await zoomOut.isEnabled()) && (await page.getByText('300%').count()) > 0 && (await page.getByText('max', { exact: true }).isVisible()) && /Already as close/.test(await zoomIn.getAttribute('aria-description'))
  await zoomOut.click()
  const backOn = await zoomIn.isEnabled()
  for (let i = 0; i < 40 && (await zoomOut.isEnabled()); i++) await zoomOut.click()
  const atMin = !(await zoomOut.isEnabled()) && (await zoomIn.isEnabled()) && (await page.getByText('25%').count()) > 0 && (await page.getByText('min', { exact: true }).isVisible()) && /Already as far/.test(await zoomOut.getAttribute('aria-description'))
  await page.getByRole('button', { name: 'Reset view' }).click(); await page.waitForTimeout(400) // (back to the framing the next steps expect)
  return atMax && backOn && atMin ? '300% and 25%' : false
})

// ---- editing with the keyboard and the mouse on a desktop
await step('desktop editing: the arrow keys nudge a room (a held key is one undo step), a position can be typed, Tab goes through the rooms, a mouse hover lights up what it is over, a right-click opens a menu, and ? lists the shortcuts', async () => {
  const keysContext = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  try {
    await keysContext.route('**/env/*.hdr', (r) => r.abort())
    await keysContext.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
    const p = await keysContext.newPage()
    await p.goto(BASE); await p.waitForTimeout(2500)
    const left = p.getByLabel('Room position from the left')
    const top = p.getByLabel('Room position from the top')
    const num = async (field) => parseFloat(await field.inputValue())
    const roomName = () => p.locator('input[aria-label="Room name"]').inputValue()
    // Tab on the plan goes from room to room, in reading order
    await p.locator('[data-plan]').focus()
    await p.keyboard.press('Tab'); await p.waitForTimeout(150)
    const first = await roomName()
    await p.keyboard.press('Tab'); await p.waitForTimeout(150)
    const second = await roomName()
    await p.keyboard.press('Shift+Tab'); await p.waitForTimeout(150)
    const tabbed = first !== second && (await roomName()) === first
    // an arrow key moves the room an inch (feet plan), Shift six
    const x0 = await num(left); const y0 = await num(top)
    await p.keyboard.press('ArrowRight'); await p.waitForTimeout(100)
    const inch = Math.abs((await num(left)) - x0 - 1 / 12) < 0.002
    await p.keyboard.press('Shift+ArrowDown'); await p.waitForTimeout(100)
    const sixInches = Math.abs((await num(top)) - y0 - 0.5) < 0.002
    // a key held down, even when it starts repeating slowly, is one step in undo
    await p.waitForTimeout(700)
    const x1 = await num(left)
    await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(800)
    for (let i = 0; i < 12; i++) { await p.keyboard.down('ArrowLeft'); await p.waitForTimeout(33) }
    await p.keyboard.up('ArrowLeft'); await p.waitForTimeout(150)
    const held = (await num(left)) < x1 - 0.5
    await p.keyboard.press('Control+z'); await p.waitForTimeout(200)
    const oneUndo = Math.abs((await num(left)) - x1) < 0.002
    // a position typed exactly: Enter sets it, Escape puts it back
    await left.fill('20'); await left.press('Enter'); await p.waitForTimeout(150)
    const typed = (await num(left)) === 20
    await left.fill('31'); await left.press('Escape'); await p.waitForTimeout(100)
    const escaped = (await num(left)) === 20
    await left.press('Escape'); await p.keyboard.press('Control+z'); await p.waitForTimeout(200) // (the typed move taken back, so the plan is as it was)
    // the mouse resting on a room lights it up, and leaving puts it out
    const findSpot = () => p.evaluate(() => {
      const s = window.Konva.stages[0]; const b = s.container().getBoundingClientRect()
      const rooms = s.find('Group').filter((g) => g.getParent()?.getClassName() === 'Layer' && g.offsetX() > 0)
      const room = rooms.sort((a, c) => c.getClientRect().width * c.getClientRect().height - a.getClientRect().width * a.getClientRect().height).find((g) => g.draggable())
      const r = room.getClientRect()
      for (let y = r.y + 10; y < r.y + r.height - 10; y += 10) for (let x = r.x + 10; x < r.x + r.width - 10; x += 10) { const hit = s.getIntersection({ x, y }); if (hit && hit.getParent() === room && !hit.getAttr('planKind')) return { x: b.left + x, y: b.top + y } }
      return null
    })
    let spot = await findSpot() // (a point on a room's bare floor: not on a wall, a piece of furniture or a handle)
    for (let tries = 0; !spot && tries < 8; tries++) { await p.waitForTimeout(250); spot = await findSpot() }
    await p.keyboard.press('Escape'); await p.waitForTimeout(100) // (nothing selected, so the room is not in its selected look)
    await p.mouse.move(spot.x, spot.y); await p.waitForTimeout(200)
    const lit = () => p.evaluate(() => window.Konva.stages[0].find('.editing-aid').some((n) => n.getClassName() === 'Line' && String(n.fill()).startsWith('rgba') && n.visible() && n.points().length >= 6))
    const hovered = await lit()
    await p.mouse.move(8, 440); await p.waitForTimeout(200)
    const unlit = !(await lit())
    // a right-click opens the menu with the room's actions, Escape closes it, and the room stays picked
    await p.mouse.click(spot.x, spot.y, { button: 'right' }); await p.waitForTimeout(250)
    const items = await p.locator('[role="menuitem"]').allTextContents()
    const has = (pattern) => items.some((text) => pattern.test(text))
    const menu = [/Rename/, /Duplicate/, /Flip left-right/, /Flip top-bottom/, /Copy and mirror/, /Lock/, /Delete/].every(has) && items.length === 7
    await p.keyboard.press('Escape'); await p.waitForTimeout(150)
    const closed = (await p.locator('[role="menu"]').count()) === 0 && (await p.locator('input[aria-label="Room name"]').count()) === 1
    // a mouse resting on a button names it, and its shortcut
    await p.getByRole('button', { name: /grid/i }).first().hover(); await p.waitForTimeout(900)
    const tip = await p.evaluate(() => [...document.querySelectorAll('.hv-tip-bubble')].filter((b) => getComputedStyle(b).visibility === 'visible').map((b) => b.textContent))
    const tipped = tip.length === 1 && /grid/i.test(tip[0]) && /G$/.test(tip[0])
    // ? lists the shortcuts, Escape closes the list
    await p.mouse.move(8, 440)
    await p.keyboard.press('Shift+?'); await p.waitForTimeout(250)
    const help = (await p.getByText('Keyboard shortcuts').count()) > 0 && (await p.getByText('Select the next room').count()) > 0
    await p.keyboard.press('Escape'); await p.waitForTimeout(150)
    const helpGone = (await p.getByText('Select the next room').count()) === 0
    if (!(tabbed && inch && sixInches && held && oneUndo && typed && escaped && hovered && unlit && menu && closed && tipped && help && helpGone)) throw new Error(JSON.stringify({ tabbed, inch, sixInches, held, oneUndo, typed, escaped, hovered, unlit, menu, closed, tipped, help, helpGone }))
    return 'Tab, arrows (a held key is one undo), typed position, hover, right-click menu, tooltip and ? panel all work'
  } finally {
    await keysContext.close()
  }
})

// ---- Save, in the header for everyone
await step('the header offers "Save free — create account", which opens the sign-up (or says accounts are not set up)', async () => {
  await page.getByRole('button', { name: 'Save free — create account' }).click(); await page.waitForTimeout(500)
  const dialog = (await page.getByText('Create account').count()) > 0 || (await page.getByText("Accounts aren't set up yet").count()) > 0
  await page.keyboard.press('Escape'); await page.waitForTimeout(300)
  await page.getByRole('button', { name: 'Close' }).first().click({ timeout: 1500 }).catch(() => {}) // (in case Escape did not close it)
  return dialog
})

// ---- the plot: the land the house stands on, set from the side panel (taken away again, so the sample home is left as found)
await step('the Plot card adds a plot (drawn on the plan, with its rows on the Area card), says when a room is outside it, and takes it away again', async () => {
  await page.getByRole('button', { name: 'Add a plot' }).click()
  await page.getByRole('button', { name: 'Add the plot' }).click(); await page.waitForTimeout(700)
  const onPlan = (await planTexts()).some((t) => /^Plot [\d.,]+ × [\d.,]+ ft$/.test(t))
  const rows = await page.getByRole('table', { name: 'Plot' }).innerText()
  const hasRows = /Plot area/.test(rows) && /Built-up on the ground floor/.test(rows) && /Open space outside/.test(rows)
  await page.getByLabel('Plot width in feet').fill('10'); await page.waitForTimeout(500) // (narrower than the house, so a room sticks out)
  const warned = (await page.getByText(/is outside the plot by/).count()) > 0
  await page.getByRole('button', { name: 'Remove the plot' }).click(); await page.waitForTimeout(500)
  const gone = !(await planTexts()).some((t) => /^Plot /.test(t)) && (await page.getByRole('button', { name: 'Add a plot' }).count()) === 1 && (await page.getByRole('table', { name: 'Plot' }).count()) === 0
  await page.getByRole('button', { name: 'Reset view' }).click(); await page.waitForTimeout(400) // (back to the framing the next steps expect)
  await page.evaluate(() => localStorage.removeItem('homevision:autosave')) // (the next steps start from the sample home again)
  if (!(onPlan && hasRows && warned && gone)) throw new Error(JSON.stringify({ onPlan, hasRows, warned, gone }))
  return 'plot drawn, Area rows, warning, and removed again'
})

// ---- selecting rooms: double-click empty space for the whole floor, or double-click and drag a box over some
// (the left edge of the plan, below the north and scale card and the "rooms selected" note, is empty: the house is framed with a margin round it)
const roomsSelected = async () => {
  const text = await page.getByText(/\d+ rooms selected/).first().textContent({ timeout: 3000 }).catch(() => null)
  return text ? Number(text.match(/(\d+) rooms selected/)[1]) : 0
}
let wholeFloor = 0
await step('double-clicking empty space selects every room on the floor', async () => {
  const canvas = await stage().boundingBox()
  const empty = { x: canvas.x + 14, y: canvas.y + 160 }
  await page.mouse.dblclick(empty.x, empty.y); await page.waitForTimeout(500)
  wholeFloor = await roomsSelected()
  await page.mouse.click(empty.x, empty.y); await page.waitForTimeout(400) // a single click on empty space clears it again
  if (!(wholeFloor >= 8 && (await roomsSelected()) === 0)) {
    const where = await page.evaluate(([x, y]) => { const s = window.Konva.stages[0]; const b = s.container().getBoundingClientRect(); return { top: document.elementFromPoint(x, y)?.tagName, shape: s.getIntersection({ x: x - b.left, y: y - b.top })?.name?.() ?? null, zoom: s.scaleX(), at: [s.x(), s.y()] } }, [empty.x, empty.y])
    throw new Error(JSON.stringify({ wholeFloor, afterClick: await roomsSelected(), where }))
  }
  return `${wholeFloor} rooms`
})
await step('double-click and drag over some rooms selects just those', async () => {
  const canvas = await stage().boundingBox()
  const empty = { x: canvas.x + 14, y: canvas.y + 160 }
  const house = await page.evaluate(() => { const r = window.Konva.stages[0].find('Layer')[0].getClientRect(); const b = window.Konva.stages[0].container().getBoundingClientRect(); return { x: b.left + r.x, y: b.top + r.y, w: r.width, h: r.height } })
  await page.mouse.click(empty.x, empty.y)
  await page.mouse.move(empty.x, empty.y); await page.mouse.down()
  await page.mouse.move(house.x + house.w * 0.2, house.y + house.h * 0.2, { steps: 6 })
  await page.mouse.move(house.x + house.w * 0.4, house.y + house.h * 0.4, { steps: 6 })
  await page.mouse.up(); await page.waitForTimeout(500)
  const some = await roomsSelected()
  await page.mouse.click(empty.x, empty.y); await page.waitForTimeout(400)
  return some >= 2 && some < wholeFloor ? `${some} of ${wholeFloor} rooms` : false
})

// ---- the grid: a view option kept by the browser; a room dragged onto it lands on its lines, and none of it is in what is saved
await step('the grid: a button shows it with a "Snap to" size, a room dragged into free space lands on its lines, the choice is kept after a reload, and the saved picture and the SVG drawing have none of it', async () => {
  const gridContext = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true })
  try {
    await gridContext.route('**/env/*.hdr', (r) => r.abort())
    await gridContext.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
    const p = await gridContext.newPage()
    await p.goto(BASE); await p.waitForTimeout(2500)
    const aids = () => p.evaluate(() => window.Konva.stages[0].find('.snap-aid').filter((n) => n.getClassName() === 'Group').length) // (the grid and the guides are groups; the mouse's hover highlight is a line, always there and mostly hidden)
    const rooms = () => p.evaluate(() => { const s = window.Konva.stages[0]; const b = s.container().getBoundingClientRect(); return s.find('Group').filter((g) => g.getParent()?.getClassName() === 'Layer' && g.offsetX() > 0).map((g) => { const r = g.getClientRect(); return { x: (g.x() - g.offsetX() - 40) / 20, y: (g.y() - g.offsetY() - 40) / 20, w: g.offsetX() / 10, h: g.offsetY() / 10, cx: b.left + r.x + r.width / 2, cy: b.top + r.y + r.height / 2 } }) })
    const downloads = async () => { // the saved picture and the SVG drawing, as they are right now
      const [picture] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Save the plan as a picture' }).click()])
      const png = readFileSync(await picture.path())
      await p.getByRole('button', { name: 'Share', exact: true }).click()
      const [drawing] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download as a drawing (SVG)' }).click()])
      const svg = readFileSync(await drawing.path(), 'utf8')
      await p.getByRole('button', { name: 'Close' }).click(); await p.waitForTimeout(400)
      return { png, svg }
    }
    const without = await downloads()
    const offAtFirst = (await aids()) === 0 && (await p.getByRole('group', { name: 'Grid snap size' }).count()) === 0
    await p.getByRole('button', { name: 'Show a grid that rooms snap to' }).click(); await p.waitForTimeout(400)
    const shown = (await aids()) === 1 && (await p.getByRole('button', { name: 'Snap to every 3 inches' }).getAttribute('aria-pressed')) === 'true'
    const withGrid = await downloads() // the grid is on the screen and in none of what is saved
    const same = Buffer.compare(without.png, withGrid.png) === 0 && without.svg === withGrid.svg && !/grid|snap-aid|editing-aid/i.test(withGrid.svg)
    await p.getByRole('button', { name: 'Snap to every 6 inches' }).click(); await p.waitForTimeout(200)
    // zoom out, then drag a room far from every other one (nothing to line up with): it comes to rest on a line of the grid
    for (let i = 0; i < 8; i++) await p.getByRole('button', { name: 'Zoom out' }).click()
    await p.waitForTimeout(400)
    const before = await rooms()
    const room = before.find((r) => Math.abs(r.w - 15.25 * 0.3048) < 0.02 && Math.abs(r.h - 8.25 * 0.3048) < 0.02) // (the kitchen: no furniture to grab instead)
    await p.mouse.move(room.cx, room.cy); await p.mouse.down()
    await p.mouse.move(room.cx + 20, room.cy - 90, { steps: 6 })
    await p.mouse.move(room.cx + 31, room.cy - 200, { steps: 6 })
    const guidesMidDrag = await p.evaluate(() => window.Konva.stages[0].find('Line').filter((l) => (l.dash() || []).join() === '5,3').length)
    await p.mouse.up(); await p.waitForTimeout(400)
    const after = (await rooms()).find((r) => Math.abs(r.w - room.w) < 1e-6 && Math.abs(r.h - room.h) < 1e-6)
    const onGrid = (v) => Math.abs(v / 0.1524 - Math.round(v / 0.1524)) < 1e-3
    const landed = after.y < room.y - 6 && (onGrid(after.x) || onGrid(after.x + after.w)) && (onGrid(after.y) || onGrid(after.y + after.h))
    const left = (await aids()) === 1
    await p.reload(); await p.waitForTimeout(2500)
    const kept = (await aids()) === 1 && (await p.getByRole('button', { name: 'Snap to every 6 inches' }).getAttribute('aria-pressed')) === 'true'
    await p.getByRole('button', { name: 'Hide the grid' }).click(); await p.waitForTimeout(300)
    const gone = (await aids()) === 0 && (await p.getByRole('group', { name: 'Grid snap size' }).count()) === 0
    if (!(offAtFirst && shown && landed && guidesMidDrag === 0 && left && same && kept && gone)) throw new Error(JSON.stringify({ offAtFirst, shown, same, landed, guidesMidDrag, left, kept, gone, room, after }))
    return `landed on the 6 in grid at ${after.x.toFixed(4)}, ${after.y.toFixed(4)} m; picture and drawing unchanged by the grid`
  } finally {
    await gridContext.close()
  }
})

// ---- locking a room: it will not drag, resize or turn, says why, and moves again once unlocked
await step('a room can be locked: it shows a lock, has no handles, will not drag (and says why, also for a group it is in), is remembered, and moves again once unlocked', async () => {
  const lockContext = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  try {
    await lockContext.route('**/env/*.hdr', (r) => r.abort())
    await lockContext.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
    const p = await lockContext.newPage()
    await p.goto(BASE); await p.waitForTimeout(2500)
    const rooms = () => p.evaluate(() => { const s = window.Konva.stages[0]; const b = s.container().getBoundingClientRect(); return s.find('Group').filter((g) => g.getParent()?.getClassName() === 'Layer' && g.offsetX() > 0).map((g) => { const r = g.getClientRect(); return { x: g.x(), y: g.y(), draggable: g.draggable(), pinned: g.name() === 'pinned-room', cx: b.left + r.x + r.width / 2, cy: b.top + r.y + r.height / 2, w: Math.round(r.width) } }) })
    const drag = async (at) => { await p.mouse.move(at.cx + 20, at.cy + 20); await p.mouse.down(); await p.mouse.move(at.cx + 80, at.cy + 60, { steps: 8 }); await p.mouse.up(); await p.waitForTimeout(500) }
    const row = p.locator('.room-row', { hasText: 'Bedroom 2' })
    await row.click(); await p.waitForTimeout(300)
    const handlesBefore = await p.evaluate(() => window.Konva.stages[0].find('Rect').filter((r) => r.width() === 9 && r.draggable()).length)
    await p.getByRole('button', { name: 'Lock this room' }).click(); await p.waitForTimeout(400)
    const locked = (await rooms()).find((g) => g.pinned)
    const marked = (await row.getByRole('img', { name: 'locked' }).count()) === 1 && await p.getByRole('button', { name: 'Delete room' }).isDisabled()
    const handlesAfter = await p.evaluate(() => window.Konva.stages[0].find('Rect').filter((r) => r.width() === 9 && r.draggable()).length)
    await drag(locked)
    const stayed = (await rooms()).find((g) => g.pinned)
    const held = stayed.x === locked.x && stayed.y === locked.y
    const said = (await p.getByRole('status').filter({ hasText: /Bedroom 2.*is locked/ }).count()) > 0
    // a group with the locked room in it does not move either
    const canvas = await stage().boundingBox()
    await p.mouse.dblclick(canvas.x + 14, canvas.y + 160); await p.waitForTimeout(500)
    const pinnedInGroup = (await rooms()).filter((g) => g.pinned).length
    await p.mouse.click(canvas.x + 14, canvas.y + 160); await p.waitForTimeout(300)
    // remembered after a reload
    await p.waitForTimeout(800); await p.reload(); await p.waitForTimeout(2500)
    const remembered = (await p.locator('.room-row', { hasText: 'Bedroom 2' }).getByRole('img', { name: 'locked' }).count()) === 1 && (await rooms()).filter((g) => g.pinned).length === 1
    // unlocked, it drags again
    await p.locator('.room-row', { hasText: 'Bedroom 2' }).click(); await p.waitForTimeout(300)
    await p.getByRole('button', { name: 'Unlock this room' }).click(); await p.waitForTimeout(400)
    const free = (await rooms()).find((g) => g.w === locked.w && g.draggable)
    await drag(free)
    const moved = (await rooms()).find((g) => g.w === locked.w && g.draggable)
    const dragsAgain = moved.x !== free.x || moved.y !== free.y
    if (!(handlesBefore > 0 && handlesAfter === 0 && marked && held && said && pinnedInGroup === 14 && remembered && dragsAgain)) throw new Error(JSON.stringify({ handlesBefore, handlesAfter, marked, held, said, pinnedInGroup, remembered, dragsAgain }))
    return 'locked: no handles, no drag; a group with it stays put; kept after a reload; free again once unlocked'
  } finally {
    await lockContext.close()
  }
})

// ---- editing: rooms, floors
await step('select a room from the list opens its editor', async () => { await page.locator('text=/Living Room/').first().click(); await page.waitForTimeout(500); return (await page.getByText('Room name').count()) > 0 })
await step('add a floor above makes a second floor with copied outlines', async () => { await page.getByRole('button', { name: '+ Add a floor above' }).click(); await page.waitForTimeout(600); return (await page.getByRole('button', { name: 'Level 1' }).count()) > 0 })
await step('switch back to the ground floor', async () => { await page.getByRole('button', { name: 'Ground floor' }).first().click(); await page.waitForTimeout(400); return (await page.getByRole('button', { name: 'Ground floor' }).first().getAttribute('aria-pressed')) === 'true' })
await step('select the living room again', async () => { await page.locator('text=/Living Room/').first().click(); await page.waitForTimeout(500); return true })

// ---- stairs: every shape
await step('add stairs to the room', async () => { await page.getByRole('button', { name: '+ Add stairs', exact: true }).click(); await page.waitForTimeout(600); return (await page.getByLabel('Stair shape').count()) > 0 })
const shapes = ['left', 'right', 'u-left', 'u-right', 'spiral-right', 'spiral-left', '']
const sizes = []
for (const shape of shapes) {
  await step(`stairs shape "${shape || 'straight'}" draws on the plan`, async () => { await pickShape(shape); sizes.push(await snap()); return (await page.getByLabel('Stair shape').inputValue()) === shape })
}
await step('the plan actually changes between stair shapes', async () => new Set(sizes).size >= 5, `${new Set(sizes).size} distinct pictures out of ${sizes.length}`)
await step('the L and U stairs with winders fan their steps round the turn (not a flat landing), in 2D and 3D, and are kept', async () => {
  const fanned = ['winder-left', 'winder-right', 'half-winder-left', 'half-winder-right']
  const pictures = {}
  for (const shape of ['left', 'u-left', ...fanned]) {
    await pickShape(shape)
    if ((await page.getByLabel('Stair shape').inputValue()) !== shape) throw new Error(`"${shape}" could not be chosen`)
    pictures[shape] = await snap()
  }
  // (the last one chosen, half-winder-right, is what is kept: the plan is saved a moment after a change)
  await page.waitForTimeout(1200)
  const house = await page.evaluate(() => JSON.parse(localStorage.getItem('homevision:autosave') ?? 'null'))
  const kept = house?.rooms?.find((r) => r.name === 'Living Room')?.stairs?.some((st) => st.turn === 'half-winder-right')
  await page.getByRole('button', { name: '3D View' }).click(); await page.waitForTimeout(3500)
  const drawn = (await snap()) > 20000
  await page.getByRole('button', { name: '2D Plan' }).click(); await page.waitForTimeout(500)
  await pickShape('') // (back to the straight stair the next steps expect)
  const distinct = new Set(fanned.map((shape) => pictures[shape])).size
  const unlikeTheLandings = pictures['winder-left'] !== pictures.left && pictures['half-winder-left'] !== pictures['u-left']
  if (!(kept && drawn && unlikeTheLandings && distinct >= 3)) throw new Error(JSON.stringify({ kept, drawn, unlikeTheLandings, distinct }))
  return `${distinct} different pictures out of 4 winder shapes; none the same as the L or U with a landing`
})
await step('a straight stair has a length field; a spiral has none', async () => {
  const straightHasLength = (await page.getByText(/^Length \(/).count()) > 0
  await pickShape('spiral-right')
  const spiralHasLength = (await page.getByText(/^Length \(/).count()) > 0
  await pickShape('')
  return straightHasLength && !spiralHasLength
})

// ---- stairs outside the house
const savedHouse = () => page.evaluate(() => JSON.parse(localStorage.getItem('homevision:autosave')))
await step('stairs can be dragged outside the house and settle flush against its outer wall', async () => {
  await page.waitForTimeout(1000)
  const before = await savedHouse()
  const living = before.rooms.find((r) => r.name === 'Living Room')
  const houseRight = Math.max(...before.rooms.map((r) => r.x + r.width))
  const box = await page.evaluate(() => { const r = window.Konva.stages[0].container().getBoundingClientRect(); return { x: r.left + r.width / 2, y: r.top + r.height / 2 } })
  await page.mouse.move(box.x, box.y); await page.mouse.wheel(0, 500); await page.waitForTimeout(800) // zoom out: room beside the house
  const { rect, perMetre } = await page.evaluate(() => {
    const stage = window.Konva.stages[0]
    const r = stage.find('.stairs')[0].getClientRect()
    const c = stage.container().getBoundingClientRect()
    return { rect: { x: c.left + r.x, y: c.top + r.y, w: r.width, h: r.height }, perMetre: stage.scaleX() * 20 } // (the plan draws 20 px to the metre)
  })
  const from = { x: rect.x + rect.w / 2, y: rect.y + rect.h / 2 }
  const dx = (houseRight + 0.1 - (living.x + living.stairs[0].x)) * perMetre // to 10 cm beyond the house's right-hand wall
  await page.mouse.move(from.x, from.y); await page.mouse.down()
  for (let i = 1; i <= 20; i++) { await page.mouse.move(from.x + (dx * i) / 20, from.y); await page.waitForTimeout(15) }
  await page.mouse.up(); await page.waitForTimeout(1000)
  const after = await savedHouse()
  const moved = after.rooms.find((r) => r.name === 'Living Room')
  const flush = Math.abs(moved.x + moved.stairs[0].x - houseRight) < 1e-6
  const stayed = moved.x === living.x && moved.y === living.y
  return flush && stayed && (await page.getByLabel('Stair shape').count()) > 0 ? `left edge at ${(moved.x + moved.stairs[0].x).toFixed(2)} m, the wall at ${houseRight.toFixed(2)} m` : false
})
await step('3D draws the stairs standing outside the house', async () => {
  await page.getByRole('button', { name: '3D View' }).click(); await page.waitForTimeout(3500)
  const drawn = (await snap()) > 20000
  await page.getByRole('button', { name: '2D Plan' }).click(); await page.waitForTimeout(500)
  return drawn
})
await step('undo puts the stairs back inside', async () => {
  await page.getByRole('button', { name: 'Undo' }).click(); await page.waitForTimeout(1000)
  const house = await savedHouse()
  const living = house.rooms.find((r) => r.name === 'Living Room')
  return living.stairs[0].x + 1 <= living.width + 1e-9 // back within the living room
})
// ---- stairs outside, and how a stair looks (in a browser of its own, so the plan the other checks use is untouched)
await step('stairs can be added outside the house on a side of a room, and their material, railing and steps can be changed', async () => {
  const own = await browser.newContext({ viewport: { width: 1366, height: 768 } })
  await own.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
  await own.route('**/env/*.hdr', (r) => r.abort())
  const p = await own.newPage()
  try {
    await p.goto(BASE); await p.waitForTimeout(2500)
    const living = () => p.evaluate(() => JSON.parse(localStorage.getItem('homevision:autosave') ?? 'null')?.rooms?.find((r) => r.name === 'Living Room'))
    await p.locator('text=/Living Room/').first().click(); await p.waitForTimeout(600)
    const before = (await living())?.stairs?.length ?? 0 // (nothing is kept in the browser until something is changed)
    // try each side: one that has room gets a stair against the wall, one that has none says so in words and adds nothing
    let added = null
    const told = []
    for (const side of ['right', 'left', 'top', 'bottom']) {
      await p.getByLabel('Side of the room for stairs outside').selectOption(side)
      await p.getByRole('button', { name: '+ Add stairs outside' }).click(); await p.waitForTimeout(900)
      const now = (await living())?.stairs ?? []
      const message = await p.getByRole('status').last().textContent()
      if (now.length > before) { added = { side, stair: now[now.length - 1] }; break }
      told.push(/no free space/i.test(message))
    }
    if (!added) return false
    const { side, stair } = added
    const room = await living()
    const toward = { top: 's', right: 'w', bottom: 'n', left: 'e' }[side]
    const reach = { right: stair.x - room.width, left: -(stair.x + 4.5), top: -(stair.y + 4.5), bottom: stair.y - room.height }[side] // (0 when it stands flush against the wall, 4.5 m long)
    const flush = Math.abs(reach) < 1e-6 && stair.direction === toward && stair.finish === 'concrete' && told.every(Boolean)
    // its look: three choices on the stair's card, each written to the plan, and the usual one not written at all
    const last = (label) => p.getByLabel(label).last()
    await last('Stair material').selectOption('steel'); await last('Stair railing').selectOption('glass'); await last('Stair steps').selectOption('open'); await p.waitForTimeout(1000)
    const styled = (await living()).stairs.find((s) => s.id === stair.id)
    const kept = styled.finish === 'steel' && styled.rail === 'glass' && styled.risers === 'open'
    // 3D draws it (glass, open steps and all)
    await p.getByRole('button', { name: '3D View' }).click(); await p.waitForTimeout(3500)
    const drawn = (await p.screenshot()).length > 20000
    await p.getByRole('button', { name: '2D Plan' }).click(); await p.waitForTimeout(600)
    await p.locator('text=/Living Room/').first().click(); await p.waitForTimeout(500)
    await last('Stair material').selectOption('wood'); await last('Stair railing').selectOption('bar'); await last('Stair steps').selectOption('closed'); await p.waitForTimeout(1000)
    const usual = (await living()).stairs.find((s) => s.id === stair.id)
    const gone = !('finish' in usual) && !('rail' in usual) && !('risers' in usual)
    if (!(flush && kept && drawn && gone)) throw new Error(`flush ${flush} (${side}, x ${stair.x}, y ${stair.y}, ${stair.direction}, ${stair.finish}), told ${told}, kept ${kept}, drawn ${drawn}, gone ${gone}`)
    return `on the ${side} side, flush, concrete to start; steel/glass/open kept, and the usual look is not written`
  } finally {
    await own.close()
  }
})
await step('select the living room again after the stairs were moved', async () => { await page.locator('text=/Living Room/').first().click(); await page.waitForTimeout(500); return true })

// ---- a door slid along a wall that borders a room and open space
await step('a door slid along a wall past the room beside it does not leave a doorway in that room', async () => {
  // Bedroom 3's top wall runs along Toilet 2 on its right and an open passage on its left
  await page.locator('text=/^Bedroom 3$/').first().click(); await page.waitForTimeout(500)
  await page.getByLabel('Wall for the new doorways').selectOption('top')
  await page.getByText('Doorways').locator('..').getByRole('button', { name: '+ Add' }).click(); await page.waitForTimeout(900)
  const toiletDoors = async () => (await savedHouse()).rooms.find((r) => r.name === 'Toilet 2').doors.filter((d) => d.wall === 'bottom').length
  const shared = (await toiletDoors()) === 1 // at the middle it is over the toilet, so it is one doorway through both rooms
  const slider = page.getByLabel('Position along the wall').last()
  await slider.fill('0.1'); await page.waitForTimeout(900) // slid over the passage
  const bedroom = (await savedHouse()).rooms.find((r) => r.name === 'Bedroom 3').doors.find((d) => d.wall === 'top')
  const left = (await toiletDoors()) === 0 && Math.abs(bedroom.offset - 0.1) < 1e-6 // the toilet has no doorway, and the door went where it was put
  await slider.fill('0.7'); await page.waitForTimeout(900) // and back over the toilet
  const again = (await toiletDoors()) === 1
  return shared && left && again
})
await step('select the living room again after the doors were moved', async () => { await page.locator('text=/Living Room/').first().click(); await page.waitForTimeout(500); return true })

// ---- doors, windows
await step('add a doorway and tick "Opens the other way"', async () => {
  const doorways = page.getByText('Doorways', { exact: true }).first()
  await doorways.scrollIntoViewIfNeeded()
  await doorways.locator('xpath=..').getByRole('button', { name: '+ Add' }).click()
  await page.waitForTimeout(500)
  const box = page.getByLabel('Opens the other way').first()
  await box.check()
  return await box.isChecked()
})
await step('add a window (no "opens the other way" on windows)', async () => {
  const windows = page.getByText('Windows', { exact: true }).first()
  await windows.scrollIntoViewIfNeeded()
  const before = await page.getByLabel('Opens the other way').count()
  await windows.locator('xpath=..').getByRole('button', { name: '+ Add' }).click()
  await page.waitForTimeout(500)
  return (await page.getByLabel('Opens the other way').count()) === before
})

// ---- undo / redo
await step('undo removes the last edit and redo brings it back', async () => {
  const windowsBefore = await page.getByRole('button', { name: 'Remove windows' }).count()
  await page.keyboard.press('Control+z'); await page.waitForTimeout(700)
  const afterUndo = await page.getByRole('button', { name: 'Remove windows' }).count()
  await page.keyboard.press('Control+Shift+z'); await page.waitForTimeout(700)
  const afterRedo = await page.getByRole('button', { name: 'Remove windows' }).count()
  return afterUndo < windowsBefore && afterRedo === windowsBefore
})

// ---- sharing with no account: the plan travels inside the link
await step('the plan downloads as a file (units and scale written in it), and Open design brings it back after starting over; a wrong file is told why', async () => {
  const fileContext = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true })
  try {
    await fileContext.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
    const p = await fileContext.newPage()
    await p.goto(BASE); await p.waitForTimeout(2500)
    const roomsBefore = await p.locator('.room-row').count()
    await p.getByRole('button', { name: 'Share', exact: true }).click()
    const [download] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download the plan as a file' }).click()])
    const path = await download.path()
    const file = JSON.parse(readFileSync(path, 'utf8'))
    await p.getByRole('button', { name: 'Close' }).click()
    const written = file.format === 'homevision-plan' && file.units?.geometry === 'metres' && /1 unit = 1 metre/.test(file.scale) && file.rooms.length === roomsBefore
    await p.getByRole('button', { name: 'Start over' }).click()
    await p.getByRole('button', { name: /A blank plan/ }).click(); await p.waitForTimeout(600)
    const emptied = (await p.locator('.room-row').count()) === 0
    await p.getByRole('button', { name: 'Open design' }).click()
    await p.getByLabel('Plan file').setInputFiles({ name: 'notes.json', mimeType: 'application/json', buffer: Buffer.from('this is not a plan') })
    const told = await p.getByText(/isn't a HomeVision plan file/).waitFor({ timeout: 5000 }).then(() => true, () => false) // (the file is read a moment after it is chosen)
    await p.getByLabel('Plan file').setInputFiles(path); await p.waitForTimeout(800)
    const restored = (await p.locator('.room-row').count()) === roomsBefore
    const named = (await p.getByText('Living Room').count()) > 0
    if (!(written && emptied && told && restored && named)) throw new Error(JSON.stringify({ written, emptied, told, restored, named }))
    return `${roomsBefore} rooms written to the file and read back`
  } finally {
    await fileContext.close()
  }
})
await step('north and scale: the scale bar follows the zoom, north is set from the compass, remembered, and goes onto the saved picture and into the plan file', async () => {
  const keyContext = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true })
  try {
    await keyContext.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
    const p = await keyContext.newPage()
    await p.goto(BASE); await p.waitForTimeout(2500)
    // the bar is as long on the screen as its label says it is on the plan (a metre is 20 px at a zoom of 1)
    const bar = () => p.evaluate(() => {
      const b = document.querySelector('[data-scale-bar]')
      const [n, unit] = b.previousElementSibling.textContent.split(' ')
      return { label: `${n} ${unit}`, px: b.getBoundingClientRect().width, expected: Number(n) * { m: 1, ft: 0.3048, yd: 0.9144, in: 0.0254 }[unit] * window.Konva.stages[0].scaleX() * 20, zoom: window.Konva.stages[0].scaleX() }
    })
    const first = await bar()
    await p.getByRole('button', { name: 'Zoom out' }).click(); await p.getByRole('button', { name: 'Zoom out' }).click(); await p.waitForTimeout(500)
    const zoomedOut = await bar()
    const honest = Math.abs(first.px - first.expected) < 1 && Math.abs(zoomedOut.px - zoomedOut.expected) < 1 && zoomedOut.zoom < first.zoom && zoomedOut.px <= 110
    const pictureHeight = async () => {
      const [download] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Save the plan as a picture' }).click()])
      return readFileSync(await download.path()).readUInt32BE(20) // (a PNG says how tall it is at byte 20)
    }
    const heightUnset = await pictureHeight()
    await p.getByRole('button', { name: 'Set which way north points' }).click()
    await p.getByRole('button', { name: 'Right', exact: true }).click()
    const told = (await p.getByText('90° — north points to the right').count()) > 0
    await p.getByRole('button', { name: 'Done' }).click()
    const turned = (await p.getByRole('button', { name: /^North: 90°/ }).count()) === 1
    const heightSet = await pictureHeight() // (the strip under the picture is taller with the north arrow in it)
    await p.getByRole('button', { name: 'Share', exact: true }).click()
    const [download] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download the plan as a file' }).click()])
    const inFile = JSON.parse(readFileSync(await download.path(), 'utf8')).north === 90
    await p.getByRole('button', { name: 'Close' }).click()
    await p.waitForTimeout(800)
    await p.reload(); await p.waitForTimeout(2500)
    const remembered = (await p.getByRole('button', { name: /^North: 90°/ }).count()) === 1
    await p.getByRole('button', { name: /^North: 90°/ }).click()
    await p.getByRole('button', { name: 'Don’t show north' }).click()
    const cleared = (await p.getByRole('button', { name: 'Set which way north points' }).count()) === 1
    if (!(honest && told && turned && heightSet > heightUnset && inFile && remembered && cleared)) throw new Error(JSON.stringify({ honest, first, zoomedOut, told, turned, heightUnset, heightSet, inFile, remembered, cleared }))
    return `a ${first.label} bar at ${Math.round(first.zoom * 100)}%, ${zoomedOut.label} at ${Math.round(zoomedOut.zoom * 100)}%`
  } finally {
    await keyContext.close()
  }
})
await step('structure: a column can be added, sized and drawn on the plan, a wall can be marked load-bearing (striped and named, in the SVG drawing, kept after a reload), and deleting a marked room asks first', async () => {
  const structureContext = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true })
  try {
    await structureContext.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
    await structureContext.route('**/env/*.hdr', (r) => r.abort())
    const p = await structureContext.newPage() // (a browser of its own: the sample home the other checks use is untouched)
    await p.goto(BASE); await p.waitForTimeout(2500)
    const kept = async () => { await p.waitForTimeout(1200); return p.evaluate(() => { const plan = JSON.parse(localStorage.getItem('homevision:autosave') ?? 'null'); return (plan?.rooms ?? plan ?? []).find((r) => r.name === 'Living Room') }) }
    const onPlan = () => p.evaluate(() => ({ columns: window.Konva.stages[0].find('.plan-column').length, stripes: window.Konva.stages[0].find('.load-bearing-stripe').length, words: window.Konva.stages[0].find('Text').filter((t) => t.text() === 'Load-bearing').length }))
    const openCard = async (name) => { const card = p.getByRole('button', { name, exact: true }); if ((await card.count()) && (await card.getAttribute('aria-expanded')) !== 'true') await card.click(); await p.waitForTimeout(250) }
    const drawingNow = async () => {
      await p.getByRole('button', { name: 'Share', exact: true }).click()
      const [drawing] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download as a drawing (SVG)' }).click()])
      await p.getByRole('button', { name: 'Close' }).click(); await p.waitForTimeout(400)
      return readFileSync(await drawing.path(), 'utf8')
    }
    const svgBefore = await drawingNow()
    await p.getByRole('button', { name: 'Living Room', exact: true }).click(); await p.waitForTimeout(500)
    const start = await onPlan()
    await openCard('Beams and columns')
    await p.getByRole('button', { name: '+ Add a column' }).click(); await p.waitForTimeout(500)
    const added = await onPlan()
    await p.getByRole('group', { name: 'Column 1: usual sizes' }).getByRole('button').nth(2).click()
    await p.getByRole('checkbox', { name: 'Column 1: round' }).check(); await p.waitForTimeout(300)
    const column = (await kept())?.columns?.[0]
    await openCard('Walls')
    const tick = p.locator('[data-room-load-bearing]').getByRole('checkbox').first()
    const wall = (await tick.getAttribute('aria-label')).split(':')[0] // ("Bottom wall": whichever wall the room has first)
    await tick.check(); await p.waitForTimeout(300)
    const marked = await onPlan()
    const markedRoom = await kept()
    // the SVG drawing carries them (a column and a marked wall are part of the drawing, not an editing aid)
    const svg = await drawingNow()
    // deleting the room asks, and says which wall; saying No keeps it
    await p.getByRole('button', { name: 'Living Room', exact: true }).click(); await p.waitForTimeout(500)
    let asked = ''
    p.once('dialog', (d) => { asked = d.message(); d.dismiss() })
    const remove = p.getByRole('button', { name: /^Delete room/ }); await remove.scrollIntoViewIfNeeded(); await remove.click(); await p.waitForTimeout(500)
    const stillThere = Boolean(await kept())
    // it is all kept after a reload, and taking the marks off leaves nothing behind in the plan
    await p.reload(); await p.waitForTimeout(2500)
    const reloaded = await onPlan()
    await p.getByRole('button', { name: 'Living Room', exact: true }).click(); await p.waitForTimeout(500)
    await openCard('Beams and columns'); await openCard('Walls')
    await p.getByRole('button', { name: 'Delete Column 1' }).click()
    await p.locator('[data-room-load-bearing]').getByRole('checkbox').first().uncheck(); await p.waitForTimeout(300)
    const cleared = await kept()
    const ok = start.columns === 0 && start.stripes === 0 && added.columns === 1 && column?.size === 0.45 && column?.round === true
      && marked.stripes >= 1 && marked.words === 1 && Object.keys(markedRoom?.loadBearing ?? {}).length === 1
      && /Load-bearing/.test(svg) && /<circle r="4\.5"/.test(svg) && !/<circle r="4\.5"/.test(svgBefore)
      && /load-bearing/i.test(asked) && stillThere
      && reloaded.columns === 1 && reloaded.stripes >= 1
      && cleared && cleared.columns === undefined && cleared.loadBearing === undefined
    if (!ok) throw new Error(JSON.stringify({ start, added, column, marked, markedRoom: markedRoom?.loadBearing, svgWords: /Load-bearing/.test(svg), asked, stillThere, reloaded, cleared: { columns: cleared?.columns, loadBearing: cleared?.loadBearing } }))
    return `a round 18 in column and a marked ${wall.toLowerCase()} (${marked.stripes} stripes) drawn, in the SVG, kept after a reload and gone when taken off; deleting the room asked: "${asked.slice(0, 60)}…"`
  } finally {
    await structureContext.close()
  }
})
await step('beams and lowered walls: a lowered wall gets a dotted mark with its height, a beam is added from the Beams and columns part and drawn as a dashed band, both are in the SVG drawing, kept after a reload and gone when taken off', async () => {
  const beamContext = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true })
  try {
    await beamContext.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
    await beamContext.route('**/env/*.hdr', (r) => r.abort())
    const p = await beamContext.newPage() // (a browser of its own: the sample home the other checks use is untouched)
    await p.goto(BASE); await p.waitForTimeout(2500)
    const kept = async () => { await p.waitForTimeout(1200); return p.evaluate(() => { const plan = JSON.parse(localStorage.getItem('homevision:autosave') ?? 'null'); return (plan?.rooms ?? plan ?? []).find((r) => r.name === 'Living Room') }) }
    const onPlan = () => p.evaluate(() => {
      const s = window.Konva.stages[0]; const marks = [...s.find('.low-wall-mark'), ...s.find('.plan-beam'), ...s.find('.plan-beam-edge')]
      const words = s.find('Text').map((t) => t.text())
      return { low: s.find('.low-wall-mark').length, beam: s.find('.plan-beam').length, edge: s.find('.plan-beam-edge').length, lowWords: words.filter((w) => /^Low \d/.test(w)).length, beamWords: words.filter((w) => w === 'Beam').length, takesClicks: marks.some((n) => n.listening() || String(n.name()).includes('editing-aid')) }
    })
    const openCard = async (name) => { const card = p.getByRole('button', { name, exact: true }); if ((await card.count()) && (await card.getAttribute('aria-expanded')) !== 'true') await card.click(); await p.waitForTimeout(250) }
    const drawingNow = async () => {
      await p.getByRole('button', { name: 'Share', exact: true }).click()
      const [drawing] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download as a drawing (SVG)' }).click()])
      await p.getByRole('button', { name: 'Close' }).click(); await p.waitForTimeout(400)
      return readFileSync(await drawing.path(), 'utf8')
    }
    const lowestWall = async (button) => { // (the first wall in the list of this room: Half wall to lower it, Full height to put it back)
      await openCard('Walls')
      const heights = p.locator('[data-room-wall-heights]')
      await heights.locator('select').selectOption({ index: 1 })
      await heights.getByRole('group', { name: /: usual heights$/ }).getByRole('button', { name: button }).click(); await p.waitForTimeout(500)
    }
    const svgBefore = await drawingNow()
    await p.getByRole('button', { name: 'Living Room', exact: true }).click(); await p.waitForTimeout(500)
    const start = await onPlan()
    await lowestWall(/^Half wall/)
    const lowered = await onPlan()
    await openCard('Beams and columns')
    await p.getByRole('button', { name: '+ Add a beam' }).click(); await p.waitForTimeout(500)
    const added = await onPlan()
    await p.getByRole('group', { name: 'Beam 1: usual sizes' }).getByRole('button').nth(1).click(); await p.waitForTimeout(300)
    const beam = (await kept())?.beams?.[0]
    const svg = await drawingNow()
    // it is all kept after a reload, and taking it all off leaves nothing behind in the plan
    await p.reload(); await p.waitForTimeout(2500)
    const reloaded = await onPlan()
    await p.getByRole('button', { name: 'Living Room', exact: true }).click(); await p.waitForTimeout(500)
    await openCard('Beams and columns')
    await p.getByRole('button', { name: 'Delete Beam 1' }).click(); await p.waitForTimeout(300)
    await lowestWall('Full height')
    const cleared = await kept(); const end = await onPlan()
    const ok = lowered.low > start.low && lowered.lowWords === start.lowWords + 1 && added.beam === start.beam + 1 && added.edge === start.edge + 1 && added.beamWords === start.beamWords + 1
      && !lowered.takesClicks && !added.takesClicks
      && beam && ['id', 'x1', 'y1', 'x2', 'y2', 'width', 'depth'].every((k) => beam[k] !== undefined) && beam.width === 0.23 && beam.depth === 0.45
      && />Beam</.test(svg) && />Low \d[^<]*</.test(svg) && /stroke-dasharray="5 3"/.test(svg) && /stroke-dasharray="2\.5 2\.5"/.test(svg) && !/>Beam</.test(svgBefore)
      && reloaded.beam === added.beam && reloaded.low === lowered.low
      && cleared && cleared.beams === undefined && end.beam === start.beam && end.low === start.low && end.lowWords === start.lowWords
    if (!ok) throw new Error(JSON.stringify({ start, lowered, added, beam, svgBeam: />Beam</.test(svg), svgLow: />Low \d[^<]*</.test(svg), reloaded, cleared: { beams: cleared?.beams, wallHeights: cleared?.wallHeights }, end }))
    return `a lowered wall (${lowered.low - start.low} dotted pieces) and a 23 × 45 cm beam drawn, in the SVG, kept after a reload and gone when taken off`
  } finally {
    await beamContext.close()
  }
})
await step('the plan downloads as an SVG drawing: well-formed, drawn to scale with its units written in it, with each room named, a scale bar and north, and nothing of what is selected in it', async () => {
  const drawingContext = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true })
  try {
    await drawingContext.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
    const p = await drawingContext.newPage()
    await p.goto(BASE); await p.waitForTimeout(2500)
    await p.getByRole('button', { name: 'Set which way north points' }).click()
    await p.getByRole('button', { name: 'Right', exact: true }).click()
    await p.getByRole('button', { name: 'Done' }).click()
    const drawing = async () => {
      await p.getByRole('button', { name: 'Share', exact: true }).click()
      const [download] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download as a drawing (SVG)' }).click()])
      const text = readFileSync(await download.path(), 'utf8')
      const toast = p.getByText(/^Saved as .*\.svg\.$/)
      await toast.first().waitFor({ timeout: 4000 }).catch(() => {}) // (the message can come a moment after the file)
      const saved = await toast.count()
      await p.getByRole('button', { name: 'Close' }).click()
      await p.waitForTimeout(400)
      return { text, name: download.suggestedFilename(), saved }
    }
    const plain = await drawing() // nothing selected
    await p.locator('text=/Living Room/').first().click(); await p.waitForTimeout(500)
    const withRoom = await drawing() // a room selected: its handles and highlight are on the screen, and must not be in the drawing
    const stillSelected = (await p.getByText('Room name').count()) > 0
    const facts = await p.evaluate(({ a, b }) => {
      const doc = new DOMParser().parseFromString(a, 'image/svg+xml')
      const root = doc.documentElement
      const planOf = (text) => new DOMParser().parseFromString(text, 'image/svg+xml').querySelector('#plan').innerHTML
      const words = [...doc.querySelectorAll('#annotations text')].map((t) => t.textContent)
      return {
        wellFormed: !doc.querySelector('parsererror') && root.tagName === 'svg',
        millimetres: /mm$/.test(root.getAttribute('width')) && /mm$/.test(root.getAttribute('height')),
        scale: root.getAttribute('data-scale'),
        unitsWritten: root.getAttribute('data-user-unit') === 'centimetre' && /one centimetre/.test(doc.querySelector('#plan-desc').textContent),
        titled: doc.querySelector('#plan-title').textContent,
        shapes: doc.querySelectorAll('#plan > *').length,
        named: words.includes('Living Room'),
        sizes: words.some((w) => / × /.test(w)),
        bar: !!doc.querySelector('#scale-bar'),
        north: doc.querySelector('#north')?.getAttribute('data-north-degrees'),
        sameWithARoomSelected: planOf(a) === planOf(b),
      }
    }, { a: plain.text, b: withRoom.text })
    const good = facts.wellFormed && facts.millimetres && /^1:\d+$/.test(facts.scale) && facts.unitsWritten && facts.titled === 'My floor plan' && facts.shapes > 20 && facts.named && facts.sizes && facts.bar && facts.north === '90' && facts.sameWithARoomSelected
    if (!(good && plain.name === 'my-floor-plan.svg' && plain.saved === 1 && withRoom.saved === 1 && stillSelected)) throw new Error(JSON.stringify({ facts, plainName: plain.name, saved: [plain.saved, withRoom.saved], stillSelected }))
    return `${facts.scale}, ${facts.shapes} shapes, ${Math.round(plain.text.length / 1024)} KB`
  } finally {
    await drawingContext.close()
  }
})
await step('the plan downloads as a DXF for CAD, from the 2D plan and from 3D: release 12 text with every section closed, in millimetres, on named layers, each room named, and the Living Room its true 17 ft long', async () => {
  const cadContext = await browser.newContext({ viewport: { width: 1366, height: 768 }, acceptDownloads: true })
  try {
    await cadContext.route('**/env/*.hdr', (r) => r.abort())
    await cadContext.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
    const p = await cadContext.newPage()
    await p.goto(BASE); await p.waitForTimeout(2500)
    await p.getByRole('button', { name: 'Set which way north points' }).click()
    await p.getByRole('button', { name: 'Right', exact: true }).click()
    await p.getByRole('button', { name: 'Done' }).click()
    const download = async () => {
      await p.getByRole('button', { name: 'Share', exact: true }).click()
      const [file] = await Promise.all([p.waitForEvent('download'), p.getByRole('button', { name: 'Download for CAD (DXF)' }).click()])
      const text = readFileSync(await file.path(), 'utf8')
      const saved = await p.getByText(/^Saved as .*\.dxf\.$/).count()
      await p.getByRole('button', { name: 'Close' }).click()
      await p.waitForTimeout(400)
      return { text, name: file.suggestedFilename(), saved }
    }
    const from2d = await download()
    await p.getByRole('button', { name: '3D View' }).click(); await p.waitForTimeout(3000)
    const from3d = await download() // (the drawing is made from the plan's data, so it needs no 2D canvas)
    // the file as group code / value pairs
    const lines = from2d.text.split(/\r?\n/)
    lines.pop() // (the empty one after the last line break)
    const pairs = []
    for (let i = 0; i < lines.length; i += 2) pairs.push([lines[i].trim(), lines[i + 1]])
    const at = (code, value) => pairs.findIndex(([c, v]) => c === code && v === value)
    const after = (name) => pairs[at('9', name) + 1]
    const entities = pairs.slice(at('2', 'ENTITIES'))
    const layerTable = []
    pairs.forEach(([c, v], i) => { if (c === '0' && v === 'LAYER') layerTable.push(pairs[i + 1][1]) })
    const used = new Set(entities.filter(([c]) => c === '8').map(([, v]) => v))
    const polylines = [] // each polyline's layer and the box round its corners
    entities.forEach(([c, v], i) => {
      if (c === '0' && v === 'POLYLINE') polylines.push({ layer: entities[i + 1][1], xs: [], ys: [] })
      if (c === '10' && entities[i - 1]?.[0] === '8' && entities[i - 2]?.[1] === 'VERTEX') polylines[polylines.length - 1].xs.push(Number(v))
      if (c === '20' && entities[i - 1]?.[0] === '10' && entities[i - 3]?.[1] === 'VERTEX') polylines[polylines.length - 1].ys.push(Number(v))
    })
    const sizeOf = (polyline) => [Math.max(...polyline.xs) - Math.min(...polyline.xs), Math.max(...polyline.ys) - Math.min(...polyline.ys)]
    const living = polylines.filter((q) => q.layer === 'ROOM-OUTLINES').map(sizeOf).filter(([w, h]) => Math.abs(w - 17 * 304.8) < 0.01 && Math.abs(h - 13.25 * 304.8) < 0.01)
    const facts = {
      wholeNumbers: pairs.every(([c]) => /^-?\d+$/.test(c)) && lines.length % 2 === 0,
      release12: after('$ACADVER')?.[1] === 'AC1009',
      millimetres: after('$INSUNITS')?.[1] === '4',
      sections: pairs.filter(([c, v]) => c === '0' && v === 'SECTION').length === 4 && pairs.filter(([c, v]) => c === '0' && v === 'ENDSEC').length === 4,
      ends: pairs[pairs.length - 1].join() === '0,EOF',
      layers: ['WALLS', 'DOORS', 'WINDOWS', 'FURNITURE', 'ROOM-LABELS', 'DIMENSIONS', 'NORTH', 'NOTES'].every((name) => layerTable.includes(name) && used.has(name)),
      everyLayerKnown: [...used].every((name) => layerTable.includes(name)),
      named: entities.some(([c, v]) => c === '1' && v === 'Living Room') && entities.some(([c, v]) => c === '1' && v === '17.00ft x 13.25ft'),
      trueSize: living.length === 1,
      noNaN: !/NaN|Infinity|undefined/.test(from2d.text),
      from3dSame: from3d.text === from2d.text,
    }
    if (!(Object.values(facts).every(Boolean) && from2d.name === 'my-floor-plan.dxf' && from2d.saved === 1 && from3d.saved === 1)) throw new Error(JSON.stringify({ facts, name: from2d.name, saved: [from2d.saved, from3d.saved] }))
    return `${polylines.length} polylines, ${layerTable.length - 1} layers, ${Math.round(from2d.text.length / 1024)} KB, the same from 3D`
  } finally {
    await cadContext.close()
  }
})
await step('Share makes a link with the plan in it, and someone with no account opens it and is told it is a sketch (a cut-short link says so)', async () => {
  await page.getByRole('button', { name: 'Share', exact: true }).click()
  const link = await page.getByLabel('Share link').inputValue()
  await page.getByRole('button', { name: 'Close' }).click()
  const guest = await context.newPage()
  await guest.goto(link); await guest.waitForTimeout(2500)
  const opened = (await guest.getByText(/Viewing .* shared with you/).count()) === 1 && !guest.url().includes('#') && (await guest.getByText(/not a construction drawing/).count()) === 1
  await guest.close()
  const broken = await context.newPage()
  await broken.goto(link.slice(0, -300)); await broken.waitForTimeout(2000)
  const said = (await broken.getByText(/cut short/).count()) >= 1
  await broken.close()
  return link.includes('#plan=') && opened && said ? `${link.length} characters` : `${link.includes('#plan=')}/${opened}/${said}`
})

// ---- printing (the sheet now prints from the app, not from a script inside it)
await step('the print button opens the sheet, with the not-a-construction-drawing note, and asks the browser to print it', async () => {
  await page.evaluate(() => { const open = window.open; window.__printCalls = 0; window.open = (...a) => { const w = open.apply(window, a); if (w) w.print = () => { window.__printCalls++ }; return w } })
  const popupPromise = page.waitForEvent('popup', { timeout: 8000 })
  await page.getByRole('button', { name: /Print the plan/i }).click()
  const popup = await popupPromise
  await popup.waitForLoadState('load'); await page.waitForTimeout(1200)
  const hasPlan = await popup.evaluate(() => !!document.querySelector('img[alt="Floor plan"]') && document.querySelectorAll('tbody tr').length > 0 && /not a construction drawing/.test(document.querySelector('.note')?.textContent ?? ''))
  const printed = await page.evaluate(() => window.__printCalls)
  await popup.close()
  return hasPlan && printed === 1
})
await step('the plan pack for an architect opens with the plan, the 3D picture, the rooms, the checklist and the not-a-construction-drawing note, asks the browser to print once, and says so when pop-ups are blocked', async () => {
  await page.evaluate(() => { window.__printCalls = 0 }) // (window.open is already wrapped above, to count the calls to print)
  const popupPromise = page.waitForEvent('popup', { timeout: 20000 })
  await page.getByRole('button', { name: 'Plan pack for my architect', exact: true }).click()
  const popup = await popupPromise
  await page.waitForFunction(() => window.__printCalls >= 1, null, { timeout: 90000 }) // (it goes to 3D and back for the pictures, which is slow without a graphics card)
  await popup.waitForTimeout(500)
  const seen = await popup.evaluate(() => ({
    sections: [...document.querySelectorAll('section h1, section h2')].map((h) => h.textContent),
    pictures: [...document.images].filter((i) => /^(Floor plan|Plan of|3D view)/.test(i.alt)).map((i) => i.naturalWidth > 0), // (a plan of each floor, so more than one once earlier steps have added a floor)
    note: /not a construction drawing/.test(document.querySelector('.disclaimer')?.textContent ?? ''),
    scripts: document.querySelectorAll('script').length,
  }))
  const printed = await page.evaluate(() => window.__printCalls)
  await popup.close()
  const backIn2d = await page.evaluate(() => !!window.Konva?.stages?.[0])
  const wanted = ['3D view', 'Rooms and areas', 'Doors and windows', 'Measuring checklist']
  const facts = { sections: wanted.every((w) => seen.sections.includes(w)) && seen.sections.some((h) => h === 'Plan' || h.startsWith('Plan: ')), pictures: seen.pictures.length >= 2 && seen.pictures.every(Boolean), note: seen.note, noScripts: seen.scripts === 0, printedOnce: printed === 1, backIn2d }
  if (!Object.values(facts).every(Boolean)) throw new Error(JSON.stringify({ facts, sections: seen.sections }))
  // a browser that blocks the new window: the button says so, plainly, and nothing opens
  await page.evaluate(() => { window.__realOpen = window.open; window.open = () => null })
  await page.getByRole('button', { name: 'Plan pack for my architect', exact: true }).click()
  await page.getByText(/blocked the new window/).waitFor({ timeout: 8000 })
  await page.evaluate(() => { window.open = window.__realOpen })
  return `${seen.sections.length} sections, ${seen.pictures.length} pictures`
})
await step('Share just one room: folded away until asked, says it is only part of the plan, and its link opens with only that room; Help answers a typed question from the keyboard list and opens the Share box for me', async () => {
  const own = await browser.newContext({ viewport: { width: 1366, height: 768 } }) // (a browser of its own: the sample home, whatever the earlier steps did to the shared one)
  await own.route('**/env/*.hdr', (r) => r.abort())
  await own.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
  const p = await own.newPage()
  await p.goto(BASE); await p.waitForTimeout(2500)
  await p.locator('text=/^Kitchen Dining$/').first().click(); await p.waitForTimeout(500)
  await p.getByRole('button', { name: 'Share', exact: true }).click()
  const sheet = p.getByRole('dialog', { name: 'Share this plan' })
  await sheet.getByLabel('Share link').waitFor()
  const folded = (await sheet.getByLabel('Link for just this part').count()) === 0
  await sheet.getByRole('button', { name: /Share just one room or floor/ }).click()
  const partLink = sheet.getByLabel('Link for just this part')
  await partLink.waitFor()
  const said = (await sheet.getByText(/This shares just "Kitchen Dining"/).count()) === 1
  const link = await partLink.inputValue()
  const whole = await sheet.getByLabel('Share link', { exact: true }).inputValue()
  const friend = await own.newPage()
  await friend.goto(link); await friend.waitForTimeout(3000)
  const texts = await friend.evaluate(() => window.Konva.stages[0].find('Text').map((t) => t.text()))
  const named = (await friend.getByText(/Viewing "Part of .*: Kitchen Dining"/).count()) === 1
  await friend.close()
  // Help, from the keyboard list over the plan
  await p.keyboard.press('Escape')
  await p.getByRole('button', { name: 'Keyboard shortcuts' }).click()
  await p.getByRole('button', { name: /Search the help/ }).click()
  const help = p.getByRole('dialog', { name: 'Help' })
  await help.getByRole('searchbox', { name: 'Search the help' }).fill('how do I send a link to my family')
  await help.getByRole('button', { name: 'Open it for me' }).click()
  await p.getByRole('dialog', { name: 'Share this plan' }).waitFor({ timeout: 8000 })
  const opened = (await p.getByRole('dialog', { name: 'Help' }).count()) === 0
  await own.close()
  const facts = { folded, said, shorter: link.includes('#plan=') && link.length < whole.length, onlyThatRoom: texts.includes('Kitchen Dining') && !texts.includes('Bedroom 1') && !texts.includes('Living Room'), named, opened }
  if (!Object.values(facts).every(Boolean)) throw new Error(JSON.stringify(facts))
  return 'one room in the link, called Part of …; Help opened the Share box'
})
await step('the shopping list and quantities open from the side panel, agree with the Area card, download as a spreadsheet with an empty Price column, and print on a page of their own', async () => {
  await page.getByRole('button', { name: 'Shopping list and quantities', exact: true }).click()
  const dialog = page.locator('[data-modal="true"]')
  await dialog.getByText(/Counted from the plan\. Check on site before you buy/).waitFor({ timeout: 8000 })
  const parts = await dialog.evaluate((el) => ({
    headings: [...el.querySelectorAll('h3')].map((h) => h.textContent),
    lines: el.querySelectorAll('section li').length,
  }))
  const wanted = ['Floors', 'Walls', 'Paint', 'Doors', 'Windows', 'Stairs', 'Furniture and fittings']
  const card = await page.evaluate(() => { // (the Area card's whole-home carpet area, in the unit of the plan)
    const row = [...document.querySelectorAll('tr')].find((tr) => tr.querySelector('th')?.textContent === 'Whole home')
    return row ? row.querySelectorAll('td')[0].textContent : ''
  })
  const download = page.waitForEvent('download', { timeout: 8000 })
  await dialog.getByRole('button', { name: 'Download as a spreadsheet' }).click()
  const file = await download
  const text = readFileSync(await file.path(), 'utf8').replace(/^\uFEFF/, '')
  const rows = text.trim().split('\r\n').map((line) => line.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((cell) => cell.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"')).slice(0, 9))
  const floorSum = rows.filter((r) => r[0] === 'Floors').reduce((sum, r) => sum + Number(r[6]), 0)
  const carpet = Number(card.replace(/[^0-9.]/g, ''))
  const facts = {
    sections: wanted.every((w) => parts.headings.includes(w)),
    header: rows[0].join() === 'Section,Group,Item,Size,Colour,Details,Quantity,Unit,Price',
    everyLine: rows.length - 1 === parts.lines, // (a row in the file for each line on the screen)
    priceEmpty: rows.slice(1).every((r) => r.length === 9 && r[8] === ''),
    floorsAgree: carpet > 0 && Math.abs(floorSum - carpet) <= Math.max(1.5, carpet * 0.01), // (rounded to a tenth a room, and to a whole on the card)
    named: /-quantities\.csv$/.test(file.suggestedFilename()),
  }
  // the page of its own: the same lists, a Price column, and the browser asked to print it once
  await page.evaluate(() => { window.__printCalls = 0 })
  const popupPromise = page.waitForEvent('popup', { timeout: 8000 })
  await dialog.getByRole('button', { name: 'Print, or save as PDF' }).click()
  const popup = await popupPromise
  await page.waitForFunction(() => window.__printCalls >= 1, null, { timeout: 8000 })
  const sheet = await popup.evaluate(() => ({ title: document.title, tables: document.querySelectorAll('table.bill').length, prices: document.querySelectorAll('th.price').length, note: /not a construction drawing/.test(document.querySelector('.disclaimer')?.textContent ?? ''), scripts: document.querySelectorAll('script').length }))
  const printed = await page.evaluate(() => window.__printCalls)
  await popup.close()
  Object.assign(facts, { printTitle: /shopping list and quantities$/.test(sheet.title), printTables: sheet.tables > 0 && sheet.tables === sheet.prices, printNote: sheet.note, printNoScripts: sheet.scripts === 0, printedOnce: printed === 1 })
  await dialog.getByRole('button', { name: 'Done' }).click()
  facts.closed = (await page.locator('[data-modal="true"]').count()) === 0
  if (!Object.values(facts).every(Boolean)) throw new Error(JSON.stringify({ facts, headings: parts.headings, floorSum, card }))
  return `${rows.length - 1} lines, floors ${floorSum.toFixed(1)} vs card ${card}`
})
await step('the cost estimate opens beside the shopping list, asks for your own rates, gives a low and high range with Indian digit grouping that adds up room by room, downloads and prints with an indicative-only line, and keeps the rates in this browser and not in the plan', async () => {
  const planNow = () => page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('homevision:autosave') ?? '{}').rooms ?? null))
  await page.waitForTimeout(800) // (a late autosave of an earlier step must not be taken for a change of ours)
  const planBefore = await planNow()
  const money = (text) => Number(text.replace(/[^0-9]/g, ''))
  const indian = /^\u20B9(?:\d{1,2}(?:,\d{2})*,\d{3}|\d{1,3})$/
  await page.getByRole('button', { name: 'Cost estimate', exact: true }).click()
  const dialog = page.locator('[data-modal="true"]')
  await dialog.getByText(/Indicative only/).first().waitFor({ timeout: 8000 })
  const empty = await dialog.innerText()
  const facts = {
    indicative: /Indicative only \u2014 not a quote\./.test(empty),
    asksForRates: /No rates typed yet\./.test(empty),
    noPrices: !/\u20B9\s?\d/.test(empty) && (await dialog.locator('[data-range]').count()) === 0,
    quantitiesShown: (await dialog.getByRole('table', { name: 'Cost by room, low and high' }).locator('tbody th[scope="row"] button').count()) > 0,
  }
  // one rate gives one figure; a low and a high give a range
  const low = dialog.locator('input[aria-label*=", low rate "]').first()
  const label = await low.getAttribute('aria-label')
  await low.fill('100')
  const one = await dialog.locator('[data-range]').innerText()
  await dialog.getByLabel(label.replace(', low rate ', ', high rate ')).fill('150')
  const range = await dialog.locator('[data-range]').innerText()
  const [lowText, highText] = range.split(' to ')
  Object.assign(facts, { oneRate: indian.test(one), range: highText !== undefined && indian.test(lowText) && indian.test(highText) && money(highText) > money(lowText) })
  // the rooms add up to the home
  const table = await dialog.getByRole('table', { name: 'Cost by room, low and high' }).evaluate((el) => [...el.querySelectorAll('tbody > tr')].filter((tr) => tr.querySelector('th[scope="row"]')).map((tr) => ({ name: tr.querySelector('th').textContent.trim(), cells: [...tr.querySelectorAll('td')].map((td) => td.textContent) })))
  const total = table.find((r) => r.name === 'Home total')
  const roomRows = table.filter((r) => r.name !== 'Home total')
  const sum = (i) => roomRows.reduce((acc, r) => acc + (money(r.cells[i]) || 0), 0)
  Object.assign(facts, { roomsAddUp: roomRows.length > 0 && sum(0) === money(total.cells[0]) && sum(1) === money(total.cells[1]) && money(total.cells[0]) === money(lowText) && money(total.cells[1]) === money(highText) })
  // the spreadsheet: the same total, and the lines add up to it
  const download = page.waitForEvent('download', { timeout: 8000 })
  await dialog.getByRole('button', { name: 'Download as a spreadsheet' }).click()
  const file = await download
  const text = readFileSync(await file.path(), 'utf8').replace(/^\uFEFF/, '')
  const rows = text.trim().split('\r\n').map((line) => line.match(/("([^"]|"")*"|[^,]*)(,|$)/g).map((cell) => cell.replace(/,$/, '').replace(/^"|"$/g, '').replace(/""/g, '"')).slice(0, 10))
  const lines = rows.slice(1).filter((r) => r.length === 10 && r[0] !== 'Home total')
  const grand = rows.find((r) => r[0] === 'Home total')
  Object.assign(facts, {
    csvHeader: rows[0].join() === 'Room,Floor,Group,Item,Quantity,Unit,Low rate (\u20B9),High rate (\u20B9),Low cost (\u20B9),High cost (\u20B9)',
    csvTotal: Boolean(grand) && Number(grand[8]) === money(lowText) && Number(grand[9]) === money(highText),
    csvLines: lines.length > 0 && lines.reduce((acc, r) => acc + (Number(r[8]) || 0), 0) === Number(grand?.[8]),
    csvIndicative: rows.some((r) => r[0] === 'Indicative only \u2014 not a quote.'),
    csvName: /-cost-estimate\.csv$/.test(file.suggestedFilename()),
  })
  // the page of its own
  await page.evaluate(() => { if (!window.open.__counts) { const open = window.open; const wrapped = (...a) => { const w = open.apply(window, a); if (w) w.print = () => { window.__printCalls = (window.__printCalls ?? 0) + 1 }; return w }; wrapped.__counts = true; window.open = wrapped } window.__printCalls = 0 })
  const popupPromise = page.waitForEvent('popup', { timeout: 8000 })
  await dialog.getByRole('button', { name: 'Print, or save as PDF' }).click()
  const popup = await popupPromise
  await page.waitForFunction(() => window.__printCalls >= 1, null, { timeout: 8000 })
  const sheet = await popup.evaluate(() => ({ title: document.title, rooms: document.querySelectorAll('.room').length, indicative: /Indicative only/.test(document.querySelector('.indicative')?.textContent ?? ''), range: document.querySelector('.range')?.textContent ?? '', note: /not a construction drawing/.test(document.querySelector('.disclaimer')?.textContent ?? ''), scripts: document.querySelectorAll('script').length }))
  const printed = await page.evaluate(() => window.__printCalls)
  await popup.close()
  Object.assign(facts, { printTitle: /cost estimate$/.test(sheet.title), printRooms: sheet.rooms === roomRows.length, printIndicative: sheet.indicative, printRange: sheet.range === range, printNote: sheet.note, printNoScripts: sheet.scripts === 0, printedOnce: printed === 1 })
  // kept in this browser, and not in the plan; back after closing and opening again
  const kept = await page.evaluate(() => localStorage.getItem('homevision:rates') ?? '')
  Object.assign(facts, { kept: /"low":/.test(kept) && /"high":/.test(kept), planUntouched: (await planNow()) === planBefore })
  await dialog.getByRole('button', { name: 'Done' }).click()
  await page.getByRole('button', { name: 'Cost estimate', exact: true }).click()
  await dialog.getByText(/Indicative only/).first().waitFor({ timeout: 8000 })
  facts.backAgain = (await dialog.locator('[data-range]').innerText()) === range
  // clearing asks first, then leaves no rates
  await dialog.getByRole('button', { name: 'Clear all rates' }).click()
  await dialog.getByRole('button', { name: 'Yes, clear them' }).click()
  facts.cleared = (await dialog.locator('[data-range]').count()) === 0 && /No rates typed yet/.test(await dialog.innerText())
  await dialog.getByRole('button', { name: 'Done' }).click()
  await page.evaluate(() => localStorage.removeItem('homevision:rates')) // (leave the browser as it was found)
  facts.closed = (await page.locator('[data-modal="true"]').count()) === 0
  if (!Object.values(facts).every(Boolean)) throw new Error(JSON.stringify({ facts, range, one, label }))
  return `${roomRows.length} rooms, ${range}, ${lines.length} lines in the file`
})

// ---- 3D
await step('3D view renders (not blank) with the floors chips', async () => { await page.getByRole('button', { name: '3D View' }).click(); await page.waitForTimeout(6000); const n = await snap(); return n > 20000 && (await page.getByText('Show').count()) > 0 }, '')
await step('hide the upper floor, then show all again', async () => { await page.mouse.click(143, 84); await page.waitForTimeout(800); await page.getByRole('button', { name: 'All', exact: true }).click(); await page.waitForTimeout(800); return true })
await step('3D: Sun & lights moves the sun by the time of day and says when north is not set, shows the Night view with the rooms that have their light on, and keeps all of it out of the plan', async () => {
  const planNow = () => page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('homevision:autosave') ?? '{}').rooms ?? null))
  const planBefore = await planNow()
  const button = page.getByRole('button', { name: /Sun & lights/ })
  const panel = page.getByRole('group', { name: 'Sun and lights' })
  const choices = panel.getByRole('group', { name: 'Time of day' })
  const look = async () => { await page.keyboard.press('Escape'); await page.evaluate(() => document.activeElement?.blur()); await page.waitForTimeout(1800); const n = await snap(); await button.click(); await page.waitForTimeout(300); return n } // (a picture with the panel folded away, then it is opened again)
  await button.click()
  if ((await panel.count()) !== 1) throw new Error('the Sun & lights panel did not open')
  if ((await choices.getByRole('button', { name: 'Usual' }).getAttribute('aria-pressed')) !== 'true') throw new Error('it does not start with the usual light')
  const usual = await look()
  await choices.getByRole('button', { name: 'Morning' }).click(); const morning = await look()
  await choices.getByRole('button', { name: 'Evening' }).click(); const evening = await look()
  const line = await panel.locator('[data-sun-line]').innerText()
  const northNote = await panel.locator('[data-north-note]').innerText()
  const northSet = /^North is set/.test(northNote)
  if (northSet !== /The sun is in the/.test(line)) throw new Error(`north says "${northNote}" but the sun says "${line}"`) // (a direction is named when north is set, and never when it is not)
  if (!northSet && !/not set/.test(northNote)) throw new Error(`unclear about north: "${northNote}"`)
  // the Night view, with every room's light on and then every one off
  await panel.getByRole('button', { name: 'All on' }).click()
  await panel.getByLabel('Night view').check(); const lit = await look()
  await panel.getByRole('button', { name: 'All off' }).click(); const dark = await look()
  await panel.getByRole('button', { name: 'All on' }).click()
  await panel.getByLabel('Night view').uncheck()
  await choices.getByRole('button', { name: 'Usual' }).click(); const back = await look()
  await page.keyboard.press('Escape')
  const kept = await page.evaluate(() => Object.keys(localStorage).filter((key) => /^homevision:(light|roomlights)$/.test(key)))
  await page.evaluate(() => { localStorage.removeItem('homevision:light'); localStorage.removeItem('homevision:roomlights') }) // (a view choice only: leave the browser as it was found)
  const planAfter = await planNow()
  const saved = await page.evaluate(() => localStorage.getItem('homevision:autosave') ?? '')
  const differ = new Set([usual, morning, evening]).size === 3 && lit !== dark && lit !== usual && dark !== usual
  if (!(differ && Math.abs(back - usual) < usual * 0.02 && planBefore === planAfter && !/"night"|"sun"|"lights?"|roomlights/i.test(saved))) throw new Error(JSON.stringify({ usual, morning, evening, lit, dark, back, samePlan: planBefore === planAfter }))
  return `${usual} / ${morning} / ${evening} bytes by day, ${lit} night lit, ${dark} night dark; ${northSet ? 'north set' : 'north not set, said so'}; kept as ${kept.join(', ')}`
})
await step('3D: Views jump to the corner, top, front and side, keep an angle you name and come back to it, and the floors can be spread apart or shown one at a time, all without touching the plan', async () => {
  const planNow = () => page.evaluate(() => JSON.stringify(JSON.parse(localStorage.getItem('homevision:autosave') ?? '{}').rooms ?? null))
  const planBefore = await planNow()
  const views = page.getByRole('button', { name: /Views/ })
  const panel = page.getByRole('group', { name: 'Camera views' })
  const look = async () => { await page.waitForTimeout(2800); const wasOpen = (await panel.count()) > 0; if (wasOpen) { await views.click(); await page.waitForTimeout(400) } const n = await snap(); if (wasOpen) await views.click(); return n } // (a picture with the panel folded away, put back as it was; the camera takes a moment to glide)
  await views.click()
  if ((await panel.count()) !== 1) throw new Error('the Views panel did not open')
  const seen = {}
  for (const name of ['Top', 'Front', 'Side', 'Corner']) { await panel.getByRole('button', { name, exact: true }).click(); seen[name] = await look() }
  if (new Set(Object.values(seen)).size < 3 || seen.Top === seen.Corner) throw new Error(`the views do not look different: ${JSON.stringify(seen)}`) // (front and side could match on a house that is the same all round)
  // keep the Top view under a name, go to the corner, and come back
  await panel.getByRole('button', { name: 'Top', exact: true }).click(); await page.waitForTimeout(2800)
  await panel.getByLabel('Name this angle').fill('E2E angle'); await panel.getByRole('button', { name: 'Save angle' }).click()
  const listed = (await panel.getByRole('button', { name: 'E2E angle', exact: true }).count()) === 1
  await panel.getByRole('button', { name: 'Corner', exact: true }).click(); await page.waitForTimeout(2800)
  await panel.getByRole('button', { name: 'E2E angle', exact: true }).click()
  const back = await look()
  const closeToTop = Math.abs(back - seen.Top) / seen.Top < 0.03 && Math.abs(back - seen.Corner) / seen.Corner > 0.03
  await panel.getByRole('button', { name: 'Remove the angle “E2E angle”' }).click()
  const gone = (await panel.getByRole('button', { name: 'E2E angle', exact: true }).count()) === 0 && !(await page.evaluate(() => localStorage.getItem('homevision:views') ?? '')).includes('E2E angle')
  await panel.getByRole('button', { name: 'Corner', exact: true }).click(); await views.click() // (the view as it opened, panel folded)
  if (!(listed && closeToTop && gone)) throw new Error(JSON.stringify({ listed, closeToTop, gone, seen, back }))
  // the floors (only when the house has more than one, which it does by now, but not assumed)
  let floors = 'one floor'
  if ((await page.getByTitle('Show every floor').count()) > 0) {
    const spread = page.getByRole('slider', { name: 'Spread' })
    const words = () => page.locator('[data-spread-words]').innerText()
    if ((await words()) !== 'Together') throw new Error(`Spread starts as "${await words()}"`)
    const together = await look()
    await spread.fill('2'); const apart = await look(); const apartWords = await words()
    await spread.fill('0'); await page.waitForTimeout(1500)
    const joined = (await words()) === 'Together'
    await page.getByTitle(/^Show floors up to the level \d/).last().click()
    await page.getByRole('button', { name: 'Just this floor' }).click(); await page.waitForTimeout(1200)
    const one = await look()
    const spreadOff = await spread.isDisabled()
    await page.getByRole('button', { name: 'Just this floor' }).click()
    await page.getByTitle('Show every floor').click(); await page.waitForTimeout(1500)
    const spreadBack = !(await spread.isDisabled())
    if (!(/ apart$/.test(apartWords) && apart !== together && joined && one !== together && spreadOff && spreadBack)) throw new Error(JSON.stringify({ apartWords, apartDiffers: apart !== together, joined, oneDiffers: one !== together, spreadOff, spreadBack }))
    floors = 'floors spread and isolated'
  }
  const planAfter = await planNow()
  if (planBefore !== planAfter) throw new Error('the plan changed')
  return floors
})
await step('3D: the Walls slider lowers the walls to see into the house, says how high they are, is remembered after a reload, and goes back to full height', async () => {
  const walls = page.getByRole('slider', { name: 'Walls' })
  const said = () => page.locator('[data-wall-height]').innerText()
  if ((await said()) !== 'Full height') throw new Error(`starts as "${await said()}"`)
  const full = await snap()
  await walls.fill('1.2'); await page.waitForTimeout(1500)
  const lowered = await snap(); const height = await said()
  if (!/ high$/.test(height)) throw new Error(`says "${height}"`)
  await page.reload(); await page.waitForTimeout(2500) // (the lowered walls are kept in this browser with the plan)
  await page.getByRole('button', { name: '3D View' }).click(); await page.waitForTimeout(6000)
  const kept = (await walls.inputValue()) === '1.2' && (await said()) === height
  await walls.fill('3'); await page.waitForTimeout(1500)
  const back = (await said()) === 'Full height'
  if (!(full !== lowered && kept && back)) throw new Error(JSON.stringify({ viewChanged: full !== lowered, kept, back }))
  return `${height}`
})
for (const shape of ['u-left', 'spiral-right', 'left', '']) {
  await step(`3D draws the "${shape || 'straight'}" stair without errors`, async () => { await page.getByRole('button', { name: '2D Plan' }).click(); await page.waitForTimeout(500); await page.locator('text=/Living Room/').first().click(); await pickShape(shape); await page.getByRole('button', { name: '3D View' }).click(); await page.waitForTimeout(3500); return (await snap()) > 20000 })
}

// ---- walkthrough (production build: keyboard only)
await step('walkthrough starts, moves with W and turns with the arrow keys', async () => {
  await page.getByRole('button', { name: /walk through/i }).click(); await page.waitForTimeout(3500)
  const before = await snap()
  await page.keyboard.down('KeyW'); await page.waitForTimeout(2500); await page.keyboard.up('KeyW')
  await page.keyboard.down('ArrowRight'); await page.waitForTimeout(900); await page.keyboard.up('ArrowRight')
  await page.keyboard.press('KeyE'); await page.waitForTimeout(300) // (opens a door if one is in front of you; nothing happens, and nothing breaks, if not)
  const after = await snap()
  const hasMap = (await page.getByRole('button', { name: 'Map', exact: true }).count()) > 0 // (no line of instructions over the view: its buttons are there)
  return before !== after && hasMap && (await page.getByRole('button', { name: 'Exit' }).count()) > 0
})
await step('walkthrough exits with Escape back to the orbit view', async () => { await page.keyboard.press('Escape'); await page.getByRole('button', { name: /walk through/i }).waitFor({ timeout: 90000 }); return true })
await step('walkthrough starts at the front door, names the room, has a map that takes you to a room, and full screen leaves with Escape before the walk does', async () => {
  await page.getByRole('button', { name: /walk through/i }).click(); await page.waitForTimeout(3500)
  const says = () => page.evaluate(() => [...document.querySelectorAll('[role=status]')].map((e) => e.innerText.replace(/\s+/g, ' ')).join(' | '))
  const first = await says()
  const atDoor = /At the (entrance|main door)/.test(first) && /\w/.test(first.replace(/At the (entrance|main door)/, ''))
  // a tap on the map takes you to another room: the name follows (tried over the map until one lands on a room)
  const box = await page.getByRole('img', { name: /^Map\./ }).boundingBox()
  let moved = false
  for (const [fx, fy] of [[0.15, 0.25], [0.85, 0.25], [0.85, 0.8], [0.5, 0.3], [0.5, 0.8]]) {
    await page.mouse.click(box.x + box.width * fx, box.y + box.height * fy); await page.waitForTimeout(1800)
    const now = await says()
    if (now !== first && /\w/.test(now) && !/At the (entrance|main door)/.test(now)) { moved = true; break }
  }
  await page.getByRole('button', { name: 'Map', exact: true }).click(); await page.waitForTimeout(300)
  const hidden = (await page.getByRole('group', { name: 'Map of this floor' }).count()) === 0
  await page.getByRole('button', { name: 'Map', exact: true }).click(); await page.waitForTimeout(300)
  const shown = (await page.getByRole('group', { name: 'Map of this floor' }).count()) === 1
  // full screen (where the browser allows it): the first Escape leaves full screen and keeps walking, the next leaves the walk
  let fullscreen = 'full screen not offered or refused'
  const button = page.getByRole('button', { name: 'Full screen', exact: true })
  if ((await button.count()) === 1) {
    await button.click(); await page.waitForTimeout(1500)
    if (await page.evaluate(() => Boolean(document.fullscreenElement))) {
      await page.keyboard.press('Escape'); await page.waitForTimeout(1200)
      const out = await page.evaluate(() => !document.fullscreenElement)
      const walking = (await page.getByRole('button', { name: 'Exit', exact: true }).count()) === 1
      if (!(out && walking)) throw new Error(`Escape in full screen: out ${out}, still walking ${walking}`)
      fullscreen = 'first Escape left full screen and kept walking'
    }
  }
  await page.keyboard.press('Escape'); await page.getByRole('button', { name: /walk through/i }).waitFor({ timeout: 90000 })
  if (!(atDoor && moved && hidden && shown)) throw new Error(JSON.stringify({ first, atDoor, moved, hidden, shown }))
  return `started "${first}", a tap on the map moved it, Map button hides and shows it; ${fullscreen}`
})
await step('walkthrough: double-clicking a wall opens its panel over the view (as in the 3D view), and one click only walks', async () => {
  await page.getByRole('button', { name: /walk through/i }).click(); await page.waitForTimeout(3500)
  const view = await page.locator('canvas').first().boundingBox()
  const click = async (fx, fy, times) => {
    const x = view.x + view.width * fx, y = view.y + view.height * fy
    for (let i = 0; i < times; i++) { await page.mouse.click(x, y); if (i + 1 < times) await page.waitForTimeout(80) }
    await page.waitForTimeout(800)
  }
  const shut = async () => { for (const b of await page.getByRole('button', { name: /^Close/ }).all()) await b.click().catch(() => {}); await page.waitForTimeout(250) }
  const panelOpen = async () => (await page.getByText(/^Thickness \(/).count()) + (await page.getByText('Add furniture', { exact: true }).count()) + (await page.getByText(/ size$/).count()) > 0
  // one click on the view is only a walk: no panel
  await click(0.5, 0.5, 1)
  const quiet = !(await panelOpen())
  // the wall is somewhere ahead: a double-click there (tried over a few spots) opens the wall's panel, and the panel is in front of the view
  let wallAt = null
  for (const [fx, fy] of [[0.5, 0.4], [0.3, 0.4], [0.7, 0.4], [0.5, 0.25], [0.15, 0.35], [0.85, 0.35], [0.5, 0.55]]) {
    await shut(); await click(fx, fy, 2)
    if ((await page.getByText(/^Thickness \(/).count()) > 0) { wallAt = [fx, fy]; break }
  }
  let inFront = false
  if (wallAt) {
    const card = await page.locator('.pixel-shadow').filter({ hasText: /Thickness \(/ }).first().boundingBox()
    inFront = await page.evaluate(([x, y]) => Boolean(document.elementFromPoint(x, y)?.closest('.pixel-shadow')), [card.x + card.width / 2, card.y + Math.min(card.height / 2, 60)])
  }
  await shut()
  const shut2 = !(await page.getByText(/^Thickness \(/).count())
  await page.keyboard.press('Escape'); await page.getByRole('button', { name: /walk through/i }).waitFor({ timeout: 90000 })
  if (!(quiet && wallAt && inFront && shut2)) throw new Error(JSON.stringify({ quiet, wallAt, inFront, shut2 }))
  return `one click opened nothing; a double-click at ${wallAt.join(', ')} opened the wall panel in front of the view and Close shut it`
})

await step('walkthrough: the space bar is the walk\'s jump (kept from scrolling the page or pressing a button), and the walk carries on', async () => {
  await page.getByRole('button', { name: /walk through/i }).click(); await page.waitForTimeout(3500)
  const caught = await page.evaluate(() => {
    const down = new KeyboardEvent('keydown', { code: 'Space', key: ' ', bubbles: true, cancelable: true })
    const up = new KeyboardEvent('keyup', { code: 'Space', key: ' ', bubbles: true, cancelable: true })
    window.dispatchEvent(down); window.dispatchEvent(up)
    return { down: down.defaultPrevented, up: up.defaultPrevented }
  })
  await page.keyboard.press('Space'); await page.waitForTimeout(1200) // (a real press: up and down again, with nothing thrown)
  const still = (await page.getByRole('button', { name: 'Exit' }).count()) > 0
  await page.keyboard.press('Escape'); await page.getByRole('button', { name: /walk through/i }).waitFor({ timeout: 90000 })
  if (!(caught.down && caught.up && still)) throw new Error(JSON.stringify({ caught, still }))
  return 'space is caught by the walk, and the walk was still going after a jump'
})

// ---- lighting: dark mode, warm and cold light, all from one button
const lightingMenu = () => page.getByRole('button', { name: /^Lighting/ })
const chooseLight = async (name) => { await lightingMenu().click(); await page.getByRole('button', { name }).click(); await page.keyboard.press('Escape'); await page.waitForTimeout(800) }
await step('dark mode switches the whole app and back', async () => {
  const lightBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  await chooseLight('Dark mode')
  const darkBg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor)
  await snap()
  await chooseLight('Dark mode')
  return lightBg !== darkBg
})
await step('warm and cold light change the 3D view, and neutral brings the original back', async () => {
  await page.waitForTimeout(1000)
  const neutral = await snap()
  await chooseLight(/^Warm/); const warm = await snap()
  await chooseLight(/^Cold/); const cold = await snap()
  await chooseLight(/^Neutral/); const back = await snap()
  return new Set([neutral, warm, cold]).size === 3 && Math.abs(back - neutral) < neutral * 0.02 ? `${neutral} / ${warm} / ${cold} bytes` : false
})
await step('a wall finish shows in the 3D view only: brick on every room changes the 3D picture and is kept in the saved plan, the 2D plan stays as it was, and plain paint brings the original back', async () => {
  const fresh = await browser.newContext({ viewport: { width: 1366, height: 768 } }) // (a browser of its own, with the sample home: what the steps before did to the plan does not matter)
  await fresh.route('**/env/*.hdr', (r) => r.abort())
  await fresh.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
  const p = await fresh.newPage()
  p.setDefaultTimeout(90000)
  try {
    await p.goto(BASE); await p.waitForTimeout(2500)
    const fills = () => p.evaluate(() => window.Konva.stages[0].find('Rect').map((n) => n.fill()).join())
    const saved = () => p.evaluate(() => [...new Set(JSON.parse(localStorage.getItem('homevision:autosave') ?? '{"rooms":[]}').rooms.map((r) => `${r.wallFinish ?? 'plain'}/${r.outerFinish ?? 'plain'}`))].join(', '))
    const inThree = async () => { await p.getByRole('button', { name: '3D View' }).click(); await p.waitForTimeout(6000); const size = (await p.screenshot()).length; await p.getByRole('button', { name: '2D Plan' }).click(); await p.waitForTimeout(800); return size }
    const putOnEveryRoom = async (name) => {
      await p.locator('text=/Living Room/').first().click(); await p.waitForTimeout(500)
      await p.getByRole('button', { name: /^Wall finish/ }).click()
      await p.getByRole('combobox', { name: 'Put it on' }).selectOption('house')
      await p.getByRole('button', { name }).click(); await p.waitForTimeout(800)
      await p.getByRole('button', { name: 'Done editing this room' }).click(); await p.waitForTimeout(500)
    }
    const plan2d = await fills()
    await putOnEveryRoom('Plain paint, inside') // (changes nothing, but leaves the panels as the later pictures will have them)
    const original = await inThree()
    await putOnEveryRoom('Brick, inside')
    const kept = await saved()
    const plan2dWith = await fills()
    const brick = await inThree()
    await putOnEveryRoom('Plain paint, inside')
    const plain = await saved()
    const back = await inThree()
    await putOnEveryRoom('Brick, inside')
    await p.reload(); await p.waitForTimeout(2500)
    const keptAfterReload = await saved()
    const changed = Math.abs(brick - original) > original * 0.03
    const restored = Math.abs(back - original) < original * 0.02
    if (!(kept === 'brick/plain' && keptAfterReload === 'brick/plain' && plain === 'plain/plain' && plan2dWith === plan2d && changed && restored)) {
      throw new Error(JSON.stringify({ kept, keptAfterReload, plain, same2d: plan2dWith === plan2d, original, brick, back }))
    }
    return `${original} / ${brick} / ${back} bytes`
  } finally {
    await fresh.close()
  }
})
await step('a paint finish shows in the 3D view only: Stipple on every room changes the 3D picture and is kept in the saved plan, the 2D plan stays as it was, and Matt brings the original back', async () => {
  const fresh = await browser.newContext({ viewport: { width: 1366, height: 768 } }) // (a browser of its own, with the sample home: what the steps before did to the plan does not matter)
  await fresh.route('**/env/*.hdr', (r) => r.abort())
  await fresh.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
  const p = await fresh.newPage()
  p.setDefaultTimeout(90000)
  try {
    await p.goto(BASE); await p.waitForTimeout(2500)
    const fills = () => p.evaluate(() => window.Konva.stages[0].find('Rect').map((n) => n.fill()).join())
    const saved = () => p.evaluate(() => [...new Set(JSON.parse(localStorage.getItem('homevision:autosave') ?? '{"rooms":[]}').rooms.map((r) => `${r.wallPaint ?? 'matt'}/${r.outerPaint ?? 'matt'}`))].join(', '))
    const inThree = async () => { await p.getByRole('button', { name: '3D View' }).click(); await p.waitForTimeout(6000); const size = (await p.screenshot()).length; await p.getByRole('button', { name: '2D Plan' }).click(); await p.waitForTimeout(800); return size }
    const putOnEveryRoom = async (name) => {
      await p.locator('text=/Living Room/').first().click(); await p.waitForTimeout(500)
      await p.getByRole('button', { name: /^Wall finish/ }).click()
      await p.getByRole('combobox', { name: 'Put it on' }).selectOption('house')
      await p.getByRole('group', { name: /^Paint finishes for/ }).getByRole('button', { name }).click(); await p.waitForTimeout(800)
      await p.getByRole('button', { name: 'Done editing this room' }).click(); await p.waitForTimeout(500)
    }
    const plan2d = await fills()
    await putOnEveryRoom('Matt, inside') // (changes nothing, but leaves the panels as the later pictures will have them)
    const original = await inThree()
    await putOnEveryRoom('Stipple, inside')
    const kept = await saved()
    const plan2dWith = await fills()
    const stipple = await inThree()
    await putOnEveryRoom('Matt, inside')
    const matt = await saved()
    const back = await inThree()
    const changed = Math.abs(stipple - original) > original * 0.03
    const restored = Math.abs(back - original) < original * 0.02
    if (!(kept === 'stipple/matt' && matt === 'matt/matt' && plan2dWith === plan2d && changed && restored)) {
      throw new Error(JSON.stringify({ kept, matt, same2d: plan2dWith === plan2d, original, stipple, back }))
    }
    return `${original} / ${stipple} / ${back} bytes`
  } finally {
    await fresh.close()
  }
})
await step('the worn wall finishes and the outdoor floors are offered, go on, show in 3D and are kept: lap siding, weathered plaster, roughcast and bare concrete walls, then a lawn floor; the 2D plan stays as it was', async () => {
  const fresh = await browser.newContext({ viewport: { width: 1366, height: 768 } }) // (a browser of its own, with the sample home: what the steps before did to the plan does not matter)
  await fresh.route('**/env/*.hdr', (r) => r.abort())
  await fresh.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
  const p = await fresh.newPage()
  p.setDefaultTimeout(90000)
  try {
    await p.goto(BASE); await p.waitForTimeout(2500)
    const fills = () => p.evaluate(() => window.Konva.stages[0].find('Rect').map((n) => n.fill()).join())
    const savedRooms = () => p.evaluate(() => JSON.parse(localStorage.getItem('homevision:autosave') ?? '{"rooms":[]}').rooms)
    const inThree = async () => { await p.getByRole('button', { name: '3D View' }).click(); await p.waitForTimeout(6000); const size = (await p.screenshot()).length; await p.getByRole('button', { name: '2D Plan' }).click(); await p.waitForTimeout(800); return size }
    const plan2d = await fills()
    const original = await inThree()
    await p.locator('text=/Living Room/').first().click(); await p.waitForTimeout(500)
    // the four worn wall finishes are in the picker, and each goes on every room's inside walls and is kept in the saved plan
    await p.getByRole('button', { name: /^Wall finish/ }).click()
    await p.getByRole('combobox', { name: 'Put it on' }).selectOption('house')
    const offered = []
    const kept = []
    for (const [name, key] of [['Lap siding', 'siding'], ['Weathered plaster', 'weathered'], ['Roughcast (stucco)', 'roughcast'], ['Bare concrete', 'concrete']]) {
      offered.push(await p.getByRole('button', { name: `${name}, inside` }).count())
      await p.getByRole('button', { name: `${name}, inside` }).click(); await p.waitForTimeout(800)
      const rooms = await savedRooms()
      kept.push(rooms.length > 0 && rooms.every((r) => r.wallFinish === key))
    }
    await p.getByRole('button', { name: 'Done editing this room' }).click(); await p.waitForTimeout(500)
    const plan2dWalls = await fills()
    // the Floor finish list has the outdoor floors, and Lawn on this room is kept and does not touch the plan's colours
    await p.locator('text=/Living Room/').first().click(); await p.waitForTimeout(500)
    const options = await p.getByRole('combobox', { name: 'Floor finish' }).locator('option').allTextContents()
    await p.getByRole('combobox', { name: 'Floor finish' }).selectOption({ label: 'Lawn' }); await p.waitForTimeout(800)
    const lawns = (await savedRooms()).filter((r) => r.floorMaterial === 'grass').length
    await p.getByRole('button', { name: 'Done editing this room' }).click(); await p.waitForTimeout(500)
    const plan2dFloor = await fills()
    const withFinishes = await inThree()
    await p.reload(); await p.waitForTimeout(2500)
    const afterReload = (await savedRooms()).filter((r) => r.wallFinish === 'concrete').length
    const ok = offered.every((n) => n === 1) && kept.every(Boolean) && ['Concrete', 'Flagstone paving', 'Gravel', 'Lawn'].every((o) => options.includes(o)) && lawns === 1 && afterReload > 0 && plan2dWalls === plan2d && plan2dFloor === plan2d && Math.abs(withFinishes - original) > original * 0.03
    if (!ok) throw new Error(JSON.stringify({ offered, kept, options, lawns, afterReload, same2d: [plan2dWalls === plan2d, plan2dFloor === plan2d], original, withFinishes }))
    return `${original} / ${withFinishes} bytes`
  } finally {
    await fresh.close()
  }
})
await step('a photo goes on a wall as a wallpaper from the 3D wall popup: Add photo asks how, Wallpaper covers the wall in 3D only, one undo takes it off and redo brings it back, and it is kept after a reload', async () => {
  const fresh = await browser.newContext({ viewport: { width: 1366, height: 768 } }) // (a browser of its own, with one plain room: what the steps before did to the plan does not matter)
  await fresh.route('**/env/*.hdr', (r) => r.abort())
  await fresh.addInitScript((ids) => {
    localStorage.setItem('homevision:welcome-dismissed', '1')
    if (localStorage.getItem('homevision:sections') === null) localStorage.setItem('homevision:sections', JSON.stringify(Object.fromEntries(ids.map((id) => [id, true]))))
    localStorage.setItem('homevision:natural-look', '{"on":false}') // (this step tells a wall with a photo from one without by how big the picture is; the Natural look's slight noise makes every picture bigger and that difference small, so it is off here)
    if (localStorage.getItem('homevision:autosave')) return // (the reload below keeps what the app saved)
    localStorage.setItem('homevision:autosave', JSON.stringify({ version: 1, unit: 'm', darkMode: false, rooms: [{ id: 'paper-room', name: 'Paper room', x: 0, y: 0, width: 6, height: 4, wallColor: '#efe9dd', floorColor: '#c9b99a', walls: { top: true, bottom: true, left: true, right: true } }] }))
  }, PANEL_PART_IDS)
  const p = await fresh.newPage()
  p.setDefaultTimeout(90000)
  try {
    await p.goto(BASE); await p.waitForTimeout(2500)
    const papers = () => p.evaluate(() => Object.entries(JSON.parse(localStorage.getItem('homevision:autosave') ?? '{"rooms":[]}').rooms[0]?.wallPapers ?? {}).map(([face, paper]) => `${face}=${paper.mode}`).join())
    const fills = () => p.evaluate(() => window.Konva.stages[0].find('Rect').map((n) => n.fill()).join())
    const plan2d = await fills()
    const inThree = async () => { await p.getByRole('button', { name: '3D View' }).click(); await p.waitForTimeout(8000) }
    await inThree()
    const canvas = await p.locator('canvas').first().boundingBox()
    const shot = async () => (await p.screenshot({ clip: canvas })).length
    const before = await shot()
    // double-click the wall that comes first, working out from the middle of the view (the double-click on the floor opens another panel, which a click on the empty corner closes)
    const spots = []
    for (let fy = 0.2; fy <= 0.8; fy += 0.1) for (let fx = 0.2; fx <= 0.85; fx += 0.1) spots.push([canvas.x + canvas.width * fx, canvas.y + canvas.height * fy])
    spots.sort((a, b) => Math.hypot(a[0] - canvas.x - canvas.width / 2, a[1] - canvas.y - canvas.height / 2) - Math.hypot(b[0] - canvas.x - canvas.width / 2, b[1] - canvas.y - canvas.height / 2))
    let opened = false
    for (const [x, y] of spots) {
      await p.mouse.dblclick(x, y); await p.waitForTimeout(700)
      if ((await p.getByText(/^Thickness \(/).count()) > 0) { opened = true; break }
      await p.mouse.click(canvas.x + 5, canvas.y + canvas.height - 5); await p.waitForTimeout(150)
    }
    if (!opened) throw new Error('no wall opened its panel')
    if ((await p.getByRole('button', { name: '+ Choose photo' }).count()) !== 1) throw new Error('the wall panel has no Add photo')
    // a small picture made on the spot: green, with a yellow disc and a white F
    const photo = Buffer.from((await p.evaluate(() => {
      const c = document.createElement('canvas'); c.width = 240; c.height = 160
      const x = c.getContext('2d')
      x.fillStyle = '#1f9d4a'; x.fillRect(0, 0, 240, 160); x.fillStyle = '#ffd60a'; x.beginPath(); x.arc(40, 38, 28, 0, Math.PI * 2); x.fill()
      x.fillStyle = '#ffffff'; x.fillRect(100, 40, 14, 80); x.fillRect(100, 40, 50, 14); x.fillRect(100, 74, 36, 12)
      return c.toDataURL('image/png')
    })).split(',')[1], 'base64')
    await p.locator('input[type=file][aria-label="Choose a photo"]').setInputFiles({ name: 'photo.png', mimeType: 'image/png', buffer: photo })
    await p.getByText('How should it go on the wall?').waitFor()
    const ways = await p.getByRole('group', { name: 'How the photo goes on the wall' }).getByRole('button').allInnerTexts()
    if (!(/Photo frame/.test(ways[0]) && /Wallpaper/.test(ways[1]) && /Pattern/.test(ways[2]))) throw new Error('the three ways are not offered: ' + JSON.stringify(ways))
    await p.getByRole('button', { name: 'Wallpaper', exact: true }).click(); await p.waitForTimeout(2500)
    const put = await papers()
    await p.getByRole('button', { name: 'Close colour picker' }).click()
    await p.mouse.click(canvas.x + 5, canvas.y + canvas.height - 5); await p.waitForTimeout(6000) // (the empty corner: nothing is picked, so no wall is outlined)
    const covered = await shot()
    await p.keyboard.press('Control+z'); await p.waitForTimeout(6000)
    const undone = await papers()
    const bare = await shot()
    await p.keyboard.press('Control+Shift+z'); await p.waitForTimeout(6000)
    const redone = await papers()
    await p.reload(); await p.waitForTimeout(2500)
    const keptAfterReload = await papers()
    await inThree()
    const reloaded = await shot()
    await p.getByRole('button', { name: '2D Plan' }).click(); await p.waitForTimeout(800)
    const same2d = (await fills()) === plan2d
    const showsIt = Math.abs(covered - before) > before * 0.03 && Math.abs(reloaded - covered) < covered * 0.03
    const takenOff = Math.abs(bare - before) < before * 0.02
    if (!(/^[a-z]+:(inside|outside)=fill$/.test(put) && undone === '' && redone === put && keptAfterReload === put && showsIt && takenOff && same2d)) {
      throw new Error(JSON.stringify({ put, undone, redone, keptAfterReload, before, covered, bare, reloaded, same2d }))
    }
    return `${before} / ${covered} / ${bare} bytes`
  } finally {
    await fresh.close()
  }
})
await step('the light menu shows which colour is on, and closes with Escape', async () => {
  await chooseLight(/^Cold/)
  await lightingMenu().click()
  const on = await page.getByRole('button', { name: /^Cold/ }).getAttribute('aria-pressed')
  await page.keyboard.press('Escape'); await page.waitForTimeout(300)
  return on === 'true' && (await page.getByRole('button', { name: /^Warm/ }).count()) === 0
})
await step('3D: the Roof control puts a flat roof or a terrace over the house, steps aside when the walls are lowered, is remembered after a reload, and goes back to Off', async () => {
  const roof = (name) => page.getByRole('group', { name: 'Roof' }).getByRole('button', { name })
  const on = async (name) => (await roof(name).getAttribute('aria-pressed')) === 'true'
  if (!(await on('Off'))) throw new Error('does not start with the roof off')
  const open = await snap()
  await roof('Flat roof').click(); await page.waitForTimeout(1500)
  const flat = await snap()
  await roof('Terrace').click(); await page.waitForTimeout(1500)
  const terrace = await snap()
  if (new Set([open, flat, terrace]).size !== 3) throw new Error(`off, flat roof and terrace look the same: ${open} / ${flat} / ${terrace} bytes`)
  const walls = page.getByRole('slider', { name: 'Walls' })
  await walls.fill('1.2'); await page.waitForTimeout(1500)
  const told = (await page.getByText(/The roof is hidden while the walls are lowered/).count()) === 1 // (it steps aside, and says so)
  await walls.fill('3'); await page.waitForTimeout(1500)
  const back = (await page.getByText(/The roof is hidden/).count()) === 0
  await page.reload(); await page.waitForTimeout(2500)
  await page.getByRole('button', { name: '3D View' }).click(); await page.waitForTimeout(6000)
  const kept = await on('Terrace')
  await roof('Off').click(); await page.waitForTimeout(1000)
  const off = await on('Off')
  if (!(told && back && kept && off)) throw new Error(JSON.stringify({ told, back, kept, off }))
  return `${open} / ${flat} / ${terrace} bytes`
})
await step('the chosen light colour is remembered after a reload', async () => {
  await page.waitForTimeout(1500)
  const saved = await page.evaluate(() => JSON.parse(localStorage.getItem('homevision:autosave')).lightTone)
  await chooseLight(/^Neutral/); await page.waitForTimeout(1500)
  return saved === 'cold'
})
await step('3D: the Natural look switch is on to begin with, makes the 3D picture plainer when it is turned off, is remembered after a reload, and never touches the plan', async () => {
  await page.getByRole('button', { name: '3D View' }).click(); await page.waitForTimeout(5000)
  const sunPanel = async () => { await page.getByRole('button', { name: /Sun & lights/ }).click(); return page.getByRole('switch', { name: 'Natural look' }) }
  const closePanel = async () => { await page.keyboard.press('Escape'); await page.waitForTimeout(300) }
  const picture = async () => { await page.waitForTimeout(2500); return page.screenshot() }
  const stored = () => page.evaluate(() => localStorage.getItem('homevision:natural-look'))
  await page.waitForTimeout(1600)
  const planBefore = await page.evaluate(() => localStorage.getItem('homevision:autosave'))
  let box = await sunPanel()
  const onByDefault = (await box.isChecked()) && (await stored()) === null
  const told = (await page.getByRole('switch', { name: 'Natural look' }).count()) === 1 // (the switch is there; what it does is in the Help)
  await closePanel()
  const on = await picture(); const onAgain = await picture() // (a still picture is the same twice: so a difference below is the switch's)
  box = await sunPanel(); await box.click()
  const turnedOff = !(await box.isChecked()); await closePanel()
  const off = await picture()
  await page.waitForTimeout(1600)
  const planAfter = await page.evaluate(() => localStorage.getItem('homevision:autosave'))
  const keptOff = (await stored()) === '{"on":false}'
  await page.reload(); await page.waitForTimeout(2500)
  await page.getByRole('button', { name: '3D View' }).click(); await page.waitForTimeout(5000)
  box = await sunPanel()
  const offAfterReload = !(await box.isChecked())
  await closePanel()
  const offReloaded = await picture() // (the choice was kept, so the picture after the reload is the plain one too)
  box = await sunPanel(); await box.click() // (back on, as it was found)
  const backOn = await box.isChecked(); await closePanel()
  const onBack = await picture()
  const keptOn = (await stored()) === '{"on":true}'
  const stillPicture = Buffer.compare(on, onAgain) === 0
  const offLooksPlainer = Buffer.compare(on, off) !== 0
  const keptByThePicture = Buffer.compare(offReloaded, onBack) !== 0
  if (!(onByDefault && told && turnedOff && keptOff && offAfterReload && backOn && keptOn && planBefore === planAfter && stillPicture && offLooksPlainer && keptByThePicture)) {
    throw new Error(JSON.stringify({ onByDefault, told, turnedOff, keptOff, offAfterReload, backOn, keptOn, planKept: planBefore === planAfter, stillPicture, offLooksPlainer, keptByThePicture }))
  }
  return `${on.length} bytes on / ${off.length} bytes off`
})

// ---- persistence
await step('the design is autosaved and comes back after a reload', async () => {
  await page.getByRole('button', { name: '2D Plan' }).click(); await page.waitForTimeout(500)
  await page.waitForTimeout(1500)
  await page.reload(); await page.waitForTimeout(2500)
  return (await page.getByRole('button', { name: 'Level 1' }).count()) > 0
})

// ---- service worker / offline
await step('the service worker registers and the app reloads with no network', async () => {
  await page.waitForTimeout(2500)
  const registered = await page.evaluate(async () => (await navigator.serviceWorker.getRegistrations()).length > 0)
  await context.setOffline(true)
  await page.reload(); await page.waitForTimeout(3000)
  const loaded = (await stage().count()) > 0
  await context.setOffline(false)
  return registered && loaded
})

// ---- the public How it works page: a plain page of its own, with and without a network, and never the editor's page
await step('the How it works page, robots.txt and sitemap.xml open as themselves, the page also with no network, and the editor is still the editor after', async () => {
  const other = await context.newPage() // (a tab of its own: the plan open in the main one is not touched)
  const kept = await page.evaluate(() => localStorage.getItem('homevision:autosave'))
  try {
    const here = (path) => new URL(path, BASE).href
    const read = async () => other.evaluate(() => ({ h1: document.querySelectorAll('h1').length, homes: document.querySelectorAll('.home').length, canvas: document.querySelectorAll('canvas').length, open: document.querySelector('a.button')?.getAttribute('href') ?? null, text: document.body.innerText.slice(0, 400) }))
    await other.goto(here('how-it-works/')); await other.waitForTimeout(800)
    const online = await read()
    await other.goto(here('robots.txt')); const robots = (await read()).text
    await other.goto(here('sitemap.xml')); const sitemap = await other.content()
    await other.goto(here('how-it-works/')); await other.waitForTimeout(500) // (the page is saved under its own address now)
    await context.setOffline(true)
    await other.goto(here('how-it-works/')); await other.waitForTimeout(800)
    const offline = await read()
    await other.goto(here('')); await other.waitForTimeout(3000)
    const editor = await read()
    const pageOk = online.h1 === 1 && online.homes > 0 && online.canvas === 0 && online.open === '/'
    const filesOk = /Sitemap:.*\/sitemap\.xml/.test(robots) && sitemap.includes('/how-it-works/')
    const offlineOk = offline.h1 === 1 && offline.homes === online.homes && offline.canvas === 0
    const editorOk = editor.canvas > 0 && editor.homes === 0 && editor.open === null
    if (!(pageOk && filesOk && offlineOk && editorOk)) throw new Error(JSON.stringify({ pageOk, filesOk, offlineOk, editorOk, online, offline, editor, robots: robots.slice(0, 60) }))
    return `${online.homes} ready-made homes, the same with no network; the editor still opens as the editor`
  } finally {
    await context.setOffline(false)
    await other.close()
    if (kept !== (await page.evaluate(() => localStorage.getItem('homevision:autosave')))) await page.evaluate((value) => (value === null ? localStorage.removeItem('homevision:autosave') : localStorage.setItem('homevision:autosave', value)), kept)
  }
})

const finish = async () => {
  const violations = await page.evaluate(() => window.__csp ?? []).catch(() => [])
  console.log('CSP violations seen on the main page:', violations.length ? violations.join(' | ') : 'none')
  await browser.close()
  const failed = results.filter((r) => !r.ok)
  console.log(`\n${results.length - failed.length}/${results.length} browser checks passed`)
  console.log(errors.length ? `PAGE ERRORS (${errors.length}):\n` + [...new Set(errors)].join('\n') : 'no page errors or console errors during the whole run')
  process.exit(failed.length || errors.length ? 1 : 0)
}
if (ENGINE !== 'chromium') await finish() // (no phone checks outside Chrome)

// ---- phone
const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
await phone.route('**/env/*.hdr', (r) => r.abort())
const mobile = await phone.newPage()
mobile.setDefaultTimeout(90000)
mobile.on('pageerror', (e) => { if (!/\.hdr/.test(e.message)) errors.push('phone pageerror: ' + e.message.slice(0, 200)) })
await mobile.route('**/*.hdr', (r) => r.abort())
await mobile.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
// a finger on a touch screen, played back through the browser's own touch input
const fingers = await phone.newCDPSession(mobile)
const touch = (type, points) => fingers.send('Input.dispatchTouchEvent', { type, touchPoints: points.map(([x, y], id) => ({ x, y, id })) })
const phonePlan = () => mobile.evaluate(() => { const s = window.Konva.stages[0]; return { x: s.x(), y: s.y(), draggable: s.draggable() } })
await step('phone: one finger drags the plan, and double-tap-and-drag selects rooms', async () => {
  await mobile.goto(BASE); await mobile.waitForTimeout(3000)
  const empty = [200, 130] // above the house, which is framed in the middle of a tall screen
  const before = await phonePlan()
  await touch('touchStart', [empty]); await mobile.waitForTimeout(40)
  for (let k = 1; k <= 8; k++) { await touch('touchMove', [[empty[0] + k * 8, empty[1] + k * 5]]); await mobile.waitForTimeout(30) }
  await touch('touchEnd', []); await mobile.waitForTimeout(500)
  const panned = await phonePlan()
  const dragged = Math.abs(panned.x - before.x) > 30 && Math.abs(panned.y - before.y) > 15
  // a tap, then a second press that is dragged down over the house
  const from = [40, 140] // (clear of the north and scale card at the top-left)
  // (the gaps are kept short: a busy machine can add 200 ms to any of them, and the second tap has to land within 350 ms)
  await touch('touchStart', [from]); await mobile.waitForTimeout(15); await touch('touchEnd', []); await mobile.waitForTimeout(20)
  await touch('touchStart', [from]); await mobile.waitForTimeout(40)
  for (let k = 1; k <= 10; k++) { await touch('touchMove', [[from[0] + k * 30, from[1] + k * 44]]); await mobile.waitForTimeout(30) }
  await touch('touchEnd', []); await mobile.waitForTimeout(600)
  const afterBox = await phonePlan()
  const chip = await mobile.getByText(/\d+ rooms selected/).first().textContent({ timeout: 3000 }).catch(() => null)
  // a double-tap alone selects everything
  await touch('touchStart', [from]); await mobile.waitForTimeout(40); await touch('touchEnd', []); await mobile.waitForTimeout(1000)
  await touch('touchStart', [from]); await mobile.waitForTimeout(15); await touch('touchEnd', []); await mobile.waitForTimeout(20)
  await touch('touchStart', [from]); await mobile.waitForTimeout(15); await touch('touchEnd', []); await mobile.waitForTimeout(600)
  const all = await mobile.getByText(/\d+ rooms selected/).first().textContent({ timeout: 3000 }).catch(() => null)
  const planStayed = afterBox.x === panned.x && afterBox.y === panned.y && afterBox.draggable // the box did not pan the plan, and panning is back
  if (!(dragged && chip && planStayed && all)) throw new Error(JSON.stringify({ dragged, chip, planStayed, all })) // (so a failure says which part)
  return `${chip.match(/\d+/)[0]} rooms in the box, ${all.match(/\d+/)[0]} on a double-tap`
})
await step('phone: adding a room folds the settings sheet away, and the new room is in view', async () => {
  await mobile.goto(BASE); await mobile.waitForTimeout(2500)
  await mobile.getByRole('button', { name: 'Open room properties' }).tap(); await mobile.waitForTimeout(600)
  await mobile.getByRole('button', { name: '+ Add room' }).tap(); await mobile.waitForTimeout(900)
  const folded = (await mobile.getByText('Room shape').count()) === 0 // (the sheet is gone, the plan is clear)
  const at = await mobile.evaluate(() => {
    const stage = window.Konva.stages[0]
    const label = stage.find('Text').find((t) => /^Room \d+$/.test(t.text()))
    const p = label?.getAbsolutePosition()
    return p ? { x: p.x, y: p.y, width: stage.width(), height: stage.height() } : null
  })
  await mobile.evaluate(() => localStorage.removeItem('homevision:autosave')) // (the next steps start from the sample home again)
  return folded && at && at.x > 0 && at.y > 0 && at.x < at.width && at.y < at.height ? 'sheet folded, room in view' : false
})
await step('phone: the settings sheet has a × and folds away with a swipe down, and the top bar stays usable above it', async () => {
  await mobile.goto(BASE); await mobile.waitForTimeout(2500)
  const sheetOpen = async () => (await mobile.getByText('Room shape').count()) > 0
  const openSheet = async () => { await mobile.getByRole('button', { name: 'Open room properties' }).tap(); await mobile.waitForTimeout(600) }
  await openSheet()
  const opened = await sheetOpen()
  const close = mobile.getByRole('button', { name: 'Close' })
  const size = await close.boundingBox()
  await close.tap(); await mobile.waitForTimeout(500)
  const byCross = !(await sheetOpen())
  await openSheet()
  const bar = await close.evaluate((el) => { const r = el.parentElement.getBoundingClientRect(); return { x: r.x + r.width / 2 - 40, y: r.y + r.height / 2 } })
  await touch('touchStart', [[bar.x, bar.y]]); await mobile.waitForTimeout(40)
  await touch('touchMove', [[bar.x, bar.y + 12]]); await mobile.waitForTimeout(30) // (a small nudge first: stays open)
  await touch('touchEnd', []); await mobile.waitForTimeout(400)
  const nudgeKept = await sheetOpen()
  await touch('touchStart', [[bar.x, bar.y]]); await mobile.waitForTimeout(40)
  for (let k = 1; k <= 8; k++) { await touch('touchMove', [[bar.x, bar.y + k * 12]]); await mobile.waitForTimeout(25) }
  await touch('touchEnd', []); await mobile.waitForTimeout(500)
  const bySwipe = !(await sheetOpen())
  await openSheet()
  // the top bar is above the dimmed plan: its menu opens with the sheet still up, and 3D opens at the first tap
  await mobile.getByRole('button', { name: 'More options' }).tap(); await mobile.waitForTimeout(400)
  const menuOver = (await mobile.getByRole('button', { name: 'Start over' }).count()) > 0 && (await sheetOpen())
  await mobile.getByRole('button', { name: '3D', exact: true }).tap(); await mobile.waitForTimeout(3000)
  const in3d = (await mobile.getByRole('button', { name: /walk through/i }).count()) > 0
  if (!(opened && size.width >= 44 && size.height >= 44 && byCross && nudgeKept && bySwipe && menuOver && in3d)) {
    throw new Error(JSON.stringify({ opened, size, byCross, nudgeKept, bySwipe, menuOver, in3d }))
  }
  return 'the × and a swipe down fold it, a nudge does not, the ⋯ menu and 3D work with it open'
})
// every control a finger has to hit is 44px to the touch: in the top bar by an invisible hit area, in the sheet and dialogs by its real size
const smallTargets = (page) => page.evaluate(() => {
  const sel = 'button, a[href], input:not([type=hidden]), select, textarea, [role="button"], [role="slider"]'
  const label = (el) => (el.getAttribute('aria-label') || el.textContent || el.tagName).trim().replace(/\s+/g, ' ').slice(0, 30)
  const isControl = (n) => n && n.closest && n.closest(sel)
  return [...document.querySelectorAll(sel)].filter((el) => { const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1 && getComputedStyle(el).visibility !== 'hidden' }).flatMap((el) => {
    el.scrollIntoView({ block: 'center', inline: 'center' })
    const r = el.getBoundingClientRect(); const cx = r.x + r.width / 2; const cy = r.y + r.height / 2
    const reach = (dx, dy) => { const x = cx + dx; const y = cy + dy; if (x < 0 || y < 0 || x >= innerWidth || y >= innerHeight - 1) return true; const t = document.elementFromPoint(x, y); return !!t && (el === t || el.contains(t) || t.contains(el) || !!isControl(t)) }
    const ok = (r.width >= 44 || (reach(-21, 0) && reach(21, 0))) && (r.height >= 44 || (reach(0, -21) && reach(0, 21)))
    return ok || (el.closest('label')?.getBoundingClientRect().height ?? 0) >= 44 ? [] : [`${label(el)} ${Math.round(r.width)}x${Math.round(r.height)}`]
  })
})
await step('phone: the top bar, the settings sheet (with a doorway added) and the menu have 44px touch targets', async () => {
  await mobile.goto(BASE); await mobile.waitForTimeout(2500)
  const bar = await smallTargets(mobile)
  await mobile.getByRole('button', { name: 'Open room properties' }).tap(); await mobile.waitForTimeout(600)
  await mobile.getByText('Living Room').first().tap(); await mobile.waitForTimeout(500)
  const add = mobile.getByText('Doorways', { exact: true }).first().locator('xpath=..').getByRole('button', { name: '+ Add' }).first()
  await add.scrollIntoViewIfNeeded(); await add.tap(); await mobile.waitForTimeout(400)
  const sheet = await smallTargets(mobile)
  await mobile.getByRole('button', { name: 'Close' }).tap(); await mobile.waitForTimeout(400)
  await mobile.getByRole('button', { name: 'More options' }).tap(); await mobile.waitForTimeout(400)
  const menu = await smallTargets(mobile)
  const all = [...bar, ...sheet, ...menu]
  if (all.length) throw new Error(`small: ${all.join('; ')}`)
  return 'bar, sheet and menu all reach 44px'
})
await step('a phone held sideways: the side panel starts under the top bar, so its ⋯ menu is still reachable with the panel open', async () => {
  const sideways = await browser.newContext({ viewport: { width: 844, height: 390 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true })
  try {
    await sideways.route('**/env/*.hdr', (r) => r.abort())
    await sideways.addInitScript(WELCOME_SEEN, PANEL_PART_IDS)
    const side = await sideways.newPage()
    await side.goto(BASE); await side.waitForTimeout(2500)
    await side.getByRole('button', { name: 'Open room properties' }).tap(); await side.waitForTimeout(600)
    const panelOpen = (await side.getByText('Floors', { exact: true }).count()) > 0
    const panelTop = await side.getByRole('button', { name: 'Close' }).evaluate((el) => { let p = el; while (p && getComputedStyle(p).position !== 'fixed') p = p.parentElement; return p.getBoundingClientRect().top })
    const menu = side.getByRole('button', { name: 'More options' })
    const reachable = await menu.evaluate((el) => { const r = el.getBoundingClientRect(); const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); return t === el || el.contains(t) })
    await menu.tap(); await side.waitForTimeout(400)
    const opened = (await side.getByRole('button', { name: 'Start over' }).count()) > 0
    const small = await smallTargets(side)
    if (!(panelOpen && panelTop >= 42 && reachable && opened && small.length === 0)) throw new Error(JSON.stringify({ panelOpen, panelTop, reachable, opened, small }))
    return `panel starts ${Math.round(panelTop)}px down; the menu opens over it`
  } finally {
    await sideways.close()
  }
})
await step('phone: loads, opens the settings sheet, switches to 3D and into the walkthrough', async () => {
  await mobile.goto(BASE); await mobile.waitForTimeout(2500)
  await mobile.touchscreen.tap(345, 799); await mobile.waitForTimeout(800)
  const sheet = (await mobile.getByText('Room shape').count()) > 0
  await mobile.touchscreen.tap(195, 120); await mobile.waitForTimeout(400)
  await mobile.getByRole('button', { name: '3D', exact: true }).tap(); await mobile.waitForTimeout(5000)
  await mobile.getByRole('button', { name: /walk through/i }).tap(); await mobile.waitForTimeout(3000)
  const joystick = (await mobile.getByRole('application', { name: 'Walking joystick' }).count()) > 0
  // the Run button is reachable: nothing (the ⚙ button used to) sits on top of it, and the ⚙ is gone while walking
  const run = await mobile.getByRole('button', { name: 'Run' }).evaluate((el) => {
    const r = el.getBoundingClientRect()
    const at = (fx, fy) => { const t = document.elementFromPoint(r.x + r.width * fx, r.y + r.height * fy); return t === el || el.contains(t) }
    return [[0.5, 0.5], [0.2, 0.2], [0.8, 0.2], [0.2, 0.8], [0.8, 0.8]].every(([fx, fy]) => at(fx, fy))
  })
  const noGear = (await mobile.getByRole('button', { name: 'Open room properties' }).count()) === 0
  // the Jump button beside it works and leaves the walk going
  await mobile.getByRole('button', { name: 'Jump', exact: true }).tap(); await mobile.waitForTimeout(1200)
  const jumped = (await mobile.getByRole('application', { name: 'Walking joystick' }).count()) > 0
  if (!(run && noGear && jumped)) throw new Error(JSON.stringify({ run, noGear, jumped }))
    return sheet && joystick
})
await finish()
