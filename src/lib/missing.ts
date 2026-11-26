// What the CV still needs from the candidate, worded so it can go straight into a WhatsApp message.
// It is the call guide's unanswered questions, so the message and the call always ask the same things.
import type { FormData } from '../types'
import { answered, callGuide, GAPS } from './callGuide'
import { findGaps, type Gap } from './gaps'

export { SCREEN } from './screens'

export interface MissingItem {
  /** Group heading in the list and the message, e.g. "Personal details". */
  section: string
  /** Short label for the recruiter. */
  label: string
  /** What the candidate sees, ending where they type, e.g. "Religion:". */
  question: string
  /** Form field to highlight / jump to. */
  fieldId: string
  screen: number
}

export function findMissing(form: FormData, now = new Date()): { items: MissingItem[]; gaps: Gap[] } {
  const items = callGuide(form, now)
    .filter((q) => !answered(q, form))
    .map((q) => ({ section: q.section, label: q.ask.replace(/:\s*$/, ''), question: q.ask, fieldId: q.fieldId, screen: q.screen }))
  return { items, gaps: findGaps(form, now).gaps }
}

export const isGapItem = (i: MissingItem) => i.section === GAPS

/** Phone number in the international form wa.me needs: "012-345 6789" → "60123456789". */
export function waNumber(phone: string): string {
  // Two numbers ("012-345 6789, 019-876 5432" or "... / ..."): WhatsApp opens on the first.
  let d = (phone.split(/[,;/]|\bor\b|&/i)[0] ?? '').replace(/[^\d+]/g, '')
  if (d.startsWith('+')) return d.slice(1)
  d = d.replace(/\D/g, '')
  if (d.startsWith('00')) return d.slice(2)
  if (d.startsWith('0')) return `6${d}` // Malaysian local number
  return d
}

/** A WhatsApp message the candidate can copy, fill in after each colon and send back. */
export function whatsappMessage(form: FormData, items: MissingItem[], recruiter: string): string {
  const first = form.personal.fullName.trim().split(/\s+/)[0] || ''
  const lines: string[] = [
    `Hi${first ? ` ${first}` : ''}, this is ${recruiter || 'the team'} from People360 (P360) Healthcare Recruitment 😊`,
    `We're preparing your nursing CV. A few details are missing. Please copy this message, fill in your answer after each colon, and send it back to me:`,
  ]
  let section = ''
  for (const it of items) {
    if (it.section !== section) {
      section = it.section
      lines.push('', `*${section}*`)
    }
    lines.push(it.question.endsWith(':') || it.question.endsWith('?') || it.question.endsWith(')') ? `${it.question} ` : `${it.question}: `)
  }
  lines.push('', 'Thank you! 🙏', 'P360 Team')
  return lines.join('\n')
}
