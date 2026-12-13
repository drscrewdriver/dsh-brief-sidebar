/**
 * Rendered contract of the 进展 section's two panes.
 *
 * The zero-regression rule is the important one: a composition without the
 * plan projection must render the ORIGINAL todo section — no tab strip, no
 * wrapper — because that is what every earlier host version will do. The strip
 * only exists where there is a second destination.
 */
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import type { Context } from '@deepseek-ai/cordis'
import { ProgressSection } from '../src/client/summary/ProgressSection'
import { TodoSection } from '../src/client/TodoBoardTab'
import { PLAN_FILES_KEY } from '../src/projection/keys'
import { zh } from '../src/client/locales'

const SESSION = 'sess-progress'

/** A translate stub backed by the REAL shipped dictionary. */
const t = (key: string): string => (zh as Record<string, string>)[key] ?? key

const TODOS = [
  { content: 'write the spec', status: 'completed' },
  { content: 'build the pane', status: 'in_progress' },
]

const PLANS = {
  files: [
    { path: 'E:\\w\\.agents\\plans\\task-a\\spec.md', slug: 'task-a', file: 'spec.md', reads: 1, writes: 1, lastTurn: 1 },
  ],
  total: 1,
  planSlug: '',
}

/** A context serving the todos and plan faces. */
function ctxWith(values: Record<string, unknown>): Context {
  const sessions = {
    binding: (id: string) =>
      id === SESSION
        ? {
          session: {
            projections: {
              faceOf: (key: string) => ({
                getSnapshot: () => values[key],
                subscribe: () => () => {},
              }),
            },
          },
        }
        : undefined,
    list: { getSnapshot: () => ({ byId: { [SESSION]: { cwd: 'E:\\w' } } }) },
  }
  return { get: (name: string) => (name === 'sessions' ? sessions : undefined) } as unknown as Context
}

/** Static render of the section with the given projection faces. */
function render(values: Record<string, unknown>): string {
  return renderToStaticMarkup(
    createElement(ProgressSection, { t, ctx: ctxWith(values), scope: { sessionId: SESSION } }),
  )
}

afterEach(() => { vi.unstubAllGlobals() })

describe('ProgressSection without the plan capability', () => {
  it('renders the original todo section, with no tab strip', () => {
    const markup = render({ todos: TODOS })
    expect(markup).not.toContain('role="tablist"')
    expect(markup).not.toContain('progress-tabs')
    expect(markup).toContain('write the spec')
    expect(markup).toContain(zh['section.progress'])
  })

  it('keeps the todo section standalone rendering (embedded=false) unchanged', () => {
    const standalone = renderToStaticMarkup(
      createElement(TodoSection, { t, ctx: ctxWith({ todos: TODOS }), scope: { sessionId: SESSION } }),
    )
    // The standalone slice still owns its own header.
    expect(standalone).toContain(zh['section.progress'])
  })
})

describe('ProgressSection with the plan capability', () => {
  it('draws the strip with 任务 selected by default', () => {
    const markup = render({ todos: TODOS, [PLAN_FILES_KEY]: PLANS })
    expect(markup).toContain('role="tablist"')
    expect(markup).toContain(zh['progress.tabTodos'])
    expect(markup).toContain(zh['progress.tabPlans'])
    expect(markup).toContain('aria-selected="true"')
    // The plan pane is mounted but hidden.
    expect(markup).toContain('progress-pane-plans')
    expect(markup).toContain('display:none')
    // The visible header appears once: the parent owns it, the embedded slices
    // do not repeat it (the string also appears once as the tablist aria-label).
    expect(markup.match(/>进展</g)).toHaveLength(1)
  })

  it('switches panes on click and on arrow keys', async () => {
    const host = document.createElement('div')
    document.body.append(host)
    let root: Root | undefined
    try {
      await act(async () => {
        root = createRoot(host)
        root.render(createElement(ProgressSection, { t, ctx: ctxWith({ todos: TODOS, [PLAN_FILES_KEY]: PLANS }), scope: { sessionId: SESSION } }))
      })
      const tablist = host.querySelector('[role="tablist"]')
      expect(tablist).not.toBeNull()
      const plansTab = host.querySelector<HTMLButtonElement>('[data-dsh-brief-sidebar="progress-tab-plans"]')
      expect(plansTab).not.toBeNull()
      act(() => { plansTab?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })) })
      expect(host.querySelector('[data-dsh-brief-sidebar="progress-pane-plans"]')?.getAttribute('hidden')).toBeNull()
      expect(host.querySelector('[data-dsh-brief-sidebar="progress-pane-todos"]')?.getAttribute('hidden')).not.toBeNull()
      // ArrowLeft cycles back to the first pane.
      act(() => { tablist?.dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true })) })
      expect(host.querySelector('[data-dsh-brief-sidebar="progress-pane-todos"]')?.getAttribute('hidden')).toBeNull()
    } finally {
      act(() => { root?.unmount() })
      host.remove()
    }
  })

  it('renders the todo pane content through the embedded slice', () => {
    const markup = render({ todos: TODOS, [PLAN_FILES_KEY]: PLANS })
    expect(markup).toContain('write the spec')
    expect(markup).toContain('已完成 1/2')
  })
})
