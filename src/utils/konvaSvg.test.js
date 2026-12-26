import { describe, expect, it } from 'vitest'
import { FURNITURE_LABEL, escapeXml, konvaToSvg } from './konvaSvg'

// plain stand-ins for Konva nodes: only what konvaSvg asks a node about
const identity = [1, 0, 0, 1, 0, 0]
const shape = (className, attrs = {}, matrix = identity) => ({
  attrs,
  getClassName: () => className,
  getAbsoluteTransform: () => ({ getMatrix: () => matrix }),
  getAbsoluteOpacity: () => attrs.opacity ?? 1,
  isVisible: () => attrs.visible !== false,
})
const group = (children, attrs = {}) => ({ ...shape('Group', attrs), getChildren: () => children })
const layer = (children) => ({ ...shape('Layer'), getChildren: () => children })

describe('konvaToSvg', () => {
  it('draws a rectangle with its size, paint and where it sits', () => {
    const [rect] = konvaToSvg(layer([shape('Rect', { width: 40, height: 20, fill: '#fff', stroke: '#111', strokeWidth: 2 }, [1, 0, 0, 1, 30, 50])]))
    expect(rect).toBe('<rect width="40" height="20" fill="#fff" stroke="#111" stroke-width="2" transform="matrix(1 0 0 1 30 50)"/>')
  })

  it('rounds a corner, and writes the turn of a turned shape in its matrix', () => {
    const [rect] = konvaToSvg(layer([shape('Rect', { width: 10, height: 10, cornerRadius: 3, fill: 'red' }, [0, 1, -1, 0, 5, 5])]))
    expect(rect).toContain('rx="3" ry="3"')
    expect(rect).toContain('transform="matrix(0 1 -1 0 5 5)"')
  })

  it('draws a circle', () => {
    const [circle] = konvaToSvg(layer([shape('Circle', { radius: 6, fill: 'blue' }, [1, 0, 0, 1, 12, 8])]))
    expect(circle).toBe('<circle r="6" fill="blue" transform="matrix(1 0 0 1 12 8)"/>')
  })

  it('fills a closed line and only strokes an open one', () => {
    const [closed, open] = konvaToSvg(layer([
      shape('Line', { points: [0, 0, 10, 0, 10, 10], closed: true, fill: 'green', stroke: 'black', strokeWidth: 1 }),
      shape('Line', { points: [0, 0, 10, 0, 10, 10], fill: 'green', stroke: 'black', strokeWidth: 1 }),
    ]))
    expect(closed).toMatch(/^<polygon points="0,0 10,0 10,10" fill="green" stroke="black"/)
    expect(open).toMatch(/^<polyline points="0,0 10,0 10,10" fill="none" stroke="black"/)
  })

  it('leaves out a line with fewer than two points', () => {
    expect(konvaToSvg(layer([shape('Line', { points: [3, 4], stroke: 'black' }), shape('Line', {})]))).toEqual([])
  })

  it('draws an arrow as its line and a head at the end that points along it', () => {
    const [arrow] = konvaToSvg(layer([shape('Arrow', { points: [0, 0, 100, 0], pointerLength: 10, pointerWidth: 8, stroke: 'black', strokeWidth: 2, fill: 'black' })]))
    expect(arrow).toContain('<polyline points="0,0 100,0" fill="none"')
    expect(arrow).toContain('<polygon points="100,0 90,4 90,-4"')
  })

  it('writes dashes, caps and joins only when they are not the default', () => {
    const [styled, plain] = konvaToSvg(layer([
      shape('Line', { points: [0, 0, 5, 5], stroke: 'black', strokeWidth: 1, dash: [4, 2], lineCap: 'round', lineJoin: 'bevel' }),
      shape('Line', { points: [0, 0, 5, 5], stroke: 'black', strokeWidth: 1, lineCap: 'butt', lineJoin: 'miter' }),
    ]))
    expect(styled).toContain('stroke-dasharray="4 2"')
    expect(styled).toContain('stroke-linecap="round"')
    expect(styled).toContain('stroke-linejoin="bevel"')
    expect(plain).not.toMatch(/dasharray|linecap|linejoin/)
  })

  it('has no outline when the stroke is transparent, none or a width of zero', () => {
    const out = konvaToSvg(layer([
      shape('Rect', { width: 1, height: 1, fill: 'red', stroke: 'transparent', strokeWidth: 2 }),
      shape('Rect', { width: 1, height: 1, fill: 'red', stroke: 'none', strokeWidth: 2 }),
      shape('Rect', { width: 1, height: 1, fill: 'red', stroke: 'black', strokeWidth: 0 }),
    ]))
    out.forEach((element) => expect(element).not.toContain('stroke'))
  })

  it('has no fill when the fill is transparent or missing', () => {
    const out = konvaToSvg(layer([shape('Rect', { width: 1, height: 1, fill: 'transparent' }), shape('Rect', { width: 1, height: 1 })]))
    out.forEach((element) => expect(element).toContain('fill="none"'))
  })

  it('goes into groups and keeps the order things are drawn in', () => {
    const out = konvaToSvg(layer([
      shape('Rect', { width: 1, height: 1, fill: 'a' }),
      group([shape('Rect', { width: 2, height: 2, fill: 'b' }), group([shape('Circle', { radius: 3, fill: 'c' })])]),
      shape('Rect', { width: 4, height: 4, fill: 'd' }),
    ]))
    expect(out.map((e) => e.match(/fill="(\w)"/)[1])).toEqual(['a', 'b', 'c', 'd'])
  })

  it('leaves out hidden nodes, and everything inside a hidden group', () => {
    const out = konvaToSvg(layer([
      shape('Rect', { width: 1, height: 1, fill: 'a', visible: false }),
      group([shape('Rect', { width: 1, height: 1, fill: 'b' })], { visible: false }),
      shape('Rect', { width: 1, height: 1, fill: 'c' }),
    ]))
    expect(out).toHaveLength(1)
    expect(out[0]).toContain('fill="c"')
  })

  it('leaves out the names it is told to, with what is inside them, even among several names', () => {
    const out = konvaToSvg(
      layer([
        shape('Rect', { name: 'lock-badge', width: 1, height: 1, fill: 'a' }),
        group([shape('Rect', { width: 1, height: 1, fill: 'b' })], { name: 'editing-aid'  }),
        shape('Rect', { name: 'room pinned-room', width: 1, height: 1, fill: 'c' }),
        shape('Rect', { name: 'room extra lock-badge', width: 1, height: 1, fill: 'd' }),
      ]),
      { skip: ['lock-badge', 'editing-aid'] },
    )
    expect(out).toHaveLength(1)
    expect(out[0]).toContain('fill="c"')
  })

  it('leaves out the grid and the alignment guides, which carry two names', () => {
    const out = konvaToSvg(
      layer([
        group([shape('Line', { points: [0, 0, 10, 0], stroke: 'a' })], { name: 'editing-aid snap-aid' }),
        shape('Rect', { width: 1, height: 1, fill: 'b' }),
      ]),
      { skip: ['lock-badge', 'editing-aid'] },
    )
    expect(out).toHaveLength(1)
    expect(out[0]).toContain('fill="b"')
  })

  it('leaves out nodes that are only there to be clicked on (nearly invisible), and writes the opacity of faint ones', () => {
    const out = konvaToSvg(layer([
      shape('Rect', { width: 1, height: 1, fill: 'a', opacity: 0.01 }),
      shape('Rect', { width: 1, height: 1, fill: 'b', opacity: 0.5 }),
    ]))
    expect(out).toHaveLength(1)
    expect(out[0]).toContain('opacity="0.5"')
  })

  it('leaves out shapes it does not know', () => {
    expect(konvaToSvg(layer([shape('Text', { text: 'hello' }), shape('Image', {})]))).toEqual([])
  })

  it('writes the name on a custom item as text in the middle of its box, and nothing else that is text', () => {
    const name = shape('Text', { name: FURNITURE_LABEL, text: 'Our <sofa>', width: 80, height: 18, fontSize: 9, fill: '#111' }, [1, 0, 0, 1, 40, 60])
    expect(konvaToSvg(layer([name, shape('Text', { name: 'other', text: 'hello' })]))).toEqual([
      '<text x="40" y="9" text-anchor="middle" dominant-baseline="central" font-family="sans-serif" font-weight="bold" font-size="9" fill="#111" transform="matrix(1 0 0 1 40 60)">Our &lt;sofa&gt;</text>',
    ])
  })

  it('works from a group as well as a layer', () => {
    expect(konvaToSvg(group([shape('Rect', { width: 5, height: 5, fill: 'a' })]))).toHaveLength(1)
  })
})

describe('escapeXml', () => {
  it('makes text safe to put in an attribute or between tags', () => {
    expect(escapeXml(`<a href="x">Tom & 'Jerry'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;Tom &amp; &apos;Jerry&apos;&lt;/a&gt;')
    expect(escapeXml(12)).toBe('12')
  })
})
