/**
 * Host-side fold of plan-file facts — the projection unit state for
 * `dshSummaryPlanFiles`.
 *
 * Two questions are answered here, both from session events only:
 *
 * 1. **Which plan files did this session touch?** The native channel settles a
 *    `tool/call` with its matching successful `tool/result`; the PTC channel
 *    settles directly through `tool/ptc-dispatch`. Reads and writes both
 *    count, because "the plan exists and the model has been working from it"
 *    is the useful statement — but the view keeps them apart, so a read-only
 *    file is visibly a read.
 * 2. **Which plan is bound?** `/progress plan <slug>` is an ordinary command:
 *    `command/run` carries the line, `command/done` says whether it settled.
 *    Only a successful settlement binds; `off` unbinds.
 *
 * Only paths under `.agents/plans/<任务名>/` whose file name is one of the
 * four artifacts are recognized — anything else in that directory (scratch
 * files, screenshots) is not a plan artifact and must not crowd the list.
 *
 * This module is deliberately PURE — no cordis, no zod, no IO — so the fold can
 * be tested directly against hand-written event fixtures.
 */
import {
  isPlanArtifact,
  normalizePlanPath,
  splitPlanPath,
} from '../plan-path'
import { mutationPathOf } from './deliverables-fold'

/** One plan file this session has touched. */
export interface PlanFileEntry {
  /** The path as first supplied to the tool (exact spelling kept for display). */
  readonly path: string
  /** The plan directory name under `.agents/plans/`. */
  readonly slug: string
  /** The artifact file name (`spec.md`, …). */
  readonly file: string
  /** Successful reads of this file. */
  readonly reads: number
  /** Successful writes to this file. */
  readonly writes: number
  /** The turn in which this file was last touched. */
  readonly lastTurn: number
}

/** A pending `/progress plan <slug>` awaiting its `command/done`. */
export interface PlanBinding {
  readonly commandId: string
  /** Empty string means the command was `plan off` (unbind). */
  readonly slug: string
}

/** Fold state. Plain JSON, so the projection cache can persist it. */
export interface PlanFilesState {
  /** Workspace root; empty when the session header carried none. */
  readonly cwd: string
  /** Turn number of the open (or latest seen) turn; 0 before the first turn. */
  readonly turn: number
  /** Open calls whose plan relevance is already decided (`path: null` = irrelevant). */
  readonly calls: Readonly<Record<string, { readonly turn: number; readonly path: string | null; readonly write: boolean }>>
  /** Touched plan files, most-recent-first, capped (see CAPS). */
  readonly files: readonly PlanFileEntry[]
  /** Distinct touched plan files over the whole session, uncapped. */
  readonly total: number
  /** The bound plan slug; empty string when nothing is bound. */
  readonly planSlug: string
  /** The pending binding awaiting a matching `command/done`. */
  readonly binding: PlanBinding | null
}

/** Wire-view capacity bound. The uncapped `total` keeps the summary truthful. */
export const CAPS = {
  /** Plan file entries kept in the wire view (most recent win). */
  files: 100,
} as const

/** The fold's initial state: nothing has been touched and nothing is bound. */
export function initPlanFilesState(cwd: string): PlanFilesState {
  return { cwd, turn: 0, calls: {}, files: [], total: 0, planSlug: '', binding: null }
}

/**
 * Structural view of one committed session event. The host hands its
 * discriminated union; the fold only needs `type` and `data`.
 */
export interface FoldEvent {
  readonly type: string
  readonly data: unknown
}

/** `/progress plan <slug>` and `/progress plan off`. */
const PLAN_COMMAND = /^\s*plan(?:\s+(.+))?\s*$/

/**
 * The next state after one committed event. Events the fold does not own
 * return the SAME reference — an unchanged reference produces zero downstream
 * work in the registry's `Object.is` drive.
 *
 * @param state - the state covering all prior events.
 * @param event - the next committed session event.
 * @returns the next state (same reference when nothing the fold tracks moved).
 */
export function applyPlanFilesEvent(state: PlanFilesState, event: FoldEvent): PlanFilesState {
  if (event.type === 'turn/start') {
    const turn = event.data as { turn?: unknown }
    if (typeof turn?.turn !== 'number') return state
    // Keep the previous turn's call records until their results settled.
    const calls: Record<string, { readonly turn: number; readonly path: string | null; readonly write: boolean }> = {}
    for (const [id, entry] of Object.entries(state.calls)) {
      if (entry.turn >= turn.turn - 1) calls[id] = entry
    }
    return { ...state, turn: turn.turn, calls }
  }

  if (event.type === 'tool/call') {
    const call = event.data as { callId?: unknown; name?: unknown; arguments?: unknown }
    if (typeof call?.callId !== 'string') return state
    if (typeof call.name !== 'string' || typeof call.arguments !== 'string') return state
    const candidate = callCandidate(call.name, parseArgs(call.arguments))
    // Only plan-artifact calls take a slot. A call the fold cannot classify —
    // including one whose arguments are not valid JSON — must not occupy the
    // `calls` entry that a later result would settle against.
    if (candidate === null) return state
    return {
      ...state,
      calls: {
        ...state.calls,
        [call.callId]: { turn: state.turn, path: candidate.path, write: candidate.write },
      },
    }
  }

  if (event.type === 'tool/ptc-dispatch') {
    // PTC sub-dispatch settle: `arguments` is already a parsed JSON object (the
    // host normalizes it before logging), so it goes through `mutationPathOf`.
    const d = event.data as { subCallId?: unknown; name?: unknown; arguments?: unknown; isError?: unknown }
    if (typeof d?.subCallId !== 'string' || d.isError === true || typeof d.name !== 'string') return state
    const candidate = callCandidate(d.name, d.arguments)
    if (candidate === null) return state
    return recordPlanFile(state, candidate.path, candidate.write, state.turn)
  }

  if (event.type === 'command/run') {
    const run = event.data as { commandId?: unknown; name?: unknown; args?: unknown }
    if (typeof run?.commandId !== 'string' || run.name !== 'progress') return state
    if (typeof run.args !== 'string') return state
    const match = PLAN_COMMAND.exec(run.args)
    if (match === null) return state
    const arg = (match[1] ?? '').trim()
    // `plan off` unbinds; `plan` without an argument is a status query and
    // must not clear the current binding.
    if (match[1] === undefined) return state
    return { ...state, binding: { commandId: run.commandId, slug: arg === 'off' ? '' : arg } }
  }

  if (event.type === 'command/done') {
    const done = event.data as { commandId?: unknown; kind?: unknown }
    if (state.binding === null || done?.commandId !== state.binding.commandId) return state
    if (done.kind !== 'success') return { ...state, binding: null }
    return { ...state, planSlug: state.binding.slug, binding: null }
  }

  if (event.type !== 'tool/result') return state

  const result = event.data as {
    message?: { content?: readonly { isError?: unknown }[]; source?: { callId?: unknown } }
  }
  const callId = result?.message?.source?.callId
  if (typeof callId !== 'string') return state
  if (result?.message?.content?.[0]?.isError === true) return state

  const recorded = state.calls[callId]
  if (recorded === undefined || recorded.path === null) return state
  return recordPlanFile(state, recorded.path, recorded.write, recorded.turn)
}

/**
 * Decide whether a call touches a plan artifact, and whether it is a read or a
 * write. Both carriers funnel through here so the two channels cannot disagree
 * on what counts.
 */
function callCandidate(
  name: string,
  args: unknown,
): { readonly path: string; readonly write: boolean } | null {
  if (name === 'read') {
    const path = pathValue(isRecord(args) ? args.file_path : undefined)
    return path === null ? null : { path, write: false }
  }
  const path = mutationPathOf(name, args)
  return path === null ? null : { path, write: true }
}

/**
 * Record one touching event for a plan artifact.
 *
 * Paths are deduplicated on their normalized form (`a\b` and `a/b` are one
 * file) and merged: counts add up, the last turn wins, and the entry moves to
 * the head — the list's order is "most recently touched first".
 */
function recordPlanFile(
  state: PlanFilesState,
  path: string,
  write: boolean,
  turn: number,
): PlanFilesState {
  const split = splitPlanPath(path)
  if (split === null || !isPlanArtifact(split.file)) return state

  const key = normalizePlanPath(path)
  const existing = state.files.find(entry => normalizePlanPath(entry.path) === key)
  const merged: PlanFileEntry = existing === undefined
    ? {
      path,
      slug: split.task,
      file: split.file,
      reads: write ? 0 : 1,
      writes: write ? 1 : 0,
      lastTurn: turn,
    }
    : {
      ...existing,
      reads: existing.reads + (write ? 0 : 1),
      writes: existing.writes + (write ? 1 : 0),
      lastTurn: turn,
    }

  const withoutDuplicate = state.files.filter(entry => normalizePlanPath(entry.path) !== key)
  return {
    ...state,
    files: [merged, ...withoutDuplicate].slice(0, CAPS.files),
    total: existing === undefined ? state.total + 1 : state.total,
  }
}

/** Parse wire arguments; malformed JSON yields `undefined` (never throws). */
function parseArgs(raw: string): unknown {
  try {
    return JSON.parse(raw) as unknown
  } catch {
    return undefined
  }
}

/** A non-blank path preserves the exact spelling supplied to the tool. */
function pathValue(value: unknown): string | null {
  return typeof value === 'string' && value.trim().length > 0 ? value : null
}

/** Narrow parsed JSON to an argument object. */
function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}
