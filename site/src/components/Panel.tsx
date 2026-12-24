import type { ReactNode } from 'react'
import { Card, CardContent, CardHeader, CardTitle } from '@chirag127/oriz-shell/ui/card'

export function Panel({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <Card role="region" aria-labelledby={id} className="min-w-0">
      <CardHeader>
        <CardTitle>
          <h2 id={id} className="scroll-mt-6 text-xl font-semibold text-balance break-words">{title}</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="min-w-0">{children}</CardContent>
    </Card>
  )
}

export function Field({ children }: { children: ReactNode }) {
  return <div className="flex min-w-0 flex-col gap-2">{children}</div>
}
