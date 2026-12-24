import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { createRequire } from 'node:module'
import { createElement, act } from 'react'
import type { Root } from 'react-dom/client'
import { HashPanel } from '../src/components/HashPanel'
import { ALGOS } from '../src/lib/crypto'

// Reuse the collection's installed DOM harness; this does not install a dependency.
const { JSDOM } = createRequire(import.meta.url)('../../../../../../../userscripts/node_modules/jsdom')
let dom: { window: Window & typeof globalThis & { close: () => void } }
let root: Root
let host: HTMLDivElement
let pending: { resolve: (value: ArrayBuffer) => void; reject: (reason: Error) => void }[]
const tick = async () => { await Promise.resolve(); await Promise.resolve() }
const digest = new Uint8Array([0, 1, 254, 255]).buffer

beforeEach(async () => {
  dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'http://localhost/' })
  vi.stubGlobal('window', dom.window)
  vi.stubGlobal('document', dom.window.document)
  vi.stubGlobal('HTMLElement', dom.window.HTMLElement)
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  pending = []
  vi.spyOn(crypto.subtle, 'digest').mockImplementation(() => {
    const { promise, resolve, reject } = Promise.withResolvers<ArrayBuffer>()
    pending.push({ resolve, reject })
    return promise
  })
  host = document.createElement('div')
  document.body.appendChild(host)
  // Load the DOM renderer only after its browser environment exists.
  const { createRoot } = await import('react-dom/client')
  root = createRoot(host)
  await act(async () => root.render(createElement(HashPanel)))
})
afterEach(async () => {
  await act(async () => root?.unmount())
  vi.restoreAllMocks()
  vi.unstubAllGlobals()
  dom?.window.close()
})
async function type(value: string) {
  await act(async () => {
    const input = host.querySelector('textarea')!
    Object.getOwnPropertyDescriptor(dom.window.HTMLTextAreaElement.prototype, 'value')!.set!.call(input, value)
    input.dispatchEvent(new dom.window.Event('input', { bubbles: true }))
    input.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
  })
}
async function upload(name = 'tiny.txt') {
  await act(async () => {
    const input = host.querySelector('input[type=file]')!
    Object.defineProperty(input, 'files', { configurable: true, value: [new File(['abc'], name)] })
    input.dispatchEvent(new dom.window.Event('change', { bubbles: true }))
    await tick()
  })
}
async function resolveRequest() {
  for (const _ of ALGOS) {
    await act(async () => {
      const job = pending.shift()
      expect(job).toBeDefined()
      job!.resolve(digest)
      await tick()
    })
  }
}
async function encoding(label: string) {
  await act(async () => {
    Array.from(host.querySelectorAll('button')).find(b => b.textContent === label)!.click()
  })
}
const values = () => Array.from(host.querySelectorAll('code'), c => c.textContent)

describe('HashPanel input ownership', () => {
  it('re-encodes file digests hex -> base64 -> hex without hashing again', async () => {
    await upload()
    await resolveRequest()
    expect(values()).toEqual(ALGOS.map(() => '0001feff'))
    await encoding('base64')
    expect(values()).toEqual(ALGOS.map(() => 'AAH+/w=='))
    await encoding('hex')
    expect(values()).toEqual(ALGOS.map(() => '0001feff'))
    expect(crypto.subtle.digest).toHaveBeenCalledTimes(4)
  })
  it('does not restore digests after pending text is cleared', async () => {
    await type('old')
    expect(pending).toHaveLength(1)
    await type('')
    await resolveRequest()
    expect(values()).toEqual([])
  })
  it('does not let an older file replace newer text results', async () => {
    await upload('old.txt')
    const older = pending.shift()!
    await type('new')
    await resolveRequest()
    const current = values()
    await act(async () => { older.resolve(new Uint8Array([9]).buffer); await tick() })
    for (let i = 1; i < ALGOS.length; i++) await act(async () => { pending.shift()!.resolve(new Uint8Array([9]).buffer); await tick() })
    expect(values()).toEqual(current)
    expect(host.textContent).not.toContain('old.txt')
  })
  it('ignores an obsolete file error without clearing the newer loading state', async () => {
    await upload('old.txt')
    const older = pending.shift()!
    await type('new')
    await act(async () => { older.reject(new Error('obsolete read error')); await tick() })
    expect(host.textContent).not.toContain('obsolete read error')
    expect(host.textContent).toContain('hashing…')
    await resolveRequest()
    expect(values()).toEqual(ALGOS.map(() => '0001feff'))
    expect(host.textContent).not.toContain('hashing…')
  })
  it('shows the current text error and clears its loading state', async () => {
    await type('new')
    await act(async () => { pending.shift()!.reject(new Error('digest unavailable')); await tick() })
    expect(host.textContent).toContain('digest unavailable')
    expect(host.textContent).not.toContain('hashing…')
    expect(values()).toEqual([])
  })
})
