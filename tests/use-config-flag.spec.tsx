/**
 * The shared `configForms` switch bridge behind this plugin's section toggles.
 *
 * The section gates must read the STORED config, live, and they must never throw
 * on a host whose `configForms` seam is missing or still loading — the resolver
 * owns the default, this module owns the plumbing. Pinned here: the entry id it
 * asks for, the absent/loading fallbacks, and that a config change re-renders
 * the gate without a remount.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, createElement } from 'react'
import type { ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { useConfigFlag } from '../src/client/summary/use-config-flag'
import {
  resolveShowMemoryRecall,
  resolveShowMemorySlots,
  type BriefClientConfig,
  type SettingsScope,
  type SettingsScopeSnapshot,
} from '../src/client/scope-face'
import type { CtxProbe } from '../src/client/use-projection'

/** A writable in-memory config scope with the store's contract. */
function fakeScope(initial: SettingsScopeSnapshot<BriefClientConfig>): {
  scope: SettingsScope<BriefClientConfig>
  set(next: SettingsScopeSnapshot<BriefClientConfig>): void
} {
  const listeners = new Set<() => void>()
  let current = initial
  return {
    scope: {
      getSnapshot: () => current,
      subscribe: (listener: () => void) => {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      },
      set: async () => true,
      unset: async () => true,
    },
    set(next: SettingsScopeSnapshot<BriefClientConfig>) {
      current = next
      for (const listener of [...listeners]) listener()
    },
  }
}

/** A ready snapshot for one config value. */
const ready = (value: BriefClientConfig, writable = true): SettingsScopeSnapshot<BriefClientConfig> => ({
  status: 'ready',
  value,
  revision: 1,
  writable,
})

let host: HTMLDivElement
let root: Root

/** One gate probe: renders the resolved boolean. */
/** A probe context: only `get` is read, by design (the seam accessor is generic). */
function ctxOf(get: (key: string) => unknown): CtxProbe {
  return { get: get as unknown as CtxProbe['get'] }
}

function Gate(props: {
  ctx: CtxProbe | undefined
  resolve: (snapshot: SettingsScopeSnapshot<BriefClientConfig> | undefined) => boolean
}): ReactNode {
  const flag = useConfigFlag(props.ctx, props.resolve)
  return createElement('span', { 'data-probe': 'flag' }, String(flag))
}

const shown = (): string => host.querySelector('[data-probe="flag"]')?.textContent ?? '(missing)'

beforeEach(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(async () => {
  await act(async () => { root.unmount() })
  host.remove()
})

describe('useConfigFlag', () => {
  it('falls back to the resolver default when the context or the seam is absent', async () => {
    const cases: Array<CtxProbe | undefined> = [
      undefined,
      ctxOf(() => undefined),
      ctxOf(() => ({ get: 'not-a-function' })),
      ctxOf(() => ({ get: () => undefined })),
    ]
    for (const ctx of cases) {
      await act(async () => { root.render(createElement(Gate, { ctx, resolve: resolveShowMemorySlots })) })
      expect(shown()).toBe('false')
      await act(async () => { root.render(createElement(Gate, { ctx, resolve: resolveShowMemoryRecall })) })
      expect(shown()).toBe('true')
    }
  })

  it('asks configForms for THIS plugin entry id', async () => {
    const asked: string[] = []
    const { scope } = fakeScope(ready({}))
    const ctx = ctxOf((key: string) => (key === 'configForms' ? { get: (id: string) => { asked.push(id); return scope } } : undefined))
    await act(async () => { root.render(createElement(Gate, { ctx, resolve: resolveShowMemorySlots })) })
    expect(asked).toEqual(['dsh-brief-sidebar'])
  })

  it('reads the stored value, and keeps the resolver default for loading/unavailable', async () => {
    const { scope, set } = fakeScope(ready({ showMemorySlots: true, showMemoryRecall: false }))
    const ctx = ctxOf(() => ({ get: () => scope }))
    await act(async () => { root.render(createElement(Gate, { ctx, resolve: resolveShowMemorySlots })) })
    expect(shown()).toBe('true')
    await act(async () => { root.render(createElement(Gate, { ctx, resolve: resolveShowMemoryRecall })) })
    expect(shown()).toBe('false')

    await act(async () => { set({ status: 'loading', value: undefined, revision: undefined, writable: true }) })
    expect(shown()).toBe('true')
    await act(async () => { set({ status: 'unavailable', value: undefined, revision: undefined, writable: false }) })
    expect(shown()).toBe('true')
  })

  it('follows a live config change without a remount', async () => {
    const { scope, set } = fakeScope(ready({ showMemorySlots: false }))
    const ctx = ctxOf(() => ({ get: () => scope }))
    await act(async () => { root.render(createElement(Gate, { ctx, resolve: resolveShowMemorySlots })) })
    expect(shown()).toBe('false')
    await act(async () => { set(ready({ showMemorySlots: true }, true)) })
    expect(shown()).toBe('true')
  })
})
