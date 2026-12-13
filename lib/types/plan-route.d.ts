import type { Context } from '@deepseek-ai/cordis';
/** One artifact the route looked for. */
export interface PlanRouteFile {
    /** The artifact file name (`spec.md`, …). */
    readonly name: string;
    /** Absolute path the client can hand to the sidebar file opener. */
    readonly path: string;
    /** Whether the file exists in the plan directory. */
    readonly exists: boolean;
}
/** A complete answer. */
export interface PlanRouteFound {
    readonly ok: true;
    readonly slug: string;
    /** The plan directory (absolute). */
    readonly dir: string;
    /** The four artifacts, in lifecycle order, each with its existence flag. */
    readonly files: readonly PlanRouteFile[];
    /** Whether all four artifacts exist. */
    readonly complete: boolean;
}
/** A negative answer that is still a successful request. */
export interface PlanRouteMissing {
    readonly ok: false;
    readonly reason: 'unbound' | 'bad-slug' | 'missing-dir' | 'error' | 'unknown-session';
}
/** What the route answers. */
export type PlanRouteResult = PlanRouteFound | PlanRouteMissing;
/**
 * Whether a string is a legal plan slug. `.` and `..` are rejected explicitly
 * even though the grammar accepts them: they are directory traversal, not plan
 * names, and the route joins the slug into a filesystem path.
 *
 * @param slug - candidate slug from the projection.
 * @returns true when the slug can be joined under `.agents/plans/`.
 */
export declare function isPlanSlug(slug: string): boolean;
/**
 * Resolve the bound plan against the filesystem, with the directory reader
 * injected so the decision logic is testable without IO.
 *
 * @param cwd - workspace root recorded on the session header.
 * @param slug - the bound plan slug ('' when nothing is bound).
 * @param readDir - reads one directory's entry names; must throw on a missing directory.
 * @returns the found answer, or the reason there is none.
 */
export declare function resolveBoundPlan(cwd: string, slug: string, readDir: (dir: string) => readonly string[]): PlanRouteResult;
/** Minimal request/response shapes the handler touches. */
interface RouteRequest {
    readonly method?: string;
    readonly url?: string;
}
/** The slice of the response object the handler writes to. */
interface RouteResponse {
    writeHead(status: number, headers?: Record<string, string>): unknown;
    end(body?: string): unknown;
}
/** The services the handler needs, all structurally declared. */
export interface PlanRouteDeps {
    readonly sessionProjections: {
        snapshot(session: unknown, keys: readonly string[]): {
            values: Record<string, unknown>;
        };
    };
    readonly sessions: {
        get(id: string): {
            readonly header?: {
                readonly cwd?: string;
            };
        } | undefined;
    };
    /** Directory reader; defaults to `readdirSync` (names only). */
    readonly readDir?: (dir: string) => readonly string[];
}
/**
 * Build the request handler. Extracted from registration so the 200 shapes and
 * the degrade answers can be exercised with fake services.
 *
 * @param deps - the three services the handler consults.
 * @returns a `(req, res)` handler for `GET /dsh-brief-sidebar/plan`.
 */
export declare function createPlanHandler(deps: PlanRouteDeps): (req: RouteRequest, res: RouteResponse) => void;
/** The path this route owns. */
export declare const PLAN_ROUTE_PATH = "/dsh-brief-sidebar/plan";
/**
 * Register the plan route when every service it needs is present.
 *
 * @param ctx - the host context the plugin's `apply` receives.
 */
export declare function registerPlanRoute(ctx: Context): void;
export {};
