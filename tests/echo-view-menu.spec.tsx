/**
 * 「查看 ▾」 for one echo row.
 *
 * The control is a cross-bundle deep link with three targets (this plugin's
 * viewer, spirit's 条目 page, spirit's 星图). What a reader asked for: the chip is
 * a menu, the menu opens beside the row without stealing the row's own click,
 * and a refusal from the spirit owner lands as a readable tooltip instead of a
 * dead click. Those are the assertions here.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, createElement } from 'react'
import { createRoot, type Root } from 'react-dom/client'
import { EchoViewMenu } from '../src/client/summary/EchoViewMenu'
import { ECHO_VIEWER_TAB, setOpenTab, type OpenTabSeed } from '../src/client/memory-tab'
import { SPIRIT_OPEN_EVENT } from '../src/client/spirit-open'
import { zh } from '../src/client/locales'

const t = (key: string): string => (zh as Record<string, string>)[key] ?? key

let host: HTMLDivElement
let root: Root
let seeds: OpenTabSeed[]
let targets: string[]
let rowClicks: number
let offListener: (() => void) | undefined

/** Answer every spirit open request like the panel owner would. */
function answerWith(answer: (detail: { target: string; ack?: unknown }, event: Event) => void): void {
  const onOpen = (event: Event): void => {
    const detail = (event as CustomEvent<{ target: string; ack?: unknown }>).detail
    targets.push(detail.target)
    answer(detail, event)
  }
  window.addEventListener(SPIRIT_OPEN_EVENT, onOpen)
  offListener = () => { window.removeEventListener(SPIRIT_OPEN_EVENT, onOpen) }
}

/** Mount the menu inside a click-recording row wrapper. */
function mount(props: { sessionId?: string; echoId?: string; label?: string } = {}): void {
  const menu = createElement(EchoViewMenu, {
    t,
    ...(props.sessionId === undefined ? {} : { sessionId: props.sessionId }),
    ...(props.echoId === undefined ? {} : { echoId: props.echoId }),
    ...(props.label === undefined ? {} : { label: props.label }),
  })
  act(() => {
    root.render(createElement('div', { onClick: () => { rowClicks += 1 } }, menu))
  })
}

const trigger = (): HTMLButtonElement => {
  const button = host.querySelector('button')
  expect(button, 'trigger missing').toBeTruthy()
  return button as HTMLButtonElement
}

const item = (mode: 'original' | 'entry' | 'graph'): Element | null =>
  host.querySelector(`[data-dsh-brief-sidebar="echo-view-${mode}"]`)

async function press(el: Element | null | undefined): Promise<void> {
  expect(el, 'target element missing').toBeTruthy()
  await act(async () => {
    (el as Element).dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
  })
}

beforeEach(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  seeds = []
  targets = []
  rowClicks = 0
  setOpenTab((seed) => { seeds.push(seed) })
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
})

afterEach(async () => {
  offListener?.()
  offListener = undefined
  setOpenTab(() => {})
  await act(async () => { root.unmount() })
  host.remove()
})

describe('EchoViewMenu', () => {
  it('starts folded, with the caret copy and the section-level marker', () => {
    mount()
    expect(trigger().getAttribute('aria-expanded')).toBe('false')
    expect(trigger().textContent).toBe(`${zh['echo.viewMenu']} ▾`)
    expect(host.querySelector('[data-dsh-brief-sidebar="echo-view-menu"]')).toBeTruthy()
    expect(item('original')).toBeNull()
  })

  it('marks a row-scoped menu and honours an explicit label', () => {
    mount({ echoId: 'e-1', label: '看' })
    expect(host.querySelector('[data-dsh-brief-sidebar="echo-view-row-menu"]')).toBeTruthy()
    expect(trigger().textContent).toBe('看 ▾')
  })

  it('opens the three targets, and never lets a click reach the row', async () => {
    mount({ echoId: 'e-1' })
    await press(trigger())
    expect(trigger().getAttribute('aria-expanded')).toBe('true')
    expect(item('original')?.textContent).toBe(zh['echo.openOriginal'])
    expect(item('entry')?.textContent).toBe(zh['echo.goto'])
    expect(item('graph')?.textContent).toBe(zh['echo.gotoGraph'])
    expect(rowClicks).toBe(0)
  })

  it('opens this plugin\'s viewer with the session-scoped path, and folds', async () => {
    mount({ sessionId: 'sess-1', echoId: 'echo-123' })
    await press(trigger())
    await press(item('original'))
    expect(seeds).toEqual([{ type: ECHO_VIEWER_TAB, path: 'sess-1|echo-123', title: 'echo-123' }])
    expect(targets).toEqual([])
    expect(item('original')).toBeNull()
    expect(rowClicks).toBe(0)
  })

  it('hands 条目 and 星图 to spirit as two different pages', async () => {
    answerWith((_detail, event) => { event.preventDefault() })
    mount({ echoId: 'e-1' })
    await press(trigger())
    await press(item('entry'))
    await press(trigger())
    await press(item('graph'))
    expect(targets).toEqual(['echo', 'graph'])
    expect(item('graph')).toBeNull()
  })

  it('turns a refusal into a readable tooltip instead of a dead click', async () => {
    answerWith((detail) => { detail.ack = { ok: false, reason: 'absent' } })
    mount({ echoId: 'e-1' })
    await press(trigger())
    await press(item('entry'))
    expect(trigger().getAttribute('title')).toContain(zh['echo.gotoFail'])
    expect(trigger().getAttribute('title')).toContain('absent')
  })

  it('closes on Escape and on an outside mousedown, but not on an inside one', async () => {
    mount({ echoId: 'e-1' })
    await press(trigger())
    await act(async () => {
      trigger().dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape', bubbles: true }))
    })
    expect(item('entry')).toBeNull()

    await press(trigger())
    await act(async () => {
      trigger().dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    })
    expect(item('entry')).toBeTruthy()

    await act(async () => {
      document.body.dispatchEvent(new MouseEvent('mousedown', { bubbles: true, cancelable: true }))
    })
    expect(item('entry')).toBeNull()
  })
})
