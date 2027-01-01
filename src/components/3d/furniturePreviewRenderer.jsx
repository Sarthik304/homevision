import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { createRoot, extend, flushSync } from '@react-three/fiber'
import { PREVIEW_ASPECT, PREVIEW_FOV, PREVIEW_HEIGHT, PREVIEW_WIDTH, fitCamera, pieceBox, previewKey, viewFor } from '../../utils/previewFrame'
import PreviewScene from './PreviewScene'
import { disposeStageTextures } from './previewFadeTexture'

// The one graphics context behind every picture of the furniture picker (utils/previewService.js decides when it is used and when it is given
// back): a canvas that is never on the page, made the first time a picture is wanted. A piece is put on the stage, drawn once, read back as a
// picture with a clear background, and the next one takes its place, so a list of ninety pieces uses one context, not ninety. `release()` gives the
// context back and the next picture makes it again. What is drawn is the 3D view's own (FurnitureParts and the soft parts), lit by fixed lights.

const ENVIRONMENT_STRENGTH = 0.55 // the soft reflected room that metal, glass and varnish pick up

extend(THREE) // (what a <Canvas> does itself: this drawing has no <Canvas>, so the <mesh> and <directionalLight> of its scene need it)

let live = null // { canvas, root, store, camera, environment, lost }

function create() {
  const canvas = document.createElement('canvas')
  canvas.width = PREVIEW_WIDTH
  canvas.height = PREVIEW_HEIGHT
  const camera = new THREE.PerspectiveCamera(PREVIEW_FOV, PREVIEW_ASPECT, 0.1, 100)
  camera.manual = true // (it is set for every piece below, the library must leave it alone)
  const root = createRoot(canvas)
  root
    .configure({
      gl: { alpha: true, antialias: true, preserveDrawingBuffer: true, powerPreference: 'low-power' },
      frameloop: 'never', // (a picture is drawn when asked for, see draw)
      dpr: 1,
      shadows: 'percentage',
      size: { width: PREVIEW_WIDTH, height: PREVIEW_HEIGHT, top: 0, left: 0 },
      camera,
    })
    .catch(() => {}) // (the failure is thrown by render just below, where it is handled)
  const store = root.render(null) // throws when the browser would not give a graphics context
  return { canvas, root, store, camera, environment: null, lost: false }
}

function ensure() {
  if (live?.lost) release()
  if (live) return live
  const made = create()
  live = made
  try {
    const { gl, scene } = made.store.getState()
    gl.setClearColor(0x000000, 0) // (a clear background: the picture sits on whatever the card is)
    const generator = new THREE.PMREMGenerator(gl)
    made.environment = generator.fromScene(new RoomEnvironment(), 0.04)
    generator.dispose()
    scene.environment = made.environment.texture
    scene.environmentIntensity = ENVIRONMENT_STRENGTH
    made.canvas.addEventListener('webglcontextlost', (event) => {
      event.preventDefault()
      made.lost = true
    })
  } catch (error) {
    release()
    throw error
  }
  return made
}

// -> a promise of the picture of `preset`, as a PNG data URL with a clear background; rejects when it cannot be drawn. The graphics card first compiles
// the programs the piece needs beside the page (slow the first time a kind of material is seen), so that the page does not stop for it.
async function draw(preset) {
  const made = ensure()
  const box = pieceBox(preset)
  const fit = fitCamera(box, viewFor(preset, box))
  const { camera } = made
  camera.fov = fit.fov
  camera.near = fit.near
  camera.far = fit.far
  camera.aspect = PREVIEW_ASPECT
  camera.position.set(...fit.position)
  camera.lookAt(...fit.target)
  camera.updateProjectionMatrix()
  camera.updateMatrixWorld()
  // (a new piece is built from nothing each time, and flushed at once so it is on the stage when the frame is drawn)
  flushSync(() => {
    made.root.render(<PreviewScene key={previewKey(preset)} preset={preset} />)
  })
  const { gl, scene } = made.store.getState()
  if (gl.extensions.has('KHR_parallel_shader_compile')) await gl.compileAsync(scene, camera) // (without it the programs are compiled when first drawn)
  if (made !== live || made.lost) throw new Error('the graphics context was given back or lost')
  made.store.getState().advance(performance.now() / 1000, false)
  return made.canvas.toDataURL('image/png')
}

function release() {
  const made = live
  live = null
  if (!made) return
  try {
    made.environment?.dispose()
    disposeStageTextures()
    made.root.unmount() // (the library empties the stage, then disposes the renderer and gives the graphics context back)
  } catch {
    // (giving it back is best effort)
  }
}

// makes the graphics context now (so that a browser that will not give one is found out before any picture is asked for, by this throwing) and hands back the drawing
function open() {
  ensure()
  return renderer
}

const renderer = { open, draw, release }
export default renderer
