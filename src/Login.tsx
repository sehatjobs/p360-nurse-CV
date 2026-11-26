import { useState, type FormEvent } from 'react'
import { ApiError, checkPasscode } from './extraction/api'
import type { Session } from './store'
import logo from './assets/p360-logo.jpg'
import { RECRUITERS } from './data/options'

/** Staff-only gate. The passcode is checked by the server, so strangers can't use our AI credits. */
export default function Login({ onSignIn, initialName }: { onSignIn: (s: Session) => void; initialName?: string }) {
  const [name, setName] = useState(initialName && RECRUITERS.includes(initialName) ? initialName : '')
  const [passcode, setPasscode] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    if (!name) return setError('Please pick your name.')
    if (!passcode.trim()) return setError('Please enter the team passcode.')
    setBusy(true)
    setError('')
    try {
      await checkPasscode(passcode.trim())
      onSignIn({ name: name.trim(), passcode: passcode.trim() })
    } catch (err) {
      setError(err instanceof ApiError ? (err.status === 401 ? 'That passcode isn’t right. Please check with your team lead.' : err.message) : 'Something went wrong. Please try again.')
    } finally {
      setBusy(false)
    }
  }

  return (
    <div className="app">
      <main className="main narrow login">
        <img className="login-logo" src={logo} alt="People360 Healthcare Recruitment" />
        <h1 className="screen-title">P360 CV Builder</h1>
        <p className="screen-intro">Turn any nurse’s CV into a P360 CV. For P360 staff only.</p>
        <form className="card login-card" onSubmit={submit} noValidate>
          <div className="field">
            <label htmlFor="name"><span className="field-label">Name</span></label>
            <select id="name" className="input select" value={name} onChange={(e) => setName(e.target.value)}>
              <option value="">Pick your name</option>
              {RECRUITERS.map((r) => <option key={r} value={r}>{r}</option>)}
            </select>
          </div>
          <div className="field">
            <label htmlFor="pass"><span className="field-label">Team passcode</span></label>
            <input id="pass" className="input" type="password" autoComplete="current-password" value={passcode} onChange={(e) => setPasscode(e.target.value)} />
          </div>
          {error && <div className="error banner" role="alert">{error}</div>}
          <button type="submit" className="btn btn-primary btn-block" disabled={busy}>
            {busy ? 'Checking…' : 'Sign in →'}
          </button>
        </form>
      </main>
    </div>
  )
}
