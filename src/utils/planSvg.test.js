// @vitest-environment jsdom
import { describe, expect, it } from 'vitest'
import { CM_PER_PX, PAPER_SCALES, paperScale, planSvg, planSvgName } from './planSvg'
import { DISCLAIMER } from '../constants/disclaimer'
import { SCALE } from '../constants/floorPlan'

const room = (extra) => ({ id: 1, name: 'Hall', x: 0, y: 0, width: 4, height: 3, shape: 'rect', ...extra })
const colors = { text: '#111111', muted: '#777777', background: '#fafafa' }
const make = (extra = {}) => planSvg({ rooms: [room()], shapes: ['<rect width="80" height="60" fill="#ccc"/>'], unit: 'm', north: null, title: 'My floor plan', colors, ...extra })
const parse = (svg) => new DOMParser().parseFromString(svg, 'image/svg+xml')

describe('paperScale', () => {
  it('is the smallest round 1:N at which the plan fits an A4 sheet on its side, with room for the key under it', () => {
    expect(paperScale(10, 5)).toBe(50)
    expect(paperScale(17, 15)).toBe(100) // 170 mm wide, 150 mm tall and 32 mm of key
    expect(paperScale(17, 16)).toBe(200) // the key no longer fits under a 160 mm plan
    expect(paperScale(37, 27)).toBe(200)
    expect(PAPER_SCALES).toEqual([...PAPER_SCALES].sort((a, b) => a - b))
  })

  it('uses the smallest scale there is for a plan nothing would fit', () => {
    expect(paperScale(100000, 100000)).toBe(PAPER_SCALES[PAPER_SCALES.length - 1])
  })
})

describe('planSvg', () => {
  it('makes well-formed SVG', () => {
    const doc = parse(make().svg)
    expect(doc.querySelector('parsererror')).toBeNull()
    expect(doc.documentElement.tagName).toBe('svg')
    expect(doc.documentElement.namespaceURI).toBe('http://www.w3.org/2000/svg')
  })

  it('counts in centimetres and is as big on paper as 1:N says', () => {
    const { svg, scale, widthMm, heightMm } = make()
    const root = parse(svg).documentElement
    const [, , viewWidth, viewHeight] = root.getAttribute('viewBox').split(' ').map(Number)
    expect(root.getAttribute('data-scale')).toBe(`1:${scale}`)
    expect(root.getAttribute('data-user-unit')).toBe('centimetre')
    expect(root.getAttribute('width')).toBe(`${Math.round(widthMm * 10) / 10}mm`)
    expect(root.getAttribute('height')).toBe(`${Math.round(heightMm * 10) / 10}mm`)
    // a centimetre of the file is 10 / N mm on paper, so the same size in the viewBox as on the sheet
    expect(widthMm).toBeCloseTo((viewWidth * 10) / scale, 0)
    expect(heightMm).toBeCloseTo((viewHeight * 10) / scale, 0)
    expect(CM_PER_PX).toBe(100 / SCALE)
  })

  it('draws the plan 1:100 where it fits: a 4 m room is 40 mm', () => {
    const { svg, scale } = make()
    expect(scale).toBe(100)
    // the plan group is scaled px -> cm, and a 4 m room is 400 cm
    const transform = parse(svg).querySelector('#plan').parentElement.getAttribute('transform')
    expect(transform).toMatch(new RegExp(`^scale\\(${CM_PER_PX}\\)`))
    expect(80 * CM_PER_PX).toBe(400)
  })

  it('puts the plan, the writing on it and the key in their own groups, with the shapes it was given', () => {
    const doc = parse(make().svg)
    expect(doc.querySelectorAll('#plan > rect')).toHaveLength(1)
    expect(doc.querySelector('#annotations')).not.toBeNull()
    expect(doc.querySelector('#key')).not.toBeNull()
  })

  it('writes each room’s name, its size and its area, and the house’s two overall sizes', () => {
    const { svg } = make({ rooms: [room({ name: 'Hall' }), room({ id: 2, name: 'Kitchen', x: 4, width: 3 })] })
    const words = [...parse(svg).querySelectorAll('#annotations text')].map((t) => t.textContent)
    expect(words).toEqual(expect.arrayContaining(['Hall', 'Kitchen', '4.0m × 3.0m', '3.0m × 3.0m', '12.0 m²', '9.0 m²']))
    expect(words).toContain('7.0m') // the whole width
    expect(words).toContain('3.0m') // the whole depth
  })

  it('writes sizes in the unit the plan is shown in, and says so', () => {
    const { svg } = make({ unit: 'ft' })
    const root = parse(svg).documentElement
    expect(root.getAttribute('data-shown-in')).toBe('ft')
    expect(parse(svg).querySelector('#plan-desc').textContent).toMatch(/Sizes on the drawing are shown in feet\./)
    expect([...parse(svg).querySelectorAll('#annotations text')].some((t) => /ft/.test(t.textContent))).toBe(true)
  })

  it('has a scale bar with its length written on it and in its data', () => {
    const doc = parse(make().svg)
    const bar = doc.querySelector('#scale-bar')
    expect(bar).not.toBeNull()
    expect(bar.getAttribute('data-length')).toMatch(/^\d+(\.\d+)? m$/)
    expect([...doc.querySelectorAll('#key text')].map((t) => t.textContent)).toContain(bar.getAttribute('data-length'))
  })

  it('says which scale the drawing is at, right under the bar', () => {
    const { svg, scale } = make()
    expect([...parse(svg).querySelectorAll('#key text')].map((t) => t.textContent)).toContain(`Scale 1:${scale} at this file’s own size`)
  })

  it('has the title and the small print, wrapped to fit', () => {
    const texts = [...parse(make().svg).querySelectorAll('#key text')].map((t) => t.textContent)
    expect(texts).toContain('My floor plan')
    expect(texts.filter((t) => DISCLAIMER.includes(t.trim()) || t.trim().length > 20).join(' ').replace(/\s+/g, ' ')).toContain(DISCLAIMER.slice(0, 30))
  })

  it('shows north only when it was set, with the angle in its data', () => {
    expect(parse(make().svg).querySelector('#north')).toBeNull()
    const doc = parse(make({ north: 40 }).svg)
    const compass = doc.querySelector('#north')
    expect(compass.getAttribute('data-north-degrees')).toBe('40')
    expect(compass.querySelector('polygon').getAttribute('transform')).toContain('rotate(40)')
    expect([...compass.querySelectorAll('text')].map((t) => t.textContent)).toEqual(['N'])
    expect(doc.querySelector('#plan-desc').textContent).toContain('40° — north points roughly to the top right')
  })

  it('says in its description what the units are, what scale it is and that it is not a construction drawing', () => {
    const description = parse(make().svg).querySelector('#plan-desc').textContent
    expect(description).toMatch(/drawn at 1:100/)
    expect(description).toMatch(/1 m of the real plan is 10 mm/)
    expect(description).toMatch(/One unit in this file is one centimetre/)
    expect(description).toContain('Which way is north was not set.')
    expect(description).toContain(DISCLAIMER)
  })

  it('is safe when a name has characters that mean something in XML', () => {
    const { svg } = make({ rooms: [room({ name: 'Tom & <Jerry> "den"' })], title: 'Tom & Jerry’s <plan>' })
    const doc = parse(svg)
    expect(doc.querySelector('parsererror')).toBeNull()
    expect(doc.querySelector('#plan-title').textContent).toBe('Tom & Jerry’s <plan>')
    expect([...doc.querySelectorAll('#annotations text')].map((t) => t.textContent)).toContain('Tom & <Jerry> "den"')
  })

  it('goes to a smaller scale for a bigger house', () => {
    const big = make({ rooms: [room({ width: 30, height: 20 })] })
    expect(big.scale).toBe(200)
    expect(parse(big.svg).documentElement.getAttribute('data-scale')).toBe('1:200')
    expect(big.widthMm).toBeLessThanOrEqual(277)
    expect(big.heightMm).toBeLessThanOrEqual(190)
  })

  it('fits the page at 1:100 for the usual house', () => {
    const { widthMm, heightMm } = make({ rooms: [room({ width: 12, height: 9 })] })
    expect(widthMm).toBeLessThanOrEqual(277)
    expect(heightMm).toBeLessThanOrEqual(190)
  })
})

describe('the plot in the drawing', () => {
  const plot = { x: -2, y: -1.5, width: 9.144, height: 6 } // a 30 ft wide plot, round the 4 x 3 m room
  const unitsOf = (viewBox) => viewBox.split(' ').map(Number)

  it('has no plot layer, and is the same drawing as before, when there is no plot', () => {
    const doc = parse(make().svg)
    expect(doc.querySelector('#plot')).toBeNull()
    expect(make({ plot: null }).svg).toBe(make().svg)
    expect(make().svg).not.toMatch(/plot/i)
  })

  it('draws the plot as its own layer under the plan: a dashed line, a tint and its size', () => {
    const doc = parse(make({ plot, unit: 'ft' }).svg)
    expect(doc.querySelector('parsererror')).toBeNull()
    const layer = doc.querySelector('#plot')
    expect(layer).not.toBeNull()
    expect(layer.getAttribute('data-plot-metres')).toBe('-2,-1.5,9.144,6')
    expect(layer.getAttribute('data-plot-area-m2')).toBe('54.86')
    const outline = [...layer.querySelectorAll('rect')].find((r) => r.getAttribute('stroke-dasharray'))
    expect(outline.getAttribute('width')).toBe(String(9.144 * SCALE))
    expect(outline.getAttribute('height')).toBe(String(6 * SCALE))
    expect(outline.getAttribute('fill')).toBe('none')
    expect([...layer.querySelectorAll('text')].map((t) => t.textContent)).toEqual(['Plot 30 × 19.7 ft'])
    // it is drawn before the rooms, so the rooms are on top of its tint
    const order = [...doc.documentElement.querySelectorAll('#plot, #plan')].map((n) => n.id)
    expect(order).toEqual(['plot', 'plan'])
  })

  it('writes its size in the unit the plan is shown in', () => {
    expect([...parse(make({ plot, unit: 'm' }).svg).querySelectorAll('#plot text')].map((t) => t.textContent)).toEqual(['Plot 9.1 × 6 m'])
  })

  it('frames the plot too, even where it reaches past the rooms, and still fits the page', () => {
    const plain = make()
    const withPlot = make({ plot: { x: -10, y: -10, width: 40, height: 30 } })
    const [, , plainWidth] = unitsOf(parse(plain.svg).documentElement.getAttribute('viewBox'))
    const [, , bigWidth] = unitsOf(parse(withPlot.svg).documentElement.getAttribute('viewBox'))
    expect(bigWidth).toBeGreaterThan(plainWidth)
    expect(withPlot.widthMm).toBeLessThanOrEqual(277)
    expect(withPlot.heightMm).toBeLessThanOrEqual(190)
    expect(withPlot.scale).toBeGreaterThan(plain.scale)
  })

  it('says in the description what the dashed line is', () => {
    expect(parse(make({ plot, unit: 'ft' }).svg).querySelector('#plan-desc').textContent).toMatch(/dashed green line \(layer "plot"\) is the plot: 30 × 19.7 ft/)
  })

  it('is drawn in the light colours on a dark page too', () => {
    const light = parse(make({ plot }).svg).querySelector('#plot rect[stroke-dasharray]').getAttribute('stroke')
    const dark = parse(make({ plot, darkMode: true }).svg).querySelector('#plot rect[stroke-dasharray]').getAttribute('stroke')
    expect(light).not.toBe(dark)
  })
})

describe('planSvgName', () => {
  it('turns a name into a file name', () => {
    expect(planSvgName('My floor plan')).toBe('my-floor-plan.svg')
    expect(planSvgName('Mum & Dad’s flat!!')).toBe('mum-dad-s-flat.svg')
    expect(planSvgName('  --Beach house--  ')).toBe('beach-house.svg')
  })

  it('has a name when the name has nothing to make one of', () => {
    expect(planSvgName('')).toBe('floor-plan.svg')
    expect(planSvgName('###')).toBe('floor-plan.svg')
    expect(planSvgName(null)).toBe('floor-plan.svg')
    expect(planSvgName(undefined)).toBe('floor-plan.svg')
  })

  it('keeps a long name to a sensible length', () => {
    expect(planSvgName('a'.repeat(200)).length).toBeLessThanOrEqual(64)
  })
})
