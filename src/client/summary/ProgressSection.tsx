/**
 * The 进展 section's two panes: 任务 (the `todos` board) and 计划文件 (the plan
 * artifacts this session touched plus the one it bound).
 *
 * Why tabs instead of stacking: both panes answer "what is this session doing
 * and against which plan", but the board can be long, and stacking pushed the
 * plan handles below the fold of a narrow sidebar. Tabs give each the full
 * width when the reader wants it.
 *
 * The tab strip is drawn ONLY when the plan projection is live. Without it
 * there is nothing to switch to, and a one-tab strip would be chrome that
 * teaches the reader a lie; in that case the original `TodoSection` renders
 * verbatim (zero regression on older compositions).
 *
 * The inactive pane stays mounted and is hidden with `display:none`, so a fold
 * the reader opened on one pane survives a glance at the other. The whole tab
 * body renders nothing while the summary tab is hidden, which bounds the cost.
 *
 * Colours come from `--dsw-alias-*` tokens only (skin contract).
 */
import { createElement } from 'react'
import { useCallback, useState } from 'react'
import type { CSSProperties, KeyboardEvent, ReactNode } from 'react'
import type { CtxProbe } from '../use-projection'
import { useProjectionValue } from '../use-projection'
import { PLAN_FILES_KEY } from '../../projection/keys'
import { TodoSection } from '../TodoBoardTab'
import type { TodoScope } from '../TodoBoardTab'
import { PlanFilesSection } from './PlanFilesSection'
import { readPlanFiles } from './plan-files'

export interface ProgressSectionProps {
  /** The DSH locale lookup, passed down from `apply`. */
  t: (key: string) => string
  /** The client root context (the tab body's only way to reach services). */
  ctx?: CtxProbe
  /** The session this tab is scoped to. */
  scope?: TodoScope
}

/** Which pane is showing. */
export type ProgressTab = 'todos' | 'plans'

const ORDER: readonly ProgressTab[] = ['todos', 'plans']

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

/** The tab strip: flush-left, same gutter as the section headers. */
const TABS_STYLE: CSSProperties = {
  display: 'flex',
  gap: 4,
  padding: '6px 12px 0',
}

/** One tab. Selected gets a hairline of secondary label; never a colour literal. */
const TAB_STYLE: CSSProperties = {
  background: 'none',
  border: 'none',
  borderBottom: '1px solid transparent',
  font: 'inherit',
  fontSize: 12,
  color: 'var(--dsw-alias-label-tertiary)',
  cursor: 'pointer',
  padding: '4px 8px 6px',
}

const TAB_ACTIVE_STYLE: CSSProperties = {
  ...TAB_STYLE,
  borderBottom: '1px solid var(--dsw-alias-label-secondary)',
  color: 'var(--dsw-alias-label-primary)',
  fontWeight: 600,
}

/**
 * The progress section.
 * @param props - translation, client context, session scope.
 */
export function ProgressSection(props: ProgressSectionProps): ReactNode {
  const { t, ctx, scope } = props
  const [tab, setTab] = useState<ProgressTab>('todos')

  // The same read the pane makes, used only to decide whether the strip has a
  // second destination. `undefined` = no plan capability in this composition.
  const plansLive = readPlanFiles(useProjectionValue(ctx, scope?.sessionId, PLAN_FILES_KEY)) !== undefined

  const onTabsKeyDown = useCallback((event: KeyboardEvent<HTMLDivElement>): void => {
    if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
    event.preventDefault()
    const at = ORDER.indexOf(tab)
    const step = event.key === 'ArrowRight' ? 1 : ORDER.length - 1
    setTab(ORDER[(at + step) % ORDER.length])
  }, [tab])

  // No plan capability: the original single-pane section, untouched.
  if (!plansLive) return createElement(TodoSection, { t, ctx, scope })

  const tabButton = (id: ProgressTab, label: string): ReactNode => createElement(
    'button',
    {
      key: id,
      type: 'button',
      role: 'tab',
      id: `dsh-brief-progress-tab-${id}`,
      'aria-selected': tab === id,
      'aria-controls': `dsh-brief-progress-pane-${id}`,
      style: tab === id ? TAB_ACTIVE_STYLE : TAB_STYLE,
      'data-dsh-brief-sidebar': `progress-tab-${id}`,
      onClick: () => { setTab(id) },
    },
    label,
  )

  return createElement(
    'div',
    { style: SECTION_STYLE, 'data-dsh-brief-sidebar': 'progress-section-with-tabs' },
    createElement('div', { style: HEADER_STYLE }, t('section.progress')),
    createElement(
      'div',
      {
        role: 'tablist',
        'aria-label': t('section.progress'),
        style: TABS_STYLE,
        onKeyDown: onTabsKeyDown,
        'data-dsh-brief-sidebar': 'progress-tabs',
      },
      tabButton('todos', t('progress.tabTodos')),
      tabButton('plans', t('progress.tabPlans')),
    ),
    createElement(
      'div',
      {
        role: 'tabpanel',
        id: 'dsh-brief-progress-pane-todos',
        'aria-labelledby': 'dsh-brief-progress-tab-todos',
        hidden: tab !== 'todos',
        style: tab === 'todos' ? undefined : { display: 'none' },
        'data-dsh-brief-sidebar': 'progress-pane-todos',
      },
      createElement(TodoSection, { t, ctx, scope, embedded: true }),
    ),
    createElement(
      'div',
      {
        role: 'tabpanel',
        id: 'dsh-brief-progress-pane-plans',
        'aria-labelledby': 'dsh-brief-progress-tab-plans',
        hidden: tab !== 'plans',
        style: tab === 'plans' ? undefined : { display: 'none' },
        'data-dsh-brief-sidebar': 'progress-pane-plans',
      },
      createElement(PlanFilesSection, { t, ctx, scope, embedded: true }),
    ),
  )
}
