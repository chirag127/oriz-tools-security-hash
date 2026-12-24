import { useEffect, useState } from 'react'
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@chirag127/oriz-shell/ui/tabs'
import { HashPanel } from './HashPanel'
import { HmacPanel } from './HmacPanel'
import { CodecPanel } from './CodecPanel'
import { RandomPanel } from './RandomPanel'

type Tab = 'hash' | 'hmac' | 'codec' | 'random'
const TABS: { id: Tab; label: string }[] = [
  { id: 'hash', label: 'HASH' },
  { id: 'hmac', label: 'HMAC' },
  { id: 'codec', label: 'BASE64/HEX' },
  { id: 'random', label: 'RANDOM' },
]

export default function Vault() {
  const [tab, setTab] = useState<Tab>('hash')
  useEffect(() => {
    const sync = () => {
      const h = location.hash.slice(1)
      if (TABS.some((t) => t.id === h)) setTab(h as Tab)
    }
    sync()
    addEventListener('hashchange', sync)
    return () => removeEventListener('hashchange', sync)
  }, [])
  return (
    <Tabs value={tab} onValueChange={(v) => setTab(v as Tab)} className="min-w-0 gap-4">
      <TabsList aria-label="tools" className="h-auto max-w-full flex-wrap justify-start">
        {TABS.map((t) => (
          <TabsTrigger key={t.id} value={t.id} className="min-h-11 px-4 py-2 motion-reduce:transition-none sm:min-h-9">
            {t.label}
          </TabsTrigger>
        ))}
      </TabsList>
      <TabsContent value="hash" className="min-w-0 rounded-xl focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"><HashPanel /></TabsContent>
      <TabsContent value="hmac" className="min-w-0 rounded-xl focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"><HmacPanel /></TabsContent>
      <TabsContent value="codec" className="min-w-0 rounded-xl focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"><CodecPanel /></TabsContent>
      <TabsContent value="random" className="min-w-0 rounded-xl focus-visible:outline-solid focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-ring"><RandomPanel /></TabsContent>
    </Tabs>
  )
}
