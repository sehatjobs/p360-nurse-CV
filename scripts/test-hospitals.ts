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
