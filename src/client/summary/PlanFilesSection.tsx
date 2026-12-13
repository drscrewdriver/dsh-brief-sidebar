/**
 * The plan-files pane: the plan this session is working to, plus the plan
 * artifacts it has actually touched.
 *
 * Two sources, deliberately layered:
 *
 * 1. **The bound plan** (`/progress plan <slug>`, resolved through the optional
 *    host route). When the route confirms the directory AND all four artifacts
 *    exist, the four handles come first — that is the strongest statement this
 *    section can make: "this is the plan, and its artifact set is complete".
 *    The route is optional; without it this half is simply empty and the
 *    touched-files groups below still carry the pane.
 * 2. **The touched files** (the `dshSummaryPlanFiles` projection). Grouped by
 *    plan directory, most recently touched first. A file this session only
 *    READ is tagged so the reader does not mistake it for something the model
 *    wrote this session.
 *
 * The bound plan's files are excluded from the groups below: they are the same
 * four rows, and printing them twice would suggest two different facts.
 *
 * Colours come from `--dsw-alias-*` tokens only (skin contract).
 */
import { createElement } from 'react'
import { useEffect, useState } from 'react'
import type { CSSProperties, ReactNode } from 'react'
import type { CtxProbe } from '../use-projection'
import { useProjectionValue } from '../use-projection'
import { PLAN_FILES_KEY } from '../../projection/keys'
import type { PlanFileView } from '../../projection/keys'
import { sidebarFileOpener } from '../file-open'
import { Notice } from '../TodoBoardTab'
import { GroupHeader } from './FoldToggle'
import { fetchBoundPlan, groupPlanFiles, readPlanFiles } from './plan-files'
import type { BoundPlanView } from './plan-files'

export interface PlanFilesSectionProps {
  /** The DSH locale lookup, passed down from `apply`. */
  t: (key: string) => string
  /** The client root context (the tab body's only way to reach services). */
  ctx?: CtxProbe
  /** The session this tab is scoped to. */
  scope?: { readonly sessionId?: string }
  /** True when a parent section already drew the header and the border. */
  embedded?: boolean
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

const PATH_STYLE: CSSProperties = {
  minWidth: 0,
  overflowWrap: 'anywhere',
  color: 'var(--dsw-alias-label-secondary)',
}

/** Row-as-button reset: the row itself is the click target. */
const BUTTON_STYLE: CSSProperties = {
  ...PATH_STYLE,
  background: 'none',
  border: 'none',
  font: 'inherit',
  fontSize: 'inherit',
  padding: 0,
  textAlign: 'left',
  cursor: 'pointer',
}

/** The quiet pill: 「当前」(bound plan) and 「已读」(read-only file). */
const TAG_STYLE: CSSProperties = {
  flexShrink: 0,
  color: 'var(--dsw-alias-label-tertiary)',
  border: '1px solid var(--dsw-alias-label-tertiary)',
  borderRadius: 999,
  padding: '0 6px',
  fontSize: 11,
  lineHeight: '16px',
  whiteSpace: 'nowrap',
}

/** A missing artifact is still listed, struck through so the gap is visible. */
const MISSING_STYLE: CSSProperties = {
  ...PATH_STYLE,
  color: 'var(--dsw-alias-label-tertiary)',
  textDecoration: 'line-through',
}

/**
 * One artifact row. A file that exists becomes a button routed to the Sidebar
 * preview when the opener is available; otherwise it degrades to plain text.
 */
function FileRow(props: {
  label: string
  path: string
  missing?: boolean
  tag?: string
  open?: (path: string) => void
}): ReactNode {
  const { label, path, missing = false, tag } = props
  const pill = tag === undefined ? null : createElement('span', { style: TAG_STYLE }, tag)
  const title = props.open === undefined ? undefined : path
  if (props.open === undefined || missing) {
    return createElement(
      'li',
      { style: ROW_STYLE, 'data-dsh-brief-sidebar': 'plan-file-row' },
      pill,
      createElement('span', { style: missing ? MISSING_STYLE : PATH_STYLE, title: path }, label),
    )
  }
  return createElement(
    'li',
    { style: ROW_STYLE, 'data-dsh-brief-sidebar': 'plan-file-row' },
    pill,
    createElement('button', {
      type: 'button',
      style: BUTTON_STYLE,
      title,
      onClick: () => { props.open?.(path) },
    }, label),
  )
}

/**
 * The plan-files pane.
 * @param props - translation, client context, session scope, embedded mode.
 */
export function PlanFilesSection(props: PlanFilesSectionProps): ReactNode {
  const { t, ctx, scope, embedded = false } = props
  const sessionId = scope?.sessionId

  const view = readPlanFiles(useProjectionValue(ctx, sessionId, PLAN_FILES_KEY))
  const planSlug = view?.planSlug ?? ''
  const [bound, setBound] = useState<BoundPlanView | undefined>(undefined)

  // Re-resolve when the binding changes; abort on unmount so a late answer
  // cannot repaint a section that is gone.
  useEffect(() => {
    if (sessionId === undefined || planSlug.length === 0) {
      setBound(undefined)
      return undefined
    }
    const controller = new AbortController()
    let alive = true
    void fetchBoundPlan(sessionId, controller.signal).then((value) => {
      if (alive) setBound(value)
    })
    return () => {
      alive = false
      controller.abort()
    }
  }, [sessionId, planSlug])

  // Capability absent: the host unit never registered. Hide, don't nag.
  if (view === undefined) return null

  const open = sidebarFileOpener(ctx, sessionId)
  const current = bound !== undefined && bound.complete && bound.slug === planSlug ? bound : undefined
  const groups = groupPlanFiles(view.files).filter(group => group.slug !== current?.slug)
  const empty = current === undefined && groups.length === 0

  const sectionStyle: CSSProperties = embedded ? { ...SECTION_STYLE, borderBottom: 'none' } : SECTION_STYLE
  const header = embedded ? null : createElement('div', { style: HEADER_STYLE }, t('section.progress'))

  if (empty) {
    return createElement(
      'div',
      { style: sectionStyle, 'data-dsh-brief-sidebar': 'plan-files-section' },
      header,
      createElement(Notice, { title: t('plans.empty'), detail: t('plans.emptyHint') }),
    )
  }

  return createElement(
    'div',
    { style: sectionStyle, 'data-dsh-brief-sidebar': 'plan-files-section' },
    header,
    current === undefined ? null : createElement(
      'div',
      { 'data-dsh-brief-sidebar': 'plan-group-current' },
      createElement(
        'div',
        { style: { ...HEADER_STYLE, display: 'flex', gap: 6, alignItems: 'center' } },
        createElement('span', { style: { overflowWrap: 'anywhere' } }, current.slug),
        createElement('span', { style: TAG_STYLE }, t('plans.currentTag')),
      ),
      createElement(
        'ul',
        { style: LIST_STYLE },
        current.files.map(file => createElement(FileRow, {
          key: `bound:${file.path}`,
          label: file.name,
          path: file.path,
          missing: !file.exists,
          open,
        })),
      ),
    ),
    groups.map(group => createElement(
      'div',
      { key: `group:${group.slug}`, 'data-dsh-brief-sidebar': 'plan-group' },
      createElement(GroupHeader, {
        text: `${group.slug} · ${group.files.length}`,
        marker: 'plan-group-header',
      }),
      createElement(
        'ul',
        { style: LIST_STYLE },
        group.files.map(file => createElement(FileRow, {
          key: file.path,
          label: file.file,
          path: file.path,
          tag: file.writes === 0 ? t('plans.readTag') : undefined,
          open,
        })),
      ),
    )),
  )
}
