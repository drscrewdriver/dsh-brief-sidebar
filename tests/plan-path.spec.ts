/**
 * Contract of the codeplan path classification — the one place both readers share.
 *
 * Two consumers classify the same path spelling at different times: the produced
 * files fold on the host and the plan-files fold in the client. These tests pin
 * what "a plan artifact" means: the exact four names, either separator, and a
 * split that a caller can rely on (first marker, first slash). A drifted second
 * copy of `.agents/plans/` would pass silently; a reverted normalizer would not.
 */
import { describe, expect, it } from 'vitest'
import {
  CODEPLAN_SEGMENT,
  PLAN_ARTIFACTS,
  isPlanArtifact,
  isPlanPath,
  normalizePlanPath,
  splitPlanPath,
} from '../src/plan-path'

describe('plan-path constants', () => {
  it('pins the marker and the four artifacts in lifecycle order', () => {
    expect(CODEPLAN_SEGMENT).toBe('.agents/plans/')
    expect([...PLAN_ARTIFACTS]).toEqual(['spec.md', 'findings.md', 'checklist.md', 'tasks.md'])
  })
})

describe('isPlanArtifact', () => {
  it('accepts exactly the four artifact names', () => {
    for (const name of PLAN_ARTIFACTS) expect(isPlanArtifact(name)).toBe(true)
  })

  it('refuses scratch files, nested names and case look-alikes', () => {
    for (const name of ['notes.md', 'spec.md.bak', 'SPEC.md', 'tasks', 'sub/tasks.md', '']) {
      expect(isPlanArtifact(name)).toBe(false)
    }
  })
})

describe('normalizePlanPath', () => {
  it('rewrites every backslash so one spelling of the prefix matches', () => {
    expect(normalizePlanPath('E:\\w\\.agents\\plans\\task-a\\spec.md')).toBe(
      'E:/w/.agents/plans/task-a/spec.md',
    )
  })

  it('leaves an already-normalized path alone', () => {
    const path = '/w/.agents/plans/t/spec.md'
    expect(normalizePlanPath(path)).toBe(path)
  })
})

describe('isPlanPath', () => {
  it('matches both separator spellings a host can produce', () => {
    expect(isPlanPath('E:\\w\\.agents\\plans\\task-a\\spec.md')).toBe(true)
    expect(isPlanPath('/home/w/.agents/plans/t/spec.md')).toBe(true)
  })

  it('does not match a look-alike segment that is missing the leading dot', () => {
    expect(isPlanPath('/w/agents/plans/t/spec.md')).toBe(false)
    expect(isPlanPath('/w/.agents/plan/t/spec.md')).toBe(false)
  })
})

describe('splitPlanPath', () => {
  it('splits at the marker and reports the task and file', () => {
    expect(splitPlanPath('E:\\w\\.agents\\plans\\task-a\\spec.md')).toEqual({
      task: 'task-a',
      file: 'spec.md',
    })
  })

  it('takes the FIRST slash, so a nested remainder stays intact', () => {
    expect(splitPlanPath('/w/.agents/plans/t/sub/notes.md')).toEqual({ task: 't', file: 'sub/notes.md' })
  })

  it('returns null when there is no task + file to name', () => {
    for (const path of ['/w/notes.md', '/w/.agents/plans/', '/w/.agents/plans/t', '/w/.agents/plans//spec.md']) {
      expect(splitPlanPath(path)).toBeNull()
    }
  })
})
