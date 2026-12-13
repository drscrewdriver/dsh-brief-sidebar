/**
 * Registration of this plugin's projection units: `dshSummaryDeliverables` and
 * `dshSummarySkillUsage`.
 *
 * Both units are OPTIONAL contributions: a composition without the
 * session-projection registry (or an older host) simply never registers them,
 * and the client reads those keys as capability absence — the deliverables and
 * skill-usage sections stay hidden. That is why this module routes through
 * `ctx.inject(['sessionProjections'], …)` (wait for the service, register only
 * when it appears) instead of declaring the service in the plugin's own
 * `inject` list, which would make the whole profile row fail to load.
 *
 * The registry drives every registered unit once per committed session event
 * and lazily replays the in-memory log for late units, so a session's history
 * is folded even when this plugin mounts after work started.
 */
import { z } from 'zod'
import type { Context } from '@deepseek-ai/cordis'
import { applyDeliverablesEvent, CAPS, initDeliverablesState } from './deliverables-fold'
import type { DeliverablesState } from './deliverables-fold'
import { applySkillUsageEvent, CAPS as SKILL_CAPS, initSkillUsageState } from './skill-usage-fold'
import type { SkillUsageState } from './skill-usage-fold'
import { applySearchRefEvent, CAPS as SEARCH_CAPS, initSearchRefState } from './search-ref-fold'
import type { SearchRefState } from './search-ref-fold'
import { applyPlanFilesEvent, CAPS as PLAN_CAPS, initPlanFilesState } from './plan-files-fold'
import type { PlanFilesState } from './plan-files-fold'
import {
  DELIVERABLES_KEY,
  PLAN_FILES_KEY,
  SEARCH_REFS_KEY,
  SKILL_USAGE_KEY,
} from './keys'
import type { DeliverablesView, PlanFilesView, SearchRefView, SkillUsageView } from './keys'

/**
 * Structural view of the registry this plugin needs. Declared locally on
 * purpose: the plugin has no compile dependency on the session-projection
 * package, and `register` accepts any string key at runtime. Generic over the
 * unit's own state/view pair so both contributions share one shape.
 */
interface ProjectionRegistryLike {
  register<S, V>(definition: {
    key: string
    stateSchema: { parse(value: unknown): unknown }
    /**
     * The host hands the session header (and the fork-inherited prefix length).
     * Most units ignore both — a unit whose vocabulary is anchored to the
     * workspace (the plan files) reads `header.cwd`.
     */
    init(header: SessionHeaderLike, inheritedEventCount?: number): S
    apply(state: S, event: { type: string; data: unknown }): S
    wire: { viewSchema: { parse(value: unknown): unknown }; view(state: S): V }
    stateVersion: number
  }): () => void
}

/** The slice of the host's immutable session header a projection may read. */
interface SessionHeaderLike {
  /** The workspace the session was started in; absent for headerless sessions. */
  readonly cwd?: string
}

/** Zod schema of the fold state — validates persisted states before replay. */
const stateSchema = z.object({
  turn: z.number(),
  calls: z.record(z.string(), z.object({ turn: z.number(), path: z.string().nullable() })),
  latest: z.object({ turn: z.number(), paths: z.array(z.string()) }).nullable(),
  sessionPaths: z.array(z.string()),
  sessionTotal: z.number(),
})

/** Zod schema of the wire view — validates the payload before it leaves the host. */
const viewSchema = z.object({
  latest: z.object({ turn: z.number(), paths: z.array(z.string()) }).nullable(),
  sessionPaths: z.array(z.string()),
  sessionTotal: z.number(),
})

/**
 * The view memo. The registry compares consecutive `view` results by
 * `Object.is`, so a fresh object per event would republish the key on every
 * unrelated frame. States are immutable references, so a WeakMap keyed by
 * state reuses the view reference until the state really changes.
 */
const viewMemo = new WeakMap<DeliverablesState, DeliverablesView>()

/** State → wire view, reference-stable across unchanged states. */
function view(state: DeliverablesState): DeliverablesView {
  const memoized = viewMemo.get(state)
  if (memoized !== undefined) return memoized
  const next: DeliverablesView = {
    latest: state.latest === null
      ? null
      : { turn: state.latest.turn, paths: state.latest.paths.slice(-CAPS.latest) },
    sessionPaths: state.sessionPaths.slice(0, CAPS.session),
    sessionTotal: state.sessionTotal,
  }
  viewMemo.set(state, next)
  return next
}

/**
 * Register the deliverables projection as an optional contribution.
 *
 * @param ctx - the host context the plugin's `apply` receives.
 * @returns nothing; the registration's disposer rides the injected fiber, so
 *   unloading the plugin removes the key (clients then read capability absence).
 */
export function registerDeliverablesProjection(ctx: Context): void {
  ctx.inject(['sessionProjections'], (injected) => {
    const registry = (injected as unknown as { sessionProjections?: ProjectionRegistryLike })
      .sessionProjections
    if (registry === undefined || typeof registry.register !== 'function') return
    registry.register({
      key: DELIVERABLES_KEY,
      stateSchema,
      init: () => initDeliverablesState(),
      apply: applyDeliverablesEvent,
      wire: { viewSchema, view },
      // 1 = the PTC channel: `tool/ptc-dispatch` events now fold into this
      // unit. Checkpoints written by the pre-PTC fold are missing every path
      // produced through sub-dispatch (measured: 158 of 158 lost across 9 real
      // PTC sessions), so the row must be discarded and re-folded from the log.
      stateVersion: 1,
    })
  })
}

/** Zod schema of the skill-usage fold state. */
const skillStateSchema = z.object({
  turn: z.number(),
  calls: z.record(z.string(), z.object({ turn: z.number(), skill: z.string() })),
  latest: z.object({ turn: z.number(), names: z.array(z.string()) }).nullable(),
  items: z.array(z.object({ name: z.string(), count: z.number(), lastTurn: z.number() })),
  sessionTotal: z.number(),
  callTotal: z.number(),
  // Defaults, not requirements: a state persisted by the pre-0.9.2 shape has no
  // catalog fields, and replaying it must not fail (the session's references
  // are still true; only the "available" knowledge starts empty).
  catalog: z.array(z.string()).default([]),
  catalogCount: z.number().default(0),
})

/** Zod schema of the skill-usage wire view. */
const skillViewSchema = z.object({
  latest: z.object({ turn: z.number(), names: z.array(z.string()) }).nullable(),
  session: z.array(z.object({ name: z.string(), count: z.number(), lastTurn: z.number() })),
  sessionTotal: z.number(),
  callTotal: z.number(),
  available: z.array(z.string()),
  availableCount: z.number(),
})

/** Same reference-stability memo as above, for the skill-usage unit. */
const skillViewMemo = new WeakMap<SkillUsageState, SkillUsageView>()

/** State → wire view, reference-stable across unchanged states. */
function skillView(state: SkillUsageState): SkillUsageView {
  const memoized = skillViewMemo.get(state)
  if (memoized !== undefined) return memoized
  const next: SkillUsageView = {
    latest: state.latest === null
      ? null
      : { turn: state.latest.turn, names: state.latest.names.slice(0, SKILL_CAPS.latest) },
    session: state.items.slice(0, SKILL_CAPS.view),
    sessionTotal: state.sessionTotal,
    callTotal: state.callTotal,
    available: state.catalog.slice(0, SKILL_CAPS.available),
    availableCount: state.catalogCount,
  }
  skillViewMemo.set(state, next)
  return next
}

/**
 * Register the skill-usage projection as an optional contribution.
 *
 * @param ctx - the host context the plugin's `apply` receives.
 */
export function registerSkillUsageProjection(ctx: Context): void {
  ctx.inject(['sessionProjections'], (injected) => {
    const registry = (injected as unknown as { sessionProjections?: ProjectionRegistryLike })
      .sessionProjections
    if (registry === undefined || typeof registry.register !== 'function') return
    registry.register({
      key: SKILL_USAGE_KEY,
      stateSchema: skillStateSchema,
      init: () => initSkillUsageState(),
      apply: applySkillUsageEvent,
      wire: { viewSchema: skillViewSchema, view: skillView },
      // 1 = the shape gained the catalog fields (`catalog`/`catalogCount`); the
      // state schema defaults them so a version-0 state still replays.
      // 2 = the PTC channel: `tool/ptc-dispatch` skill loads now fold. Old
      // checkpoints never recorded PTC references; discard and re-fold.
      stateVersion: 2,
    })
  })
}

/** Zod schema of the search-reference fold state. */
const searchStateSchema = z.object({
  turn: z.number(),
  calls: z.record(z.string(), z.object({
    turn: z.number(),
    // Defaults, not requirements: a state persisted before 0.9.5 stored a single
    // `query` and no `tool`. Replaying it must not fail — it just settles
    // nothing extra, while the session's own new searches fold normally.
    tool: z.string().default('advanced_search'),
    queries: z.array(z.string()).default([]),
  })),
  latest: z.object({ turn: z.number(), urls: z.array(z.string()) }).nullable(),
  items: z.array(z.object({
    url: z.string(),
    host: z.string(),
    title: z.string().optional(),
    snippet: z.string().optional(),
    // Defaulted: a frame persisted before the cluster change carries a single
    // `query` string instead. Those rows keep their URL and count; they just
    // join no cluster until the session searches them again.
    queries: z.array(z.string()).default([]),
    tool: z.string().default('advanced_search'),
    count: z.number(),
    lastTurn: z.number(),
  })),
  queries: z.array(z.object({
    query: z.string(),
    tool: z.string().default('advanced_search'),
    turn: z.number(),
    hits: z.number(),
  })),
  sourceTotal: z.number(),
  queryTotal: z.number(),
})

/** Zod schema of the search-reference wire view. */
const searchViewSchema = z.object({
  latest: z.object({ turn: z.number(), urls: z.array(z.string()) }).nullable(),
  queries: z.array(z.object({
    query: z.string(),
    tool: z.string(),
    turn: z.number(),
    hits: z.number(),
  })),
  sources: z.array(z.object({
    url: z.string(),
    host: z.string(),
    title: z.string().optional(),
    snippet: z.string().optional(),
    queries: z.array(z.string()),
    tool: z.string(),
    count: z.number(),
    lastTurn: z.number(),
  })),
  queryTotal: z.number(),
  sourceTotal: z.number(),
})

/** Same reference-stability memo, for the search-reference unit. */
const searchViewMemo = new WeakMap<SearchRefState, SearchRefView>()

/** State → wire view, reference-stable across unchanged states. */
function searchView(state: SearchRefState): SearchRefView {
  const memoized = searchViewMemo.get(state)
  if (memoized !== undefined) return memoized
  const next: SearchRefView = {
    latest: state.latest === null
      ? null
      : { turn: state.latest.turn, urls: state.latest.urls.slice(0, SEARCH_CAPS.latest) },
    queries: state.queries.slice(0, SEARCH_CAPS.queries),
    sources: state.items.slice(0, SEARCH_CAPS.items),
    queryTotal: state.queryTotal,
    sourceTotal: state.sourceTotal,
  }
  searchViewMemo.set(state, next)
  return next
}

/**
 * Register the search-reference projection as an optional contribution.
 *
 * @param ctx - the host context the plugin's `apply` receives.
 */
export function registerSearchRefProjection(ctx: Context): void {  ctx.inject(['sessionProjections'], (injected) => {
    const registry = (injected as unknown as { sessionProjections?: ProjectionRegistryLike })
      .sessionProjections
    if (registry === undefined || typeof registry.register !== 'function') return
    registry.register({
      key: SEARCH_REFS_KEY,
      stateSchema: searchStateSchema,
      init: () => initSearchRefState(),
      apply: applySearchRefEvent,
      wire: { viewSchema: searchViewSchema, view: searchView },
      // 1 = the 0.9.7 cluster change: sources moved from a single `query` string
      // to a `queries[]` set. The host's `restore` discards a checkpoint whose
      // `ver` differs and replays the log (session-projection/src/index.ts:88-92,
      // :122-126), which is exactly what a shape change needs: defaulting the new
      // field instead would silently strip every membership link and leave
      // expanded clusters with nothing inside.
      // 2 = 0.9.10's capacity raise (20/20/20 → 64/48/64). The shape is the same,
      // but a checkpoint written under the old caps has already thrown sources
      // away, and only a discarded row gets re-folded from the event log. Without
      // this bump the fix would apply to new sessions only, and the sessions that
      // motivated it — the ones already reading "0 results" — would stay broken.
      // 3 = the PTC channel: `tool/ptc-dispatch` searches (query + meta.sources)
      // now fold. Old checkpoints lack both for PTC sessions; discard and re-fold.
      stateVersion: 3,
    })
  })
}

/** Zod schema of the plan-files fold state. */
const planStateSchema = z.object({
  cwd: z.string(),
  turn: z.number(),
  calls: z.record(z.string(), z.object({
    turn: z.number(),
    path: z.string().nullable(),
    write: z.boolean(),
  })),
  files: z.array(z.object({
    path: z.string(),
    slug: z.string(),
    file: z.string(),
    reads: z.number(),
    writes: z.number(),
    lastTurn: z.number(),
  })),
  total: z.number(),
  planSlug: z.string(),
  binding: z.object({ commandId: z.string(), slug: z.string() }).nullable(),
})

/** Zod schema of the plan-files wire view. */
const planViewSchema = z.object({
  files: z.array(z.object({
    path: z.string(),
    slug: z.string(),
    file: z.string(),
    reads: z.number(),
    writes: z.number(),
    lastTurn: z.number(),
  })),
  total: z.number(),
  planSlug: z.string(),
})

/** Same reference-stability memo as above, for the plan-files unit. */
const planViewMemo = new WeakMap<PlanFilesState, PlanFilesView>()

/** State → wire view, reference-stable across unchanged states. */
function planView(state: PlanFilesState): PlanFilesView {
  const memoized = planViewMemo.get(state)
  if (memoized !== undefined) return memoized
  const next: PlanFilesView = {
    files: state.files.slice(0, PLAN_CAPS.files),
    total: state.total,
    planSlug: state.planSlug,
  }
  planViewMemo.set(state, next)
  return next
}

/**
 * Register the plan-files projection as an optional contribution.
 *
 * The unit is seeded from the session header's `cwd`, because a plan's
 * directory is only meaningful relative to the workspace it was written under;
 * a header without one leaves `cwd` empty (the section then simply has no
 * directory to resolve, which is capability absence at the route, not a crash).
 *
 * @param ctx - the host context the plugin's `apply` receives.
 */
export function registerPlanFilesProjection(ctx: Context): void {
  ctx.inject(['sessionProjections'], (injected) => {
    const registry = (injected as unknown as { sessionProjections?: ProjectionRegistryLike })
      .sessionProjections
    if (registry === undefined || typeof registry.register !== 'function') return
    registry.register({
      key: PLAN_FILES_KEY,
      stateSchema: planStateSchema,
      init: (header: { cwd?: string } | undefined) => initPlanFilesState(header?.cwd ?? ''),
      apply: applyPlanFilesEvent,
      wire: { viewSchema: planViewSchema, view: planView },
      // 1 = the first shape; there is nothing older to migrate.
      stateVersion: 1,
    })
  })
}
