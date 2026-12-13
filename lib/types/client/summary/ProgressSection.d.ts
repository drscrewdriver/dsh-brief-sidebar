import type { ReactNode } from 'react';
import type { CtxProbe } from '../use-projection';
import type { TodoScope } from '../TodoBoardTab';
export interface ProgressSectionProps {
    /** The DSH locale lookup, passed down from `apply`. */
    t: (key: string) => string;
    /** The client root context (the tab body's only way to reach services). */
    ctx?: CtxProbe;
    /** The session this tab is scoped to. */
    scope?: TodoScope;
}
/** Which pane is showing. */
export type ProgressTab = 'todos' | 'plans';
/**
 * The progress section.
 * @param props - translation, client context, session scope.
 */
export declare function ProgressSection(props: ProgressSectionProps): ReactNode;
