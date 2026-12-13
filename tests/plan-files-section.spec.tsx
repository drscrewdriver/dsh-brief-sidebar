/**
 * Rendered contract of the plan-files pane.
 *
 * The pane combines two sources, and each can be absent independently — these
 * tests pin all four combinations plus the two honesty rules that are easy to
 * lose in a refactor: a read-only file says so, and the bound plan's rows are
 * not repeated in the touched-file groups (the same four files twice would
 * read as two different facts).
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Context } from '@deepseek-ai/cordis'
import { PlanFilesSection } from '../src/client/summary/PlanFilesSection'
import { PLAN_FILES_KEY } from '../src/projection/keys'
import { zh } from '../src/client/locales'

const SESSION = 'sess-plans'
const DIR = 'E:\\w\\.agents\\plans\\task-a'

/** A translate stub backed by the REAL shipped dictionary. */
const t = (key: string): string => (zh as Record<string, string>)[key] ?? key

/** URLs the fixture sidebar service was asked to open. */
const OPENED: string[] = []

/** A context serving one projection face plus an optional sidebar opener. */
function ctxWith(value: unknown, options?: { sidebar?: boolean }): Context {
  const sessions = {
    binding: (id: string) =>
      id === SESSION
        ? {
          session: {
            projections: {
              faceOf: (key: string) => ({
                getSnapshot: () => (key === PLAN_FILES_KEY ? value : undefined),
                subscribe: () => () => {},
              }),
            },
          },
        }
        : undefined,
    list: { getSnapshot: () => ({ byId: { [SESSION]: { cwd: 'E:\\w' } } }) },
  }
  const sidebarRight = options?.sidebar === false
    ? undefined
    : { openResource: (url: string) => { OPENED.push(url) } }
  return {
    get: (name: string) => (name === 'sessions' ? sessions : name === 'sidebarRight' ? sidebarRight : undefined),
  } as unknown as Context
}

/** One touched-file row for the fixture projection. */
function file(slug: string, name: string, writes = 1) {
  return {
    path: `E:\\w\\.agents\\plans\\${slug}\\${name}`,
    slug,
    file: name,
    reads: 1,
    writes,
    lastTurn: 2,
  }
}

/** A projection value carrying a binding plus two plans' touched files. */
const VIEW = {
  files: [file('task-a', 'spec.md'), file('old-task', 'tasks.md', 0), file('old-task', 'findings.md')],
  total: 3,
  planSlug: 'task-a',
}

/** The four artifacts, as the route reports them. */
const BOUND_FILES = ['spec.md', 'findings.md', 'checklist.md', 'tasks.md'].map(name => ({
  name,
  path: `${DIR}\\${name}`,
  exists: true,
}))

/** Render statically (effects do not run — bound plan stays absent). */
function render(value: unknown, options?: { sidebar?: boolean }): string {
  return renderToStaticMarkup(
    createElement(PlanFilesSection, { t, ctx: ctxWith(value, options), scope: { sessionId: SESSION } }),
  )
}

/** Mount with effects, waiting for the route answer, then unmount. */
async function mountWithEffects(
  value: unknown,
  run: (host: HTMLElement) => void,
  options?: { sidebar?: boolean },
): Promise<void> {
  const host = document.createElement('div')
  document.body.append(host)
  let root: Root | undefined
  try {
    await act(async () => {
      root = createRoot(host)
      root.render(createElement(PlanFilesSection, { t, ctx: ctxWith(value, options), scope: { sessionId: SESSION } }))
    })
    // One more tick so the fetch `.then` can commit.
    await act(async () => { await Promise.resolve() })
    run(host)
  } finally {
    act(() => { root?.unmount() })
    host.remove()
  }
}

/** Stub `fetch` to answer the plan route with one body. */
function stubRoute(body: unknown): void {
  vi.stubGlobal('fetch', vi.fn(async () => ({ ok: true, json: async () => body })))
}

afterEach(() => { vi.unstubAllGlobals(); OPENED.length = 0 })

describe('PlanFilesSection states', () => {
  it('renders nothing when the plan capability is absent', () => {
    expect(render(undefined)).toBe('')
  })

  it('shows the empty state for a live-but-empty projection', () => {
    const markup = render({ files: [], total: 0, planSlug: '' })
    expect(markup).toContain(zh['plans.empty'])
    // The hint carries a literal `<slug>` placeholder, escaped in markup.
    expect(markup).toContain(zh['plans.emptyHint'].replace('<slug>', '&lt;slug&gt;'))
  })

  it('groups touched files by plan and tags read-only rows', () => {
    const markup = render({ ...VIEW, planSlug: '' })
    expect(markup).toContain('old-task')
    expect(markup).toContain(zh['plans.readTag'])
    // spec.md was written (writes=1) in task-a, so no read tag on that group.
    expect(markup).not.toContain(zh['plans.currentTag'])
  })
})

describe('PlanFilesSection bound plan', () => {
  it('puts the bound plan first with its four handles and the current tag', async () => {
    stubRoute({ ok: true, slug: 'task-a', dir: DIR, files: BOUND_FILES, complete: true })
    await mountWithEffects(VIEW, (host) => {
      const text = host.textContent ?? ''
      expect(text).toContain(zh['plans.currentTag'])
      for (const name of ['spec.md', 'findings.md', 'checklist.md', 'tasks.md']) {
        expect(text).toContain(name)
      }
      // The bound plan's rows are not repeated under the touched groups.
      expect(host.querySelectorAll('[data-dsh-brief-sidebar="plan-group"]')).toHaveLength(1)
      expect(host.textContent).toContain('old-task')
    })
  })

  it('degrades to the touched groups when the route is absent or negative', async () => {
    stubRoute({ ok: false, reason: 'unbound' })
    await mountWithEffects(VIEW, (host) => {
      expect(host.textContent).not.toContain(zh['plans.currentTag'])
      // Both plans are now ordinary groups, including the one the fold bound.
      expect(host.querySelectorAll('[data-dsh-brief-sidebar="plan-group"]')).toHaveLength(2)
    })
  })

  it('opens a plan handle through the session-scoped file address', async () => {
    stubRoute({ ok: true, slug: 'task-a', dir: DIR, files: BOUND_FILES, complete: true })
    await mountWithEffects(VIEW, (host) => {
      const button = host.querySelector<HTMLButtonElement>('[data-dsh-brief-sidebar="plan-file-row"] button')
      expect(button).not.toBeNull()
      act(() => { button?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })) })
      expect(OPENED).toHaveLength(1)
      expect(OPENED[0]).toContain('dsh-resource://file/session/sess-plans/')
      expect(OPENED[0]).toContain('spec.md')
    })
  })

  it('degrades rows to plain text when the sidebar opener is absent', async () => {
    stubRoute({ ok: true, slug: 'task-a', dir: DIR, files: BOUND_FILES, complete: true })
    await mountWithEffects(VIEW, (host) => {
      expect(host.querySelector('[data-dsh-brief-sidebar="plan-file-row"] button')).toBeNull()
      expect(host.textContent).toContain('spec.md')
    }, { sidebar: false })
  })
})
