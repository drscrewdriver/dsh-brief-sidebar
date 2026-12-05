/**
 * 家族容器兜底接管的契约用例。
 *
 * 三条都必须钉住，因为它们各自对应一种真实故障：
 * 1. **无人声明时上位**——这是修好「面板整轮启动不可见且不报错」的那条路；
 * 2. **有人声明时绝不重复注册**——否则两个容器抢同一子席位，宿主直接抛，
 *    而抛错的那家会退化成残废容器（正是本轮删掉的降级）；
 * 3. **声明失败就放弃整节**（declare-or-withdraw）——注册只能发生一次，
 *    不允许出现「不带 children 的第二次尝试」。
 */
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { act, createElement, useSyncExternalStore } from 'react'
import { createRoot } from 'react-dom/client'
import { renderToStaticMarkup } from 'react-dom/server'
import {
  FAMILY_CLAIM_DELAY_MS,
  FAMILY_CLAIM_RANK,
  FamilyHostSection,
  claimFamilyHostIfOrphaned,
  projectLedger,
} from '../src/client/family-host'
import type { FamilyHostSlots, FamilyTabEntry } from '../src/client/family-host'

const CHILD = 'dsh-family.tab'

type TabsFace = {
  getSnapshot(): readonly FamilyTabEntry[]
  subscribe(listener: () => void): () => void
}

/** 一个最小槽门面替身：entries/register 可编程，register 可注入抛错。 */
function fakeSlots(options: { entries?: unknown[]; throwOnRegister?: Error } = {}) {
  const registered: { options: Record<string, unknown>; component: unknown }[] = []
  const slots: FamilyHostSlots = {
    inject: () => undefined,
    register: (opts, component) => {
      if (options.throwOnRegister !== undefined) throw options.throwOnRegister
      registered.push({ options: opts, component })
      return () => undefined
    },
    entries: () => (options.entries ?? []) as never,
    subscribe: () => () => undefined,
  }
  return { slots, registered }
}

describe('family host backstop', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  it('takes the container over when nobody declared the child slot', () => {
    const { slots, registered } = fakeSlots()
    claimFamilyHostIfOrphaned(slots, () => false, () => '起子插件设置', '[test]')
    expect(registered).toHaveLength(0)

    vi.advanceTimersByTime(FAMILY_CLAIM_DELAY_MS + 10)
    expect(registered).toHaveLength(1)
    const opts = registered[0]!.options
    expect(opts['name']).toBe('settings.section')
    expect(opts['id']).toBe('dsh-family')
    // 声明即授权：接管必须带 children，否则坐上的是一个渲染不出任何成员卡的残废节。
    expect(opts['children']).toEqual({ [CHILD]: { kind: 'list', scope: 'root' } })
    // 遮蔽优先级必须高于任何正牌 owner（TL=0 / guard=10），owner 回来时能盖住这行。
    expect(Number(opts['priority'])).toBeGreaterThan(10)
  })

  it('stays a member when the declaration is already held', () => {
    const { slots, registered } = fakeSlots()
    claimFamilyHostIfOrphaned(slots, () => true, () => '起子插件设置', '[test]')
    vi.advanceTimersByTime(FAMILY_CLAIM_DELAY_MS + 10)
    expect(registered).toHaveLength(0)
  })

  it('withdraws instead of seating a childless section when the claim throws', () => {
    const { slots, registered } = fakeSlots({ throwOnRegister: new Error('slot "dsh-family.tab" is already declared') })
    claimFamilyHostIfOrphaned(slots, () => false, () => '起子插件设置', '[test]')
    vi.advanceTimersByTime(FAMILY_CLAIM_DELAY_MS + 10)
    // 只允许一次尝试：第二次「去掉 children 再注册」就是本轮删掉的那个缺陷。
    expect(registered).toHaveLength(0)
    expect(console.warn).toHaveBeenCalledWith(expect.stringContaining('withdrawing'))
  })

  it('cancels a pending claim when the fiber unloads', () => {
    const { slots, registered } = fakeSlots()
    const dispose = claimFamilyHostIfOrphaned(slots, () => false, () => 'x', '[test]')
    dispose()
    vi.advanceTimersByTime(FAMILY_CLAIM_DELAY_MS * 2)
    expect(registered).toHaveLength(0)
  })

  it('derives its moment from the rank ladder rather than a hardcoded number', () => {
    // 断言形式本身就是派生式：不在此重复写 rank 数字（否则这个用例会成为冻结表的
    // 第三个真源 —— 改 rank 时必须连带改断言，那正是它声称要防的事）。
    expect(FAMILY_CLAIM_DELAY_MS).toBe(200 + FAMILY_CLAIM_RANK * 900)
    // 冻结表（_tools/family-rank.mjs）当前定 brief 为 rank 4。
    expect(FAMILY_CLAIM_RANK).toBe(4)
  })
})

describe('projectLedger', () => {
  it('sorts by order and resolves function labels', () => {
    const { slots } = fakeSlots({
      entries: [
        { options: { id: 'b', order: 20, label: () => '乙' } },
        { options: { id: 'a', order: 10, label: '甲' } },
      ],
    })
    expect(projectLedger(slots)).toEqual([
      { id: 'a', order: 10, label: '甲' },
      { id: 'b', order: 20, label: '乙' },
    ])
  })

  it('degrades a throwing label to the id rather than breaking the section', () => {
    const { slots } = fakeSlots({
      entries: [{ options: { id: 'bad', order: 1, label: () => { throw new Error('locale not bound') } } }],
    })
    expect(projectLedger(slots)).toEqual([{ id: 'bad', order: 1, label: 'bad' }])
  })
})

// 孤儿接管时 own 卡必须内联直挂（自宣子槽不触发自身 inject、账本恒无本卡）——
// 这三条钉住本轮修复的核心，缺任一即退化回「容器出现但 own 卡空白」。
describe('family host own-tab inline (orphan takeover mounts own card)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  function OwnCard() {
    return createElement('span', null, 'OWN-CARD')
  }

  it('claim exposes renderOwn/ownId so the takeover section can mount the own card', () => {
    const { slots, registered } = fakeSlots()
    claimFamilyHostIfOrphaned(slots, () => false, () => 'x', '[test]', { id: 'brief-sidebar', component: OwnCard, inject: () => ({}) })
    vi.advanceTimersByTime(FAMILY_CLAIM_DELAY_MS + 10)
    expect(registered).toHaveLength(1)
    const face = (registered[0]!.options['inject'] as () => Record<string, unknown>)()
    expect(face['ownId']).toBe('brief-sidebar')
    expect(typeof face['renderOwn']).toBe('function')
    const el = (face['renderOwn'] as () => { type: unknown })()
    expect(el.type).toBe(OwnCard)
  })

  it('FamilyHostSection renders the own card even when the ledger is empty', () => {
    const html = renderToStaticMarkup(
      createElement(FamilyHostSection, {
        hooks: { tabs: { getSnapshot: () => [], subscribe: () => () => {} } },
        renderOwn: () => createElement('span', null, 'OWN-CARD'),
        ownId: 'brief-sidebar',
      } as never),
    )
    expect(html).toContain('OWN-CARD')
  })

  it('dedups: own id already seated in the ledger is inlined once, never via renderSlot', () => {
    const slotCalls: string[] = []
    const html = renderToStaticMarkup(
      createElement(FamilyHostSection, {
        hooks: { tabs: { getSnapshot: () => [{ id: 'brief-sidebar', order: 30, label: 'b' }, { id: 'other', order: 40, label: 'o' }], subscribe: () => () => {} } },
        renderSlot: (_k: string, _o: unknown, opts?: { only?: string }) => {
          slotCalls.push(String(opts?.only))
          return createElement('span', null, 'LEDGER:' + String(opts?.only))
        },
        renderOwn: () => createElement('span', null, 'OWN-CARD'),
        ownId: 'brief-sidebar',
      } as never),
    )
    expect((html.match(/OWN-CARD/g) || []).length).toBe(1)
    expect(slotCalls).not.toContain('brief-sidebar')
    expect(slotCalls).toContain('other')
  })
})

// hooks.tabs 是宿主 useSyncExternalStore(WithSelector) 的快照源，必须守住 uSES 契约：
// 账本没变就给**同一个数组引用**。projectLedger 每次 map+sort 都出新数组，直接当快照
// 会让 React 在每次提交后判定「快照变了」并强制重渲 → 无限重渲 → 宿主渲染器把本节下架
// （DSH 0.2.3 壳上实测：导航行还在、点进去整页空白）。以下用例钉住这条契约。
describe('family host ledger snapshot (uSES contract)', () => {
  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })
  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
  })

  /** 走一遍孤儿接管，取出注册面上挂的 hooks.tabs。 */
  function claimedTabs(options: Parameters<typeof fakeSlots>[0] = {}): TabsFace {
    const { slots, registered } = fakeSlots(options)
    claimFamilyHostIfOrphaned(slots, () => false, () => 'x', '[test]')
    vi.advanceTimersByTime(FAMILY_CLAIM_DELAY_MS + 10)
    const face = (registered[0]!.options['inject'] as () => Record<string, unknown>)()
    return (face['hooks'] as { tabs: TabsFace }).tabs
  }

  it('returns the same array reference while the ledger is unchanged', () => {
    const tabs = claimedTabs({ entries: [{ options: { id: 'a', order: 10, label: '甲' } }] })
    const first = tabs.getSnapshot()
    expect(first).toEqual([{ id: 'a', order: 10, label: '甲' }])
    expect(tabs.getSnapshot()).toBe(first)
    expect(tabs.getSnapshot()).toBe(first)
  })

  it('swaps the reference only when the ledger content changed', () => {
    const entries: unknown[] = [{ options: { id: 'a', order: 10, label: '甲' } }]
    const tabs = claimedTabs({ entries })
    const first = tabs.getSnapshot()
    entries.push({ options: { id: 'b', order: 20, label: '乙' } })
    const second = tabs.getSnapshot()
    expect(second).not.toBe(first)
    expect(second.map(row => row.id)).toEqual(['a', 'b'])
    expect(tabs.getSnapshot()).toBe(second)
  })

  it('re-resolves label thunks: a locale change yields a new snapshot', () => {
    const text = { title: '甲' }
    const tabs = claimedTabs({ entries: [{ options: { id: 'a', order: 10, label: () => text.title } }] })
    const first = tabs.getSnapshot()
    text.title = 'A'
    const second = tabs.getSnapshot()
    expect(second).not.toBe(first)
    expect(second[0]!.label).toBe('A')
  })

  it('settles under a real useSyncExternalStore subscription instead of looping forever', () => {
    ;(globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT: boolean }).IS_REACT_ACT_ENVIRONMENT = true
    const errors = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    const tabs = claimedTabs({ entries: [{ options: { id: 'other', order: 20, label: '乙' } }] })
    const useTabs = <S>(selector: (value: readonly FamilyTabEntry[]) => S): S =>
      useSyncExternalStore(listener => tabs.subscribe(listener), () => selector(tabs.getSnapshot()))
    const host = document.createElement('div')
    const root = createRoot(host)
    try {
      act(() => {
        root.render(
          createElement(FamilyHostSection, {
            useTabs,
            renderSlot: (_key: 'dsh-family.tab', _owner?: object, opts?: { only?: string }) =>
              createElement('span', null, 'LEDGER:' + String(opts?.only)),
          } as never),
        )
      })
      expect(host.textContent).toContain('LEDGER:other')
      const logged = errors.mock.calls.map(call => call.map(String).join(' ')).join('\n')
      expect(logged).not.toContain('Maximum update depth exceeded')
    } finally {
      act(() => {
        root.unmount()
      })
      delete (globalThis as unknown as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT
    }
  })
})
