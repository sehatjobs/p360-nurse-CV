const MONTHS_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const MONTHS_LONG = [
  'January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December',
]

export const MONTH_NAMES = MONTHS_LONG

export function currentMonth(now = new Date()): string {
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`
}

function parseMonth(m: string): { y: number; m: number } | null {
  const match = /^(\d{4})-(\d{2})/.exec(m)
  if (!match) return null
  return { y: Number(match[1]), m: Number(match[2]) }
}

/** "2021-03" → "Mar 2021" */
export function formatMonth(m: string): string {
  const p = parseMonth(m)
  return p ? `${MONTHS_SHORT[p.m - 1]} ${p.y}` : ''
}

/** "2021-03-12" → "12 March 2021" */
export function formatDate(d: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(d)
  if (!match) return d
  return `${Number(match[3])} ${MONTHS_LONG[Number(match[2]) - 1]} ${match[1]}`
}

export function formatToday(now = new Date()): string {
  return `${now.getDate()} ${MONTHS_LONG[now.getMonth()]} ${now.getFullYear()}`
}

export function ageFromDob(dob: string, now = new Date()): number | null {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(dob)
  if (!match) return null
  const [y, m, d] = [Number(match[1]), Number(match[2]), Number(match[3])]
  let age = now.getFullYear() - y
  if (now.getMonth() + 1 < m || (now.getMonth() + 1 === m && now.getDate() < d)) age--
  return age >= 0 && age < 120 ? age : null
}

/** Whole months from `from` to `to`, counting both end months (Jan–Dec of one year = 12). */
export function monthsBetween(from: string, to: string): number | null {
  const a = parseMonth(from)
  const b = parseMonth(to)
  if (!a || !b) return null
  const n = (b.y - a.y) * 12 + (b.m - a.m) + 1
  return n > 0 ? n : null
}

function plural(n: number, word: string): string {
  return `${n} ${word}${n === 1 ? '' : 's'}`
}

/** 36 → "3 years", 34 → "Almost 3 years", 8 → "8 months", 15 → "1 year 3 months" */
export function formatDuration(months: number | null): string {
  if (months == null || months <= 0) return ''
  if (months < 12) return months >= 10 ? 'Almost 1 year' : plural(months, 'month')
  const years = Math.floor(months / 12)
  const rem = months % 12
  if (rem === 0) return plural(years, 'year')
  if (rem >= 10) return `Almost ${plural(years + 1, 'year')}`
  return `${plural(years, 'year')} ${plural(rem, 'month')}`
}

/** Total months covered by a set of periods, counting overlapping months once. */
export function totalMonths(periods: { from: string; to: string }[]): number {
  const covered = new Set<number>()
  for (const p of periods) {
    const a = parseMonth(p.from)
    const b = parseMonth(p.to)
    if (!a || !b) continue
    for (let i = a.y * 12 + a.m; i <= b.y * 12 + b.m; i++) covered.add(i)
  }
  return covered.size
}

export function yearOptions(fromYear: number, toYear: number): string[] {
  const out: string[] = []
  for (let y = toYear; y >= fromYear; y--) out.push(String(y))
  return out
}

/** Exact length, for the CV and for gaps: 7 → "7 months", 14 → "1 year 2 months", 24 → "2 years". */
export function exactDuration(months: number | null): string {
  if (months == null || months <= 0) return ''
  const years = Math.floor(months / 12)
  const rem = months % 12
  return [years ? plural(years, 'year') : '', rem ? plural(rem, 'month') : ''].filter(Boolean).join(' ')
}

/** "2021-03" (or "2021-03-15") → a running month number, so months can be compared and counted. */
export function monthIndex(m: string): number | null {
  const p = parseMonth(m)
  return p ? p.y * 12 + (p.m - 1) : null
}

/** The reverse of monthIndex: 24255 → "2021-04". */
export function monthFromIndex(i: number): string {
  return `${Math.floor(i / 12)}-${String((i % 12) + 1).padStart(2, '0')}`
}
const FULL = /^(\d{4})-(\d{2})-(\d{2})$/
const MONTH_ONLY = /^(\d{4})-(\d{2})$/
const YEAR_ONLY = /^(\d{4})$/

/**
 * Dates as the P360 template writes them: "1993-06-21" → "21/06/1993". When the CV only gives part of a date it
 * is printed as given ("2015-03" → "03/2015", "2015" → "2015"), never filled in with a made-up day or month.
 */
export function formatDMY(d: string): string {
  const v = d.trim()
  let m = FULL.exec(v)
  if (m) return `${m[3]}/${m[2]}/${m[1]}`
  m = MONTH_ONLY.exec(v)
  if (m) return `${m[2]}/${m[1]}`
  return YEAR_ONLY.test(v) ? v : v
}

/** "From – To" with the template's date style; "Present" for a current job. */
export function formatPeriod(from: string, to: string, present = false): string {
  const f = formatDMY(from)
  const t = present ? 'Present' : formatDMY(to)
  if (!f && !t) return ''
  return `${f || '?'} – ${t || '?'}`
}

/** True for "YYYY-MM-DD", "YYYY-MM" or "YYYY". */
export function isFlexDate(v: string): boolean {
  return FULL.test(v) || MONTH_ONLY.test(v) || YEAR_ONLY.test(v)
}

/** Length of a course in whole months, only when both ends have at least a month. */
export function courseMonths(from: string, to: string): number | null {
  const a = FULL.exec(from)
  const b = FULL.exec(to)
  if (a && b) {
    const days = (Date.UTC(+b[1], +b[2] - 1, +b[3]) - Date.UTC(+a[1], +a[2] - 1, +a[3])) / 864e5
    const months = Math.round(days / 30.4375)
    return months > 0 ? months : null
  }
  if (!/^\d{4}-\d{2}/.test(from) || !/^\d{4}-\d{2}/.test(to)) return null
  return monthsBetween(from, to)
}

/** BMI from height (cm) and weight (kg), one decimal. Empty when either is missing or unrealistic. */
export function bmi(heightCm: string, weightKg: string): string {
  const h = Number.parseFloat(heightCm.replace(',', '.'))
  const w = Number.parseFloat(weightKg.replace(',', '.'))
  if (!(h >= 100 && h <= 230) || !(w >= 25 && w <= 250)) return ''
  return (w / (h / 100) ** 2).toFixed(1)
}
