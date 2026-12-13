import type { ReactNode } from 'react';
import type { CtxProbe } from '../use-projection';
export interface PlanFilesSectionProps {
    /** The DSH locale lookup, passed down from `apply`. */
    t: (key: string) => string;
    /** The client root context (the tab body's only way to reach services). */
    ctx?: CtxProbe;
    /** The session this tab is scoped to. */
    scope?: {
        readonly sessionId?: string;
    };
    /** True when a parent section already drew the header and the border. */
    embedded?: boolean;
}
/**
 * The plan-files pane.
 * @param props - translation, client context, session scope, embedded mode.
 */
export declare function PlanFilesSection(props: PlanFilesSectionProps): ReactNode;
