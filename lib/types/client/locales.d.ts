/**
 * Plugin-owned i18n dictionaries.
 *
 * Consumer plugins must NOT reach into better-sidebar's internal `t()` or its
 * `betterSidebar` dictionary namespace, so this plugin registers its own
 * namespace through the DSH `locale` service. `dsh-brief-sidebar` is outside the
 * `LocaleNamespaceMap` merge table, which is exactly what the untyped
 * `register(ns, dicts)` overload is for — but the dictionaries themselves stay
 * strictly paired: `zh` is the key-set source of truth and every other language
 * (`en`, plus the fr/de/it/ru/es/pt pack) is typed as
 * `Record<keyof typeof zh, string>`, so a missing or extra key is a COMPILE
 * error rather than a runtime fallback to the raw key.
 *
 * Every key referenced anywhere in `src/**` must exist in both dictionaries;
 * `tests/purity.spec.ts` asserts that, so a typo in a `t('…')` call cannot
 * ship as an untranslated literal.
 */
/** The namespace owned by this plugin (own vocabulary, own lifecycle). */
export declare const NS = "dsh-brief-sidebar";
/** Simplified Chinese dictionary — the key-set source of truth. */
export declare const zh: {
    'tab.title': string;
    'tab.desc': string;
    'section.progress': string;
    'progress.tabTodos': string;
    'progress.tabPlans': string;
    'plans.empty': string;
    'plans.emptyHint': string;
    'plans.readTag': string;
    'plans.currentTag': string;
    'section.deliverables': string;
    'board.empty': string;
    'board.emptyHint': string;
    'board.moreCompleted': string;
    'board.collapseCompleted': string;
    'board.unavailable': string;
    'board.unavailableHint': string;
    'status.pending': string;
    'status.inProgress': string;
    'status.completed': string;
    'deliverables.empty': string;
    'deliverables.emptyHint': string;
    'deliverables.history': string;
    'deliverables.historyMore': string;
    'deliverables.collapse': string;
    'deliverables.currentTurn': string;
    'deliverables.historyCapped': string;
    'deliverable.codeplanTag': string;
    'section.memorySlots': string;
    'slots.empty': string;
    'slots.emptyHint': string;
    'slots.openCount': string;
    'slots.viewMemory': string;
    'slots.status.open': string;
    'slots.status.done': string;
    'slots.status.dropped': string;
    'slots.status.expired': string;
    'section.memoryRecall': string;
    'recall.empty': string;
    'recall.count': string;
    'recall.rateHint': string;
    'recall.obsolete': string;
    'recall.obsoleteConfirm': string;
    'recall.obsoleted': string;
    'recall.rated': string;
    'recall.failed': string;
    'recall.obsoleteWhy': string;
    'recall.viewDetail': string;
    'recall.strikeHint': string;
    'recall.supersededHidden': string;
    'recall.activeGroup': string;
    'recall.historyGroup': string;
    'recall.supersededTag': string;
    'recall.noBody': string;
    'section.skillUsage': string;
    'section.references': string;
    'references.tabSkills': string;
    'references.tabMemory': string;
    'skillUsage.empty': string;
    'skillUsage.emptyHint': string;
    'skillUsage.uses': string;
    'skillUsage.count': string;
    'skillUsage.latestTag': string;
    'skillUsage.invokedGroup': string;
    'skillUsage.availableGroup': string;
    'skillUsage.availableCapped': string;
    'section.searchRefs': string;
    'references.tabSearch': string;
    'references.tabEcho': string;
    'searchRefs.empty': string;
    'searchRefs.emptyHint': string;
    'searchRefs.queryGroup': string;
    'searchRefs.sourceGroup': string;
    'searchRefs.hits': string;
    'searchRefs.latestTag': string;
    'searchRefs.noSourcesHint': string;
    'searchRefs.capped': string;
    'settings.title': string;
    'settings.desc': string;
    'settings.memorySlots': string;
    'settings.memorySlotsHint': string;
    'settings.memoryRecall': string;
    'settings.memoryRecallHint': string;
    'settings.spiritEcho': string;
    'settings.spiritEchoHint': string;
    'settings.unavailable': string;
    'settings.readonly': string;
    'section.spiritEcho': string;
    'echo.segmentCount': string;
    'echo.stepCount': string;
    'echo.openOriginal': string;
    'echo.skippedSummary': string;
    'echo.injectedEmpty': string;
    'echo.totalHint': string;
    'echo.latest': string;
    'echo.lastStep': string;
    'echo.injected': string;
    'echo.skipped': string;
    'echo.empty': string;
    'echo.emptyHint': string;
    'echo.goto': string;
    'echo.gotoGraph': string;
    'echo.gotoFail': string;
    'echo.viewMenu': string;
    'memoryView.button': string;
    'memoryView.preview': string;
    'memoryView.entry': string;
    'memoryView.graph2d': string;
    'memoryView.graph3d': string;
    'memoryView.failAbsent': string;
    'memoryView.failDisabled': string;
    'memoryView.failUnmounted': string;
    'memoryView.failUnregistered': string;
};
/** The key union: what a `t('…')` call may name inside this namespace. */
export type BriefKey = keyof typeof zh;
/** English dictionary, checked complete against the zh key set. */
export declare const en: Record<BriefKey, string>;
/** Japanese dictionary, checked complete against the zh key set. */
export declare const ja: Record<BriefKey, string>;
/** Korean dictionary, checked complete against the zh key set. */
export declare const ko: Record<BriefKey, string>;
/** French dictionary, checked complete against the zh key set. */
export declare const fr: Record<BriefKey, string>;
/** German dictionary, checked complete against the zh key set. */
export declare const de: Record<BriefKey, string>;
/** Italian dictionary, checked complete against the zh key set. */
export declare const it: Record<BriefKey, string>;
/** Russian dictionary, checked complete against the zh key set. */
export declare const ru: Record<BriefKey, string>;
/** Spanish dictionary, checked complete against the zh key set. */
export declare const es: Record<BriefKey, string>;
/** Brazilian Portuguese dictionary, checked complete against the zh key set. */
export declare const pt: Record<BriefKey, string>;
/**
 * All locales in the shape the locale service consumes. Registered in ONE call:
 * the registry rejects a duplicate `(namespace, locale)` pair and the
 * per-locale form would leave a half-registered namespace if a later call
 * threw. `zh`/`en` are the host built-ins; the fr/de/it/ru/es/pt pack rides the
 * same map form (every id is a valid BCP 47-style tag, so the registry accepts
 * it as-is).
 */
export declare const dictionaries: Record<string, Record<string, string>>;
/**
 * Expand the one `{count}` placeholder the deliverables totals line uses. The
 * locale binder is a plain key → string lookup (no interpolation machinery),
 * mirroring how `progressLine` composes its summary from parts.
 */
export declare function expandCount(template: string, count: number): string;
/**
 * Fill a `{total}` placeholder — the counter that says how many there really
 * are, as opposed to how many the (capped) list shows.
 */
export declare function expandTotal(template: string, total: number): string;
