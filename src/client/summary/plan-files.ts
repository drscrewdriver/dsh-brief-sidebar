/**
 * Client read side of the plan-files projection and the bound-plan route.
 *
 * Two very different sources meet here and both can be ABSENT:
 *
 * - the projection (`dshSummaryPlanFiles`) is a host-folded value pushed to the
 *   browser; `undefined` means the host unit never registered (an older
 *   composition), and the section hides;
 * - the route (`/dsh-brief-sidebar/plan`) only exists where `webServer`,
 *   `sessions` and `sessionProjections` are all present. A missing route is
 *   not an error: the section falls back to the files this session touched.
 *
 * This module is deliberately PURE apart from `fetchBoundPlan` (one `fetch`
 * call), so the validation and the grouping can be tested directly.
 */
import type { PlanFileView, PlanFilesView } from '../../projection/keys'

/** One artifact as the route reports it. */
export interface BoundPlanFile {
  /** The artifact file name (`spec.md`, …). */
  readonly name: string
  /** Absolute path under the plan directory. */
  readonly path: string
  /** Whether the file exists right now. */
  readonly exists: boolean
}

/** The route's positive answer. */
export interface BoundPlanView {
  readonly slug: string
  /** The plan directory (absolute). */
  readonly dir: string
  /** The four artifacts in lifecycle order. */
  readonly files: readonly BoundPlanFile[]
  /** Whether all four exist. */
  readonly complete: boolean
}

/** One plan directory's touched files, in first-seen order. */
export interface PlanFileGroup {
  readonly slug: string
  readonly files: readonly PlanFileView[]
}

/**
 * Narrow a raw projection value into a plan-files view.
 *
 * A malformed ENTRY is dropped rather than failing the whole face: a shape
 * drift on one row must not blank a section that is otherwise true. A missing
 * `planSlug` is different — it is the outer shape drifting, and the section's
 * whole behavior keys on it, so that answer is capability absence.
 *
 * @param value - the raw `unknown` snapshot of the plan-files face.
 * @returns the validated view, or `undefined` when the capability is absent.
 */
export function readPlanFiles(value: unknown): PlanFilesView | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  const raw = value as { files?: unknown; total?: unknown; planSlug?: unknown }
  if (!Array.isArray(raw.files) || typeof raw.total !== 'number' || typeof raw.planSlug !== 'string') {
    return undefined
  }
  const files = raw.files.filter(isPlanFileView)
  return { files, total: raw.total, planSlug: raw.planSlug }
}

/** Whether one raw entry is a well-formed plan file view. */
function isPlanFileView(value: unknown): value is PlanFileView {
  if (value === null || typeof value !== 'object') return false
  const entry = value as Record<string, unknown>
  return typeof entry.path === 'string'
    && typeof entry.slug === 'string'
    && typeof entry.file === 'string'
    && typeof entry.reads === 'number'
    && typeof entry.writes === 'number'
    && typeof entry.lastTurn === 'number'
}

/**
 * Group the touched files by plan, in first-seen order.
 *
 * The fold already publishes most-recently-touched first, so the group order is
 * "the plan this session worked on last comes first"; the per-group rows keep
 * that same order instead of being re-sorted.
 *
 * @param files - the touched files, in fold order.
 * @returns one group per plan directory, first-seen order.
 */
export function groupPlanFiles(files: readonly PlanFileView[]): readonly PlanFileGroup[] {
  const groups: PlanFileGroup[] = []
  const index = new Map<string, number>()
  for (const file of files) {
    const at = index.get(file.slug)
    if (at === undefined) {
      index.set(file.slug, groups.length)
      groups.push({ slug: file.slug, files: [file] })
      continue
    }
    const group = groups[at]
    groups[at] = { slug: group.slug, files: [...group.files, file] }
  }
  return groups
}

/** The route path this plugin owns. */
const ROUTE = '/dsh-brief-sidebar/plan'

/**
 * Fetch the bound plan for one session.
 *
 * Every negative outcome collapses to `undefined` — no route (non-2xx, HTML
 * instead of JSON), a malformed payload, an aborted request. The caller's job
 * is to degrade to the touched-files view, not to report a failure it cannot
 * act on.
 *
 * @param sessionId - the session to ask about.
 * @param signal - optional abort signal (the caller aborts on unmount).
 * @returns the resolved plan, or `undefined` when there is nothing to show.
 */
export async function fetchBoundPlan(
  sessionId: string,
  signal?: AbortSignal,
): Promise<BoundPlanView | undefined> {
  try {
    const response = await fetch(`${ROUTE}?sessionId=${encodeURIComponent(sessionId)}`, { signal })
    if (!response.ok) return undefined
    const payload = await response.json() as unknown
    return readBoundPlan(payload)
  } catch {
    // Aborts land here too: an unmounted section asks nothing further.
    return undefined
  }
}

/**
 * Narrow the route's payload into a bound plan.
 *
 * @param value - parsed JSON from the route.
 * @returns the validated plan, or `undefined` for any negative/malformed answer.
 */
export function readBoundPlan(value: unknown): BoundPlanView | undefined {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) return undefined
  const raw = value as Record<string, unknown>
  if (raw.ok !== true) return undefined
  if (typeof raw.slug !== 'string' || typeof raw.dir !== 'string' || !Array.isArray(raw.files)) {
    return undefined
  }
  const files: BoundPlanFile[] = []
  for (const entry of raw.files) {
    if (entry === null || typeof entry !== 'object') return undefined
    const file = entry as Record<string, unknown>
    if (typeof file.name !== 'string' || typeof file.path !== 'string' || typeof file.exists !== 'boolean') {
      return undefined
    }
    files.push({ name: file.name, path: file.path, exists: file.exists })
  }
  return { slug: raw.slug, dir: raw.dir, files, complete: raw.complete === true }
}
