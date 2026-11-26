// A pretend Claude API for UI testing without a key: always answers with the Siti Aminah fixture, slowly.
// Run: npx tsx scripts/fake-claude.ts 8787   then start the app with ANTHROPIC_BASE_URL=http://127.0.0.1:8787
import { createServer } from 'node:http'
import { sitiAminah } from './fixtures.ts'
const port = Number(process.argv[2] ?? 8787)
createServer(async (req, res) => {
  for await (const _ of req) void _
  res.writeHead(200, { 'content-type': 'text/event-stream' })
  const ev = (type: string, data: object) => res.write(`event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`)
  const text = 'Here is the JSON:\n```json\n' + JSON.stringify(sitiAminah) + '\n```'
  ev('message_start', { message: { id: 'm', type: 'message', role: 'assistant', model: 'claude-opus-5-5', content: [], stop_reason: null, usage: { input_tokens: 1, output_tokens: 0 } } })
  ev('content_block_start', { index: 0, content_block: { type: 'text', text: '' } })
  for (let i = 0; i < text.length; i += 60) {
    ev('content_block_delta', { index: 0, delta: { type: 'text_delta', text: text.slice(i, i + 60) } })
    await new Promise((r) => setTimeout(r, 15))
  }
  ev('content_block_stop', { index: 0 })
  ev('message_delta', { delta: { stop_reason: 'end_turn' }, usage: { output_tokens: 900 } })
  ev('message_stop', {})
  res.end()
}).listen(port, () => console.log(`fake claude on ${port}`))
