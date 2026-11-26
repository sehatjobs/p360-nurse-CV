import { useEffect, useState } from 'react'
import Editor from './Editor'
import { setAuthFailHandler } from './extraction/run'
import Home from './Home'
import Login from './Login'
import { loadSession, saveSession, type Session } from './store'

/** Sign in → list of CVs (upload here) → check & finish one CV. The open CV is kept in the URL hash. */
export default function App() {
  const [session, setSession] = useState<Session | null>(loadSession)
  const [openId, setOpenId] = useState(() => window.location.hash.replace(/^#cv=/, '') || '')

  useEffect(() => {
    const onHash = () => setOpenId(window.location.hash.replace(/^#cv=/, '') || '')
    window.addEventListener('hashchange', onHash)
    return () => window.removeEventListener('hashchange', onHash)
  }, [])

  useEffect(() => {
    setAuthFailHandler(() => {
      saveSession(null)
      setSession(null)
    })
  }, [])

  const open = (id: string) => {
    window.location.hash = id ? `cv=${id}` : ''
    setOpenId(id)
  }

  if (!session) {
    return (
      <Login
        initialName={loadSession()?.name}
        onSignIn={(s) => {
          saveSession(s)
          setSession(s)
        }}
      />
    )
  }
  if (openId) return <Editor key={openId} id={openId} session={session} onBack={() => open('')} />
  return (
    <Home
      session={session}
      onOpen={open}
      onSignOut={() => {
        saveSession(null)
        setSession(null)
      }}
    />
  )
}
