import { useRef, useState } from 'react'
import { Alert, AlertDescription } from '@chirag127/oriz-ui/alert'
import { Button } from '@chirag127/oriz-ui/button'
import { Label } from '@chirag127/oriz-ui/label'
import { Textarea } from '@chirag127/oriz-ui/textarea'
import { ALGOS, type Encoding, hashBytes, encodeDigest } from '../lib/crypto'
import { textToBytes } from '../lib/codec'
import { Digest } from './Digest'
import { Field, Panel } from './Panel'
import { Seg } from './Seg'

const formatBytes = (n: number) => (n < 1024 ? n + ' B' : n < 1048576 ? (n / 1024).toFixed(1) + ' KB' : (n / 1048576).toFixed(1) + ' MB')

const encoders = ['hex', 'base64'] as const

export function HashPanel() {
  const [text, setText] = useState('')
  const [enc, setEnc] = useState<Encoding>('hex')
  const [digests, setDigests] = useState<Record<string, ArrayBuffer>>({})
  const [fileInfo, setFileInfo] = useState<string>('')
  const [over, setOver] = useState(false)
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')
  const [ai, setAi] = useState<{ state: 'idle' | 'think' | 'done'; text: string }>({ state: 'idle', text: '' })
  const inputRef = useRef<HTMLInputElement>(null)
  const requestRef = useRef(0)

  const onText = async (v: string) => {
    const request = ++requestRef.current
    setText(v)
    setErr('')
    setFileInfo('')
    setDigests({})
    setBusy(Boolean(v))
    if (!v) return
    try {
      const buf = textToBytes(v)
      const out: Record<string, ArrayBuffer> = {}
      for (const a of ALGOS) out[a.id] = await hashBytes(buf, a.id)
      if (request === requestRef.current) setDigests(out)
    } catch (e) {
      if (request === requestRef.current) setErr(e instanceof Error ? e.message : 'failed to hash text')
    } finally {
      if (request === requestRef.current) setBusy(false)
    }
  }

  const hashFile = async (file: File) => {
    const request = ++requestRef.current
    setErr('')
    setBusy(true)
    setText('')
    setFileInfo('')
    setDigests({})
    try {
      const buf = new Uint8Array(await file.arrayBuffer())
      const out: Record<string, ArrayBuffer> = {}
      for (const a of ALGOS) out[a.id] = await hashBytes(buf, a.id)
      if (request === requestRef.current) {
        setDigests(out)
        setFileInfo(`${file.name} · ${formatBytes(file.size)}`)
      }
    } catch (e) {
      if (request === requestRef.current) setErr(e instanceof Error ? e.message : 'failed to read file')
    } finally {
      if (request === requestRef.current) setBusy(false)
    }
  }

  const explain = async () => {
    setAi({ state: 'think', text: '' })
    try {
      // Keep the optional AI bundle off first paint; load only after the user's action.
      const { createAiClient } = await import('@chirag127/oriz-ai')
      const out = await createAiClient().chat({
        messages: [
          { role: 'system', content: 'You are a concise cryptography advisor. Plain text, no markdown headings.' },
          { role: 'user', content: 'In 3 short sentences, which of SHA-1, SHA-256, SHA-384, SHA-512 should I pick for a general integrity checksum today, and why avoid SHA-1?' },
        ],
      }).text
      setAi({ state: 'done', text: out })
    } catch {
      setAi({ state: 'done', text: 'AI unavailable right now. Rule of thumb: SHA-256 for general use; SHA-512/384 for speed on 64-bit; never SHA-1 for security (collisions are practical).' })
    }
  }

  return (
    <Panel id="hash-h" title="Hash · SHA-1 / 256 / 384 / 512">
      <Field>
        <Label htmlFor="hash-in">Message</Label>
        <Textarea id="hash-in" rows={3} className="font-mono" value={text} placeholder="Type text to hash, or drop a file below" onChange={(e) => onText(e.target.value)} />
      </Field>

      <Button
        type="button"
        variant="outline"
        className={`h-auto w-full border-dashed py-6 text-muted-foreground whitespace-normal${over ? ' bg-muted border-ring' : ''}`}
        onClick={() => inputRef.current?.click()}
        onDragOver={(e) => { e.preventDefault(); setOver(true) }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files[0]; if (f) hashFile(f) }}
      >
        {busy ? 'hashing…' : fileInfo || 'Drop a file or click to hash bytes (never uploaded)'}
      </Button>
      <input ref={inputRef} type="file" hidden onChange={(e) => { const f = e.target.files?.[0]; if (f) hashFile(f) }} />

      <div className="flex flex-wrap items-center justify-between gap-3">
        <Seg label="encoding" value={enc} options={encoders} onChange={setEnc} />
        <div className="space-y-2">
          <Button type="button" variant="outline" onClick={explain} aria-describedby="hash-ai-privacy">explain choice (AI)</Button>
          <p id="hash-ai-privacy" className="text-sm text-muted-foreground">Optional AI can send a generic SHA question to third-party providers, not your message or file. Providers may log requests and connection data.</p>
        </div>
      </div>

      {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}

      {ALGOS.map((a) => (
        <Digest key={a.id} label={a.label} value={digests[a.id] ? encodeDigest(digests[a.id], enc) : ''} />
      ))}

      {ai.state !== 'idle' && (
        <Alert role="status">
          <AlertDescription className="whitespace-pre-wrap">
            {ai.state === 'think' ? 'thinking…' : ai.text}
          </AlertDescription>
        </Alert>
      )}
    </Panel>
  )
}
