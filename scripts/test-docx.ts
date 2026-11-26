// Fills the P360 nurse template for the fictional sample and checks the result keeps the template's structure.
// Run: npx tsx scripts/test-docx.ts [out.docx]
import { readFileSync, writeFileSync } from 'node:fs'
import JSZip from 'jszip'
import { toForm } from '../src/extraction/toForm.ts'
import { buildCv, cvFileName } from '../src/lib/cv.ts'
import { fillTemplate } from '../src/lib/docxFill.ts'
import { sitiAminah } from './fixtures.ts'

let failed = 0
const check = (name: string, ok: boolean, extra = '') => {
  if (!ok) failed++
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${extra}`)
}
const { form } = toForm(sitiAminah)
const name = cvFileName('SITI AMINAH BINTI AHMAD')
check('file name "CV_Full Name" in normal capitals', name === 'CV_Siti Aminah binti Ahmad.docx' && cvFileName('Siti Aminah binti Ahmad', 'pdf') === 'CV_Siti Aminah binti Ahmad.pdf', name)
const template = readFileSync(new URL('../public/P360_Nurse_CV_Template.docx', import.meta.url))
const cv = buildCv(form, new Date(2026, 10, 26))
const out = await fillTemplate(template, cv)
if (process.argv[2]) writeFileSync(process.argv[2], out)
const png = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==', 'base64')
const withPhoto = await fillTemplate(template, cv, { png, width: 3, height: 4 })
if (process.argv[3]) writeFileSync(process.argv[3], withPhoto)

const zipOf = async (buf: Uint8Array | Buffer) => JSZip.loadAsync(buf)
const read = async (buf: Uint8Array | Buffer, f = 'word/document.xml') => (await zipOf(buf)).file(f)!.async('string')
const tpl = await read(template)
const doc = await read(out)
const texts = (xml: string) => [...xml.matchAll(/<w:t[^>]*>([^<]*)<\/w:t>/g)].map((t) => t[1]).join('|')
const text = texts(doc)
const sections = ['CURRICULUM VITAE', 'PERSONAL DETAILS', 'PASSPORT DETAILS', 'EDUCATIONAL DETAILS', 'REGISTRATION DETAILS', 'EXPERIENCE SUMMARY', 'OTHERS', 'Covid Vaccination Records', 'REFERENCES', 'DECLARATION:']
const at = sections.map((s) => text.indexOf(s))
check('every template section, in the template order', at.every((x, i) => x >= 0 && (i === 0 || x > at[i - 1])), at.join(','))
check('header and footer kept as in the template', (await read(out, 'word/header2.xml')) === (await read(template, 'word/header2.xml')) && (await read(out, 'word/footer2.xml')) === (await read(template, 'word/footer2.xml')))
check('declaration text kept word for word', tpl.includes('I consent to the employer conducting reference checks') && doc.includes('I consent to the employer conducting reference checks'))
check('name, phone, email at the top (to be removed by hand if needed)', text.includes('Siti Aminah binti Ahmad') && text.includes('012-345 6789, 019-876 5432') && text.includes('siti.aminah@example.com'))
check('dates in the template style DD/MM/YYYY', text.includes('21/06/1993') && text.includes('02/03/2015') && text.includes('03/02/2020 – Present'))
check('partial dates printed as given, never padded', text.includes('05/2015 – 12/2018') && !text.includes('01/05/2015'))
check('height/weight units, BMI and course duration worked out', text.includes('158 cm') && text.includes('55 kg') && text.includes('22.0') && text.includes('36 Months'))
check('nursing board name as in the template', text.includes('Malaysian Nursing Board') && !text.includes('LJM'))
check('one block per job; notice period on the first, reason for leaving on the others', (text.match(/Name of recent Employer/g) ?? []).length === 3 && (text.match(/Notice Period/g) ?? []).length === 1 && (text.match(/Reason for Leaving/g) ?? []).length === 2)
check('nothing invented: no template sample answers left', !/Pfizer \||Lifetime|Can receive on last working day|00\/00\/0000|: Malaysian/.test(text.replace('Pfizer|', '')) && !text.includes(': No'))
check('two reference blocks', (text.match(/Complete Name/g) ?? []).length === 2)
check('declaration name filled, date left blank', /Name\|: \|Siti Aminah binti Ahmad/.test(text) && /Date\|: (\||$)/.test(text))
const colons = [...doc.matchAll(/<w:gridCol w:w="(\d+)"\/>/g)].map((m) => Number(m[1]))
check('colons in one straight column (all tables use the same colon position)', [...doc.matchAll(/<w:tblGrid>(.*?)<\/w:tblGrid>/g)].every((g) => {
  const w = [...g[1].matchAll(/w:w="(\d+)"/g)].map((m) => Number(m[1]))
  return (w.length === 3 && w[0] === 3402) || (w.length === 4 && w[0] + w[1] === 3402)
}) && colons.length > 0)
check('no camera icon replaced when there is no photo', doc.includes('Camera with solid fill'))
const pdoc = await read(withPhoto)
check('photo goes in the photo box', pdoc.includes('descr="Photo"') && !pdoc.includes('svgBlip') && (await (await zipOf(withPhoto)).file('word/media/image1.png')!.async('uint8array')).length === png.length)
const core = await read(out, 'docProps/core.xml')
check('document properties: P360 only', core.includes('People360') && !/Nicole|Daisy|Seh[a]t/i.test(core))
check('valid XML', !doc.includes('xmlns:w=""'))
if (failed) process.exit(1)
