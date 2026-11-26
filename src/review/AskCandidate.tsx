import { useState } from 'react'
import { GAPS } from '../lib/callGuide'
import { waNumber, whatsappMessage, type MissingItem } from '../lib/missing'
import type { FormData } from '../types'

/** Everything still missing as one WhatsApp message the candidate fills in. `compact` hides the item list. */
export function AskCandidate({ form, items, recruiter, onJump, compact }: { form: FormData; items: MissingItem[]; recruiter: string; onJump?: (fieldId: string, screen: number) => void; compact?: boolean }) {
  const [copied, setCopied] = useState(false)
  if (!items.length) return <p className="all-clear">✓ Nothing missing. The CV has every detail the template asks for.</p>
  const message = whatsappMessage(form, items, recruiter)
  const phone = waNumber(form.personal.phone)
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(message)
    } catch {
      const t = document.createElement('textarea')
      t.value = message
      document.body.appendChild(t)
      t.select()
      document.execCommand('copy')
      t.remove()
    }
    setCopied(true)
    window.setTimeout(() => setCopied(false), 2500)
  }
  const sections = [...new Set(items.map((i) => i.section))]
  return (
    <div className="ask">
      <div className="ask-actions">
        <button type="button" className="btn btn-primary btn-sm" onClick={copy}>{copied ? '✓ Copied' : 'Copy WhatsApp message'}</button>
        {phone.length >= 9 ? (
          <a className="btn btn-wa btn-sm" href={`https://wa.me/${phone}?text=${encodeURIComponent(message)}`} target="_blank" rel="noreferrer">
            Open in WhatsApp
          </a>
        ) : (
          <span className="hint">Add a phone number to open WhatsApp directly.</span>
        )}
      </div>
      <details className="ask-preview">
        <summary>See the message</summary>
        <pre>{message}</pre>
      </details>
      {!compact && (
        <div className="checklist">
          {sections.map((sec) => (
            <div key={sec}>
              <h3>{sec}</h3>
              <ul>
                {items.filter((i) => i.section === sec).map((i, k) => (
                  <li key={k} className={sec === GAPS ? 'gap' : ''}>
                    {onJump ? (
                      <button type="button" className="link-btn" onClick={() => onJump(i.fieldId, i.screen)}>{i.label} →</button>
                    ) : (
                      <span>{i.label}</span>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
