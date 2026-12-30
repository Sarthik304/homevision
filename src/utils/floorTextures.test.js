// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { SLABS_PER_SIDE, TILES_PER_SIDE, WOOD_ROWS, createFloorTexture, defaultFloorSeed, drawFloorPattern, drawFloorPreview, floorTileMetres, paintPixels } from './floorTextures'
import { FLOOR_SURFACES } from './floorSurfaces'
import { FLOOR_MATERIALS, floorItemName, floorRoughness } from '../constants/floors'

// a canvas stand-in that just records what is drawn
function recorder() {
  const calls = []
  const ctx = new Proxy(
    {},
    {
      get: (_, name) => (name === 'calls' ? calls : (...args) => calls.push([name, ...args])),
      set: () => true,
    }
  )
  return { ctx, calls }
}
const rects = (calls) => calls.filter(([name]) => name === 'fillRect')

describe('drawFloorPattern', () => {
  it('draws one plank per row segment for wood, in more than one shade', () => {
    const { ctx, calls } = recorder()
    drawFloorPattern(ctx, 'wood')
    // the backing + for every row, up to two plank pieces (joint to wrap)
    expect(rects(calls).length).toBeGreaterThan(1 + WOOD_ROWS)
    expect(rects(calls).length).toBeLessThanOrEqual(1 + WOOD_ROWS * 2)
  })

  it('draws a grid of tiles over grout', () => {
    const { ctx, calls } = recorder()
    drawFloorPattern(ctx, 'tile')
    expect(rects(calls)).toHaveLength(1 + TILES_PER_SIDE * TILES_PER_SIDE)
  })

  it('speckles carpet', () => {
    const { ctx, calls } = recorder()
    drawFloorPattern(ctx, 'carpet')
    expect(rects(calls).length).toBeGreaterThan(1000)
  })

  it('draws the same floor every time', () => {
    const first = recorder()
    const second = recorder()
    drawFloorPattern(first.ctx, 'wood')
    drawFloorPattern(second.ctx, 'wood')
    expect(first.calls).toEqual(second.calls)
  })
})

describe('createFloorTexture', () => {
  it('has nothing to make for a plain floor', () => {
    expect(createFloorTexture('plain', 4, 3)).toBeNull()
    expect(createFloorTexture(undefined, 4, 3)).toBeNull()
  })
})

describe('floor materials', () => {
  it('lists plain first, so a room with no finish stays as it was', () => {
    expect(FLOOR_MATERIALS[0].key).toBe('plain')
  })

  it('has the four outdoor floors after the indoor ones, each with a roughness and a name for the shopping list', () => {
    expect(FLOOR_MATERIALS.slice(-4).map((m) => m.key)).toEqual(['concrete', 'flagstone', 'gravel', 'grass'])
    expect(FLOOR_MATERIALS.slice(-4).map((m) => m.label)).toEqual(['Concrete', 'Flagstone paving', 'Gravel', 'Lawn'])
    expect(FLOOR_MATERIALS.slice(-4).map(floorItemName)).toEqual(['Concrete floor', 'Flagstone paving', 'Gravel surface', 'Lawn'])
    expect(floorItemName(FLOOR_MATERIALS.find((m) => m.key === 'wood'))).toBe('Wood planks floor') // (the older ones read as they did)
    FLOOR_MATERIALS.slice(-4).forEach((m) => expect(floorRoughness(m.key)).toBeGreaterThanOrEqual(0.8)) // (concrete, stone, gravel and grass are dull)
    expect(new Set(FLOOR_MATERIALS.map((m) => m.key)).size).toBe(FLOOR_MATERIALS.length)
  })

  it('makes tiles shinier than wood, and carpet the dullest', () => {
    expect(floorRoughness('tile')).toBeLessThan(floorRoughness('wood'))
    expect(floorRoughness('wood')).toBeLessThan(floorRoughness('carpet'))
    expect(floorRoughness('unknown')).toBe(floorRoughness('plain'))
  })
})

describe('the stone floors', () => {
  const slabs = (calls) => rects(calls).filter(([, , , w]) => w > 100) // (the joint backing and the slabs themselves)

  it.each(['marble', 'granite', 'kota'])('%s is a grid of slabs over joints, the same every time', (kind) => {
    const first = recorder()
    const second = recorder()
    drawFloorPattern(first.ctx, kind)
    drawFloorPattern(second.ctx, kind)
    expect(first.calls).toEqual(second.calls)
    expect(slabs(first.calls)).toHaveLength(1 + SLABS_PER_SIDE * SLABS_PER_SIDE)
  })

  it('keeps everything inside a slab, so the square repeats without a seam', () => {
    ;['marble', 'granite', 'kota'].forEach((kind) => {
      const { ctx, calls } = recorder()
      drawFloorPattern(ctx, kind)
      const drawn = calls.filter(([name]) => name === 'moveTo' || name === 'lineTo')
      drawn.forEach(([, x, y]) => {
        expect(x).toBeGreaterThanOrEqual(0)
        expect(x).toBeLessThanOrEqual(512)
        expect(y).toBeGreaterThanOrEqual(0)
        expect(y).toBeLessThanOrEqual(512)
      })
      // no line reaches the joint between two slabs (a slab is 256 across, and starts 2 in from each joint)
      drawn.forEach(([, x, y]) => {
        ;[x, y].forEach((v) => expect(Math.min(v % 256, 256 - (v % 256))).toBeGreaterThanOrEqual(1.99))
      })
    })
  })

  it('has veins in marble, flecks in granite and layers in kota, and no veins in the others', () => {
    const lines = (kind) => {
      const { ctx, calls } = recorder()
      drawFloorPattern(ctx, kind)
      return calls.filter(([name]) => name === 'stroke').length
    }
    expect(lines('marble')).toBeGreaterThanOrEqual(SLABS_PER_SIDE * SLABS_PER_SIDE * 3)
    expect(lines('granite')).toBe(0)
    expect(lines('kota')).toBe(SLABS_PER_SIDE * SLABS_PER_SIDE * 5)
    const { ctx, calls } = recorder()
    drawFloorPattern(ctx, 'granite')
    expect(rects(calls).length).toBeGreaterThan(5000)
  })

  it('are floors a room can have, with a roughness each', () => {
    ;['marble', 'granite', 'kota'].forEach((kind) => {
      expect(FLOOR_MATERIALS.some((m) => m.key === kind)).toBe(true)
      expect(floorRoughness(kind)).toBeLessThan(floorRoughness('plain'))
    })
  })
})

describe('the floor pictures and how many metres each covers', () => {
  afterEach(() => vi.restoreAllMocks())
  // (jsdom has no canvas of its own: a drawing surface that takes pixels stands in, and writes down what it was given)
  const surface = () => {
    const put = []
    const own = { createImageData: (width, height) => ({ width, height, data: new Uint8ClampedArray(width * height * 4) }), putImageData: (image) => put.push(image) }
    const ctx = new Proxy(own, { get: (target, key) => (key in target ? target[key] : () => {}), set: () => true }) // (the older floors draw with rectangles and lines: all ignored)
    vi.spyOn(HTMLCanvasElement.prototype, 'getContext').mockReturnValue(ctx)
    return put
  }

  it('is one metre for the older floors and 2 to 3 metres for the four newer ones', () => {
    ;['wood', 'tile', 'carpet', 'marble', 'granite', 'kota', 'plain'].forEach((kind) => expect(floorTileMetres(kind)).toBe(1))
    expect(['concrete', 'flagstone', 'gravel', 'grass'].map(floorTileMetres)).toEqual([3, 3, 2, 3])
    ;['__proto__', 'constructor', undefined].forEach((kind) => expect(floorTileMetres(kind)).toBe(1))
  })

  it('repeats a texture once for every picture\'s worth of metres: a 6 m wide lawn shows two, a 6 m wide wood floor six', () => {
    surface()
    const lawn = createFloorTexture('grass', 6, 4.5)
    expect(lawn.repeat.toArray()).toEqual([2, 1.5])
    const flags = createFloorTexture('flagstone', 1, 1) // (a room whose texture coordinates run in metres)
    expect(flags.repeat.x).toBeCloseTo(1 / 3, 6)
    const wood = createFloorTexture('wood', 6, 4)
    expect(wood.repeat.toArray()).toEqual([6, 4]) // the older floors are as they were
    expect(createFloorTexture('tile', 1, 1).repeat.toArray()).toEqual([1, 1])
  })

  it('draws each kind once however many rooms have it, and another picture for another seed', () => {
    const put = surface()
    const a = createFloorTexture('gravel', 4, 4)
    const b = createFloorTexture('gravel', 6, 3)
    expect(a.image).toBe(b.image) // one canvas
    expect(put).toHaveLength(1)
    expect([a.image.width, a.image.height]).toEqual([512, 512])
    const other = createFloorTexture('gravel', 4, 4, { seed: 31 })
    expect(other.image).not.toBe(a.image)
    expect(put).toHaveLength(2)
    expect(createFloorTexture('gravel', 2, 2, { seed: 31 }).image).toBe(other.image)
    expect(createFloorTexture('gravel', 2, 2, { seed: defaultFloorSeed('gravel') }).image).toBe(a.image) // (asking for the usual seed is asking for the usual one)
  })

  it('takes a seed for the older floors too: the same one gives the same floor, another a different one', () => {
    const [a, b, c, d] = [recorder(), recorder(), recorder(), recorder()]
    drawFloorPattern(a.ctx, 'wood')
    drawFloorPattern(b.ctx, 'wood', defaultFloorSeed('wood'))
    drawFloorPattern(c.ctx, 'wood', 12)
    drawFloorPattern(d.ctx, 'wood', 12)
    expect(b.calls).toEqual(a.calls)
    expect(c.calls).not.toEqual(a.calls)
    expect(d.calls).toEqual(c.calls)
  })

  it('puts the pixels of a newer floor on the canvas whole, and says no when there is nothing to put them on', () => {
    const put = surface()
    const ctx = { createImageData: (width, height) => ({ data: new Uint8ClampedArray(width * height * 4) }), putImageData: (image) => put.push(image) }
    drawFloorPattern(ctx, 'concrete')
    expect(put[put.length - 1].data).toHaveLength(FLOOR_SURFACES.concrete.width * FLOOR_SURFACES.concrete.height * 4)
    expect(paintPixels({}, { width: 1, height: 1, data: new Uint8ClampedArray(4) })).toBe(false)
  })

  it('shows the whole picture of a floor in its small picture, in the floor colour', () => {
    surface()
    const calls = []
    const state = { fillStyle: '', globalCompositeOperation: '', imageSmoothingQuality: '' }
    const ctx = new Proxy(state, {
      get: (target, key) => (key in target ? target[key] : (...args) => calls.push([key, target.globalCompositeOperation, ...args])),
      set: (target, key, value) => ((target[key] = value), true),
    })
    const canvas = document.createElement('canvas')
    canvas.width = 44
    canvas.height = 44
    HTMLCanvasElement.prototype.getContext.mockReturnValue(ctx)
    expect(drawFloorPreview(canvas, 'grass', '#7ea653')).toBe(true)
    const draw = calls.find(([name]) => name === 'drawImage')
    expect(draw[1]).toBe('multiply')
    expect(draw.slice(3)).toEqual([0, 0, 44, 44])
    expect(state.fillStyle).toBe('#7ea653')
  })
})
