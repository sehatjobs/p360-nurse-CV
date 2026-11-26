import { saveAs } from 'file-saver'

interface DownloadsApi {
  save(req: { filename: string; data: Blob }): Promise<unknown>
}
type ClaudeHost = { use?: (name: string) => Promise<unknown> }

/**
 * Hands the CV to the recruiter. Inside a Claude-hosted preview link, browser downloads are blocked, so we ask the
 * host to save it instead; everywhere else (e.g. Netlify) it's a normal browser download.
 */
export async function saveFile(blob: Blob, filename: string): Promise<void> {
  const host = (window as unknown as { claude?: ClaudeHost }).claude
  if (host?.use) {
    const downloads = (await host.use('downloads').catch(() => null)) as DownloadsApi | null
    if (downloads) {
      await downloads.save({ filename, data: blob }).catch(() => undefined)
      return
    }
  }
  saveAs(blob, filename)
}
