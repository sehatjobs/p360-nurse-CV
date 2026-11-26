// Checks the AI-answer → form conversion, gaps, the call guide and the WhatsApp message. Run: npx tsx scripts/test-toform.ts
import { toForm } from '../src/extraction/toForm.ts'
import { buildCv } from '../src/lib/cv.ts'
import { callGuide } from '../src/lib/callGuide.ts'
import { findGaps } from '../src/lib/gaps.ts'
import { findMissing, waNumber, whatsappMessage } from '../src/lib/missing.ts'
import { fieldValues, sourcesOf } from '../src/review/sources.ts'
import { sitiAminah } from './fixtures.ts'

const NOW = new Date(2026, 10, 26)
let failed = 0
const check = (name: string, ok: boolean, extra = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${extra}`)
}
const { form, flags, notes, photoBox } = toForm(sitiAminah)
check('name in normal capitals', form.personal.fullName === 'Siti Aminah binti Ahmad')
check('3 jobs, ids added', form.jobs.length === 3 && form.jobs.every((j) => j.id))
check('year-only job date kept as a year (not padded)', form.jobs[2].from === '2019')
check('AI flag lands on the right job field', flags.some((f) => f.fieldId === `job-from-${form.jobs[2].id}`))
check('unclear date dropped + flagged ("Jan 2028")', form.passport.dateOfExpiry === '' && flags.some((f) => f.fieldId === 'pp-expiry'))
check('"about 300" beds dropped + flagged', form.jobs[1].beds === '' && flags.some((f) => f.fieldId === `job-beds-${form.jobs[1].id}`))
check('Yes/No answers: "no" → "No", "maybe" dropped + flagged', form.others.tattoo === 'No' && form.others.sgLegal === '' && flags.some((f) => f.fieldId === 'sg-legal'))
check('LJM → "Malaysian Nursing Board"', form.registration.authority === 'Malaysian Nursing Board')
check('registration no. flag lands on the field', flags.some((f) => f.fieldId === 'reg-no'))
check('duplicate languages removed', form.personal.languages.join(',') === 'Malay,English')
check('nothing pre-filled that the CV did not say', form.registration.validity === '' && form.registration.status === '' && form.covid[2].vaccine === '' && form.others.medicalIssue === '')
check('photo box read', photoBox?.page === 1)
check('notes kept', notes[0].startsWith('Expected salary'))
check('junk input survives', toForm({ personal: 5, jobs: 'x', lowConfidence: [{ field: 'nonsense', reason: 'r' }] }).notes.length === 1)
check('title stripped', toForm({ personal: { fullName: 'SN Nur Ain' } }).form.personal.fullName === 'Nur Ain')
check('no photo → null', toForm({ photo: { page: 0, left: 0, top: 0, width: 0, height: 0 } }).photoBox === null)

const cv = buildCv(form, NOW)
const val = (lines: [string, string][], k: string) => lines.find(([l]) => l === k)?.[1]
check('date of birth DD/MM/YYYY as in the template', val(cv.personal, 'Date of Birth') === '21/06/1993')
check('BMI worked out', val(cv.personal, 'BMI') === '22.0')
check('course duration worked out', val(cv.education[0], 'Course Duration') === '36 Months')
check('jobs newest first', cv.jobs.map((j) => j.lines[0][1]).join(' | ') === 'Hospital Sultanah Aminah | Klinik Kesihatan Larkin | KPJ Johor Specialist Hospital')

// Registered Mar 2015; jobs May 2015–Dec 2018, 2019 (year only) – Aug 2019, Feb 2020–now.
const g = findGaps(form, NOW)
check('gap check starts at the nursing board registration', g.startLabel === 'nursing board registration (Mar 2015)', g.startLabel)
check('Jan 2019 – Jan 2020 gap found (13 months)', g.gaps.length === 1 && g.gaps[0].duration === '1 year 1 month', JSON.stringify(g.gaps))
check('undated job reported', g.undatedJobs === 1)
form.jobs[2].from = '2019-01'
check('5-month gap is under 6 months → not flagged', findGaps(form, NOW).gaps.length === 0)

const fresh = toForm(sitiAminah).form
const qs = callGuide(fresh, NOW)
const ids = qs.map((q) => q.id)
check('call guide follows the template order', ['fullName', 'pp-no', 'reg-auth', 'notice', 'tattoo', 'covid-vac-0', 'ref-name-0'].map((id) => ids.indexOf(id)).every((x, i, a) => x >= 0 && (i === 0 || x > a[i - 1])))
check('new template questions asked (religion, passport, tattoo, covid, references)', ['religion', 'pp-place', 'tattoo', 'covid-vac-2', 'ref-desig-1'].every((id) => ids.includes(id)))
check('Singapore follow-ups only when they worked there', !ids.includes('sg-fin') && callGuide({ ...fresh, others: { ...fresh.others, workedInSingapore: 'Yes' } }, NOW).some((q) => q.id === 'sg-fin'))
check('reason for leaving only for older jobs', !ids.includes(`job-reason-${fresh.jobs[0].id}`) && ids.includes(`job-reason-${fresh.jobs[1].id}`))
const refQ = qs.find((q) => q.id === 'ref-name-1')!
const withRef = refQ.set(fresh, 'Sister Mary')
check('answering a reference in the call guide adds it', withRef.references.length === 2 && withRef.references[1].name === 'Sister Mary')

const { items } = findMissing(fresh, NOW)
const asks = items.map((i) => i.question)
check('missing: validity, APC status, 3rd dose, 2nd reference', ['Registration validity period:', `Is your APC active for ${NOW.getFullYear()} (Yes/No):`, '3rd dose – vaccine name:', 'Reference 2 – complete name:'].every((x) => asks.includes(x)))
check('nothing asked that we have (religion, height)', !asks.includes('Religion:') && !asks.includes('Height (cm):'))
check('missing: gap question', items.some((i) => i.section === 'Gaps in employment'))
const msg = whatsappMessage(fresh, items, 'Anis')
check('WhatsApp message greets, asks and signs off as P360', msg.startsWith('Hi Siti, this is Anis from People360 (P360)') && msg.includes('APC active for') && msg.endsWith('P360 Team'), `\n${msg.split('\n').slice(0, 8).join('\n')}`)
check('phone → wa.me number (first of two)', waNumber('012-345 6789, 019-876 5432') === '60123456789' && waNumber('+65 8123 4567') === '6581234567')

const f2 = toForm(sitiAminah).form
const fromCv = fieldValues(f2)
f2.personal.weight = '56'
const src = sourcesOf(f2, fromCv)
check('CV values marked "From CV", changed ones "Added by you"', src.fullName === 'cv' && src.weight === 'recruiter' && !src['reg-validity'])
check('APC: no number asked, status is Active / Not active for the year', !ids.includes('apc-no') && JSON.stringify(qs.find((q) => q.id === 'apc-status')!.kind).includes(`Active for ${NOW.getFullYear()}`))

// Extra documents: fill only empty fields; differences are flagged, never overwritten.
const { mergeDocument } = await import('../src/lib/merge.ts')
const base = toForm(sitiAminah).form
const doc = toForm({
  personal: { fullName: 'Siti Aminah', religion: 'Islam', weight: '60', languages: ['Tamil'] },
  passport: { dateOfExpiry: '2031-01-09' },
  registration: { status: 'Active for 2026' },
  jobs: [
    { employer: 'Hospital Sultanah Aminah, Johor Bahru', beds: '1000', duties: ['Care for ventilated and critically ill patients', 'Prepare ICU admissions'] },
    { employer: 'Hospital Pakar Sultanah Fatimah', position: 'Staff Nurse', from: '2014-08', to: '2015-04' },
  ],
  covid: [{ vaccine: 'Pfizer', date: '2021-06-10' }, { vaccine: '', date: '' }, { vaccine: 'Moderna', date: '2022-01-15' }],
}).form
const m = mergeDocument(base, doc, 'WA screenshot.png')
check('empty fields filled from the document', m.form.passport.dateOfExpiry === '2031-01-09' && m.form.registration.status === 'Active for 2026' && m.form.covid[2].vaccine === 'Moderna')
check('different value not overwritten, flagged on the right field', m.form.personal.weight === '55' && m.flags.some((f) => f.fieldId === 'weight' && f.reason.includes('“60”')))
check('same job matched: new duty added, different beds flagged', m.form.jobs[0].duties.length === 3 && m.form.jobs[0].beds === '989' && m.flags.some((f) => f.fieldId === `job-beds-${m.form.jobs[0].id}`))
check('new job and language added', m.form.jobs.length === 4 && m.form.personal.languages.includes('Tamil'))
check('original form untouched', base.jobs.length === 3 && base.passport.dateOfExpiry === '')
check('name written differently is flagged, not changed', m.form.personal.fullName === 'Siti Aminah binti Ahmad' && m.flags.some((f) => f.fieldId === 'fullName'))
if (failed) process.exit(1)
