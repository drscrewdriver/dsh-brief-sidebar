import type { JSX, ReactNode } from 'react';
/** 账本条目（id/order/label，label 已解析成字符串）。 */
export interface FamilyTabEntry {
    id: string;
    order: number;
    label: string;
}
/** 只用到槽门面的这几件事，避免与 index.tsx 的类型互相拖累。 */
export interface FamilyHostSlots {
    inject: (name: string, factory: () => unknown) => unknown;
    register: (options: Record<string, unknown>, component: unknown) => unknown;
    entries: (name: string) => readonly Record<string, unknown>[];
    subscribe?: (name: string, fn: () => void) => () => void;
}
/**
 * 接管分级——唯一真源是 `mine-dsh-plugins/_tools/family-rank.mjs`（离线实测 GitHub
 * star + npm 周下载量加权）。延迟 = BASE + RANK * STEP；rank 越大越靠后兜底。
 */
export declare const FAMILY_CLAIM_RANK = 4;
/** 派生而非硬编码：改 rank 表就自动改时刻。 */
export declare const FAMILY_CLAIM_DELAY_MS: number;
type HostObservable<T> = {
    getSnapshot(): T;
    subscribe(listener: () => void): () => void;
};
export interface FamilyHostSectionProps {
    renderSlot?: (key: 'dsh-family.tab', owner?: object, opts?: {
        only?: string;
        fallback?: JSX.Element | null;
    }) => JSX.Element | null;
    useTabs?: <S>(selector: (value: readonly FamilyTabEntry[]) => S) => S;
    hooks?: {
        tabs: HostObservable<readonly FamilyTabEntry[]>;
    };
    renderContributor?: (id: string) => JSX.Element | null;
    /** 接管态内联直挂本插件自己的卡：自宣子槽不触发自身 inject（账本恒无己卡），
     * 故不能靠 renderSlot/renderContributor 取回。缺省（未传）时行为与旧一致。 */
    renderOwn?: () => ReactNode;
    /** 内联 own 行的账本 id（与账本条目去重用）；仅 renderOwn 存在时生效。 */
    ownId?: string;
}
/** 通用容器渲染：按 order 依次画出账本里每张贡献卡，不含任何"本插件特例"。 */
export declare function FamilyHostSection(props: FamilyHostSectionProps): JSX.Element;
/** 把账本条目投影成标题行：label 可能是函数，抛错退化成 id，绝不带崩整节。 */
export declare function projectLedger(slots: FamilyHostSlots): readonly FamilyTabEntry[];
/**
 * 账本的宿主可观察面（注册面上的 `hooks.tabs`）。宿主把它绑成 useSyncExternalStore
 * 快照源，所以 getSnapshot 必须守住 uSES 契约：**账本没变就返回同一个数组引用**。
 *
 * projectLedger 每次 map+sort 都产出新数组，直接当快照用会让 React 在每次提交后
 * 判定「快照变了」→ 强制重渲 → 无限重渲（Maximum update depth exceeded）→
 * 宿主渲染器捕获异常后把本节下架：导航行还在、点进去整页空白。
 *
 * 这里按内容比对：条目与文案都没变才沿用上次的引用。label 是函数，每次都重新解析，
 * 语言切换后文案变了自然换新引用，不需要额外的失效通知。
 * @param slots - 客户端槽门面。
 * @returns 稳定快照的账本观察面。
 */
export declare function createTabLedger(slots: FamilyHostSlots): HostObservable<readonly FamilyTabEntry[]>;
/**
 * 若到点仍无人声明子席位，则自己接管容器。
 * @param slots - 客户端槽门面。
 * @param isHeld - 探针：本插件的 tab 工厂是否已被执行（= 有人声明了子席位）。
 * @param label - 导航标题；家族共享节的标题，不是本插件名。
 * @param log - console 前缀（带插件名）。
 * @returns 取消定时器与撤销接管注册的 disposer。
 */
export declare function claimFamilyHostIfOrphaned(slots: FamilyHostSlots, isHeld: () => boolean, label: () => string, log: string, ownTab?: {
    id: string;
    component: unknown;
    inject?: () => Record<string, unknown>;
}): () => void;
export {};
