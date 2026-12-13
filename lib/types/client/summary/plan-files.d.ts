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
import type { PlanFileView, PlanFilesView } from '../../projection/keys';
/** One artifact as the route reports it. */
export interface BoundPlanFile {
    /** The artifact file name (`spec.md`, …). */
    readonly name: string;
    /** Absolute path under the plan directory. */
    readonly path: string;
    /** Whether the file exists right now. */
    readonly exists: boolean;
}
/** The route's positive answer. */
export interface BoundPlanView {
    readonly slug: string;
    /** The plan directory (absolute). */
    readonly dir: string;
    /** The four artifacts in lifecycle order. */
    readonly files: readonly BoundPlanFile[];
    /** Whether all four exist. */
    readonly complete: boolean;
}
/** One plan directory's touched files, in first-seen order. */
export interface PlanFileGroup {
    readonly slug: string;
    readonly files: readonly PlanFileView[];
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
export declare function readPlanFiles(value: unknown): PlanFilesView | undefined;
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
export declare function groupPlanFiles(files: readonly PlanFileView[]): readonly PlanFileGroup[];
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
export declare function fetchBoundPlan(sessionId: string, signal?: AbortSignal): Promise<BoundPlanView | undefined>;
/**
 * Narrow the route's payload into a bound plan.
 *
 * @param value - parsed JSON from the route.
 * @returns the validated plan, or `undefined` for any negative/malformed answer.
 */
export declare function readBoundPlan(value: unknown): BoundPlanView | undefined;
