import { useEffect, useState } from 'react'
import { originals } from '../store'

/** Shows the uploaded CV next to the form, so the recruiter can compare. Nothing leaves the browser here. */
export default function OriginalView({ id, fileName, onAttach }: { id: string; fileName: string; onAttach: (f: File) => void }) {
  const file = originals.get(id)
  const [url, setUrl] = useState('')
  const [html, setHtml] = useState('')
  const [text, setText] = useState('')

  useEffect(() => {
    if (!file) return
    const name = file.name.toLowerCase()
    let revoke = ''
    if (name.endsWith('.docx')) {
      void import('mammoth').then(async (m) => setHtml((await m.convertToHtml({ arrayBuffer: await file.arrayBuffer() })).value)).catch(() => setText('This Word file can’t be shown here, but it was read.'))
    } else if (file.type === 'text/plain' || name.endsWith('.txt')) {
      void file.text().then(setText)
    } else {
      revoke = URL.createObjectURL(file)
      setUrl(revoke)
    }
    return () => {
      if (revoke) URL.revokeObjectURL(revoke)
    }
  }, [file])

  if (!file) {
    return (
      <div className="original-missing">
        <p>
          The original file (<strong>{fileName}</strong>) isn’t open any more, because the page was refreshed.
        </p>
        <p className="hint">Attach it again to see it here and to save it to Google Drive with the CV.</p>
        <label className="btn btn-secondary">
          Attach the original
          <input type="file" hidden onChange={(e) => e.target.files?.[0] && onAttach(e.target.files[0])} />
        </label>
      </div>
    )
  }
  const isPdf = file.type === 'application/pdf' || file.name.toLowerCase().endsWith('.pdf')
  if (url && isPdf) {
    return (
      <div className="original-pdf">
        <a href={url} target="_blank" rel="noreferrer" className="link-btn small">Open in a new tab ↗</a>
        <iframe className="original-frame" src={url} title={`Original CV: ${fileName}`} />
      </div>
    )
  }
  if (url) return <img className="original-img" src={url} alt={`Original CV: ${fileName}`} />
  if (html) return <iframe className="original-frame doc" sandbox="" srcDoc={`<style>body{font:14px/1.45 Calibri,Carlito,Arial,sans-serif;padding:18px;color:#111}table{border-collapse:collapse}td,th{border:1px solid #bbb;padding:3px 6px;vertical-align:top}</style>${html}`} title={`Original CV: ${fileName}`} />
  return <pre className="original-text">{text}</pre>
}
