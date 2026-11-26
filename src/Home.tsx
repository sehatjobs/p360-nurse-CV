import { useRef, useState, type DragEvent } from 'react'
import { addFiles, addPastedText, openPrevious, retry } from './extraction/run'
import { ACCEPT, describeAccepted } from './extraction/prepare'
import { AskCandidate } from './review/AskCandidate'
import { findMissing } from './lib/missing'
import { originals, store, useCandidates, type Candidate, type Session } from './store'
import logo from './assets/p360-logo.jpg'

const STATUS_TEXT: Record<Candidate['status'], string> = {
  queued: 'Waiting…',
  reading: 'Reading…',
  found: 'Made before',
  ready: 'Ready to check',
  error: 'Couldn’t read',
  saved: 'Saved ✓',
}

export default function Home({ session, onOpen, onSignOut }: { session: Session; onOpen: (id: string) => void; onSignOut: () => void }) {
  const list = useCandidates()
  const input = useRef<HTMLInputElement>(null)
  const [drag, setDrag] = useState(false)
  const [paste, setPaste] = useState('')
  const [showPaste, setShowPaste] = useState(false)
  const [pasteError, setPasteError] = useState('')

  const take = (files: FileList | null) => {
    if (files?.length) addFiles(Array.from(files), session.passcode)
  }
  const onDrop = (e: DragEvent) => {
    e.preventDefault()
    setDrag(false)
    take(e.dataTransfer.files)
  }
  const submitPaste = () => {
    if (paste.trim().length < 40) return setPasteError('Please paste the whole CV text (it looks too short).')
    addPastedText(paste, session.passcode)
    setPaste('')
    setPasteError('')
    setShowPaste(false)
  }

  return (
    <div className="app">
      <header className="top-bar">
        <div className="top-inner">
          <span className="brand-logo"><img src={logo} alt="People360" /> <span>P360 CV Builder</span></span>
          <span className="who">
            {session.name} · <button type="button" className="link-btn small" onClick={onSignOut}>Sign out</button>
          </span>
        </div>
      </header>
      <main className="main wide">
        <h1 className="screen-title">Convert a CV</h1>
        <p className="screen-intro">Upload a candidate’s CV. We’ll read it, you check the details, and you get the CV in the P360 nurse template, as Word or PDF.</p>

        <div
          className={`dropzone${drag ? ' over' : ''}`}
          onDragOver={(e) => {
            e.preventDefault()
            setDrag(true)
          }}
          onDragLeave={() => setDrag(false)}
          onDrop={onDrop}
        >
          <div className="drop-icon" aria-hidden="true">📄</div>
          <p className="drop-title">Drop CVs here</p>
          <p className="hint center">{describeAccepted()}. You can add several at once.</p>
          <div className="drop-actions">
            <button type="button" className="btn btn-primary" onClick={() => input.current?.click()}>
              Choose files
            </button>
            <button type="button" className="btn btn-secondary" onClick={() => setShowPaste((v) => !v)} aria-expanded={showPaste}>
              Paste text instead
            </button>
          </div>
          <input
            ref={input}
            type="file"
            accept={ACCEPT}
            multiple
            hidden
            onChange={(e) => {
              take(e.target.files)
              e.target.value = ''
            }}
          />
        </div>

        {showPaste && (
          <div className="card paste-card">
            <label htmlFor="paste"><span className="field-label">Paste the CV text</span></label>
            <textarea id="paste" className="input paste-box" rows={10} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder="Copy everything from the CV (email, WhatsApp message…) and paste it here." />
            {pasteError && <div className="error">{pasteError}</div>}
            <button type="button" className="btn btn-primary" onClick={submitPaste}>
              Read this CV →
            </button>
          </div>
        )}

        <p className="privacy-line">
          🔒 The CV is processed by our AI provider (Anthropic) to create the formatted CV. It is only saved in the P360 Google Drive.
        </p>

        {list.length > 0 && (
          <section className="cand-section" aria-labelledby="cands-h">
            <h2 id="cands-h" className="section-h">Your CVs</h2>
            <ul className="cand-list">
              {list.map((c) => (
                <CandidateRow key={c.id} c={c} onOpen={() => onOpen(c.id)} passcode={session.passcode} recruiter={session.name} />
              ))}
            </ul>
            <p className="hint">Saved CVs disappear from this list after 7 days. Files you upload are not kept on this computer.</p>
          </section>
        )}
      </main>
    </div>
  )
}

function CandidateRow({ c, onOpen, passcode, recruiter }: { c: Candidate; onOpen: () => void; passcode: string; recruiter: string }) {
  const [confirm, setConfirm] = useState(false)
  const [showAsk, setShowAsk] = useState(false)
  const name = c.form.personal.fullName || c.previous?.name || c.fileName
  const ready = c.status === 'ready' || c.status === 'saved'
  const { items, gaps } = ready ? findMissing(c.form) : { items: [], gaps: [] }
  const toCheck = c.flags.length
  const canRetry = originals.has(c.id)
  return (
    <li className={`cand s-${c.status}`}>
      <div className="cand-main">
        <span className="cand-name">{name}</span>
        <span className="cand-file">{c.fileName !== name ? c.fileName : ''}</span>
        <span className={`cand-status s-${c.status}`}>
          {c.status === 'reading' ? <ReadingBar chars={c.progress} /> : STATUS_TEXT[c.status]}
          {ready && toCheck > 0 && <span className="pill flag-pill">⚠ {toCheck} to check</span>}
          {ready && items.length > 0 && (
            <button type="button" className="pill miss-pill as-btn" onClick={() => setShowAsk((v) => !v)} aria-expanded={showAsk}>
              {items.length - gaps.length > 0 ? `${items.length - gaps.length} missing` : ''}
              {items.length - gaps.length > 0 && gaps.length > 0 ? ' · ' : ''}
              {gaps.length > 0 ? `${gaps.length} gap${gaps.length > 1 ? 's' : ''}` : ''} {showAsk ? '▴' : '▾'}
            </button>
          )}
          {ready && items.length === 0 && <span className="pill ok-pill">Complete</span>}
        </span>
        {c.status === 'error' && <span className="error">{c.error}</span>}
        {c.status === 'found' && c.previous && (
          <span className="found-note">
            This CV was already converted by <strong>{c.previous.by || 'a recruiter'}</strong> on {c.previous.at}
            {c.previous.cv && <> (<a href={c.previous.cv} target="_blank" rel="noreferrer">see it in Drive</a>)</>}. Start from that CV to save time.
          </span>
        )}
      </div>
      {showAsk && (
        <div className="cand-ask">
          <AskCandidate form={c.form} items={items} recruiter={recruiter} />
        </div>
      )}
      <div className="cand-actions">
        {(c.status === 'ready' || c.status === 'saved') && (
          <button type="button" className="btn btn-primary btn-sm" onClick={onOpen}>
            {c.status === 'saved' ? 'Open' : 'Check & finish →'}
          </button>
        )}
        {c.status === 'found' && (
          <>
            <button type="button" className="btn btn-primary btn-sm" onClick={() => { openPrevious(c.id); onOpen() }}>
              Use the latest CV →
            </button>
            {canRetry && (
              <button type="button" className="link-btn small" onClick={() => retry(c.id, passcode, true)}>
                Start fresh instead
              </button>
            )}
          </>
        )}
        {c.status === 'error' && canRetry && (
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => retry(c.id, passcode)}>
            Try again
          </button>
        )}
        {c.status !== 'reading' && c.status !== 'queued' && (
          <button
            type="button"
            className={`link-btn small${confirm ? ' danger' : ''}`}
            onClick={() => {
              if (confirm) return store.remove(c.id)
              setConfirm(true)
              window.setTimeout(() => setConfirm(false), 4000)
            }}
          >
            {confirm ? 'Click again to remove' : 'Remove'}
          </button>
        )}
      </div>
    </li>
  )
}

/** Claude writes roughly 3,000–6,000 characters for a CV, so this gives a fair sense of progress. */
function ReadingBar({ chars }: { chars: number }) {
  const pct = Math.min(95, 8 + Math.round((chars / 5000) * 87))
  return (
    <span className="reading">
      <span className="reading-text">{chars ? 'Writing out the details…' : 'Reading the CV…'}</span>
      <span className="bar small" role="progressbar" aria-label="Reading progress" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
        <span className="bar-fill" style={{ width: `${pct}%` }} />
      </span>
    </span>
  )
}
