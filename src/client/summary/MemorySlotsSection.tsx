/**
 * The memory-slots section: the `memorySlots` projection drawn as the third
 * part of the summary tab (fixed last: 进展 → 产物 → 记忆).
 *
 * TWO gates, both fail-open to "hidden", so a host without dsh-prime-memory
 * paints nothing here:
 *
 * 1. **The switch.** This plugin's entry config (`configForms` → entry
 *    `dsh-brief-sidebar`, field `showMemorySlots`, default OFF — the pinned
 *    list moved out of the summary pane's way in favour of the session-recall
 *    section). When the config face cannot answer (service absent, scope not
 *    ready, field unset) the default applies — see `scope-face.ts`.
 * 2. **The capability.** The `memorySlots` projection must exist for the
 *    session; `undefined` hides the section entirely, exactly like the
 *    optional deliverables section.
 *
 * Colours come from `--dsw-alias-*` tokens only (skin contract, enforced by
 * `tests/purity.spec.ts`).
 */
import { createElement, useCallback } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { CtxProbe } from '../use-projection'
import {
  MEMORY_SLOTS_KEY,
  readSlots,
  truncateBody,
} from './memory-slots'
import type { MemorySlotView, MemorySlotsView } from './memory-slots'
import { resolveShowMemorySlots } from '../scope-face'
import { useConfigFlag } from './use-config-flag'
import { useProjectionValue } from '../use-projection'
import { expandCount } from '../locales'
import { openMemoryTab } from '../memory-tab'

export interface MemorySlotsSectionProps {
  /** The DSH locale lookup, passed down from `apply`. */
  t: (key: string) => string
  /** The client root context (the tab body's only way to reach services). */
  ctx?: CtxProbe
  /** The session this tab is scoped to. */
  scope?: { readonly sessionId?: string }
}

const SECTION_STYLE: CSSProperties = {
  flexShrink: 0,
  borderBottom: '1px solid var(--dsw-alias-border-secondary)',
}

const HEADER_STYLE: CSSProperties = {
  padding: '10px 12px 0',
  color: 'var(--dsw-alias-label-secondary)',
  fontSize: 12,
  fontWeight: 600,
}

const LIST_STYLE: CSSProperties = {
  listStyle: 'none',
  margin: 0,
  padding: '6px 0',
  display: 'flex',
  flexDirection: 'column',
}

const ROW_STYLE: CSSProperties = {
  display: 'flex',
  alignItems: 'flex-start',
  gap: 8,
  padding: '6px 12px',
}

const TITLE_STYLE: CSSProperties = {
  minWidth: 0,
  overflowWrap: 'anywhere',
  color: 'var(--dsw-alias-label-secondary)',
}

const META_STYLE: CSSProperties = {
  flexShrink: 0,
  color: 'var(--dsw-alias-label-tertiary)',
  fontSize: 11,
  lineHeight: '18px',
  whiteSpace: 'nowrap',
}

/** The kind pill: same form as the codeplan pill, tertiary emphasis. */
const KIND_STYLE: CSSProperties = {
  flexShrink: 0,
  color: 'var(--dsw-alias-label-tertiary)',
  border: '1px solid var(--dsw-alias-label-tertiary)',
  borderRadius: 999,
  padding: '0 6px',
  fontSize: 11,
  lineHeight: '16px',
  whiteSpace: 'nowrap',
}

/** The status pill: filled tint for an open slot, plain text otherwise. */
const STATUS_OPEN_STYLE: CSSProperties = {
  flexShrink: 0,
  color: 'var(--dsw-alias-label-primary)',
  border: '1px solid var(--dsw-alias-label-secondary)',
  borderRadius: 999,
  padding: '0 6px',
  fontSize: 11,
  lineHeight: '16px',
  whiteSpace: 'nowrap',
}

const STATUS_SETTLED_STYLE: CSSProperties = {
  ...STATUS_OPEN_STYLE,
  color: 'var(--dsw-alias-label-tertiary)',
  border: '1px solid var(--dsw-alias-label-tertiary)',
}

const BODY_STYLE: CSSProperties = {
  margin: 0,
  minWidth: 0,
  overflowWrap: 'anywhere',
  color: 'var(--dsw-alias-label-tertiary)',
  fontSize: 12,
  lineHeight: '18px',
}

const REFS_STYLE: CSSProperties = {
  ...BODY_STYLE,
  fontSize: 11,
}

const TOTAL_STYLE: CSSProperties = {
  padding: '6px 12px 10px',
  color: 'var(--dsw-alias-label-tertiary)',
  fontSize: 12,
}

const EMPTY_STYLE: CSSProperties = {
  margin: '0 auto',
  padding: 24,
  maxWidth: 460,
  textAlign: 'center',
  color: 'var(--dsw-alias-label-tertiary)',
  lineHeight: 1.7,
  fontSize: 12,
}

/** Locale key per known slot status; unknown statuses fall back to the raw wire value. */
const STATUS_KEY: Record<string, string> = {
  open: 'slots.status.open',
  done: 'slots.status.done',
  dropped: 'slots.status.dropped',
  expired: 'slots.status.expired',
}

/** The “查看” button beside a mem_* refView. */
const VIEW_BTN_STYLE: CSSProperties = {
  display: 'inline-block',
  marginLeft: 6,
  padding: '0 4px',
  fontSize: 10,
  lineHeight: '14px',
  color: 'var(--dsw-alias-label-secondary)',
  border: '1px solid var(--dsw-alias-border-secondary)',
  borderRadius: 3,
  cursor: 'pointer',
  background: 'none',
  verticalAlign: 'middle',
}

/**
 * One slot row: kind pill, title (full body rides the tooltip), status pill,
 * priority; body line underneath when the wire view carries it; refs as
 * resolved 名称简述 (record_id → title) with a 「查看」 button for mem_* refs.
 */
function SlotRow(props: { slot: MemorySlotView; t: (key: string) => string; onViewMemory?: (ref: string) => void }): ReactNode {
  const { slot, t, onViewMemory } = props
  const statusLabel = STATUS_KEY[slot.status] === undefined ? slot.status : t(STATUS_KEY[slot.status])
  const title = slot.body === undefined ? slot.title : `${slot.title} — ${slot.body}`
  const refsLine = slot.refViews !== undefined
    ? slot.refViews.map((view) => view.title).join(' · ')
    : slot.refs !== undefined
      ? slot.refs.join(' · ')
      : undefined
  return createElement(
    'li',
    { style: ROW_STYLE },
    createElement('span', { style: KIND_STYLE }, slot.kind),
    createElement(
      'div',
      { style: { minWidth: 0, flex: '1 1 auto', display: 'flex', flexDirection: 'column', gap: 2 } },
      createElement('span', { style: TITLE_STYLE, title }, slot.title),
      slot.body !== undefined && createElement('p', { style: BODY_STYLE }, truncateBody(slot.body)),
      refsLine !== undefined
        && createElement(
          'p',
          {
            style: REFS_STYLE,
            title: slot.refs !== undefined ? slot.refs.join('\n') : undefined,
          },
          ...(slot.refViews !== undefined
            ? slot.refViews.flatMap((view) => {
              const nodes: ReactNode[] = [view.title]
              if (view.ref.startsWith('mem_') && onViewMemory !== undefined) {
                nodes.push(createElement('button', {
                  key: `view-${view.ref}`,
                  type: 'button' as const,
                  style: VIEW_BTN_STYLE,
                  onClick: (e: { stopPropagation(): void }) => { e.stopPropagation(); onViewMemory(view.ref) },
                }, t('slots.viewMemory')))
              }
              return nodes
            }).flatMap((node, i) => i === 0 ? [node] : [' · ', node])
            : [refsLine]),
        ),
    ),
    createElement('span', { style: META_STYLE }, `P${slot.priority}`),
    createElement(
      'span',
      { style: slot.status === 'open' ? STATUS_OPEN_STYLE : STATUS_SETTLED_STYLE },
      statusLabel,
    ),
  )
}

/**
 * Subscribe to this plugin's entry config and resolve the slots switch.
 * Plumbing lives in `use-config-flag`; the default (off) lives in the resolver.
 *
 * @param ctx - the client root context handed to the tab body.
 * @returns whether the memory-slots section may render at all.
 */
export function useShowMemorySlots(ctx: CtxProbe | undefined): boolean {
  return useConfigFlag(ctx, resolveShowMemorySlots)
}

/**
 * The memory-slots section. Both hooks run unconditionally (a conditional
 * hook order would break the moment the switch flips); the switch only
 * decides whether the resolved view paints.
 * @param props - translation, client context, session scope.
 */
export function MemorySlotsSection(props: MemorySlotsSectionProps): ReactNode {
  const { t, ctx, scope } = props

  const show = useShowMemorySlots(ctx)
  const view: MemorySlotsView | undefined = readSlots(
    useProjectionValue(ctx, scope?.sessionId, MEMORY_SLOTS_KEY),
  )

  // 查看按钮的 opener：经模块级 openMemoryTab 走 betterSidebar.openTab，完全绕过文件系统。
  const onViewMemory = useCallback((ref: string) => {
    openMemoryTab(ref)
  }, [])

  // Switched off at the settings faces — the section is willed away, not
  // empty (an empty state would claim prime-memory answered when the user
  // simply closed the section).
  if (show === false) return null

  // Capability absent (prime-memory not in the composition, no frame yet) —
  // hide, don't nag; the memory panel remains the write surface.
  if (view === undefined) return null

  if (view.slots.length === 0) {
    return createElement(
      'div',
      { style: SECTION_STYLE, 'data-dsh-brief-sidebar': 'memory-slots-section' },
      createElement('div', { style: HEADER_STYLE }, t('section.memorySlots')),
      createElement(
        'div',
        { style: EMPTY_STYLE },
        createElement('div', { style: { marginBottom: 6, color: 'var(--dsw-alias-label-secondary)' } }, t('slots.empty')),
        createElement('div', null, t('slots.emptyHint')),
      ),
    )
  }

  return createElement(
    'div',
    { style: SECTION_STYLE, 'data-dsh-brief-sidebar': 'memory-slots-section' },
    createElement('div', { style: HEADER_STYLE }, t('section.memorySlots')),
    createElement(
      'ul',
      { style: LIST_STYLE },
      view.slots.map(slot => createElement(SlotRow, { key: slot.id, slot, t, onViewMemory })),
    ),
    createElement(
      'div',
      { style: TOTAL_STYLE },
      expandCount(t('slots.openCount'), view.openCount),
    ),
  )
}
