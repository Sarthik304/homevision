// The 3D model of the first bed (type 'bed', see furniture.js): the bed the sample home uses, built like a made-up bed from a shop. A padded
// headboard in three channels, an upholstered base on four wooden legs, a quilted mattress with a piped edge, a cotton duvet over the lower
// two thirds (hanging over the sides, with its top edge folded back to show the sheet), two large and two small pillows, an accent cushion
// and a throw across the foot. Written in metres at its usual size (1.6 x 2.0 x 0.6); x runs across, y up from the floor and z to the foot of
// the bed (the headboard is at -z). The bed's own colour drives the headboard, base and duvet; sheets and pillows stay white.
import { model3d } from './furnitureFittings'

export const BED_MODEL = model3d({ width: 1.6, depth: 2.0, height: 0.6 }, (m) => [
  ...m.grid([[-0.7, -0.64], [0.64, 0.7]], [0, 0.07], [[-0.9, -0.84], [0.89, 0.95]], 'wood'), // four short legs
  m.pad([-0.7, 0.7], [0.06, 0.2], [-0.89, 0.97], 'dim', { r: 0.035, k: 0.01 }), // the upholstered base
  ...[[-0.785, -0.265], [-0.262, 0.262], [0.265, 0.785]].map((x) => m.pad(x, [0.04, 0.575], [-0.975, -0.885], 'body', { mat: 'velvet', r: 0.035, k: 0.022 })), // the headboard, in three padded channels
  m.pad([-0.68, 0.68], [0.2, 0.34], [-0.87, 0.95], 'white', { mat: 'quilt', r: 0.05, k: 0.012 }), // the mattress
  ...m.grid([[-0.692, -0.678], [0.678, 0.692]], [0.305, 0.319], [[-0.78, 0.88]], 'dim', m.cyl, 'z'), // its piping, a thin darker cord along each top edge
  m.pad([-0.78, 0.78], [0.16, 0.41], [-0.3, 0.97], 'body', { mat: 'cotton', r: 0.07, k: 0.028 }), // the duvet over the lower part, hanging over the sides
  m.pad([-0.76, 0.76], [0.35, 0.44], [-0.33, -0.12], 'white', { mat: 'cotton', r: 0.04, k: 0.02 }), // its top edge, folded back to show the sheet
  m.pad([-0.67, -0.03], [0.33, 0.44], [-0.87, -0.5], 'white', { mat: 'cotton', r: 0.05, k: 0.04 }), // two large pillows against the headboard
  m.pad([0.03, 0.67], [0.33, 0.44], [-0.87, -0.5], 'white', { mat: 'cotton', r: 0.05, k: 0.04 }),
  m.pad([-0.55, -0.08], [0.4, 0.49], [-0.6, -0.34], 'white', { mat: 'cotton', r: 0.04, k: 0.035, ry: 4 }), // two smaller ones in front
  m.pad([0.08, 0.55], [0.4, 0.49], [-0.6, -0.34], 'white', { mat: 'cotton', r: 0.04, k: 0.035, ry: -4 }),
  m.pad([-0.21, 0.21], [0.4, 0.5], [-0.05, 0.22], 'gold', { mat: 'velvet', r: 0.04, k: 0.035, ry: 8 }), // an accent cushion
  m.pad([-0.78, 0.78], [0.33, 0.45], [0.5, 0.8], 'dim', { mat: 'fabric', r: 0.03, k: 0.012 }), // a folded throw across the foot, hanging over the sides
])
