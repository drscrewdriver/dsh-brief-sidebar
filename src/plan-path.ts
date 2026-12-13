/**
 * Codeplan artifact path classification — one place, two readers.
 *
 * The codeplan skill writes its four fixed artifacts under
 * `$workspace/.agents/plans/<任务名>/`, and paths may spell the separators
 * either way (`\` on Windows, `/` everywhere else). Two very different
 * consumers need that classification: the produced-files fold on the host and
 * the plan-files fold that groups by task name. Keeping the prefix and the
 * split in one module is what stops the two from drifting — a second copy of
 * `.agents/plans/` would be a silent bug the day one of them changes.
 *
 * This module is deliberately PURE — no imports, no IO — so both halves and
 * their tests can call it directly.
 */

/** The path segment that identifies a codeplan artifact. */
export const CODEPLAN_SEGMENT = '.agents/plans/'

/**
 * The four files the codeplan skill writes for every plan, in lifecycle order.
 *
 * A plan directory may hold other things (scratch notes, screenshots); only
 * these four are the artifact set a reader can rely on, so both the host fold
 * and the client section filter on this exact list instead of "anything under
 * the directory".
 */
export const PLAN_ARTIFACTS = ['spec.md', 'findings.md', 'checklist.md', 'tasks.md'] as const

/** One of the four plan artifacts. */
export type PlanArtifact = (typeof PLAN_ARTIFACTS)[number]

/**
 * Whether a file name (no directory part) is one of the four plan artifacts.
 *
 * @param file - a file name as produced by {@link splitPlanPath}.
 * @returns true when the name is exactly one of the four artifacts.
 */
export function isPlanArtifact(file: string): boolean {
  return (PLAN_ARTIFACTS as readonly string[]).includes(file)
}

/**
 * Normalize path separators so one spelling of the codeplan prefix matches.
 * Only classification uses this; the displayed path keeps the tool's exact
 * spelling.
 *
 * @param path - any path spelling.
 * @returns the same path with `\` replaced by `/`.
 */
export function normalizePlanPath(path: string): string {
  return path.replaceAll('\\', '/')
}

/**
 * Whether a path is a codeplan artifact.
 *
 * @param path - a produced or read path; need not exist.
 * @returns true when the normalized path contains the plans segment.
 */
export function isPlanPath(path: string): boolean {
  return normalizePlanPath(path).includes(CODEPLAN_SEGMENT)
}

/**
 * Split a codeplan path into its task name and file name.
 *
 * The marker's first occurrence wins, and the remainder is split at its FIRST
 * `/` — a plan directory never nests, so everything after that slash is the
 * file (it may itself contain slashes and stays intact).
 *
 * @param path - a path; need not actually be a codeplan artifact.
 * @returns task and file names, or `null` when the path is not under the
 *   plans directory (or names no file beneath the task folder).
 */
export function splitPlanPath(path: string): { task: string; file: string } | null {
  const normalized = normalizePlanPath(path)
  const marker = normalized.indexOf(CODEPLAN_SEGMENT)
  if (marker < 0) return null
  const rest = normalized.slice(marker + CODEPLAN_SEGMENT.length)
  const slash = rest.indexOf('/')
  if (slash <= 0 || slash === rest.length - 1) return null
  return { task: rest.slice(0, slash), file: rest.slice(slash + 1) }
}
