import { readFileSync } from 'node:fs'
import { describe, expect, it, vi } from 'vitest'
import { FURNITURE_PRESETS } from '../constants/furniture'
import { canDrawPreviews, createPreviewService } from './previewService'

const piece = (type) => FURNITURE_PRESETS.find((p) => p.type === type)
const PICTURE = 'data:image/png;base64,AAAA'

// a service with a fake drawing, a clock the drawing moves and a hand-turned scheduler and timer
function setup({ drawMs = 1, canDraw = () => true, draw, load } = {}) {
  let clock = 0
  const ticks = []
  const timers = []
  const drawing = { draw: vi.fn(draw ?? ((preset) => { clock += drawMs; return `${PICTURE}#${preset.type}` })), release: vi.fn() }
  const loader = load ?? vi.fn(() => Promise.resolve(drawing))
  const service = createPreviewService({
    load: loader,
    canDraw,
    now: () => clock,
    schedule: (run) => {
      const tick = { run, cancelled: false }
      ticks.push(tick)
      return () => { tick.cancelled = true }
    },
    releaseTimer: (run, ms) => { const timer = { run, ms, cleared: false }; timers.push(timer); return timer },
    clearReleaseTimer: (timer) => { timer.cleared = true },
    idleMs: 5000,
  })
  // runs the next tick that is waiting (one idle moment), after the load has had its turn
  const tick = async () => {
    await Promise.resolve()
    await Promise.resolve()
    const next = ticks.find((t) => !t.cancelled && !t.ran)
    if (!next) return false
    next.ran = true
    await next.run()
    return true
  }
  const drain = async () => { for (let i = 0; i < 200 && (await tick()); i++); }
  return { service, drawing, loader, ticks, timers, drain, tick, advance: (ms) => { clock += ms } }
}

describe('when a picture is made', () => {
  it('does not load the drawing, or make anything, until a picture is wanted', async () => {
    const { service, loader, ticks } = setup()
    expect(loader).not.toHaveBeenCalled()
    expect(ticks).toHaveLength(0)
    expect(service.stats().loaded).toBe(false)
  })

  it('does nothing at all where pictures cannot be drawn', async () => {
    const { service, loader, drain } = setup({ canDraw: () => false })
    const stop = service.want(piece('sofa'))
    await drain()
    expect(loader).not.toHaveBeenCalled()
    expect(service.peek(piece('sofa'))).toBeUndefined()
    stop()
  })

  it('knows this test browser has no WebGL, so no preview is ever wanted from it', () => {
    expect(canDrawPreviews()).toBe(false)
  })

  it('loads the drawing once, whatever number of pieces are wanted, and makes each picture once', async () => {
    const { service, loader, drawing, drain } = setup()
    service.want(piece('sofa'))
    service.want(piece('bed'))
    service.want(piece('sofa'))
    await drain()
    expect(loader).toHaveBeenCalledTimes(1)
    expect(drawing.draw).toHaveBeenCalledTimes(2)
    expect(service.peek(piece('sofa'))).toContain('sofa')
    expect(service.peek(piece('bed'))).toContain('bed')
    service.want(piece('sofa')) // (already made: nothing more to do)
    await drain()
    expect(drawing.draw).toHaveBeenCalledTimes(2)
  })

  it('tells the ones waiting when their picture is there', async () => {
    const { service, drain } = setup()
    const sofa = vi.fn()
    const bed = vi.fn()
    service.subscribe(piece('sofa'), sofa)
    const stopBed = service.subscribe(piece('bed'), bed)
    stopBed()
    service.want(piece('sofa'))
    service.want(piece('bed'))
    await drain()
    expect(sofa).toHaveBeenCalledTimes(1)
    expect(bed).not.toHaveBeenCalled()
  })
})

describe('the order and the pace', () => {
  it('makes a few pictures in one idle moment when they are quick, and leaves the rest for the next', async () => {
    const { service, drawing, tick } = setup({ drawMs: 1 })
    ;['sofa', 'bed', 'table', 'chair', 'wardrobe', 'fridge', 'toilet'].forEach((type) => service.want(piece(type)))
    await tick()
    expect(drawing.draw).toHaveBeenCalledTimes(3) // (the most one moment makes)
    await tick()
    expect(drawing.draw).toHaveBeenCalledTimes(6)
    await tick()
    expect(drawing.draw).toHaveBeenCalledTimes(7)
  })

  it('makes only one in a moment when a picture is slow, as on a computer with no graphics card, but always at least one', async () => {
    const { service, drawing, tick } = setup({ drawMs: 100 })
    ;['sofa', 'bed', 'table'].forEach((type) => service.want(piece(type)))
    await tick()
    expect(drawing.draw).toHaveBeenCalledTimes(1)
    await tick()
    expect(drawing.draw).toHaveBeenCalledTimes(2)
  })

  it('makes them in the order they were asked for', async () => {
    const { service, drawing, drain } = setup({ drawMs: 100 })
    ;['table', 'sofa', 'bed'].forEach((type) => service.want(piece(type)))
    await drain()
    expect(drawing.draw.mock.calls.map(([p]) => p.type)).toEqual(['table', 'sofa', 'bed'])
  })

  it('drops a piece that nobody is looking at any more before it is made, and keeps one that somebody still is', async () => {
    const { service, drawing, drain, tick } = setup({ drawMs: 100 })
    const stopTable = service.want(piece('table'))
    const stopSofa = service.want(piece('sofa'))
    const stopSofaToo = service.want(piece('sofa')) // (two cards for the same piece)
    const stopBed = service.want(piece('bed'))
    await tick() // the table, being first, is made
    stopTable()
    stopSofa()
    stopBed() // scrolled off before its turn
    await drain()
    expect(drawing.draw.mock.calls.map(([p]) => p.type)).toEqual(['table', 'sofa'])
    expect(service.peek(piece('bed'))).toBeUndefined()
    stopSofaToo()
  })
})

describe('when it goes wrong', () => {
  it('leaves a piece it cannot draw as a swatch, does not try again and goes on with the others', async () => {
    const { service, drain, drawing } = setup({
      draw: (preset) => {
        if (preset.type === 'bed') throw new Error('no')
        return PICTURE
      },
    })
    service.want(piece('bed'))
    service.want(piece('sofa'))
    await drain()
    expect(service.peek(piece('bed'))).toBeUndefined()
    expect(service.peek(piece('sofa'))).toBe(PICTURE)
    service.want(piece('bed'))
    await drain()
    expect(drawing.draw).toHaveBeenCalledTimes(2)
    expect(service.stats().failed).toBe(1)
  })

  it('does not keep anything that is not a picture', async () => {
    const { service, drain } = setup({ draw: () => 'data:,' })
    service.want(piece('sofa'))
    await drain()
    expect(service.peek(piece('sofa'))).toBeUndefined()
  })

  it('gives up for good when the drawing cannot be made, and asks nobody again', async () => {
    const load = vi.fn(() => Promise.reject(new Error('no WebGL')))
    const { service, drain } = setup({ load })
    service.want(piece('sofa'))
    await drain()
    expect(service.stats().unavailable).toBe(true)
    service.want(piece('bed'))
    await drain()
    expect(load).toHaveBeenCalledTimes(1)
    expect(service.peek(piece('sofa'))).toBeUndefined()
  })
})

describe('giving the graphics context back', () => {
  it('lets go of the drawing some time after the last picture is made', async () => {
    const { service, drawing, drain, timers } = setup()
    service.want(piece('sofa'))
    await drain()
    expect(timers.filter((t) => !t.cleared)).toHaveLength(1)
    expect(timers[timers.length - 1].ms).toBe(5000)
    expect(drawing.release).not.toHaveBeenCalled()
    timers[timers.length - 1].run()
    expect(drawing.release).toHaveBeenCalledTimes(1)
    expect(service.stats().loaded).toBe(false)
  })

  it('keeps the drawing when somebody asks again in the meantime', async () => {
    const { service, drawing, drain, timers } = setup()
    service.want(piece('sofa'))
    await drain()
    const timer = timers[timers.length - 1]
    service.want(piece('bed'))
    expect(timer.cleared).toBe(true)
    await drain()
    expect(drawing.release).not.toHaveBeenCalled()
    expect(service.peek(piece('bed'))).toBeDefined()
  })

  it('makes the drawing again for a later request, and keeps the pictures it already made', async () => {
    const { service, drawing, loader, drain, timers } = setup()
    service.want(piece('sofa'))
    await drain()
    timers[timers.length - 1].run()
    expect(service.peek(piece('sofa'))).toBeDefined()
    service.want(piece('bed'))
    await drain()
    expect(loader).toHaveBeenCalledTimes(2)
    expect(drawing.draw).toHaveBeenCalledTimes(2)
    expect(service.peek(piece('bed'))).toBeDefined()
  })
})

describe('the parts that are loaded with the side panel', () => {
  // three.js and the drawing are about 5 MB: they must only be fetched when a picture is first wanted, so none of the files the picker is built from
  // may import them in the normal way (the drawing is reached through import(), in previewService.js)
  const read = (path) => readFileSync(new URL(path, import.meta.url), 'utf8')
  it.each(['../components/ui/FurniturePreview.jsx', './previewService.js', './previewFrame.js'])('%s does not import three.js or the 3D drawing up front', (path) => {
    const staticImports = read(path).split('\n').filter((line) => /^import .* from /.test(line))
    expect(staticImports.length).toBeGreaterThan(0)
    staticImports.forEach((line) => expect(line).not.toMatch(/three|components\/3d|furniturePreviewRenderer/))
  })

  it('reaches the drawing through import()', () => {
    expect(read('./previewService.js')).toMatch(/import\('\.\.\/components\/3d\/furniturePreviewRenderer'\)/)
  })
})
