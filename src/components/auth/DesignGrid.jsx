import { useCallback, useEffect, useState } from 'react'
import { useShallow } from 'zustand/react/shallow'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import useNow from '../../hooks/useNow'
import { DEFAULT_SORT, SORT_CHOICES, searchDesigns, sortDesigns } from '../../utils/designList'
import { radius } from '../../theme'
import { smallSolidButtonStyle, textInputStyle } from '../ui/uiStyles'
import DesignCard from './DesignCard'
import './designGrid.css'

const selectGridState = (s) => ({
  designs: s.designs,
  loadingDesigns: s.loadingDesigns,
  designsLoadFailed: s.designsLoadFailed,
  designsError: s.designsError,
  savingDesign: s.savingDesign,
  activeDesignId: s.activeDesignId,
  fetchDesigns: s.fetchDesigns,
  loadPlans: s.loadPlans,
})

// The saved designs of the signed-in person as cards, with a search by name and a sort. It says so when there is nothing yet,
// while the list is being read, and when it could not be read (with a way to try again). `onSaveHere()` saves the plan on screen.
export default function DesignGrid({ user, color, onClose, onShare, onSaveHere }) {
  const { designs, loadingDesigns, designsLoadFailed, designsError, savingDesign, activeDesignId, fetchDesigns, loadPlans } = useDesignsStore(useShallow(selectGridState))
  const unit = useHouseStore((s) => s.unit)
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState(DEFAULT_SORT)
  const [open, setOpen] = useState(null) // { id, mode }: the one card that has rename, copy or delete open
  const [seen, setSeen] = useState(() => new Set()) // the cards that have been on screen: their pictures are the ones read

  const changeQuery = (value) => {
    setQuery(value)
    setOpen(null) // (a card's rename, copy or delete is put away when the search moves it out of sight)
  }
  const onSeen = useCallback((id) => setSeen((before) => (before.has(id) ? before : new Set(before).add(id))), [])
  useEffect(() => {
    if (seen.size > 0) loadPlans([...seen])
  }, [seen, designs, loadPlans])

  const now = useNow()
  const shown = sortDesigns(searchDesigns(designs, query), sort, now)
  const takenNames = designs.map((d) => d.name)
  const note = { fontSize: 13, color: color.muted, lineHeight: 1.5, margin: 0 }

  if (loadingDesigns && designs.length === 0) {
    return (
      <div role="status" style={note}>
        Loading your designs…
      </div>
    )
  }

  if (designsLoadFailed && designs.length === 0) {
    return (
      <div role="alert" style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
        <p style={{ ...note, color: color.danger }}>We couldn’t load your designs. {designsError}</p>
        <p style={note}>Check your connection, then try again. Nothing has been lost.</p>
        <button className="pixel-btn" onClick={() => fetchDesigns(user.id)} style={smallSolidButtonStyle(color, '6px 14px')}>
          Try again
        </button>
      </div>
    )
  }

  if (designs.length === 0) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
        <p style={{ ...note, color: color.text, fontWeight: 700 }}>You have no saved designs yet.</p>
        <p style={note}>Save the plan you are working on and it will show up here with a picture, its area and when you last changed it. You can then open it, rename it, copy it or share it from this page.</p>
        <button className="pixel-btn" onClick={onSaveHere} disabled={savingDesign} style={{ ...smallSolidButtonStyle(color, '6px 14px'), opacity: savingDesign ? 0.7 : 1 }}>
          {savingDesign ? 'Saving…' : 'Save the plan on screen'}
        </button>
      </div>
    )
  }

  return (
    <div>
      <div className="design-toolbar" style={{ background: color.bg }}>
        <input
          type="search"
          aria-label="Search your designs by name"
          placeholder="Search"
          value={query}
          onChange={(e) => changeQuery(e.target.value)}
          style={textInputStyle(color)}
        />
        <select aria-label="Sort designs" value={sort} onChange={(e) => setSort(e.target.value)} style={{ ...textInputStyle(color), cursor: 'pointer' }}>
          {SORT_CHOICES.map((choice) => (
            <option key={choice.key} value={choice.key}>
              {choice.label}
            </option>
          ))}
        </select>
      </div>
      <div role="status" style={{ fontSize: 11, color: color.muted, margin: query.trim() ? '0 0 8px' : 0 }}>
        {query.trim() ? `${shown.length} of ${designs.length} ${designs.length === 1 ? 'design' : 'designs'}` : ''}
      </div>

      {shown.length === 0 ? (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8, alignItems: 'flex-start' }}>
          <p style={note}>No designs match “{query.trim()}”.</p>
          <button
            className="pixel-btn"
            onClick={() => changeQuery('')}
            style={{ padding: '5px 12px', borderRadius: radius.sm, border: `1px solid ${color.border}`, background: color.bg, color: color.text, cursor: 'pointer', fontSize: 12, fontWeight: 600 }}
          >
            Clear the search
          </button>
        </div>
      ) : (
        <ul className="design-grid" aria-label="Your saved designs">
          {shown.map((design) => (
            <DesignCard
              key={design.id}
              design={design}
              color={color}
              unit={unit}
              now={now}
              userId={user.id}
              active={design.id === activeDesignId}
              mode={open?.id === design.id ? open.mode : null}
              setMode={(mode) => setOpen(mode ? { id: design.id, mode } : null)}
              takenNames={takenNames}
              onSeen={onSeen}
              onShare={onShare}
              onClose={onClose}
            />
          ))}
        </ul>
      )}
    </div>
  )
}
