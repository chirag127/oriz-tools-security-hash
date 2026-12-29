import { useState } from 'react'
import { Alert, AlertDescription } from '@chirag127/oriz-ui/alert'
import { Button } from '@chirag127/oriz-ui/button'
import { Input } from '@chirag127/oriz-ui/input'
import { Label } from '@chirag127/oriz-ui/label'
import { NativeSelect, NativeSelectOption } from '@chirag127/oriz-ui/native-select'
import { Textarea } from '@chirag127/oriz-ui/textarea'
import { ALGOS, type Algo, type Encoding, hmac } from '../lib/crypto'
import { textToBytes, hexToBytes, base64ToBytes } from '../lib/codec'
import { Digest } from './Digest'
import { Field, Panel } from './Panel'
import { Seg } from './Seg'

type KeyFmt = 'text' | 'hex' | 'base64'
const KEY_FMTS = ['text', 'hex', 'base64'] as const
const ENCODINGS = ['hex', 'base64'] as const

function keyBytes(v: string, fmt: KeyFmt): Uint8Array {
  if (fmt === 'hex') return hexToBytes(v)
  if (fmt === 'base64') return base64ToBytes(v)
  return textToBytes(v)
}

export function HmacPanel() {
  const [msg, setMsg] = useState('')
  const [key, setKey] = useState('')
  const [keyFmt, setKeyFmt] = useState<KeyFmt>('text')
  const [algo, setAlgo] = useState<Algo>('SHA-256')
  const [enc, setEnc] = useState<Encoding>('hex')
  const [out, setOut] = useState('')
  const [err, setErr] = useState('')

  const run = async () => {
    setErr('')
    setOut('')
    try {
      const sig = await hmac(textToBytes(msg), keyBytes(key, keyFmt), algo, enc)
      setOut(sig)
    } catch (e) {
      setErr(e instanceof Error ? e.message : 'HMAC failed')
    }
  }

  return (
    <Panel id="hmac-h" title="HMAC">
      <Field>
        <Label htmlFor="hmac-msg">Message</Label>
        <Textarea id="hmac-msg" rows={3} className="font-mono" value={msg} onChange={(e) => setMsg(e.target.value)} />
      </Field>
      <Field>
        <Label htmlFor="hmac-key">Secret key</Label>
        <Input id="hmac-key" type="text" value={key} onChange={(e) => setKey(e.target.value)} />
      </Field>
      <div className="flex flex-wrap items-center gap-3">
        <span className="text-sm text-muted-foreground">key as</span>
        <Seg label="key format" value={keyFmt} options={KEY_FMTS} onChange={setKeyFmt} />
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <Label htmlFor="hmac-algo">algo</Label>
          <NativeSelect id="hmac-algo" value={algo} onChange={(e) => setAlgo(e.target.value as Algo)}>
            {ALGOS.map((a) => <NativeSelectOption key={a.id} value={a.id}>{a.label}</NativeSelectOption>)}
          </NativeSelect>
        </div>
        <Seg label="encoding" value={enc} options={ENCODINGS} onChange={setEnc} />
      </div>
      <div>
        <Button type="button" onClick={run} disabled={!key}>compute HMAC</Button>
      </div>
      {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}
      <Digest label={`HMAC-${algo}`} value={out} />
    </Panel>
  )
}
