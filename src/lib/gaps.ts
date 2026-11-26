// Employment gaps longer than 6 months, counted from the candidate's nursing board registration date.
// Recruiters use these to follow up with the candidate; they are not printed on the CV.
import type { FormData, Job } from '../types'
import { currentMonth, exactDuration, formatMonth, monthFromIndex, monthIndex } from './dates'

export const GAP_MONTHS = 6

export interface Gap {
  /** First month with no job, "YYYY-MM". */
  from: string
  /** Last month with no job, "YYYY-MM". */
  to: string
  months: number
  /** "1 year 2 months" */
  duration: string
  /** "Mar 2020 – Apr 2021" */
  period: string
  /** True when the gap runs up to today (the candidate isn't working now). */
  ongoing: boolean
  /** Plain-English explanation, e.g. "Between Hospital A and Hospital B". */
  context: string
}

/** The nursing board registration date the gap check starts from ("" when not known). */
export function registrationDate(form: FormData): string {
  return form.registration.regDate
}

const jobName = (j: Job) => [j.employer, j.area].map((s) => s.trim()).filter(Boolean).join(', ') || j.position || 'a job'

export interface GapReport {
  gaps: Gap[]
  /** Where counting started: "nursing board registration (Mar 2015)" or "first job (Jan 2016)". */
  startLabel: string
  /** Jobs without usable dates, which make the gap check incomplete. */
  undatedJobs: number
}

export function findGaps(form: FormData, now = new Date()): GapReport {
  const today = monthIndex(currentMonth(now))!
  const dated = form.jobs
    .map((j) => ({ job: j, a: monthIndex(j.from), b: j.present ? today : monthIndex(j.to) }))
    .filter((x): x is { job: Job; a: number; b: number } => x.a != null && x.b != null && x.b >= x.a)
  const undatedJobs = form.jobs.filter((j) => (j.position.trim() || j.employer.trim()) && !dated.some((d) => d.job === j)).length

  const regDate = registrationDate(form)
  const ljmStart = /^\d{4}-\d{2}/.test(regDate) ? monthIndex(regDate) : null
  const firstJob = dated.length ? Math.min(...dated.map((d) => d.a)) : null
  const start = ljmStart ?? firstJob
  if (start == null) return { gaps: [], startLabel: '', undatedJobs }
  const startLabel = ljmStart != null ? `nursing board registration (${formatMonth(regDate)})` : `first job (${formatMonth(monthFromIndex(firstJob!))})`

  const covered = new Set<number>()
  for (const d of dated) for (let i = d.a; i <= d.b; i++) covered.add(i)

  // The registration month itself counts as covered: a job starting the month after registration is not a gap.
  const gaps: Gap[] = []
  let runStart: number | null = null
  for (let i = start + 1; i <= today + 1; i++) {
    const free = i <= today && !covered.has(i)
    if (free && runStart == null) runStart = i
    if (!free && runStart != null) {
      const end = i - 1
      const months = end - runStart + 1
      if (months > GAP_MONTHS) {
        const before = [...dated].filter((d) => d.b < runStart!).sort((x, y) => y.b - x.b)[0]
        const after = [...dated].filter((d) => d.a > end).sort((x, y) => x.a - y.a)[0]
        const ongoing = end === today
        const context = ongoing
          ? before
            ? `Not working since leaving ${jobName(before.job)}`
            : 'No job since nursing board registration'
          : before && after
            ? `Between ${jobName(before.job)} and ${jobName(after.job)}`
            : after
              ? `After ${startLabel.startsWith('nursing') ? 'registration' : 'starting'}, before ${jobName(after.job)}`
              : 'Gap in work history'
        gaps.push({
          from: monthFromIndex(runStart),
          to: monthFromIndex(end),
          months,
          duration: exactDuration(months),
          period: `${formatMonth(monthFromIndex(runStart))} – ${ongoing ? 'now' : formatMonth(monthFromIndex(end))}`,
          ongoing,
          context,
        })
      }
      runStart = null
    }
  }
  return { gaps, startLabel, undatedJobs }
}
