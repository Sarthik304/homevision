import { useState } from 'react'
import { usePicked } from '../../store/usePicked'
import useDesignsStore from '../../store/useDesignsStore'
import useHouseStore from '../../store/useHouseStore'
import { downloadDesignsFile } from '../../utils/designsFile'
import { radius } from '../../theme'
import { solidButtonStyle } from '../ui/uiStyles'

// "Download all my designs": one file with every design saved to the account (what is in it is in the Help), progress while the
// designs are read, and a plain message if they cannot be (then nothing is downloaded: a file with some missing would pass for all).
export default function DownloadDesignsSection({ user, color }) {
  const { designs, loadingDesigns, designsLoadFailed, readAllDesigns } = useDesignsStore(
    usePicked('designs', 'loadingDesigns', 'designsLoadFailed', 'readAllDesigns')
  )
  const unit = useHouseStore((s) => s.unit)
  const [phase, setPhase] = useState('idle') // 'idle' | 'working' | 'done' | 'failed'
  const [progress, setProgress] = useState({ done: 0, of: 0 })
  const [outcome, setOutcome] = useState(null) // what the file came to, once it is made

  const known = !loadingDesigns && !designsLoadFailed
  const nothingSaved = known && designs.length === 0
  const working = phase === 'working'

  const download = async () => {
    setPhase('working')
    setOutcome(null)
    setProgress({ done: 0, of: 0 })
    const result = await readAllDesigns(user.id, { onProgress: (done, of) => setProgress({ done, of }) })
    if (!result.ok) {
      setPhase('failed')
      return
    }
    setOutcome(downloadDesignsFile({ email: user.email, designs: result.designs, unit }))
    setPhase('done')
  }

  return (
    <div>
      <div style={{ fontSize: 11, fontWeight: 700, color: color.muted, textTransform: 'uppercase', letterSpacing: 0.6, marginBottom: 6 }}>Your designs</div>
      {known && !nothingSaved && (
        <p style={{ fontSize: 12, color: color.muted, lineHeight: 1.55, margin: '0 0 10px' }}>
          You have {designs.length} saved {designs.length === 1 ? 'design' : 'designs'}.
        </p>
      )}
      {nothingSaved && <p style={{ fontSize: 12, color: color.text, margin: '0 0 10px' }}>No saved designs to download.</p>}
      <button
        className="pixel-btn"
        type="button"
        onClick={download}
        disabled={working || nothingSaved}
        style={{ ...solidButtonStyle(color, working || nothingSaved), width: '100%', borderRadius: radius.sm, fontSize: 12, cursor: working || nothingSaved ? 'default' : 'pointer' }}
      >
        {working ? 'Getting your designs…' : phase === 'failed' ? 'Try again' : 'Download all my designs'}
      </button>
      {working && (
        <div style={{ marginTop: 8 }}>
          <div role="status" style={{ fontSize: 12, color: color.text, marginBottom: 4 }}>
            {progress.of > 0 ? `Reading your designs: ${progress.done} of ${progress.of}` : 'Looking up your designs…'}
          </div>
          <div
            role="progressbar"
            aria-label="Reading your designs"
            aria-valuemin={0}
            aria-valuemax={progress.of}
            aria-valuenow={progress.done}
            style={{ height: 6, borderRadius: 3, background: color.surface, border: `1px solid ${color.border}`, overflow: 'hidden' }}
          >
            <div style={{ width: `${progress.of ? (progress.done / progress.of) * 100 : 0}%`, height: '100%', background: color.brand }} />
          </div>
        </div>
      )}
      {phase === 'failed' && (
        <div role="alert" style={{ fontSize: 12, color: color.danger, marginTop: 8, lineHeight: 1.5 }}>
          Couldn't read all your designs, so nothing was downloaded. Your designs are safe.
        </div>
      )}
      {phase === 'done' && outcome && (
        <div role="status" style={{ fontSize: 12, color: color.text, marginTop: 8, lineHeight: 1.5 }}>
          Saved {outcome.count} {outcome.count === 1 ? 'design' : 'designs'} to {outcome.fileName}.
          {outcome.unreadable > 0 && (
            <>
              {' '}
              {outcome.unreadable === 1 ? 'One design' : `${outcome.unreadable} designs`} could not be read as {outcome.unreadable === 1 ? 'a plan' : 'plans'}, so{' '}
              {outcome.unreadable === 1 ? 'it is' : 'they are'} in the file exactly as saved.
            </>
          )}
        </div>
      )}
    </div>
  )
}
