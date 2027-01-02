import { useEffect, useId, useState } from 'react'
import { isSectionOpen, saveSectionOpen } from '../../utils/sectionState'

// A part of the side panel that folds away to its heading. The heading is a real button (Enter or Space works, and it says whether
// it is open); the choice is kept per part in this browser.
//   id           what the choice is stored under (keep it the same for ever: a new id forgets the choice)
//   title        the heading's words
//   defaultOpen  how it starts until the person folds or opens it
//   reveal       something that turns truthy when the part's content has to be seen (a wall picked on the plan whose
//                colour is in here): it opens for that, without changing what is remembered
//   divided      a thin line above the part, so a list of them reads as rows
export default function CollapsibleSection({ id, title, color, sectionHeader, defaultOpen = true, reveal = null, gap = 16, divided = false, children }) {
  const bodyId = useId()
  const [open, setOpen] = useState(() => isSectionOpen(id, defaultOpen))

  useEffect(() => {
    if (reveal) setOpen(true)
  }, [reveal])

  const toggle = () => {
    setOpen(!open)
    saveSectionOpen(id, !open)
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, ...(divided && { borderTop: `1px solid ${color.border}`, paddingTop: 2, paddingBottom: open ? 14 : 2 }) }}>
      <button
        type="button"
        className="section-toggle"
        aria-expanded={open}
        aria-controls={bodyId}
        onClick={toggle}
        style={{
          ...sectionHeader,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 8,
          width: '100%',
          minHeight: 34,
          padding: '2px 0',
          background: 'transparent',
          border: 'none',
          textAlign: 'left',
          cursor: 'pointer',
        }}
      >
        <span>{title}</span>
        <svg width="12" height="12" viewBox="0 0 12 12" aria-hidden="true" focusable="false" style={{ flexShrink: 0, transform: open ? 'rotate(180deg)' : 'none' }}>
          <path d="M2 4.5 6 8.5 10 4.5" fill="none" stroke={color.muted} strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      </button>
      <div id={bodyId} hidden={!open} style={open ? { display: 'flex', flexDirection: 'column', gap, paddingTop: 4 } : undefined}>
        {open && children}
      </div>
    </div>
  )
}
