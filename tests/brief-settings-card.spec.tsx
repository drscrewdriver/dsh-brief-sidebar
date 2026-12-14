/**
 * The settings card, mounted at two seats from one inject factory.
 *
 * The card is the ONLY writable surface this plugin has, so the pinned facts are
 * the ones a mis-render silently breaks: the injected binder owns the copy, a
 * missing/loading `configForms` face degrades to the note instead of a crash, the
 * two switches show the SAME defaults the summary sections resolve, a read-only
 * seat disables them, and a change commits immediately through the scope.
 */
import { afterEach, beforeEach, describe, expect, it } from 'vitest'
import { act, createElement } from 'react'
import { renderToStaticMarkup } from 'react-dom/server'
import { createRoot, type Root } from 'react-dom/client'
import { BriefSettingsCard } from '../src/client/settings-card'
import type { BriefClientConfig, SettingsScope, SettingsScopeSnapshot } from '../src/client/scope-face'
import { zh } from '../src/client/locales'

const t = (key: string): string => (zh as Record<string, string>)[key] ?? key

const RECALL_ID = 'dsh-brief-sidebar-show-memory-recall'
const SLOTS_ID = 'dsh-brief-sidebar-show-memory-slots'

/** A recording config scope with the store's contract. */
function fakeScope(initial: SettingsScopeSnapshot<BriefClientConfig>): {
  scope: SettingsScope<BriefClientConfig>
  sets: Array<[string, unknown]>
} {
  const sets: Array<[string, unknown]> = []
  return {
    sets,
    scope: {
      getSnapshot: () => initial,
      subscribe: () => () => {},
      set: async (field: string, value: unknown) => { sets.push([field, value]); return true },
      unset: async () => true,
    },
  }
}

/** A ready snapshot for one stored config value. */
const ready = (value: BriefClientConfig, writable = true): SettingsScopeSnapshot<BriefClientConfig> => ({
  status: 'ready',
  value,
  revision: 2,
  writable,
})

const render = (scope?: SettingsScope<BriefClientConfig>): string =>
  renderToStaticMarkup(createElement(BriefSettingsCard, { t, ...(scope === undefined ? {} : { scope }) }))

describe('BriefSettingsCard (static)', () => {
  it('always renders the header copy from the injected binder', () => {
    const html = render()
    expect(html).toContain('data-dsh-brief-sidebar="settings-card"')
    expect(html).toContain(zh['settings.title']!)
    expect(html).toContain(zh['settings.desc']!)
  })

  it('keeps its header and shows the unavailable note when no scope is reachable', () => {
    const html = render()
    expect(html).toContain(zh['settings.unavailable']!)
    expect(html).not.toContain('type="checkbox"')
  })

  it('binds the two switches to the ids the sections resolve, with their defaults', () => {
    const html = render(fakeScope(ready({})).scope)
    expect(html).toContain(`id="${RECALL_ID}"`)
    expect(html).toContain(`id="${SLOTS_ID}"`)
    expect(html).toContain(zh['settings.memoryRecall']!)
    expect(html).toContain(zh['settings.memorySlots']!)
    // Defaults: recall on, slots off (the same resolvers the sections call).
    expect(html).toMatch(new RegExp(`id="${RECALL_ID}"[^>]*checked`))
    expect(html).not.toMatch(new RegExp(`id="${SLOTS_ID}"[^>]*checked`))
    expect(html).not.toContain('disabled')
  })

  it('reflects the stored values', () => {
    const html = render(fakeScope(ready({ showMemoryRecall: false, showMemorySlots: true })).scope)
    expect(html).not.toMatch(new RegExp(`id="${RECALL_ID}"[^>]*checked`))
    expect(html).toMatch(new RegExp(`id="${SLOTS_ID}"[^>]*checked`))
  })

  it('disables both switches and says why on a read-only seat', () => {
    const html = render(fakeScope(ready({ showMemoryRecall: true }, false)).scope)
    expect(html).toContain(zh['settings.readonly']!)
    expect(html.match(/disabled/g)?.length).toBe(2)
  })
})

let host: HTMLDivElement
let root: Root
let sets: Array<[string, unknown]>

beforeEach(() => {
  (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
  host = document.createElement('div')
  document.body.appendChild(host)
  root = createRoot(host)
  sets = []
})

afterEach(async () => {
  await act(async () => { root.unmount() })
  host.remove()
})

/** Mount the card on a ready, writable scope. */
async function mount(): Promise<void> {
  const scope = fakeScope(ready({}))
  sets = scope.sets
  await act(async () => { root.render(createElement(BriefSettingsCard, { t, scope: scope.scope })) })
}

describe('BriefSettingsCard (live)', () => {
  it('commits a switch change through the scope with the stored field name', async () => {
    await mount()
    const recall = host.querySelector<HTMLInputElement>(`#${RECALL_ID}`)
    const slots = host.querySelector<HTMLInputElement>(`#${SLOTS_ID}`)
    expect(recall, 'recall switch missing').toBeTruthy()
    expect(slots, 'slots switch missing').toBeTruthy()
    expect(recall?.checked).toBe(true)
    expect(slots?.checked).toBe(false)

    await act(async () => {
      recall?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    })
    await act(async () => {
      slots?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    })
    expect(sets).toEqual([
      ['showMemoryRecall', false],
      ['showMemorySlots', true],
    ])
  })

  it('folds its body away and back from the header', async () => {
    await mount()
    const header = host.querySelector('button')
    expect(header?.getAttribute('aria-expanded')).toBe('true')
    expect(host.querySelector('input')).toBeTruthy()

    await act(async () => {
      header?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    })
    expect(host.querySelector('button')?.getAttribute('aria-expanded')).toBe('false')
    expect(host.querySelector('input')).toBeNull()

    await act(async () => {
      host.querySelector('button')?.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }))
    })
    expect(host.querySelector('input')).toBeTruthy()
  })

  it('mounts the star row exactly once, under the card', async () => {
    await mount()
    expect(host.querySelectorAll('.dsh-star-foot').length).toBe(1)
    expect(host.querySelector('a.dsh-star-btn')?.getAttribute('href')).toBe(
      'https://github.com/drscrewdriver/dsh-brief-sidebar',
    )
  })
})
