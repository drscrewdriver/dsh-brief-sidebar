/**
 * The native right-sidebar registration contract (0.1.5+ hosts, no
 * better-sidebar). Two stages, both pinned here because each is a host wiring
 * invariant a refactor could break silently:
 *
 * 1. The TYPE: `sidebarRightTabs.register` receives the definition's own `id`
 *    and `kind`, a thunk title, and a guide capsule — the guide entry's `kind`
 *    is what picking it opens, so the type and the capsule must agree.
 * 2. The SEAT: the body registers under `sidebar.right.pane.tab` keyed by the
 *    SAME definition id — the host dispatches a tab's body by `tab.kind` →
 *    type in force → body under the definition's id. A key drift renders the
 *    "nothing can view this" notice instead of the board.
 *
 * Also pinned: the availability probe refuses a host missing any of the three
 * services (≤0.1.2 stays inert, never half-registered), and the disposer
 * unwinds seat-then-type even when the seat disposal throws.
 */
import { describe, expect, it, vi } from 'vitest'
import { act } from 'react'
import type { Context } from '@deepseek-ai/cordis'
import { nativeSidebarAvailable, registerNativeBoardTab } from '../src/client/native-sidebar'
import type { NativeTabRegistryLike } from '../src/client/native-sidebar'
import { apply } from '../src/client/index'
import { openEchoTab, openMemoryTab } from '../src/client/memory-tab'

/** Build a context serving exactly the named subset of host services. */
function ctxWithServices(services: Record<string, unknown>): Context {
  return { get: (name: string) => services[name] } as unknown as Context
}

/** A fake slot service recording inject/register traffic. */
function fakeSlots() {
  const seatDisposer = vi.fn()
  const register = vi.fn((_options: Record<string, unknown>, _component: unknown) => seatDisposer)
  const inject = vi.fn((_key: string, callback: () => (() => void) | undefined) => {
    callback()
    return seatDisposer
  })
  return { service: { inject, register }, inject, register, seatDisposer }
}

/** A fake tab-type registry recording the staged definition. */
function fakeRegistry() {
  const typeDisposer = vi.fn()
  const register = vi.fn((_definition: Record<string, unknown>) => typeDisposer)
  return { service: { register } as unknown as NativeTabRegistryLike, register, typeDisposer }
}

const DEPS = { id: 'dsh-brief-sidebar:board', kind: 'brief-board', order: 15, t: (k: string) => `t:${k}` }

describe('nativeSidebarAvailable', () => {
  it('is false on a host without the sidebar services (≤0.1.2)', () => {
    expect(nativeSidebarAvailable(ctxWithServices({}))).toBe(false)
  })
  it('is false when only the registry answers (controller must exist too)', () => {
    const registry = fakeRegistry()
    expect(nativeSidebarAvailable(ctxWithServices({ sidebarRightTabs: registry.service }))).toBe(false)
  })
  it('is true when registry, controller and slots all answer', () => {
    const registry = fakeRegistry()
    const slots = fakeSlots()
    const ctx = ctxWithServices({
      sidebarRightTabs: registry.service,
      sidebarRight: {},
      slots: slots.service,
    })
    expect(nativeSidebarAvailable(ctx)).toBe(true)
  })
})

describe('registerNativeBoardTab', () => {
  it('stages the type with definition id, kind and a guide capsule', () => {
    const registry = fakeRegistry()
    const slots = fakeSlots()
    const ctx = ctxWithServices({
      sidebarRightTabs: registry.service,
      sidebarRight: {},
      slots: slots.service,
    })
    registerNativeBoardTab(ctx, registry.service, DEPS)

    expect(registry.register).toHaveBeenCalledTimes(1)
    const definition = registry.register.mock.calls[0][0] as {
      id: string
      kind: string
      title: (address: string) => string
      guide: Array<{ order: number; title: () => string }>
    }
    expect(definition.id).toBe(DEPS.id)
    expect(definition.kind).toBe(DEPS.kind)
    expect(definition.title('any')).toBe('t:tab.title')
    expect(definition.guide).toHaveLength(1)
    expect(definition.guide[0].order).toBe(DEPS.order)
    expect(definition.guide[0].title()).toBe('t:tab.title')
  })

  it('keys the body seat under the SAME id the type registered with', () => {
    const registry = fakeRegistry()
    const slots = fakeSlots()
    const ctx = ctxWithServices({
      sidebarRightTabs: registry.service,
      sidebarRight: {},
      slots: slots.service,
    })
    registerNativeBoardTab(ctx, registry.service, DEPS)

    expect(slots.inject).toHaveBeenCalledTimes(1)
    expect(slots.inject.mock.calls[0][0]).toBe('sidebar.right.pane.tab')
    const options = slots.register.mock.calls[0][0] as { name: string; key: string }
    expect(options.name).toBe('sidebar.right.pane.tab')
    expect(options.key).toBe(DEPS.id)
  })

  it('hands the body the SummaryTab face: t, root ctx, session scope', () => {
    const registry = fakeRegistry()
    const slots = fakeSlots()
    const ctx = ctxWithServices({
      sidebarRightTabs: registry.service,
      sidebarRight: {},
      slots: slots.service,
    })
    registerNativeBoardTab(ctx, registry.service, DEPS)

    const options = slots.register.mock.calls[0][0] as { inject: (sessionId: string) => Record<string, unknown> }
    const props = options.inject('session-7')
    expect(props.t).toBe(DEPS.t)
    expect(props.ctx).toBe(ctx)
    expect(props.scope).toEqual({ sessionId: 'session-7' })
    expect(props.visible).toBe(true)
  })

  it('disposes seat then type, and still reaches the type when the seat throws', () => {
    const registry = fakeRegistry()
    const slots = fakeSlots()
    const ctx = ctxWithServices({
      sidebarRightTabs: registry.service,
      sidebarRight: {},
      slots: slots.service,
    })
    const handle = registerNativeBoardTab(ctx, registry.service, DEPS)
    expect(handle.registered).toBe(true)
    slots.seatDisposer.mockImplementation(() => {
      throw new Error('seat exploded')
    })
    expect(() => handle.dispose()).toThrow('seat exploded')
    expect(registry.typeDisposer).toHaveBeenCalledTimes(1)
  })

  it('reports registered:false and a no-op disposer when the services are absent', () => {
    const handle = registerNativeBoardTab(ctxWithServices({}), undefined, DEPS)
    expect(handle.registered).toBe(false)
    expect(() => handle.dispose()).not.toThrow()
  })
})

/**
 * Surface arbitration in `apply`. The rule under test: a surface is claimed
 * only after its registration actually took, so a throwing better-sidebar
 * `registerTab` must fall through to the native seat instead of leaving the
 * plugin believing it has a sidebar that draws nothing.
 */
describe('surface arbitration', () => {
  /** A client root context serving exactly the given services. */
  function fakeCtx(services: Record<string, unknown>): Context {
    return {
      get: (name: string) => services[name],
      effect: (fn: () => (() => void) | void) => {
        const dispose = fn()
        return typeof dispose === 'function' ? dispose : () => {}
      },
      inject: (deps: string[], callback: (scope: Record<string, unknown>) => void) => {
        const scope: Record<string, unknown> = {}
        for (const dep of deps) if (services[dep] !== undefined) scope[dep] = services[dep]
        if (Object.keys(scope).length > 0) callback(scope)
      },
    } as unknown as Context
  }

  /** The native seat services plus a recording registry. */
  function nativeHost(): { services: Record<string, unknown>; registry: ReturnType<typeof fakeRegistry>; slots: ReturnType<typeof fakeSlots> } {
    const registry = fakeRegistry()
    const slots = fakeSlots()
    return {
      services: { sidebarRightTabs: registry.service, sidebarRight: {}, slots: slots.service },
      registry,
      slots,
    }
  }

  it('falls back to the native seat when better-sidebar registerTab throws', () => {
    const host = nativeHost()
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      apply(fakeCtx({
        ...host.services,
        betterSidebar: { registerTab: () => { throw new Error('bar rejected') }, openTab: () => {} },
      }))
      expect(host.registry.register).toHaveBeenCalledTimes(1)
      expect(error).toHaveBeenCalled()
    } finally {
      error.mockRestore()
    }
  })

  it('does not register the native seat when the bar accepted the board', () => {
    const host = nativeHost()
    apply(fakeCtx({
      ...host.services,
      betterSidebar: { registerTab: () => () => {}, openTab: () => {} },
    }))
    expect(host.registry.register).not.toHaveBeenCalled()
  })

  it('stays inert without throwing when neither surface exists', () => {
    expect(() => apply(fakeCtx({}))).not.toThrow()
  })

  it('hands over from the native seat when the bar arrives late and accepts', () => {
    const host = nativeHost()
    const barDispose = vi.fn()
    const bar = { registerTab: vi.fn((_tab?: unknown) => barDispose), openTab: () => {} }
    /** The stored `betterSidebar` inject callback (the late-arrival door). */
    let lateBar: ((scope: Record<string, unknown>) => void) | undefined
    const ctx = {
      get: (name: string) => (name === 'betterSidebar' ? undefined : host.services[name]),
      effect: (fn: () => (() => void) | void) => {
        const dispose = fn()
        return typeof dispose === 'function' ? dispose : () => {}
      },
      inject: (deps: string[], callback: (scope: Record<string, unknown>) => void) => {
        if (deps.includes('betterSidebar')) {
          lateBar = callback
          return
        }
        const scope: Record<string, unknown> = {}
        for (const dep of deps) if (host.services[dep] !== undefined) scope[dep] = host.services[dep]
        if (Object.keys(scope).length > 0) callback(scope)
      },
    } as unknown as Context
    apply(ctx)
    // Native seat first: the bar was not there at mount.
    expect(host.registry.register).toHaveBeenCalledTimes(1)
    expect(host.registry.typeDisposer).not.toHaveBeenCalled()
    // The bar publishes late — the native seat is released and the bar takes over.
    act(() => { lateBar?.({ betterSidebar: bar }) })
    // Three calls: the board tab, plus the two hidden viewer tabs adoption wires.
    expect(bar.registerTab).toHaveBeenCalledTimes(3)
    expect((bar.registerTab.mock.calls[0]?.[0] as { id?: string } | undefined)?.id).toBe('dsh-brief-sidebar:board')
    expect(host.registry.typeDisposer).toHaveBeenCalledTimes(1)
  })

  it('rebinds board + hidden memory/echo tabs to a replacement bar and restores native on withdrawal', () => {
    const registry = fakeRegistry()
    const slots = fakeSlots()
    const services: Record<string, unknown> = {
      sidebarRightTabs: registry.service,
      sidebarRight: {},
      slots: slots.service,
    }
    let lateBar: ((scope: Record<string, unknown>) => unknown) | undefined
    const ctx = {
      get: (name: string) => (name === 'betterSidebar' ? undefined : services[name]),
      effect: (fn: () => (() => void) | void) => {
        const dispose = fn()
        return typeof dispose === 'function' ? dispose : () => {}
      },
      inject: (deps: string[], callback: (scope: Record<string, unknown>) => unknown) => {
        if (deps.includes('betterSidebar')) {
          lateBar = callback
          return
        }
        const scope: Record<string, unknown> = {}
        for (const dep of deps) if (services[dep] !== undefined) scope[dep] = services[dep]
        if (Object.keys(scope).length > 0) callback(scope)
      },
    } as unknown as Context

    apply(ctx)
    expect(lateBar).toBeDefined()
    // Native seat came first; better-sidebar has not arrived yet.
    expect(registry.register).toHaveBeenCalledTimes(1)
    expect(registry.typeDisposer).not.toHaveBeenCalled()

    const makeBar = () => {
      const tabs: Array<{ id?: string }> = []
      const disposed: string[] = []
      const openTab = vi.fn()
      const bar = {
        registerTab: vi.fn((desc: { id?: string }) => {
          tabs.push(desc)
          return () => { disposed.push(String(desc.id)) }
        }),
        openTab,
      }
      return { bar, tabs, disposed, openTab }
    }
    const makeScope = (svc: unknown) => {
      const cleanups: (() => void)[] = []
      let disposed = false
      const run = () => {
        if (disposed) return
        disposed = true
        for (const cleanup of cleanups.splice(0).reverse()) cleanup()
      }
      const scope = {
        betterSidebar: svc,
        get: (name: string) => (name === 'betterSidebar' ? svc : undefined),
        effect: (fn: () => unknown, _label?: string) => {
          const disposer = fn()
          if (typeof disposer === 'function') cleanups.push(disposer as () => void)
          return run
        },
      }
      return { scope, dispose: run }
    }
    const expectedIds = [
      'dsh-brief-sidebar:board',
      'dsh-md-memory-viewer:memory',
      'dsh-md-echo-viewer:echo',
    ]

    // 1) first bar arrives: native seat handed over, all three tabs registered on bar1.
    const bar1 = makeBar()
    const scope1 = makeScope(bar1.bar)
    lateBar!(scope1.scope)
    expect(bar1.tabs.map((t) => t.id)).toEqual(expectedIds)
    expect(registry.typeDisposer).toHaveBeenCalledTimes(1)

    // 2) bar service withdrawn (inject scope disposed): all three registrations released,
    //    and the native seat is restored.
    scope1.dispose()
    expect([...bar1.disposed].sort()).toEqual([...expectedIds].sort())
    expect(registry.register).toHaveBeenCalledTimes(2)

    // 3) replacement bar arrives: all three tabs re-registered on bar2, no extra calls to bar1.
    const bar2 = makeBar()
    const scope2 = makeScope(bar2.bar)
    lateBar!(scope2.scope)
    expect(bar2.tabs.map((t) => t.id)).toEqual(expectedIds)
    expect(bar1.bar.registerTab).toHaveBeenCalledTimes(3)
    expect(registry.typeDisposer).toHaveBeenCalledTimes(2)

    // 4) the open channel routes to the currently bound service (bar2), never the stale bar1.
    openMemoryTab('mem-1')
    openEchoTab('session-1', 'echo-1')
    expect(bar2.openTab).toHaveBeenCalledTimes(2)
    expect(bar1.openTab).not.toHaveBeenCalled()

    // 5) a late/duplicate cleanup of the old scope must not tear down the new binding.
    scope1.dispose()
    expect(bar2.disposed).toEqual([])
    expect(registry.register).toHaveBeenCalledTimes(2)

    // 6) withdrawing bar2 disposes its own three registrations and restores native again.
    scope2.dispose()
    expect([...bar2.disposed].sort()).toEqual([...expectedIds].sort())
    expect(registry.register).toHaveBeenCalledTimes(3)
  })

  it('retries after bar rejection and swaps directly when a new bar arrives without the old scope cleanup', () => {
    const registry = fakeRegistry()
    const slots = fakeSlots()
    const services: Record<string, unknown> = {
      sidebarRightTabs: registry.service,
      sidebarRight: {},
      slots: slots.service,
    }
    let lateBar: ((scope: Record<string, unknown>) => unknown) | undefined
    const ctx = {
      get: (name: string) => (name === 'betterSidebar' ? undefined : services[name]),
      effect: (fn: () => (() => void) | void) => {
        const dispose = fn()
        return typeof dispose === 'function' ? dispose : () => {}
      },
      inject: (deps: string[], callback: (scope: Record<string, unknown>) => unknown) => {
        if (deps.includes('betterSidebar')) {
          lateBar = callback
          return
        }
        const scope: Record<string, unknown> = {}
        for (const dep of deps) if (services[dep] !== undefined) scope[dep] = services[dep]
        if (Object.keys(scope).length > 0) callback(scope)
      },
    } as unknown as Context
    const error = vi.spyOn(console, 'error').mockImplementation(() => {})
    try {
      apply(ctx)
      expect(lateBar).toBeDefined()
      expect(registry.register).toHaveBeenCalledTimes(1)

      const makeBar = () => {
        const disposed: string[] = []
        const bar = {
          registerTab: vi.fn((desc: { id?: string }) => () => { disposed.push(String(desc.id)) }),
          openTab: vi.fn(),
        }
        return { bar, disposed }
      }
      const makeScope = (svc: unknown) => {
        const cleanups: (() => void)[] = []
        let done = false
        const dispose = () => {
          if (done) return
          done = true
          for (const cleanup of cleanups.splice(0).reverse()) cleanup()
        }
        return {
          scope: {
            betterSidebar: svc,
            effect: (fn: () => unknown) => {
              const disposer = fn()
              if (typeof disposer === 'function') cleanups.push(disposer as () => void)
              return dispose
            },
          },
          dispose,
        }
      }
      const expectedIds = [
        'dsh-brief-sidebar:board',
        'dsh-md-echo-viewer:echo',
        'dsh-md-memory-viewer:memory',
      ]

      // First bar rejects the board: native stays in place, bar surface not claimed.
      const rejecting = { registerTab: vi.fn(() => { throw new Error('bar rejected') }), openTab: vi.fn() }
      lateBar!(makeScope(rejecting).scope)
      expect(registry.typeDisposer).not.toHaveBeenCalled()
      expect(registry.register).toHaveBeenCalledTimes(1)
      expect(error).toHaveBeenCalled()

      // A replacement bar arrives later and accepts: handover now succeeds.
      const bar1 = makeBar()
      const scope1 = makeScope(bar1.bar)
      lateBar!(scope1.scope)
      expect(bar1.bar.registerTab).toHaveBeenCalledTimes(3)
      expect(registry.typeDisposer).toHaveBeenCalledTimes(1)

      // Direct replacement without disposing scope1 first: old tabs released before new binding.
      const bar2 = makeBar()
      const scope2 = makeScope(bar2.bar)
      lateBar!(scope2.scope)
      expect([...bar1.disposed].sort()).toEqual([...expectedIds].sort())
      expect(bar2.bar.registerTab).toHaveBeenCalledTimes(3)
      expect(registry.typeDisposer).toHaveBeenCalledTimes(1)

      // Late cleanup of scope1 (now superseded) is a no-op for bar2.
      scope1.dispose()
      expect(bar2.disposed).toEqual([])
      expect(registry.register).toHaveBeenCalledTimes(1)

      // Withdrawing bar2 releases its own tabs and restores the native seat.
      scope2.dispose()
      expect([...bar2.disposed].sort()).toEqual([...expectedIds].sort())
      expect(registry.register).toHaveBeenCalledTimes(2)
    } finally {
      error.mockRestore()
    }
  })
})
