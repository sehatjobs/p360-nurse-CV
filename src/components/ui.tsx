import { useId, useMemo, useRef, useState, type InputHTMLAttributes, type ReactNode } from 'react'
import { MONTH_NAMES, yearOptions } from '../lib/dates'
import { useFlag, useMissing, useSource } from '../review/flags'

type Opt = string | { label: string; value: string }
const optLabel = (o: Opt) => (typeof o === 'string' ? o : o.label)
const optValue = (o: Opt) => (typeof o === 'string' ? o : o.value)

export function Field(props: {
  label: string
  id?: string
  hint?: ReactNode
  error?: string
  optional?: boolean
  required?: boolean
  children: ReactNode
  as?: 'label' | 'group'
}) {
  const { label, id, hint, error, optional, required, children, as = 'label' } = props
  const flag = useFlag(id)
  const missing = useMissing(id) && !flag && !error
  const source = useSource(id)
  const tag = missing ? (
    <span className="src-tag src-missing">Missing</span>
  ) : source === 'cv' ? (
    <span className="src-tag src-cv">From CV</span>
  ) : source === 'recruiter' ? (
    <span className="src-tag src-you">Added by you</span>
  ) : null
  const labelEl = (
    <span className="field-label">
      {label}
      {required && <span className="req" aria-hidden="true"> *</span>}
      {optional && <span className="opt"> (optional)</span>}
    </span>
  )
  const labelRow = (
    <span className="label-row">
      {labelEl}
      {tag}
    </span>
  )
  return (
    <div className={`field${error ? ' has-error' : ''}${flag ? ' flagged' : ''}${missing ? ' missing' : ''}${source ? ` from-${source}` : ''}`} data-field={id}>
      {as === 'label' ? <label htmlFor={id}>{labelRow}</label> : <div className="field-label-wrap" id={id ? `${id}-label` : undefined}>{labelRow}</div>}
      {hint && <div className="hint">{hint}</div>}
      {flag && (
        <div className="flag-note" role="note">
          <span><strong>Please check:</strong> {flag.reason}</span>
          <button type="button" className="flag-ok" onClick={flag.dismiss}>Looks right ✓</button>
        </div>
      )}
      {children}
      {error && (
        <div className="error" role="alert" id={id ? `${id}-error` : undefined}>
          {error}
        </div>
      )}
    </div>
  )
}

export function TextInput(props: InputHTMLAttributes<HTMLInputElement> & { onValue: (v: string) => void; invalid?: boolean }) {
  const { onValue, invalid, className, ...rest } = props
  return (
    <input
      type="text"
      {...rest}
      className={`input ${className ?? ''}`}
      aria-invalid={invalid || undefined}
      aria-describedby={invalid && rest.id ? `${rest.id}-error` : undefined}
      value={rest.value ?? ''}
      onChange={(e) => onValue(e.target.value)}
    />
  )
}

/** A plain dropdown. The empty first option lets the recruiter leave it blank. */
export function Choice(props: { id?: string; options: Opt[]; value: string; onChange: (v: string) => void; labelledBy?: string; placeholder?: string; className?: string }) {
  const known = props.options.some((o) => optValue(o) === props.value)
  return (
    <select
      id={props.id}
      className={`input select ${props.className ?? ''}`}
      aria-labelledby={props.labelledBy}
      value={props.value}
      onChange={(e) => props.onChange(e.target.value)}
    >
      <option value="">{props.placeholder ?? 'Choose…'}</option>
      {props.options.map((o) => (
        <option key={optValue(o)} value={optValue(o)}>{optLabel(o)}</option>
      ))}
      {props.value && !known && <option value={props.value}>{props.value}</option>}
    </select>
  )
}

/** Multi-select chips. */
export function Chips(props: {
  options: Opt[]
  selected: string[]
  onToggle: (value: string, on: boolean) => void
  labelledBy?: string
  small?: boolean
  addIcon?: boolean
}) {
  return (
    <div className={`chips${props.small ? ' small' : ''}`} role="group" aria-labelledby={props.labelledBy}>
      {props.options.map((o) => {
        const v = optValue(o)
        const on = props.selected.includes(v)
        return (
          <button type="button" key={v} className={`chip${on ? ' on' : ''}`} aria-pressed={on} onClick={() => props.onToggle(v, !on)}>
            <span className="chip-mark" aria-hidden="true">{on ? '✓' : props.addIcon ? '+' : ''}</span>
            {optLabel(o)}
          </button>
        )
      })}
    </div>
  )
}

/** A text box + "Add" button that adds a free-text item. */
export function AddOwn(props: { placeholder: string; onAdd: (v: string) => void; label: string; buttonText?: string; list?: string }) {
  const [v, setV] = useState('')
  const id = useId()
  const add = () => {
    const t = v.trim()
    if (!t) return
    props.onAdd(t)
    setV('')
  }
  return (
    <div className="add-own">
      <label htmlFor={id} className="sr-only">
        {props.label}
      </label>
      <input
        id={id}
        className="input"
        value={v}
        placeholder={props.placeholder}
        list={props.list}
        onChange={(e) => setV(e.target.value)}
        onKeyDown={(e) => {
          if (e.key === 'Enter') {
            e.preventDefault()
            add()
          }
        }}
        enterKeyHint="done"
      />
      <button type="button" className="btn btn-secondary" onClick={add} disabled={!v.trim()}>
        {props.buttonText ?? 'Add'}
      </button>
    </div>
  )
}

/** Type-to-filter dropdown (used for nationality). Accepts any typed value too. */
export function SearchSelect(props: { id: string; value: string; options: string[]; onChange: (v: string) => void; placeholder?: string }) {
  const [open, setOpen] = useState(false)
  const [query, setQuery] = useState<string | null>(null)
  const [active, setActive] = useState(0)
  const listId = `${props.id}-list`
  const blurTimer = useRef<number | undefined>(undefined)
  const text = query ?? props.value
  const filtered = useMemo(() => {
    const q = (query ?? '').trim().toLowerCase()
    if (!q) return props.options
    const starts = props.options.filter((o) => o.toLowerCase().startsWith(q))
    const contains = props.options.filter((o) => !o.toLowerCase().startsWith(q) && o.toLowerCase().includes(q))
    return [...starts, ...contains]
  }, [query, props.options])

  const choose = (v: string) => {
    props.onChange(v)
    setQuery(null)
    setOpen(false)
  }

  return (
    <div className="combo">
      <input
        id={props.id}
        className="input"
        role="combobox"
        aria-expanded={open}
        aria-controls={listId}
        aria-autocomplete="list"
        aria-activedescendant={open && filtered[active] ? `${listId}-${active}` : undefined}
        autoComplete="off"
        placeholder={props.placeholder}
        value={text}
        onFocus={() => {
          setOpen(true)
          setActive(0)
        }}
        onBlur={() => {
          blurTimer.current = window.setTimeout(() => {
            setOpen(false)
            if (query != null) {
              const exact = props.options.find((o) => o.toLowerCase() === query.trim().toLowerCase())
              props.onChange(exact ?? query.trim())
              setQuery(null)
            }
          }, 150)
        }}
        onChange={(e) => {
          setQuery(e.target.value)
          setOpen(true)
          setActive(0)
        }}
        onKeyDown={(e) => {
          if (e.key === 'ArrowDown') {
            e.preventDefault()
            setOpen(true)
            setActive((a) => Math.min(a + 1, filtered.length - 1))
          } else if (e.key === 'ArrowUp') {
            e.preventDefault()
            setActive((a) => Math.max(a - 1, 0))
          } else if (e.key === 'Enter' && open && filtered[active]) {
            e.preventDefault()
            choose(filtered[active])
          } else if (e.key === 'Escape') {
            setOpen(false)
          }
        }}
      />
      <span className="combo-caret" aria-hidden="true">▾</span>
      {open && filtered.length > 0 && (
        <ul className="combo-list" id={listId} role="listbox">
          {filtered.slice(0, 60).map((o, i) => (
            <li
              key={o}
              id={`${listId}-${i}`}
              role="option"
              aria-selected={o === props.value}
              className={`${i === active ? 'active' : ''}${o === props.value ? ' chosen' : ''}`}
              onMouseDown={(e) => e.preventDefault()}
              onClick={() => {
                window.clearTimeout(blurTimer.current)
                choose(o)
              }}
            >
              {o}
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}

const THIS_YEAR = new Date().getFullYear()

export function YearSelect(props: { id?: string; value: string; onChange: (v: string) => void; label: string; future?: number; allowPresent?: boolean }) {
  const years = yearOptions(1970, THIS_YEAR + (props.future ?? 0))
  return (
    <select id={props.id} className="input select" aria-label={props.id ? undefined : props.label} value={props.value} onChange={(e) => props.onChange(e.target.value)}>
      <option value="">Year</option>
      {props.allowPresent && <option value="Present">Present</option>}
      {years.map((y) => (
        <option key={y} value={y}>
          {y}
        </option>
      ))}
    </select>
  )
}

/** Month + year as two native selects ("YYYY-MM"). Works the same on every phone and browser. */
export function MonthYear(props: { id: string; value: string; onChange: (v: string) => void; label: string; disabled?: boolean; future?: number }) {
  const [y, m] = props.value ? props.value.split('-') : ['', '']
  const [pendingMonth, setPendingMonth] = useState('')
  const [pendingYear, setPendingYear] = useState('')
  const month = m || pendingMonth
  const year = y || pendingYear
  const set = (nm: string, ny: string) => {
    if (nm && ny) {
      props.onChange(`${ny}-${nm}`)
      setPendingMonth('')
      setPendingYear('')
    } else {
      if (props.value) props.onChange('')
      setPendingMonth(nm)
      setPendingYear(ny)
    }
  }
  return (
    <div className="month-year">
      <select
        id={props.id}
        className="input select"
        aria-label={`${props.label} – month`}
        value={month}
        disabled={props.disabled}
        onChange={(e) => set(e.target.value, year)}
      >
        <option value="">Month</option>
        {MONTH_NAMES.map((name, i) => (
          <option key={name} value={String(i + 1).padStart(2, '0')}>
            {name.slice(0, 3)}
          </option>
        ))}
      </select>
      <select
        className="input select"
        aria-label={`${props.label} – year`}
        value={year}
        disabled={props.disabled}
        onChange={(e) => set(month, e.target.value)}
      >
        <option value="">Year</option>
        {yearOptions(1970, THIS_YEAR + (props.future ?? 0)).map((yy) => (
          <option key={yy} value={yy}>
            {yy}
          </option>
        ))}
      </select>
    </div>
  )
}

/** Editable bullet list with tap-to-add suggestions and a free-text box. */
export function BulletEditor(props: {
  items: string[]
  onChange: (items: string[]) => void
  suggestions?: string[]
  placeholder: string
  label: string
  suggestionsTitle?: string
}) {
  const labelId = useId()
  const remaining = (props.suggestions ?? []).filter((s) => !props.items.includes(s))
  return (
    <div className="bullets-editor">
      {props.items.length > 0 && (
        <ul className="bullet-list" aria-label={props.label}>
          {props.items.map((b, i) => (
            <li key={i}>
              <span className="dot" aria-hidden="true">•</span>
              <textarea
                className="input bullet-input"
                rows={1}
                aria-label={`${props.label} ${i + 1}`}
                value={b}
                onChange={(e) => props.onChange(props.items.map((x, j) => (j === i ? e.target.value : x)))}
              />
              <button type="button" className="icon-btn" aria-label={`Remove “${b.slice(0, 40)}”`} onClick={() => props.onChange(props.items.filter((_, j) => j !== i))}>
                ×
              </button>
            </li>
          ))}
        </ul>
      )}
      {remaining.length > 0 && (
        <>
          <div className="mini-label" id={labelId}>
            {props.suggestionsTitle ?? 'Tap to add'}
          </div>
          <div className="suggestions" role="group" aria-labelledby={labelId}>
            {remaining.map((s) => (
              <button type="button" key={s} className="suggestion" onClick={() => props.onChange([...props.items, s])}>
                <span aria-hidden="true">+</span> {s}
              </button>
            ))}
          </div>
        </>
      )}
      <AddOwn label={`Add your own ${props.label.toLowerCase()}`} placeholder={props.placeholder} onAdd={(v) => props.onChange([...props.items, v])} />
    </div>
  )
}

/** One small "⋯" menu (move up, move down, delete) instead of a row of icon buttons. */
export function RowTools(props: { index: number; count: number; onMove?: (to: number) => void; onRemove: () => void; what: string }) {
  return (
    <select
      className="row-menu"
      aria-label={`Options for this ${props.what}`}
      value=""
      onClick={(e) => e.stopPropagation()}
      onChange={(e) => {
        const v = e.target.value
        e.target.value = ''
        if (v === 'up') props.onMove?.(props.index - 1)
        else if (v === 'down') props.onMove?.(props.index + 1)
        else if (v === 'delete' && window.confirm(`Delete this ${props.what}?`)) props.onRemove()
      }}
    >
      <option value="">⋯</option>
      {props.onMove && props.index > 0 && <option value="up">Move up</option>}
      {props.onMove && props.index < props.count - 1 && <option value="down">Move down</option>}
      <option value="delete">Delete</option>
    </select>
  )
}

export function AddButton(props: { onClick: () => void; children: ReactNode }) {
  return (
    <button type="button" className="add-btn" onClick={props.onClick}>
      <span aria-hidden="true">＋</span> {props.children}
    </button>
  )
}

export function SkipNote({ children }: { children: ReactNode }) {
  return <p className="skip-note">{children}</p>
}

const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']

/** Day / Month / Year pickers, always shown as 21 / Jun / 1993 whatever the computer's language. Value is "YYYY-MM-DD". */
export function DateDMY(props: { id: string; value: string; onChange: (v: string) => void; label: string; fromYear?: number }) {
  const [y0, m0, d0] = props.value ? props.value.split('-') : ['', '', '']
  const [pending, setPending] = useState({ d: '', m: '', y: '' })
  const d = d0 || pending.d
  const m = m0 || pending.m
  const y = y0 || pending.y
  const set = (nd: string, nm: string, ny: string) => {
    if (nd && nm && ny) {
      const max = new Date(Number(ny), Number(nm), 0).getDate()
      props.onChange(`${ny}-${nm}-${String(Math.min(Number(nd), max)).padStart(2, '0')}`)
      setPending({ d: '', m: '', y: '' })
    } else {
      if (props.value) props.onChange('')
      setPending({ d: nd, m: nm, y: ny })
    }
  }
  const years = yearOptions(props.fromYear ?? 1950, THIS_YEAR)
  return (
    <div className="date-dmy">
      <select id={props.id} className="input select" aria-label={`${props.label} – day`} value={d} onChange={(e) => set(e.target.value, m, y)}>
        <option value="">Day</option>
        {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0')).map((x) => <option key={x} value={x}>{Number(x)}</option>)}
      </select>
      <select className="input select" aria-label={`${props.label} – month`} value={m} onChange={(e) => set(d, e.target.value, y)}>
        <option value="">Month</option>
        {MON.map((name, i) => <option key={name} value={String(i + 1).padStart(2, '0')}>{name}</option>)}
      </select>
      <select className="input select" aria-label={`${props.label} – year`} value={y} onChange={(e) => set(d, m, e.target.value)}>
        <option value="">Year</option>
        {years.map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
    </div>
  )
}

/**
 * Day / Month / Year pickers that also allow part of a date (the CV may give only month and year, or only the year).
 * Value: "YYYY-MM-DD", "YYYY-MM" or "YYYY". The year is needed; the day needs a month.
 */
export function FlexDate(props: { id: string; value: string; onChange: (v: string) => void; label: string; fromYear?: number; future?: number }) {
  const [y0 = '', m0 = '', d0 = ''] = props.value ? props.value.split('-') : []
  const [pending, setPending] = useState({ d: '', m: '' })
  const d = d0 || pending.d
  const m = m0 || pending.m
  const set = (nd: string, nm: string, ny: string) => {
    if (!ny) {
      if (props.value) props.onChange('')
      setPending({ d: nd, m: nm })
      return
    }
    setPending({ d: nm ? '' : nd, m: '' })
    if (nm && nd) {
      const max = new Date(Number(ny), Number(nm), 0).getDate()
      props.onChange(`${ny}-${nm}-${String(Math.min(Number(nd), max)).padStart(2, '0')}`)
    } else props.onChange(nm ? `${ny}-${nm}` : ny)
  }
  const years = yearOptions(props.fromYear ?? 1950, THIS_YEAR + (props.future ?? 0))
  return (
    <div className="date-dmy">
      <select id={props.id} className="input select" aria-label={`${props.label} – day`} value={d} onChange={(e) => set(e.target.value, m, y0)}>
        <option value="">Day</option>
        {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0')).map((x) => <option key={x} value={x}>{Number(x)}</option>)}
      </select>
      <select className="input select" aria-label={`${props.label} – month`} value={m} onChange={(e) => set(d, e.target.value, y0)}>
        <option value="">Month</option>
        {MON.map((name, i) => <option key={name} value={String(i + 1).padStart(2, '0')}>{name}</option>)}
      </select>
      <select className="input select" aria-label={`${props.label} – year`} value={y0} onChange={(e) => set(d, m, e.target.value)}>
        <option value="">Year</option>
        {years.map((x) => <option key={x} value={x}>{x}</option>)}
      </select>
    </div>
  )
}
