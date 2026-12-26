import { describe, expect, it } from 'vitest'
import { DISCLAIMER } from '../constants/disclaimer'
import { escapeHtml, formatArea, planAnnotations, roomArea, roomSummary, sheetHtml } from './planSheet'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { plotSummary } from './plot'

const room = (extra) => ({ id: 1, name: 'Hall', x: 0, y: 0, width: 4, height: 3, shape: 'rect', ...extra })

describe('roomArea', () => {
  it('is width times depth for a rectangle', () => expect(roomArea(room())).toBe(12))

  it('takes the notch out of an L', () => {
    expect(roomArea(room({ shape: 'L', width: 6, height: 5, notchWidth: 2, notchHeight: 2 }))).toBe(26)
  })

  it('works out a four-sided room from its corners', () => {
    const quad = room({ shape: 'quad', width: 4, height: 4, corners: { tl: { x: 0, y: 0 }, tr: { x: 4, y: 0 }, br: { x: 4, y: 2 }, bl: { x: 0, y: 4 } } })
    expect(roomArea(quad)).toBeCloseTo(12, 6) // a trapezoid 4 wide, 4 tall on the left and 2 tall on the right: (4 + 2) / 2 * 4
  })

  it('is the same whichever way a quad is drawn', () => {
    const corners = { tl: { x: 0, y: 0 }, tr: { x: 4, y: 0 }, br: { x: 4, y: 3 }, bl: { x: 0, y: 3 } }
    expect(roomArea(room({ shape: 'quad', corners }))).toBeCloseTo(12, 6)
  })
})

describe('formatArea', () => {
  it('writes square metres, and square feet for feet', () => {
    expect(formatArea(12, 'm')).toBe('12.0 m²')
    expect(formatArea(10, 'ft')).toBe('107.6 sq ft') // 10 m² is about 107.64 sq ft
  })
})

describe('roomSummary', () => {
  it('lists each room with its size and area, and a total', () => {
    const { rows, total } = roomSummary([room(), room({ id: 2, name: 'Study', width: 2, height: 2 })], 'm')
    expect(rows).toEqual([
      { name: 'Hall', size: '4.0m × 3.0m', area: '12.0 m²' },
      { name: 'Study', size: '2.0m × 2.0m', area: '4.0 m²' },
    ])
    expect(total).toBe('16.0 m²')
  })

  it('gives the floor\'s carpet and built-up areas, in the unit shown', () => {
    const { carpet, builtUp } = roomSummary([room()], 'm') // 4 x 3 m inside walls 0.23 m thick
    expect(carpet).toBe('10.4 m²') // (4 - 0.23) x (3 - 0.23)
    expect(builtUp).toBe('13.7 m²') // (4 + 0.23) x (3 + 0.23)
    expect(roomSummary([room()], 'ft').carpet).toBe('112 sq ft')
  })

  it('has no carpet or built-up for a floor with no rooms', () => {
    expect(roomSummary([], 'm')).toEqual({ rows: [], total: '0.0 m²' })
  })

  it('adds up the sample house', () => {
    const { rows, total } = roomSummary(INITIAL_ROOMS, 'ft')
    expect(rows).toHaveLength(INITIAL_ROOMS.length)
    expect(parseFloat(total)).toBeGreaterThan(900) // a 3-bedroom flat of ~1,000+ sq ft of rooms
  })
})

describe('planAnnotations', () => {
  const view = { scale: 2, x: 10, y: 20, pixelRatio: 2, sceneScale: 20, padding: 40 }

  it('puts each room\'s label at the middle of the room, on the picture', () => {
    const { labels } = planAnnotations([room()], view, 'm')
    // room centre (2, 1.5) m -> ((2*20+40)*2 + 10) * 2 = 340 across, ((1.5*20+40)*2 + 20) * 2 = 320 down
    expect(labels[0]).toMatchObject({ x: 340, y: 320 })
    expect(labels[0].lines).toEqual(['Hall', '4.0m × 3.0m', '12.0 m²'])
  })

  it('marks the overall width above the plan and the depth beside it', () => {
    const { dimensions } = planAnnotations([room(), room({ id: 2, x: 4, width: 3 })], view, 'm')
    const [across, down] = dimensions
    expect(across.text).toBe('7.0m')
    expect(across.vertical).toBe(false)
    expect(across.from[1]).toBeLessThan((40 * 2 + 20) * 2) // above the plan's top edge
    expect(down.text).toBe('3.0m')
    expect(down.vertical).toBe(true)
    expect(down.from[0]).toBeLessThan((40 * 2 + 10) * 2) // left of the plan's left edge
  })

  it('measures a room turned a quarter-turn by where it really reaches', () => {
    const { dimensions } = planAnnotations([room({ rotation: 90 })], view, 'm') // 4 x 3 turned: 3 across, 4 down
    expect(dimensions[0].text).toBe('3.0m')
    expect(dimensions[1].text).toBe('4.0m')
  })

  it('has nothing to say for an empty house', () => {
    expect(planAnnotations([], view, 'm')).toEqual({ labels: [], dimensions: [] })
  })
})

describe('sheetHtml', () => {
  const summary = roomSummary([room({ name: '<script>alert(1)</script> & "Den"' })], 'm')
  const html = sheetHtml({ title: 'My <flat>', dateText: '1 Jan 2026', imageUrl: 'data:image/png;base64,AAAA', summary, background: '#fff', text: '#000' })

  it('escapes anything a person typed, so a room name cannot add to the page', () => {
    expect(html).not.toContain('<script>alert(1)</script>')
    expect(html).toContain('&lt;script&gt;alert(1)&lt;/script&gt; &amp; &quot;Den&quot;')
    expect(html).toContain('<title>My &lt;flat&gt;</title>')
  })

  it('ends with the note that this is not a construction drawing', () => {
    expect(html).toContain(DISCLAIMER)
    expect(html.indexOf(DISCLAIMER)).toBeGreaterThan(html.indexOf('</table>'))
  })

  it('has a button to print it, shown on screen only, for a browser that does not open the print window by itself', () => {
    expect(html).toContain('id="sheet-print"')
    expect(html).toContain('Save as PDF')
    expect(html).toMatch(/\.toolbar \{ display: none; \}/) // (hidden until the screen rules show it: nothing of it prints)
    expect(html).toContain('name="viewport"')
  })

  it('has no QR code unless the design has a link to point to', () => {
    expect(html).not.toContain('class="scan"')
  })

  it('carries a QR code and the link under it, when it is given one, written so a link cannot add to the page', () => {
    const withCode = sheetHtml({ title: 'T', dateText: 'd', imageUrl: 'x', summary: { rows: [], total: '0.0 m²' }, background: '#fff', text: '#000', qr: { imageUrl: 'data:image/png;base64,QR', link: 'https://x.test/?design=a"><script>1</script>' } })
    expect(withCode).toContain('<img src="data:image/png;base64,QR" alt="QR code to open this plan">')
    expect(withCode).toContain('Scan to open this plan in 3D')
    expect(withCode).toContain('https://x.test/?design=a&quot;&gt;&lt;script&gt;1&lt;/script&gt;')
    expect(withCode).not.toContain('<script>1</script>')
    expect(withCode.indexOf('class="scan"')).toBeGreaterThan(withCode.indexOf('</table>'))
  })

  it('prints the totals once, at the end of the table, not at the foot of every page', () => {
    expect(html).toMatch(/tfoot \{ display: table-row-group/)
  })

  it('adds the plot lines under the area ones when there is a plot: its area, what the ground floor covers, the open space, and any room over the line', () => {
    const rooms = [room({ x: 3.7 })]
    const land = plotSummary(rooms, { x: 0, y: 0, width: 7.4, height: 6 }, 'm')
    const withPlot = sheetHtml({ title: 'T', dateText: 'd', imageUrl: 'x', summary: roomSummary(rooms, 'm'), background: '#fff', text: '#000', plot: land })
    expect(withPlot).toContain('Plot area')
    expect(withPlot).toContain('44.4 m²')
    expect(withPlot).toContain('Built-up on the ground floor')
    expect(withPlot).toContain('Open space outside')
    expect(withPlot).toContain('Note: Hall is outside the plot by 0.3 m.')
    expect(withPlot.indexOf('Plot area')).toBeGreaterThan(withPlot.indexOf('Built-up area'))
    expect(withPlot.indexOf('Open space outside')).toBeLessThan(withPlot.indexOf('</table>'))
    const without = sheetHtml({ title: 'T', dateText: 'd', imageUrl: 'x', summary: roomSummary(rooms, 'm'), background: '#fff', text: '#000' })
    expect(without).not.toContain('Plot area')
    expect(without).not.toContain('Open space')
  })

  it('writes what a plot row says so it cannot add to the page', () => {
    const html = sheetHtml({ title: 'T', dateText: 'd', imageUrl: 'x', summary: roomSummary([room()], 'm'), background: '#fff', text: '#000', plot: { rows: [{ label: '<b>Plot</b>', value: '1 <i>m</i>', note: '"x"' }], warnings: ['<script>1</script>'] } })
    expect(html).not.toContain('<script>1</script>')
    expect(html).toContain('&lt;b&gt;Plot&lt;/b&gt; — &quot;x&quot;')
  })

  it('adds the carpet and built-up lines under the total, when the summary has them', () => {
    const withAreas = sheetHtml({ title: 'T', dateText: 'd', imageUrl: 'x', summary: roomSummary([room()], 'm'), background: '#fff', text: '#000' })
    expect(withAreas).toContain('Total of the rooms')
    expect(withAreas).toContain('Carpet area')
    expect(withAreas).toContain('10.4 m²')
    expect(withAreas).toContain('Built-up area')
    expect(withAreas).toContain('13.7 m²')
    const without = sheetHtml({ title: 'T', dateText: 'd', imageUrl: 'x', summary: { rows: [], total: '0.0 m²' }, background: '#fff', text: '#000' })
    expect(without).not.toContain('Carpet area')
  })

  it('holds the picture, the table and the total', () => {
    expect(html).toContain('<img src="data:image/png;base64,AAAA"')
    expect(html).toContain('12.0 m²')
  })

  it('has no script in it: the page that opens it prints it, so a strict Content-Security-Policy can stay strict', () => {
    expect(html).not.toMatch(/<script/i)
    expect(html).not.toContain('window.print()')
  })
})

describe('escapeHtml', () => {
  it('escapes the five characters that matter', () => expect(escapeHtml(`<a href="x">'&'</a>`)).toBe('&lt;a href=&quot;x&quot;&gt;&#39;&amp;&#39;&lt;/a&gt;'))
})
