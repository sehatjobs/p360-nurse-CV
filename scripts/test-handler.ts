// Local check of the edge function's plumbing against a fake Claude server. Run: node scripts/test-handler.ts
import { createServer } from 'node:http'
import { handle } from '../netlify/lib/handler.ts'

const fakeResult = { about: { fullName: 'Test Person' }, notes: ['fake'] }
let lastBody: any = null
let mode: 'ok' | 'refusal' | '401' = 'ok'
const server = createServer(async (req, res) => {
  let raw = ''
  for await (const c of req) raw += c
  lastBody = JSON.parse(raw)
  if (mode === '401') {
    res.writeHead(401, { 'content-type': 'application/json' })
    return res.end(JSON.stringify({ type: 'error', error: { type: 'authentication_error', message: 'invalid x-api-key' } }))
  }
  res.writeHead(200, { 'content-type': 'text/event-stream' })
  const ev = (type: string, data: unknown) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...(data as object) })}\n\n`)
  const text = '```json\n' + JSON.stringify(fakeResult) + '\n```'
  ev('message_start', { message: { id: 'm1', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, usage: { input_tokens: 10, output_tokens: 0 } } })
  ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } })
  for (let i = 0; i < text.length; i += 7) {
    ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: text.slice(i, i + 7) } })
    await new Promise((r) => setTimeout(r, 5))
  }
  ev('content_block_stop', { index: 0 })
  ev('message_delta', { delta: { stop_reason: mode === 'refusal' ? 'refusal' : 'end_turn' }, usage: { output_tokens: 50 } })
  ev('message_stop', {})
  res.end()
})
await new Promise<void>((r) => server.listen(0, r))
const port = (server.address() as any).port
const vars: Record<string, string> = { P360_PASSCODE: 'letmein', ANTHROPIC_API_KEY: 'sk-test', ANTHROPIC_BASE_URL: `http://127.0.0.1:${port}` }
const env = { get: (k: string) => vars[k] }
const call = (pass: string, body: unknown) =>
  handle(new Request('http://x/api/extract', { method: 'POST', headers: { 'x-p360-passcode': pass }, body: JSON.stringify(body) }), env)

const check = (name: string, ok: boolean, extra = '') => console.log(`${ok ? 'PASS' : 'FAIL'}  ${name} ${extra}`)
let r = await call('wrong', { action: 'check' }); check('wrong passcode -> 401', r.status === 401)
r = await call('letmein', { action: 'check' }); check('right passcode -> 200', r.status === 200)
r = await call('letmein', { action: 'extract', file: { kind: 'exe', data: 'x' } }); check('bad kind -> 400', r.status === 400)
r = await call('letmein', { action: 'extract', file: { kind: 'text', data: 'x'.repeat(14_000_001) } }); check('too big -> 413', r.status === 413)
r = await call('letmein', { action: 'extract', file: { kind: 'text', name: 'cv.txt', data: 'Dr Test Person, Medical Officer' } })
let out = await r.text(); let lines = out.trim().split('\n').map((l) => JSON.parse(l))
check('stream ends with result', lines.at(-1).t === 'result' && lines.at(-1).data.about.fullName === 'Test Person', `(${lines.length} lines)`)
check('model + fallbacks; no strict format (P360 form is too big for it), schema in the prompt instead', lastBody.model === 'claude-opus-5-5' && !lastBody.output_config.format && String(lastBody.system).includes('"registration"') && lastBody.fallbacks === 'default')
check('JSON read even inside a code fence', lines.at(-1).t === 'result')
check('text sent as document block', lastBody.messages[0].content[0].type === 'document' && lastBody.messages[0].content[0].source.type === 'text')
mode = 'refusal'; r = await call('letmein', { action: 'extract', file: { kind: 'pdf', data: 'JVBERi0=' } })
lines = (await r.text()).trim().split('\n').map((l) => JSON.parse(l)); check('refusal -> friendly error', lines.at(-1).t === 'error', lines.at(-1).message)
mode = '401'; r = await call('letmein', { action: 'extract', file: { kind: 'image', mediaType: 'image/jpeg', data: 'abc' } })
lines = (await r.text()).trim().split('\n').map((l) => JSON.parse(l)); check('bad API key -> friendly error', lines.at(-1).t === 'error', lines.at(-1).message)
vars.P360_PASSCODE = ''; r = await call('', { action: 'check' }); check('no passcode configured -> 500', r.status === 500)
server.close()
