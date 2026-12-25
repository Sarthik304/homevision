import { describe, expect, it } from 'vitest'
import { qrMatrix } from './qrCode'

const LINK = 'https://homevision-beta.vercel.app/?design=0a1b2c3d-1111-2222-3333-444455556666'

// the 7 x 7 finder pattern every QR code has in three corners: a dark ring, a light ring, a dark centre
const isFinder = (matrix, top, left) =>
  Array.from({ length: 7 }, (_, r) => Array.from({ length: 7 }, (_, c) => matrix[top + r][left + c])).every((row, r) =>
    row.every((dark, c) => dark === (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4)))
  )

describe('qrMatrix', () => {
  it('makes a square of squares of a size QR codes come in (21, 25, 29 … : 4 x version + 17)', async () => {
    const matrix = await qrMatrix(LINK)
    expect(matrix.length).toBeGreaterThanOrEqual(21)
    expect((matrix.length - 17) % 4).toBe(0)
    matrix.forEach((row) => expect(row).toHaveLength(matrix.length))
  })

  it('has the three finder patterns a scanner looks for, and not a fourth corner', async () => {
    const matrix = await qrMatrix(LINK)
    const n = matrix.length
    expect(isFinder(matrix, 0, 0)).toBe(true)
    expect(isFinder(matrix, 0, n - 7)).toBe(true)
    expect(isFinder(matrix, n - 7, 0)).toBe(true)
    expect(isFinder(matrix, n - 7, n - 7)).toBe(false)
  })

  it('is the same for the same link and different for another', async () => {
    expect(await qrMatrix(LINK)).toEqual(await qrMatrix(LINK))
    expect(await qrMatrix(LINK)).not.toEqual(await qrMatrix(LINK.replace('0a1b', '9f8e')))
  })

  it('grows for a longer link, and gives nothing for one no code can hold', async () => {
    const short = await qrMatrix('https://a.co/?d=1')
    expect((await qrMatrix(LINK)).length).toBeGreaterThan(short.length)
    expect(await qrMatrix('x'.repeat(4000))).toBeNull()
  })
})
