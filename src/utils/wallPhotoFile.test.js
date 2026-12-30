import { afterEach, describe, expect, it, vi } from 'vitest'
import { prepareWallPhoto } from './wallPhotoFile'
import { MAX_PAPER_CHARS } from './wallPapers'
import * as resize from './imageResize'

afterEach(() => vi.restoreAllMocks())
const photo = new File(['x'], 'a.jpg', { type: 'image/jpeg' })

describe('a photo chosen for a wall', () => {
  it('is shrunk to 1024 px and kept as it comes when that is short enough', async () => {
    const spy = vi.spyOn(resize, 'resizeImageFile').mockResolvedValue('data:image/jpeg;base64,SHORT')
    expect(await prepareWallPhoto(photo)).toBe('data:image/jpeg;base64,SHORT')
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenCalledWith(photo, { maxDimension: 1024, quality: 0.82 })
  })

  it('is shrunk once more, smaller, when it is still longer than a wallpaper may be', async () => {
    const spy = vi.spyOn(resize, 'resizeImageFile').mockResolvedValueOnce(`data:image/jpeg;base64,${'A'.repeat(MAX_PAPER_CHARS)}`).mockResolvedValueOnce('data:image/jpeg;base64,SMALL')
    expect(await prepareWallPhoto(photo)).toBe('data:image/jpeg;base64,SMALL')
    expect(spy.mock.calls[1][1]).toEqual({ maxDimension: 640, quality: 0.7 })
  })

  it('is refused, in plain words, when even that is too long, and when the file cannot be read as a picture', async () => {
    vi.spyOn(resize, 'resizeImageFile').mockResolvedValue(`data:image/jpeg;base64,${'A'.repeat(MAX_PAPER_CHARS)}`)
    await expect(prepareWallPhoto(photo)).rejects.toThrow('too detailed')
    vi.spyOn(resize, 'resizeImageFile').mockRejectedValue(new Error('Could not read that image.'))
    await expect(prepareWallPhoto(photo)).rejects.toThrow('Could not read that image.')
  })
})
