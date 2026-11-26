// Hand-off to Make, which saves each CV to the Google Sheet and Drive (scenario "P360 CV Converter → Google Sheet").
// Only runs when VITE_SUBMIT_WEBHOOK_URL is set at build time.
import type { FormData } from '../types'
import { mostRecentJob, totalExperience, type CvModel, type Line } from './cv'
import type { Gap } from './gaps'
import { isGapItem, type MissingItem } from './missing'

export const WEBHOOK_URL: string = import.meta.env?.VITE_SUBMIT_WEBHOOK_URL ?? ''

export async function blobToBase64(blob: Blob): Promise<string> {
  const buf = new Uint8Array(await blob.arrayBuffer())
  let bin = ''
  for (let i = 0; i < buf.length; i += 0x8000) bin += String.fromCharCode(...buf.subarray(i, i + 0x8000))
  return btoa(bin)
}

const lines = (items: string[]) => items.filter(Boolean).join('\n')

const kv = (lines: Line[]) => lines.filter(([, v]) => v).map(([k, v]) => `${k}: ${v}`).join('\n')
const value = (lines: Line[], label: string) => lines.find(([k]) => k === label)?.[1] ?? ''

/** One flat row of plain text, one field per column of the "P360 CV Converter – Submissions" sheet. */
export function sheetRow(form: FormData, cv: CvModel, gaps: Gap[], askItems: MissingItem[]): Record<string, string> {
  const p = form.personal
  const recent = mostRecentJob(form.jobs)
  return {
    full_name: cv.name,
    phone: p.phone.trim(),
    email: p.email.trim(),
    dob: value(cv.personal, 'Date of Birth'),
    nationality: value(cv.personal, 'Nationality'),
    gender: p.gender,
    marital_status: p.maritalStatus,
    children: value(cv.personal, 'No. & Age of Children (if any)'),
    religion: value(cv.personal, 'Religion'),
    height: value(cv.personal, 'Height'),
    weight: value(cv.personal, 'Weight'),
    bmi: value(cv.personal, 'BMI'),
    address: value(cv.personal, 'Permanent Address'),
    languages: value(cv.personal, 'Languages Known'),
    passport: kv(cv.passport),
    education: cv.education.map(kv).filter(Boolean).join('\n\n'),
    registration: kv(cv.registration),
    notice_period: form.noticePeriod.trim(),
    total_experience: totalExperience(form.jobs),
    last_position: recent ? [recent.position, recent.area].map((x) => x.trim()).filter(Boolean).join(', ') : '',
    last_employer: recent ? recent.employer.trim() : '',
    employment: cv.jobs.map((j) => [kv(j.lines), j.duties.length ? `Duties: ${j.duties.join('; ')}` : ''].filter(Boolean).join('\n')).filter(Boolean).join('\n\n'),
    others: cv.others.map((o) => kv(['text' in o.first ? ['Worked in Singapore', form.others.workedInSingapore] : o.first, ...o.sub])).filter(Boolean).join('\n'),
    covid: cv.covid.map(kv).filter(Boolean).join('\n'),
    references: cv.references.map(kv).filter(Boolean).join('\n\n'),
    gaps: lines(gaps.map((g) => `${g.duration}: ${g.period} – ${g.context}${form.gapNotes?.[g.from]?.trim() ? ` – Candidate: ${form.gapNotes[g.from].trim()}` : ''}`)),
    recruiter_notes: form.recruiterNotes?.trim() ?? '',
    missing_info: lines(askItems.filter((i) => !isGapItem(i)).map((i) => `${i.section}: ${i.label}`)),
  }
}

/** Make's webhooks accept at most 5 MB per request. Files go as raw attachments (no base64), so this leaves room for the data. */
export const MAX_ORIGINAL_BYTES = 4.6 * 1024 * 1024

export interface SubmitInput {
  form: FormData
  cv: CvModel
  fileName: string
  blob: Blob
  original: File | undefined
  sourceFileName: string
  convertedBy: string
  /** Fingerprint of the original upload, so the same CV can be found again later. */
  fileHash?: string
  gaps: Gap[]
  askItems: MissingItem[]
}

export interface SubmitResult {
  ok: boolean
  links: { sheet?: string; cv?: string; original?: string }
  originalSkipped: '' | 'missing' | 'too-big'
}

/** One multipart request: every sheet column as a text field, plus the P360 .docx and the original upload as files. */
export function buildSubmission(input: SubmitInput): { body: globalThis.FormData; originalSkipped: SubmitResult['originalSkipped'] } {
  const { form, cv, fileName, blob, original, sourceFileName, convertedBy, fileHash, gaps, askItems } = input
  const body = new globalThis.FormData()
  body.append('action', 'submit')
  body.append('submitted_at', new Date().toISOString())
  const row = sheetRow(form, cv, gaps, askItems)
  for (const [k, v] of Object.entries(row)) body.append(k, v)
  body.append('converted_by', convertedBy)
  body.append('file_hash', fileHash ?? '')
  body.append('cv_file_name', fileName)
  body.append('form_json', JSON.stringify(form))
  body.append('cv_file', new File([blob], fileName, { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' }))
  let originalSkipped: SubmitResult['originalSkipped'] = ''
  if (!original) originalSkipped = 'missing'
  else if (original.size > MAX_ORIGINAL_BYTES) originalSkipped = 'too-big'
  const ext = /\.[a-z0-9]+$/i.exec(sourceFileName)?.[0] ?? ''
  const base = fileName.replace(/\.docx$/, '')
  body.append('original_file_name', original ? `${base}_ORIGINAL${ext}` : '')
  body.append('original_note', originalSkipped === 'too-big' ? `Original (${sourceFileName}) was over 4.6 MB – upload it to the folder by hand` : originalSkipped === 'missing' ? `Original (${sourceFileName}) not attached` : sourceFileName)
  body.append('has_original', originalSkipped ? 'no' : 'yes')
  if (original && !originalSkipped) body.append('original_file', original, `${base}_ORIGINAL${ext}`)
  return { body, originalSkipped }
}

export async function postToWebhook(input: SubmitInput): Promise<SubmitResult> {
  const fail: SubmitResult = { ok: false, links: {}, originalSkipped: '' }
  if (!WEBHOOK_URL) return fail
  const { body, originalSkipped } = buildSubmission(input)
  // A shaky connection shouldn't lose a submission: try a few times before giving up.
  for (const wait of [0, 2000, 5000]) {
    if (wait) await new Promise((r) => setTimeout(r, wait))
    try {
      const res = await fetch(WEBHOOK_URL, { method: 'POST', body })
      if (res.ok) {
        const links = (await res.json().catch(() => ({}))) as SubmitResult['links']
        return { ok: true, links: { sheet: links.sheet || undefined, cv: links.cv || undefined, original: links.original || undefined }, originalSkipped }
      }
    } catch {
      /* network error: retry */
    }
  }
  return { ...fail, originalSkipped }
}
