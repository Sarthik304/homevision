// The 3D model of the first sofa (type 'sofa', see furniture.js): an upholstered two-seater with arms, a back, seat and back cushions.
// Written in metres at its usual size (2.0 x 0.9 x 0.8); x runs across, y up from the floor and z to the front (the back is at -z).
import { model3d } from './furnitureFittings'

export const SOFA_MODEL = model3d({ width: 2.0, depth: 0.9, height: 0.8 }, (m) => [
  ...m.grid([[-0.96, -0.9], [0.9, 0.96]], [0, 0.1], [[-0.42, -0.36], [0.36, 0.42]], 'wood'), // four short legs
  m.pad([-1, 1], [0.1, 0.3], [-0.45, 0.45], 'dim', { r: 0.03 }), // the base
  m.pad([-1, -0.82], [0.1, 0.6], [-0.45, 0.45], 'body', { r: 0.07, k: 0.012 }), // an arm each side
  m.pad([0.82, 1], [0.1, 0.6], [-0.45, 0.45], 'body', { r: 0.07, k: 0.012 }),
  m.pad([-0.82, 0.82], [0.3, 0.8], [-0.45, -0.27], 'body', { r: 0.07, k: 0.02 }), // the back
  m.pad([-0.82, -0.005], [0.3, 0.48], [-0.27, 0.45], 'body', { r: 0.05, k: 0.03 }), // two seat cushions
  m.pad([0.005, 0.82], [0.3, 0.48], [-0.27, 0.45], 'body', { r: 0.05, k: 0.03 }),
  m.pad([-0.8, -0.01], [0.48, 0.78], [-0.27, -0.09], 'pale', { r: 0.06, k: 0.035 }), // and two back cushions, a shade lighter
  m.pad([0.01, 0.8], [0.48, 0.78], [-0.27, -0.09], 'pale', { r: 0.06, k: 0.035 }),
])
