// Bed capacity and hospital type for hospitals our team knows, so recruiters can fill them in with one click when the
// CV doesn't say (most don't). The list started from our own Hospital Info Database and every entry was checked
// against the hospital's official website, government statistics or news (Nov 2026). `verified` says which:
//   official – the hospital's own site, a ministry or government statistic
//   news     – a dated news report quoting the hospital or ministry
//   other    – Wikipedia or a directory listing (no official figure found)
//   db       – only our own database had a number (not verified anywhere)
// Nothing here is filled in automatically: the recruiter decides with "Use this".
import data from '../data/hospitals.json'

export interface HospitalInfo {
  name: string
  beds: string
  type: string
  verified: 'official' | 'news' | 'other' | 'db' | string
  source: string
}

export const HOSPITALS = data as HospitalInfo[]

/** Words that don't tell hospitals apart. */
const GENERIC = new Set([
  'hospital', 'hosp', 'hospitals', 'medical', 'centre', 'center', 'specialist', 'specialists', 'specialised', 'specialized', 'the', 'of', 'and',
  'sdn', 'bhd', 'general', 'rs', 'rsud', 'hs', 'pakar', 'kpj',
])
const ALIASES: Record<string, string> = { kl: 'kuala lumpur', hkl: 'kuala lumpur', htar: 'tengku ampuan rahimah', hsa: 'sultanah aminah', hsi: 'sultan ismail', ummc: 'university malaya', ijn: 'national heart institute', ntfgh: 'ng teng fong', sgh: 'singapore general', nuh: 'national university', ttsh: 'tan tock seng', ktph: 'khoo teck puat', kkh: 'kk women', hrpb: 'raja permaisuri bainun', sjmc: 'subang jaya', kamc: 'king abdulaziz medical city' }

function tokens(name: string): string[] {
  const n = name.toLowerCase().replace(/&/g, ' and ').replace(/[^a-z0-9 ]+/g, ' ')
  const words = n.split(/\s+/).filter(Boolean).flatMap((w) => (ALIASES[w] ? ALIASES[w].split(' ') : [w]))
  return words.filter((w) => !GENERIC.has(w))
}

/** The best matching hospital for an employer name, or null when nothing matches closely enough. */
export function findHospital(employer: string): HospitalInfo | null {
  const want = tokens(employer)
  if (!want.length) return null
  const hits: { h: HospitalInfo; cover: number }[] = []
  for (const h of HOSPITALS) {
    if (!h.beds || ['group', 'closed', 'not-a-hospital', 'not-found'].includes(h.verified)) continue
    const have = tokens(h.name)
    if (!have.length) continue
    const common = want.filter((w) => have.includes(w)).length
    // Every distinctive word of the shorter name must appear in the other one.
    if (common < Math.min(want.length, have.length)) continue
    const cover = common / Math.max(want.length, have.length)
    if (cover >= 0.5) hits.push({ h, cover })
  }
  if (!hits.length) return null
  hits.sort((a, b) => b.cover - a.cover)
  // "Pantai Hospital" or "Gleneagles" could be any branch: only suggest when one hospital clearly fits.
  const sameAs = (x: HospitalInfo) => x.beds === hits[0].h.beds && x.type === hits[0].h.type
  if (hits.length > 1 && hits[1].cover === hits[0].cover && !sameAs(hits[1].h)) return null
  if (hits.length > 1 && hits[0].cover < 1) return null
  return hits[0].h
}

/** Short label for where the number comes from. */
export function sourceLabel(h: HospitalInfo): string {
  if (h.verified === 'db') return 'our hospital list – not verified'
  return h.source
}
