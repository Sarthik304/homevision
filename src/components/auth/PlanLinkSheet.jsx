import { useEffect, useState } from 'react'
import useAuthStore from '../../store/useAuthStore'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import Modal from '../ui/Modal'
import { radius } from '../../theme'
import { makePlanLink } from '../../utils/planLink'
import { downloadPlanFile } from '../../utils/planFile'
import { saveSvg } from '../../utils/planExport'
import { downloadPlanDxf } from '../../utils/planDxf'
import { planQuantities } from '../../utils/quantities'
import { downloadQuantitiesCsv } from '../../utils/quantitiesFile'
import { openPlanPack, whyNotOpened } from '../../utils/planPack'
import { levelCount, levelName } from '../../constants/levels'
import { textInputStyle } from '../ui/uiStyles'
import ShareActions from './ShareActions'
import PartShare from './PartShare'

const DEFAULT_NAME = 'My floor plan'

// Send the plan as it is right now, with no account: the plan travels inside the link (see utils/planLink.js), so there
// is nothing to switch on and nothing to sign in to. An account only comes in for what a link like this cannot do:
// keep the plan, and share it in a way that can be switched off.
export default function PlanLinkSheet({ onClose, onNeedAccount, color }) {
  const user = useAuthStore((s) => s.user)
  const rooms = useHouseStore((s) => s.rooms)
  const unit = useHouseStore((s) => s.unit)
  const north = useHouseStore((s) => s.north)
  const cutHeight = useHouseStore((s) => s.cutHeight)
  const plot = useHouseStore((s) => s.plot)
  const brief = useHouseStore((s) => s.brief)
  const in2d = useHouseStore((s) => s.activeView === '2d') // (a drawing is made from the 2D plan)
  const floors = useHouseStore((s) => levelCount(s.rooms))
  const activeLevel = useHouseStore((s) => s.activeLevel)
  const knownName = useDesignsStore((s) => s.activeDesignName ?? s.sharedDesign?.name ?? null)
  const [name, setName] = useState(knownName ?? DEFAULT_NAME)
  const [drawing, setDrawing] = useState(null) // null | 'busy' | { ok, name } | { ok: false, reason }
  const [made, setMade] = useState(null) // null while it is being made, then { url, withoutPictures } | { tooBig } | { failed }
  const [floor, setFloor] = useState(null) // the floor for the CAD file: null is the one being looked at
  const [cad, setCad] = useState(null) // null | { ok, name } | { ok: false, reason }
  const [lists, setLists] = useState(null) // null | { ok, name } | { ok: false, reason }: the shopping list and quantities as a spreadsheet
  const [withBrief, setWithBrief] = useState(true) // the brief for the architect goes into the link and the file unless this is switched off
  const [pack, setPack] = useState(null) // null | 'busy' | { ok: false, reason }: the plan pack for an architect
  const sharedBrief = withBrief ? brief : null
  const shownName = name.trim() || DEFAULT_NAME

  const saveDrawing = async () => {
    setDrawing('busy')
    setDrawing(await saveSvg())
  }

  const cadFloor = Math.min(floor ?? activeLevel, floors - 1)
  const saveCad = () => setCad(downloadPlanDxf({ name: shownName, rooms, level: cadFloor, unit, north, plot }))

  const saveLists = () => setLists(downloadQuantitiesCsv({ name: shownName, bill: planQuantities(rooms, unit) }))

  useEffect(() => {
    if (rooms.length === 0) return undefined
    let stale = false
    makePlanLink({ name: shownName, rooms, north, cutHeight, plot, brief: sharedBrief }, `${window.location.origin}${window.location.pathname}`)
      .then((result) => !stale && setMade(result ?? { tooBig: true }))
      .catch(() => !stale && setMade({ failed: true }))
    return () => {
      stale = true
    }
  }, [shownName, rooms, north, cutHeight, plot, sharedBrief])

  const makePack = async () => {
    setPack('busy')
    const result = await openPlanPack()
    setPack(result.ok ? null : result)
  }

  const note = { fontSize: 12, color: color.muted, lineHeight: 1.5, margin: '0 0 12px' }
  const accountButton = (label) => (
    <button
      className="pixel-btn"
      onClick={onNeedAccount}
      style={{ minHeight: 44, width: '100%', padding: '0 12px', borderRadius: radius.sm, border: `1px solid ${color.brand}`, background: color.brandTint, color: color.brand, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
    >
      {label}
    </button>
  )

  const nameField = (
    <div style={{ margin: '4px 0 12px' }}>
      <label htmlFor="plan-link-name" style={{ fontSize: 12, color: color.muted, display: 'block', marginBottom: 6 }}>
        Name shown with the link
      </label>
      <input id="plan-link-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} style={textInputStyle(color)} />
    </div>
  )

  return (
    <Modal title="Share this plan" onClose={onClose} color={color} width={380}>
      {rooms.length === 0 ? (
        <p style={{ ...note, color: color.text }}>There's nothing to share yet — add a room to the plan first.</p>
      ) : (
        <>
          <p style={note}>Anyone with the link can look around your plan in 2D and 3D, no sign-up needed. They can't change yours.</p>

          {made?.url && (
            <>
              <ShareActions link={made.url} name={shownName} color={color} />
              {nameField}
              {made.withoutPictures && <p style={note}>The pictures and wallpapers on your walls are left out: they would make the link too long to send.</p>}
              {made.withoutBrief && <p style={note}>Your brief is left out: it would make the link too long to send. It is still in the file and in the plan pack below.</p>}
              <p style={note}>
                The link holds the plan as it is now. Changes you make later aren't in it, so make a new link to send them. It can't be switched off once it's out, so send it only to people you trust.
              </p>
            </>
          )}
          {brief && (
            <label style={{ display: 'flex', alignItems: 'flex-start', gap: 8, ...note, color: color.text, cursor: 'pointer', minHeight: 44 }}>
              <input type="checkbox" checked={withBrief} onChange={(e) => setWithBrief(e.target.checked)} style={{ width: 20, height: 20, margin: 0, flexShrink: 0, accentColor: color.brand }} />
              <span>Put my brief for the architect in the link (who will live here, budget and the rest). Anyone with the link can read it.</span>
            </label>
          )}
          {made?.tooBig && <p style={{ ...note, color: color.danger }}>This plan is too big to fit in a link. Download it as a file below and send that instead.</p>}
          {made?.failed && <p style={{ ...note, color: color.danger }}>Couldn't make the link. Close this and try again.</p>}
          {!made && <p style={{ ...note, minHeight: 40 }}>Making your link…</p>}

          <PartShare name={shownName} color={color} />

          <div style={{ margin: '0 0 12px', paddingTop: 12, borderTop: `1px solid ${color.border}` }}>
            <p style={{ ...note, margin: '0 0 8px' }}>
              Or keep the whole plan as a file: a backup, or something to send. Open it again from Open design. It lists every size in metres{brief ? ' and holds your brief' : ''}.
            </p>
            <button
              className="pixel-btn"
              onClick={() => downloadPlanFile({ name: shownName, rooms, unit, north, cutHeight, plot, brief })}
              style={{ minHeight: 44, width: '100%', padding: '0 12px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.text, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
            >
              Download the plan as a file
            </button>
            <p style={{ ...note, margin: '12px 0 8px' }}>
              Or a drawing for a document or a design tool: an SVG stays sharp at any size and is drawn to scale (1:100 where it fits).
              {floors > 1 ? ' It has the floor you are looking at.' : ''}
            </p>
            <button
              className="pixel-btn"
              onClick={saveDrawing}
              disabled={!in2d || drawing === 'busy'}
              style={{ minHeight: 44, width: '100%', padding: '0 12px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.text, fontSize: 13, fontWeight: 700, cursor: in2d ? 'pointer' : 'default', opacity: in2d ? 1 : 0.5 }}
            >
              Download as a drawing (SVG)
            </button>
            {!in2d && <p style={{ ...note, margin: '8px 0 0' }}>Switch to the 2D plan to save it as a drawing.</p>}
            {drawing && drawing !== 'busy' && (
              <p role="status" style={{ ...note, margin: '8px 0 0', color: drawing.ok ? color.text : color.danger }}>
                {drawing.ok ? `Saved as ${drawing.name}.` : drawing.reason === 'not-2d' ? 'Switch to the 2D plan to save it as a drawing.' : "Couldn't make the drawing. Close this and try again from the 2D plan."}
              </p>
            )}
            <p style={{ ...note, margin: '12px 0 8px' }}>
              Or a file for CAD programs such as AutoCAD, to keep working on: walls, doors, windows, furniture and room names, each on its own layer, at true size in millimetres.
            </p>
            {floors > 1 && (
              <div style={{ margin: '0 0 8px' }}>
                <label htmlFor="plan-cad-floor" style={{ fontSize: 12, color: color.muted, display: 'block', marginBottom: 6 }}>
                  Which floor to save
                </label>
                <select
                  id="plan-cad-floor"
                  value={cadFloor}
                  onChange={(e) => {
                    setFloor(Number(e.target.value))
                    setCad(null)
                  }}
                  style={{ ...textInputStyle(color), minHeight: 44 }}
                >
                  {Array.from({ length: floors }, (_, level) => (
                    <option key={level} value={level}>
                      {levelName(level)}
                    </option>
                  ))}
                </select>
              </div>
            )}
            <button
              className="pixel-btn"
              onClick={saveCad}
              style={{ minHeight: 44, width: '100%', padding: '0 12px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.text, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
            >
              Download for CAD (DXF)
            </button>
            {cad && (
              <p role="status" style={{ ...note, margin: '8px 0 0', color: cad.ok ? color.text : color.danger }}>
                {cad.ok ? `Saved as ${cad.name}.` : cad.reason === 'empty' ? 'There is nothing on this floor to save yet.' : "Couldn't make the CAD file. Close this and try again."}
              </p>
            )}
            <p style={{ ...note, margin: '12px 0 8px' }}>
              Or what the plan needs, counted: the floor, walls, paint, doors, windows and every piece of furniture, as a spreadsheet with a Price column to fill in.
            </p>
            <button
              className="pixel-btn"
              onClick={saveLists}
              style={{ minHeight: 44, width: '100%', padding: '0 12px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.text, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
            >
              Download the shopping list (spreadsheet)
            </button>
            {lists && (
              <p role="status" style={{ ...note, margin: '8px 0 0', color: lists.ok ? color.text : color.danger }}>
                {lists.ok ? `Saved as ${lists.name}.` : "Couldn't make the spreadsheet. Close this and try again."}
              </p>
            )}
          </div>

          <div style={{ margin: '0 0 12px', paddingTop: 12, borderTop: `1px solid ${color.border}` }}>
            <p style={{ ...note, margin: '0 0 8px' }}>
              Or hand the plan to an architect: pages with your brief, a plan of each floor, a 3D picture, the rooms and areas, the doors and windows, and a checklist for measuring on site. Print them, or save them as a PDF.
            </p>
            <button
              className="pixel-btn"
              onClick={makePack}
              disabled={pack === 'busy'}
              style={{ minHeight: 44, width: '100%', padding: '0 12px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.text, fontSize: 13, fontWeight: 700, cursor: pack === 'busy' ? 'default' : 'pointer' }}
            >
              {pack === 'busy' ? 'Making your pack…' : 'Plan pack for my architect (print or PDF)'}
            </button>
            {pack && pack !== 'busy' && (
              <p role="alert" style={{ ...note, margin: '8px 0 0', color: color.danger }}>
                {whyNotOpened(pack.reason)}
              </p>
            )}
          </div>

          {user ? (
            <p style={{ ...note, margin: 0 }}>Want a link you can switch off? Save the plan, then use Share in My designs.</p>
          ) : (
            <>
              <p style={note}>{made?.tooBig ? 'A free account can keep it and share it another way.' : 'Want to keep this plan, and choose later who can see it?'}</p>
              {accountButton('Create a free account')}
            </>
          )}
        </>
      )}
    </Modal>
  )
}
