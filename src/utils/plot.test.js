import { describe, expect, it } from 'vitest'
import {
  MAX_PLOT_SIDE,
  MIN_PLOT_SIDE,
  PLOT_COLORS,
  blankPlot,
  centrePlotOnHouse,
  cleanPlot,
  clampPlotSide,
  outsideMessages,
  paintPlotLabel,
  percentText,
  plotArea,
  plotBox,
  plotFigures,
  plotGaps,
  plotLabelOnPicture,
  plotLabelText,
  plotLengthText,
  plotRows,
  plotSizeText,
  plotSummary,
  roomsOutsidePlot,
  samePlot,
  suggestPlot,
  withPlotExtent,
} from './plot'
import { houseAreas } from './areas'
import { INITIAL_ROOMS } from '../constants/initialLayout'
import { TEMPLATES, buildTemplate, templatePlot } from '../constants/templates'
import { METERS_PER_FOOT } from './units'

const room = (extra) => ({ id: 1, name: 'Hall', x: 0, y: 0, width: 4, height: 3, shape: 'rect', ...extra })
const PLOT = { x: -1, y: -1, width: 8, height: 7 }

describe('cleanPlot', () => {
  it('keeps a good plot, to the millimetre', () => {
    expect(cleanPlot({ x: 1.23456, y: -2, width: 9.144, height: 12.1919 })).toEqual({ x: 1.235, y: -2, width: 9.144, height: 12.192 })
  })

  it('is no plot for anything that is not one', () => {
    ;[undefined, null, 5, 'plot', [], [1, 2, 3, 4], {}, { x: 0, y: 0, width: 5 }, { x: 0, y: 0, width: 'a', height: 4 }, { x: NaN, y: 0, width: 5, height: 4 }, { x: 0, y: 0, width: 0, height: 4 }, { x: 0, y: 0, width: 5, height: -4 }].forEach((value) => {
      expect(cleanPlot(value)).toBeNull()
    })
  })

  it('keeps the sides to what a plot can be', () => {
    expect(cleanPlot({ x: 0, y: 0, width: 0.2, height: 5000 })).toEqual({ x: 0, y: 0, width: MIN_PLOT_SIDE, height: MAX_PLOT_SIDE })
    expect(cleanPlot({ x: 1e9, y: -1e9, width: 5, height: 5 })).toMatchObject({ x: 100000, y: -100000 })
  })

  it('drops anything else it was given', () => {
    expect(Object.keys(cleanPlot({ x: 0, y: 0, width: 5, height: 5, colour: 'red' }))).toEqual(['x', 'y', 'width', 'height'])
  })
})

describe('clampPlotSide, samePlot, plotArea, plotBox', () => {
  it('clamps a side, and a nonsense one becomes the smallest', () => {
    expect(clampPlotSide(0)).toBe(MIN_PLOT_SIDE)
    expect(clampPlotSide(30)).toBe(30)
    expect(clampPlotSide(99999)).toBe(MAX_PLOT_SIDE)
    expect(clampPlotSide(NaN)).toBe(MIN_PLOT_SIDE)
  })

  it('compares plots by what they say, and no plot with no plot', () => {
    expect(samePlot(null, null)).toBe(true)
    expect(samePlot(undefined, null)).toBe(true)
    expect(samePlot(PLOT, { ...PLOT })).toBe(true)
    expect(samePlot(PLOT, { ...PLOT, x: 0 })).toBe(false)
    expect(samePlot(PLOT, null)).toBe(false)
    expect(samePlot(null, PLOT)).toBe(false)
  })

  it('has an area and four sides', () => {
    expect(plotArea(PLOT)).toBe(56)
    expect(plotBox(PLOT)).toEqual({ left: -1, right: 7, top: -1, bottom: 6 })
  })

  it('widens a box to take in the plot', () => {
    expect(withPlotExtent({ left: 0, right: 4, top: 0, bottom: 3 }, null)).toEqual({ left: 0, right: 4, top: 0, bottom: 3 })
    expect(withPlotExtent({ left: 0, right: 4, top: 0, bottom: 3 }, PLOT)).toEqual({ left: -1, right: 7, top: -1, bottom: 6 })
    expect(withPlotExtent(null, PLOT)).toEqual({ left: -1, right: 7, top: -1, bottom: 6 })
    expect(withPlotExtent(null, null)).toBeNull()
  })
})

describe('starting a plot', () => {
  it('gives a blank plan a 30 x 40 ft plot, or 9 x 12 m on a metric plan, centred where it is told', () => {
    const feet = blankPlot('ft', { x: 10, y: 20 })
    expect(feet.width).toBeCloseTo(30 * METERS_PER_FOOT, 3)
    expect(feet.height).toBeCloseTo(40 * METERS_PER_FOOT, 3)
    expect(feet.x + feet.width / 2).toBeCloseTo(10, 2)
    expect(feet.y + feet.height / 2).toBeCloseTo(20, 2)
    expect(blankPlot('m')).toMatchObject({ width: 9, height: 12 })
    expect(blankPlot('in')).toMatchObject({ width: feet.width })
  })

  it('suggests a plot round the house in whole 5 ft steps (1 m on a metric plan), the house in the middle', () => {
    const house = [room({ width: 7.62, height: 9.144 })] // 25 x 30 ft
    const plot = suggestPlot(house, 'ft')
    expect(plot.width / METERS_PER_FOOT).toBeCloseTo(35, 2) // 25 + 2 x 3 ft = 31, up to 35
    expect(plot.height / METERS_PER_FOOT).toBeCloseTo(40, 2)
    expect(plotGaps(plot, house).left).toBeCloseTo(plotGaps(plot, house).right, 3)
    expect(plotGaps(plot, house).top).toBeCloseTo(plotGaps(plot, house).bottom, 3)
    expect(suggestPlot([room({ width: 6, height: 5 })], 'm')).toMatchObject({ width: 8, height: 7 })
  })

  it('always leaves the whole house inside what it suggests', () => {
    ;[INITIAL_ROOMS, buildTemplate('3bhk')].forEach((rooms) => {
      ;['m', 'ft'].forEach((unit) => expect(roomsOutsidePlot(rooms, suggestPlot(rooms, unit))).toEqual([]))
    })
  })

  it('falls back to a blank plot for an empty plan', () => {
    expect(suggestPlot([], 'm')).toEqual(blankPlot('m'))
  })

  it('moves a plot to put the house in the middle of it, keeping its size', () => {
    const house = [room()]
    const moved = centrePlotOnHouse({ x: 20, y: 20, width: 10, height: 10 }, house)
    expect(moved).toEqual({ x: -3, y: -3.5, width: 10, height: 10 })
    expect(centrePlotOnHouse(null, house)).toBeNull()
    expect(centrePlotOnHouse(PLOT, [])).toBe(PLOT)
  })

  it('says how far the house is from each side of the plot, below zero where it is over the line', () => {
    expect(plotGaps(PLOT, [room()])).toEqual({ left: 1, right: 3, top: 1, bottom: 3 })
    expect(plotGaps({ x: 1, y: 0, width: 3, height: 3 }, [room()]).left).toBe(-1)
    expect(plotGaps(PLOT, [])).toBeNull()
    expect(plotGaps(null, [room()])).toBeNull()
  })
})

describe('rooms outside the plot', () => {
  it('is nothing when there is no plot, or everything is inside it', () => {
    expect(roomsOutsidePlot([room()], null)).toEqual([])
    expect(roomsOutsidePlot([room()], PLOT)).toEqual([])
  })

  it('lets a room touch the line, and forgives a rounding error', () => {
    expect(roomsOutsidePlot([room()], { x: 0, y: 0, width: 4, height: 3 })).toEqual([])
    expect(roomsOutsidePlot([room()], { x: 0.005, y: 0, width: 3.995, height: 3 })).toEqual([])
  })

  it('names each room that sticks out, and by how much, the worst first', () => {
    const rooms = [room({ id: 1, name: 'Hall' }), room({ id: 2, name: 'Bedroom 2', x: 3.7, y: 0 }), room({ id: 3, name: 'Study', x: 0, y: 2.5, level: 1 })]
    const out = roomsOutsidePlot(rooms, { x: 0, y: 0, width: 7.4, height: 3 })
    expect(out.map((r) => r.name)).toEqual(['Study', 'Bedroom 2'])
    expect(out[0]).toMatchObject({ id: 3, name: 'Study', level: 1 })
    expect(out[0].by).toBeCloseTo(2.5, 6) // its bottom is at 5.5, the plot's at 3
    expect(out[1]).toMatchObject({ id: 2, name: 'Bedroom 2', level: 0 })
    expect(out[1].by).toBeCloseTo(0.3, 6)
  })

  it('looks at where a turned room really reaches', () => {
    const turned = room({ width: 4, height: 4, rotation: 45, x: 1, y: 1 }) // its corners reach 0.83 m past its box
    expect(roomsOutsidePlot([turned], { x: 1, y: 1, width: 4, height: 4 })).toHaveLength(1)
    expect(roomsOutsidePlot([turned], { x: -1, y: -1, width: 8, height: 8 })).toEqual([])
  })

  it('writes it in plain words in the unit of the plan, naming the floor when there are several', () => {
    const rooms = [room({ id: 2, name: 'Bedroom 2', x: 3.7 })]
    const out = roomsOutsidePlot(rooms, { x: 0, y: 0, width: 7.4, height: 3 })
    expect(outsideMessages(out, rooms, 'm')).toEqual(['Bedroom 2 is outside the plot by 0.3 m.'])
    expect(outsideMessages(out, rooms, 'ft')).toEqual(['Bedroom 2 is outside the plot by 1 ft.'])
    const upstairs = [...rooms, room({ id: 9, name: 'Loft', level: 1 })]
    expect(outsideMessages(out, upstairs, 'm')).toEqual(['Bedroom 2 (Ground floor) is outside the plot by 0.3 m.'])
    expect(outsideMessages([{ name: '', level: 0, by: 0.04 }], rooms, 'm')).toEqual(['A room is outside the plot by 0.04 m.'])
  })

  it('names the first few rooms and counts the rest, so a long list does not fill the card', () => {
    const many = (n) => Array.from({ length: n }, (_, i) => ({ name: `Room ${i + 1}`, level: 0, by: 1 }))
    expect(outsideMessages(many(5), [], 'm')).toHaveLength(5)
    const six = outsideMessages(many(6), [], 'm')
    expect(six).toHaveLength(5)
    expect(six[3]).toBe('Room 4 is outside the plot by 1 m.')
    expect(six[4]).toBe('And 2 more rooms are outside the plot.')
  })
})

describe('plotFigures: what is left of the plot', () => {
  const house = [room({ width: 5, height: 4 })]
  const builtUp = (rooms) => houseAreas(rooms).floors[0].builtUp

  it('is nothing for no plot', () => {
    expect(plotFigures(house, null, 20)).toBeNull()
    expect(plotSummary(house, null, 'm')).toBeNull()
  })

  it('takes the ground floor off the plot and calls the rest open space', () => {
    const f = plotFigures(house, { x: -2, y: -2, width: 9, height: 8 }, builtUp(house))
    expect(f.plot).toBe(72)
    expect(f.builtUp).toBeCloseTo(builtUp(house), 6)
    expect(f.open).toBeCloseTo(72 - builtUp(house), 6)
    expect(f.coverage).toBeCloseTo(builtUp(house) / 72, 6)
    expect(f.outside).toEqual([])
  })

  it('counts the ground floor only: a floor above stands on it and uses no more land', () => {
    const two = [...house, room({ id: 2, name: 'Upstairs', level: 1 })]
    const one = plotFigures(house, { x: -2, y: -2, width: 9, height: 8 }, builtUp(house))
    const both = plotFigures(two, { x: -2, y: -2, width: 9, height: 8 }, houseAreas(two).floors[0].builtUp)
    expect(both.open).toBeCloseTo(one.open, 6)
  })

  it('is no open space, and never more built-up than the plot, when the house is as big as the plot (its walls reach half a wall past the line)', () => {
    const f = plotFigures(house, { x: 0, y: 0, width: 5, height: 4 }, builtUp(house))
    expect(builtUp(house)).toBeGreaterThan(20)
    expect(f.builtUp).toBe(20)
    expect(f.open).toBe(0)
    expect(f.coverage).toBe(1)
    expect(f.outside).toEqual([])
    const tiny = plotFigures(house, { x: 0, y: 0, width: 2, height: 2 }, builtUp(house))
    expect(tiny.open).toBe(0)
  })

  it('takes only the part of the house that is inside the plot off when a room sticks out', () => {
    const rooms = [room({ id: 1, name: 'Hall', width: 4, height: 4 }), room({ id: 2, name: 'Bedroom 2', x: 4, width: 4, height: 4 })]
    const plot = { x: 0, y: 0, width: 6, height: 6 } // the second room is half outside
    const f = plotFigures(rooms, plot, houseAreas(rooms).floors[0].builtUp)
    expect(f.outside.map((r) => r.name)).toEqual(['Bedroom 2'])
    expect(f.outside[0].by).toBeCloseTo(2, 6)
    const whole = houseAreas(rooms).floors[0].builtUp
    expect(f.builtUp).toBeCloseTo(whole * 0.75, 6) // 24 of the 32 square metres of rooms are on the plot
    expect(f.open).toBeCloseTo(36 - whole * 0.75, 6)
  })

  it('is exact for an L-shaped room cut by the plot', () => {
    const l = room({ shape: 'L', width: 6, height: 4, notchWidth: 3, notchHeight: 2 }) // 18 m2 of floor
    const f = plotFigures([l], { x: 0, y: 0, width: 3, height: 4 }, 18)
    expect(f.builtUp).toBeCloseTo(12, 6) // the left half is 3 x 4
  })

  it('says every figure in the plan unit, with the open space and coverage', () => {
    const summary = plotSummary(house, { x: -2, y: -2, width: 9, height: 8 }, 'm')
    expect(summary.rows.map((r) => r.label)).toEqual(['Plot area', 'Built-up on the ground floor', 'Open space outside'])
    expect(summary.rows[0].value).toBe('72.0 m²')
    expect(summary.rows[1].note).toMatch(/^\d+% of the plot$/)
    expect(summary.rows[2].value).toMatch(/^\d+\.\d m²$/)
    expect(summary.warnings).toEqual([])
    expect(plotSummary(house, { x: -2, y: -2, width: 9, height: 8 }, 'ft').rows[0].value).toBe('775 sq ft')
  })

  it('reads "None" and says the house fills the plot, rather than a number that is not there', () => {
    const rows = plotRows(plotFigures(house, { x: 0, y: 0, width: 2, height: 2 }, builtUp(house)), 'm')
    expect(rows[2]).toMatchObject({ value: 'None', note: 'The house fills the plot' })
    expect(plotRows(null, 'm')).toEqual([])
    const empty = plotRows(plotFigures([], PLOT, 0), 'm')
    expect(empty[1]).toMatchObject({ value: 'None', note: null })
    expect(empty[2].value).toBe('56.0 m²')
  })

  it('carries the warnings with it', () => {
    const rooms = [room({ x: 3.7 })]
    expect(plotSummary(rooms, { x: 0, y: 0, width: 7.4, height: 3 }, 'm').warnings).toEqual(['Hall is outside the plot by 0.3 m.'])
  })
})

describe('what a ready-made home says about its own plot', () => {
  it.each(TEMPLATES.map((t) => t.key))('%s fills its plot exactly, with nothing sticking out and no open space left', (key) => {
    const rooms = buildTemplate(key)
    const plot = templatePlot(key)
    expect(roomsOutsidePlot(rooms, plot)).toEqual([])
    const summary = plotSummary(rooms, plot, 'ft')
    expect(summary.warnings).toEqual([])
    expect(summary.figures.builtUp).toBeCloseTo(plotArea(plot), 6)
    expect(summary.figures.open).toBe(0)
    expect(summary.rows[2].note).toBe('The house fills the plot')
  })
})

describe('the sample home measures exactly as before when there is no plot', () => {
  it('has no plot figures and no outside rooms', () => {
    expect(plotSummary(INITIAL_ROOMS, null, 'ft')).toBeNull()
    expect(roomsOutsidePlot(INITIAL_ROOMS, null)).toEqual([])
  })
})

describe('the writing', () => {
  it('writes lengths to a tenth, and a sliver with more places', () => {
    expect(plotLengthText(9.144, 'ft')).toBe('30 ft')
    expect(plotLengthText(9.1, 'm')).toBe('9.1 m')
    expect(plotLengthText(0.3, 'm')).toBe('0.3 m')
    expect(plotLengthText(0.04, 'm')).toBe('0.04 m')
  })

  it('writes the size and the label', () => {
    const plot = { x: 0, y: 0, width: 9.144, height: 12.192 }
    expect(plotSizeText(plot, 'ft')).toBe('30 × 40 ft')
    expect(plotSizeText(plot, 'm')).toBe('9.1 × 12.2 m')
    expect(plotLabelText(plot, 'ft')).toBe('Plot 30 × 40 ft')
  })

  it('writes percentages, with "<1%" for a sliver', () => {
    expect(percentText(0.5)).toBe('50%')
    expect(percentText(0)).toBe('0%')
    expect(percentText(0.002)).toBe('<1%')
    expect(percentText(1)).toBe('100%')
  })
})

describe('on a picture', () => {
  const view = { scale: 2, x: 10, y: 20, pixelRatio: 2, sceneScale: 20, padding: 40 }

  it('puts the label just above the middle of the top edge, in the picture pixels', () => {
    const label = plotLabelOnPicture({ x: 0, y: 0, width: 10, height: 5 }, view, 'ft')
    expect(label.text).toBe('Plot 32.8 × 16.4 ft')
    expect(label.x).toBeCloseTo(((5 * 20 + 40) * 2 + 10) * 2, 6)
    expect(label.y).toBeCloseTo((40 * 2 + 20) * 2 - 26, 6)
    expect(plotLabelOnPicture(null, view, 'ft')).toBeNull()
  })

  it('paints a pill with the words, and nothing for no label', () => {
    const calls = []
    const ctx = new Proxy({ measureText: () => ({ width: 80 }), save: () => calls.push('save'), restore: () => calls.push('restore') }, { get: (t, k) => t[k] ?? (() => calls.push(k)), set: (t, k, v) => ((t[k] = v), calls.push(`${k}=${v}`), true) })
    paintPlotLabel(ctx, null, { background: '#fff', line: '#0a0' })
    expect(calls).toEqual([])
    paintPlotLabel(ctx, { x: 100, y: 50, text: 'Plot 9 × 12 m' }, { background: '#fff', line: '#0a0' }, 2)
    expect(calls).toContain('fillText')
    expect(calls).toContain('fillStyle=#0a0')
    expect(calls[0]).toBe('save')
    expect(calls.at(-1)).toBe('restore')
  })

  it('has colours for a light and a dark page', () => {
    expect(PLOT_COLORS.light.line).not.toBe(PLOT_COLORS.dark.line)
  })
})
