// Gets an uploaded CV ready for the AI, in the browser:
// - PDF and photos go as they are (Claude reads them directly); photos are shrunk to a sensible size first.
// - Word .docx is turned into text here with mammoth, so the file itself never leaves the browser except to Drive.
import { blobToBase64 } from '../lib/webhook'

export const MAX_BYTES = 10 * 1024 * 1024

export interface Prepared {
  kind: 'pdf' | 'image' | 'text'
  mediaType: string
  data: string
}

export class UploadError extends Error {}

const ext = (name: string) => (/\.([a-z0-9]+)$/i.exec(name)?.[1] ?? '').toLowerCase()

export function describeAccepted(): string {
  return 'PDF, Word (.docx), JPG or PNG, up to 10 MB'
}

export const ACCEPT = '.pdf,.docx,.jpg,.jpeg,.png,.webp,.txt,application/pdf,image/jpeg,image/png,image/webp,text/plain,application/vnd.openxmlformats-officedocument.wordprocessingml.document'

export async function prepareFile(file: File): Promise<Prepared> {
  if (file.size === 0) throw new UploadError('This file is empty.')
  if (file.size > MAX_BYTES) throw new UploadError(`This file is ${(file.size / 1024 / 1024).toFixed(1)} MB. The limit is 10 MB – please upload a smaller copy.`)
  const e = ext(file.name)
  const type = file.type

  if (e === 'pdf' || type === 'application/pdf') {
    const head = new TextDecoder().decode(await file.slice(0, 1024).arrayBuffer())
    if (!head.includes('%PDF')) throw new UploadError('This doesn’t look like a real PDF. Try saving it again as a PDF.')
    return { kind: 'pdf', mediaType: 'application/pdf', data: await blobToBase64(file) }
  }
  if (e === 'docx' || type.includes('wordprocessingml')) return { kind: 'text', mediaType: 'text/plain', data: await docxToText(file) }
  if (e === 'doc') throw new UploadError('Old Word files (.doc) can’t be read. Open it in Word and “Save as” .docx or PDF, then upload that.')
  if (['heic', 'heif'].includes(e)) throw new UploadError('iPhone HEIC photos can’t be read. Please send it as a JPG (or take a screenshot) and upload that.')
  if (['jpg', 'jpeg', 'png', 'webp'].includes(e) || type.startsWith('image/')) return { kind: 'image', mediaType: 'image/jpeg', data: await imageToJpeg(file) }
  if (e === 'txt' || type === 'text/plain') return textInput(await file.text())
  throw new UploadError(`“.${e || '?'}” files aren’t supported. Please upload a ${describeAccepted()}.`)
}

export function textInput(text: string): Prepared {
  const t = text.trim()
  if (t.length < 40) throw new UploadError('There isn’t enough text here to be a CV.')
  if (t.length > 200_000) throw new UploadError('This text is too long. Please paste just the CV.')
  return { kind: 'text', mediaType: 'text/plain', data: t }
}

async function docxToText(file: File): Promise<string> {
  const mammoth = await import('mammoth')
  let html: string
  try {
    html = (await mammoth.convertToHtml({ arrayBuffer: await file.arrayBuffer() })).value
  } catch {
    throw new UploadError('We couldn’t open this Word file. It may be damaged or password-protected. Try saving it as a PDF.')
  }
  // Keep the layout readable: one line per paragraph, table cells separated by " | ".
  const doc = new DOMParser().parseFromString(html, 'text/html')
  const lines: string[] = []
  const walk = (el: Element) => {
    for (const child of Array.from(el.children)) {
      const tag = child.tagName.toLowerCase()
      if (tag === 'table') {
        for (const row of Array.from(child.querySelectorAll('tr'))) {
          lines.push(Array.from(row.children).map((c) => (c.textContent ?? '').replace(/\s+/g, ' ').trim()).join(' | '))
        }
        lines.push('')
      } else if (tag === 'ul' || tag === 'ol') {
        for (const li of Array.from(child.children)) lines.push(`- ${(li.textContent ?? '').replace(/\s+/g, ' ').trim()}`)
      } else if (/^h[1-6]$/.test(tag)) {
        lines.push('', `## ${(child.textContent ?? '').trim()}`)
      } else if (tag === 'p') {
        lines.push((child.textContent ?? '').replace(/\s+/g, ' ').trim())
      } else {
        walk(child)
      }
    }
  }
  walk(doc.body)
  const text = lines.join('\n').replace(/\n{3,}/g, '\n\n').trim()
  if (text.length < 40) throw new UploadError('This Word file has almost no text in it. If the CV is a picture inside Word, save it as a PDF and upload that.')
  return text
}

/** Phone photos are often 4–12 MB; the AI only needs about 2400 px on the long side. */
async function imageToJpeg(file: File): Promise<string> {
  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file, { imageOrientation: 'from-image' })
  } catch {
    throw new UploadError('We couldn’t open this picture. Please upload a JPG or PNG.')
  }
  const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height))
  const w = Math.round(bitmap.width * scale)
  const h = Math.round(bitmap.height * scale)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#fff'
  ctx.fillRect(0, 0, w, h)
  ctx.drawImage(bitmap, 0, 0, w, h)
  bitmap.close()
  const blob = await new Promise<Blob | null>((res) => canvas.toBlob(res, 'image/jpeg', 0.88))
  if (!blob) throw new UploadError('We couldn’t open this picture. Please upload a JPG or PNG.')
  return blobToBase64(blob)
}
