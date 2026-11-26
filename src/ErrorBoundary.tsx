import { Component, type ReactNode } from 'react'

/** If anything breaks the page, show a way out instead of a blank screen. */
export default class ErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(err: unknown) {
    console.error(err)
  }
  render() {
    if (!this.state.failed) return this.props.children
    const reset = () => {
      try {
        localStorage.removeItem('p360cv:candidates:v2')
      } catch {
        /* ignore */
      }
      window.location.hash = ''
      window.location.reload()
    }
    return (
      <div className="app">
        <main className="main narrow">
          <h1 className="screen-title">Something went wrong</h1>
          <p className="screen-intro">The CV list saved in this browser couldn’t be opened. Clearing it fixes this. CVs already saved to Google Drive are not affected.</p>
          <button type="button" className="btn btn-primary btn-block" onClick={reset}>Clear the list and reload</button>
        </main>
      </div>
    )
  }
}
