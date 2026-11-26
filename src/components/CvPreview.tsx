// A page-like preview of the Word file, in the P360 nurse template layout: same order, same labels, every colon in
// one straight column, the header logos and the footer on top and bottom.
import camera from '../assets/camera.png'
import footerLogo from '../assets/p360-footer-logo.png'
import logo from '../assets/p360-logo.jpg'
import sme from '../assets/sme500.png'
import { createContext, useContext } from 'react'
import { splitOrdinal, type CvModel, type CvOther, type Line } from '../lib/cv'
import { lineKey, otherKey, sectionKey, type HideSection } from '../lib/hide'

/** Hides a CV line or section (key from lib/hide.ts). Absent = no hide buttons. */
const HideCtx = createContext<((key: string) => void) | undefined>(undefined)

function HideBtn({ k, what }: { k: string; what: string }) {
  const hide = useContext(HideCtx)
  if (!hide) return null
  return (
    <button type="button" className="cvp-hide" title={`Don't show ${what} on the CV`} aria-label={`Hide ${what} on the CV`} onClick={() => hide(k)}>
      ✕
    </button>
  )
}

function Heading({ text, section, className }: { text: string; section?: HideSection; className?: string }) {
  return (
    <h3 className={className}>
      {text}
      {section && <HideBtn k={sectionKey(section)} what={`the whole ${text} section`} />}
    </h3>
  )
}

function Label({ text }: { text: string }) {
  const o = splitOrdinal(text)
  return o ? <>{o[0]}<sup>{o[1]}</sup>{o[2]}</> : <>{text}</>
}

function Lines({ lines, section }: { lines: Line[]; section?: HideSection }) {
  return (
    <table className="cvp-lines">
      <tbody>
        {lines.map(([l, v], i) => (
          <tr key={i}>
            <th><Label text={l} /></th>
            <td className="cvp-colon">:</td>
            <td>
              {v}
              {section && l !== 'Name (as per passport)' && <HideBtn k={lineKey(section, l)} what={`“${l}”${section === 'job' ? ' (all jobs)' : ''}`} />}
            </td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Numbered({ items, section }: { items: CvOther[]; section?: HideSection }) {
  return (
    <table className="cvp-lines cvp-numbered">
      <tbody>
        {items.map((it, i) => (
          <NumberedItem key={i} n={i + 1} it={it} last={i === items.length - 1} section={section} />
        ))}
      </tbody>
    </table>
  )
}

function NumberedItem({ n, it, last, section }: { n: number; it: CvOther; last: boolean; section?: HideSection }) {
  const label = 'text' in it.first ? 'the Singapore questions' : `“${it.first[0]}”`
  return (
    <>
      <tr>
        <td className="cvp-num">{n}.</td>
        {'text' in it.first ? (
          <td colSpan={3}>
            {it.first.text}
            {section === 'others' && <HideBtn k={otherKey(it)} what={label} />}
          </td>
        ) : (
          <>
            <th><Label text={it.first[0]} /></th>
            <td className="cvp-colon">:</td>
            <td>
              {it.first[1]}
              {section === 'others' && <HideBtn k={otherKey(it)} what={label} />}
              {section === 'references' && <HideBtn k={lineKey(section, it.first[0])} what={`“${it.first[0]}”`} />}
            </td>
          </>
        )}
      </tr>
      {it.sub.map(([l, v], k) => (
        <tr key={k}>
          <td />
          <th><Label text={l} /></th>
          <td className="cvp-colon">:</td>
          <td>
            {v}
            {section && <HideBtn k={lineKey(section, l)} what={`“${l}”`} />}
          </td>
        </tr>
      ))}
      {!last && <tr className="cvp-gap"><td colSpan={4} /></tr>}
    </>
  )
}

export default function CvPreview({ cv, photo, onHide }: { cv: CvModel; photo?: string; onHide?: (key: string) => void }) {
  return (
    <HideCtx.Provider value={onHide}>
    <article className="cvp" aria-label="CV preview">
      <header className="cvp-header">
        <img src={logo} alt="People360 Healthcare Recruitment" className="cvp-logo" />
        <img src={sme} alt="" className="cvp-sme" />
      </header>
      <h2 className="cvp-title">CURRICULUM VITAE</h2>
      <div className="cvp-top">
        <Lines lines={cv.head} section="head" />
        <img src={photo || camera} alt={photo ? 'Candidate photo' : 'Photo box'} className={photo ? 'cvp-photo' : 'cvp-camera'} />
      </div>
      {cv.personal.length > 0 && <><Heading text="PERSONAL DETAILS" /><Lines lines={cv.personal} section="personal" /></>}
      {cv.passport.length > 0 && <><Heading text="PASSPORT DETAILS" section="passport" /><Lines lines={cv.passport} section="passport" /></>}
      <Heading text="EDUCATIONAL DETAILS" />
      {cv.education.map((e, i) => <div className="cvp-block" key={i}><Lines lines={e} section="education" /></div>)}
      {cv.registration.length > 0 && <><Heading text="REGISTRATION DETAILS" /><Lines lines={cv.registration} section="registration" /></>}
      <Heading text="EXPERIENCE SUMMARY" />
      {cv.jobs.map((j, i) => (
        <div className="cvp-block cvp-job" key={i}>
          <Lines lines={j.lines} section="job" />
          <Lines lines={[['Duties and Responsibilities', '']]} />
          <ul>{(j.duties.length ? j.duties : ['']).map((d, k) => <li key={k}>{d}</li>)}</ul>
        </div>
      ))}
      {cv.others.length > 0 && <><Heading text="OTHERS" section="others" /><Numbered items={cv.others} section="others" /></>}
      {cv.covid.length > 0 && <><Heading text="Covid Vaccination Records" section="covid" className="cvp-plain" />
      {cv.covid.map((d, i) => <div className="cvp-block" key={i}><Lines lines={d} section="covid" /></div>)}</>}
      {cv.references.length > 0 && <><Heading text="REFERENCES" section="references" />
      <Numbered items={cv.references.map((r) => ({ first: r[0], sub: r.slice(1) }))} section="references" /></>}
      <h3 className="cvp-decl">DECLARATION:</h3>
      <ul className="cvp-declaration">
        <li>I hereby declare that the information provided above is true, complete, and accurate to the best of my knowledge.</li>
        <li>
          I acknowledge and accept that any nondisclosure, misrepresentation, or false declaration of details mentioned in the resume (such as);
          <ul>
            <li>Personal details, height, weight, education, employment, tattoos, medical or surgical history, previous SNB examinations, or professional experience in Singapore — including any memos received or instances of medical negligence in home country or abroad;</li>
          </ul>
          shall constitute grounds for rejection of my application at any stage of the process, and may further result in disqualification or other actions as deemed appropriate by the agency or relevant employer.
        </li>
        <li>I further undertake to make full and timely disclosure of any such matters as required.</li>
        <li>I consent to the employer conducting reference checks or verification of the information provided, if deemed necessary.</li>
      </ul>
      <div className="cvp-sign">
        <span className="cvp-sign-line" />
        <table className="cvp-lines cvp-short">
          <tbody>{cv.signature.map(([l, v]) => <tr key={l}><th>{l}</th><td className="cvp-colon">:</td><td>{v}</td></tr>)}</tbody>
        </table>
      </div>
      <footer className="cvp-footer">
        <div className="cvp-applicant"><span />Applicant’s Signature</div>
        <img src={footerLogo} alt="" />
        <strong>Singapore:</strong>
        <p>PEOPLE360 SERVICES PTE LTD | Blk 69, Lobby 3, Oxley Bizhub, Ubi Road 1 #07-20/21 Singapore 408731| Email: info@people360.com.sg | Website: www.people360.com.sg | Telephone: +65 65474194</p>
        <small>Rev. Jan 2026</small>
      </footer>
    </article>
    </HideCtx.Provider>
  )
}
