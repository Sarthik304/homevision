import { useId, useMemo, useState } from 'react'
import useHelpStore from '../../store/useHelpStore'
import useHouseStore from '../../store/useHouseStore'
import useTourStore from '../../store/useTourStore'
import useMediaQuery from '../../hooks/useMediaQuery'
import Modal from './Modal'
import InstallApp from './InstallApp'
import { getColors, radius } from '../../theme'
import { textInputStyle } from './uiStyles'
import { HELP_GROUPS, HELP_TOPICS } from '../../constants/helpTopics'
import { HELP_ACTIONS, isAvailable } from '../../utils/helpActions'
import { helpWords, searchHelp } from '../../utils/helpSearch'

const SHOWN_QUERY = 30 // characters of what was typed that the "nothing matches" note repeats

function Topic({ topic, open, onToggle, onAction, color }) {
  const bodyId = useId()
  const actions = (topic.actions ?? []).filter(isAvailable)
  return (
    <li style={{ borderTop: `1px solid ${color.border}` }}>
      <h3 style={{ margin: 0, fontSize: 13 }}>
        <button
          className="pixel-btn"
          aria-expanded={open}
          aria-controls={bodyId}
          onClick={onToggle}
          style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, width: '100%', minHeight: 44, padding: '6px 0', background: 'transparent', border: 'none', color: color.text, fontSize: 13, fontWeight: 700, textAlign: 'left', cursor: 'pointer' }}
        >
          <span>{topic.title}</span>
          <span aria-hidden="true" style={{ color: color.muted, flexShrink: 0 }}>{open ? '▾' : '▸'}</span>
        </button>
      </h3>
      <div id={bodyId} hidden={!open}>
        {open && (
          <div style={{ padding: '0 0 12px' }}>
            <p style={{ margin: '0 0 10px', fontSize: 13, lineHeight: 1.5, color: color.text }}>{topic.answer}</p>
            {actions.map((key) => (
              <div key={key} style={{ margin: '0 0 6px' }}>
                <button
                  className="pixel-btn"
                  onClick={() => onAction(key)}
                  aria-describedby={`${bodyId}-${key}`}
                  style={{ minHeight: 44, padding: '0 14px', borderRadius: radius.sm, border: `1px solid ${color.brand}`, background: color.brandTint, color: color.brand, fontSize: 13, fontWeight: 700, cursor: 'pointer' }}
                >
                  {actions.length === 1 ? 'Open it for me' : HELP_ACTIONS[key].label}
                </button>
                <span id={`${bodyId}-${key}`} style={{ marginLeft: 10, fontSize: 12, color: color.muted }}>
                  {HELP_ACTIONS[key].note}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </li>
  )
}

// Quick answers to "how do I…", searched on this device from a written list (utils/helpSearch.js, constants/helpTopics.js): no
// account, no network, no AI. Opens from the Help button in the top bar (⋯ on a phone) and from the keyboard shortcuts box.
function HelpContent({ onClose, color }) {
  const [query, setQuery] = useState('')
  const [choice, setChoice] = useState({ query: '', id: null }) // the topic the person opened (or closed) for this search
  const finger = useMediaQuery('(pointer: coarse)')
  const searching = helpWords(query).length > 0 // ("how do I" alone has nothing to look for: all the answers stay listed)
  const results = useMemo(() => searchHelp(HELP_TOPICS, query), [query])
  const matched = !searching || results.length > 0
  // the best match is open at once, so the answer is on screen without another tap
  const openId = choice.query === query ? choice.id : searching ? (results[0]?.id ?? null) : null

  const [openGroups, setOpenGroups] = useState(() => new Set([HELP_GROUPS[0]])) // (the first heading starts open: the rest are one tap away)
  const toggleGroup = (group) =>
    setOpenGroups((now) => {
      const next = new Set(now)
      if (!next.delete(group)) next.add(group)
      return next
    })

  const toggle = (id) => setChoice({ query, id: openId === id ? null : id })
  const act = (key) => {
    onClose()
    HELP_ACTIONS[key].run()
  }
  const clear = () => {
    setQuery('')
    setChoice({ query: '', id: null })
  }
  const link = { minHeight: 44, padding: '0 12px', background: 'transparent', border: `1px solid ${color.border}`, borderRadius: radius.sm, color: color.brand, fontSize: 12, fontWeight: 700, cursor: 'pointer' }

  const list = (topics) =>
    topics.map((topic) => <Topic key={topic.id} topic={topic} open={openId === topic.id} onToggle={() => toggle(topic.id)} onAction={act} color={color} />)

  return (
    <Modal title="Help" onClose={onClose} color={color} width={480}>
      {/* (stays at the top while the answers scroll, so a sideways phone can change the search without scrolling back) */}
      <div style={{ position: 'sticky', top: 0, zIndex: 1, background: color.bg, padding: '2px 0 8px' }}>
        <input
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          aria-label="Search the help"
          placeholder="Ask a question, like: how do I add a door"
          autoFocus={!finger} // (on a phone the keyboard would cover the answers)
          autoComplete="off"
          style={textInputStyle(color)}
        />
        <p role="status" aria-live="polite" style={{ margin: '6px 0 0', minHeight: 16, fontSize: 12, color: color.muted }}>
          {searching ? (results.length > 0 ? `${results.length} ${results.length === 1 ? 'answer' : 'answers'}` : '') : `${HELP_TOPICS.length} short answers. Type to search, or open a heading.`}
        </p>
      </div>

      {!matched && (
        <div>
          <p style={{ margin: '0 0 10px', fontSize: 13, lineHeight: 1.5, color: color.text }}>
            Nothing matches "{query.trim().slice(0, SHOWN_QUERY)}". Try other words, such as door, furniture, share, save or 3D, or look through all the answers.
          </p>
          <button className="pixel-btn" onClick={clear} style={{ ...link, color: color.brand }}>
            Show all the answers
          </button>
        </div>
      )}

      {matched && searching && <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>{list(results)}</ul>}

      {matched &&
        !searching &&
        HELP_GROUPS.map((group) => {
          const topics = HELP_TOPICS.filter((t) => t.group === group)
          const open = openGroups.has(group)
          return (
            <section key={group} aria-label={group} style={{ margin: '0 0 6px' }}>
              <h2 style={{ margin: 0, fontSize: 12, fontWeight: 700, color: color.muted, textTransform: 'uppercase', letterSpacing: 0.4 }}>
                <button
                  className="pixel-btn"
                  aria-expanded={open}
                  onClick={() => toggleGroup(group)}
                  style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8, width: '100%', minHeight: 44, padding: '6px 0', background: 'transparent', border: 'none', color: 'inherit', font: 'inherit', textTransform: 'inherit', letterSpacing: 'inherit', textAlign: 'left', cursor: 'pointer' }}
                >
                  <span>
                    {group} ({topics.length})
                  </span>
                  <span aria-hidden="true" style={{ flexShrink: 0 }}>{open ? '▾' : '▸'}</span>
                </button>
              </h2>
              {open && <ul style={{ margin: 0, padding: 0, listStyle: 'none' }}>{list(topics)}</ul>}
            </section>
          )
        })}

      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, paddingTop: 12, borderTop: `1px solid ${color.border}` }}>
        <button
          className="pixel-btn"
          onClick={() => {
            onClose()
            useTourStore.getState().replay()
          }}
          style={link}
        >
          Show the tour again
        </button>
        {/* a plain page that explains HomeVision with no scripts: in a new tab so the plan on screen stays as it is */}
        <a href="/how-it-works/" target="_blank" rel="noopener" style={{ ...link, display: 'inline-flex', alignItems: 'center', textDecoration: 'none' }}>
          How HomeVision works (new tab)
        </a>
        <InstallApp color={color} style={link} />
      </div>
    </Modal>
  )
}

export default function HelpDialog() {
  const open = useHelpStore((s) => s.open)
  const darkMode = useHouseStore((s) => s.darkMode)
  if (!open) return null
  return <HelpContent onClose={useHelpStore.getState().hide} color={getColors(darkMode)} />
}
