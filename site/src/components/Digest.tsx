import { useState } from 'react'
import { Badge } from '@chirag127/oriz-ui/badge'
import { Button } from '@chirag127/oriz-ui/button'
import { Card, CardContent } from '@chirag127/oriz-ui/card'

export function Digest({ label, value }: { label: string; value: string }) {
  const [copied, setCopied] = useState(false)
  if (!value) return null
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value)
      setCopied(true)
      setTimeout(() => setCopied(false), 1200)
    } catch {
      /* clipboard blocked; user can select manually */
    }
  }
  return (
    <Card size="sm" className="mt-4 bg-muted">
      <CardContent>
        <div className="flex items-center justify-between gap-2">
          <Badge variant="secondary">{label}</Badge>
          <Button type="button" variant="outline" size="xs" onClick={copy}>
            {copied ? 'copied' : 'copy'}
          </Button>
        </div>
        <code className="block break-all text-sm leading-6">{value}</code>
      </CardContent>
    </Card>
  )
}
