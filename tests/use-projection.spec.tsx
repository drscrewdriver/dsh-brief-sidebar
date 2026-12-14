/**
 * The projection face bridge (client side).
 *
 * better-sidebar tab bodies never receive the framework's `useProjection` prop,
 * so this module resolves the very same observable off the Session Controller.
 * Everything here is defensive on purpose: a host without the service, a closed
 * session, or a key that serves no face must degrade to "absent" instead of
 * throwing inside a render (a thrown render is a blank sidebar, not a diagnosis).
 * These tests pin the degradation identity, the no-subscription snapshot, and
 * the live re-render path.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, createElement } from 'react'
import type { ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import {
  projectionSnapshot,
  resolveFace,
  useProjectionValue,
  type CtxProbe,
  type ProjectionFace,
} from '../src/client/use-projection'

/** A recording face: one identity-stable source, like the store contract promises. */
function recordingFace(frame: unknown): {
  face: ProjectionFace
  push(next: unknown): void
  listeners(): number
} {
  const listeners = new Set<() => void>()
  let current = frame
  return {
    face: {
      getSnapshot: () => current,
      subscribe: (listener: () => void) => {
        listeners.add(listener)
        return () => { listeners.delete(listener) }
      },
    },
    push(next: unknown) {
      current = next
      for (const listener of [...listeners]) listener()
    },
    listeners: () => listeners.size,
  }
}

/** A probe context: only `get` is read, by design. */
function ctxWith(value: unknown | (() => unknown)): CtxProbe {
  const get = (key: string): unknown =>
    key === 'sessions' ? (typeof value === 'function' ? (value as () => unknown)() : value) : undefined
  return { get: get as unknown as CtxProbe['get'] }
}

let host: HTMLDivElement
let root: Root

/** One component that renders a projection frame as text. */
function Show(props: { ctx: CtxProbe | undefined; sessionId: string | undefined; projectionKey: string }): ReactNode {
  const value = useProjectionValue(props.ctx, props.sessionId, props.projectionKey)
  return createElement('span', { 'data-probe': 'value' }, JSON.stringify(value ?? null))
}

const shown = (): string => host.querySelector('[data-probe="value"]')?.textContent ?? '(missing)'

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

describe('resolveFace', () => {
  it('degrades to ONE shared absent face when the context or session is missing', () => {
    const absent = resolveFace(undefined, 's1', 'todos')
    expect(absent).toBe(resolveFace(undefined, undefined, 'other'))
    expect(resolveFace(ctxWith(undefined), 's1', 'todos')).toBe(absent)
    expect(absent.getSnapshot()).toBeUndefined()
    expect(typeof absent.subscribe(() => {})).toBe('function')
  })

  it('degrades when the sessions service, the binding or the projections are absent', () => {
    const absent = resolveFace(undefined, undefined, 'k')
    expect(resolveFace(ctxWith(undefined), 's1', 'k')).toBe(absent)
    expect(resolveFace(ctxWith({ binding: 'nope' }), 's1', 'k')).toBe(absent)
    expect(resolveFace(ctxWith({ binding: () => undefined }), 's1', 'k')).toBe(absent)
    expect(resolveFace(ctxWith({ binding: () => ({ session: {} }) }), 's1', 'k')).toBe(absent)
    expect(resolveFace(ctxWith({ binding: () => ({ session: { projections: {} } }) }), 's1', 'k')).toBe(absent)
  })

  it('refuses a face-less key instead of handing a throw to useSyncExternalStore', () => {
    const absent = resolveFace(undefined, undefined, 'k')
    const junk = [null, 42, {}, { getSnapshot: () => 1 }, { subscribe: () => () => {} }]
    for (const value of junk) {
      const ctx = ctxWith({ binding: () => ({ session: { projections: { faceOf: () => value } } }) })
      expect(resolveFace(ctx, 's1', 'k')).toBe(absent)
    }
  })

  it('returns the real face for a healthy key', () => {
    const recording = recordingFace({ a: 1 })
    const ctx = ctxWith({ binding: () => ({ session: { projections: { faceOf: () => recording.face } } }) })
    expect(resolveFace(ctx, 's1', 'k')).toBe(recording.face)
  })
})

describe('projectionSnapshot', () => {
  it('reads one frame and allocates no subscription', () => {
    const recording = recordingFace([1, 2])
    const ctx = ctxWith({ binding: () => ({ session: { projections: { faceOf: () => recording.face } } }) })
    expect(projectionSnapshot(ctx, 's1', 'k')).toEqual([1, 2])
    expect(recording.listeners()).toBe(0)
  })

  it('reports undefined while the capability is absent', () => {
    expect(projectionSnapshot(undefined, undefined, 'k')).toBeUndefined()
  })
})

describe('useProjectionValue', () => {
  it('renders the current frame, follows pushes, and drops the subscription on unmount', async () => {
    const recording = recordingFace({ todos: 1 })
    const faceKey: string[] = []
    const ctx = ctxWith({
      binding: () => ({ session: { projections: { faceOf: (key: string) => { faceKey.push(key); return recording.face } } } }),
    })
    await act(async () => { root.render(createElement(Show, { ctx, sessionId: 's1', projectionKey: 'todos' })) })
    expect(shown()).toBe('{"todos":1}')
    expect(faceKey).toEqual(['todos'])
    expect(recording.listeners()).toBe(1)

    await act(async () => { recording.push({ todos: 2 }) })
    expect(shown()).toBe('{"todos":2}')

    await act(async () => { root.unmount() })
    expect(recording.listeners()).toBe(0)
    root = createRoot(host)
  })

  it('renders an absent capability as null rather than throwing', async () => {
    const ctx = ctxWith({ binding: () => ({ session: { projections: { faceOf: () => null } } }) })
    await act(async () => { root.render(createElement(Show, { ctx, sessionId: 's1', projectionKey: 'k' })) })
    expect(shown()).toBe('null')
  })

  it('re-resolves when the session or the key changes', async () => {
    const first = recordingFace('a')
    const second = recordingFace('b')
    const seen: Array<string> = []
    const ctx = ctxWith({
      binding: () => ({
        session: {
          projections: {
            faceOf: (key: string) => { seen.push(key); return key === 'two' ? second.face : first.face },
          },
        },
      }),
    })
    await act(async () => { root.render(createElement(Show, { ctx, sessionId: 's1', projectionKey: 'one' })) })
    expect(shown()).toBe('"a"')
    await act(async () => { root.render(createElement(Show, { ctx, sessionId: 's1', projectionKey: 'two' })) })
    expect(shown()).toBe('"b"')
    expect(seen).toContain('one')
    expect(seen).toContain('two')
    expect(first.listeners()).toBe(0)
    expect(second.listeners()).toBe(1)
  })
})
