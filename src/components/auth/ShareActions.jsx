import { useEffect, useRef, useState } from 'react'
import { radius } from '../../theme'
import { mailtoUrl, shareMessage, whatsappUrl } from '../../utils/shareMessage'
import { solidButtonStyle, textInputStyle } from '../ui/uiStyles'

// The link itself and the ways to send it: copy it, WhatsApp, email, or the phone's own share menu, with a short
// message already written. Used by both share sheets (a saved design's link, and a plan carried in its own link).
export default function ShareActions({ link, name, color, label = 'Share link' }) {
  const [notice, setNotice] = useState(null)
  const linkField = useRef(null)
  const noticeTimer = useRef(null)
  useEffect(() => () => clearTimeout(noticeTimer.current), [])

  const canSystemShare = typeof navigator.share === 'function'
  const say = (text) => {
    clearTimeout(noticeTimer.current)
    setNotice(text)
    noticeTimer.current = setTimeout(() => setNotice(null), 3000)
  }

  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(link)
      say('Link copied')
    } catch {
      linkField.current?.select() // no clipboard here (or it said no): leave the link selected, ready to copy by hand
      say("Couldn't copy by itself — the link is selected, press Ctrl+C (or hold and tap Copy)")
    }
  }

  const shareWithPhone = async () => {
    try {
      await navigator.share({ title: name, text: shareMessage(name), url: link })
    } catch (error) {
      if (error?.name !== 'AbortError') say("Couldn't open the share menu — copy the link instead") // (closing the menu is not a failure)
    }
  }

  const choice = {
    minHeight: 44,
    padding: '0 12px',
    borderRadius: radius.sm,
    border: `1px solid ${color.border}`,
    background: color.surface,
    color: color.text,
    fontSize: 13,
    fontWeight: 600,
    cursor: 'pointer',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
    textDecoration: 'none',
    boxSizing: 'border-box',
  }

  return (
    <>
      <input
        ref={linkField}
        readOnly
        value={link}
        aria-label={label}
        onFocus={(e) => e.target.select()}
        style={{ ...textInputStyle(color), marginBottom: 10 }}
      />

      <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
        <button className="pixel-btn" onClick={copyLink} style={{ ...solidButtonStyle(color), minHeight: 44, borderRadius: radius.sm, fontSize: 13 }}>
          Copy link
        </button>
        <a className="pixel-btn" href={whatsappUrl(link, name)} target="_blank" rel="noopener noreferrer" style={choice}>
          WhatsApp
        </a>
        <a className="pixel-btn" href={mailtoUrl(link, name)} style={choice}>
          Email
        </a>
        {canSystemShare ? (
          <button className="pixel-btn" onClick={shareWithPhone} style={choice}>
            More…
          </button>
        ) : (
          <a className="pixel-btn" href={link} target="_blank" rel="noopener noreferrer" style={choice}>
            Open link
          </a>
        )}
      </div>

      <div role="status" aria-live="polite" style={{ minHeight: 20, margin: '10px 0 0', fontSize: 12, fontWeight: 600, color: color.brand }}>
        {notice}
      </div>
    </>
  )
}
