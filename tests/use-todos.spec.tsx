/**
 * The todo projection wrapper.
 *
 * `TODOS_KEY` is the contract with `dsh-tool-todo` (the host pushes whole
 * values; the client never folds), and `useTodos` must keep the three answers
 * apart: absent capability (undefined), an empty projection ([]), and a malformed
 * frame narrowed down to its valid entries. Collapsing those three into "[]"
 * would make "the host never pushed" look like "you have no todos".
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, createElement } from 'react'
import type { ReactNode } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { TODOS_KEY, useTodos } from '../src/client/brief/use-todos'
import type { CtxProbe } from '../src/client/use-projection'

/** A probe context whose one session serves the frame under `todos`. */
function todosCtx(frame: unknown): { ctx: CtxProbe; push(next: unknown): void; keys: string[] } {
  const listeners = new Set<() => void>()
  let current = frame
  const keys: string[] = []
  const get = (key: string): unknown => {
    if (key !== 'sessions') return undefined
        return {
          binding: () => ({
            session: {
              projections: {
                faceOf: (projectionKey: string) => {
                  keys.push(projectionKey)
                  return {
                    getSnapshot: () => current,
                    subscribe: (listener: () => void) => {
                      listeners.add(listener)
                      return () => { listeners.delete(listener) }
                    },
                  }
                },
              },
            },
          }),
        }
    }
  return {
    ctx: { get: get as unknown as CtxProbe['get'] },
    push(next: unknown) {
      current = next
      for (const listener of [...listeners]) listener()
    },
    keys,
  }
}

let host: HTMLDivElement
let root: Root

/** One component that renders the hook result as JSON. */
function List(props: { ctx: CtxProbe | undefined; sessionId: string | undefined }): ReactNode {
  const todos = useTodos(props.ctx, props.sessionId)
  return createElement('span', { 'data-probe': 'todos' }, JSON.stringify(todos === undefined ? 'absent' : todos))
}

const shown = (): string => host.querySelector('[data-probe="todos"]')?.textContent ?? '(missing)'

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

describe('useTodos', () => {
  it('reads the projection key registered by dsh-tool-todo', () => {
    expect(TODOS_KEY).toBe('todos')
  })

  it('keeps absent, empty and malformed frames apart', async () => {
    await act(async () => { root.render(createElement(List, { ctx: undefined, sessionId: undefined })) })
    expect(shown()).toBe('"absent"')

    const { ctx, push } = todosCtx(null)
    await act(async () => { root.render(createElement(List, { ctx, sessionId: 's1' })) })
    expect(shown()).toBe('[]')

    await act(async () => { push({ not: 'a list' }) })
    expect(shown()).toBe('"absent"')
  })

  it('narrows each entry and drops the malformed ones', async () => {
    const frame = [
      { content: '写测试', status: 'pending' },
      { content: '跑门禁', status: 'in_progress' },
      { content: '完成', status: 'completed' },
      { content: 42, status: 'pending' },
      { content: '无状态' },
      { content: '坏状态', status: 'bogus' },
      null,
    ]
    const { ctx, keys } = todosCtx(frame)
    await act(async () => { root.render(createElement(List, { ctx, sessionId: 's1' })) })
    expect(JSON.parse(shown())).toEqual([
      { content: '写测试', status: 'pending' },
      { content: '跑门禁', status: 'in_progress' },
      { content: '完成', status: 'completed' },
    ])
    expect(keys).toEqual(['todos'])
  })

  it('follows a pushed frame without refetching', async () => {
    const { ctx, push, keys } = todosCtx([{ content: 'a', status: 'pending' }])
    await act(async () => { root.render(createElement(List, { ctx, sessionId: 's1' })) })
    expect(JSON.parse(shown())).toHaveLength(1)
    await act(async () => {
      push([
        { content: 'a', status: 'completed' },
        { content: 'b', status: 'pending' },
      ])
    })
    expect(JSON.parse(shown())).toEqual([
      { content: 'a', status: 'completed' },
      { content: 'b', status: 'pending' },
    ])
    expect(keys).toEqual(['todos'])
  })
})
