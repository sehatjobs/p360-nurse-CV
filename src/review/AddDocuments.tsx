// "Add documents": WhatsApp screenshots, certificates, passport pages, other CVs… The AI reads each one and the
// details it shows are added to this CV. Only empty fields are filled; a document that disagrees with the CV is
// flagged "Please check" instead of overwriting anything.
import { useRef, useState } from 'react'
import { ApiError, extract } from '../extraction/api'
import { findPhoto } from '../extraction/photo'
import { ACCEPT, prepareFile, UploadError } from '../extraction/prepare'
import { toForm } from '../extraction/toForm'
import { mergeDocument } from '../lib/merge'
import type { Candidate } from '../store'

export interface ExtraDoc {
  name: string
  at: string
  added: number
  flagged: number
  error?: string
}

export default function AddDocuments({ c, passcode, updateC }: { c: Candidate; passcode: string; updateC: (fn: (x: Candidate) => Candidate) => void }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState('')
  const docs = c.extraDocs ?? []

  const read = async (files: File[]) => {
    for (const file of files) {
      setBusy(file.name)
      const log = (d: Omit<ExtraDoc, 'name' | 'at'>) => updateC((x) => ({ ...x, extraDocs: [...(x.extraDocs ?? []), { name: file.name, at: new Date().toISOString(), ...d }] }))
      try {
        const prepared = await prepareFile(file)
        const raw = await extract(passcode, { ...prepared, name: file.name }, () => {}, undefined, 'extra')
        const { form: found, flags: unsure, photoBox } = toForm(raw)
        const photo = c.photo ? '' : await findPhoto(file, photoBox)
        updateC((x) => {
          const { form, flags, added } = mergeDocument(x.form, found, file.name)
          const known = new Set(x.flags.map((f) => f.fieldId))
          const newFlags = [...flags, ...unsure.map((f) => ({ ...f, reason: `${file.name}: ${f.reason}` }))].filter((f) => !known.has(f.fieldId) && known.add(f.fieldId))
          const note = added.length ? `${file.name}: added ${added.length} detail${added.length === 1 ? '' : 's'}.` : `${file.name}: nothing new found.`
          return {
            ...x,
            form,
            flags: [...x.flags, ...newFlags],
            notes: [...x.notes, note],
            photo: x.photo || photo,
            status: x.status === 'saved' ? 'ready' : x.status,
            extraDocs: [...(x.extraDocs ?? []), { name: file.name, at: new Date().toISOString(), added: added.length, flagged: newFlags.length }],
          }
        })
      } catch (err) {
        const message = err instanceof UploadError || err instanceof ApiError ? err.message : 'Something went wrong reading this file.'
        if (!(err instanceof UploadError || err instanceof ApiError)) console.error(err)
        log({ added: 0, flagged: 0, error: message })
      }
    }
    setBusy('')
  }

  return (
    <div className="docs-box">
      <div className="docs-head">
        <strong>📎 More documents</strong>
        <span className="hint">WhatsApp screenshots, certificates, passport, APC card, another CV… The details they show are added to this CV.</span>
      </div>
      <div className="docs-actions">
        <button type="button" className="btn btn-secondary btn-sm" disabled={!!busy} onClick={() => input.current?.click()}>
          {busy ? `Reading ${busy.slice(0, 30)}…` : 'Add documents'}
        </button>
        <span className="hint">Only empty details are filled. Anything different from the CV is marked “Please check”.</span>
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
          if (files.length) void read(files)
        }}
      />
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
