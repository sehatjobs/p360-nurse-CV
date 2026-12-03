// "Add documents": WhatsApp screenshots, certificates, passport pages, other CVs… The AI reads each one and the
// details it shows are added to this CV. Only empty fields are filled; a document that disagrees with the CV is
// flagged "Please check" instead of overwriting anything.
import { useEffect, useRef, useState } from 'react'
import { ApiError, extract } from '../extraction/api'
import { findPhoto } from '../extraction/photo'
import { ACCEPT, prepareFile, UploadError, type Prepared } from '../extraction/prepare'
import { toForm } from '../extraction/toForm'
import { mergeDocument } from '../lib/merge'
import type { Candidate } from '../store'

/** One thing to read: a file (dropped, chosen or pasted screenshot) or a pasted message. */
interface Item {
  name: string
  file?: File
  text?: string
}

/** Reads up to 3 documents at the same time; each is added to the CV as soon as it's read. */
const AT_ONCE = 3

export default function AddDocuments({ c, passcode, updateC }: { c: Candidate; passcode: string; updateC: (fn: (x: Candidate) => Candidate) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const box = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState<string[]>([])
  const [over, setOver] = useState(false)
  const [showText, setShowText] = useState(false)
  const [text, setText] = useState('')
  const [textError, setTextError] = useState('')
  const pasted = useRef(0)
  const docs = c.extraDocs ?? []

  const readOne = async (item: Item) => {
    const { name } = item
    setBusy((b) => [...b, name])
    try {
      const prepared: Prepared = item.file ? await prepareFile(item.file) : { kind: 'text', mediaType: 'text/plain', data: item.text!.trim() }
      const raw = await extract(passcode, { ...prepared, name }, () => {}, undefined, 'extra')
      const { form: found, flags: unsure, photoBox } = toForm(raw)
      const photo = item.file && !c.photo ? await findPhoto(item.file, photoBox) : ''
      updateC((x) => {
        const { form, flags, added } = mergeDocument(x.form, found, name)
        const known = new Set(x.flags.map((f) => f.fieldId))
        const newFlags = [...flags, ...unsure.map((f) => ({ ...f, reason: `${name}: ${f.reason}` }))].filter((f) => !known.has(f.fieldId) && known.add(f.fieldId))
        const note = added.length ? `${name}: added ${added.length} detail${added.length === 1 ? '' : 's'}.` : `${name}: nothing new found.`
        return {
          ...x,
          form,
          flags: [...x.flags, ...newFlags],
          notes: [...x.notes, note],
          photo: x.photo || photo,
          status: x.status === 'saved' ? 'ready' : x.status,
          extraDocs: [...(x.extraDocs ?? []), { name, at: new Date().toISOString(), added: added.length, flagged: newFlags.length }],
        }
      })
    } catch (err) {
      const known = err instanceof UploadError || err instanceof ApiError
      if (!known) console.error(err)
      const error = known ? (err as Error).message : 'Something went wrong reading this.'
      updateC((x) => ({ ...x, extraDocs: [...(x.extraDocs ?? []), { name, at: new Date().toISOString(), added: 0, flagged: 0, error }] }))
    } finally {
      setBusy((b) => b.filter((n, i) => n !== name || b.indexOf(name) !== i))
    }
  }

  const read = async (items: Item[]) => {
    const queue = [...items]
    const worker = async () => {
      for (let it = queue.shift(); it; it = queue.shift()) await readOne(it)
    }
    await Promise.all(Array.from({ length: Math.min(AT_ONCE, queue.length) }, worker))
  }

  const fromFiles = (files: File[]) =>
    files.map((f) => {
      // Pasted screenshots are all called "image.png": give them a name the recruiter can tell apart.
      if (/^image\.(png|jpe?g)$/i.test(f.name)) return { name: `Screenshot ${++pasted.current}`, file: f }
      return { name: f.name, file: f }
    })

  // Ctrl/⌘+V anywhere on the Call Guide: screenshots are read straight away. Plain text goes into the text box.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null
      if (target && (target.closest('input, textarea, select, [contenteditable="true"]') && !box.current?.contains(target))) return
      const files = Array.from(e.clipboardData?.files ?? [])
      if (files.length) {
        e.preventDefault()
        void read(fromFiles(files))
      }
    }
    document.addEventListener('paste', onPaste)
    return () => document.removeEventListener('paste', onPaste)
  })

  const sendText = () => {
    const t = text.trim()
    if (t.length < 5) return setTextError('Please paste the message first.')
    setTextError('')
    setText('')
    setShowText(false)
    void read([{ name: `Pasted message ${++pasted.current}`, text: t }])
  }

  return (
    <div className="docs-box-wrap" ref={box}>
      <div
        className={`docs-box docs-drop${over ? ' is-over' : ''}`}
        role="button"
        tabIndex={0}
        onClick={() => input.current?.click()}
        onKeyDown={(e) => (e.key === 'Enter' || e.key === ' ') && (e.preventDefault(), input.current?.click())}
        onDragOver={(e) => {
          e.preventDefault()
          setOver(true)
        }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => {
          e.preventDefault()
          setOver(false)
          const files = Array.from(e.dataTransfer.files)
          if (files.length) void read(fromFiles(files))
        }}
      >
        <strong>📎 More documents</strong>
        <p className="hint">
          Drop WhatsApp screenshots, certificates, registration/APC cards, passport pages, vaccination records or a newer CV here, or click to choose
          (PDF, Word, photos – 10 MB each). You can also paste screenshots (Ctrl/⌘+V). Only empty details are filled; anything different is marked
          “Please check”.
        </p>
        {busy.length > 0 && <p className="docs-busy">Reading {busy.length === 1 ? busy[0] : `${busy.length} documents`}…</p>}
      </div>
      <input
        ref={input}
        type="file"
        accept={ACCEPT}
        multiple
        hidden
        onChange={(e) => {
          const files = Array.from(e.target.files ?? [])
          e.target.value = ''
          if (files.length) void read(fromFiles(files))
        }}
      />
      {!showText ? (
        <button type="button" className="link-btn docs-text-link" onClick={() => setShowText(true)}>
          Or paste a message as text
        </button>
      ) : (
        <div className="docs-text">
          <label htmlFor="docs-text" className="field-label">Paste the candidate’s message (WhatsApp, e-mail…)</label>
          <textarea id="docs-text" className="input" rows={6} value={text} autoFocus onChange={(e) => setText(e.target.value)} placeholder="e.g. My APC for 2026 is active. Height 158 cm, weight 55 kg…" />
          {textError && <div className="error">{textError}</div>}
          <div className="docs-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={sendText}>Add to CV</button>
            <button type="button" className="btn btn-secondary btn-sm" onClick={() => (setShowText(false), setText(''), setTextError(''))}>Cancel</button>
          </div>
        </div>
      )}
      {docs.length > 0 && (
        <ul className="docs-list">
          {docs.map((d, i) => (
            <li key={i}>
              <span className="docs-name">{d.name}</span>{' '}
              {d.error ? (
                <span className="error">{d.error}</span>
              ) : (
                <span className="hint">
                  {d.added ? `${d.added} detail${d.added === 1 ? '' : 's'} added` : 'nothing new'}
                  {d.flagged ? ` · ${d.flagged} to check` : ''}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
