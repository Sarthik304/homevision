import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { GLIDE_SECONDS, ROOM_VIEW, blendViews, directionOf, easeInOut, presetOf, roundView, viewOfBox } from '../../utils/cameraViews'
import { prefersReducedMotion } from '../../utils/reducedMotion'

const REFIT_AFTER_MS = 450 // how long the floors have to stop moving before the camera steps back to fit them all

// Moves the 3D view's camera to a chosen angle, for the Views control outside the canvas (it is handed `apiRef` to call):
//   pose()                          where the camera is now, { position, target }
//   goTo(view)                      swing to a saved view
//   goToPreset(key, box)            Corner / Top / Front / Side of the house box { width, depth, height, margin? }
//   goToBox(box, at)                look at one box (a room) standing on the floor at `at`, from above and a corner
// The camera glides there (or jumps, for someone who has asked their device for less motion), and stops as soon as the person takes
// hold of the view again. It also steps back to fit the house when the floors are lifted apart (`refitKey` changes), keeping the
// side the camera is on. A walk through the house (`paused`) takes the camera over, so any glide ends.
export default function CameraRig({ apiRef, paused = false, refitKey = 0, box }) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls)
  const invalidate = useThree((s) => s.invalidate)
  const glide = useRef(null) // { from, to, t } while the camera is on its way
  const latest = useRef({ box })
  latest.current = { box }

  useEffect(() => {
    if (!controls) return undefined
    const stop = () => {
      glide.current = null
    }
    controls.addEventListener('start', stop) // (orbiting, zooming or panning begins)
    return () => controls.removeEventListener('start', stop)
  }, [controls])

  useEffect(() => {
    if (paused) glide.current = null
  }, [paused])

  useEffect(() => {
    if (!controls) return undefined
    const pose = () => roundView({ position: camera.position.toArray(), target: controls.target.toArray() })
    // a view that is still coasting after a drag (the controls glide to a stop) would carry on turning under the move: let it stop first
    const settle = () => {
      const damping = controls.enableDamping
      controls.enableDamping = false
      controls.update()
      controls.enableDamping = damping
    }
    const goTo = (view, { instant = false } = {}) => {
      settle()
      if (instant || prefersReducedMotion()) {
        glide.current = null
        camera.position.set(...view.position)
        controls.target.set(...view.target)
        controls.update()
        invalidate()
        return
      }
      glide.current = { from: { position: camera.position.toArray(), target: controls.target.toArray() }, to: view, t: 0, startedAt: null }
      invalidate()
    }
    const lens = () => ({ fovDegrees: camera.fov, aspect: camera.aspect })
    const limits = () => ({ minDistance: controls.minDistance, maxDistance: controls.maxDistance })
    apiRef.current = {
      pose,
      goTo,
      goToPreset: (key, house) => {
        const { direction, margin } = presetOf(key)
        goTo(viewOfBox(house, direction, lens(), { limits: limits(), margin }))
      },
      goToBox: (room, at) => goTo(viewOfBox(room, ROOM_VIEW.direction, lens(), { at, limits: limits(), margin: ROOM_VIEW.margin })),
      refit: (house) => goTo(viewOfBox(house, directionOf({ position: camera.position.toArray(), target: controls.target.toArray() }), lens(), { limits: limits(), margin: house.margin })),
    }
    return () => {
      apiRef.current = null
    }
  }, [apiRef, camera, controls, invalidate])

  // the floors were lifted apart or put together: once they have stopped moving, step back (or in) so the whole house is in view
  const refitted = useRef(refitKey)
  useEffect(() => {
    if (refitted.current === refitKey) return undefined
    const timer = setTimeout(() => {
      refitted.current = refitKey
      if (!paused && latest.current.box) apiRef.current?.refit(latest.current.box)
    }, REFIT_AFTER_MS)
    return () => clearTimeout(timer)
  }, [refitKey, paused, apiRef])

  useFrame((state) => {
    const g = glide.current
    if (!g || !controls) return
    // by the clock, so a slow phone gets there in the same time with fewer steps; it starts from the first frame drawn, so a view that
    // had been sitting still (and drew nothing) does not skip the start of it
    const now = state.clock.elapsedTime
    if (g.startedAt === null) g.startedAt = now
    g.t = Math.min(1, (now - g.startedAt) / GLIDE_SECONDS)
    const view = blendViews(g.from, g.to, easeInOut(g.t))
    camera.position.set(...view.position)
    controls.target.set(...view.target)
    controls.update()
    if (g.t >= 1) glide.current = null
    else invalidate()
  })

  return null
}
