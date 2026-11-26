import { useEffect, useState } from 'react'
import { AddButton, BulletEditor, Field, FlexDate, RowTools, TextInput } from '../components/ui'
import { AREAS, COUNTRIES, HOSPITAL_TYPES, NOTICE_PERIODS, POSITIONS } from '../data/options'
import { jobDuration, jobPeriod, sortJobsNewestFirst, totalExperience } from '../lib/cv'
import { move, uid } from '../lib/form'
import { findGaps } from '../lib/gaps'
import { findHospital, sourceLabel } from '../lib/hospitals'
import { useRowCounts } from '../review/flags'
import type { Job } from '../types'
import type { StepProps } from './types'

export function newJob(): Job {
  return { id: uid(), employer: '', beds: '', type: '', area: '', position: '', from: '', to: '', present: false, country: '', reasonForLeaving: '', duties: [] }
}

export default function Experience({ form, update, errors }: StepProps) {
  const jobs = form.jobs
  const [openId, setOpenId] = useState<string | null>(null)
  const setJobs = (fn: (j: Job[]) => Job[]) => update((f) => ({ ...f, jobs: fn(f.jobs) }))
  const setJob = (id: string, patch: Partial<Job>) => setJobs((js) => js.map((j) => (j.id === id ? { ...j, ...patch } : j)))
  const sorted = sortJobsNewestFirst(jobs)
  const isSorted = jobs.every((j, i) => sorted[i].id === j.id)
  const newestId = sortJobsNewestFirst(jobs.filter((j) => j.position.trim() || j.employer.trim()))[0]?.id
  const total = totalExperience(jobs)
  const { gaps, startLabel, undatedJobs } = findGaps(form)

  // The "To check" list can ask for a job card to be opened.
  useEffect(() => {
    const open = (e: Event) => {
      const id = (e as CustomEvent<string>).detail
      if (jobs.some((j) => j.id === id)) setOpenId(id)
    }
    window.addEventListener('cv-open-row', open)
    return () => window.removeEventListener('cv-open-row', open)
  }, [jobs])

  return (
    <>
      <div className="stat-row">
        <div className="stat"><span className="stat-label">Total nursing experience</span><strong>{total || '—'}</strong></div>
        <div className="stat"><span className="stat-label">Jobs</span><strong>{jobs.length}</strong></div>
        <div className={`stat${gaps.length ? ' warn' : ''}`}><span className="stat-label">Gaps over 6 months</span><strong>{gaps.length}</strong></div>
      </div>

      {gaps.length > 0 && (
        <div className="banner gap-banner" role="status">
          <strong>Employment gaps to follow up</strong> <span className="hint">(counted from {startLabel})</span>
          <ul>
            {gaps.map((g) => (
              <li key={g.from}><strong>{g.duration}</strong> – {g.period}. {g.context}.</li>
            ))}
          </ul>
          <span className="hint">These are in the WhatsApp message and the Call Guide. They are not printed on the CV.</span>
        </div>
      )}
      {undatedJobs > 0 && <p className="hint">⚠ {undatedJobs} job{undatedJobs > 1 ? 's have' : ' has'} no start or end month, so the gap check may be incomplete.</p>}
      {errors.jobs && <div className="error banner" role="alert">{errors.jobs}</div>}

      <Field label="Notice period" id="notice" hint="Printed under the most recent employer.">
        <TextInput id="notice" list="notice-list" value={form.noticePeriod} placeholder="e.g. 1 month" onValue={(v) => update((f) => ({ ...f, noticePeriod: v }))} />
      </Field>
      <datalist id="notice-list">{NOTICE_PERIODS.map((n) => <option key={n} value={n} />)}</datalist>

      <div id="jobs" data-field="jobs" />
      {jobs.map((j, i) => {
        const open = openId === j.id
        const years = jobDuration(j)
        return (
          <div className={`card job-card${open ? ' open' : ''}`} key={j.id}>
            <div className="card-head">
              <button type="button" className="card-toggle" aria-expanded={open} onClick={() => setOpenId(open ? null : j.id)}>
                <span className="card-title">
                  {j.employer.trim() || 'New job'}
                  {j.area && <span className="muted">, {j.area}</span>}
                </span>
                <span className="card-sub">
                  {[j.position.trim(), jobPeriod(j)].filter(Boolean).join(' · ')}
                  {years && <span className="pill">{years}</span>}
                </span>
                <RowBadges rowId={j.id} />
              </button>
              <RowTools what="job" index={i} count={jobs.length} onMove={(to) => setJobs((js) => move(js, i, to))} onRemove={() => setJobs((js) => js.filter((x) => x.id !== j.id))} />
            </div>
            {open && (
              <div className="card-body">
                <Field label="Name of employer" id={`job-emp-${j.id}`} required error={i === 0 ? errors.jobEmployer : undefined}>
                  <TextInput id={`job-emp-${j.id}`} value={j.employer} placeholder="e.g. Hospital Sultanah Aminah" onValue={(v) => setJob(j.id, { employer: v })} />
                </Field>
                <HospitalHint job={j} onUse={(patch) => setJob(j.id, patch)} />
                <div className="grid-2">
                  <Field label="Bed capacity" id={`job-beds-${j.id}`}>
                    <TextInput id={`job-beds-${j.id}`} inputMode="numeric" value={j.beds} onValue={(v) => setJob(j.id, { beds: v })} />
                  </Field>
                  <Field label="Type" id={`job-type-${j.id}`}>
                    <TextInput id={`job-type-${j.id}`} list="hosp-types" value={j.type} placeholder="e.g. Government" onValue={(v) => setJob(j.id, { type: v })} />
                  </Field>
                </div>
                <div className="grid-2">
                  <Field label="Area of exposure" id={`job-area-${j.id}`}>
                    <TextInput id={`job-area-${j.id}`} list="areas" value={j.area} placeholder="e.g. ICU" onValue={(v) => setJob(j.id, { area: v })} />
                  </Field>
                  <Field label="Position" id={`job-pos-${j.id}`} required error={i === 0 ? errors.jobPosition : undefined}>
                    <TextInput id={`job-pos-${j.id}`} list="positions" value={j.position} placeholder="e.g. Staff Nurse" onValue={(v) => setJob(j.id, { position: v })} />
                  </Field>
                </div>
                <Field label="From" id={`job-from-${j.id}`}>
                  <FlexDate id={`job-from-${j.id}`} label="From" fromYear={1975} value={j.from} onChange={(v) => setJob(j.id, { from: v })} />
                </Field>
                {!j.present && (
                  <Field label="To" id={`job-to-${j.id}`}>
                    <FlexDate id={`job-to-${j.id}`} label="To" fromYear={1975} value={j.to} onChange={(v) => setJob(j.id, { to: v })} />
                  </Field>
                )}
                <label className="toggle">
                  <input type="checkbox" checked={j.present} onChange={(e) => setJob(j.id, { present: e.target.checked, to: e.target.checked ? '' : j.to })} />
                  <span className="toggle-track" aria-hidden="true" />
                  Currently working here
                </label>
                {years && <p className="computed">That's <strong>{years}</strong>.</p>}
                <Field label="Country of employer" id={`job-country-${j.id}`}>
                  <TextInput id={`job-country-${j.id}`} list="countries" value={j.country} placeholder="e.g. Malaysia" onValue={(v) => setJob(j.id, { country: v })} />
                </Field>
                {j.id !== newestId && (
                  <Field label="Reason for leaving" id={`job-reason-${j.id}`}>
                    <TextInput id={`job-reason-${j.id}`} value={j.reasonForLeaving} onValue={(v) => setJob(j.id, { reasonForLeaving: v })} />
                  </Field>
                )}
                <Field label="Duties and responsibilities" id={`job-duties-${j.id}`} as="group">
                  <BulletEditor label="Duty" items={j.duties} placeholder="Add a duty" onChange={(v) => setJob(j.id, { duties: v })} />
                </Field>
                <button type="button" className="btn btn-secondary btn-block" onClick={() => setOpenId(null)}>Done with this job</button>
              </div>
            )}
          </div>
        )
      })}
      <datalist id="positions">{POSITIONS.map((p) => <option key={p} value={p} />)}</datalist>
      <datalist id="areas">{AREAS.map((u) => <option key={u} value={u} />)}</datalist>
      <datalist id="hosp-types">{HOSPITAL_TYPES.map((u) => <option key={u} value={u} />)}</datalist>
      <datalist id="countries">{COUNTRIES.filter((c) => c !== 'Other').map((u) => <option key={u} value={u} />)}</datalist>

      <AddButton
        onClick={() => {
          const j = newJob()
          setJobs((js) => [...js, j])
          setOpenId(j.id)
        }}
      >
        Add {jobs.length ? 'another' : 'a'} job
      </AddButton>
      {jobs.length > 1 && !isSorted && (
        <button type="button" className="link-btn" onClick={() => setJobs((js) => sortJobsNewestFirst(js))}>Sort jobs newest first</button>
      )}
    </>
  )
}

function RowBadges({ rowId }: { rowId: string }) {
  const { flags, missing } = useRowCounts(rowId)
  if (!flags && !missing) return null
  return (
    <span className="card-sub">
      {flags > 0 && <span className="pill flag-pill">⚠ {flags} to check</span>}
      {missing > 0 && <span className="pill miss-pill">{missing} missing</span>}
    </span>
  )
}

/** "From our hospital list" – bed capacity and type the recruiter can add with one click. Never filled in by itself. */
function HospitalHint({ job, onUse }: { job: Job; onUse: (patch: Partial<Job>) => void }) {
  const h = findHospital(job.employer)
  if (!h || (job.beds === h.beds && job.type === h.type)) return null
  return (
    <div className="q-suggest">
      <span>
        From our hospital list: <strong>{[h.beds && `${h.beds} beds`, h.type].filter(Boolean).join(' · ')}</strong>{' '}
        <span className="hint">({h.name} – {sourceLabel(h)})</span>
      </span>
      <button type="button" className="btn btn-secondary btn-sm" onClick={() => onUse({ beds: h.beds || job.beds, type: h.type || job.type })}>
        Use this
      </button>
    </div>
  )
}
