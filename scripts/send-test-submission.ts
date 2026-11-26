// Sends one fictional CV to the Make webhook, exactly as the app does. Run:
//   npx tsx scripts/send-test-submission.ts https://hook.us2.make.com/xxxx [samples/1_Siti_Aminah_CV.pdf]
import { readFileSync } from 'node:fs'
import { basename } from 'node:path'
import { toForm } from '../src/extraction/toForm.ts'
import { buildCv, cvFileName } from '../src/lib/cv.ts'
import { fillTemplate } from '../src/lib/docxFill.ts'
import { findMissing } from '../src/lib/missing.ts'
import { buildSubmission } from '../src/lib/webhook.ts'
import { sitiAminah } from './fixtures.ts'

const [url, originalPath = 'samples/1_Siti_Aminah_CV.pdf'] = process.argv.slice(2)
if (!url) throw new Error('Pass the webhook URL')
const { form } = toForm(sitiAminah)
const cv = buildCv(form)
const fileName = cvFileName(form.personal.fullName)
const blob = new Blob([(await fillTemplate(readFileSync('public/P360_Nurse_CV_Template.docx'), cv)) as BlobPart])
const original = new File([readFileSync(originalPath)], basename(originalPath), { type: 'application/pdf' })
const { items, gaps } = findMissing(form)
const { body } = buildSubmission({ form, cv, fileName, blob, original, sourceFileName: original.name, convertedBy: 'TEST – Claude', fileHash: 'test-hash-p360', gaps, askItems: items })
const res = await fetch(url, { method: 'POST', body })
console.log(res.status, res.headers.get('access-control-allow-origin'), await res.text())
