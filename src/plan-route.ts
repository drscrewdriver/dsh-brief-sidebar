/**
 * The optional host route that answers "where is the bound plan, and is its
 * artifact set complete".
 *
 * The client cannot read the disk, and the fold is deliberately IO-free, so
 * the one fact that needs the filesystem — whether `.agents/plans/<slug>/`
 * actually holds the four artifacts — is served here on demand.
 *
 * The route is OPTIONAL in the strongest sense: `registerPlanRoute` waits for
 * `webServer`, `sessionProjections` and `sessions` together via `ctx.inject`
 * and registers nothing when any is missing. An older composition therefore
 * loads this plugin without a route, the client's fetch fails, and the plan
 * section degrades to "the files this session touched" — capability absence,
 * not an error state.
 *
 * Every failure is answered as `{ ok: false, reason }` with a 200, never a 500:
 * a missing binding or a directory that is not there is an ordinary answer to
 * "is this plan ready", and a 5xx would make the client's degrade path look
 * like a bug in the plugin rather than a fact about the session.
 */
import { readdirSync } from 'node:fs'
import { join } from 'node:path'
import type { Context } from '@deepseek-ai/cordis'
import { PLAN_ARTIFACTS } from './plan-path'
import { PLAN_FILES_KEY } from './projection/keys'

/** One artifact the route looked for. */
export interface PlanRouteFile {
  /** The artifact file name (`spec.md`, …). */
  readonly name: string
  /** Absolute path the client can hand to the sidebar file opener. */
  readonly path: string
  /** Whether the file exists in the plan directory. */
  readonly exists: boolean
}

/** A complete answer. */
export interface PlanRouteFound {
  readonly ok: true
  readonly slug: string
  /** The plan directory (absolute). */
  readonly dir: string
  /** The four artifacts, in lifecycle order, each with its existence flag. */
  readonly files: readonly PlanRouteFile[]
  /** Whether all four artifacts exist. */
  readonly complete: boolean
}

/** A negative answer that is still a successful request. */
export interface PlanRouteMissing {
  readonly ok: false
  readonly reason: 'unbound' | 'bad-slug' | 'missing-dir' | 'error' | 'unknown-session'
}

/** What the route answers. */
export type PlanRouteResult = PlanRouteFound | PlanRouteMissing

/** Slug grammar: a plan directory name, never a path. */
const SLUG = /^[A-Za-z0-9._-]{2,80}$/

/**
 * Whether a string is a legal plan slug. `.` and `..` are rejected explicitly
 * even though the grammar accepts them: they are directory traversal, not plan
 * names, and the route joins the slug into a filesystem path.
 *
 * @param slug - candidate slug from the projection.
 * @returns true when the slug can be joined under `.agents/plans/`.
 */
export function isPlanSlug(slug: string): boolean {
  if (!SLUG.test(slug)) return false
  return slug !== '.' && slug !== '..'
}

/**
 * Resolve the bound plan against the filesystem, with the directory reader
 * injected so the decision logic is testable without IO.
 *
 * @param cwd - workspace root recorded on the session header.
 * @param slug - the bound plan slug ('' when nothing is bound).
 * @param readDir - reads one directory's entry names; must throw on a missing directory.
 * @returns the found answer, or the reason there is none.
 */
export function resolveBoundPlan(
  cwd: string,
  slug: string,
  readDir: (dir: string) => readonly string[],
): PlanRouteResult {
  if (slug.length === 0) return { ok: false, reason: 'unbound' }
  if (!isPlanSlug(slug)) return { ok: false, reason: 'bad-slug' }
  if (cwd.length === 0) return { ok: false, reason: 'missing-dir' }

  const dir = join(cwd, '.agents', 'plans', slug)
  let names: readonly string[]
  try {
    names = readDir(dir)
  } catch (error) {
    // "No such directory" is a fact about the session; anything else is a
    // filesystem failure and must not be presented as "the plan is not ready".
    return { ok: false, reason: isMissing(error) ? 'missing-dir' : 'error' }
  }

  const files = PLAN_ARTIFACTS.map(name => ({
    name,
    path: join(dir, name),
    exists: names.includes(name),
  }))
  return {
    ok: true,
    slug,
    dir,
    files,
    complete: files.every(file => file.exists),
  }
}

/** Whether a thrown value is ENOENT/ENOTDIR (a fact, not a failure). */
function isMissing(error: unknown): boolean {
  const code = (error as { code?: unknown } | null)?.code
  return code === 'ENOENT' || code === 'ENOTDIR'
}

/** How long one `sessionId:slug` answer is reused. */
const CACHE_TTL_MS = 5000

/** The response cache: the client can re-render many times per turn. */
const cache = new Map<string, { readonly at: number; readonly value: PlanRouteResult }>()

/** Minimal request/response shapes the handler touches. */
interface RouteRequest {
  readonly method?: string
  readonly url?: string
}

/** The slice of the response object the handler writes to. */
interface RouteResponse {
  writeHead(status: number, headers?: Record<string, string>): unknown
  end(body?: string): unknown
}

/** The services the handler needs, all structurally declared. */
export interface PlanRouteDeps {
  readonly sessionProjections: {
    snapshot(session: unknown, keys: readonly string[]): { values: Record<string, unknown> }
  }
  readonly sessions: {
    get(id: string): { readonly header?: { readonly cwd?: string } } | undefined
  }
  /** Directory reader; defaults to `readdirSync` (names only). */
  readonly readDir?: (dir: string) => readonly string[]
}

/**
 * Build the request handler. Extracted from registration so the 200 shapes and
 * the degrade answers can be exercised with fake services.
 *
 * @param deps - the three services the handler consults.
 * @returns a `(req, res)` handler for `GET /dsh-brief-sidebar/plan`.
 */
export function createPlanHandler(
  deps: PlanRouteDeps,
): (req: RouteRequest, res: RouteResponse) => void {
  const readDir = deps.readDir ?? ((dir: string) => readdirSync(dir))
  return (req, res) => {
    if ((req.method ?? '').toUpperCase() !== 'GET') {
      res.writeHead(405, { allow: 'GET' })
      res.end()
      return
    }
    const sessionId = sessionIdOf(req.url ?? '')
    if (sessionId === undefined) {
      send(res, 400, { ok: false, reason: 'unknown-session' })
      return
    }
    try {
      const session = deps.sessions.get(sessionId)
      if (session === undefined) {
        send(res, 200, { ok: false, reason: 'unknown-session' })
        return
      }
      const slug = boundSlug(deps, session)
      const key = `${sessionId}:${slug}`
      const cached = cache.get(key)
      if (cached !== undefined && Date.now() - cached.at < CACHE_TTL_MS) {
        send(res, 200, cached.value)
        return
      }
      const value = resolveBoundPlan(session.header?.cwd ?? '', slug, readDir)
      remember(key, value)
      send(res, 200, value)
    } catch {
      send(res, 200, { ok: false, reason: 'error' })
    }
  }
}

/** The bound slug for one session, or '' when the unit published none yet. */
function boundSlug(deps: PlanRouteDeps, session: unknown): string {
  const snapshot = deps.sessionProjections.snapshot(session, [PLAN_FILES_KEY])
  const value = snapshot.values[PLAN_FILES_KEY] as { planSlug?: unknown } | undefined
  return typeof value?.planSlug === 'string' ? value.planSlug : ''
}

/** Trim the cache to the newest entries so a long session cannot grow it. */
function remember(key: string, value: PlanRouteResult): void {
  cache.set(key, { at: Date.now(), value })
  if (cache.size <= 64) return
  const oldest = [...cache.entries()].sort((a, b) => a[1].at - b[1].at).slice(0, cache.size - 64)
  for (const [stale] of oldest) cache.delete(stale)
}

/** Read `sessionId` from the request URL, rejecting empty/oversized values. */
function sessionIdOf(rawUrl: string): string | undefined {
  let params: URLSearchParams
  try {
    params = new URL(rawUrl, 'http://localhost').searchParams
  } catch {
    return undefined
  }
  const sessionId = params.get('sessionId') ?? ''
  if (sessionId.length === 0 || sessionId.length > 240) return undefined
  return sessionId
}

/** Write one JSON answer. */
function send(res: RouteResponse, status: number, body: unknown): void {
  res.writeHead(status, { 'content-type': 'application/json; charset=utf-8' })
  res.end(JSON.stringify(body))
}

/** The slice of the web-server service needed to mount one exact route. */
interface WebServerLike {
  register(route: {
    kind: 'exact'
    path: string
    handler: (req: RouteRequest, res: RouteResponse) => void
  }): () => void
}

/** The path this route owns. */
export const PLAN_ROUTE_PATH = '/dsh-brief-sidebar/plan'

/**
 * Register the plan route when every service it needs is present.
 *
 * @param ctx - the host context the plugin's `apply` receives.
 */
export function registerPlanRoute(ctx: Context): void {
  ctx.inject(['webServer', 'sessionProjections', 'sessions'], (injected) => {
    const services = injected as unknown as {
      webServer?: WebServerLike
      sessionProjections?: PlanRouteDeps['sessionProjections']
      sessions?: PlanRouteDeps['sessions']
    }
    const { webServer, sessionProjections, sessions } = services
    if (webServer === undefined || typeof webServer.register !== 'function') return
    if (sessionProjections === undefined || sessions === undefined) return
    webServer.register({
      kind: 'exact',
      path: PLAN_ROUTE_PATH,
      handler: createPlanHandler({ sessionProjections, sessions }),
    })
  })
}
