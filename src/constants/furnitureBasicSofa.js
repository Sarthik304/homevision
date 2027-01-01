// The 3D model of the first sofa (type 'sofa', see furniture.js): a two-seater in woven cloth, with rolled arms, a deep back carrying two
// plump back cushions, two thick seat cushions with a seam between them, a scatter cushion in velvet, and tapered wooden legs.
// Written in metres at its usual size (2.0 x 0.9 x 0.8); x runs across, y up from the floor and z to the front (the back is at -z).
// Each soft part is written by how big it looks (see furnitureSoft.js), so the whole sofa stays inside its box.
import { model3d } from './furnitureFittings'
import { softKit } from './furnitureSoft'

export const SOFA_MODEL = model3d({ width: 2.0, depth: 0.9, height: 0.8 }, (m) => {
  const { cushion, legs } = softKit(m)
  return [
    ...legs([[-0.9, -0.36], [0.9, -0.36], [-0.9, 0.36], [0.9, 0.36]], { height: 0.12, top: 0.055, foot: 0.036 }),
    cushion([-0.99, 0.99], [0.12, 0.33], [-0.44, 0.44], 'dim', { r: 0.04, k: 0.008 }), // the base the cushions sit on
    cushion([-1, -0.79], [0.12, 0.62], [-0.45, 0.45], 'body', { r: 0.085, k: 0.014 }), // a rolled arm each side
    cushion([0.79, 1], [0.12, 0.62], [-0.45, 0.45], 'body', { r: 0.085, k: 0.014 }),
    cushion([-0.83, 0.83], [0.3, 0.78], [-0.45, -0.2], 'body', { r: 0.08, k: 0.014 }), // the deep back
    cushion([-0.8, -0.015], [0.3, 0.5], [-0.3, 0.45], 'body', { r: 0.07, k: 0.028 }), // two thick seat cushions, with a seam between them
    cushion([0.015, 0.8], [0.3, 0.5], [-0.3, 0.45], 'body', { r: 0.07, k: 0.028 }),
    cushion([-0.8, -0.015], [0.42, 0.8], [-0.33, -0.02], 'body', { r: 0.065, k: 0.04 }), // and two plump back cushions leaning on it
    cushion([0.015, 0.8], [0.42, 0.8], [-0.33, -0.02], 'body', { r: 0.065, k: 0.04 }),
    cushion([-0.78, -0.3], [0.49, 0.79], [-0.14, 0.05], 'cream', { mat: 'cotton', r: 0.02, k: 0.05, ry: 22 }), // one scatter cushion, turned a little
  ]
})
