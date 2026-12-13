/**
 * Contract of the optional plan route: the pure resolver, the 200 shapes, and
 * the degrade answers.
 *
 * Two things are pinned here that are easy to get subtly wrong:
 * 1. a slug is a DIRECTORY NAME, so `.` / `..` and anything outside the
 *    grammar must be refused before it is joined into a path;
 * 2. every failure is a 200 with `{ ok: false, reason }` — the client treats a
 *    non-2xx as "route absent" and degrades, so a 500 here would silently turn
 *    a real answer ("this plan directory is gone") into capability absence.
 */
import { describe, expect, it } from 'vitest'
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import {
  createPlanHandler,
  isPlanSlug,
  PLAN_ROUTE_PATH,
  registerPlanRoute,
  resolveBoundPlan,
} from '../src/plan-route'
import { PLAN_FILES_KEY } from '../src/projection/keys'

const CWD = 'E:\\w'

/** The plan directory the fixtures use. */
const DIR = join(CWD, '.agents', 'plans', 'task-a')

/** A fake directory reader backed by one map of dir → names. */
function reader(dirs: Record<string, readonly string[]>): (dir: string) => readonly string[] {
  return (dir) => {
    const names = dirs[dir]
    if (names === undefined) {
      const error = new Error('ENOENT') as Error & { code: string }
      error.code = 'ENOENT'
      throw error
    }
    return names
  }
}

/** The full artifact set. */
const COMPLETE = ['spec.md', 'findings.md', 'checklist.md', 'tasks.md']

/** A fake response object recording what the handler wrote. */
function response(): { status: number; headers: Record<string, string>; body: string; res: { writeHead(s: number, h?: Record<string, string>): void; end(b?: string): void } } {
  const out = {
    status: 0,
    headers: {} as Record<string, string>,
    body: '',
    res: {
      writeHead(status: number, headers?: Record<string, string>) {
        out.status = status
        out.headers = headers ?? {}
      },
      end(body?: string) {
        out.body = body ?? ''
      },
    },
  }
  return out
}

/** Parse the recorded JSON body. */
const json = (out: { body: string }): Record<string, unknown> => JSON.parse(out.body) as Record<string, unknown>

describe('isPlanSlug', () => {
  it('accepts ordinary plan names', () => {
    for (const slug of ['brief-sidebar-plan-files-tab', 'a1', 'UPPER_lower.2']) expect(isPlanSlug(slug)).toBe(true)
  })

  it('rejects traversal, separators and out-of-grammar names', () => {
    for (const slug of ['', '.', '..', 'a/b', 'a\\b', 'a b', 'a:b', 'x'.repeat(81), 'a']) {
      expect(isPlanSlug(slug)).toBe(false)
    }
  })
})

describe('resolveBoundPlan', () => {
  it('reports the complete artifact set with absolute paths', () => {
    const result = resolveBoundPlan(CWD, 'task-a', reader({ [DIR]: COMPLETE }))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.complete).toBe(true)
    expect(result.files.map(file => file.name)).toEqual([...COMPLETE])
    expect(result.files[0]?.path).toBe(join(DIR, 'spec.md'))
    expect(result.dir).toBe(DIR)
  })

  it('reports incomplete when one artifact is missing', () => {
    const result = resolveBoundPlan(CWD, 'task-a', reader({ [DIR]: ['spec.md'] }))
    expect(result.ok).toBe(true)
    if (!result.ok) return
    expect(result.complete).toBe(false)
    expect(result.files.find(file => file.name === 'findings.md')?.exists).toBe(false)
  })

  it('refuses an unbound session, a traversal slug and a missing directory', () => {
    const readDir = reader({})
    expect(resolveBoundPlan(CWD, '', readDir)).toEqual({ ok: false, reason: 'unbound' })
    expect(resolveBoundPlan(CWD, '..', readDir)).toEqual({ ok: false, reason: 'bad-slug' })
    expect(resolveBoundPlan(CWD, 'gone', readDir)).toEqual({ ok: false, reason: 'missing-dir' })
    expect(resolveBoundPlan('', 'task-a', readDir)).toEqual({ ok: false, reason: 'missing-dir' })
  })

  it('separates a filesystem failure from a missing directory', () => {
    const boom = () => { throw Object.assign(new Error('EACCES'), { code: 'EACCES' }) }
    expect(resolveBoundPlan(CWD, 'task-a', boom)).toEqual({ ok: false, reason: 'error' })
  })
})

describe('plan route handler', () => {
  /** Build a handler whose services answer for one session. */
  function handler(options?: {
    cwd?: string | undefined
    planSlug?: string
    readDir?: (dir: string) => readonly string[]
    sessionsGetThrows?: boolean
    snapshotThrows?: boolean
  }): ReturnType<typeof createPlanHandler> {
    const planSlug = options?.planSlug ?? 'task-a'
    return createPlanHandler({
      sessionProjections: {
        snapshot: () => {
          if (options?.snapshotThrows === true) throw new Error('projection down')
          return { values: { [PLAN_FILES_KEY]: { files: [], total: 0, planSlug } } }
        },
      },
      sessions: {
        get: () => {
          if (options?.sessionsGetThrows === true) throw new Error('no sessions')
          return { header: { cwd: options?.cwd ?? CWD } }
        },
      },
      readDir: options?.readDir ?? reader({ [join(CWD, '.agents', 'plans', planSlug)]: COMPLETE }),
    })
  }

  it('answers 200 with the resolved plan for a GET', () => {
    const out = response()
    handler()({ method: 'GET', url: '/dsh-brief-sidebar/plan?sessionId=s1' }, out.res)
    expect(out.status).toBe(200)
    const body = json(out)
    expect(body).toMatchObject({ ok: true, slug: 'task-a', complete: true })
  })

  it('answers 405 for a non-GET without touching the services', () => {
    const out = response()
    handler({ snapshotThrows: true })({ method: 'POST', url: '/dsh-brief-sidebar/plan?sessionId=s2' }, out.res)
    expect(out.status).toBe(405)
    expect(out.headers.allow).toBe('GET')
    expect(out.body).toBe('')
  })

  it('answers 400 when the sessionId is missing or oversized', () => {
    for (const url of ['/dsh-brief-sidebar/plan', '/dsh-brief-sidebar/plan?sessionId=', `/dsh-brief-sidebar/plan?sessionId=${'x'.repeat(241)}`]) {
      const out = response()
      handler()({ method: 'GET', url }, out.res)
      expect(out.status).toBe(400)
      expect(json(out)).toMatchObject({ ok: false })
    }
  })

  it('answers 200 {ok:false} for an unknown session and for an unbound plan', () => {
    const unknown = response()
    const noSession = createPlanHandler({ sessionProjections: { snapshot: () => ({ values: {} }) }, sessions: { get: () => undefined } })
    noSession({ method: 'GET', url: '/dsh-brief-sidebar/plan?sessionId=s3' }, unknown.res)
    expect(unknown.status).toBe(200)
    expect(json(unknown)).toMatchObject({ ok: false, reason: 'unknown-session' })

    const unbound = response()
    handler({ planSlug: '' })({ method: 'GET', url: '/dsh-brief-sidebar/plan?sessionId=s4' }, unbound.res)
    expect(unbound.status).toBe(200)
    expect(json(unbound)).toMatchObject({ ok: false, reason: 'unbound' })
  })

  it('degrades to {ok:false,reason:error} instead of throwing', () => {
    for (const options of [{ snapshotThrows: true }, { sessionsGetThrows: true }]) {
      const out = response()
      handler(options)({ method: 'GET', url: `/dsh-brief-sidebar/plan?sessionId=s5-${Math.random()}` }, out.res)
      expect(out.status).toBe(200)
      expect(json(out)).toMatchObject({ ok: false, reason: 'error' })
    }
  })
})

describe('registerPlanRoute', () => {
  /** A context whose `inject` hands back the given services. */
  function context(services: Record<string, unknown>): Context {
    return {
      inject: (_names: string[], callback: (injected: unknown) => void) => callback(services),
      get: (name: string) => services[name],
    } as unknown as Context
  }

  it('mounts the exact route when every service is present', () => {
    const mounted: { path: string }[] = []
    const services = {
      webServer: { register: (route: { path: string }) => { mounted.push(route); return () => {} } },
      sessionProjections: { snapshot: () => ({ values: {} }) },
      sessions: { get: () => undefined },
    }
    registerPlanRoute(context(services))
    expect(mounted.map(route => route.path)).toEqual([PLAN_ROUTE_PATH])
  })

  it('registers nothing when any service is missing', () => {
    let calls = 0
    const webServer = { register: () => { calls += 1; return () => {} } }
    registerPlanRoute(context({ webServer, sessionProjections: { snapshot: () => ({ values: {} }) } }))
    registerPlanRoute(context({ webServer, sessions: { get: () => undefined } }))
    registerPlanRoute(context({ sessionProjections: { snapshot: () => ({ values: {} }) }, sessions: { get: () => undefined } }))
    expect(calls).toBe(0)
  })
})
