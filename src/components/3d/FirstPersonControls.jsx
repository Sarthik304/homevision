import { useEffect, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Euler, Quaternion, Raycaster, Vector2 } from 'three'
import { PLAYER_RADIUS, RUN_SPEED, WALK_SPEED, resolveCollisions } from '../../utils/walkGeometry'
import { ARRIVED_WITHIN, floorPointFromRay, steerToward } from '../../utils/walkSteering'
import { levelElevation } from '../../constants/levels'
import { groundHeightAt, levelAtHeight } from '../../utils/walkLevels'
import { JUMP_BUFFER, ceilingOver, eyeHeightAt, platformTopAt, stepVertical } from '../../utils/walkJump'
import { pickDoor } from '../../utils/doorInteraction'
import { pickWalkTarget } from '../../utils/walkTapTarget'

// Dragging "grabs the world", like the orbit view: drag right and the scene turns right with the
// cursor, drag down and it tips down (so you look up). Flip the sign here to get game-style
// mouse-look instead.
const LOOK_SENSITIVITY = 0.004 // radians per dragged pixel
const LOOK_SMOOTHING = 22 // how fast the view catches up to where you dragged (higher = snappier)
const GROUND_SMOOTHING = 12 // how quickly your eyes follow the ground up and down a flight
const MOVE_SMOOTHING = 9 // how fast walking speeds up / slows down (higher = snappier)
const TURN_SPEED = 1.8 // radians/second for the left/right arrow keys
const MAX_PITCH = 1.2 // radians, how far up/down you can look
// The walking view is set by its HORIZONTAL angle — how wide the picture looks, whatever the shape of
// the window — and the vertical angle three.js wants is worked out from the canvas each frame. (A
// fixed vertical angle looks zoomed in on a tall/narrow window and fisheye on a wide one.) The scroll
// wheel adjusts it live within the limits below.
const WALK_HFOV = 100 // degrees; ~90 feels like a typical game, higher shows more of the room
const MIN_HFOV = 60
const MAX_HFOV = 120
const WHEEL_FOV_STEP = 0.05 // degrees per wheel unit — scroll up zooms in, down zooms out
const toRadians = (deg) => (deg * Math.PI) / 180
// vertical field of view (degrees) that gives `hfov` across a canvas `aspect` (width / height) wide
const verticalFov = (hfov, aspect) => (2 * Math.atan(Math.tan(toRadians(hfov) / 2) / aspect) * 180) / Math.PI
const TAP_TURN_SPEED = 5 // radians/second the view swings round toward a tapped spot
const TAP_STALL_SECONDS = 1.2 // give up on a tapped spot when no closer after this long (a wall in the way)
const raycaster = new Raycaster()
const ENTER_SECONDS = 0.8 // glide from the orbit view down to eye height
const EXIT_SECONDS = 0.6 // and back out again
const MAX_FRAME_DT = 0.05 // seconds — caps a long frame so one lag spike can't step through a wall

const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
const smoothstep = (t) => t * t * (3 - 2 * t)
// frame-rate independent "move a fraction of the remaining distance" factor
const catchUp = (rate, dt) => 1 - Math.exp(-rate * dt)
const HANDLED_KEYS = new Set(['Space', 'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'ShiftLeft', 'ShiftRight'])

// Mounted only while walking (HouseViewer keeps it mounted through the exit glide), so
// mounting/unmounting is the whole enter/exit: it takes the camera over (eye height, wider FOV)
// and hands it back exactly where the orbit view left it. Looking (drag) and touch movement arrive
// through the two refs HouseViewer's overlay writes into; keyboard movement is read here directly.
// In dark mode the lights are set for looking at the house from outside, and the ceilings shut them out of the
// rooms: walking inside would be nearly black. So, in dark mode only, a soft warm lamp goes with you.
const DEFAULT_LAMP_COLOR = '#ffe2b8' // (the colour choice in the lighting menu tints it)
const LAMP_INTENSITY = 5
const LAMP_REACH = 12 // metres
const LAMP_HEIGHT = 0.4 // metres above the eyes: it lights the ceiling and walls, not just what is in front of you

export default function FirstPersonControls({ start, segmentsByLevel, platforms = [], stairs, offset, leaving, onLeft, moveInputRef, lookInputRef, presenceRef, doorSpots = [], onNearDoor, onToggleDoor, darkMode = false, lampColor = DEFAULT_LAMP_COLOR }) {
  const camera = useThree((s) => s.camera)
  const controls = useThree((s) => s.controls)
  const scene = useThree((s) => s.scene)
  // look: `yaw`/`pitch` are where the drag says to face, `viewYaw`/`viewPitch` chase them each frame
  const player = useRef({ x: start.x, z: start.z, yaw: start.yaw ?? 0, pitch: 0, viewYaw: start.yaw ?? 0, viewPitch: 0, vForward: 0, vStrafe: 0, hfov: WALK_HFOV, ground: levelElevation(start.level ?? 0), vy: 0, air: false, perch: false, target: null, targetBest: Infinity, targetStalled: 0 })
  const keys = useRef(new Set())
  const saved = useRef(null)
  const enterT = useRef(0)
  const exit = useRef(null)
  const scratch = useRef({ euler: new Euler(0, 0, 0, 'YXZ'), quat: new Quaternion() })
  const lamp = useRef(null)
  const latest = useRef({ segmentsByLevel, platforms, stairs, offset, leaving, onLeft, doorSpots, onNearDoor, onToggleDoor })
  latest.current = { segmentsByLevel, platforms, stairs, offset, leaving, onLeft, doorSpots, onNearDoor, onToggleDoor }
  const nearDoor = useRef(null) // the id of the doorway E would open or shut right now
  const jumpWish = useRef(0) // seconds left on a jump asked for and not yet taken (space, or the Jump button)

  // while developing, the walker's state and the scene are reachable from the browser console (and from
  // automated tests), so a test can read where you are, turn you to face something, and look at what you see.
  // Not present in the production build.
  useEffect(() => {
    if (!import.meta.env.DEV) return undefined
    window.__homevisionWalk = player.current
    window.__homevisionScene = scene
    return () => {
      delete window.__homevisionWalk
      delete window.__homevisionScene
    }
  }, [scene])

  // tell the scene where you are while you walk (doors swing open as you come near), and that you are gone when you leave
  useEffect(() => {
    const presence = presenceRef.current
    return () => {
      presence.active = false
    }
  }, [presenceRef])

  useEffect(() => {
    saved.current = {
      position: camera.position.clone(),
      quaternion: camera.quaternion.clone(),
      target: controls?.target?.clone(),
      fov: camera.fov,
    }
    const restore = saved.current

    const isTyping = (target) => target instanceof HTMLElement && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName)
    const onKeyDown = (e) => {
      if (isTyping(e.target)) return
      if (e.code === 'KeyE') {
        // opens or shuts the door you are at (a held key does it once, not over and over)
        if (!e.repeat && !latest.current.leaving && nearDoor.current) latest.current.onToggleDoor?.(nearDoor.current)
        e.preventDefault()
        return
      }
      if (!HANDLED_KEYS.has(e.code)) return
      e.preventDefault()
      if (e.code === 'Space') {
        if (!e.repeat) jumpWish.current = JUMP_BUFFER
        return
      }
      keys.current.add(e.code)
    }
    const onKeyUp = (e) => {
      // (a button left focused by the click that began the walk would otherwise be pressed by the space bar's release)
      if (e.code === 'Space' && !isTyping(e.target)) e.preventDefault()
      keys.current.delete(e.code)
    }
    const clearKeys = () => keys.current.clear() // a key released while the tab is hidden never sends keyup
    window.addEventListener('keydown', onKeyDown)
    window.addEventListener('keyup', onKeyUp)
    window.addEventListener('blur', clearKeys)

    const heldKeys = keys.current
    return () => {
      window.removeEventListener('keydown', onKeyDown)
      window.removeEventListener('keyup', onKeyUp)
      window.removeEventListener('blur', clearKeys)
      heldKeys.clear()
      camera.fov = restore.fov
      camera.position.copy(restore.position)
      camera.quaternion.copy(restore.quaternion)
      camera.updateProjectionMatrix()
      if (controls && restore.target) {
        controls.target.copy(restore.target)
        controls.update() // re-aims the camera at the orbit target
      }
    }
  }, [camera, controls])

  useFrame((_, delta) => {
    const origin = saved.current
    if (!origin) return
    const dt = Math.min(delta, MAX_FRAME_DT)
    const p = player.current
    const { euler, quat } = scratch.current

    // leaving: glide from wherever the walk ended back to the orbit pose, then hand over
    if (latest.current.leaving) {
      if (!exit.current) {
        exit.current = { t: 0, position: camera.position.clone(), quaternion: camera.quaternion.clone(), fov: camera.fov, done: false }
      }
      const out = exit.current
      out.t = Math.min(1, out.t + dt / EXIT_SECONDS)
      const e = smoothstep(out.t)
      camera.position.lerpVectors(out.position, origin.position, e)
      camera.quaternion.slerpQuaternions(out.quaternion, origin.quaternion, e)
      camera.fov = out.fov + (origin.fov - out.fov) * e
      camera.updateProjectionMatrix()
      if (out.t >= 1 && !out.done) {
        out.done = true
        latest.current.onLeft()
      }
      return
    }

    const entering = enterT.current < 1
    if (entering) enterT.current = Math.min(1, enterT.current + dt / ENTER_SECONDS)

    const held = keys.current
    const look = lookInputRef.current
    const move = moveInputRef.current

    const turn = (held.has('ArrowLeft') ? 1 : 0) - (held.has('ArrowRight') ? 1 : 0)
    const dragged = look.dx !== 0 || look.dy !== 0
    p.yaw += turn * TURN_SPEED * dt + look.dx * LOOK_SENSITIVITY
    p.pitch = clamp(p.pitch + look.dy * LOOK_SENSITIVITY, -MAX_PITCH, MAX_PITCH)
    look.dx = 0
    look.dy = 0
    p.hfov = clamp(p.hfov + (look.zoom ?? 0) * WHEEL_FOV_STEP, MIN_HFOV, MAX_HFOV)
    look.zoom = 0
    // the view eases toward the drag instead of jumping, which hides the uneven rate pointer events arrive at
    const lookStep = catchUp(LOOK_SMOOTHING, dt)
    p.viewYaw += (p.yaw - p.viewYaw) * lookStep
    p.viewPitch += (p.pitch - p.viewPitch) * lookStep

    // walking speed eases in and out the same way; frozen while the camera is still gliding in
    let wantForward = 0
    let wantStrafe = 0
    if (!entering) {
      wantForward = (held.has('KeyW') || held.has('ArrowUp') ? 1 : 0) - (held.has('KeyS') || held.has('ArrowDown') ? 1 : 0) + move.forward
      wantStrafe = (held.has('KeyD') ? 1 : 0) - (held.has('KeyA') ? 1 : 0) + move.strafe
      const magnitude = Math.hypot(wantForward, wantStrafe)
      if (magnitude > 1) {
        // diagonals (and keyboard + touch together) shouldn't be faster than straight ahead
        wantForward /= magnitude
        wantStrafe /= magnitude
      }
    }
    // a tap on a room of the map: stand there, facing the way it asks (a house-coordinate spot and a yaw), standing still
    const jump = look.teleport
    if (jump && !entering) {
      look.teleport = null // (a tap during the glide down from the orbit view waits for it to end)
      p.x = jump.x
      p.z = jump.z
      p.yaw = jump.yaw
      p.viewYaw = jump.yaw
      p.pitch = 0
      p.viewPitch = 0
      p.vForward = 0
      p.vStrafe = 0
      p.vy = 0
      p.air = false
      p.perch = false
      p.target = null
    }
    // a double-tap: stop, and edit the wall or the thing under the finger (what a double-click does in the 3D view)
    const doubleTap = look.doubleTap
    look.doubleTap = null
    if (doubleTap && !entering) {
      p.target = null
      raycaster.setFromCamera(new Vector2(doubleTap.x, doubleTap.y), camera)
      const picked = pickWalkTarget(raycaster.intersectObjects(scene.children, true))
      picked?.act({ ray: raycaster.ray.clone(), point: picked.hit.point, clientX: doubleTap.clientX, clientY: doubleTap.clientY })
    }
    // tap-to-walk: a tap on the floor sets a spot to walk to; any key, joystick push or look-drag cancels it
    const tap = look.tap
    look.tap = null
    if (tap && !entering) {
      raycaster.setFromCamera(new Vector2(tap.x, tap.y), camera)
      const { origin, direction } = raycaster.ray
      const hit = floorPointFromRay({ x: origin.x, y: origin.y - p.ground, z: origin.z }, direction)
      if (hit) p.target = { x: hit.x - latest.current.offset[0], z: hit.z - latest.current.offset[1] }
      p.targetBest = Infinity
      p.targetStalled = 0
    }
    if (wantForward !== 0 || wantStrafe !== 0 || turn !== 0 || dragged) {
      p.target = null
    } else if (p.target) {
      const step = steerToward(p, p.yaw, p.target, TAP_TURN_SPEED * dt)
      if (step.distance < ARRIVED_WITHIN) {
        p.target = null
      } else {
        p.yaw = step.yaw
        wantForward = step.forward
        // closing in? if not for a while, something (a wall) is in the way
        if (step.distance < p.targetBest - 0.02) {
          p.targetBest = step.distance
          p.targetStalled = 0
        } else if ((p.targetStalled += dt) > TAP_STALL_SECONDS) {
          p.target = null
        }
      }
    }

    const topSpeed = held.has('ShiftLeft') || held.has('ShiftRight') || move.run ? RUN_SPEED : WALK_SPEED
    const moveStep = catchUp(MOVE_SMOOTHING, dt)
    p.vForward += (wantForward * topSpeed - p.vForward) * moveStep
    p.vStrafe += (wantStrafe * topSpeed - p.vStrafe) * moveStep
    if (Math.abs(p.vForward) < 0.001) p.vForward = 0
    if (Math.abs(p.vStrafe) < 0.001) p.vStrafe = 0

    if (p.vForward !== 0 || p.vStrafe !== 0) {
      const sin = Math.sin(p.viewYaw)
      const cos = Math.cos(p.viewYaw)
      // yaw 0 faces -Z; strafe is the camera's own +X, both turned by yaw
      // what is solid depends on the floor you are on (part-way up a flight you are still on the lower one)
      const floors = latest.current.segmentsByLevel
      const next = resolveCollisions(
        { x: p.x + (-sin * p.vForward + cos * p.vStrafe) * dt, z: p.z + (-cos * p.vForward - sin * p.vStrafe) * dt },
        floors[levelAtHeight(p.ground, floors.length)],
        PLAYER_RADIUS,
        p.ground
      )
      p.x = next.x
      p.z = next.z
    }

    // up and down: the ground under you (the floor, a flight of stairs, or a piece of furniture you are on) glides you along;
    // space (or the Jump button) jumps, and walking off the edge of furniture is a fall
    if (move.jump) {
      move.jump = false
      jumpWish.current = JUMP_BUFFER
    }
    jumpWish.current = Math.max(0, jumpWish.current - dt)
    const wantJump = !entering && !p.air && jumpWish.current > 0
    if (wantJump) jumpWish.current = 0
    const floorsCount = latest.current.segmentsByLevel.length
    const floorTarget = groundHeightAt(latest.current.stairs, p.x, p.z, p.ground, floorsCount)
    const ceiling = ceilingOver(levelAtHeight(p.ground, floorsCount))
    const vertical = stepVertical({ y: p.ground, vy: p.vy, air: p.air, perch: p.perch }, {
      floor: floorTarget,
      platform: platformTopAt(latest.current.platforms, p.x, p.z, p.ground, ceiling),
      ceiling,
      dt,
      ease: catchUp(GROUND_SMOOTHING, dt),
      jump: wantJump,
    })
    p.ground = vertical.y
    p.vy = vertical.vy
    p.air = vertical.air
    p.perch = vertical.perch
    // (a flight of stairs goes up through the floor above, so there the eyes have no ceiling to duck under)
    const onFlight = Math.abs(floorTarget - levelElevation(levelAtHeight(floorTarget, floorsCount))) > 0.01

    const [offsetX, offsetZ] = latest.current.offset
    euler.set(p.viewPitch, p.viewYaw, 0)
    quat.setFromEuler(euler)
    const x = p.x + offsetX
    const z = p.z + offsetZ
    const walkFov = verticalFov(p.hfov, camera.aspect)
    const eyeY = eyeHeightAt(p.ground, onFlight ? Infinity : ceiling) // the ground under you, plus eye height
    Object.assign(presenceRef.current, { active: true, x, y: p.ground, z, yaw: p.viewYaw })

    // the doorway E would work, so the screen can offer it (only reported when it changes)
    const atDoor = entering || latest.current.leaving ? null : pickDoor(latest.current.doorSpots, { x: p.x, z: p.z, yaw: p.viewYaw, ground: p.ground })?.id ?? null
    if (atDoor !== nearDoor.current) {
      nearDoor.current = atDoor
      latest.current.onNearDoor?.(atDoor)
    }
    lamp.current?.position.set(x, eyeY + LAMP_HEIGHT, z)

    if (entering) {
      const e = smoothstep(enterT.current)
      camera.position.set(
        origin.position.x + (x - origin.position.x) * e,
        origin.position.y + (eyeY - origin.position.y) * e,
        origin.position.z + (z - origin.position.z) * e
      )
      camera.quaternion.slerpQuaternions(origin.quaternion, quat, e)
      camera.fov = origin.fov + (walkFov - origin.fov) * e
      camera.updateProjectionMatrix()
    } else {
      camera.position.set(x, eyeY, z)
      camera.quaternion.copy(quat)
      // follows the scroll wheel and any window resize; only rebuilt when it actually changed
      if (Math.abs(camera.fov - walkFov) > 0.01) {
        camera.fov = walkFov
        camera.updateProjectionMatrix()
      }
    }
  })

  return darkMode ? <pointLight ref={lamp} color={lampColor} intensity={LAMP_INTENSITY} distance={LAMP_REACH} decay={1.5} /> : null
}
