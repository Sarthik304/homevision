import { vi } from 'vitest'

// A plain room in metres with its four walls on and nothing in it, for tests; `extra` is laid over it.
export const box = (id, name, x, y, width, height, extra = {}) => ({
  id,
  name,
  shape: 'rect',
  x,
  y,
  width,
  height,
  rotation: 0,
  walls: { top: true, bottom: true, left: true, right: true },
  wallColors: {},
  doors: [],
  windows: [],
  pictures: [],
  interiorWalls: [],
  furniture: [],
  ...extra,
})

// Stands in for the browser saving a file: what is made, the name it is given, and how often the link is clicked.
export const captureDownload = () => {
  const saved = { blob: null, name: null, href: null, clicks: 0 }
  URL.createObjectURL = vi.fn((made) => ((saved.blob = made), 'blob:test'))
  URL.revokeObjectURL = vi.fn()
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(function click() {
    Object.assign(saved, { name: this.download, href: this.href, clicks: saved.clicks + 1 })
  })
  return saved
}
