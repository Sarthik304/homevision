import { useId } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useLightStore from '../../store/useLightStore'
import { FIRST_MINUTE, LAST_MINUTE, MINUTE_STEP, NOON, SUN_PRESETS, partOfDay, sunWords, timeLabel } from '../../utils/sunModel'
import { levelName } from '../../constants/levels'
import Popover from './PopoverControl'
import NaturalLookSwitch from './NaturalLookSwitch'
import { panelButton as button, usePopover } from './usePopover'

const chip = (color, active) => button(color, { color: active ? color.brand : color.text, borderColor: active ? color.brand : color.border, background: active ? color.brandTint : color.bg })
const heading = (color) => ({ fontSize: 12, fontWeight: 700, color: color.text, margin: '0 0 6px' })
const note = (color) => ({ margin: '6px 0 0', fontSize: 11, lineHeight: 1.45, color: color.muted })
const checkRow = { display: 'flex', alignItems: 'center', gap: 8, fontSize: 12, cursor: 'pointer' }

const UNDER_PANEL = { top: 'calc(100% + 6px)', right: 0, width: 300, maxWidth: 'calc(100vw - 24px)' }
const SIDE_PANEL = { top: 0, right: 'calc(100% + 8px)', width: 280 }
const TALLEST = 480

// The "Sun & lights" button over the 3D view, top right beside Views, and the panel it opens:
//   Sun: a time of day (a slider and Morning, Noon, Evening) that moves the sun, and so its shadows, with the colour of the sky; it follows
//        the plan's north when that is set and says plainly when it is not. A simple guide, not a sun-path calculation (utils/sunModel.js).
//   Shadows: on or off (off takes work off a slow phone).
//   Night view: dims the sun and sky so the rooms that have their light on glow, and a switch for each room's light.
//   Natural look: slight variation, dirt and wear on the surfaces (see components/3d/NaturalLookSwitch.jsx), on to begin with.
// Only ever a way of looking: nothing here is saved with the plan (store/useLightStore.js keeps it in this browser). `rooms` are the plan's
// rooms, `north` is degrees clockwise from the top of the plan or null, `roofOn` whether a roof is over the house.
export default function LightControl({ rooms, north, darkMode, roofOn, color }) {
  const { time, shadows, night, off } = useLightStore(useShallow((s) => ({ time: s.time, shadows: s.shadows, night: s.night, off: s.off })))
  const { setTime, setShadows, setNight, setRoomLight, setAllRoomLights } = useLightStore.getState()
  const pop = usePopover(TALLEST)
  const { open, notice, setNotice, noticeRef } = pop
  const timeId = useId()
  const manyFloors = rooms.some((room) => (room.level ?? 0) > 0)
  const sunSet = time !== null

  // (an answer of false: this browser would not keep the choice, which then lasts until the page is closed)
  const kept = (ok) => setNotice(ok ? null : 'This browser would not keep that, so it lasts only until you close the page.')

  const sunLine = !sunSet
    ? 'The light is the usual one. Pick a time to move the sun.'
    : `${timeLabel(time)}, ${partOfDay(time)}.${north === null ? '' : ` ${sunWords(time, north)}`}`

  return (
    <Popover
      pop={pop}
      color={color}
      rootStyle={{ pointerEvents: 'auto' }}
      active={open || sunSet || night}
      label={<>{night ? '🌙' : '☀️'} Sun &amp; lights</>}
      buttonTitle="Move the sun through the day, see the house at night, and switch the lights in each room on or off"
      name="Sun and lights"
      heading="Sun and lights"
      under={UNDER_PANEL}
      side={SIDE_PANEL}
    >
      <div style={heading(color)}>Sun</div>
      <div role="group" aria-label="Time of day" style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 6 }}>
        <button type="button" className="pixel-btn" aria-pressed={!sunSet} title="Go back to the usual light, with no time of day" onClick={() => kept(setTime(null))} style={chip(color, !sunSet)}>
          Usual
        </button>
        {SUN_PRESETS.map(({ key, label, minutes, title }) => (
          <button key={key} type="button" className="pixel-btn" aria-pressed={time === minutes} title={title} onClick={() => kept(setTime(minutes))} style={chip(color, time === minutes)}>
            {label}
          </button>
        ))}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginTop: 8 }}>
        <label htmlFor={timeId} style={{ fontSize: 11, fontWeight: 700, color: color.muted }}>
          Time
        </label>
        <input
          id={timeId}
          type="range"
          min={FIRST_MINUTE}
          max={LAST_MINUTE}
          step={MINUTE_STEP}
          value={time ?? NOON}
          onChange={(event) => kept(setTime(Number(event.target.value)))}
          aria-valuetext={sunSet ? `${timeLabel(time)}, ${partOfDay(time)}` : 'No time chosen: the usual light'}
          title="Slide to move the sun from 6 am to 6 pm"
          style={{ flex: 1, minWidth: 0, accentColor: color.brand, cursor: 'pointer', opacity: sunSet ? 1 : 0.55 }}
        />
        <span data-sun-time style={{ fontSize: 11, minWidth: 54, textAlign: 'right', whiteSpace: 'nowrap', fontWeight: sunSet ? 700 : 400, color: sunSet ? color.text : color.muted }}>
          {sunSet ? timeLabel(time) : 'Not set'}
        </span>
      </div>
      <div style={{ display: 'flex', flexWrap: 'wrap', columnGap: 16, rowGap: 2, marginTop: 6 }}>
        <label style={{ ...checkRow, color: color.text, minHeight: 28 }} title="Soft shadows from the sun. Turn them off if the 3D view feels slow.">
          <input type="checkbox" checked={shadows} onChange={(event) => kept(setShadows(event.target.checked))} style={{ accentColor: color.brand, width: 16, height: 16, margin: 0 }} />
          Shadows
        </label>
        <label style={{ ...checkRow, color: color.text, minHeight: 28 }} title="Dims the sun and sky so the rooms that have their light on glow. It lasts until you leave the 3D view.">
          <input type="checkbox" checked={night} onChange={(event) => setNight(event.target.checked)} style={{ accentColor: color.brand, width: 16, height: 16, margin: 0 }} />
          Night view
        </label>
      </div>
      <div style={{ marginTop: 4 }}>
        <NaturalLookSwitch color={color} onKept={kept} />
      </div>
      <p data-sun-line style={{ ...note(color), color: color.text }}>
        {sunLine}
      </p>
      {sunSet && (
        <p data-north-note style={note(color)}>
          {north === null
            ? 'North is not set on this plan, so the sun’s direction is only a guess: the top of the plan stands in for north. Set north with the compass at the top left of the plan (in the 2D view) and the sun will follow it.'
            : `North is set (${north}°), so the sun follows it.`}
        </p>
      )}
      {sunSet && !night && !roofOn && <p style={note(color)}>The roof is off, so the sun shines in from above. Switch the roof on (Roof, bottom left) to see it come in through the windows only.</p>}
      {sunSet && !night && darkMode && <p style={note(color)}>Dark mode is on, so the light stays dim. Turn dark mode off in the Lighting menu to see the sun at full strength.</p>}
      <p style={note(color)}>A simple guide: the sun is taken to rise in the east, stand highest in the south at noon and set in the west, whatever the date or place. Shadows are soft; turn them off if the 3D view feels slow.</p>

      <div style={{ height: 1, background: color.border, margin: '10px 0' }} />

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6, margin: '10px 0 6px' }}>
        <div style={{ ...heading(color), margin: 0 }}>Lights in each room</div>
        <div style={{ display: 'flex', gap: 4 }}>
          <button type="button" className="pixel-btn" onClick={() => kept(setAllRoomLights(rooms.map((room) => room.id), true))} style={button(color, { padding: '4px 8px', fontSize: 11 })}>
            All on
          </button>
          <button type="button" className="pixel-btn" onClick={() => kept(setAllRoomLights(rooms.map((room) => room.id), false))} style={button(color, { padding: '4px 8px', fontSize: 11 })}>
            All off
          </button>
        </div>
      </div>
      <ul role="group" aria-label="Lights in each room" style={{ listStyle: 'none', margin: 0, padding: 0, display: 'flex', flexDirection: 'column', gap: 2 }}>
        {rooms.map((room) => {
          const on = !off.includes(room.id)
          const name = `${room.name || 'Room'}${manyFloors ? ` (${levelName(room.level ?? 0)})` : ''}`
          return (
            <li key={room.id}>
              <label style={{ ...checkRow, color: on ? color.text : color.muted, minHeight: 28 }}>
                <input
                  type="checkbox"
                  checked={on}
                  aria-label={`Light in ${name}`}
                  onChange={(event) => kept(setRoomLight(room.id, event.target.checked))}
                  style={{ accentColor: color.brand, width: 16, height: 16, margin: 0, flexShrink: 0 }}
                />
                <span style={{ minWidth: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{name}</span>
              </label>
            </li>
          )
        })}
      </ul>
      <p style={note(color)}>
        {night ? 'A room’s light shines from its ceiling light, or from the middle of the room.' : 'Room lights show when Night view is on, which dims the sun and sky so lit rooms glow.'} Their colour follows the Lighting menu (Neutral, Warm or Cold).
      </p>

      {notice && (
        <p ref={noticeRef} role="status" style={{ margin: '8px 0 0', fontSize: 11, lineHeight: 1.45, color: color.text }}>
          {notice}
        </p>
      )}
    </Popover>
  )
}
