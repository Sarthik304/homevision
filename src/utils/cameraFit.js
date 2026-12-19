// Where to put the 3D camera so a house fills the view instead of floating small in the middle of it.
// The house is a box (width x depth on the floor, `height` tall) centred on the origin. The camera
// looks at the box's centre from `direction` (default: from a corner, above) and is pulled back just
// far enough that every corner of the box is on screen, for the canvas's real shape — so a tall
// phone screen and a wide laptop screen each get the closest view that still shows everything.
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2]
const normalize = (v) => {
  const length = Math.hypot(...v)
  return [v[0] / length, v[1] / length, v[2] / length]
}

export function fitCameraToBox({ width, depth, height }, { fovDegrees, aspect, direction = [1, 1, 1], margin = 1.12 }) {
  const toCamera = normalize(direction)
  const forward = [-toCamera[0], -toCamera[1], -toCamera[2]]
  const right = normalize(cross(forward, [0, 1, 0]))
  const up = cross(right, forward)

  const tanVertical = Math.tan((fovDegrees * Math.PI) / 360) / margin
  const tanHorizontal = tanVertical * aspect

  let distance = 0
  for (const sx of [-1, 1]) {
    for (const sy of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const corner = [(sx * width) / 2, (sy * height) / 2, (sz * depth) / 2]
        const towardCamera = dot(corner, toCamera) // a corner nearer the camera has less distance to fit in
        const needed = Math.max(
          towardCamera + Math.abs(dot(corner, right)) / tanHorizontal,
          towardCamera + Math.abs(dot(corner, up)) / tanVertical
        )
        distance = Math.max(distance, needed)
      }
    }
  }

  const target = [0, height / 2, 0]
  return {
    distance,
    target,
    position: [target[0] + toCamera[0] * distance, target[1] + toCamera[1] * distance, target[2] + toCamera[2] * distance],
  }
}
