// The 3D model of the first bed (type 'bed', see furniture.js): a padded headboard, a base, a quilted mattress, a duvet and two pillows.
// Written in metres at its usual size (1.6 x 2.0 x 0.6); x runs across, y up from the floor and z to the foot of the bed (the headboard is at -z).
import { model3d } from './furnitureFittings'

export const BED_MODEL = model3d({ width: 1.6, depth: 2.0, height: 0.6 }, (m) => [
  ...m.grid([[-0.78, -0.72], [0.72, 0.78]], [0, 0.08], [[-0.97, -0.91], [0.91, 0.97]], 'wood'), // four short legs
  m.pad([-0.8, 0.8], [0.08, 0.26], [-1, 1], 'dim', { r: 0.03 }), // the base
  m.pad([-0.8, 0.8], [0.08, 0.6], [-1, -0.9], 'body', { r: 0.05, k: 0.02 }), // the padded headboard
  m.pad([-0.76, 0.76], [0.26, 0.42], [-0.9, 0.98], 'white', { mat: 'quilt', r: 0.05, k: 0.015 }), // the mattress
  m.pad([-0.78, 0.78], [0.38, 0.5], [-0.35, 1], 'body', { mat: 'cotton', r: 0.06, k: 0.025 }), // the duvet over the lower part, hanging over the sides
  m.pad([-0.7, -0.05], [0.42, 0.52], [-0.88, -0.38], 'white', { mat: 'cotton', r: 0.06, k: 0.05 }), // two pillows
  m.pad([0.05, 0.7], [0.42, 0.52], [-0.88, -0.38], 'white', { mat: 'cotton', r: 0.06, k: 0.05 }),
])
