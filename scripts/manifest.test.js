import { describe, expect, it } from 'vitest'
import { existsSync, readFileSync } from 'node:fs'

// what a browser needs to offer "install": a name, a start page, standalone display and real icons (192 and 512, one maskable)
const manifest = JSON.parse(readFileSync(new URL('../public/manifest.webmanifest', import.meta.url), 'utf8'))
const sizeOf = (file) => {
  const png = readFileSync(new URL(`../public${file}`, import.meta.url))
  return `${png.readUInt32BE(16)}x${png.readUInt32BE(20)}`
}

describe('the web app manifest', () => {
  it('names the app and opens it as its own window from the start page', () => {
    expect(manifest.name).toBe('HomeVision')
    expect(manifest.start_url).toBe('/')
    expect(manifest.scope).toBe('/')
    expect(manifest.display).toBe('standalone')
  })

  it('points at icons that exist and are the size they say', () => {
    manifest.icons.forEach((icon) => {
      expect(existsSync(new URL(`../public${icon.src}`, import.meta.url))).toBe(true)
      expect(sizeOf(icon.src)).toBe(icon.sizes)
    })
    const sizes = manifest.icons.map((icon) => icon.sizes)
    expect(sizes).toContain('192x192')
    expect(sizes).toContain('512x512')
    expect(manifest.icons.some((icon) => icon.purpose === 'maskable')).toBe(true)
  })

  it('is linked from the page', () => {
    expect(readFileSync(new URL('../index.html', import.meta.url), 'utf8')).toContain('rel="manifest" href="/manifest.webmanifest"')
  })
})
