/**
 * Pure-function contract of the deliverables read side.
 *
 * These tests pin the read-side semantics of the `dshSummaryDeliverables`
 * projection: `undefined` means the capability is absent (the section hides),
 * and a view means the projection is live — an all-zero view IS the empty
 * state, because the unit publishes as soon as it registers. The codeplan
 * classifier must accept both separator spellings, since produced paths keep
 * the exact spelling the tool received.
 */
import { describe, expect, it } from 'vitest'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import type { Context } from '@deepseek-ai/cordis'
import { basename, historyPaths, isCodeplanPath, readDeliverables, splitCodeplanPath } from '../src/client/summary/deliverables'
import { DeliverablesSection } from '../src/client/summary/DeliverablesSection'
import { expandCount, zh } from '../src/client/locales'
import { DELIVERABLES_KEY } from '../src/projection/keys'

describe('readDeliverables', () => {
  it('treats an absent value as capability-absent', () => {
    expect(readDeliverables(undefined)).toBeUndefined()
    expect(readDeliverables(null)).toBeUndefined()
  })

  it('treats shape drift as capability-absent instead of throwing', () => {
    expect(readDeliverables('nonsense')).toBeUndefined()
    expect(readDeliverables(42)).toBeUndefined()
    expect(readDeliverables([])).toBeUndefined()
    expect(readDeliverables({})).toBeUndefined()
    expect(readDeliverables({ latest: null })).toBeUndefined()
    expect(readDeliverables({ latest: 7, sessionPaths: [], sessionTotal: 0 })).toBeUndefined()
  })

  it('keeps a well-formed view, including the all-zero empty state', () => {
    expect(readDeliverables({ latest: null, sessionPaths: [], sessionTotal: 0 })).toEqual({
      latest: null,
      sessionPaths: [],
      sessionTotal: 0,
    })
  })

  it('keeps paths verbatim and drops malformed list entries', () => {
    expect(
      readDeliverables({
        latest: { turn: 3, paths: ['a.md', 42, null] },
        sessionPaths: ['a.md', {}, 'b.md'],
        sessionTotal: 2,
      }),
    ).toEqual({
      latest: { turn: 3, paths: ['a.md', 42, null] },
      sessionPaths: ['a.md', 'b.md'],
      sessionTotal: 2,
    })
  })
})

describe('codeplan classification', () => {
  it('recognizes both separator spellings', () => {
    expect(isCodeplanPath('E:\\w\\.agents\\plans\\task-a\\spec.md')).toBe(true)
    expect(isCodeplanPath('E:/w/.agents/plans/task-a/spec.md')).toBe(true)
    expect(isCodeplanPath('out/report.html')).toBe(false)
    expect(isCodeplanPath('E:\\w\\.agents\\plans-other\\x.md')).toBe(false)
  })

  it('splits task name and file name from either spelling', () => {
    expect(splitCodeplanPath('E:\\w\\.agents\\plans\\my-task\\spec.md')).toEqual({
      task: 'my-task',
      file: 'spec.md',
    })
    expect(splitCodeplanPath('E:/w/.agents/plans/my-task/nested/findings.md')).toEqual({
      task: 'my-task',
      file: 'nested/findings.md',
    })
  })

  it('rejects paths without a task folder or a file beneath it', () => {
    expect(splitCodeplanPath('out/report.html')).toBeNull()
    expect(splitCodeplanPath('.agents/plans/')).toBeNull()
    expect(splitCodeplanPath('E:\\w\\.agents\\plans\\task-only\\')).toBeNull()
  })

  it('returns the basename under either separator', () => {
    expect(basename('E:\\w\\.agents\\plans\\t\\tasks.md')).toBe('tasks.md')
    expect(basename('out/report.html')).toBe('report.html')
    expect(basename('plain')).toBe('plain')
  })
})

describe('historyPaths 分层去重', () => {
  it('活跃路径(分隔符不敏感)不进折叠区,保持最近在前顺序', () => {
    expect(
      historyPaths(
        ['E:\\w\\new.md', 'E:/w/old.md', 'E:\\w\\sub\\x.ts'],
        ['E:/w/new.md'],
      ),
    ).toEqual(['E:/w/old.md', 'E:\\w\\sub\\x.ts'])
  })

  it('空活跃集 = 全部为历史', () => {
    expect(historyPaths(['a.md', 'b.md'], [])).toEqual(['a.md', 'b.md'])
  })
});

/**
 * 本回合文件折叠：一个忙碌的回合会改十几个文件，全列出来会把历史组挤出视野。
 * 折的是显示、不是数据——组标题仍报全量条数，折叠行只说收起了几条。
 */
describe('DeliverablesSection current-turn fold', () => {
  const SESSION = 'sess-current-fold'
  const t = (key: string): string => (zh as Record<string, string>)[key] ?? key

  /** A context serving one projection face, keyed by the deliverables key. */
  function ctxWith(value: unknown): Context {
    const sessions = {
      binding: (id: string) =>
        id === SESSION
          ? {
            session: {
              projections: {
                faceOf: (key: string) => ({
                  getSnapshot: () => (key === DELIVERABLES_KEY ? value : undefined),
                  subscribe: () => () => {},
                }),
              },
            },
          }
          : undefined,
    }
    return { get: (name: string) => (name === 'sessions' ? sessions : undefined) } as unknown as Context
  }

  /** One turn's view with `count` produced paths. */
  function view(turn: number, count: number, prefix: string) {
    const paths = Array.from({ length: count }, (_, index) => `${prefix}-${String(index + 1).padStart(2, '0')}.md`)
    return { latest: { turn, paths }, sessionPaths: paths, sessionTotal: count }
  }

  /** Mount the section in a fresh host, run the assertions, then unmount. */
  function withSection(value: unknown, run: (element: HTMLElement, root: Root) => void): void {
    const host = document.createElement('div')
    document.body.append(host)
    let root: Root | undefined
    try {
      act(() => {
        root = createRoot(host)
        root.render(createElement(DeliverablesSection, {
          t,
          ctx: ctxWith(value),
          scope: { sessionId: SESSION },
        }))
      })
      run(host, root as Root)
    } finally {
      act(() => { root?.unmount() })
      host.remove()
    }
  }

  it('previews the newest five current-turn files and counts the rest', () => {
    withSection(view(7, 12, 'f'), (element) => {
      expect(element.querySelectorAll('li')).toHaveLength(5)
      expect(element.textContent).toContain('f-05.md')
      expect(element.textContent).not.toContain('f-06.md')
      // 组标题报全量 12，折叠行报剩下的 7。
      expect(element.textContent).toContain(expandCount(zh['deliverables.currentTurn'], 12))
      expect(element.textContent).toContain(expandCount(zh['deliverables.historyMore'], 7))
    })
  })

  it('reveals every file when the fold is opened, and folds it back', () => {
    withSection(view(7, 12, 'f'), (element) => {
      const toggle = () => element.querySelector('[data-dsh-brief-sidebar="deliverables-current-more"]')
      act(() => { toggle()?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })) })
      expect(element.querySelectorAll('li')).toHaveLength(12)
      expect(element.textContent).toContain('f-12.md')
      expect(element.textContent).toContain(zh['deliverables.collapse'])
      act(() => { toggle()?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true })) })
      expect(element.querySelectorAll('li')).toHaveLength(5)
      expect(element.textContent).not.toContain('f-12.md')
    })
  })

  it('resets the fold when a new turn starts', () => {
    withSection(view(7, 12, 'f'), (element, root) => {
      act(() => {
        element.querySelector('[data-dsh-brief-sidebar="deliverables-current-more"]')
          ?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
      })
      expect(element.querySelectorAll('li')).toHaveLength(12)
      act(() => {
        root.render(createElement(DeliverablesSection, {
          t,
          ctx: ctxWith(view(8, 12, 'g')),
          scope: { sessionId: SESSION },
        }))
      })
      // 新回合从收起态开始：旧回合的“我展开过”不跟着搬过去。
      expect(element.querySelectorAll('li')).toHaveLength(5)
      expect(element.textContent).toContain('g-05.md')
    })
  })

  it('offers no fold when the turn fits the preview', () => {
    withSection(view(7, 3, 'h'), (element) => {
      expect(element.querySelectorAll('li')).toHaveLength(3)
      expect(element.querySelector('[data-dsh-brief-sidebar="deliverables-current-more"]')).toBeNull()
    })
  })
});
