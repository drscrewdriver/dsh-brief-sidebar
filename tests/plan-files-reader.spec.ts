/**
 * Contract of the client plan-files read side: projection narrowing, grouping,
 * and the degrade-everything route fetch.
 *
 * The route is the one place this plugin talks to the network, so the pinned
 * behaviour is "every failure is absence": a non-2xx, an HTML page, a truncated
 * payload or an abort must all read as `undefined` — never as a thrown error and
 * never as a half-filled plan.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchBoundPlan, groupPlanFiles, readBoundPlan, readPlanFiles } from '../src/client/summary/plan-files'
import type { PlanFileView } from '../src/projection/keys'

/** One touched plan file row. */
function entry(slug: string, file: string, overrides?: Partial<PlanFileView>): PlanFileView {
  return { path: `E:\\w\\.agents\\plans\\${slug}\\${file}`, slug, file, reads: 1, writes: 0, lastTurn: 1, ...overrides }
}

describe('readPlanFiles', () => {
  it('keeps a well-formed view, including the empty one', () => {
    expect(readPlanFiles({ files: [], total: 0, planSlug: '' })).toEqual({ files: [], total: 0, planSlug: '' })
    const files = [entry('t', 'spec.md')]
    expect(readPlanFiles({ files, total: 1, planSlug: 't' })).toEqual({ files, total: 1, planSlug: 't' })
  })

  it('treats a missing planSlug or a bad outer shape as capability absence', () => {
    expect(readPlanFiles(undefined)).toBeUndefined()
    expect(readPlanFiles(null)).toBeUndefined()
    expect(readPlanFiles([])).toBeUndefined()
    expect(readPlanFiles({ files: [], total: 0 })).toBeUndefined()
    expect(readPlanFiles({ files: [], total: '0', planSlug: '' })).toBeUndefined()
  })

  it('drops malformed entries instead of blanking the face', () => {
    const good = entry('t', 'tasks.md')
    const view = readPlanFiles({
      files: [good, { path: 'x' }, null, 'nonsense', entry('t', 'spec.md', { reads: 'many' as unknown as number })],
      total: 3,
      planSlug: 't',
    })
    expect(view?.files).toEqual([good])
  })
})

describe('groupPlanFiles', () => {
  it('groups by plan directory in first-seen order', () => {
    const groups = groupPlanFiles([
      entry('b-task', 'spec.md'),
      entry('a-task', 'spec.md'),
      entry('b-task', 'tasks.md'),
    ])
    expect(groups.map(group => group.slug)).toEqual(['b-task', 'a-task'])
    expect(groups[0]?.files.map(file => file.file)).toEqual(['spec.md', 'tasks.md'])
  })

  it('returns nothing for no files', () => {
    expect(groupPlanFiles([])).toEqual([])
  })
})

describe('readBoundPlan', () => {
  it('accepts the route positive shape', () => {
    expect(readBoundPlan({
      ok: true,
      slug: 't',
      dir: 'E:\\w\\.agents\\plans\\t',
      files: [{ name: 'spec.md', path: 'E:\\w\\.agents\\plans\\t\\spec.md', exists: true }],
      complete: true,
    })).toEqual({
      slug: 't',
      dir: 'E:\\w\\.agents\\plans\\t',
      files: [{ name: 'spec.md', path: 'E:\\w\\.agents\\plans\\t\\spec.md', exists: true }],
      complete: true,
    })
  })

  it('treats every negative or malformed answer as absence', () => {
    expect(readBoundPlan({ ok: false, reason: 'unbound' })).toBeUndefined()
    expect(readBoundPlan({ ok: true, slug: 't' })).toBeUndefined()
    expect(readBoundPlan({ ok: true, slug: 't', dir: 'd', files: [{ name: 'x' }] })).toBeUndefined()
    expect(readBoundPlan('nonsense')).toBeUndefined()
  })
})

describe('fetchBoundPlan', () => {
  afterEach(() => { vi.unstubAllGlobals() })

  /** Stub `fetch` with a fixed answer. */
  function stubFetch(impl: () => Promise<unknown>): ReturnType<typeof vi.fn> {
    const fn = vi.fn(impl)
    vi.stubGlobal('fetch', fn)
    return fn
  }

  it('requests the session-scoped route and returns the plan', async () => {
    const fn = stubFetch(async () => ({
      ok: true,
      json: async () => ({ ok: true, slug: 't', dir: 'd', files: [], complete: false }),
    }))
    const plan = await fetchBoundPlan('session 1')
    expect(plan).toEqual({ slug: 't', dir: 'd', files: [], complete: false })
    expect(fn).toHaveBeenCalledTimes(1)
    expect(String(fn.mock.calls[0]?.[0])).toContain('/dsh-brief-sidebar/plan?sessionId=session%201')
  })

  it('returns undefined for a non-2xx answer (the route is absent)', async () => {
    stubFetch(async () => ({ ok: false, json: async () => ({}) }))
    expect(await fetchBoundPlan('s')).toBeUndefined()
  })

  it('returns undefined when the body is not JSON', async () => {
    stubFetch(async () => ({ ok: true, json: async () => { throw new SyntaxError('html') } }))
    expect(await fetchBoundPlan('s')).toBeUndefined()
  })

  it('returns undefined when the network throws or the request aborts', async () => {
    stubFetch(async () => { throw new Error('offline') })
    expect(await fetchBoundPlan('s')).toBeUndefined()
    stubFetch(async () => { throw Object.assign(new Error('aborted'), { name: 'AbortError' }) })
    expect(await fetchBoundPlan('s', new AbortController().signal)).toBeUndefined()
  })
})
