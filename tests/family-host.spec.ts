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

// 宿主把 hooks.tabs 交给 `useSyncExternalStoreWithSelector`。uSES 的硬契约是「数据未变
// 必须返回同一引用」：旧实现每次 getSnapshot 都 map+sort 出新数组 → uSES 判定 store 变了
// → 强制重渲 → 再取快照又是新数组 → `Maximum update depth exceeded` → 宿主把该
// settings.section 下架，导航行残留成空白页。这四条钉住修复。
describe('family host ledger snapshot (uSES contract)', () => {
  interface TabsFace {
    getSnapshot: () => readonly FamilyTabEntry[]
    subscribe: (listener: () => void) => () => void
  }

  /** 走真实接管路径取注册面上的 hooks.tabs —— 而不是直接 new 一个账本。 */
  function claimedTabs(entries: () => unknown[]): TabsFace {
    const registered: { options: Record<string, unknown> }[] = []
    const slots: FamilyHostSlots = {
      inject: () => undefined,
      register: (opts) => {
        registered.push({ options: opts })
        return () => undefined
      },
      entries: () => entries() as never,
      subscribe: () => () => undefined,
    }
    claimFamilyHostIfOrphaned(slots, () => false, () => 'x', '[test]')
    vi.advanceTimersByTime(FAMILY_CLAIM_DELAY_MS + 10)
    expect(registered).toHaveLength(1)
    const face = (registered[0]!.options['inject'] as () => Record<string, unknown>)()
    return (face['hooks'] as { tabs: TabsFace }).tabs
  }

  beforeEach(() => {
    vi.useFakeTimers()
    vi.spyOn(console, 'warn').mockImplementation(() => undefined)
  })

  afterEach(() => {
    vi.useRealTimers()
    vi.restoreAllMocks()
    delete (globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT
  })

  it('returns the same array reference while the ledger content is unchanged', () => {
    const tabs = claimedTabs(() => [{ options: { id: 'a', order: 10, label: '甲' } }])
    const first = tabs.getSnapshot()
    expect(tabs.getSnapshot()).toBe(first)
    // 内容相同的另一次求值（entries 每次都吐出新的对象数组）也必须沿用旧引用。
    expect(tabs.getSnapshot()).toBe(first)
  })

  it('replaces the reference only when the content actually changes', () => {
    let entries: unknown[] = [{ options: { id: 'a', order: 10, label: '甲' } }]
    const tabs = claimedTabs(() => entries)
    const before = tabs.getSnapshot()
    expect(tabs.getSnapshot()).toBe(before)

    entries = [{ options: { id: 'a', order: 10, label: '甲' } }, { options: { id: 'b', order: 20, label: '乙' } }]
    const grown = tabs.getSnapshot()
    expect(grown).not.toBe(before)
    expect(grown.map(entry => entry.id)).toEqual(['a', 'b'])

    // order 变化同样算内容变化（否则重排不会重渲）。
    entries = [{ options: { id: 'a', order: 30, label: '甲' } }, { options: { id: 'b', order: 20, label: '乙' } }]
    const reordered = tabs.getSnapshot()
    expect(reordered).not.toBe(grown)
    expect(reordered.map(entry => entry.id)).toEqual(['b', 'a'])
  })

  it('re-resolves function labels on every snapshot, so a locale switch yields a new reference', () => {
    let title = '甲'
    const tabs = claimedTabs(() => [{ options: { id: 'a', order: 10, label: () => title } }])
    const first = tabs.getSnapshot()
    expect(first[0]!.label).toBe('甲')

    title = '甲(A)'
    const second = tabs.getSnapshot()
    expect(second).not.toBe(first)
    expect(second[0]!.label).toBe('甲(A)')
  })

  it('mounts against real useSyncExternalStore without thrashing (regression: section dropped blank)', () => {
    const tabs = claimedTabs(() => [{ options: { id: 'a', order: 10, label: '甲' } }])
    ;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true

    const container = document.createElement('div')
    let renders = 0
    function Probe() {
      const value = useSyncExternalStore(listener => tabs.subscribe(listener), () => tabs.getSnapshot())
      renders += 1
      return createElement('span', null, value.map(entry => entry.label).join(','))
    }

    // 旧实现下这次 act 直接抛 `Maximum update depth exceeded`：React 在提交阶段反复
    // 判定 store 变了，正是宿主渲染器捕获后下架整节的现场。
    const root = createRoot(container)
    act(() => { root.render(createElement(Probe)) })
    expect(container.textContent).toBe('甲')

    act(() => { root.render(createElement(Probe)) })
    expect(container.textContent).toBe('甲')
    // 守卫：不重渲即稳定（旧实现的循环会让这个数字爆掉或直接抛错）。
    expect(renders).toBeLessThanOrEqual(4)

    act(() => { root.unmount() })
  })
})
