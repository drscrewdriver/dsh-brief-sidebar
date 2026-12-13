/**
 * Pure-function contract of the host-side plan-files fold.
 *
 * The fixtures are hand-written session events shaped like the host's durable
 * log (`turn/start` / `tool/call` / `tool/result` / `tool/ptc-dispatch` /
 * `command/run` / `command/done`), so no host runtime is needed.
 *
 * What is pinned here is the vocabulary that makes the plan list trustworthy:
 * only the four codeplan artifacts under `.agents/plans/<任务名>/` count, a
 * read and a write of one file are one row with two counts, a failed call
 * contributes nothing, and a binding only exists after the command SUCCEEDED
 * — a `/progress plan X` whose handler failed must not silently rebind the
 * page to a directory nobody confirmed.
 */
import { describe, expect, it } from 'vitest'
import { applyPlanFilesEvent, CAPS, initPlanFilesState } from '../src/projection/plan-files-fold'
import type { FoldEvent, PlanFilesState } from '../src/projection/plan-files-fold'

/** The workspace every fixture is projected under. */
const CWD = 'E:\\w'

/** A plan artifact path under the fixture workspace. */
const plan = (slug: string, file: string): string => `${CWD}\\.agents\\plans\\${slug}\\${file}`

/** Build a `turn/start` fixture. */
const turnStart = (turn: number): FoldEvent => ({ type: 'turn/start', data: { turn } })

/** Build a `tool/call` fixture for a `read` of the given path. */
const readCall = (callId: string, path: string): FoldEvent => ({
  type: 'tool/call',
  data: { turn: 1, step: 1, callId, name: 'read', arguments: JSON.stringify({ file_path: path }) },
})

/** Build a `tool/call` fixture for a `write` of the given path. */
const writeCall = (callId: string, path: string): FoldEvent => ({
  type: 'tool/call',
  data: { turn: 1, step: 1, callId, name: 'write', arguments: JSON.stringify({ file_path: path, content: 'x' }) },
})

/** Build a successful `tool/result` fixture pairing the callId. */
const result = (callId: string): FoldEvent => ({
  type: 'tool/result',
  data: { turn: 1, step: 1, message: { content: [{ type: 'tool-result', isError: false }], source: { kind: 'tool', callId } } },
})

/** Build a failed `tool/result` fixture pairing the callId. */
const failedResult = (callId: string): FoldEvent => ({
  type: 'tool/result',
  data: { turn: 1, step: 1, message: { content: [{ type: 'tool-result', isError: true }], source: { kind: 'tool', callId } } },
})

/** Build a `/progress <args>` command/run fixture. */
const commandRun = (commandId: string, args: string): FoldEvent => ({
  type: 'command/run',
  data: { commandId, name: 'progress', args, source: { kind: 'user' } },
})

/** Build a settled `command/done` fixture. */
const commandDone = (commandId: string, kind: 'success' | 'error'): FoldEvent => ({
  type: 'command/done',
  data: { commandId, kind },
})

/** Fold a whole event list from the initial state. */
function fold(events: readonly FoldEvent[]): PlanFilesState {
  return events.reduce(applyPlanFilesEvent, initPlanFilesState(CWD))
}

describe('plan-files fold: touched files', () => {
  it('records a read once its result settles', () => {
    const state = fold([turnStart(1), readCall('c1', plan('task-a', 'spec.md')), result('c1')])
    expect(state.files).toHaveLength(1)
    expect(state.files[0]).toMatchObject({
      slug: 'task-a',
      file: 'spec.md',
      reads: 1,
      writes: 0,
      lastTurn: 1,
    })
    expect(state.total).toBe(1)
  })

  it('records nothing before the result settles, nor after a failure', () => {
    expect(fold([turnStart(1), readCall('c1', plan('t', 'spec.md'))]).total).toBe(0)
    expect(fold([turnStart(1), readCall('c1', plan('t', 'spec.md')), failedResult('c1')]).total).toBe(0)
  })

  it('merges a read and a write of one file into a single row', () => {
    const state = fold([
      turnStart(1),
      readCall('c1', plan('t', 'tasks.md')),
      result('c1'),
      writeCall('c2', plan('t', 'tasks.md')),
      result('c2'),
    ])
    expect(state.files).toHaveLength(1)
    expect(state.files[0]).toMatchObject({ reads: 1, writes: 1 })
    expect(state.total).toBe(1)
  })

  it('ignores non-plan paths and non-artifact files inside a plan directory', () => {
    const state = fold([
      turnStart(1),
      readCall('c1', 'out/report.html'),
      result('c1'),
      readCall('c2', plan('t', 'notes.txt')),
      result('c2'),
      writeCall('c3', 'E:\\w\\.agents\\plans-other\\t\\spec.md'),
      result('c3'),
    ])
    expect(state.files).toHaveLength(0)
    expect(state.total).toBe(0)
  })

  it('does not let malformed arguments occupy a call slot', () => {
    const state = fold([
      turnStart(1),
      { type: 'tool/call', data: { callId: 'bad', name: 'read', arguments: '{not json' } },
      // A result for that call must settle nothing rather than throw.
      result('bad'),
    ])
    expect(state.calls).toEqual({})
    expect(state.total).toBe(0)
  })
})

describe('plan-files fold: PTC channel', () => {
  /** Build a `tool/ptc-dispatch` fixture. */
  const dispatch = (subCallId: string, name: string, args: unknown, isError?: boolean): FoldEvent => ({
    type: 'tool/ptc-dispatch',
    data: { subCallId, name, arguments: args, isError },
  })

  it('records a dispatched read directly, without a separate result', () => {
    const state = fold([turnStart(1), dispatch('s1', 'read', { file_path: plan('t', 'findings.md') })])
    expect(state.files[0]).toMatchObject({ file: 'findings.md', reads: 1 })
  })

  it('ignores an errored dispatch', () => {
    const state = fold([
      turnStart(1),
      dispatch('s1', 'write', { file_path: plan('t', 'spec.md'), content: 'x' }, true),
    ])
    expect(state.total).toBe(0)
  })
})

describe('plan-files fold: binding state machine', () => {
  it('binds only after the command succeeded', () => {
    expect(fold([commandRun('k1', ' plan task-a')]).planSlug).toBe('')
    expect(fold([commandRun('k1', ' plan task-a'), commandDone('k1', 'success')]).planSlug).toBe('task-a')
  })

  it('does not bind when the command failed', () => {
    const state = fold([commandRun('k1', ' plan task-a'), commandDone('k1', 'error')])
    expect(state.planSlug).toBe('')
    expect(state.binding).toBeNull()
  })

  it('clears the binding on `plan off`', () => {
    const state = fold([
      commandRun('k1', ' plan task-a'),
      commandDone('k1', 'success'),
      commandRun('k2', ' plan off'),
      commandDone('k2', 'success'),
    ])
    expect(state.planSlug).toBe('')
  })

  it('ignores a non-progress command and a bare `plan` status query', () => {
    expect(fold([commandRun('k1', ' model x'), commandDone('k1', 'success')]).planSlug).toBe('')
    const state = fold([
      commandRun('k1', ' plan task-a'),
      commandDone('k1', 'success'),
      commandRun('k2', ' plan'),
      commandDone('k2', 'success'),
    ])
    expect(state.planSlug).toBe('task-a')
  })
})

describe('plan-files fold: bounds and identity', () => {
  it('caps the view list but keeps the truthful total', () => {
    let state = initPlanFilesState(CWD)
    for (let index = 0; index < CAPS.files + 8; index += 1) {
      state = applyPlanFilesEvent(state, {
        type: 'tool/ptc-dispatch',
        data: { subCallId: `s${index}`, name: 'read', arguments: { file_path: plan(`t${index}`, 'spec.md') } },
      })
    }
    expect(state.files).toHaveLength(CAPS.files)
    expect(state.total).toBe(CAPS.files + 8)
    // Most recently touched first.
    expect(state.files[0]?.slug).toBe(`t${CAPS.files + 7}`)
  })

  it('returns the same reference for events it does not own', () => {
    const state = fold([turnStart(1), readCall('c1', plan('t', 'spec.md')), result('c1')])
    const unrelated: FoldEvent[] = [
      { type: 'message', data: {} },
      { type: 'turn/end', data: { turn: 1 } },
      { type: 'tool/call', data: { callId: 'c9', name: 'glob', arguments: '{}' } },
      { type: 'tool/call', data: { callId: 'c10', name: 'read', arguments: 'not json' } },
      { type: 'tool/result', data: { message: { source: { callId: 'missing' } } } },
      { type: 'command/run', data: { commandId: 'k9', name: 'model', args: ' x' } },
      commandDone('unknown', 'success'),
    ]
    for (const event of unrelated) {
      expect(applyPlanFilesEvent(state, event)).toBe(state)
    }
  })
})
