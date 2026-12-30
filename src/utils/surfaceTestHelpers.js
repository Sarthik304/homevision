// Measuring a drawn surface ({ width, height, data: RGBA bytes }) without a canvas, for the tests of utils/wallSurfaces.js and utils/floorSurfaces.js.

// the average of red, green and blue, each from 0 to 1
export function channelMeans({ width, height, data }) {
  const sums = [0, 0, 0]
  for (let i = 0; i < width * height; i++) for (let c = 0; c < 3; c++) sums[c] += data[i * 4 + c]
  return sums.map((s) => s / (width * height) / 255)
}

// the light level of every pixel, 0 to 1
export function lumaOf({ width, height, data }) {
  const out = new Float32Array(width * height)
  for (let i = 0; i < out.length; i++) out[i] = (0.2126 * data[i * 4] + 0.7152 * data[i * 4 + 1] + 0.0722 * data[i * 4 + 2]) / 255
  return out
}

export const spreadOf = (values) => {
  const mean = values.reduce((a, b) => a + b, 0) / values.length
  return Math.sqrt(values.reduce((a, b) => a + (b - mean) ** 2, 0) / values.length)
}

// the average light level of each row, and of each column
export function profiles(luma, width, height) {
  const rows = Array.from({ length: height }, (_, y) => {
    let sum = 0
    for (let x = 0; x < width; x++) sum += luma[y * width + x]
    return sum / width
  })
  const columns = Array.from({ length: width }, (_, x) => {
    let sum = 0
    for (let y = 0; y < height; y++) sum += luma[y * width + x]
    return sum / height
  })
  return { rows, columns }
}

// How much of a jump there is where the picture's right edge meets its left, and its bottom edge its top, as a multiple of the usual step between
// neighbouring columns or rows inside the picture. About 1 for a picture that repeats with no seam; a picture that does not wrap has a jump as big
// as the difference between any two places in it, which is many times more.
export function seamRatios(luma, width, height) {
  let acrossSeam = 0
  let acrossInside = 0
  for (let y = 0; y < height; y++) {
    acrossSeam += Math.abs(luma[y * width] - luma[y * width + width - 1])
    for (let x = 0; x < width - 1; x++) acrossInside += Math.abs(luma[y * width + x + 1] - luma[y * width + x])
  }
  let downSeam = 0
  let downInside = 0
  for (let x = 0; x < width; x++) {
    downSeam += Math.abs(luma[x] - luma[(height - 1) * width + x])
    for (let y = 0; y < height - 1; y++) downInside += Math.abs(luma[(y + 1) * width + x] - luma[y * width + x])
  }
  return {
    across: acrossSeam / height / (acrossInside / (height * (width - 1)) || 1),
    down: downSeam / width / (downInside / (width * (height - 1)) || 1),
  }
}

// the share of pixels that are visibly different between two drawings
export function differingShare(a, b, by = 6) {
  let count = 0
  for (let i = 0; i < a.width * a.height; i++) if (Math.abs(a.data[i * 4] - b.data[i * 4]) + Math.abs(a.data[i * 4 + 1] - b.data[i * 4 + 1]) + Math.abs(a.data[i * 4 + 2] - b.data[i * 4 + 2]) > by) count++
  return count / (a.width * a.height)
}

// (a loop, because a picture is too long a list to spread into Math.min, and too long for toEqual to compare quickly)
export const minOf = (values) => values.reduce((low, v) => (v < low ? v : low), Infinity)
export function sameBytes(a, b) {
  if (a.length !== b.length) return false
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) return false
  return true
}
// how many different values a channel (0 red, 1 green, 2 blue) takes
export function tonesIn({ width, height, data }, channel = 0) {
  const seen = new Set()
  for (let i = 0; i < width * height; i++) seen.add(data[i * 4 + channel])
  return seen.size
}
