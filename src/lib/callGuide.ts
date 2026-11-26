// The pre-screen call guide: every detail the P360 nurse CV needs, as a question the recruiter can ask on one call,
// in the template's order. Each question reads and writes the form directly, so answering it here fills in the CV.
// The same questions (the unanswered ones) make up the WhatsApp message to the candidate.
import { GENDERS, HOSPITAL_TYPES, MARITAL, NOTICE_PERIODS, VACCINES, YES_NO } from '../data/options'
import { MNB_NAME } from '../extraction/toForm'
import type { FormData, Job, Others } from '../types'
import { sortJobsNewestFirst } from './cv'
import { formatMonth, formatPeriod } from './dates'
import { uid } from './form'
import { findGaps } from './gaps'
import { findHospital, sourceLabel } from './hospitals'
import { SCREEN } from './screens'

export type Kind =
  | { type: 'text'; placeholder?: string; list?: string[] }
  | { type: 'textarea'; placeholder?: string }
  /** One item per line (duties). */
  | { type: 'lines'; placeholder?: string }
  | { type: 'select'; options: { label: string; value: string }[] }
  /** Day, month and year; day and month may be left empty when only part of the date is known. */
  | { type: 'date' }
  /** Not editable here: a button opens the matching step of the Fill-In Form. */
  | { type: 'open' }

export interface Question {
  id: string
  section: string
  question: string
  /** The line in the WhatsApp message, ending where the candidate types, e.g. "Religion:". */
  ask: string
  /** Matches the field ids of the Fill-In Form, for "From CV" labels and AI flags. */
  fieldId: string
  screen: number
  kind: Kind
  get: (f: FormData) => string
  set: (f: FormData, v: string) => FormData
  hint?: string
  /** Save when the recruiter leaves the box, not on every key (e.g. a comma-separated list). */
  commitOnBlur?: boolean
  /** A value the recruiter can add with one click (e.g. bed capacity from our hospital list). */
  suggestion?: { value: string; note: string }
}

const opts = (list: string[]) => list.map((o) => ({ label: o, value: o }))
const DATE_ASK = '(DD/MM/YYYY)'

function setPersonal<K extends keyof FormData['personal']>(key: K) {
  return (f: FormData, v: string): FormData => ({ ...f, personal: { ...f.personal, [key]: v } })
}
const setPassport = (key: keyof FormData['passport']) => (f: FormData, v: string): FormData => ({ ...f, passport: { ...f.passport, [key]: v } })
const setReg = (key: keyof FormData['registration']) => (f: FormData, v: string): FormData => ({ ...f, registration: { ...f.registration, [key]: v } })
const setOther = (key: keyof Others) => (f: FormData, v: string): FormData => ({ ...f, others: { ...f.others, [key]: v } })

function setJob(f: FormData, id: string, patch: Partial<Job>): FormData {
  return { ...f, jobs: f.jobs.map((j) => (j.id === id ? { ...j, ...patch } : j)) }
}

const toLines = (v: string) => v.split('\n').map((s) => s.replace(/^\s*[•\-*]\s*/, ''))

export function jobLabel(j: Job): string {
  const name = [j.employer, j.area].map((s) => s.trim()).filter(Boolean).join(' – ') || j.position.trim() || 'Job'
  const period = formatPeriod(j.from, j.to, j.present)
  return period && !period.includes('?') ? `${name} (${period})` : name
}

export function callGuide(form: FormData, now = new Date()): Question[] {
  const q: Question[] = []
  const add = (x: Question) => q.push(x)

  const P = 'Personal details'
  const pText = (id: string, key: keyof Omit<FormData['personal'], 'languages'>, question: string, ask: string, placeholder?: string, hint?: string) =>
    add({ id, section: P, question, ask, fieldId: id, screen: SCREEN.personal, kind: { type: 'text', placeholder }, get: (f) => f.personal[key], set: setPersonal(key), hint })
  pText('fullName', 'fullName', 'What is your full name, as in your passport?', 'Full name (as per passport):')
  pText('phone', 'phone', "What's your contact number?", 'Phone number:', 'e.g. 012-345 6789, 019-876 5432', 'Two numbers? Put a comma between them. WhatsApp opens on the first.')
  pText('email', 'email', 'What is your email address?', 'E-mail:')
  add({ id: 'dob', section: P, question: 'What is your date of birth?', ask: `Date of birth ${DATE_ASK}:`, fieldId: 'dob', screen: SCREEN.personal, kind: { type: 'date' }, get: (f) => f.personal.dob, set: setPersonal('dob') })
  pText('nationality', 'nationality', 'What is your nationality?', 'Nationality:', 'e.g. Malaysian')
  add({ id: 'gender', section: P, question: 'Gender', ask: 'Gender:', fieldId: 'gender', screen: SCREEN.personal, kind: { type: 'select', options: opts(GENDERS) }, get: (f) => f.personal.gender, set: setPersonal('gender') })
  add({ id: 'marital', section: P, question: 'What is your marital status?', ask: 'Marital status:', fieldId: 'marital', screen: SCREEN.personal, kind: { type: 'select', options: opts(MARITAL) }, get: (f) => f.personal.maritalStatus, set: setPersonal('maritalStatus') })
  pText('children', 'children', 'How many children do you have, and how old are they?', 'No. & age of children (if any):', 'e.g. 2 (5 and 3 years), or None')
  pText('religion', 'religion', 'What is your religion?', 'Religion:')
  pText('height', 'height', 'What is your height (cm)?', 'Height (cm):', 'e.g. 158', 'BMI is worked out from height and weight.')
  pText('weight', 'weight', 'What is your weight (kg)?', 'Weight (kg):', 'e.g. 55')
  pText('address', 'address', 'What is your permanent address?', 'Permanent address:')
  add({
    id: 'langs', section: P, question: 'Which languages do you know?', ask: 'Languages known:', fieldId: 'langs', screen: SCREEN.personal,
    kind: { type: 'text', placeholder: 'e.g. English, Malay' }, get: (f) => f.personal.languages.join(', '),
    set: (f, v) => ({ ...f, personal: { ...f.personal, languages: [...new Set(v.split(',').map((x) => x.trim()).filter(Boolean))] } }),
    commitOnBlur: true,
  })

  const PP = 'Passport details'
  add({ id: 'pp-no', section: PP, question: 'What is your passport number?', ask: 'Passport no.:', fieldId: 'pp-no', screen: SCREEN.passport, kind: { type: 'text' }, get: (f) => f.passport.number, set: setPassport('number') })
  add({ id: 'pp-place', section: PP, question: 'Where was your passport issued?', ask: 'Passport place of issue:', fieldId: 'pp-place', screen: SCREEN.passport, kind: { type: 'text', placeholder: 'e.g. Johor Bahru' }, get: (f) => f.passport.placeOfIssue, set: setPassport('placeOfIssue') })
  add({ id: 'pp-issue', section: PP, question: 'Date of issue?', ask: `Passport date of issue ${DATE_ASK}:`, fieldId: 'pp-issue', screen: SCREEN.passport, kind: { type: 'date' }, get: (f) => f.passport.dateOfIssue, set: setPassport('dateOfIssue') })
  add({ id: 'pp-expiry', section: PP, question: 'Date of expiry?', ask: `Passport date of expiry ${DATE_ASK}:`, fieldId: 'pp-expiry', screen: SCREEN.passport, kind: { type: 'date' }, get: (f) => f.passport.dateOfExpiry, set: setPassport('dateOfExpiry') })

  const E = 'Educational details'
  const edus = form.education.filter((e) => e.qualification.trim() || e.institution.trim())
  if (!edus.length) {
    add({ id: 'education', section: E, question: 'Where did you study nursing, which qualification, and from when to when?', ask: 'Nursing education (college, qualification, period of studies):', fieldId: 'education', screen: SCREEN.education, kind: { type: 'open' }, get: () => '', set: (f) => f })
  }
  for (const e of edus) {
    const id = e.id
    const what = e.qualification.trim() || e.institution.trim()
    const edu = (f: FormData) => f.education.find((x) => x.id === id)
    const setEdu = (patch: Partial<typeof e>) => (f: FormData): FormData => ({ ...f, education: f.education.map((x) => (x.id === id ? { ...x, ...patch } : x)) })
    if (!e.institution.trim()) add({ id: `edu-inst-${id}`, section: E, question: `Where did you study ${what}?`, ask: `College/university for ${what}:`, fieldId: `edu-inst-${id}`, screen: SCREEN.education, kind: { type: 'text' }, get: (f) => edu(f)?.institution ?? '', set: (f, v) => setEdu({ institution: v })(f) })
    if (!e.qualification.trim()) add({ id: `edu-qual-${id}`, section: E, question: `Which qualification did you get at ${what}?`, ask: `Qualification from ${what}:`, fieldId: `edu-qual-${id}`, screen: SCREEN.education, kind: { type: 'text' }, get: (f) => edu(f)?.qualification ?? '', set: (f, v) => setEdu({ qualification: v })(f) })
    add({ id: `edu-from-${id}`, section: E, question: `${what}: when did you start?`, ask: `${what} – start date ${DATE_ASK}:`, fieldId: `edu-from-${id}`, screen: SCREEN.education, kind: { type: 'date' }, get: (f) => edu(f)?.from ?? '', set: (f, v) => setEdu({ from: v })(f) })
    add({ id: `edu-to-${id}`, section: E, question: `${what}: when did you finish?`, ask: `${what} – end date ${DATE_ASK}:`, fieldId: `edu-to-${id}`, screen: SCREEN.education, kind: { type: 'date' }, get: (f) => edu(f)?.to ?? '', set: (f, v) => setEdu({ to: v })(f), hint: 'Course duration (months) is worked out from the two dates.' })
  }

  const R = 'Registration details'
  const reg = (id: string, key: keyof FormData['registration'], question: string, ask: string, kind: Kind, hint?: string) =>
    add({ id, section: R, question, ask, fieldId: id, screen: SCREEN.registration, kind, get: (f) => f.registration[key], set: setReg(key), hint })
  reg('reg-auth', 'authority', 'Which nursing board are you registered with?', 'Registration authority (nursing board):', { type: 'text', list: [MNB_NAME], placeholder: `e.g. ${MNB_NAME}` })
  reg('reg-no', 'regNo', 'What is your registration number?', 'Nursing board registration no.:', { type: 'text', placeholder: 'e.g. R/12345' })
  reg('reg-date', 'regDate', 'When did you register?', `Registration date ${DATE_ASK}:`, { type: 'date' }, 'Employment gaps are counted from this date.')
  reg('reg-validity', 'validity', 'What is the validity period of your registration?', 'Registration validity period:', { type: 'text', placeholder: 'e.g. Lifetime' })
  // The APC has no number of its own: it is valid for one calendar year (1 Jan – 31 Dec), so only its status is asked.
  const year = now.getFullYear()
  reg('apc-status', 'status', `Is your APC active for ${year}?`, `Is your APC active for ${year} (Yes/No):`, {
    type: 'select',
    options: [{ label: `Yes – active for ${year}`, value: `Active for ${year}` }, { label: `No – not active for ${year}`, value: `Not active for ${year}` }],
  })

  const X = 'Experience summary'
  const jobs = sortJobsNewestFirst(form.jobs.filter((j) => j.position.trim() || j.employer.trim()), now)
  add({ id: 'notice', section: X, question: 'What is your notice period?', ask: 'Notice period:', fieldId: 'notice', screen: SCREEN.experience, kind: { type: 'text', list: NOTICE_PERIODS, placeholder: 'e.g. 1 month' }, get: (f) => f.noticePeriod, set: (f, v) => ({ ...f, noticePeriod: v }) })
  if (!jobs.length) {
    add({ id: 'jobs', section: X, question: 'Your work history: employer, area, position, from and to', ask: 'Your work history (employer, ward/unit, position, from – to):', fieldId: 'jobs', screen: SCREEN.experience, kind: { type: 'open' }, get: () => '', set: (f) => f })
  }
  jobs.forEach((j, i) => {
    const S = jobLabel(j)
    const id = j.id
    const job = (f: FormData) => f.jobs.find((x) => x.id === id)
    const jq = (key: string, field: keyof Job, question: string, ask: string, kind: Kind) =>
      add({ id: `job-${key}-${id}`, section: S, question, ask, fieldId: `job-${key}-${id}`, screen: SCREEN.experience, kind, get: (f) => String(job(f)?.[field] ?? ''), set: (f, v) => setJob(f, id, { [field]: v }) })
    if (!j.employer.trim()) jq('emp', 'employer', 'Name of the employer?', 'Employer name:', { type: 'text' })
    jq('beds', 'beds', 'What is the bed capacity of the hospital?', 'Bed capacity of the hospital:', { type: 'text', placeholder: 'e.g. 600' })
    jq('type', 'type', 'What type of hospital is it?', 'Type of hospital (government/private):', { type: 'text', list: HOSPITAL_TYPES, placeholder: 'e.g. Government' })
    // Our hospital list often knows these when the CV doesn't: offer them, never fill them in by ourselves.
    const known = findHospital(j.employer)
    if (known) {
      const [bedsQ, typeQ] = [q[q.length - 2], q[q.length - 1]]
      if (known.beds) bedsQ.suggestion = { value: known.beds, note: `${known.name} – ${sourceLabel(known)}` }
      if (known.type) typeQ.suggestion = { value: known.type, note: `${known.name}` }
    }
    jq('area', 'area', 'Which area/unit do you work in?', 'Area of exposure (ward/unit):', { type: 'text', placeholder: 'e.g. ICU' })
    if (!j.position.trim()) jq('pos', 'position', 'What is your position?', 'Position:', { type: 'text', placeholder: 'e.g. Staff Nurse' })
    jq('from', 'from', 'When did you start?', `Start date ${DATE_ASK}:`, { type: 'date' })
    if (!j.present) jq('to', 'to', 'When did you leave?', `End date ${DATE_ASK}:`, { type: 'date' })
    jq('country', 'country', 'Which country is the employer in?', 'Country of employer:', { type: 'text', placeholder: 'e.g. Malaysia' })
    if (i > 0) jq('reason', 'reasonForLeaving', 'Why did you leave?', 'Reason for leaving:', { type: 'text' })
    add({ id: `job-duties-${id}`, section: S, question: 'What are your main duties and responsibilities?', ask: 'Main duties & responsibilities:', fieldId: `job-duties-${id}`, screen: SCREEN.experience, kind: { type: 'lines', placeholder: 'One duty per line' }, get: (f) => (job(f)?.duties ?? []).join('\n'), set: (f, v) => setJob(f, id, { duties: toLines(v) }) })
  })

  const O = 'Others'
  const yesNo: Kind = { type: 'select', options: opts(YES_NO) }
  const other = (id: string, key: keyof Others, question: string, ask: string, kind: Kind = { type: 'text' }) =>
    add({ id, section: O, question, ask, fieldId: id, screen: SCREEN.others, kind, get: (f) => f.others[key], set: setOther(key) })
  other('tattoo', 'tattoo', 'Do you have any tattoo?', 'Tattoo (Yes/No):', yesNo)
  if (form.others.tattoo === 'Yes') other('tattoo-details', 'tattooDetails', 'Where is the tattoo, and how big?', 'Tattoo location & size:')
  other('medical', 'medicalIssue', 'Do you have any medical issue?', 'Any medical issue (Yes/No):', yesNo)
  if (form.others.medicalIssue === 'Yes') {
    other('medication', 'underMedication', 'Are you under medication? Which?', 'Under medication:')
    other('last-attack', 'lastAttack', 'When was the last attack?', 'Last attack:')
    other('scoliosis', 'scoliosis', 'If scoliosis: what degree?', 'Degree (scoliosis):')
    other('medical-others', 'medicalOthers', 'Anything else about your health?', 'Other medical details:')
  }
  other('sg', 'workedInSingapore', 'Have you worked in Singapore before?', 'Have you worked in Singapore before (Yes/No):', yesNo)
  if (form.others.workedInSingapore === 'Yes') {
    other('sg-fin', 'finNo', 'What was your FIN number?', 'FIN no:')
    other('sg-employer', 'sgEmployer', 'Who was your employer in Singapore?', 'Name of the employer in Singapore:')
    other('sg-period', 'sgPeriod', 'Period of employment in Singapore?', 'Period of employment in Singapore:')
    other('sg-terminated', 'sgTerminated', 'Were you terminated or asked to resign by your employer?', 'Were you terminated/asked to resign (Yes/No):', yesNo)
    other('sg-legal', 'sgLegal', 'Do you have any legal proceedings in Singapore?', 'Any legal proceedings in Singapore (Yes/No):', yesNo)
  }

  const C = 'Covid vaccination records'
  ;['1st', '2nd', '3rd'].forEach((n, i) => {
    const setDose = (key: 'vaccine' | 'date') => (f: FormData, v: string): FormData => ({ ...f, covid: f.covid.map((d, k) => (k === i ? { ...d, [key]: v } : d)) as FormData['covid'] })
    add({ id: `covid-vac-${i}`, section: C, question: `${n} dose: which vaccine?`, ask: `${n} dose – vaccine name:`, fieldId: `covid-vac-${i}`, screen: SCREEN.covidRefs, kind: { type: 'text', list: VACCINES, placeholder: 'e.g. Pfizer' }, get: (f) => f.covid[i].vaccine, set: setDose('vaccine') })
    add({ id: `covid-date-${i}`, section: C, question: `${n} dose: date?`, ask: `${n} dose – date ${DATE_ASK}:`, fieldId: `covid-date-${i}`, screen: SCREEN.covidRefs, kind: { type: 'date' }, get: (f) => f.covid[i].date, set: setDose('date') })
  })

  const RF = 'References'
  ;[0, 1].forEach((i) => {
    const ref = (f: FormData) => f.references[i]
    const setRef = (key: 'name' | 'designation' | 'employer') => (f: FormData, v: string): FormData => {
      const refs = [...f.references]
      while (refs.length <= i) refs.push({ id: uid(), name: '', designation: '', employer: '' })
      refs[i] = { ...refs[i], [key]: v }
      return { ...f, references: refs }
    }
    const rid = form.references[i]?.id ?? `new${i}`
    add({ id: `ref-name-${i}`, section: RF, question: `Reference ${i + 1}: complete name?`, ask: `Reference ${i + 1} – complete name:`, fieldId: `ref-name-${rid}`, screen: SCREEN.covidRefs, kind: { type: 'text' }, get: (f) => ref(f)?.name ?? '', set: setRef('name') })
    add({ id: `ref-desig-${i}`, section: RF, question: `Reference ${i + 1}: designation?`, ask: `Reference ${i + 1} – designation:`, fieldId: `ref-desig-${rid}`, screen: SCREEN.covidRefs, kind: { type: 'text', placeholder: 'e.g. Nursing Manager' }, get: (f) => ref(f)?.designation ?? '', set: setRef('designation') })
    add({ id: `ref-emp-${i}`, section: RF, question: `Reference ${i + 1}: employer?`, ask: `Reference ${i + 1} – employer:`, fieldId: `ref-emp-${rid}`, screen: SCREEN.covidRefs, kind: { type: 'text' }, get: (f) => ref(f)?.employer ?? '', set: setRef('employer') })
  })

  for (const g of findGaps(form, now).gaps) {
    const key = g.from
    const question = g.ongoing ? `What have you been doing since ${formatMonth(g.from)}? (${g.duration})` : `What were you doing between ${formatMonth(g.from)} and ${formatMonth(g.to)}? (${g.duration})`
    add({
      id: `gap-${key}`, section: GAPS, question, ask: question, fieldId: 'jobs', screen: SCREEN.experience,
      kind: { type: 'textarea', placeholder: 'e.g. Maternity leave, caring for a parent, studying…' },
      get: (f) => f.gapNotes?.[key] ?? '', set: (f, v) => ({ ...f, gapNotes: { ...(f.gapNotes ?? {}), [key]: v } }),
      hint: `${g.context}. For our records only – not printed on the CV.`,
    })
  }
  return q
}

export const GAPS = 'Gaps in employment'

export const answered = (q: Question, f: FormData) => q.kind.type !== 'open' && !!q.get(f).trim()
