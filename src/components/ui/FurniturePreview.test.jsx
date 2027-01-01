// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, render } from '@testing-library/react'
import { FURNITURE_PRESETS } from '../../constants/furniture'
import { previewService } from '../../utils/previewService'
import FurniturePreview from './FurniturePreview'

const piece = (type) => FURNITURE_PRESETS.find((p) => p.type === type)
const PICTURE = 'data:image/png;base64,AAAA'

describe('FurniturePreview where no 3D drawing is available (as here: jsdom has no WebGL)', () => {
  it('is a swatch of the piece\'s colour, in a box that is always four to three', () => {
    const { container } = render(<FurniturePreview preset={piece('sofa')} size={80} />)
    const box = container.querySelector('[data-furniture-preview]')
    expect(box).toHaveAttribute('aria-hidden', 'true')
    expect(box).toHaveAttribute('data-furniture-picture', 'swatch')
    expect(box.style.width).toBe('80px')
    expect(box.style.height).toBe('60px')
    expect(box.style.background).toBe('rgb(199, 125, 255)') // (#c77dff)
    expect(box.querySelector('img')).toBeNull()
  })

  it('keeps its box whatever the size asked for', () => {
    const { container } = render(<FurniturePreview preset={piece('bed')} size={56} />)
    const box = container.querySelector('[data-furniture-preview]')
    expect([box.style.width, box.style.height]).toEqual(['56px', '42px'])
  })

  it('draws a plain box icon for the item you give a name and size to', () => {
    const { container } = render(<FurniturePreview preset={piece('custom')} />)
    const box = container.querySelector('[data-furniture-preview]')
    expect(box).toHaveAttribute('data-furniture-picture', 'icon')
    expect(box.querySelector('svg')).not.toBeNull()
  })

  it('asks for no picture at all, and loads no 3D code', () => {
    render(<FurniturePreview preset={piece('sofa')} />)
    expect(previewService.stats().loaded).toBe(false)
    expect(previewService.stats().waiting).toBe(0)
  })
})

describe('FurniturePreview with pictures', () => {
  let subscribers
  let made
  beforeEach(() => {
    subscribers = new Set()
    made = new Map()
    vi.spyOn(previewService, 'peek').mockImplementation((preset) => made.get(preset.type))
    vi.spyOn(previewService, 'subscribe').mockImplementation((preset, callback) => {
      subscribers.add(callback)
      return () => subscribers.delete(callback)
    })
    vi.spyOn(previewService, 'want').mockImplementation(() => vi.fn())
  })
  afterEach(() => {
    vi.restoreAllMocks()
    delete globalThis.IntersectionObserver
  })

  it('shows the picture of a piece that has been made, at once', () => {
    made.set('sofa', PICTURE)
    const { container } = render(<FurniturePreview preset={piece('sofa')} size={64} />)
    const box = container.querySelector('[data-furniture-preview]')
    expect(box).toHaveAttribute('data-furniture-picture', 'ready')
    const img = box.querySelector('img')
    expect(img).toHaveAttribute('src', PICTURE)
    expect(img).toHaveAttribute('alt', '')
    expect(img.style.opacity).toBe('1')
    expect(previewService.want).not.toHaveBeenCalled()
    expect([box.style.width, box.style.height]).toEqual(['64px', '48px']) // (the same box as the swatch's)
  })

  it('asks for the picture of a piece on the screen, and swaps the swatch for it when it arrives', () => {
    const { container } = render(<FurniturePreview preset={piece('sofa')} />)
    expect(previewService.want).toHaveBeenCalledTimes(1)
    expect(previewService.want.mock.calls[0][0].type).toBe('sofa')
    expect(container.querySelector('img')).toBeNull()
    act(() => {
      made.set('sofa', PICTURE)
      subscribers.forEach((callback) => callback())
    })
    expect(container.querySelector('img')).toHaveAttribute('src', PICTURE)
  })

  it('stops asking when it leaves the page', () => {
    const stop = vi.fn()
    previewService.want.mockImplementation(() => stop)
    const { unmount } = render(<FurniturePreview preset={piece('sofa')} />)
    expect(stop).not.toHaveBeenCalled()
    unmount()
    expect(stop).toHaveBeenCalledTimes(1)
  })

  it('does not ask for the item with no shape', () => {
    render(<FurniturePreview preset={piece('custom')} />)
    expect(previewService.want).not.toHaveBeenCalled()
  })

  it('asks only while the card is on the screen, so a long list makes pictures for what is seen', () => {
    const stop = vi.fn()
    previewService.want.mockImplementation(() => stop)
    let report
    globalThis.IntersectionObserver = class {
      constructor(callback) {
        report = callback
      }
      observe() {}
      disconnect() {}
    }
    const { unmount } = render(<FurniturePreview preset={piece('sofa')} />)
    expect(previewService.want).not.toHaveBeenCalled() // (below the fold)
    act(() => report([{ isIntersecting: true }]))
    expect(previewService.want).toHaveBeenCalledTimes(1)
    act(() => report([{ isIntersecting: false }])) // (scrolled away before its turn)
    expect(stop).toHaveBeenCalledTimes(1)
    unmount()
  })
})
