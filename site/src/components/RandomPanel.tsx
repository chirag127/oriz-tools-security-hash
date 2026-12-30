import { useState } from 'react'
import { Alert, AlertDescription } from '@chirag127/oriz-ui/alert'
import { Button } from '@chirag127/oriz-ui/button'
import { Card, CardContent } from '@chirag127/oriz-ui/card'
import { Input } from '@chirag127/oriz-ui/input'
import { Label } from '@chirag127/oriz-ui/label'
import { Progress } from '@chirag127/oriz-ui/progress'
import { Separator } from '@chirag127/oriz-ui/separator'
import { randomBytes, uuidV4 } from '../lib/crypto'
import { bytesToHex, bytesToBase64 } from '../lib/codec'
import { generatePassword, estimateStrength, type PasswordOpts } from '../lib/password'
import { Digest } from './Digest'
import { Field, Panel } from './Panel'

export function RandomPanel() {
  // random bytes
  const [n, setN] = useState(16)
  const [rndHex, setRndHex] = useState('')
  const [rndB64, setRndB64] = useState('')
  const genBytes = () => {
    const b = randomBytes(Math.max(1, Math.min(1024, n)))
    setRndHex(bytesToHex(b))
    setRndB64(bytesToBase64(b))
  }

  // uuid
  const [uuids, setUuids] = useState<string[]>([])
  const genUuids = () => setUuids(Array.from({ length: 5 }, () => uuidV4()))

  // password
  const [opts, setOpts] = useState<PasswordOpts>({ length: 20, lower: true, upper: true, digits: true, symbols: true, noAmbiguous: false })
  const [pw, setPw] = useState('')
  const [pwErr, setPwErr] = useState('')
  const genPw = () => {
    setPwErr('')
    try { setPw(generatePassword(opts)) } catch (e) { setPw(''); setPwErr(e instanceof Error ? e.message : 'error') }
  }
  const strength = pw ? estimateStrength(pw) : null

  const [ai, setAi] = useState<{ state: 'idle' | 'think' | 'done'; text: string }>({ state: 'idle', text: '' })
  const assess = async () => {
    if (!pw) return
    setAi({ state: 'think', text: '' })
    try {
      // Keep the optional AI bundle off first paint; load only after the user's action.
      const { createAiClient } = await import('@chirag127/oriz-ai')
      // Never send the real secret. Describe the PATTERN only.
      const pattern = `length ${pw.length}, sets: ${[opts.lower && 'lower', opts.upper && 'upper', opts.digits && 'digits', opts.symbols && 'symbols'].filter(Boolean).join('+')}, ~${estimateStrength(pw).bits} bits entropy`
      const out = await createAiClient().chat({
        messages: [
          { role: 'system', content: 'Concise security advisor. Never ask for the actual password.' },
          { role: 'user', content: `Assess this password PATTERN (the actual password is NOT shared): ${pattern}. Is it strong enough for a bank login vs a throwaway account? 2 sentences.` },
        ],
      }).text
      setAi({ state: 'done', text: out })
    } catch {
      setAi({ state: 'done', text: 'AI unavailable. Guide: ≥60 bits fine for most accounts, ≥90 bits for high-value (bank, email). Use a manager + unique per site.' })
    }
  }

  return (
    <Panel id="rnd-h" title="Random · bytes / UUID / password">
      <div className="grid gap-4 [grid-template-columns:repeat(auto-fit,minmax(min(100%,18rem),1fr))]">
        <div className="flex flex-col gap-3">
          <Field>
            <Label htmlFor="rnd-n">Random bytes ({n})</Label>
            <Input id="rnd-n" type="number" min={1} max={1024} value={n} onChange={(e) => setN(Number(e.target.value))} />
          </Field>
          <div><Button type="button" onClick={genBytes}>generate bytes</Button></div>
          <Digest label="hex" value={rndHex} />
          <Digest label="base64" value={rndB64} />
        </div>
        <div className="flex flex-col gap-3">
          <Field><Label>UUID v4</Label></Field>
          <div><Button type="button" onClick={genUuids}>generate 5 UUIDs</Button></div>
          {uuids.length > 0 && (
            <Card size="sm" className="bg-muted">
              <CardContent>
                <span className="text-xs font-semibold text-muted-foreground">uuid v4 ×5</span>
                {uuids.map((u) => <code key={u} className="block break-all text-sm">{u}</code>)}
              </CardContent>
            </Card>
          )}
        </div>
      </div>

      <Separator className="my-2" />

      <Field>
        <Label htmlFor="pw-len">Password length ({opts.length})</Label>
        <input id="pw-len" type="range" className="w-full accent-primary" min={4} max={64} value={opts.length} onChange={(e) => setOpts({ ...opts, length: Number(e.target.value) })} />
      </Field>
      <div className="flex flex-wrap gap-4">
        {(['lower', 'upper', 'digits', 'symbols'] as const).map((k) => (
          <Label key={k} className="cursor-pointer">
            <input type="checkbox" className="size-4 accent-primary" checked={opts[k]} onChange={(e) => setOpts({ ...opts, [k]: e.target.checked })} />{k}
          </Label>
        ))}
        <Label className="cursor-pointer">
          <input type="checkbox" className="size-4 accent-primary" checked={!!opts.noAmbiguous} onChange={(e) => setOpts({ ...opts, noAmbiguous: e.target.checked })} />no look-alikes
        </Label>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Button type="button" onClick={genPw}>generate password</Button>
        {pw && (
          <div className="space-y-2">
            <Button type="button" variant="outline" onClick={assess} aria-describedby="password-ai-privacy">assess (AI)</Button>
            <p id="password-ai-privacy" className="text-sm text-muted-foreground">Optional AI can send password length, selected character sets and estimated entropy to third-party providers, not the password itself. Providers may log requests and connection data.</p>
          </div>
        )}
      </div>
      {pwErr && <Alert variant="destructive"><AlertDescription>{pwErr}</AlertDescription></Alert>}
      {pw && (
        <>
          <Digest label="password" value={pw} />
          {strength && (
            <>
              <Progress
                value={((strength.score + 1) / 5) * 100}
                aria-label="password strength"
                className={strength.score <= 1 ? 'bg-destructive/20 [&>div]:bg-destructive' : undefined}
              />
              <p className="text-sm text-muted-foreground">{strength.label} · ~{strength.bits} bits entropy</p>
            </>
          )}
        </>
      )}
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
