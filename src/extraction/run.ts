// Upload queue: prepares each file, sends it to the AI (two at a time) and fills in the candidate.
import { emptyForm, uid } from '../lib/form'
import { originals, store, type Candidate } from '../store'
import { ApiError, extract } from './api'
import { prepareFile, textInput, UploadError, type Prepared } from './prepare'
import { fieldValues } from '../review/sources'
import { findPrevious, fingerprint } from '../lib/lookup'
import { findPhoto } from './photo'
import { toForm } from './toForm'

const MAX_PARALLEL = 2
const queue: { id: string; prepare: () => Promise<Prepared>; source: Blob | string; fresh?: boolean }[] = []
let running = 0
let onAuthFail: () => void = () => {}

export function setAuthFailHandler(fn: () => void) {
  onAuthFail = fn
}

function newCandidate(fileName: string, fileType: string, fileSize: number): Candidate {
  return {
    id: uid(),
    fileName,
    fileType,
    fileSize,
    createdAt: new Date().toISOString(),
    status: 'queued',
    progress: 0,
    error: '',
    form: emptyForm(),
    flags: [],
    notes: [],
    screen: 0,
    maxScreen: 7,
    checked: false,
    savedAt: '',
    savedFileName: '',
    links: {},
  }
}

export function addFiles(files: File[], passcode: string): void {
  for (const file of files) {
    const c = newCandidate(file.name, file.type, file.size)
    store.add(c)
    originals.set(c.id, file)
    queue.push({ id: c.id, prepare: () => prepareFile(file), source: file })
  }
  pump(passcode)
}

export function addPastedText(text: string, passcode: string): void {
  const t = text.trim()
  const firstLine = t.split('\n').find((l) => l.trim())?.trim().slice(0, 40) || 'Pasted CV'
  const name = `Pasted text – ${firstLine}.txt`
  const file = new File([t], name, { type: 'text/plain' })
  const c = newCandidate(name, 'text/plain', file.size)
  store.add(c)
  originals.set(c.id, file)
  queue.push({ id: c.id, prepare: async () => textInput(t), source: t })
  pump(passcode)
}

/** Reads the file again with the AI. `fresh` skips the "made before" check (the recruiter chose to start fresh). */
export function retry(id: string, passcode: string, fresh = false): boolean {
  const file = originals.get(id)
  if (!file) return false
  const pasted = file.type === 'text/plain' && file.name.startsWith('Pasted text')
  store.update(id, (c) => ({ ...c, status: 'queued', error: '', progress: 0, previous: fresh ? undefined : c.previous }))
  queue.push({ id, prepare: () => (pasted ? file.text().then(textInput) : prepareFile(file)), source: file, fresh })
  pump(passcode)
  return true
}

function pump(passcode: string) {
  while (running < MAX_PARALLEL && queue.length) {
    const job = queue.shift()!
    running++
    void work(job, passcode).finally(() => {
      running--
      pump(passcode)
    })
  }
}

async function work(job: (typeof queue)[number], passcode: string) {
  const c = store.get(job.id)
  if (!c) return
  store.update(job.id, (x) => ({ ...x, status: 'reading', progress: 0 }))
  try {
    // Same file converted before? Offer that CV instead of reading it again.
    const hash = await fingerprint(typeof job.source === 'string' ? job.source : await textOrBlob(job.source)).catch(() => '')
    store.update(job.id, (x) => ({ ...x, fileHash: hash }))
    if (!job.fresh && hash) {
      const previous = await findPrevious(hash)
      if (previous) {
        store.update(job.id, (x) => ({ ...x, status: 'found', previous }))
        return
      }
    }
    const prepared = await job.prepare()
    let last = 0
    const raw = await extract(passcode, { ...prepared, name: c.fileName }, (chars) => {
      // Update at most every ~1000 characters so typing elsewhere stays smooth.
      if (chars - last >= 1000 || chars === 0) {
        last = chars
        store.update(job.id, (x) => ({ ...x, progress: chars }))
      }
    })
    const { form, flags, notes, photoBox } = toForm(raw)
    const original = originals.get(job.id)
    const photo = original ? await findPhoto(original, photoBox) : ''
    store.update(job.id, (x) => ({ ...x, status: 'ready', form, flags, notes, photo: x.photo || photo, screen: 0, progress: 0, cvValues: fieldValues(form) }))
  } catch (err) {
    if (err instanceof ApiError && err.status === 401) onAuthFail()
    const message = err instanceof UploadError || err instanceof ApiError ? err.message : 'Something went wrong reading this CV. Please try again.'
    if (!(err instanceof UploadError || err instanceof ApiError)) console.error(err)
    store.update(job.id, (x) => ({ ...x, status: 'error', error: message }))
  }
}

/** Pasted CVs are fingerprinted by their text (so the same paste matches), files by their bytes. */
async function textOrBlob(b: Blob): Promise<Blob | string> {
  return b.type === 'text/plain' && b instanceof File && b.name.startsWith('Pasted text') ? (await b.text()).trim() : b
}

/** The recruiter chose the CV made before: open it for checking instead of reading the file again. */
export function openPrevious(id: string): void {
  store.update(id, (c) => {
    if (!c.previous) return c
    const { form, by, at } = c.previous
    return {
      ...c,
      status: 'ready',
      form,
      flags: [],
      notes: [`Opened from the CV ${by || 'a recruiter'} made on ${at}. Check anything that may have changed since.`],
      screen: 0,
      cvValues: fieldValues(form),
    }
  })
}
