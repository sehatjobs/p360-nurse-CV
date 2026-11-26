import assert from 'node:assert/strict'
import { findHospital, HOSPITALS } from '../src/lib/hospitals'

const t = (employer: string, want: string | null) => {
  const h = findHospital(employer)
  assert.equal(h?.name ?? null, want, `${employer} → ${h?.name}`)
}
const name = (re: RegExp) => HOSPITALS.find((h) => re.test(h.name))?.name ?? null
t('Hospital Sultanah Aminah, Johor Bahru', name(/Sultanah Aminah/))
t('HSA Johor Bahru', name(/Sultanah Aminah/))
t('Pantai Hospital Penang', name(/Pantai.*Penang|Penang.*Pantai/i))
t('Klinik Kesihatan Taman Bahagia', null)
t('Hospital', null)
t('', null)
console.log('hospital matching: ok', HOSPITALS.length, 'hospitals')

// Hiding lines and sections on the CV
import('../src/lib/cv').then(async ({ buildCv }) => {
  const { emptyForm } = await import('../src/lib/form')
  const { bodyXml } = await import('../src/lib/docxFill')
  const f = emptyForm()
  f.personal.fullName = 'Test Nurse'
  f.personal.phone = '0123'
  f.hidden = ['head|Phone', 'personal|Religion', 'section|covid', 'others|Singapore', 'job|Bed Capacity', 'head|Name (as per passport)']
  const cv = buildCv(f)
  assert.deepEqual(cv.head.map((l) => l[0]), ['Name (as per passport)', 'E-Mail'])
  assert.ok(!cv.personal.some((l) => l[0] === 'Religion'))
  assert.equal(cv.covid.length, 0)
  assert.equal(cv.others.length, 2)
  assert.ok(!cv.jobs[0].lines.some((l) => l[0] === 'Bed Capacity'))
  const xml = bodyXml(cv)
  assert.ok(!xml.includes('Covid Vaccination') && !xml.includes('0123') && !xml.includes('Religion'))
  console.log('hide on CV: ok')
})
