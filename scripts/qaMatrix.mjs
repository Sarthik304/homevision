// The responsive QA matrix: opens the app in a real Chrome at the sizes people use, takes a screenshot of each key screen, runs a
// few automatic checks on it, and writes the pictures and a contact sheet (index.html) to a folder outside the project.
//
//   npm run build && npm run preview          (in one terminal: the app on http://localhost:4173/)
//   npm run qa                                (in another: every size, every screen, light)
//   npm run qa -- ~/qa/release-1.4 --sizes 390x844,844x390 --screens plan,share --themes light,dark
//   npm run qa -- --url https://homevision-beta.vercel.app/
//
// Options: a folder to write to (default: a new folder under the system temp folder, never inside the project), --url, --sizes,
// --screens, --themes (light, dark: dark skips 3D, which is slow without a graphics card), --wait3d (milliseconds to let 3D draw),
// --scale (device pixel ratio, 1 or 2), --help. Exits 1 if any automatic check fails.
//
// It checks what a program can: no sideways scroll, nothing wider than the screen, every control answers to a tap where it is
// drawn (nothing sits on top of it), and no errors in the page. It cannot see notches, on-screen keyboards, thumbs, real touch or a
// real graphics card: see docs/QA-CHECKLIST.md for what a person must look at on a real phone and tablet.
import { mkdirSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, relative, resolve } from 'node:path'
import { fileURLToPath, pathToFileURL } from 'node:url'

// the sizes, as asked for: desktop, laptop, tablets, phones upright and phones on their side (touch from the tablets down)
export const SIZES = [
  { name: '1920x1080', width: 1920, height: 1080, touch: false, label: 'Desktop' },
  { name: '1366x768', width: 1366, height: 768, touch: false, label: 'Small laptop' },
  { name: '1024x768', width: 1024, height: 768, touch: true, label: 'Tablet, held wide' },
  { name: '820x1180', width: 820, height: 1180, touch: true, label: 'Tablet, held upright' },
  { name: '390x844', width: 390, height: 844, touch: true, label: 'Phone, upright' },
  { name: '320x568', width: 320, height: 568, touch: true, label: 'Small phone, upright' },
  { name: '844x390', width: 844, height: 390, touch: true, label: 'Phone, sideways' },
  { name: '932x430', width: 932, height: 430, touch: true, label: 'Large phone, sideways' },
  { name: '667x375', width: 667, height: 375, touch: true, label: 'Small phone, sideways' },
]

export const SCREEN_KEYS = ['plan', 'room', '3d', 'walk', 'share', 'help', 'signin', 'how']
const SLOW_SCREENS = new Set(['3d', 'walk'])

export function parseArgs(argv, env = {}) {
  const options = { out: null, url: env.QA_URL ?? 'http://localhost:4173/', sizes: SIZES.map((s) => s.name), screens: [...SCREEN_KEYS], themes: ['light'], wait3d: 6000, scale: 1, help: false }
  const list = (value) => String(value).split(',').map((part) => part.trim()).filter(Boolean)
  for (let i = 0; i < argv.length; i++) {
    const arg = argv[i]
    const value = () => {
      if (i + 1 >= argv.length) throw new Error(`${arg} needs a value`)
      return argv[++i]
    }
    if (arg === '--help' || arg === '-h') options.help = true
    else if (arg === '--url') options.url = value()
    else if (arg === '--sizes') options.sizes = list(value())
    else if (arg === '--screens') options.screens = list(value())
    else if (arg === '--themes') options.themes = list(value())
    else if (arg === '--wait3d') options.wait3d = Number(value())
    else if (arg === '--scale') options.scale = Number(value())
    else if (arg.startsWith('--')) throw new Error(`Unknown option ${arg}`)
    else if (options.out === null) options.out = arg
    else throw new Error(`Only one folder can be given (got ${options.out} and ${arg})`)
  }
  options.sizes.forEach((name) => {
    if (!SIZES.some((size) => size.name === name)) throw new Error(`Unknown size ${name}. Sizes: ${SIZES.map((s) => s.name).join(', ')}`)
  })
  options.screens.forEach((key) => {
    if (!SCREEN_KEYS.includes(key)) throw new Error(`Unknown screen ${key}. Screens: ${SCREEN_KEYS.join(', ')}`)
  })
  options.themes.forEach((theme) => {
    if (theme !== 'light' && theme !== 'dark') throw new Error(`Unknown theme ${theme}. Themes: light, dark`)
  })
  if (!(options.wait3d >= 0)) throw new Error('--wait3d must be a number of milliseconds')
  if (options.scale !== 1 && options.scale !== 2) throw new Error('--scale must be 1 or 2')
  return options
}

const escapeHtml = (text) => String(text).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

// one line per screenshot: what the checks found, in words
export function summarise(checks) {
  if (!checks) return 'no checks'
  const parts = [
    checks.overflowX ? 'sideways scroll' : 'no sideways scroll',
    `${checks.tooWide.length} wider than the screen`,
    `${checks.covered.length} covered control${checks.covered.length === 1 ? '' : 's'}`,
    `${checks.errors.length} page error${checks.errors.length === 1 ? '' : 's'}`,
  ]
  if (checks.behindPanel?.length) parts.push(`${checks.behindPanel.length} behind the open panel (a note)`)
  return parts.join(', ')
}

export const passed = (result) => Boolean(result.checks) && !result.error && !result.checks.overflowX && result.checks.tooWide.length === 0 && result.checks.covered.length === 0 && result.checks.errors.length === 0

// the contact sheet: a table of pass/fail (screens down, sizes across), then every picture under its size
export function renderContactSheet(results, { url, generated }) {
  const sizeNames = [...new Set(results.map((r) => r.size))]
  const screens = [...new Set(results.map((r) => r.screen))]
  const themes = [...new Set(results.map((r) => r.theme))]
  const failed = results.filter((r) => !passed(r))
  const find = (theme, size, screen) => results.find((r) => r.theme === theme && r.size === size && r.screen === screen)
  const table = (theme) => `<table>
    <thead><tr><th scope="col">${escapeHtml(theme)}</th>${sizeNames.map((s) => `<th scope="col">${escapeHtml(s)}</th>`).join('')}</tr></thead>
    <tbody>${screens
      .map((screen) => `<tr><th scope="row">${escapeHtml(screen)}</th>${sizeNames
        .map((size) => {
          const r = find(theme, size, screen)
          return r ? `<td class="${passed(r) ? 'ok' : 'bad'}"><a href="#${escapeHtml(r.id)}">${passed(r) ? 'pass' : 'FAIL'}</a></td>` : '<td>-</td>'
        })
        .join('')}</tr>`)
      .join('')}</tbody>
  </table>`
  const figure = (r) => `<figure id="${escapeHtml(r.id)}" class="${passed(r) ? 'ok' : 'bad'}">
    ${r.file ? `<a href="${escapeHtml(r.file)}"><img loading="lazy" src="${escapeHtml(r.file)}" alt="${escapeHtml(`${r.label} at ${r.size}, ${r.theme}`)}"></a>` : '<p>No picture was taken.</p>'}
    <figcaption><strong>${escapeHtml(r.label)}</strong> <span class="badge">${passed(r) ? 'pass' : 'FAIL'}</span><br>${escapeHtml(summarise(r.checks))}${r.checks?.smallTargets ? `<br>${r.checks.smallTargets} control${r.checks.smallTargets === 1 ? '' : 's'} under 44 px (a note, not a failure)` : ''}${r.error ? `<br>Problem: ${escapeHtml(r.error)}` : ''}
      ${r.checks && (r.checks.tooWide.length || r.checks.covered.length || r.checks.errors.length || r.checks.behindPanel?.length) ? `<details><summary>What was found</summary><ul>${[...r.checks.tooWide.map((t) => `Wider than the screen: ${t}`), ...r.checks.covered.map((t) => `Covered: ${t}`), ...(r.checks.behindPanel ?? []).map((t) => `Behind the open panel (a note): ${t}`), ...r.checks.errors.map((t) => `Error: ${t}`)].map((t) => `<li>${escapeHtml(t)}</li>`).join('')}</ul></details>` : ''}
    </figcaption>
  </figure>`
  const sections = themes
    .flatMap((theme) => sizeNames.map((size) => ({ theme, size })))
    .map(({ theme, size }) => {
      const rows = results.filter((r) => r.theme === theme && r.size === size)
      if (!rows.length) return ''
      return `<section><h2>${escapeHtml(size)} (${escapeHtml(rows[0].sizeLabel)}), ${escapeHtml(theme)}</h2><div class="grid">${rows.map(figure).join('')}</div></section>`
    })
    .join('\n')
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1">
<title>HomeVision QA matrix</title>
<style>
  body { font: 14px/1.4 system-ui, sans-serif; margin: 16px; color: #111; }
  table { border-collapse: collapse; margin: 8px 0 24px; }
  th, td { border: 1px solid #ccc; padding: 4px 8px; text-align: center; }
  td.ok { background: #e6f4ea; } td.bad { background: #fde7e9; font-weight: 700; }
  .grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(240px, 1fr)); gap: 12px; align-items: start; }
  figure { margin: 0; border: 1px solid #ccc; padding: 8px; } figure.bad { border-color: #dc0650; border-width: 2px; }
  img { max-width: 100%; height: auto; display: block; border: 1px solid #ddd; }
  figcaption { margin-top: 6px; font-size: 12px; } .badge { padding: 0 6px; border-radius: 8px; background: #eee; }
  .bad .badge { background: #dc0650; color: #fff; }
</style></head><body>
<h1>HomeVision QA matrix</h1>
<p>${escapeHtml(url)} &middot; ${escapeHtml(generated)} &middot; ${results.length} screenshots, ${failed.length} failed</p>
<p><strong>These are screenshots from a desktop browser. They do not replace testing on a real phone and a real tablet</strong> (notches, keyboards, thumbs and real touch cannot be seen here): see docs/QA-CHECKLIST.md.</p>
${themes.map(table).join('\n')}
${sections}
</body></html>
`
}

// ---- everything below runs in a browser

// what the page can tell us about itself: runs inside the page, so it must not use anything from this file
function pageChecks() {
  const vw = document.documentElement.clientWidth
  const vh = innerHeight
  const out = { vw, vh, overflowX: false, tooWide: [], covered: [], behindPanel: [], smallTargets: 0 }
  const scroller = document.scrollingElement || document.documentElement
  out.overflowX = scroller.scrollWidth > vw + 1 || document.body.scrollWidth > vw + 1
  const shown = (el) => {
    const s = getComputedStyle(el)
    if (s.visibility === 'hidden' || s.display === 'none' || Number(s.opacity) === 0) return false
    const r = el.getBoundingClientRect()
    return r.width > 0 && r.height > 0
  }
  const nameOf = (el) => {
    const text = (el.getAttribute('aria-label') || el.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 40)
    return `${el.tagName.toLowerCase()}${el.id ? '#' + el.id : ''}${text ? ` "${text}"` : ''}`
  }
  const clips = (el) => {
    const boxes = []
    for (let p = el.parentElement; p && p !== document.documentElement; p = p.parentElement) {
      const s = getComputedStyle(p)
      if (/(auto|scroll|hidden|clip)/.test(`${s.overflowX} ${s.overflowY}`)) boxes.push(p.getBoundingClientRect())
    }
    return boxes
  }
  const bigFixed = (node) => {
    for (let p = node; p && p !== document.body; p = p.parentElement) {
      if (getComputedStyle(p).position === 'fixed') {
        const b = p.getBoundingClientRect()
        if (b.width * b.height >= 0.25 * vw * vh) return true
      }
    }
    return false
  }
  // the part of an element a finger could actually reach: on the screen and inside every box that clips it
  const reachable = (el) => {
    let { left, top, right, bottom } = el.getBoundingClientRect()
    left = Math.max(left, 0)
    top = Math.max(top, 0)
    right = Math.min(right, vw)
    bottom = Math.min(bottom, vh)
    for (const box of clips(el)) {
      left = Math.max(left, box.left)
      top = Math.max(top, box.top)
      right = Math.min(right, box.right)
      bottom = Math.min(bottom, box.bottom)
    }
    return right - left >= 4 && bottom - top >= 4 ? { left, top, right, bottom } : null
  }
  for (const el of document.body.querySelectorAll('*')) {
    if (el.closest('svg') && el.tagName.toLowerCase() !== 'svg') continue
    if (!shown(el)) continue
    const r = el.getBoundingClientRect()
    if (r.width > vw + 1 && !clips(el).some((box) => box.width <= vw + 1)) out.tooWide.push(`${nameOf(el)} is ${Math.round(r.width)} px wide on a ${vw} px screen`)
  }
  // with a dialog open, only the dialog's own controls can be reached: the page behind is meant to be covered
  const dialogs = [...document.querySelectorAll('[role="dialog"], [aria-modal="true"]')].filter(shown)
  const scope = dialogs.length ? dialogs[dialogs.length - 1] : document.body
  const controls = scope.querySelectorAll('button, a[href], input:not([type="hidden"]), select, textarea, summary, [role="button"], [role="slider"]')
  const coarse = matchMedia('(pointer: coarse)').matches
  for (const el of controls) {
    if (!shown(el) || el.closest('[aria-hidden="true"], [inert], [hidden]') || getComputedStyle(el).pointerEvents === 'none') continue
    const box = reachable(el)
    if (!box) continue
    if (coarse && (el.getBoundingClientRect().width < 43.5 || el.getBoundingClientRect().height < 43.5)) out.smallTargets++
    const top = document.elementFromPoint((box.left + box.right) / 2, (box.top + box.bottom) / 2)
    const fine = top && (el === top || el.contains(top) || (top.closest('label') && top.closest('label').contains(el)))
    if (!fine) {
      // a control behind an open side panel or sheet (a big fixed box: one that can be closed) is a note, anything else on top of it a failure
      const line = `${nameOf(el)} is under ${top ? nameOf(top) : 'nothing'}`
      ;(top && bigFixed(top) && !bigFixed(el) ? out.behindPanel : out.covered).push(line)
    }
  }
  out.tooWide = out.tooWide.slice(0, 8)
  out.covered = out.covered.slice(0, 8)
  out.behindPanel = out.behindPanel.slice(0, 8)
  return out
}

export async function run(options) {
  const { chromium } = await import('playwright-core')
  const out = resolve(options.out ?? join(tmpdir(), 'homevision-qa', new Date().toISOString().replace(/[:.]/g, '-')))
  const repo = fileURLToPath(new URL('..', import.meta.url))
  if (!relative(repo, out).startsWith('..')) console.warn(`Warning: ${out} is inside the project: do not commit the screenshots.`)
  mkdirSync(out, { recursive: true })
  const base = options.url.endsWith('/') ? options.url : `${options.url}/`
  const browser = await chromium.launch({ channel: 'chrome', headless: true, args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] })
  const results = []

  for (const theme of options.themes) {
    for (const sizeName of options.sizes) {
      const size = SIZES.find((s) => s.name === sizeName)
      const screens = options.screens.filter((key) => !(theme === 'dark' && SLOW_SCREENS.has(key)))
      if (!screens.length) continue
      const context = await browser.newContext({
        viewport: { width: size.width, height: size.height },
        deviceScaleFactor: options.scale,
        isMobile: size.touch,
        hasTouch: size.touch,
        colorScheme: theme,
        serviceWorkers: 'block', // (an earlier visit's saved copy must not stand in for the build being tested)
      })
      await context.route('**/*.hdr', (route) => route.abort()) // (the 3D lighting file: not needed for what is checked, and slow without a graphics card)
      await context.addInitScript(() => localStorage.setItem('homevision:welcome-dismissed', '1'))
      const page = await context.newPage()
      page.setDefaultTimeout(30000)
      let errors = []
      page.on('pageerror', (e) => {
        if (!/\.hdr/.test(e.message)) errors.push(`pageerror: ${e.message.slice(0, 160)}`) // (the lighting file is blocked on purpose)
      })
      page.on('console', (m) => {
        if (m.type() === 'error' && !/Failed to load resource|net::ERR|\.hdr|favicon/i.test(m.text())) errors.push(`console: ${m.text().slice(0, 160)}`)
      })

      const state = { loaded: false, in3d: false }
      const activate = (locator) => (size.touch ? locator.tap() : locator.click())
      const fresh = async (path = '') => {
        await page.goto(new URL(path, base).href, { waitUntil: 'load' })
        if (!path) await page.locator('canvas').first().waitFor()
        await page.waitForTimeout(1500)
        state.loaded = !path
        state.in3d = false
      }
      // a button of the top bar: on a phone or a small laptop it lives in the ⋯ menu
      const press = async (name, exact = false) => {
        const find = () => page.getByRole('button', { name, exact }).filter({ visible: true }).first()
        if (!(await find().isVisible().catch(() => false))) {
          await activate(page.getByRole('button', { name: 'More options' }))
          await page.waitForTimeout(300)
        }
        await activate(find())
      }
      const ensure3d = async () => {
        if (state.in3d) return
        if (!state.loaded) await fresh()
        await press(/^3D( View)?$/)
        await page.waitForTimeout(options.wait3d)
        state.in3d = true
      }
      const screenSteps = {
        plan: async () => fresh(),
        room: async () => {
          await fresh()
          const properties = page.getByRole('button', { name: 'Open room properties' })
          if (await properties.isVisible().catch(() => false)) {
            await activate(properties)
            await page.waitForTimeout(600)
          }
          await activate(page.getByText('Living Room').first())
          await page.waitForTimeout(700)
        },
        '3d': async () => {
          await fresh()
          await ensure3d()
        },
        walk: async () => {
          await ensure3d()
          await activate(page.getByRole('button', { name: /walk through/i }).filter({ visible: true }).first())
          await page.waitForTimeout(2500)
        },
        share: async () => {
          await fresh()
          await press('Share', true)
          await page.getByRole('dialog').first().waitFor()
          await page.waitForTimeout(600)
        },
        help: async () => {
          await fresh()
          // in the ⋯ menu on a phone or a small laptop, under More tips below the plan on a big screen
          const help = page.getByRole('button', { name: /^Help/ }).filter({ visible: true }).first()
          if (!(await help.isVisible().catch(() => false))) {
            const menu = page.getByRole('button', { name: 'More options' })
            if (await menu.isVisible().catch(() => false)) await activate(menu)
            else await activate(page.getByRole('button', { name: 'More tips' }))
            await page.waitForTimeout(300)
          }
          await activate(help)
          await page.getByRole('dialog', { name: 'Help' }).waitFor()
          await page.waitForTimeout(600)
        },
        signin: async () => {
          await fresh()
          await press('Sign in')
          await page.getByRole('dialog').first().waitFor()
          await page.waitForTimeout(600)
        },
        how: async () => fresh('how-it-works/'),
      }

      if (theme === 'dark') {
        try {
          await fresh()
          await press(/^Lighting/)
          await activate(page.getByRole('button', { name: 'Dark mode' }))
          await page.keyboard.press('Escape')
          await page.waitForTimeout(800)
        } catch (e) {
          console.warn(`  could not switch the app to dark mode at ${size.name}: ${String(e.message).split('\n')[0]}`)
        }
      }

      let order = 0
      for (const key of screens) {
        order++
        errors = []
        const id = `${theme}-${size.name}-${key}`
        const result = { id, theme, size: size.name, sizeLabel: size.label, screen: key, label: key, file: null, checks: null, error: null }
        try {
          await screenSteps[key]()
        } catch (e) {
          result.error = `could not reach this screen: ${String(e.message).split('\n')[0].slice(0, 160)}`
        }
        try {
          const folder = join(out, theme, size.name)
          mkdirSync(folder, { recursive: true })
          const file = `${theme}/${size.name}/${String(order).padStart(2, '0')}-${key}.png`
          await page.screenshot({ path: join(out, file) })
          result.file = file
          result.checks = { ...(await page.evaluate(pageChecks)), errors: [...errors] }
          if (theme === 'dark' && key !== 'how') {
            const dark = await page.evaluate(() => getComputedStyle(document.body).backgroundColor !== 'rgb(255, 255, 255)')
            if (!dark) result.error = result.error ?? 'the app did not switch to dark mode'
          }
        } catch (e) {
          result.error = result.error ?? `the checks did not run: ${String(e.message).split('\n')[0].slice(0, 160)}`
        }
        results.push(result)
        console.log(`${passed(result) ? 'PASS' : 'FAIL'}  ${size.name.padEnd(9)} ${theme.padEnd(5)} ${key.padEnd(7)} ${result.checks ? summarise(result.checks) : ''}${result.error ? `  [${result.error}]` : ''}`)
        if (result.checks) [...result.checks.tooWide, ...result.checks.covered, ...result.checks.errors].forEach((line) => console.log(`        ${line}`))
      }
      await context.close()
    }
  }
  await browser.close()

  const generated = new Date().toISOString()
  writeFileSync(join(out, 'index.html'), renderContactSheet(results, { url: base, generated }))
  writeFileSync(join(out, 'results.json'), JSON.stringify({ url: base, generated, results }, null, 2))
  const failed = results.filter((r) => !passed(r))
  console.log(`\n${results.length} screenshots, ${failed.length} failed. Open ${join(out, 'index.html')}`)
  console.log('These are desktop-browser screenshots: they do not replace testing on a real phone and tablet (docs/QA-CHECKLIST.md).')
  return failed.length === 0
}

if (process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href) {
  try {
    const options = parseArgs(process.argv.slice(2), process.env)
    if (options.help) {
      console.log(readUsage())
    } else {
      process.exit((await run(options)) ? 0 : 1)
    }
  } catch (e) {
    console.error(e.message)
    process.exit(2)
  }
}

function readUsage() {
  return `Usage: npm run qa -- [folder] [--url URL] [--sizes ${SIZES.map((s) => s.name).join(',')}] [--screens ${SCREEN_KEYS.join(',')}] [--themes light,dark] [--wait3d ms] [--scale 1|2]`
}
