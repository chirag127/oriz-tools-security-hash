import { beforeEach, expect, it, vi } from 'vitest'
import type { ReactElement, ReactNode } from 'react'
import type * as React from 'react'

// Shallow hook harness: exercise the actual user event handlers without a browser or provider.
const hooks = vi.hoisted(() => {
  const states = new Map<string, unknown[]>()
  let owner = 'main'
  let cursor = 0
  return {
    reset() { states.clear(); owner = 'main'; cursor = 0 },
    render(name = 'main') { owner = name; cursor = 0 },
    useState(initial: unknown) {
      let slots = states.get(owner)
      if (!slots) { slots = []; states.set(owner, slots) }
      const index = cursor++
      if (!(index in slots)) slots[index] = typeof initial === 'function' ? initial() : initial
      return [slots[index], (value: unknown) => {
        slots![index] = typeof value === 'function' ? value(slots![index]) : value
      }]
    },
    useRef(initial: unknown) { return this.useState({ current: initial })[0] },
  }
})
const transport = vi.hoisted(() => ({ chat: vi.fn(), create: vi.fn() }))
vi.mock('@chirag127/oriz-ai', () => ({ createAiClient: transport.create }))
vi.mock('react', async (original) => ({
  ...await original<typeof React>(),
  useState: hooks.useState,
  useRef: (initial: unknown) => hooks.useState({ current: initial })[0],
  useMemo: (factory: () => unknown) => factory(),
  useCallback: (callback: unknown) => callback,
  useEffect: () => {},
}))
vi.mock('@chirag127/oriz-shell/ui/alert', () => ({ Alert: 'Alert', AlertDescription: 'AlertDescription' }))
vi.mock('@chirag127/oriz-shell/ui/button', () => ({ Button: 'Button' }))
vi.mock('@chirag127/oriz-shell/ui/card', () => ({ Card: 'Card', CardContent: 'CardContent', CardAction: 'CardAction', CardHeader: 'CardHeader', CardTitle: 'CardTitle' }))
vi.mock('@chirag127/oriz-shell/ui/input', () => ({ Input: 'Input' }))
vi.mock('@chirag127/oriz-shell/ui/label', () => ({ Label: 'Label' }))
vi.mock('@chirag127/oriz-shell/ui/textarea', () => ({ Textarea: 'Textarea' }))
vi.mock('@chirag127/oriz-shell/ui/badge', () => ({ Badge: 'Badge' }))
vi.mock('@chirag127/oriz-shell/ui/native-select', () => ({ NativeSelect: 'NativeSelect', NativeSelectOption: 'NativeSelectOption' }))

type Element = ReactElement<Record<string, any>>
function elements(node: ReactNode): Element[] {
  if (Array.isArray(node)) return node.flatMap(elements)
  if (!node || typeof node !== 'object' || !('props' in node)) return []
  const element = node as Element
  return [element, ...elements(element.props.children)]
}
function control(tree: Element[], predicate: (element: Element) => boolean) {
  const element = tree.find(predicate)
  if (!element) throw new Error('Missing user control')
  return element.props
}
function button(tree: Element[], label: string) {
  return control(tree, e => e.type === 'Button' && e.props.children === label)
}
function text(node: ReactNode): string {
  if (Array.isArray(node)) return node.map(text).join('')
  if (node && typeof node === 'object' && 'props' in node) return text((node as Element).props.children)
  return typeof node === 'string' || typeof node === 'number' ? String(node) : ''
}
beforeEach(() => {
  hooks.reset()
  transport.chat.mockReset()
  transport.create.mockReset().mockReturnValue({ chat: transport.chat })
})

import { HashPanel } from '../src/components/HashPanel'
import { RandomPanel } from '../src/components/RandomPanel'
vi.mock('@chirag127/oriz-shell/ui/progress', () => ({ Progress: 'Progress' }))
vi.mock('@chirag127/oriz-shell/ui/separator', () => ({ Separator: 'Separator' }))
vi.mock('../src/lib/password', () => ({
  generatePassword: () => 'SYNTHETIC-secret-123!',
  estimateStrength: () => ({ bits: 96, score: 4, label: 'strong' }),
}))
function renderHash() { hooks.render(); return elements(HashPanel()) }
function renderRandom() { hooks.render(); return elements(RandomPanel()) }

it('asks only the fixed checksum question after the explicit action', async () => {
  renderHash()
  expect(transport.create).not.toHaveBeenCalled()
  transport.chat.mockReturnValue({ text: Promise.resolve('Choose SHA-256. Avoid SHA-1.') })
  await button(renderHash(), 'explain choice (AI)').onClick()
  expect(transport.chat.mock.calls[0][0].messages[1].content).toBe('In 3 short sentences, which of SHA-1, SHA-256, SHA-384, SHA-512 should I pick for a general integrity checksum today, and why avoid SHA-1?')
  expect(renderHash().some(e => text(e) === 'Choose SHA-256. Avoid SHA-1.')).toBe(true)
})

it('shows the offline checksum rule when the provider fails', async () => {
  transport.chat.mockImplementation(() => ({ text: Promise.reject(new Error('offline')) }))
  await button(renderHash(), 'explain choice (AI)').onClick()
  expect(renderHash().some(e => text(e).includes('Rule of thumb: SHA-256 for general use'))).toBe(true)
})

it('sends only password-pattern metadata, never the generated secret', async () => {
  renderRandom()
  expect(transport.create).not.toHaveBeenCalled()
  button(renderRandom(), 'generate password').onClick()
  expect(transport.create).not.toHaveBeenCalled()
  transport.chat.mockReturnValue({ text: Promise.resolve('A strong pattern; use unique passwords.') })
  await button(renderRandom(), 'assess (AI)').onClick()
  const request = transport.chat.mock.calls[0][0]
  expect(request.messages[1].content).toContain('length 21, sets: lower+upper+digits+symbols, ~96 bits entropy')
  expect(JSON.stringify(request)).not.toContain('SYNTHETIC-secret-123!')
  expect(renderRandom().some(e => text(e) === 'A strong pattern; use unique passwords.')).toBe(true)
})

it('retains the manual password guidance on provider failure', async () => {
  button(renderRandom(), 'generate password').onClick()
  transport.chat.mockImplementation(() => ({ text: Promise.reject(new Error('offline')) }))
  await button(renderRandom(), 'assess (AI)').onClick()
  expect(renderRandom().some(e => text(e).includes('Use a manager + unique per site.'))).toBe(true)
})
