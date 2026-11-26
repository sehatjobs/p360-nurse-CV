// Pre-screen call guide: every question for the candidate, marked Answered / Needs asking / Please check.
// Answers typed here go straight into the CV on the left.
import { useMemo, useState } from 'react'
import { Choice, FlexDate } from '../components/ui'
import { formatDMY } from '../lib/dates'
import { answered, callGuide, type Question } from '../lib/callGuide'
import type { MissingItem } from '../lib/missing'
import type { FormData } from '../types'
import type { Flag } from '../extraction/toForm'
import type { Source } from './sources'
import { AskCandidate } from './AskCandidate'

interface Props {
  form: FormData
  update: (fn: (f: FormData) => FormData) => void
  flags: Flag[]
  dismissFlag: (fieldId: string) => void
  sources: Record<string, Source>
  askItems: MissingItem[]
  recruiter: string
  onOpenForm: (screen: number, fieldId: string) => void
}

export default function CallGuide(props: Props) {
  const { form } = props
  const questions = useMemo(() => callGuide(form), [form])
  const [show, setShow] = useState<'all' | 'open'>('all')
  const countable = questions.filter((q) => q.kind.type !== 'open')
  const done = countable.filter((q) => answered(q, form)).length
  const visible = questions.filter((q) => show === 'all' || !answered(q, form) || props.flags.some((f) => f.fieldId === q.fieldId))
  const sections = [...new Set(visible.map((q) => q.section))]

  return (
    <div className="guide">
      <div className="wa-box">
        <div className="wa-box-head">
          <strong>📋 {props.askItems.length ? `${props.askItems.length} thing${props.askItems.length === 1 ? '' : 's'} to ask the candidate` : 'Nothing missing'}</strong>
          <span className="hint">Send it all in one WhatsApp message, or go through the questions below on one call.</span>
        </div>
        <AskCandidate form={form} items={props.askItems} recruiter={props.recruiter} compact />
      </div>

      <div className="guide-top">
        <div>
          <div className="guide-count">{done} of {countable.length} answered</div>
          <span className="bar" aria-hidden="true"><span className="bar-fill" style={{ width: `${countable.length ? Math.round((done / countable.length) * 100) : 0}%` }} /></span>
        </div>
        <select className="input select guide-filter" aria-label="Show" value={show} onChange={(e) => setShow(e.target.value as 'all' | 'open')}>
          <option value="all">Show all questions</option>
          <option value="open">Only what still needs asking</option>
        </select>
      </div>

      {sections.length === 0 && <p className="all-clear">✓ Everything is answered.</p>}
      {sections.map((sec, i) => (
        <section key={sec} className="guide-section">
          <h3 className="guide-h">{i + 1}. {sec}</h3>
          {visible.filter((q) => q.section === sec).map((q) => (
            <QuestionCard key={q.id} q={q} {...props} />
          ))}
        </section>
      ))}
    </div>
  )
}

function QuestionCard({ q, form, update, flags, dismissFlag, sources, onOpenForm }: Props & { q: Question }) {
  const value = q.get(form)
  const flag = flags.find((f) => f.fieldId === q.fieldId && q.kind.type !== 'open')
  const isAnswered = answered(q, form)
  const status = flag ? 'check' : isAnswered ? 'answered' : 'ask'
  const set = (v: string) => update((f) => q.set(f, v))
  const source = sources[q.fieldId]
  const inputId = `q-${q.id}`

  return (
    <div className={`q-card q-${status}`} data-field={q.fieldId}>
      <div className="q-head">
        <label className="q-text" htmlFor={inputId}>{q.question}</label>
        <span className="q-pill">{status === 'check' ? 'Please check' : status === 'answered' ? 'Answered' : 'Needs asking'}</span>
      </div>
      {flag && (
        <div className="q-flag">
          <span>{flag.reason}</span>
          <button type="button" className="flag-ok" onClick={() => dismissFlag(q.fieldId)}>Looks right ✓</button>
        </div>
      )}
      <Answer q={q} id={inputId} value={value} set={set} onOpen={() => onOpenForm(q.screen, q.fieldId)} />
      {q.suggestion && value.trim() !== q.suggestion.value && (
        <div className="q-suggest">
          <span>From our hospital list: <strong>{q.suggestion.value}</strong> <span className="hint">({q.suggestion.note})</span></span>
          <button type="button" className="btn btn-secondary btn-sm" onClick={() => set(q.suggestion!.value)}>{value.trim() ? 'Replace with this' : 'Use this'}</button>
        </div>
      )}
      <div className="q-foot">
        {q.kind.type === 'date' && value ? <span>On the CV: <strong>{formatDMY(value)}</strong>. </span> : null}
        {isAnswered && source === 'cv' && 'Pre-filled from the uploaded CV. '}
        {isAnswered && source === 'recruiter' && 'Added by you. '}
        {q.hint}
      </div>
    </div>
  )
}

function Answer({ q, id, value, set, onOpen }: { q: Question; id: string; value: string; set: (v: string) => void; onOpen: () => void }) {
  const [draft, setDraft] = useState<string | null>(null)
  const k = q.kind
  switch (k.type) {
    case 'select':
      return <Choice id={id} options={k.options} value={value} onChange={set} placeholder="Choose…" />
    case 'date':
      return <FlexDate id={id} label={q.question} fromYear={1950} future={12} value={value} onChange={set} />
    case 'open':
      return <button type="button" className="btn btn-secondary btn-sm" onClick={onOpen}>Add it in the Fill-In Form →</button>
    case 'textarea':
    case 'lines':
      return (
        <textarea
          id={id}
          className="input q-area"
          rows={Math.min(8, Math.max(2, value.split('\n').length + 1))}
          placeholder={k.placeholder ?? "Candidate's response…"}
          value={value}
          onChange={(e) => set(e.target.value)}
          onBlur={() => k.type === 'lines' && set(value.split('\n').filter((l) => l.trim()).join('\n'))}
        />
      )
    default:
      return (
        <>
          <input
            id={id}
            className="input"
            list={k.list ? `${id}-list` : undefined}
            placeholder={k.placeholder ?? "Candidate's response…"}
            value={draft ?? value}
            onChange={(e) => (q.commitOnBlur ? setDraft(e.target.value) : set(e.target.value))}
            onBlur={() => {
              if (draft != null) set(draft)
              setDraft(null)
            }}
          />
          {k.list && <datalist id={`${id}-list`}>{k.list.map((o) => <option key={o} value={o} />)}</datalist>}
        </>
      )
  }
}
