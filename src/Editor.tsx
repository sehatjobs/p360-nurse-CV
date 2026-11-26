// One CV: the live P360 CV on the left, and on the right the call guide (what to ask the candidate),
// the full fill-in form, the original CV and notes. Downloads and "Save to Drive" sit in the top bar.
import { useCallback, useEffect, useMemo, useRef, useState, type ComponentType } from 'react'
import logo from './assets/p360-logo.jpg'
import CvPreview from './components/CvPreview'
import { buildCv, cvFileName } from './lib/cv'
import { hiddenLabel } from './lib/hide'
import { findMissing, SCREEN } from './lib/missing'
import { saveFile } from './lib/save'
import { postToWebhook, WEBHOOK_URL } from './lib/webhook'
import AddDocuments from './review/AddDocuments'
import CallGuide from './review/CallGuide'
import { FlagsContext } from './review/flags'
import OriginalView from './review/OriginalView'
import { sourcesOf } from './review/sources'
import CovidRefs from './steps/CovidRefs'
import Education from './steps/Education'
import Experience, { newJob } from './steps/Experience'
import Others from './steps/Others'
import Passport from './steps/Passport'
import Personal from './steps/Personal'
import Registration from './steps/Registration'
import type { StepProps } from './steps/types'
import { originals, useCandidate, type Candidate, type Session } from './store'
import type { FormData } from './types'

const STEPS: { title: string; Comp: ComponentType<StepProps> }[] = [
  { title: 'Personal details', Comp: Personal },
  { title: 'Passport details', Comp: Passport },
  { title: 'Educational details', Comp: Education },
  { title: 'Registration details', Comp: Registration },
  { title: 'Experience summary', Comp: Experience },
  { title: 'Others', Comp: Others },
  { title: 'Covid vaccination & references', Comp: CovidRefs },
]
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
/** The Drive folder "P360 – Converted CVs" (set in netlify.toml). */
const DRIVE_FOLDER_URL: string = import.meta.env?.VITE_DRIVE_FOLDER_URL ?? ''

type Tab = 'guide' | 'form' | 'original' | 'notes'

/** Messages shown on fields. Only the full name and one job stop the CV being saved. */
function fieldErrors(form: FormData, screen: number): Record<string, string> {
  const e: Record<string, string> = {}
  if (screen === SCREEN.personal) {
    if (!form.personal.fullName.trim()) e.fullName = 'Required – add the candidate’s full name.'
    if (form.personal.email.trim() && !EMAIL_RE.test(form.personal.email.trim())) e.email = 'This email doesn’t look right – please check it.'
  }
  if (screen === SCREEN.experience && !form.jobs.some((j) => j.position.trim() && j.employer.trim())) {
    e.jobs = 'Required – add at least one job with its employer and position.'
    if (!form.jobs[0]?.position.trim()) e.jobPosition = 'Add the position.'
    if (!form.jobs[0]?.employer.trim()) e.jobEmployer = 'Add the employer.'
  }
  return e
}

function missingRequired(form: FormData): { label: string; screen: number }[] {
  const out: { label: string; screen: number }[] = []
  if (fieldErrors(form, SCREEN.personal).fullName) out.push({ label: 'Full name', screen: SCREEN.personal })
  if (fieldErrors(form, SCREEN.experience).jobs) out.push({ label: 'At least one job', screen: SCREEN.experience })
  return out
}

export default function Editor({ id, session, onBack }: { id: string; session: Session; onBack: () => void }) {
  const [c, updateC] = useCandidate(id)
  const [tab, setTab] = useState<Tab>('guide')
  const [saving, setSaving] = useState(false)
  const [saveFailed, setSaveFailed] = useState(false)
  const [originalNote, setOriginalNote] = useState('')
  const [busy, setBusy] = useState<'' | 'docx' | 'pdf'>('')
  const [message, setMessage] = useState('')
  const [, setTick] = useState(0)
  const panelRef = useRef<HTMLDivElement>(null)

  const form = c?.form
  const screen = Math.min(c?.screen ?? 0, STEPS.length - 1)

  // Any change after saving means the Drive copy is out of date, so "Save to Drive" lights up again.
  const update = useCallback(
    (fn: (f: FormData) => FormData) => updateC((x) => ({ ...x, form: fn(x.form), status: x.status === 'saved' ? 'ready' : x.status })),
    [updateC],
  )
  const dismiss = useCallback((fieldId: string) => updateC((x) => ({ ...x, flags: x.flags.filter((f) => f.fieldId !== fieldId) })), [updateC])
  const { items: askItems, gaps } = useMemo(() => (form ? findMissing(form) : { items: [], gaps: [] }), [form])
  const missingIds = useMemo(() => new Set(askItems.map((i) => i.fieldId)), [askItems])
  const sources = useMemo(() => (form ? sourcesOf(form, c?.cvValues) : {}), [form, c?.cvValues])
  const flagsApi = useMemo(() => ({ flags: c?.flags ?? [], missing: missingIds, sources, dismiss }), [c?.flags, missingIds, sources, dismiss])
  const cv = useMemo(() => (form ? buildCv(form) : null), [form])
  const errors = useMemo(() => (form ? fieldErrors(form, screen) : {}), [form, screen])
  const required = useMemo(() => (form ? missingRequired(form) : []), [form])

  // Start the employment step with one empty job card when the CV had none.
  useEffect(() => {
    if (tab === 'form' && screen === SCREEN.experience) update((f) => (f.jobs.length ? f : { ...f, jobs: [newJob()] }))
  }, [tab, screen, update])

  if (!c || !form || !cv) {
    return (
      <div className="app">
        <main className="main">
          <p>This CV is no longer here.</p>
          <button type="button" className="btn btn-secondary" onClick={onBack}>← Back to the list</button>
        </main>
      </div>
    )
  }

  const go = (to: number) => {
    updateC((x) => ({ ...x, screen: to }))
    panelRef.current?.scrollTo({ top: 0 })
  }

  /** Opens the Fill-In Form at a step and highlights one field. */
  const openForm = (to: number, fieldId?: string) => {
    setTab('form')
    go(to)
    const rowId = fieldId ? /-([^-]+)$/.exec(fieldId)?.[1] : undefined
    window.setTimeout(() => {
      if (rowId) window.dispatchEvent(new CustomEvent('cv-open-row', { detail: rowId }))
      window.setTimeout(() => {
        const el = fieldId ? panelRef.current?.querySelector<HTMLElement>(`[data-field="${CSS.escape(fieldId)}"]`) : null
        el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
        el?.classList.add('pulse')
        window.setTimeout(() => el?.classList.remove('pulse'), 1600)
      }, 80)
    }, 60)
  }

  const photo = async () => (c.photo ? photoForDocx(c.photo) : undefined)
  const makeDocx = async () => (await import('./lib/docxFill')).buildDocxBlob(cv, await photo())

  const download = async (kind: 'docx' | 'pdf') => {
    setBusy(kind)
    setMessage('')
    try {
      const blob = kind === 'pdf' ? await (await import('./lib/pdf')).buildPdfBlob(cv, c.photo || undefined) : await makeDocx()
      await saveFile(blob, cvFileName(form.personal.fullName, kind))
    } catch (err) {
      console.error(err)
      setMessage('Sorry, the download didn’t work. Please try again.')
    } finally {
      setBusy('')
    }
  }

  const saveToDrive = async () => {
    if (required.length) {
      setMessage(`Before saving, please add: ${required.map((r) => r.label).join(', ')}.`)
      openForm(required[0].screen)
      return
    }
    setSaving(true)
    setSaveFailed(false)
    setMessage('')
    try {
      const name = cvFileName(form.personal.fullName)
      const result = await postToWebhook({
        form, cv, fileName: name, blob: await makeDocx(), original: originals.get(id), convertedBy: session.name, sourceFileName: c.fileName,
        fileHash: c.fileHash, gaps, askItems,
      })
      setOriginalNote(
        result.originalSkipped === 'too-big'
          ? `The original (${c.fileName}) is over 4.6 MB, too big to save automatically – please upload it to the folder yourself.`
          : result.originalSkipped === 'missing'
            ? `The original (${c.fileName}) wasn’t saved because the page was refreshed. Attach it in “Original CV” and save again, or upload it to the folder yourself.`
            : '',
      )
      if (result.ok) updateC((x) => ({ ...x, status: 'saved', savedAt: new Date().toISOString(), savedFileName: name, links: result.links }))
      else setSaveFailed(true)
    } catch (err) {
      console.error(err)
      setSaveFailed(true)
    } finally {
      setSaving(false)
    }
  }

  const saved = c.status === 'saved'
  const step = STEPS[screen]
  const StepComp = step.Comp
  const toCheck = c.flags.length + required.length

  return (
    <FlagsContext.Provider value={flagsApi}>
      <div className="ed">
        <header className="ed-bar">
          <div className="ed-bar-left">
            <button type="button" className="link-btn small" onClick={onBack}>← All CVs</button>
            <img className="ed-logo" src={logo} alt="People360" />
          </div>
          <div className="ed-actions">
            <button type="button" className="btn btn-outline btn-sm" onClick={() => download('docx')} disabled={!!busy}>{busy === 'docx' ? 'Preparing…' : 'CV (.docx)'}</button>
            <button type="button" className="btn btn-outline btn-sm" onClick={() => download('pdf')} disabled={!!busy}>{busy === 'pdf' ? 'Preparing…' : 'CV (PDF)'}</button>
            {WEBHOOK_URL && (
              <button type="button" className={`btn btn-sm ${saved ? 'btn-saved' : 'btn-primary'}`} onClick={saveToDrive} disabled={saving}>
                {saving ? 'Saving…' : saved ? '✓ Saved to Drive' : 'Save to Drive'}
              </button>
            )}
            <span className="who">{session.name}</span>
          </div>
        </header>

        {(message || saveFailed || (saved && c.links.cv) || originalNote) && (
          <div className="ed-status" role="status">
            {message && <span className="error">{message}</span>}
            {saveFailed && (
              <span className="error">
                Couldn’t save to Google Drive. Your work is still here. <button type="button" className="link-btn" onClick={saveToDrive}>Try again</button>
              </span>
            )}
            {saved && c.links.cv && (
              <span className="ok-line">
                ✓ Saved by {session.name}:{' '}
                <a href={c.links.cv} target="_blank" rel="noreferrer">CV in Drive</a>
                {c.links.original && <> · <a href={c.links.original} target="_blank" rel="noreferrer">Original</a></>}
                {c.links.sheet && <> · <a href={c.links.sheet} target="_blank" rel="noreferrer">Row in the sheet</a></>}
              </span>
            )}
            {originalNote && (
              <span className="warn-line">
                {originalNote} {DRIVE_FOLDER_URL && <a href={DRIVE_FOLDER_URL} target="_blank" rel="noreferrer">Open the folder</a>}
              </span>
            )}
          </div>
        )}

        <div className="ed-grid">
          <section className="ed-left" aria-label="CV preview">
            {form.hidden.length === 0 ? (
              <p className="hidden-bar hint">Tip: point at a line on the CV and click ✕ to leave it off the CV.</p>
            ) : (
              <div className="hidden-bar">
                <span className="hint">Not shown on the CV:</span>
                {form.hidden.map((k) => (
                  <button key={k} type="button" className="hidden-chip" title="Show it on the CV again" onClick={() => update((f) => ({ ...f, hidden: f.hidden.filter((x) => x !== k) }))}>
                    {hiddenLabel(k)} ↺
                  </button>
                ))}
              </div>
            )}
            <CvPreview cv={cv} photo={c.photo} onHide={(k) => update((f) => (f.hidden.includes(k) ? f : { ...f, hidden: [...f.hidden, k] }))} />
          </section>

          <section className="ed-right" aria-label="Call guide and editing">
            <nav className="ed-tabs" role="tablist">
              {(
                [
                  ['guide', 'Call Guide', askItems.length],
                  ['form', 'Fill-In Form', 0],
                  ['original', 'Original CV', 0],
                  ['notes', 'Notes', toCheck],
                ] as [Tab, string, number][]
              ).map(([k, label, n]) => (
                <button key={k} type="button" role="tab" aria-selected={tab === k} className={tab === k ? 'on' : ''} onClick={() => setTab(k)}>
                  {label}
                  {n > 0 && <span className={`tab-count${k === 'notes' ? ' warn' : ''}`}>{n}</span>}
                </button>
              ))}
            </nav>
            <div className="ed-panel" ref={panelRef}>
              {tab === 'guide' && <AddDocuments c={c} passcode={session.passcode} updateC={updateC} />}
              {tab === 'guide' && (
                <CallGuide
                  form={form}
                  update={update}
                  flags={c.flags}
                  dismissFlag={dismiss}
                  sources={sources}
                  askItems={askItems}
                  recruiter={session.name}
                  onOpenForm={openForm}
                />
              )}
              {tab === 'form' && (
                <div className="form-tab">
                  <select className="input select step-select" aria-label="Section" value={screen} onChange={(e) => go(Number(e.target.value))}>
                    {STEPS.map((s, i) => <option key={s.title} value={i}>{i + 1}. {s.title}</option>)}
                  </select>
                  <p className="legend" aria-label="What the labels mean">
                    <span className="src-tag src-cv">From CV</span>
                    <span className="src-tag src-you">Added by you</span>
                    <span className="src-tag src-missing">Missing – ask candidate</span>
                  </p>
                  <StepComp form={form} update={update} errors={errors} photo={c.photo} setPhoto={(p) => updateC((x) => ({ ...x, photo: p }))} />
                  <div className="form-nav">
                    {screen > 0 ? <button type="button" className="btn btn-ghost" onClick={() => go(screen - 1)}>← {STEPS[screen - 1].title}</button> : <span />}
                    {screen < STEPS.length - 1 && <button type="button" className="btn btn-secondary" onClick={() => go(screen + 1)}>{STEPS[screen + 1].title} →</button>}
                  </div>
                </div>
              )}
              {tab === 'original' && (
                <OriginalView
                  id={id}
                  fileName={c.fileName}
                  onAttach={(f) => {
                    originals.set(id, f)
                    setTick((t) => t + 1)
                  }}
                />
              )}
              {tab === 'notes' && <NotesTab c={c} required={required} update={update} onJump={openForm} />}
            </div>
          </section>
        </div>
      </div>
    </FlagsContext.Provider>
  )
}

/** PNG data URL → bytes and size for the Word file. */
async function photoForDocx(dataUrl: string) {
  const img = new Image()
  img.src = dataUrl
  await img.decode()
  const bin = atob(dataUrl.split(',')[1])
  const png = new Uint8Array(bin.length)
  for (let i = 0; i < bin.length; i++) png[i] = bin.charCodeAt(i)
  return { png, width: img.naturalWidth, height: img.naturalHeight }
}

function NotesTab(props: { c: Candidate; required: { label: string; screen: number }[]; update: (fn: (f: FormData) => FormData) => void; onJump: (screen: number, fieldId?: string) => void }) {
  const { c, required } = props
  return (
    <div className="notes-tab">
      <label className="field-label" htmlFor="recruiterNotes">Your notes from the call</label>
      <p className="hint">For our records only (saved in the sheet). Never printed on the CV.</p>
      <textarea
        id="recruiterNotes"
        className="input"
        rows={6}
        placeholder="e.g. Prefers Singapore. Available for interview after 5pm."
        value={c.form.recruiterNotes ?? ''}
        onChange={(e) => props.update((f) => ({ ...f, recruiterNotes: e.target.value }))}
      />
      {required.length > 0 && (
        <>
          <h3 className="guide-h">Needed before saving</h3>
          <ul className="checklist-plain">
            {required.map((m) => (
              <li key={m.label}><button type="button" className="link-btn" onClick={() => props.onJump(m.screen)}>{m.label} →</button></li>
            ))}
          </ul>
        </>
      )}
      {c.flags.length > 0 && (
        <>
          <h3 className="guide-h">The AI wasn’t sure about</h3>
          <ul className="checklist-plain">
            {c.flags.map((f) => (
              <li key={f.fieldId}>
                <button type="button" className="link-btn" onClick={() => props.onJump(f.screen, f.fieldId)}>{f.label} →</button>
                <span className="hint"> {f.reason}</span>
              </li>
            ))}
          </ul>
        </>
      )}
      {c.notes.length > 0 && (
        <>
          <h3 className="guide-h">Notes from the AI</h3>
          <ul className="notes">{c.notes.map((n, i) => <li key={i}>{n}</li>)}</ul>
        </>
      )}
    </div>
  )
}
