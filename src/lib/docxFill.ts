// Builds the Word CV from the real P360 nurse template (public/P360_Nurse_CV_Template.docx). The template's header
// (logos), footer (address, "Applicant's Signature"), fonts, styles, title, photo box and declaration are kept as
// they are. The detail sections are written fresh in the template's order and wording, as borderless tables, so
// every colon sits in one straight column and long values wrap neatly under themselves.
import { DOMParser, XMLSerializer, type Document, type Element, type Node } from '@xmldom/xmldom'
import JSZip from 'jszip'
import { splitOrdinal, type CvModel, type Line } from './cv'

const W = 'http://schemas.openxmlformats.org/wordprocessingml/2006/main'

/** Layout in twips (1/20 pt). Page text width = 11906 − 852 − 1180 (the template's page and margins). */
export const LAYOUT = {
  textWidth: 9874,
  /** Every colon starts here, measured from the left margin (6 cm). */
  colon: 3402,
  colonWidth: 227,
  /** Numbered points (OTHERS, REFERENCES): number at 360, text at 720, as in the template's list style. */
  numberWidth: 720,
}

const FONT = '<w:rFonts w:ascii="Arial" w:eastAsia="Arial" w:hAnsi="Arial" w:cs="Arial"/>'
const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')

interface RunOpts {
  bold?: boolean
  sup?: boolean
}

function run(text: string, o: RunOpts = {}): string {
  if (!text) return ''
  const rpr = `<w:rPr>${FONT}${o.bold ? '<w:b/><w:bCs/>' : ''}${o.sup ? '<w:vertAlign w:val="superscript"/>' : ''}</w:rPr>`
  const parts = text.split('\n').map((t) => `<w:t xml:space="preserve">${esc(t)}</w:t>`)
  return `<w:r>${rpr}${parts.join('<w:br/>')}</w:r>`
}

/** A label, with "1st" style ordinals raised as in the template. */
function labelRuns(label: string): string {
  const o = splitOrdinal(label)
  return o ? run(o[0]) + run(o[1], { sup: true }) + run(o[2]) : run(label)
}

function para(runs: string, ppr = '<w:jc w:val="both"/>'): string {
  return `<w:p><w:pPr>${ppr}<w:rPr>${FONT}</w:rPr></w:pPr>${runs}</w:p>`
}

const empty = () => para('')
/** A section title, kept on the same page as what follows it. */
const heading = (text: string) => para(run(text, { bold: true }), KEEP) + para('', KEEP)
const KEEP = '<w:keepNext/><w:jc w:val="both"/>'

const NO_BORDERS = ['top', 'left', 'bottom', 'right', 'insideH', 'insideV'].map((b) => `<w:${b} w:val="nil"/>`).join('')

function cell(width: number, content: string, span = 1): string {
  return `<w:tc><w:tcPr><w:tcW w:w="${width}" w:type="dxa"/>${span > 1 ? `<w:gridSpan w:val="${span}"/>` : ''}</w:tcPr>${content}</w:tc>`
}
const cellPara = (runs: string, ind = 0) => para(runs, `${ind ? `<w:ind w:left="${ind}"/>` : ''}<w:jc w:val="left"/>`)

function table(widths: number[], rows: string[]): string {
  const total = widths.reduce((a, b) => a + b, 0)
  return (
    `<w:tbl><w:tblPr><w:tblW w:w="${total}" w:type="dxa"/><w:tblInd w:w="0" w:type="dxa"/><w:tblBorders>${NO_BORDERS}</w:tblBorders>` +
    '<w:tblLayout w:type="fixed"/><w:tblCellMar><w:top w:w="0" w:type="dxa"/><w:left w:w="0" w:type="dxa"/><w:bottom w:w="0" w:type="dxa"/><w:right w:w="0" w:type="dxa"/></w:tblCellMar>' +
    `<w:tblLook w:val="0000"/></w:tblPr><w:tblGrid>${widths.map((w) => `<w:gridCol w:w="${w}"/>`).join('')}</w:tblGrid>` +
    // Each block stays on one page: every row but the last is kept with the next one.
    rows.map((r, i) => `<w:tr><w:trPr><w:cantSplit/></w:trPr>${i < rows.length - 1 ? r.replaceAll('<w:jc w:val="left"/>', '<w:keepNext/><w:jc w:val="left"/>') : r}</w:tr>`).join('') +
    '</w:tbl>'
  )
}

const valueWidth = LAYOUT.textWidth - LAYOUT.colon - LAYOUT.colonWidth
/** Label width inside a numbered list (the number column comes first). */
const numberedLabel = LAYOUT.colon - LAYOUT.numberWidth

function lineCells([label, value]: Line, labelWidth: number): string {
  return cell(labelWidth, cellPara(labelRuns(label))) + cell(LAYOUT.colonWidth, cellPara(run(':'))) + cell(valueWidth, cellPara(run(value)))
}

/** "Label : value" lines, colons in one column. */
export function linesTable(lines: Line[]): string {
  return table([LAYOUT.colon, LAYOUT.colonWidth, valueWidth], lines.map((l) => lineCells(l, LAYOUT.colon)))
}

/** A numbered point: "1." then lines (or a sentence) indented under it, colons in the same column as everywhere else. */
interface Numbered {
  first: Line | { text: string }
  sub: Line[]
}
function numberedTable(items: Numbered[]): string {
  const widths = [LAYOUT.numberWidth, numberedLabel, LAYOUT.colonWidth, valueWidth]
  const rows: string[] = []
  items.forEach((it, i) => {
    const num = cell(LAYOUT.numberWidth, cellPara(run(`${i + 1}.`), 360))
    if ('text' in it.first) rows.push(num + cell(widths[1] + widths[2] + widths[3], cellPara(run(it.first.text)), 3))
    else rows.push(num + lineCells(it.first, numberedLabel))
    for (const l of it.sub) rows.push(cell(LAYOUT.numberWidth, cellPara('')) + lineCells(l, numberedLabel))
    // A blank line between points, as in the template.
    if (i < items.length - 1) rows.push(cell(LAYOUT.textWidth, cellPara(''), 4))
  })
  return table(widths, rows)
}

/** Bullets in the template's own list style (ListParagraph, numbering 6). */
const bullet = (text: string) =>
  para(run(text), '<w:pStyle w:val="ListParagraph"/><w:numPr><w:ilvl w:val="0"/><w:numId w:val="6"/></w:numPr><w:jc w:val="both"/>')

/** Everything between the photo and the declaration, in the template's order. */
export function bodyXml(cv: CvModel): string {
  const out: string[] = []
  out.push(linesTable(cv.head), empty())
  if (cv.personal.length) out.push(heading('PERSONAL DETAILS'), linesTable(cv.personal), empty())
  if (cv.passport.length) out.push(heading('PASSPORT DETAILS'), linesTable(cv.passport), empty())
  out.push(heading('EDUCATIONAL DETAILS '))
  cv.education.forEach((e) => e.length && out.push(linesTable(e), empty()))
  out.push(empty())
  if (cv.registration.length) out.push(heading('REGISTRATION DETAILS '), linesTable(cv.registration), empty(), empty())
  out.push(heading('EXPERIENCE SUMMARY '))
  cv.jobs.forEach((j) => {
    out.push(linesTable([...j.lines, ['Duties and Responsibilities', '']]))
    for (const d of j.duties.length ? j.duties : ['']) out.push(bullet(d))
    out.push(empty(), empty())
  })
  if (cv.others.length) out.push(heading('OTHERS'), numberedTable(cv.others), empty(), empty())
  if (cv.covid.length) {
    out.push(heading('Covid Vaccination Records'))
    cv.covid.forEach((d) => out.push(linesTable(d), empty()))
    out.push(empty())
  }
  if (cv.references.length) {
    out.push(heading('REFERENCES '))
    out.push(numberedTable(cv.references.map((r) => ({ first: r[0], sub: r.slice(1) }))))
  }
  return out.join('')
}

export interface Photo {
  png: Uint8Array
  width: number
  height: number
}

const kids = (el: Node): Element[] => Array.from(el.childNodes as unknown as ArrayLike<Node>).filter((n): n is Element => n.nodeType === 1)
const textOf = (el: Element) =>
  Array.from(el.getElementsByTagNameNS(W, 't') as unknown as ArrayLike<Element>)
    .map((t) => t.textContent ?? '')
    .join('')
const hasDrawing = (el: Element) => el.getElementsByTagNameNS(W, 'drawing').length > 0

/** Replaces what follows the colon in a template line such as "Name<tab>: " or "Date<tab>: 00/00/0000". */
function setAfterColon(doc: Document, p: Element, value: string) {
  const runs = kids(p).filter((n) => n.localName === 'r')
  const colonAt = runs.findIndex((r) => textOf(r).includes(':'))
  if (colonAt < 0) return
  const colonRun = runs[colonAt]
  for (const t of Array.from(colonRun.getElementsByTagNameNS(W, 't') as unknown as ArrayLike<Element>)) {
    if (t.textContent?.includes(':')) t.textContent = ': '
  }
  for (const r of runs.slice(colonAt + 1)) p.removeChild(r)
  if (value) {
    const frag = new DOMParser().parseFromString(`<x xmlns:w="${W}">${run(value)}</x>`, 'text/xml')
    p.appendChild(doc.importNode(frag.documentElement!.firstChild!, true))
  }
}

export async function fillTemplate(template: ArrayBuffer | Uint8Array, cv: CvModel, photo?: Photo): Promise<Uint8Array> {
  const zip = await JSZip.loadAsync(template)
  const doc = new DOMParser().parseFromString(await zip.file('word/document.xml')!.async('string'), 'text/xml')
  const body = doc.getElementsByTagNameNS(W, 'body')[0] as Element
  const all = kids(body)
  const paras = all.filter((n) => n.localName === 'p')
  const title = paras.find((p) => textOf(p).trim() === 'CURRICULUM VITAE')
  const photoP = paras.find((p) => hasDrawing(p))
  const declaration = paras.find((p) => textOf(p).trim() === 'DECLARATION:')
  if (!title || !photoP || !declaration) throw new Error('The CV template has changed: title, photo or declaration not found.')

  // Photo: the template's camera box becomes the candidate's photo. With no photo the empty box stays.
  if (photo) {
    zip.file('word/media/image1.png', photo.png)
    const h = 914400 * 1.25
    const w = Math.round((h * photo.width) / photo.height)
    for (const el of Array.from(photoP.getElementsByTagName('*') as unknown as ArrayLike<Element>)) {
      if ((el.localName === 'extent' || el.localName === 'ext') && el.getAttribute('cx')) {
        el.setAttribute('cx', String(w))
        el.setAttribute('cy', String(Math.round(h)))
      }
      if (el.localName === 'docPr' || el.localName === 'cNvPr') el.setAttribute('descr', 'Photo')
      if (el.localName === 'anchor') el.setAttribute('behindDoc', '0')
    }
    // The camera icon also has an SVG copy; drop it so Word shows the photo.
    for (const ext of Array.from(photoP.getElementsByTagName('a:extLst') as unknown as ArrayLike<Element>)) ext.parentNode?.removeChild(ext)
  }

  // Remove the template's own detail lines (everything from after the photo up to the declaration).
  const start = all.indexOf(photoP)
  const end = all.indexOf(declaration)
  for (const n of all.slice(start + 1, end)) body.removeChild(n)
  const frag = new DOMParser().parseFromString(`<x xmlns:w="${W}">${bodyXml(cv)}</x>`, 'text/xml')
  for (const n of Array.from(frag.documentElement!.childNodes as unknown as ArrayLike<Node>)) body.insertBefore(doc.importNode(n, true), declaration)

  // Declaration: the candidate's name; the date stays blank for them to fill in when they sign.
  const after = kids(body).slice(kids(body).indexOf(declaration))
  const nameP = after.find((p) => p.localName === 'p' && /^Name\s*:/.test(textOf(p).trim()))
  const dateP = after.find((p) => p.localName === 'p' && /^Date\s*:/.test(textOf(p).trim()))
  if (nameP) setAfterColon(doc, nameP, cv.signature[0][1])
  if (dateP) setAfterColon(doc, dateP, cv.signature[1][1])

  zip.file('word/document.xml', new XMLSerializer().serializeToString(doc))
  zip.file('docProps/core.xml', coreXml(cv.name))
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
}

function coreXml(name: string): string {
  const now = new Date().toISOString().replace(/\.\d+Z$/, 'Z')
  return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>CV – ${esc(name)}</dc:title><dc:creator>People360</dc:creator><cp:lastModifiedBy>People360</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">${now}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${now}</dcterms:modified></cp:coreProperties>`
}

/** Browser: fetches the template and returns the filled CV as a Word file. */
export async function buildDocxBlob(cv: CvModel, photo?: Photo): Promise<Blob> {
  const res = await fetch('/P360_Nurse_CV_Template.docx')
  if (!res.ok) throw new Error('Could not load the CV template')
  const bytes = await fillTemplate(await res.arrayBuffer(), cv, photo)
  return new Blob([bytes as BlobPart], { type: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' })
}
