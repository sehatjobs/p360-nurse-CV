// The PDF version of the P360 nurse CV. It is drawn from the same CvModel as the Word file and copies the template's
// look: PEOPLE360 logo top left and SME 500 badge top right, "CURRICULUM VITAE" title, photo box, bold section
// titles, "Label : value" lines with every colon in one straight column, the declaration, and the footer with the
// office address and the "Applicant's Signature" line on every page. Arial is drawn with its metric twin (Liberation
// Sans / Arimo), so line breaks match Word.
import type { Content, TableCell, TDocumentDefinitions } from 'pdfmake/interfaces'
import { splitOrdinal, type CvModel, type Line } from './cv'

/** Same geometry as the Word file (twips ÷ 20 = points). */
const PT = { left: 852 / 20, right: 1180 / 20, top: 1440 / 20, colon: 3402 / 20, colonWidth: 227 / 20, number: 720 / 20 }
const BLUE = '#366091'
const BLACK = '#000000'

export interface PdfImages {
  logo: string
  sme: string
  footerLogo: string
  camera: string
}

const tight = {
  hLineWidth: () => 0,
  vLineWidth: () => 0,
  paddingLeft: () => 0,
  paddingRight: () => 0,
  paddingTop: () => 0,
  paddingBottom: () => 0,
}

const blank = (): Content => ({ text: ' ' })
const heading = (text: string): Content => ({ text, bold: true, margin: [0, 0, 0, 11.5] })
/** A section title glued to its first block, so a title never sits alone at the bottom of a page. */
const withHeading = (text: string, first: Content): Content => ({ stack: [heading(text), first], unbreakable: true })

function label(text: string): TableCell {
  const o = splitOrdinal(text)
  return o ? { text: [o[0], { text: o[1], sup: true }, o[2]] } : { text }
}
const lineRow = ([l, v]: Line): TableCell[] => [label(l), { text: ':' }, { text: v }]

function linesTable(lines: Line[]): Content {
  return { table: { widths: [PT.colon, PT.colonWidth, '*'], body: lines.map(lineRow), dontBreakRows: true }, layout: tight, unbreakable: lines.length < 14 }
}

interface Numbered {
  first: Line | { text: string }
  sub: Line[]
}
function numberedTable(items: Numbered[]): Content[] {
  return items.map((it, i) => {
    const num: TableCell = { text: `${i + 1}.`, margin: [18, 0, 0, 0] }
    const first: TableCell[] = 'text' in it.first ? [num, { text: it.first.text, colSpan: 3 }, {}, {}] : [num, ...lineRow(it.first)]
    return {
      table: { widths: [PT.number, PT.colon - PT.number, PT.colonWidth, '*'], body: [first, ...it.sub.map((l) => [{ text: '' }, ...lineRow(l)])] },
      layout: tight,
      unbreakable: true,
      margin: [0, 0, 0, i < items.length - 1 ? 11.5 : 0],
    } as Content
  })
}

/** The template's "⮚" bullet (closest shape the PDF font has). */
const arrow = (): Content => ({ width: 18, text: '►', fontSize: 7, margin: [0, 1.5, 0, 0] }) as Content

const DECLARATION = {
  first: 'I hereby declare that the information provided above is true, complete, and accurate to the best of my knowledge. ',
  second: 'I acknowledge and accept that any nondisclosure, misrepresentation, or false declaration of details mentioned in the resume (such as); ',
  inner: 'Personal details, height, weight, education, employment, tattoos, medical or surgical history, previous SNB examinations, or professional experience in Singapore — including any memos received or instances of medical negligence in home country or abroad;',
  after: 'shall constitute grounds for rejection of my application at any stage of the process, and may further result in disqualification or other actions as deemed appropriate by the agency or relevant employer. ',
  third: 'I further undertake to make full and timely disclosure of any such matters as required.',
  fourth: 'I consent to the employer conducting reference checks or verification of the information provided, if deemed necessary.',
}

function declaration(cv: CvModel): Content {
  const style = { bold: true, italics: true, fontSize: 9, lineHeight: 1.45, alignment: 'justify' as const }
  const point = (text: string): Content => ({ columns: [arrow(), { text, ...style }], margin: [18, 0, 0, 6] })
  return { unbreakable: true, stack: [
    { text: 'DECLARATION:', bold: true, decoration: 'underline', margin: [0, 24, 0, 16] },
    point(DECLARATION.first),
    point(DECLARATION.second),
    { columns: [{ width: 18, text: '●', fontSize: 7, margin: [0, 2, 0, 0] }, { text: DECLARATION.inner, ...style }], margin: [36, 0, 0, 0] },
    { text: DECLARATION.after, ...style, margin: [36, 0, 0, 6] },
    point(DECLARATION.third),
    point(DECLARATION.fourth),
    { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 120, y2: 0, lineWidth: 2, lineColor: BLUE }], margin: [0, 52, 0, 4] },
    {
      table: { widths: [36, PT.colonWidth, '*'], body: cv.signature.map(([l, v]) => [{ text: l }, { text: ':' }, { text: v }]) },
      layout: tight,
    },
  ] }
}

export function pdfDefinition(source: CvModel, img: PdfImages, photo?: { dataUrl: string; width: number; height: number }): TDocumentDefinitions {
  // pdfmake writes into the lists it is given, so it gets its own copy (the on-screen preview uses the same CV).
  const cv = structuredClone(source)
  const photoBox: Content = photo
    ? { image: photo.dataUrl, fit: [90 * (photo.width / photo.height), 90], absolutePosition: { x: PT.left + 408, y: PT.top + 36 } }
    : { image: img.camera, width: 72, absolutePosition: { x: PT.left + 408, y: PT.top + 36 } }

  const content: Content[] = [
    { text: 'CURRICULUM VITAE', bold: true, decoration: 'underline', alignment: 'center' },
    blank(),
    photoBox,
    blank(),
    linesTable(cv.head),
    blank(),
  ]
  if (cv.personal.length) content.push(withHeading('PERSONAL DETAILS', linesTable(cv.personal)), blank())
  if (cv.passport.length) content.push(withHeading('PASSPORT DETAILS', linesTable(cv.passport)), blank())
  cv.education.forEach((e, i) => e.length && content.push(i ? linesTable(e) : withHeading('EDUCATIONAL DETAILS', linesTable(e)), blank()))
  content.push(blank())
  if (cv.registration.length) content.push(withHeading('REGISTRATION DETAILS', linesTable(cv.registration)), blank(), blank())
  cv.jobs.forEach((j, i) => {
    const block: Content = {
      stack: [
        linesTable([...j.lines, ['Duties and Responsibilities', '']]),
        { ul: j.duties.length ? j.duties : [' '], margin: [18, 0, 0, 0] },
      ],
      unbreakable: j.duties.length < 12,
    } as Content
    content.push(i ? block : withHeading('EXPERIENCE SUMMARY', block), blank(), blank())
  })
  if (cv.others.length) {
    const others = numberedTable(cv.others)
    content.push(withHeading('OTHERS', others[0]), ...others.slice(1), blank(), blank())
  }
  cv.covid.forEach((d, i) => content.push(i ? linesTable(d) : withHeading('Covid Vaccination Records', linesTable(d)), blank()))
  if (cv.covid.length) content.push(blank())
  if (cv.references.length) {
    const refs = numberedTable(cv.references.map((r) => ({ first: r[0], sub: r.slice(1) })))
    content.push(withHeading('REFERENCES', refs[0]), ...refs.slice(1))
  }
  content.push(declaration(cv))

  return {
    pageSize: 'A4',
    pageMargins: [PT.left, PT.top, PT.right, 96],
    header: {
      columns: [
        { image: img.logo, width: 147, margin: [PT.left - 27.6, 10, 0, 0] },
        { text: '' },
        { image: img.sme, width: 62, margin: [0, 10.5, 20, 0] },
      ],
    },
    footer: {
      stack: [
        {
          columns: [
            { text: '' },
            {
              width: 101,
              stack: [
                { canvas: [{ type: 'line', x1: 0, y1: 0, x2: 101, y2: 0, lineWidth: 2, lineColor: BLUE }] },
                { text: 'Applicant’s Signature', bold: true, color: BLUE, fontSize: 9, margin: [0, 3, 0, 0] },
              ],
            },
          ],
          margin: [0, 0, PT.right - 20, 4],
        },
        { image: img.footerLogo, width: 93, alignment: 'center' },
        { text: 'Singapore:', bold: true, fontSize: 7, alignment: 'center' },
        {
          text: 'PEOPLE360 SERVICES PTE LTD | Blk 69, Lobby 3, Oxley Bizhub, Ubi Road 1 #07-20/21 Singapore 408731| Email: info@people360.com.sg | Website: www.people360.com.sg | Telephone: +65 65474194',
          fontSize: 5.6,
          alignment: 'center',
          margin: [8, 1, 8, 0],
        },
        { text: 'Rev. Jan 2026', fontSize: 5, alignment: 'right', margin: [0, 4, PT.right - 20, 0] },
      ],
    },
    content,
    defaultStyle: { font: 'Arial', fontSize: 10, lineHeight: 1.1, color: BLACK },
    info: { title: `CV – ${cv.name}`, author: 'People360', creator: 'P360 CV Builder', producer: 'P360 CV Builder' },
  }
}
