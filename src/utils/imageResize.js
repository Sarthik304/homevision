// the size an image of width x height shrinks to so its longer side is at most `maxDimension`
// (never enlarged), keeping its proportions
export function fitWithin(width, height, maxDimension) {
  const scale = Math.min(1, maxDimension / Math.max(width, height))
  return { width: Math.max(1, Math.round(width * scale)), height: Math.max(1, Math.round(height * scale)) }
}

// reads an image file and shrinks it with a canvas, returning a JPEG data URL. Phone photos are
// several MB each — resizing before they're stored keeps saved designs and 3D textures small.
export function resizeImageFile(file, { maxDimension, quality }) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader()
    reader.onerror = () => reject(new Error('Could not read that file.'))
    reader.onload = () => {
      const img = new Image()
      img.onerror = () => reject(new Error('Could not read that image.'))
      img.onload = () => {
        const { width, height } = fitWithin(img.width, img.height, maxDimension)
        const canvas = document.createElement('canvas')
        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        ctx.fillStyle = '#ffffff' // JPEG has no transparency; keep see-through PNGs from turning black
        ctx.fillRect(0, 0, width, height)
        ctx.drawImage(img, 0, 0, width, height)
        resolve(canvas.toDataURL('image/jpeg', quality))
      }
      img.src = reader.result
    }
    reader.readAsDataURL(file)
  })
}
