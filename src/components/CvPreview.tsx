// A page-like preview of the Word file, in the P360 nurse template layout: same order, same labels, every colon in
// one straight column, the header logos and the footer on top and bottom.
import camera from '../assets/camera.png'
import footerLogo from '../assets/p360-footer-logo.png'
import logo from '../assets/p360-logo.jpg'
import sme from '../assets/sme500.png'
import { splitOrdinal, type CvModel, type CvOther, type Line } from '../lib/cv'

function Label({ text }: { text: string }) {
  const o = splitOrdinal(text)
  return o ? <>{o[0]}<sup>{o[1]}</sup>{o[2]}</> : <>{text}</>
}

function Lines({ lines }: { lines: Line[] }) {
  return (
    <table className="cvp-lines">
      <tbody>
        {lines.map(([l, v], i) => (
          <tr key={i}>
            <th><Label text={l} /></th>
            <td className="cvp-colon">:</td>
            <td>{v}</td>
          </tr>
        ))}
      </tbody>
    </table>
  )
}

function Numbered({ items }: { items: CvOther[] }) {
  return (
    <table className="cvp-lines cvp-numbered">
      <tbody>
        {items.map((it, i) => (
          <NumberedItem key={i} n={i + 1} it={it} last={i === items.length - 1} />
        ))}
      </tbody>
    </table>
  )
}

function NumberedItem({ n, it, last }: { n: number; it: CvOther; last: boolean }) {
  return (
    <>
      <tr>
        <td className="cvp-num">{n}.</td>
        {'text' in it.first ? (
          <td colSpan={3}>{it.first.text}</td>
        ) : (
          <>
            <th><Label text={it.first[0]} /></th>
            <td className="cvp-colon">:</td>
            <td>{it.first[1]}</td>
          </>
        )}
      </tr>
      {it.sub.map(([l, v], k) => (
        <tr key={k}>
          <td />
          <th><Label text={l} /></th>
          <td className="cvp-colon">:</td>
          <td>{v}</td>
        </tr>
      ))}
      {!last && <tr className="cvp-gap"><td colSpan={4} /></tr>}
    </>
  )
}

export default function CvPreview({ cv, photo }: { cv: CvModel; photo?: string }) {
  return (
    <article className="cvp" aria-label="CV preview">
      <header className="cvp-header">
        <img src={logo} alt="People360 Healthcare Recruitment" className="cvp-logo" />
        <img src={sme} alt="" className="cvp-sme" />
      </header>
      <h2 className="cvp-title">CURRICULUM VITAE</h2>
      <div className="cvp-top">
        <Lines lines={cv.head} />
        <img src={photo || camera} alt={photo ? 'Candidate photo' : 'Photo box'} className={photo ? 'cvp-photo' : 'cvp-camera'} />
      </div>
      <h3>PERSONAL DETAILS</h3>
      <Lines lines={cv.personal} />
      <h3>PASSPORT DETAILS</h3>
      <Lines lines={cv.passport} />
      <h3>EDUCATIONAL DETAILS</h3>
      {cv.education.map((e, i) => <div className="cvp-block" key={i}><Lines lines={e} /></div>)}
      <h3>REGISTRATION DETAILS</h3>
      <Lines lines={cv.registration} />
      <h3>EXPERIENCE SUMMARY</h3>
      {cv.jobs.map((j, i) => (
        <div className="cvp-block cvp-job" key={i}>
          <Lines lines={[...j.lines, ['Duties and Responsibilities', '']]} />
          <ul>{(j.duties.length ? j.duties : ['']).map((d, k) => <li key={k}>{d}</li>)}</ul>
        </div>
      ))}
      <h3>OTHERS</h3>
      <Numbered items={cv.others} />
      <h3 className="cvp-plain">Covid Vaccination Records</h3>
      {cv.covid.map((d, i) => <div className="cvp-block" key={i}><Lines lines={d} /></div>)}
      <h3>REFERENCES</h3>
      <Numbered items={cv.references.map((r) => ({ first: r[0], sub: r.slice(1) }))} />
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
  )
}
