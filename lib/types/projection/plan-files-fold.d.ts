/** One plan file this session has touched. */
export interface PlanFileEntry {
    /** The path as first supplied to the tool (exact spelling kept for display). */
    readonly path: string;
    /** The plan directory name under `.agents/plans/`. */
    readonly slug: string;
    /** The artifact file name (`spec.md`, …). */
    readonly file: string;
    /** Successful reads of this file. */
    readonly reads: number;
    /** Successful writes to this file. */
    readonly writes: number;
    /** The turn in which this file was last touched. */
    readonly lastTurn: number;
}
/** A pending `/progress plan <slug>` awaiting its `command/done`. */
export interface PlanBinding {
    readonly commandId: string;
    /** Empty string means the command was `plan off` (unbind). */
    readonly slug: string;
}
/** Fold state. Plain JSON, so the projection cache can persist it. */
export interface PlanFilesState {
    /** Workspace root; empty when the session header carried none. */
    readonly cwd: string;
    /** Turn number of the open (or latest seen) turn; 0 before the first turn. */
    readonly turn: number;
    /** Open calls whose plan relevance is already decided (`path: null` = irrelevant). */
    readonly calls: Readonly<Record<string, {
        readonly turn: number;
        readonly path: string | null;
        readonly write: boolean;
    }>>;
    /** Touched plan files, most-recent-first, capped (see CAPS). */
    readonly files: readonly PlanFileEntry[];
    /** Distinct touched plan files over the whole session, uncapped. */
    readonly total: number;
    /** The bound plan slug; empty string when nothing is bound. */
    readonly planSlug: string;
    /** The pending binding awaiting a matching `command/done`. */
    readonly binding: PlanBinding | null;
}
/** Wire-view capacity bound. The uncapped `total` keeps the summary truthful. */
export declare const CAPS: {
    /** Plan file entries kept in the wire view (most recent win). */
    readonly files: 100;
};
/** The fold's initial state: nothing has been touched and nothing is bound. */
export declare function initPlanFilesState(cwd: string): PlanFilesState;
/**
 * Structural view of one committed session event. The host hands its
 * discriminated union; the fold only needs `type` and `data`.
 */
export interface FoldEvent {
    readonly type: string;
    readonly data: unknown;
}
/**
 * The next state after one committed event. Events the fold does not own
 * return the SAME reference — an unchanged reference produces zero downstream
 * work in the registry's `Object.is` drive.
 *
 * @param state - the state covering all prior events.
 * @param event - the next committed session event.
 * @returns the next state (same reference when nothing the fold tracks moved).
 */
export declare function applyPlanFilesEvent(state: PlanFilesState, event: FoldEvent): PlanFilesState;
