import { useState } from 'react'
import { Alert, AlertDescription } from '@chirag127/oriz-ui/alert'
import { Label } from '@chirag127/oriz-ui/label'
import { NativeSelect, NativeSelectOption } from '@chirag127/oriz-ui/native-select'
import { Textarea } from '@chirag127/oriz-ui/textarea'
import {
  textToBase64, base64ToText, bytesToHex, hexToBytes,
  textToBytes, bytesToText, bytesToBase64, base64ToBytes,
} from '../lib/codec'
import { Digest } from './Digest'
import { Field, Panel } from './Panel'

type Op = 'b64enc' | 'b64dec' | 'hexenc' | 'hexdec' | 'hex2b64' | 'b642hex'

const OPS: { id: Op; label: string }[] = [
  { id: 'b64enc', label: 'text → base64' },
  { id: 'b64dec', label: 'base64 → text' },
  { id: 'hexenc', label: 'text → hex' },
  { id: 'hexdec', label: 'hex → text' },
  { id: 'hex2b64', label: 'hex → base64' },
  { id: 'b642hex', label: 'base64 → hex' },
]

function convert(op: Op, input: string, urlSafe: boolean): string {
  switch (op) {
    case 'b64enc': return textToBase64(input, urlSafe)
    case 'b64dec': return base64ToText(input)
    case 'hexenc': return bytesToHex(textToBytes(input))
    case 'hexdec': return bytesToText(hexToBytes(input))
    case 'hex2b64': return bytesToBase64(hexToBytes(input), urlSafe)
    case 'b642hex': return bytesToHex(base64ToBytes(input))
  }
}

export function CodecPanel() {
  const [op, setOp] = useState<Op>('b64enc')
  const [input, setInput] = useState('')
  const [urlSafe, setUrlSafe] = useState(false)
  const [out, setOut] = useState('')
  const [err, setErr] = useState('')

  const run = (nextOp = op, nextInput = input, nextUrl = urlSafe) => {
    setErr('')
    if (!nextInput) return setOut('')
    try {
      setOut(convert(nextOp, nextInput, nextUrl))
    } catch (e) {
      setOut('')
      setErr(e instanceof Error ? e.message : 'conversion failed')
    }
  }

  const canUrl = op === 'b64enc' || op === 'hex2b64'

  return (
    <Panel id="codec-h" title="Base64 / Hex converter">
      <Field>
        <Label htmlFor="codec-op">Operation</Label>
        <NativeSelect id="codec-op" value={op} onChange={(e) => { const v = e.target.value as Op; setOp(v); run(v) }}>
          {OPS.map((o) => <NativeSelectOption key={o.id} value={o.id}>{o.label}</NativeSelectOption>)}
        </NativeSelect>
      </Field>
      <Field>
        <Label htmlFor="codec-in">Input</Label>
        <Textarea id="codec-in" rows={3} className="font-mono" value={input} onChange={(e) => { setInput(e.target.value); run(op, e.target.value) }} />
      </Field>
      {canUrl && (
        <Label className="cursor-pointer">
          <input type="checkbox" className="size-4 accent-primary" checked={urlSafe} onChange={(e) => { setUrlSafe(e.target.checked); run(op, input, e.target.checked) }} />
          URL-safe (no padding)
        </Label>
      )}
      {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}
      <Digest label="output" value={out} />
    </Panel>
  )
}
