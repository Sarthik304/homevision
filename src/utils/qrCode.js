// A QR code for a link: the squares it is made of, and a picture of them to show, save or print. The library that works
// the squares out is loaded the first time a code is wanted, so it costs nothing until then.

// the squares of a QR code for `text`, as rows of true (dark) and false; null when the text is too long for any code
export async function qrMatrix(text) {
  const { default: qrcode } = await import('qrcode-generator')
  const qr = qrcode(0, 'M') // the smallest size that holds it, with the middle level of repair (a creased printout still scans)
  try {
    qr.addData(text, 'Byte')
    qr.make()
  } catch {
    return null
  }
  const size = qr.getModuleCount()
  return Array.from({ length: size }, (_, row) => Array.from({ length: size }, (_, col) => qr.isDark(row, col)))
}

const QUIET_ZONE = 4 // squares of white round the code, which a scanner needs to find its edges

// the code as a PNG data URL, each square `cell` pixels across (at least 3 for the smallest codes to scan from a screen)
export async function qrPng(text, { cell = 8 } = {}) {
  const matrix = await qrMatrix(text)
  if (!matrix) return null
  const side = (matrix.length + 2 * QUIET_ZONE) * cell
  const canvas = document.createElement('canvas')
  canvas.width = side
  canvas.height = side
  const ctx = canvas.getContext('2d')
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, side, side)
  ctx.fillStyle = '#000'
  matrix.forEach((row, r) =>
    row.forEach((dark, c) => {
      if (dark) ctx.fillRect((c + QUIET_ZONE) * cell, (r + QUIET_ZONE) * cell, cell, cell)
    })
  )
  return canvas.toDataURL('image/png')
}
