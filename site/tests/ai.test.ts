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
vi.mock('@chirag127/oriz-ui/alert', () => ({ Alert: 'Alert', AlertDescription: 'AlertDescription' }))
vi.mock('@chirag127/oriz-ui/button', () => ({ Button: 'Button' }))
vi.mock('@chirag127/oriz-ui/card', () => ({ Card: 'Card', CardContent: 'CardContent', CardAction: 'CardAction', CardHeader: 'CardHeader', CardTitle: 'CardTitle' }))
vi.mock('@chirag127/oriz-ui/input', () => ({ Input: 'Input' }))
vi.mock('@chirag127/oriz-ui/label', () => ({ Label: 'Label' }))
vi.mock('@chirag127/oriz-ui/textarea', () => ({ Textarea: 'Textarea' }))
vi.mock('@chirag127/oriz-ui/badge', () => ({ Badge: 'Badge' }))
vi.mock('@chirag127/oriz-ui/native-select', () => ({ NativeSelect: 'NativeSelect', NativeSelectOption: 'NativeSelectOption' }))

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
vi.mock('@chirag127/oriz-ui/progress', () => ({ Progress: 'Progress' }))
vi.mock('@chirag127/oriz-ui/separator', () => ({ Separator: 'Separator' }))
vi.mock('../src/lib/password', () => ({
  generatePassword: () => 'SYNTHETIC-secret-123!',
  estimateStrength: () => ({ bits: 96, score: 4, label: 'strong' }),
}))
function renderHash() { hooks.render(); return elements(HashPanel()) }
function renderRandom() { hooks.render(); return elements(RandomPanel()) }

function privacyNotice(tree: Element[], label: string) {
  const action = button(tree, label)
  const container = tree.find(e => e.type === 'div' && (Array.isArray(e.props.children) ? e.props.children : [e.props.children]).some((child: ReactNode) => child && typeof child === 'object' && 'type' in child && child.type === 'Button' && 'props' in child && (child as Element).props.children === label))
  expect(container).toBeDefined()
  const notice = elements(container!.props.children).find(e => e.props.id === action['aria-describedby'])
  expect(notice).toBeDefined()
  return text(notice)
}

it('shows the disclosure beside each AI action before it is invoked', () => {
  const hash = renderHash()
  const hashNotice = privacyNotice(hash, 'explain choice (AI)')
  expect(hashNotice).toContain('generic SHA question')
  expect(hashNotice).toContain('not your message or file')
  expect(hashNotice).toContain('Providers may log requests and connection data')
  expect(renderRandom().some(e => e.type === 'Button' && e.props.children === 'assess (AI)')).toBe(false)
  button(renderRandom(), 'generate password').onClick()
  const passwordNotice = privacyNotice(renderRandom(), 'assess (AI)')
  expect(passwordNotice).toContain('password length, selected character sets and estimated entropy')
  expect(passwordNotice).toContain('not the password itself')
  expect(passwordNotice).toContain('Providers may log requests and connection data')
  expect(transport.create).not.toHaveBeenCalled()
})

it('asks only the fixed checksum question after the explicit action', async () => {
  const tree = renderHash()
  await control(tree, e => e.type === 'Textarea' && e.props.id === 'hash-in').onChange({ target: { value: 'private hash input' } })
  expect(transport.create).not.toHaveBeenCalled()
  transport.chat.mockReturnValue({ text: Promise.resolve('Choose SHA-256. Avoid SHA-1.') })
  await button(renderHash(), 'explain choice (AI)').onClick()
  expect(transport.create).toHaveBeenCalledWith()
  expect(transport.chat.mock.calls[0][0]).not.toHaveProperty('privacy')
  expect(transport.chat.mock.calls[0][0].messages[1].content).toBe('In 3 short sentences, which of SHA-1, SHA-256, SHA-384, SHA-512 should I pick for a general integrity checksum today, and why avoid SHA-1?')
  expect(JSON.stringify(transport.chat.mock.calls[0][0])).not.toContain('private hash input')
  expect(renderHash().some(e => text(e) === 'Choose SHA-256. Avoid SHA-1.')).toBe(true)
})

it('does not send a dropped file or its name when explaining hash choice', async () => {
  const tree = renderHash()
  const file = { name: 'private-file.txt', size: 14, arrayBuffer: async () => new TextEncoder().encode('private bytes').buffer }
  await control(tree, e => e.type === 'input' && e.props.type === 'file').onChange({ target: { files: [file] } })
  expect(transport.create).not.toHaveBeenCalled()
  transport.chat.mockReturnValue({ text: Promise.resolve('Choose SHA-256.') })
  await button(renderHash(), 'explain choice (AI)').onClick()
  const request = JSON.stringify(transport.chat.mock.calls[0][0])
  expect(request).not.toContain('private-file.txt')
  expect(request).not.toContain('private bytes')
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
  expect(transport.create).toHaveBeenCalledWith()
  const request = transport.chat.mock.calls[0][0]
  expect(request).not.toHaveProperty('privacy')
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
