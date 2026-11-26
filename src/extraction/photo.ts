// Finds the candidate's own photo in the uploaded CV, so it can go into the template's photo box.
// PDFs and pictures: the AI says where the photo is on the page, and we cut that part out here in the browser.
// Word files: the largest upright picture inside the file (logos are usually wide, photos upright).
// Nothing is guessed: no photo found = the template's empty photo box. The recruiter can change or remove it.
import JSZip from 'jszip'
import type { PhotoBox } from './toForm'

const MAX_SIDE = 400

function toPng(source: CanvasImageSource, sx: number, sy: number, sw: number, sh: number): string {
  const scale = Math.min(1, MAX_SIDE / Math.max(sw, sh))
  const c = document.createElement('canvas')
  c.width = Math.max(1, Math.round(sw * scale))
  c.height = Math.max(1, Math.round(sh * scale))
  c.getContext('2d')!.drawImage(source, sx, sy, sw, sh, 0, 0, c.width, c.height)
  return c.toDataURL('image/png')
}

/** Cuts the box out of a page image, with a little margin in case the AI's box is slightly tight. */
function crop(source: CanvasImageSource, width: number, height: number, box: PhotoBox): string {
  const pad = 0.01
  const x = Math.max(0, (box.left - pad) * width)
  const y = Math.max(0, (box.top - pad) * height)
  const w = Math.min(width - x, (box.width + 2 * pad) * width)
  const h = Math.min(height - y, (box.height + 2 * pad) * height)
  return toPng(source, x, y, w, h)
}

async function fromPdf(file: Blob, box: PhotoBox): Promise<string> {
  const pdfjs = await import('pdfjs-dist')
  pdfjs.GlobalWorkerOptions.workerSrc = (await import('pdfjs-dist/build/pdf.worker.min.mjs?url')).default
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) })
  const pdf = await task.promise
  try {
    const page = await pdf.getPage(Math.min(box.page, pdf.numPages))
    const viewport = page.getViewport({ scale: 3 })
    const canvas = document.createElement('canvas')
    canvas.width = Math.ceil(viewport.width)
    canvas.height = Math.ceil(viewport.height)
    await page.render({ canvas, canvasContext: canvas.getContext('2d')!, viewport }).promise
    return crop(canvas, canvas.width, canvas.height, box)
  } finally {
    void task.destroy()
  }
}

async function fromImage(file: Blob, box: PhotoBox): Promise<string> {
  const bmp = await createImageBitmap(file, { imageOrientation: 'from-image' })
  try {
    return crop(bmp, bmp.width, bmp.height, box)
  } finally {
    bmp.close()
  }
}

async function fromDocx(file: Blob): Promise<string> {
  const zip = await JSZip.loadAsync(await file.arrayBuffer())
  let best: { bmp: ImageBitmap; area: number } | null = null
  for (const f of Object.values(zip.files).filter((x) => /^word\/media\/.+\.(png|jpe?g)$/i.test(x.name))) {
    const bmp = await createImageBitmap(new Blob([await f.async('arraybuffer')])).catch(() => null)
    if (!bmp) continue
    const upright = bmp.height >= bmp.width * 1.05 && bmp.height <= bmp.width * 1.8 && bmp.width >= 80
    if (upright && (!best || bmp.width * bmp.height > best.area)) {
      best?.bmp.close()
      best = { bmp, area: bmp.width * bmp.height }
    } else bmp.close()
  }
  if (!best) return ''
  const out = toPng(best.bmp, 0, 0, best.bmp.width, best.bmp.height)
  best.bmp.close()
  return out
}

/** The candidate's photo as a PNG data URL, or '' when there is none (or it couldn't be read). */
export async function findPhoto(file: File, box: PhotoBox | null): Promise<string> {
  try {
    const name = file.name.toLowerCase()
    if (name.endsWith('.docx') || file.type.includes('wordprocessingml')) return await fromDocx(file)
    if (!box) return ''
    if (name.endsWith('.pdf') || file.type === 'application/pdf') return await fromPdf(file, box)
    if (file.type.startsWith('image/') || /\.(jpe?g|png|webp)$/.test(name)) return await fromImage(file, box)
  } catch (err) {
    console.warn('Photo not taken from the CV', err)
  }
  return ''
}
