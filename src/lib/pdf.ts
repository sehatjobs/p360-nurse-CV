// Browser side of the PDF download: loads pdfmake, the fonts and the template's images, and returns a PDF blob.
// Loaded only when someone clicks "Download PDF", so the app stays quick to open.
import cameraUrl from '../assets/camera.png'
import footerLogoUrl from '../assets/p360-footer-logo.png'
import logoUrl from '../assets/p360-logo.jpg'
import smeUrl from '../assets/sme500.png'
import type { CvModel } from './cv'
import { pdfDefinition } from './pdfDoc'
import { blobToBase64 } from './webhook'

async function fetchBase64(url: string): Promise<string> {
  const res = await fetch(url)
  if (!res.ok) throw new Error(`Couldn't load ${url}`)
  return blobToBase64(await res.blob())
}

export const PDF_FONTS = {
  Arial: { normal: 'Arial.ttf', bold: 'Arial-Bold.ttf', italics: 'Arial-Italic.ttf', bolditalics: 'Arial-BoldItalic.ttf' },
}

export async function buildPdfBlob(cv: CvModel, photo?: string): Promise<Blob> {
  const [{ default: pdfMake }, regular, bold, italic, boldItalic, logo, sme, footerLogo, camera] = await Promise.all([
    import('pdfmake/build/pdfmake'),
    fetchBase64('/fonts/LiberationSans-Regular.ttf'),
    fetchBase64('/fonts/LiberationSans-Bold.ttf'),
    fetchBase64('/fonts/Arimo-Italic.ttf'),
    fetchBase64('/fonts/Arimo-BoldItalic.ttf'),
    fetchBase64(logoUrl),
    fetchBase64(smeUrl),
    fetchBase64(footerLogoUrl),
    fetchBase64(cameraUrl),
  ])
  pdfMake.vfs = { 'Arial.ttf': regular, 'Arial-Bold.ttf': bold, 'Arial-Italic.ttf': italic, 'Arial-BoldItalic.ttf': boldItalic }
  pdfMake.fonts = PDF_FONTS
  let pic: { dataUrl: string; width: number; height: number } | undefined
  if (photo) {
    const img = new Image()
    img.src = photo
    await img.decode()
    pic = { dataUrl: photo, width: img.naturalWidth, height: img.naturalHeight }
  }
  const def = pdfDefinition(
    cv,
    { logo: `data:image/jpeg;base64,${logo}`, sme: `data:image/png;base64,${sme}`, footerLogo: `data:image/png;base64,${footerLogo}`, camera: `data:image/png;base64,${camera}` },
    pic,
  )
  return new Promise((resolve) => pdfMake.createPdf(def).getBlob((b: Blob) => resolve(b)))
}
