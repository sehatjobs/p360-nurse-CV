// Draws the PDF version of the fictional sample with pdfmake (the same layout the browser uses) and checks it.
// Run: npx tsx scripts/test-pdf.ts [out.pdf]
import { execFileSync } from 'node:child_process'
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs'
import { createRequire } from 'node:module'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { toForm } from '../src/extraction/toForm.ts'
import { buildCv } from '../src/lib/cv.ts'
import { pdfDefinition } from '../src/lib/pdfDoc.ts'
import { sitiAminah } from './fixtures.ts'

const require = createRequire(import.meta.url)
const PdfPrinter = require('pdfmake')
const font = (f: string) => new URL(`../public/fonts/${f}`, import.meta.url).pathname
const printer = new PdfPrinter({ Arial: { normal: font('LiberationSans-Regular.ttf'), bold: font('LiberationSans-Bold.ttf'), italics: font('Arimo-Italic.ttf'), bolditalics: font('Arimo-BoldItalic.ttf') } })
const asset = (f: string, type: string) => `data:${type};base64,${readFileSync(new URL(`../src/assets/${f}`, import.meta.url)).toString('base64')}`
const images = { logo: asset('p360-logo.jpg', 'image/jpeg'), sme: asset('sme500.png', 'image/png'), footerLogo: asset('p360-footer-logo.png', 'image/png'), camera: asset('camera.png', 'image/png') }
const { form } = toForm(sitiAminah)
const doc = printer.createPdfKitDocument(pdfDefinition(buildCv(form, new Date(2026, 10, 26)), images))
const chunks: Buffer[] = []
doc.on('data', (c: Buffer) => chunks.push(c))
doc.on('end', () => {
  const pdf = Buffer.concat(chunks)
  const out = process.argv[2] || join(mkdtempSync(join(tmpdir(), 'cvpdf-')), 'cv.pdf')
  writeFileSync(out, pdf)
  let failed = 0
  const check = (name: string, ok: boolean, extra = '') => {
    if (!ok) failed++
    console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${extra}`)
  }
  check('PDF made', pdf.subarray(0, 5).toString() === '%PDF-', `(${Math.round(pdf.length / 1024)} KB)`)
  let text = ''
  try {
    text = execFileSync('pdftotext', ['-layout', out, '-']).toString()
  } catch {
    console.log('SKIP  text checks (pdftotext not installed)')
  }
  if (text) {
    const order = ['CURRICULUM VITAE', 'PERSONAL DETAILS', 'PASSPORT DETAILS', 'EDUCATIONAL DETAILS', 'REGISTRATION DETAILS', 'EXPERIENCE SUMMARY', 'OTHERS', 'Covid Vaccination Records', 'REFERENCES', 'DECLARATION:']
    const at = order.map((s) => text.indexOf(s))
    check('sections in the template order', at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1])))
    check('details and dates as in the Word file', text.includes('21/06/1993') && text.includes('03/02/2020 – Present') && text.includes('36 Months') && text.includes('Malaysian Nursing Board'))
    check('footer on every page', (text.match(/Applicant’s Signature/g) ?? []).length === (text.match(/\f/g) ?? []).length + (text.endsWith('\f') ? 0 : 1))
    check('declaration and signature kept together', /DECLARATION:[\s\S]*Name\s+:\s+Siti Aminah binti Ahmad/.test(text.split('\f').find((pg) => pg.includes('DECLARATION:')) ?? ''))
  }
  if (failed) process.exit(1)
})
doc.end()
