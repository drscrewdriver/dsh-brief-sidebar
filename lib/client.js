window.__ModuleLoader__.load({
	id: "dsh-brief-sidebar",
	factory: (require) => {
		var module = { exports: {} };
		var exports = module.exports;
		Object.defineProperty(exports, Symbol.toStringTag, { value: "Module" });
		let react = require("react");
		let react_jsx_runtime = require("react/jsx-runtime");
		//#region src/client/use-projection.ts
		/**
		* Reading a live session projection from the client Session Controller.
		*
		* better-sidebar tab bodies are NOT rendered inside a DSH slot, so the
		* framework's `useProjection` standard prop is not available to them. The
		* equivalent face is reachable directly: the client Session Controller is a
		* cordis service on the root context, and each session binding exposes its
		* projections store (`SessionFace.projections.faceOf(key)`), which is the very
		* observable `useProjection` resolves. Since it is a bare
		* `{ getSnapshot, subscribe }` source, `useSyncExternalStore` binds it as-is —
		* no local mirror, no folding, and the value reference only changes when the
		* Host pushes a frame.
		*
		* Everything here is resolved defensively: a host without the Session
		* Controller, or a session that is not open any more, degrades to "capability
		* absent" (undefined) rather than throwing inside a render.
		*
		* This module is key-agnostic; the per-projection knowledge (which key, how to
		* narrow the raw value) lives with the feature modules that call it.
		*/
		/** A no-op unsubscribe, kept as one identity so effects never thrash. */
		const NO_SUBSCRIBE$2 = () => {};
		/** A source that never has a value — the absent-capability face. */
		const ABSENT$1 = {
			getSnapshot: () => void 0,
			subscribe: () => NO_SUBSCRIBE$2
		};
		/**
		* Whether a value really is a projection face.
		*
		* The store contract promises an identity-stable face for every key, so this
		* never fires against a healthy host. It exists because the fallback is worse
		* than the check: `useSyncExternalStore` would throw on a face-less key, and a
		* thrown render is a blank sidebar rather than a diagnosable "unavailable".
		*/
		function isFace(value) {
			if (value === null || typeof value !== "object") return false;
			const face = value;
			return typeof face.getSnapshot === "function" && typeof face.subscribe === "function";
		}
		/**
		* Resolve one projection face for one session.
		*
		* `ctx.get('sessions')` is the safe accessor (a direct `ctx.sessions` read can
		* throw on a context that does not carry the service yet).
		*
		* @param ctx - the client root context handed to the tab body.
		* @param sessionId - the tab's session scope; undefined means "no session".
		* @param key - the projection key to resolve.
		* @returns the projection face, or {@link ABSENT} when unreachable.
		*/
		function resolveFace(ctx, sessionId, key) {
			if (ctx === void 0 || sessionId === void 0) return ABSENT$1;
			const sessions = ctx.get("sessions");
			if (sessions === void 0 || typeof sessions.binding !== "function") return ABSENT$1;
			const projections = sessions.binding(sessionId)?.session?.projections;
			if (projections === void 0 || typeof projections.faceOf !== "function") return ABSENT$1;
			const face = projections.faceOf(key);
			return isFace(face) ? face : ABSENT$1;
		}
		/**
		* Read one frame of a projection without subscribing.
		*
		* The one-shot sibling of {@link useProjectionValue}, for consumers that are
		* not React components — the tab badge is a plain function called on every
		* tab-bar render, so it must neither hold a subscription nor allocate one.
		*
		* @param ctx - the client root context.
		* @param sessionId - the session whose projection is read.
		* @param key - the projection key to read.
		* @returns the raw snapshot: `undefined` while the capability is absent; the
		*   semantics of any other value belong to the projection's own contract.
		*/
		function projectionSnapshot(ctx, sessionId, key) {
			return resolveFace(ctx, sessionId, key).getSnapshot();
		}
		/**
		* Subscribe to one session projection by key.
		*
		* @param ctx - the client root context.
		* @param sessionId - the session whose projection is shown.
		* @param key - the projection key to subscribe to.
		* @returns the raw snapshot value, identity-stable across frames the host did
		*   not change. Narrowing is the caller's job.
		*/
		function useProjectionValue(ctx, sessionId, key) {
			const face = (0, react.useMemo)(() => resolveFace(ctx, sessionId, key), [
				ctx,
				sessionId,
				key
			]);
			const subscribe = (0, react.useCallback)((listener) => face.subscribe(listener), [face]);
			const getSnapshot = (0, react.useCallback)(() => face.getSnapshot(), [face]);
			return (0, react.useSyncExternalStore)(subscribe, getSnapshot, getSnapshot);
		}
		//#endregion
		//#region src/projection/keys.ts
		/**
		* The projection keys this plugin contributes to the session-projection
		* registry, and their wire views.
		*
		* The key is namespaced with the plugin name on purpose: the registry refuses
		* to share a key across differing `stateVersion`s, so a collision with a
		* future host-side deliverables unit would be a hard load error, not a silent
		* shadow. The view type is declared structurally (the plugin has no compile
		* dependency on `@deepseek-ai/dsh-session-projection`); the registry accepts
		* any string key at runtime.
		*/
		/** The projection key registered by this plugin's host half. */
		const DELIVERABLES_KEY = "dshSummaryDeliverables";
		/**
		* The second key: which skills this session actually loaded (the host's `skill`
		* tool, read off `tool/call.arguments`). Namespaced for the same reason as
		* {@link DELIVERABLES_KEY} — the registry hard-fails on a shared key with a
		* differing `stateVersion`, so a future host-side skill unit must not be able
		* to collide silently.
		*/
		const SKILL_USAGE_KEY = "dshSummarySkillUsage";
		/**
		* The search-reference key (queries and returned sources of this session's
		* web searches — the plugin's `advanced_search` and the harness's `web_search`).
		* Same rule as above: the name is ours, so no other host-side unit can answer
		* for it by accident.
		*/
		const SEARCH_REFS_KEY = "dshSummarySearchRefs";
		/**
		* The plan-files key: which `.agents/plans/<任务名>/` artifacts this session
		* touched, and which plan the reader bound with `/progress plan <slug>`.
		*
		* A key of its own (not folded into the deliverables view) because the two
		* answer different questions: the deliverables list is "what files did this
		* turn produce", while the plan list is "which plan is this session working
		* to, and where is its artifact set". Same collision rule as the keys above.
		*/
		const PLAN_FILES_KEY = "dshSummaryPlanFiles";
		//#endregion
		//#region src/client/brief/board.ts
		const STATUSES = [
			"pending",
			"in_progress",
			"completed"
		];
		/** Locale key per status. Kept here so this module owns the vocabulary. */
		const STATUS_KEY$1 = {
			pending: "status.pending",
			in_progress: "status.inProgress",
			completed: "status.completed"
		};
		/** Locale key for one status label. */
		function statusKey(status) {
			return STATUS_KEY$1[status];
		}
		/**
		* Narrow a raw projection value into a todo list.
		*
		* Three outcomes are kept apart on purpose, mirroring the store's own contract:
		* - `undefined` — the capability is ABSENT (no session, the host unit is
		*   unmounted, or no baseline/frame has carried the key yet);
		* - `[]` — the projection is present and the list is empty (`null` on the wire);
		* - a list — real entries.
		*
		* A malformed entry is dropped rather than thrown on: the projection is a
		* trusted Host value, but a shape drift must not blank the whole board.
		*
		* @param value - the raw `unknown` snapshot of the `todos` face.
		* @returns the validated list, or `undefined` when the capability is absent.
		*/
		function readTodos(value) {
			if (value === null) return [];
			if (!Array.isArray(value)) return void 0;
			const items = [];
			for (const raw of value) {
				if (raw === null || typeof raw !== "object") continue;
				const { content, status } = raw;
				if (typeof content !== "string") continue;
				if (typeof status !== "string" || !isStatus(status)) continue;
				items.push({
					content,
					status
				});
			}
			return items;
		}
		/** Whether a string is one of the three lifecycle values. */
		function isStatus(value) {
			return STATUSES.includes(value);
		}
		/** Count a todo list by status. */
		function countTodos(todos) {
			let completed = 0;
			let inProgress = 0;
			let pending = 0;
			for (const item of todos) if (item.status === "completed") completed += 1;
			else if (item.status === "in_progress") inProgress += 1;
			else pending += 1;
			return {
				total: todos.length,
				completed,
				inProgress,
				pending
			};
		}
		/**
		* The rows a collapsed board shows, plus how many finished entries were hid.
		*
		* Non-completed entries are ALWAYS kept, so folding never hides the work in
		* flight — only the finished tail is capped. Order is the projection's own
		* order; the function only decides which finished rows to drop, never how to
		* sort what remains.
		*
		* @param todos - the whole projection list, in display order.
		* @param expanded - whether the reader asked for every row.
		* @returns the rows to render and the count of dropped completed entries.
		*/
		function visibleTodos(todos, expanded) {
			let completed = 0;
			for (const item of todos) if (item.status === "completed") completed += 1;
			if (expanded || completed <= 5) return {
				rows: todos,
				hiddenCompleted: 0
			};
			const keep = new Array(todos.length).fill(true);
			let kept = 0;
			for (let index = todos.length - 1; index >= 0; index -= 1) {
				if (todos[index].status !== "completed") continue;
				kept += 1;
				if (kept > 5) keep[index] = false;
			}
			return {
				rows: todos.filter((_, index) => keep[index]),
				hiddenCompleted: completed - 5
			};
		}
		/** How many entries are not finished — the tab badge. */
		function unfinishedCount(todos) {
			const counts = countTodos(todos);
			return counts.inProgress + counts.pending;
		}
		/**
		* The one-line progress summary, composed from parts so no interpolation
		* machinery is needed (the locale binder is a plain key → string lookup).
		* Mirrors the official dock's own label.
		*/
		function progressLine(counts, t) {
			const parts = [`${t("status.completed")} ${counts.completed}/${counts.total}`];
			if (counts.inProgress > 0) parts.push(`${t("status.inProgress")} ${counts.inProgress}`);
			if (counts.pending > 0) parts.push(`${t("status.pending")} ${counts.pending}`);
			return parts.join(" · ");
		}
		//#endregion
		//#region src/client/brief/use-todos.ts
		/**
		* Reading the live `todos` projection — the thin, todo-specific wrapper around
		* the generic face resolver (`../use-projection`). The projection key is
		* registered by `dsh-tool-todo`; the host pushes finished whole values and the
		* client never folds it. Narrowing lives in `./board` (`readTodos`).
		*/
		/** The projection key registered by `dsh-tool-todo`. */
		const TODOS_KEY = "todos";
		/**
		* Subscribe to one session's todo list.
		*
		* @param ctx - the client root context.
		* @param sessionId - the session whose projection is shown.
		* @returns the list, `[]` for a present-but-empty projection, or `undefined`
		*   while the capability is absent.
		*/
		function useTodos(ctx, sessionId) {
			const raw = useProjectionValue(ctx, sessionId, TODOS_KEY);
			return (0, react.useMemo)(() => readTodos(raw), [raw]);
		}
		//#endregion
		//#region src/client/summary/FoldToggle.tsx
		/**
		* The two group chrome pieces the summary sections share: a counted group
		* title, and the toggle that folds a group away.
		*
		* Extracted because the deliverables section (本回合 / 更早改动) and the recall
		* section (活跃召回 / 其余历史召回) now fold a history group the same way. Two
		* private copies of the same button would drift the first time either section
		* touches padding — and the whole point of the split is that a reader can tell
		* "what is live now" from "what the session also contains" without learning a
		* different layout per section.
		*
		* Colours come from `--dsw-alias-*` tokens only (skin contract, enforced by
		* `tests/purity.spec.ts`).
		*/
		/** Section-level title under the section header: quieter, same left gutter. */
		const GROUP_HEADER_STYLE = {
			padding: "8px 12px 0",
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 11,
			fontWeight: 600
		};
		/** The fold switch: full-width hit area, tertiary text, chevron at the end. */
		const TOGGLE_STYLE = {
			background: "none",
			border: "none",
			font: "inherit",
			fontSize: 12,
			color: "var(--dsw-alias-label-tertiary)",
			cursor: "pointer",
			display: "flex",
			alignItems: "center",
			gap: 4,
			padding: "6px 12px",
			textAlign: "left",
			width: "calc(100% - 24px)"
		};
		/** The note beside a folded group (e.g. how many the capped list left out). */
		const CAPTION_STYLE = {
			padding: "0 12px 6px",
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 11,
			lineHeight: "16px"
		};
		const CHEVRON_STYLE$1 = (open) => ({
			flexShrink: 0,
			transition: "transform 0.16s",
			transform: open ? "rotate(180deg)" : "none"
		});
		/**
		* A counted group title. Renders nothing when the group is empty — an empty
		* "活跃召回 · 0" line would ask the reader to explain a heading rather than read
		* a fact.
		* @param props - already-interpolated text, plus an optional DOM marker.
		*/
		function GroupHeader(props) {
			if (props.text.length === 0) return null;
			return (0, react.createElement)("div", {
				style: GROUP_HEADER_STYLE,
				"data-dsh-brief-sidebar": props.marker ?? "group-header"
			}, props.text);
		}
		/**
		* The fold switch. `marker` is what tests (and the browser probe) click, so it
		* belongs to the component rather than to either caller's markup.
		* @param props - label, current state, DOM marker, click handler.
		*/
		function FoldToggle(props) {
			const { label, open, marker } = props;
			return (0, react.createElement)("button", {
				type: "button",
				"aria-expanded": open,
				style: TOGGLE_STYLE,
				"data-dsh-brief-sidebar": marker,
				onClick: () => {
					props.onToggle();
				}
			}, label, (0, react.createElement)("svg", {
				width: 10,
				height: 10,
				viewBox: "0 0 16 16",
				"aria-hidden": true,
				style: CHEVRON_STYLE$1(open)
			}, (0, react.createElement)("path", {
				d: "M4 6l4 4 4-4",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: 1.5,
				strokeLinecap: "round",
				strokeLinejoin: "round"
			})));
		}
		/** A quiet caption under a group, used for the "the list is capped" note. */
		function GroupCaption(props) {
			return (0, react.createElement)("div", {
				style: CAPTION_STYLE,
				"data-dsh-brief-sidebar": props.marker
			}, props.text);
		}
		//#endregion
		//#region src/client/locales.ts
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
		const NS = "dsh-brief-sidebar";
		/**
		* All locales in the shape the locale service consumes. Registered in ONE call:
		* the registry rejects a duplicate `(namespace, locale)` pair and the
		* per-locale form would leave a half-registered namespace if a later call
		* threw. `zh`/`en` are the host built-ins; the fr/de/it/ru/es/pt pack rides the
		* same map form (every id is a valid BCP 47-style tag, so the registry accepts
		* it as-is).
		*/
		const dictionaries = {
			zh: {
				"tab.title": "概要",
				"tab.desc": "当前会话的任务、产物与规划文件（只读）",
				"section.progress": "进展",
				"progress.tabTodos": "任务",
				"progress.tabPlans": "计划文件",
				"plans.empty": "本会话还没有碰过计划文件",
				"plans.emptyHint": "用 /progress plan <slug> 绑定计划，或读写 .agents/plans/ 下的四件套后出现在这里。",
				"plans.readTag": "已读",
				"plans.currentTag": "当前",
				"section.deliverables": "产物",
				"board.empty": "当前没有任务",
				"board.emptyHint": "模型调用 todo_write 之后，任务会出现在这里。",
				"board.moreCompleted": "还有 {count} 项已完成",
				"board.collapseCompleted": "收起已完成的 {count} 项",
				"board.unavailable": "任务暂不可用",
				"board.unavailableHint": "这个会话还没有收到 todo 数据；宿主推来第一帧后会自动显示。",
				"status.pending": "待处理",
				"status.inProgress": "进行中",
				"status.completed": "已完成",
				"deliverables.empty": "本回合暂无改动文件",
				"deliverables.emptyHint": "会话里成功写入或修改文件后，它们会实时出现在这里。",
				"deliverables.history": "更早改动的文件 · {count}",
				"deliverables.historyMore": "还有 {count} 条",
				"deliverables.collapse": "收起",
				"deliverables.currentTurn": "本回合改动 · {count}",
				"deliverables.historyCapped": "（会话共 {total} 个文件，列表已截断）",
				"deliverable.codeplanTag": "规划",
				"section.memorySlots": "记忆",
				"slots.empty": "当前没有激活的记忆槽位",
				"slots.emptyHint": "当 dsh-prime-memory 激活记忆槽位后，它们会实时出现在这里。",
				"slots.openCount": "开启 {count} 个槽位",
				"slots.viewMemory": "查看",
				"slots.status.open": "生效中",
				"slots.status.done": "已完成",
				"slots.status.dropped": "已弃置",
				"slots.status.expired": "已过期",
				"section.memoryRecall": "本会话召回",
				"recall.empty": "本会话还没有召回到记忆",
				"recall.count": "注入 {count} 条 · 被摘要取代的已折叠（清空会话才清除）",
				"recall.rateHint": "点选一条后可标注：0–5 相关度；-1 声明过时并退场（可恢复）",
				"recall.obsolete": "声明过时",
				"recall.obsoleteConfirm": "确认退场？",
				"recall.obsoleted": "已判过时",
				"recall.rated": "已评 {count} 分",
				"recall.failed": "标注失败：",
				"recall.obsoleteWhy": "声明过时后，该记忆退场（可恢复），下一轮会告知模型",
				"recall.viewDetail": "查看详情",
				"recall.strikeHint": "；判过时的条目会一直保留在列表里并划上删除线（清空会话才移除）",
				"recall.supersededHidden": "已隐藏 {count} 条被摘要取代的旧召回（正文已不在上下文）",
				"recall.activeGroup": "活跃召回 · {count}",
				"recall.historyGroup": "其余历史召回 · {count}",
				"recall.supersededTag": "已被摘要取代",
				"recall.noBody": "（本帧没有这条记忆的全文）",
				"section.skillUsage": "技能引用",
				"section.references": "引用",
				"references.tabSkills": "技能",
				"references.tabMemory": "记忆",
				"skillUsage.empty": "本会话还没载入过技能",
				"skillUsage.emptyHint": "模型用 skill 工具载入、或你直接点用某个技能后，技能名会实时出现在这里。",
				"skillUsage.uses": "{count} 次",
				"skillUsage.count": "载入 {count} 次 · {total} 个技能",
				"skillUsage.latestTag": "本轮",
				"skillUsage.invokedGroup": "已引用 · {count}",
				"skillUsage.availableGroup": "本会话可用 · {count}",
				"skillUsage.availableCapped": "（可用清单共 {count} 条，列表已截断）",
				"section.searchRefs": "搜索引用",
				"references.tabSearch": "搜索",
				"references.tabEcho": "回响",
				"searchRefs.empty": "本会话还没搜索过",
				"searchRefs.emptyHint": "模型调用 web_search 或 advanced_search 之后，查询与取回的来源会实时出现在这里。",
				"searchRefs.queryGroup": "查询 · {count}",
				"searchRefs.sourceGroup": "来源 · {count}",
				"searchRefs.hits": "返回 {count} 条",
				"searchRefs.latestTag": "本轮",
				"searchRefs.noSourcesHint": "（该版本未回传来源清单，升级 dsh-free-search 后可见）",
				"searchRefs.capped": "（会话共 {total} 条，列表已截断）",
				"settings.title": "概要侧栏",
				"settings.desc": "右侧栏概要 tab 的分区开关（只读展示）。",
				"settings.memorySlots": "记忆槽位分区",
				"settings.memorySlotsHint": "开启后，概要 tab 在进展与产物之下显示 dsh-prime-memory 的激活记忆槽位（只读）。",
				"settings.memoryRecall": "本会话召回分区",
				"settings.memoryRecallHint": "开启后，概要 tab 显示本会话已注入的记忆，并可标注相关度（0–5；-1 声明过时并退场）。被摘要取代的条目会自动折叠。",
				"settings.spiritEcho": "回响页签",
				"settings.spiritEchoHint": "开启后，「引用」内保留「回响」页签，列出本会话被 dsh-spirit 召回的回响条目与段落（落库，重启后仍在）。关掉则整个页签不出现。",
				"settings.unavailable": "配置面不可用，记忆分区按默认「开」处理。",
				"settings.readonly": "当前配置只读，无法在此修改。",
				"section.spiritEcho": "回响",
				"echo.segmentCount": "本会话 {count} 段回响",
				"echo.stepCount": "本会话 {count} 条回响",
				"echo.openOriginal": "查看原文",
				"echo.skippedSummary": "另有 {count} 轮未注入（{reasons}）",
				"echo.injectedEmpty": "（无摘要）",
				"echo.totalHint": "本会话共 {count} 段（跨重启保留）",
				"echo.latest": "最近：",
				"echo.lastStep": "上一轮：",
				"echo.injected": "注入",
				"echo.skipped": "跳过",
				"echo.empty": "本会话还没有被召回的回响段",
				"echo.emptyHint": "spirit 注入时会带回被勾起的旧片段，这里会列出本会话召回过的段落。",
				"echo.goto": "条目 →",
				"echo.gotoGraph": "星图 →",
				"echo.gotoFail": "打开回响失败",
				"echo.viewMenu": "查看",
				"memoryView.button": "详细展示",
				"memoryView.preview": "速览",
				"memoryView.entry": "条目",
				"memoryView.graph2d": "2D 图",
				"memoryView.graph3d": "3D 图",
				"memoryView.failAbsent": "记忆库不可用（未安装 dsh-prime-memory）",
				"memoryView.failDisabled": "记忆库入口已在记忆设置中关闭",
				"memoryView.failUnmounted": "当前宿主未挂载记忆库整页",
				"memoryView.failUnregistered": "宿主未注册记忆库页面"
			},
			en: {
				"tab.title": "Summary",
				"tab.desc": "Tasks, produced files and plan artifacts of this session (read-only)",
				"section.progress": "Progress",
				"progress.tabTodos": "Tasks",
				"progress.tabPlans": "Plan files",
				"plans.empty": "No plan files touched yet",
				"plans.emptyHint": "Bind a plan with /progress plan <slug>, or read/write one of the four artifacts under .agents/plans/.",
				"plans.readTag": "read",
				"plans.currentTag": "Current",
				"section.deliverables": "Produced files",
				"board.empty": "No tasks yet",
				"board.emptyHint": "Tasks show up here once the model calls todo_write.",
				"board.moreCompleted": "{count} more completed",
				"board.collapseCompleted": "Fold {count} completed tasks",
				"board.unavailable": "Tasks unavailable",
				"board.unavailableHint": "This session has not received any todo data yet; the board fills in on the first frame.",
				"status.pending": "Pending",
				"status.inProgress": "In progress",
				"status.completed": "Done",
				"deliverables.empty": "No files changed in this turn",
				"deliverables.emptyHint": "Files written or edited successfully in the session appear here live.",
				"deliverables.history": "Earlier changes · {count}",
				"deliverables.historyMore": "{count} more",
				"deliverables.collapse": "Fold",
				"deliverables.currentTurn": "This turn · {count}",
				"deliverables.historyCapped": "(the session produced {total} files; the list is capped)",
				"deliverable.codeplanTag": "Plan",
				"section.memorySlots": "Memory",
				"slots.empty": "No active memory slots",
				"slots.emptyHint": "Slots appear here live once dsh-prime-memory activates them.",
				"slots.openCount": "{count} slots open",
				"slots.viewMemory": "View",
				"slots.status.open": "Open",
				"slots.status.done": "Done",
				"slots.status.dropped": "Dropped",
				"slots.status.expired": "Expired",
				"section.memoryRecall": "Session recall",
				"recall.empty": "No memories recalled in this session yet",
				"recall.count": "{count} injected · superseded ones folded after compaction (cleared only on /clear)",
				"recall.rateHint": "Select a memory to mark it: 0–5 relevance; -1 declares it obsolete and retires it (restorable).",
				"recall.obsolete": "Obsolete",
				"recall.obsoleteConfirm": "Retire it?",
				"recall.obsoleted": "Marked obsolete",
				"recall.rated": "Rated {count}/5",
				"recall.failed": "Mark failed: ",
				"recall.obsoleteWhy": "Declaring it obsolete retires the record (restorable) and tells the model next turn",
				"recall.viewDetail": "View",
				"recall.strikeHint": "; an entry you mark obsolete stays listed, struck through (removed only when you clear the session)",
				"recall.supersededHidden": "{count} older recalls hidden — their text was replaced by a summary",
				"recall.activeGroup": "Active recalls · {count}",
				"recall.historyGroup": "Earlier recalls · {count}",
				"recall.supersededTag": "replaced by summary",
				"recall.noBody": "(this frame carries no full body for this record)",
				"section.skillUsage": "Skill references",
				"section.references": "References",
				"references.tabSkills": "Skills",
				"references.tabMemory": "Memory",
				"skillUsage.empty": "No skills loaded in this session",
				"skillUsage.emptyHint": "Skills show up here once the model loads one with the `skill` tool, or you invoke one directly.",
				"skillUsage.uses": "{count}x",
				"skillUsage.count": "{count} loads - {total} skills",
				"skillUsage.latestTag": "this turn",
				"skillUsage.invokedGroup": "Referenced · {count}",
				"skillUsage.availableGroup": "Available this session · {count}",
				"skillUsage.availableCapped": "({count} skills in the catalog; the list is capped)",
				"section.searchRefs": "Web searches",
				"references.tabSearch": "Searches",
				"references.tabEcho": "Echo",
				"searchRefs.empty": "No searches in this session",
				"searchRefs.emptyHint": "Queries and the sources they returned appear here once the model calls web_search or advanced_search.",
				"searchRefs.queryGroup": "Queries · {count}",
				"searchRefs.sourceGroup": "Sources · {count}",
				"searchRefs.hits": "{count} returned",
				"searchRefs.latestTag": "This turn",
				"searchRefs.noSourcesHint": "(this dsh-free-search build returns no source list; upgrade to see sources)",
				"searchRefs.capped": "({total} in the session; the list is capped)",
				"settings.title": "Brief sidebar",
				"settings.desc": "Section switches for the summary tab in the right sidebar (read-only views).",
				"settings.memorySlots": "Memory slots section",
				"settings.memorySlotsHint": "When on, the summary tab lists the active memory slots from dsh-prime-memory beneath progress and produced files (read-only).",
				"settings.memoryRecall": "Session recall section",
				"settings.memoryRecallHint": "When on, the Summary tab lists the memories injected this session and lets you rate them (0–5; -1 declares one obsolete and retires it). Entries a summary replaced are folded away.",
				"settings.spiritEcho": "Echo tab",
				"settings.spiritEchoHint": "When on, the reference pane keeps the Echo tab listing the echoed entries and recalled passages of this session (persisted across restarts). Off hides the tab entirely.",
				"settings.unavailable": "The config face is unavailable; the memory section falls back to its default (on).",
				"settings.readonly": "This config is read-only here; edits are not available.",
				"section.spiritEcho": "Echo",
				"echo.segmentCount": "{count} recalled passages in this session",
				"echo.stepCount": "{count} echo entries in this session",
				"echo.openOriginal": "Open original",
				"echo.skippedSummary": "{count} rounds injected nothing ({reasons})",
				"echo.injectedEmpty": "(no summary)",
				"echo.totalHint": "Passages in this session: {count} (kept across restarts)",
				"echo.latest": "Latest:",
				"echo.lastStep": "Last round:",
				"echo.injected": "injected",
				"echo.skipped": "skipped",
				"echo.empty": "No echo passage recalled in this session yet",
				"echo.emptyHint": "Passages that dsh-spirit recalled into this session will be listed here.",
				"echo.goto": "Entries →",
				"echo.gotoGraph": "Star map →",
				"echo.gotoFail": "Could not open the echo page",
				"echo.viewMenu": "View",
				"memoryView.button": "Details",
				"memoryView.preview": "Quick view",
				"memoryView.entry": "Entries",
				"memoryView.graph2d": "2D graph",
				"memoryView.graph3d": "3D graph",
				"memoryView.failAbsent": "Memory library unavailable (dsh-prime-memory is not installed)",
				"memoryView.failDisabled": "The memory library entry is disabled in memory settings",
				"memoryView.failUnmounted": "This host does not mount the memory library page",
				"memoryView.failUnregistered": "The host has not registered the memory library page"
			},
			ja: {
				"tab.title": "概要",
				"tab.desc": "このセッションのタスク・成果物・計画ファイル（読み取り専用）",
				"section.progress": "進行状況",
				"progress.tabTodos": "タスク",
				"progress.tabPlans": "計画ファイル",
				"plans.empty": "このセッションでは計画ファイルをまだ触っていません",
				"plans.emptyHint": "/progress plan <slug> で計画を束縛するか、.agents/plans/ の四件セットを読み書きすると表示されます。",
				"plans.readTag": "既読",
				"plans.currentTag": "現在",
				"section.deliverables": "成果物",
				"board.empty": "現在タスクはありません",
				"board.emptyHint": "モデルが todo_write を呼び出すと、タスクがここに表示されます。",
				"board.moreCompleted": "ほか {count} 件完了",
				"board.collapseCompleted": "完了した {count} 件を折りたたむ",
				"board.unavailable": "タスクを利用できません",
				"board.unavailableHint": "このセッションはまだ todo データを受信していません。ホストが最初のフレームを送ると自動的に表示されます。",
				"status.pending": "未対応",
				"status.inProgress": "進行中",
				"status.completed": "完了",
				"deliverables.empty": "このターンで変更されたファイルはありません",
				"deliverables.emptyHint": "セッションでファイルの書き込み・変更が成功すると、ここにリアルタイムで表示されます。",
				"deliverables.history": "以前の変更 · {count}",
				"deliverables.historyMore": "ほか {count} 件",
				"deliverables.collapse": "折りたたむ",
				"deliverables.currentTurn": "このターン · {count}",
				"deliverables.historyCapped": "（セッション全体で {total} ファイル、一覧は上限で省略）",
				"deliverable.codeplanTag": "計画",
				"section.memorySlots": "メモリ",
				"slots.empty": "アクティブなメモリスロットはありません",
				"slots.emptyHint": "dsh-prime-memory がスロットをアクティブにすると、ここにリアルタイムで表示されます。",
				"slots.openCount": "有効なスロット: {count} 件",
				"slots.viewMemory": "表示",
				"slots.status.open": "有効",
				"slots.status.done": "完了",
				"slots.status.dropped": "破棄",
				"slots.status.expired": "期限切れ",
				"section.memoryRecall": "このセッションの想起",
				"recall.empty": "このセッションではまだ記憶を想起していません",
				"recall.count": "{count} 件を注入 · 要約に置き換わった分は折りたたみ（/clear でのみ消去）",
				"recall.rateHint": "行を選ぶと採点できます：0–5 関連度；-1 は「古い」と宣言して退場（復元可）。",
				"recall.obsolete": "古いと宣言",
				"recall.obsoleteConfirm": "退場させますか？",
				"recall.obsoleted": "古いと判定済み",
				"recall.rated": "{count} 点",
				"recall.failed": "採点に失敗：",
				"recall.obsoleteWhy": "古いと宣言すると記録は退場（復元可）、次のターンでモデルに伝わります",
				"recall.viewDetail": "詳細",
				"recall.strikeHint": "；古いと宣言した項目は取り消し線のまま一覧に保持されます（セッションをクリアすると消えます）",
				"recall.supersededHidden": "要約に置き換わった旧召回 {count} 件を非表示（本文はコンテキストにない）",
				"recall.activeGroup": "アクティブな想起 · {count}",
				"recall.historyGroup": "その他の履歴想起 · {count}",
				"recall.supersededTag": "要約に置換済み",
				"recall.noBody": "このフレームには全文が含まれていない",
				"section.skillUsage": "スキル参照",
				"section.references": "参照",
				"references.tabSkills": "スキル",
				"references.tabMemory": "メモリ",
				"skillUsage.empty": "このセッションではスキルを読み込んでいません",
				"skillUsage.emptyHint": "モデルが skill ツールで読み込むか、あなたがスキルを直接起動すると、ここにリアルタイムで表示されます。",
				"skillUsage.uses": "{count} 回",
				"skillUsage.count": "読み込み {count} 回 · スキル {total} 件",
				"skillUsage.latestTag": "このターン",
				"skillUsage.invokedGroup": "参照済み · {count}",
				"skillUsage.availableGroup": "このセッションで利用可能 · {count}",
				"skillUsage.availableCapped": "（カタログは全 {count} 件、一覧は上限で省略）",
				"section.searchRefs": "Web 検索",
				"references.tabSearch": "検索",
				"references.tabEcho": "回響",
				"searchRefs.empty": "このセッションではまだ検索していません",
				"searchRefs.emptyHint": "モデルが web_search または advanced_search を呼び出すと、クエリと取得した出典がここに表示されます。",
				"searchRefs.queryGroup": "クエリ · {count}",
				"searchRefs.sourceGroup": "ソース · {count}",
				"searchRefs.hits": "{count} 件返却",
				"searchRefs.latestTag": "今回のターン",
				"searchRefs.noSourcesHint": "（この dsh-free-search ビルドはソース一覧を返しません。アップグレードすると表示されます）",
				"searchRefs.capped": "（セッション全体で {total} 件、一覧は上限で省略）",
				"settings.title": "概要サイドバー",
				"settings.desc": "右サイドバー概要タブのセクション表示切り替え（読み取り専用）。",
				"settings.memorySlots": "メモリスロットセクション",
				"settings.memorySlotsHint": "オンにすると、概要タブの進行状況と成果物の下に dsh-prime-memory のアクティブなメモリスロット（読み取り専用）が表示されます。",
				"settings.memoryRecall": "セッション想起のセクション",
				"settings.memoryRecallHint": "有効にすると概要タブに本セッションで注入された記憶を表示し、関連度（0–5、-1 は陳腐化を宣言して退場）を付けられます。要約に置き換わった項目は自動で折りたたまれます。",
				"settings.spiritEcho": "回想タブ",
				"settings.spiritEchoHint": "有効にすると「引用」内に「回想」タブが残り、本セッションの回想エントリーと想起された断章を並べます（保存され、再起動後も残ります）。",
				"settings.unavailable": "設定画面を利用できません。メモリセクションは既定（オン）で動作します。",
				"settings.readonly": "この設定はここでは読み取り専用のため変更できません。",
				"section.spiritEcho": "回響",
				"echo.segmentCount": "本セッション: {count} 件の回想",
				"echo.stepCount": "本セッション: {count} 件のエコー",
				"echo.openOriginal": "原文を開く",
				"echo.skippedSummary": "ほかに {count} 回は注入なし（{reasons}）",
				"echo.injectedEmpty": "（摘要なし）",
				"echo.totalHint": "本セッション合計 {count} 件（再起動後も保持）",
				"echo.latest": "最新：",
				"echo.lastStep": "前回：",
				"echo.injected": "注入",
				"echo.skipped": "スキップ",
				"echo.empty": "このセッションで回想された断章はまだありません",
				"echo.emptyHint": "dsh-spirit が想起した断章がここに並びます。",
				"echo.goto": "項目 →",
				"echo.gotoGraph": "星図 →",
				"echo.gotoFail": "エコー画面を開けませんでした",
				"echo.viewMenu": "表示",
				"memoryView.button": "詳細表示",
				"memoryView.preview": "プレビュー",
				"memoryView.entry": "項目",
				"memoryView.graph2d": "2D 図",
				"memoryView.graph3d": "3D 図",
				"memoryView.failAbsent": "メモリライブラリを利用できません（dsh-prime-memory 未インストール）",
				"memoryView.failDisabled": "メモリ設定でメモリライブラリ入口が無効です",
				"memoryView.failUnmounted": "このホストはメモリライブラリページをマウントしていません",
				"memoryView.failUnregistered": "ホストがメモリライブラリページを登録していません"
			},
			ko: {
				"tab.title": "요약",
				"tab.desc": "현재 세션의 작업, 산출물 및 계획 파일(읽기 전용)",
				"section.progress": "진행 상황",
				"progress.tabTodos": "작업",
				"progress.tabPlans": "계획 파일",
				"plans.empty": "이 세션에서는 아직 계획 파일을 건드리지 않았습니다",
				"plans.emptyHint": "/progress plan <slug>로 계획을 바인딩하거나 .agents/plans/ 아래 네 가지 산출물을 읽기/쓰기하면 여기에 표시됩니다.",
				"plans.readTag": "읽음",
				"plans.currentTag": "현재",
				"section.deliverables": "산출물",
				"board.empty": "현재 작업이 없습니다",
				"board.emptyHint": "모델이 todo_write를 호출하면 작업이 여기에 표시됩니다.",
				"board.moreCompleted": "완료 {count}개 더",
				"board.collapseCompleted": "완료된 {count}개 접기",
				"board.unavailable": "작업을 사용할 수 없습니다",
				"board.unavailableHint": "이 세션은 아직 todo 데이터를 받지 못했습니다. 호스트가 첫 프레임을 보내면 자동으로 표시됩니다.",
				"status.pending": "대기 중",
				"status.inProgress": "진행 중",
				"status.completed": "완료",
				"deliverables.empty": "이번 턴에 변경된 파일이 없습니다",
				"deliverables.emptyHint": "세션에서 파일을 성공적으로 작성하거나 수정하면 여기에 실시간으로 표시됩니다.",
				"deliverables.history": "이전 변경 사항 · {count}",
				"deliverables.historyMore": "외 {count}개",
				"deliverables.collapse": "접기",
				"deliverables.currentTurn": "이번 턴 · {count}",
				"deliverables.historyCapped": "(세션 전체 {total}개 파일, 목록은 잘림)",
				"deliverable.codeplanTag": "계획",
				"section.memorySlots": "메모리",
				"slots.empty": "활성화된 메모리 슬롯이 없습니다",
				"slots.emptyHint": "dsh-prime-memory가 슬롯을 활성화하면 여기에 실시간으로 표시됩니다.",
				"slots.openCount": "열린 슬롯: {count}개",
				"slots.viewMemory": "보기",
				"slots.status.open": "활성",
				"slots.status.done": "완료",
				"slots.status.dropped": "폐기",
				"slots.status.expired": "만료",
				"section.memoryRecall": "이 세션 회상",
				"recall.empty": "이 세션에서는 아직 기억을 회상하지 않았습니다",
				"recall.count": "{count}건 주입 · 요약으로 대체된 항목은 접힘(/clear 시에만 삭제)",
				"recall.rateHint": "항목을 선택하면 평가할 수 있습니다: 0–5 관련도; -1은 오래된 것으로 선언하여 삭제(복원 가능).",
				"recall.obsolete": "오래됨 선언",
				"recall.obsoleteConfirm": "삭제할까요?",
				"recall.obsoleted": "오래된 것으로 판정됨",
				"recall.rated": "{count}점 평가됨",
				"recall.failed": "평가 실패: ",
				"recall.obsoleteWhy": "낡음으로 선언하면 기록이 퇴장하며(복원 가능), 다음 턴에서 모델에 알립니다",
				"recall.viewDetail": "상세 보기",
				"recall.strikeHint": "；낡음으로 선언한 항목은 취소선 상태로 목록에 계속 표시됩니다(세션을 비우면 제거)",
				"recall.supersededHidden": "요약으로 대체된 이전 회수 {count}건 숨김(본문이 컨텍스트에 없음)",
				"recall.activeGroup": "활성 회상 · {count}",
				"recall.historyGroup": "나머지 이전 회상 · {count}",
				"recall.supersededTag": "요약에 대체됨",
				"recall.noBody": "이 프레임에는 이 기록의 전문이 없습니다",
				"section.skillUsage": "스킬 참조",
				"section.references": "참조",
				"references.tabSkills": "스킬",
				"references.tabMemory": "메모리",
				"skillUsage.empty": "이 세션에서 스킬을 불러오지 않았습니다",
				"skillUsage.emptyHint": "모델이 skill 도구로 불러오거나 당신이 스킬을 직접 실행하면 여기에 실시간으로 나타납니다.",
				"skillUsage.uses": "{count}회",
				"skillUsage.count": "불러오기 {count}회 · 스킬 {total}개",
				"skillUsage.latestTag": "이 턴",
				"skillUsage.invokedGroup": "참조됨 · {count}",
				"skillUsage.availableGroup": "이 세션에서 사용 가능 · {count}",
				"skillUsage.availableCapped": "(카탈로그 전체 {count}개, 목록은 잘림)",
				"section.searchRefs": "웹 검색",
				"references.tabSearch": "검색",
				"references.tabEcho": "에코",
				"searchRefs.empty": "이 세션에서는 아직 검색하지 않았습니다",
				"searchRefs.emptyHint": "모델이 web_search 또는 advanced_search를 호출하면 쿼리와 가져온 출처가 여기에 표시됩니다.",
				"searchRefs.queryGroup": "쿼리 · {count}",
				"searchRefs.sourceGroup": "소스 · {count}",
				"searchRefs.hits": "{count}件 반환",
				"searchRefs.latestTag": "이번 턴",
				"searchRefs.noSourcesHint": "(이 dsh-free-search 빌드는 소스 목록을 반환하지 않습니다. 업그레이드 필요)",
				"searchRefs.capped": "(세션 전체 {total}건, 목록은 잘림)",
				"settings.title": "요약 사이드바",
				"settings.desc": "오른쪽 사이드바 요약 탭의 섹션 표시 전환(읽기 전용).",
				"settings.memorySlots": "메모리 슬롯 섹션",
				"settings.memorySlotsHint": "켜면 요약 탭의 진행 상황과 산출물 아래에 dsh-prime-memory의 활성 메모리 슬롯(읽기 전용)이 표시됩니다.",
				"settings.memoryRecall": "세션 회상 섹션",
				"settings.memoryRecallHint": "켜면 요약 탭에 이번 세션에서 주입된 기억을 표시하고 관련도(0–5, -1은 노후 선언 후 퇴장)를 매길 수 있습니다. 요약으로 대체된 항목은 자동으로 접힙니다.",
				"settings.spiritEcho": "에코 탭",
				"settings.spiritEchoHint": "켜면 「참조」 안에 「에코」 탭이 남아 이 세션의 에코 항목과 되살린 구절을 나열합니다(저장되어 재시작 후에도 남습니다).",
				"settings.unavailable": "설정 화면을 사용할 수 없어 메모리 섹션은 기본값(켜짐)으로 동작합니다.",
				"settings.readonly": "이 설정은 여기서 읽기 전용이므로 변경할 수 없습니다.",
				"section.spiritEcho": "에코",
				"echo.segmentCount": "이 세션: {count}개 회상",
				"echo.stepCount": "이 세션: {count}건의 에코",
				"echo.openOriginal": "원문 보기",
				"echo.skippedSummary": "그 밖에 {count}회는 주입 없음({reasons})",
				"echo.injectedEmpty": "(요약 없음)",
				"echo.totalHint": "이 세션 총 {count}개(재시작 후에도 유지)",
				"echo.latest": "최근:",
				"echo.lastStep": "지난 회차:",
				"echo.injected": "주입",
				"echo.skipped": "건너뜀",
				"echo.empty": "이 세션에서 회상된 구절이 아직 없습니다",
				"echo.emptyHint": "dsh-spirit 이 되살린 구절이 여기에 나열됩니다.",
				"echo.goto": "항목 →",
				"echo.gotoGraph": "성도 →",
				"echo.gotoFail": "에코 화면을 열지 못했습니다",
				"echo.viewMenu": "보기",
				"memoryView.button": "상세 보기",
				"memoryView.preview": "빠른 보기",
				"memoryView.entry": "항목",
				"memoryView.graph2d": "2D 그래프",
				"memoryView.graph3d": "3D 그래프",
				"memoryView.failAbsent": "메모리 라이브러리를 사용할 수 없습니다(dsh-prime-memory 미설치)",
				"memoryView.failDisabled": "메모리 설정에서 메모리 라이브러리 입구가 꺼져 있습니다",
				"memoryView.failUnmounted": "현재 호스트가 메모리 라이브러리 페이지를 마운트하지 않았습니다",
				"memoryView.failUnregistered": "호스트가 메모리 라이브러리 페이지를 등록하지 않았습니다"
			},
			fr: {
				"tab.title": "Résumé",
				"tab.desc": "Tâches, fichiers produits et plans de la session (lecture seule)",
				"section.progress": "Avancement",
				"progress.tabTodos": "Tâches",
				"progress.tabPlans": "Fichiers de plan",
				"plans.empty": "Aucun fichier de plan touché pour l’instant",
				"plans.emptyHint": "Liez un plan avec /progress plan <slug>, ou lisez/écrivez l’un des quatre artefacts sous .agents/plans/.",
				"plans.readTag": "lu",
				"plans.currentTag": "Actuel",
				"section.deliverables": "Fichiers produits",
				"board.empty": "Aucune tâche pour le moment",
				"board.emptyHint": "Les tâches apparaissent ici dès que le modèle appelle todo_write.",
				"board.moreCompleted": "{count} de plus terminés",
				"board.collapseCompleted": "Replier les {count} tâches terminées",
				"board.unavailable": "Tâches indisponibles",
				"board.unavailableHint": "Cette session n’a pas encore reçu de données todo ; le tableau se remplit dès la première trame.",
				"status.pending": "En attente",
				"status.inProgress": "En cours",
				"status.completed": "Terminé",
				"deliverables.empty": "Aucun fichier modifié à ce tour",
				"deliverables.emptyHint": "Les fichiers écrits ou modifiés dans la session apparaissent ici en direct.",
				"deliverables.history": "Modifications antérieures · {count}",
				"deliverables.historyMore": "{count} de plus",
				"deliverables.collapse": "Replier",
				"deliverables.currentTurn": "Ce tour-ci · {count}",
				"deliverables.historyCapped": "(la session a produit {total} fichiers ; la liste est tronquée)",
				"deliverable.codeplanTag": "Plan",
				"section.memorySlots": "Mémoire",
				"slots.empty": "Aucun emplacement mémoire actif",
				"slots.emptyHint": "Les emplacements apparaissent ici en direct dès que dsh-prime-memory les active.",
				"slots.openCount": "{count} emplacements ouverts",
				"slots.viewMemory": "Voir",
				"slots.status.open": "Actif",
				"slots.status.done": "Terminé",
				"slots.status.dropped": "Abandonné",
				"slots.status.expired": "Expiré",
				"section.memoryRecall": "Rappel de la session",
				"recall.empty": "Aucun souvenir rappelé dans cette session",
				"recall.count": "{count} injectés · les remplacés par un résumé sont repliés après compression (effacés par /clear)",
				"recall.rateHint": "Sélectionnez un souvenir pour le noter : 0–5 pertinence ; -1 le déclare obsolète et le retire (récupérable).",
				"recall.obsolete": "Obsolète",
				"recall.obsoleteConfirm": "Le retirer ?",
				"recall.obsoleted": "Déclaré obsolète",
				"recall.rated": "Noté {count}/5",
				"recall.failed": "Échec de la note : ",
				"recall.obsoleteWhy": "Déclarer obsolète retire l’enregistrement (récupérable) et prévient le modèle au tour suivant",
				"recall.viewDetail": "Détails",
				"recall.strikeHint": " ; une entrée déclarée obsolète reste listée, barrée (retirée uniquement quand vous videz la session)",
				"recall.supersededHidden": "{count} anciens rappels masqués — leur texte a été remplacé par un résumé",
				"recall.activeGroup": "Rappels actifs · {count}",
				"recall.historyGroup": "Rappels antérieurs · {count}",
				"recall.supersededTag": "remplacé par le résumé",
				"recall.noBody": "(aucun texte complet pour cette entrée dans cette trame)",
				"section.skillUsage": "Références de compétences",
				"section.references": "Références",
				"references.tabSkills": "Compétences",
				"references.tabMemory": "Mémoire",
				"skillUsage.empty": "Aucune compétence chargée dans cette session",
				"skillUsage.emptyHint": "Les compétences apparaissent ici dès que le modèle en charge une via l’outil `skill`, ou quand vous en lancez une directement.",
				"skillUsage.uses": "{count}×",
				"skillUsage.count": "{count} chargements · {total} compétences",
				"skillUsage.latestTag": "ce tour",
				"skillUsage.invokedGroup": "Référencées · {count}",
				"skillUsage.availableGroup": "Disponibles dans cette session · {count}",
				"skillUsage.availableCapped": "({count} compétences au catalogue ; la liste est tronquée)",
				"section.searchRefs": "Recherches web",
				"references.tabSearch": "Recherches",
				"references.tabEcho": "Écho",
				"searchRefs.empty": "Aucune recherche dans cette session",
				"searchRefs.emptyHint": "Les requêtes et les sources obtenues s’affichent ici dès que le modèle appelle web_search ou advanced_search.",
				"searchRefs.queryGroup": "Requêtes · {count}",
				"searchRefs.sourceGroup": "Sources · {count}",
				"searchRefs.hits": "{count} renvoyées",
				"searchRefs.latestTag": "Ce tour-ci",
				"searchRefs.noSourcesHint": "(cette version de dsh-free-search ne renvoie pas la liste des sources ; mettez à jour)",
				"searchRefs.capped": "({total} dans la session ; la liste est tronquée)",
				"settings.title": "Barre latérale Résumé",
				"settings.desc": "Interrupteurs des sections de l’onglet Résumé de la barre latérale (lecture seule).",
				"settings.memorySlots": "Section des emplacements mémoire",
				"settings.memorySlotsHint": "Une fois activé, l’onglet Résumé liste les emplacements mémoire actifs de dsh-prime-memory sous l’avancement et les fichiers produits (lecture seule).",
				"settings.memoryRecall": "Section rappel de session",
				"settings.memoryRecallHint": "Actif, onglet Résumé : liste les souvenirs injectés dans cette session et permet de les noter (0–5 ; -1 déclare obsolète et retire). Les entrées remplacées par un résumé sont repliées.",
				"settings.spiritEcho": "Onglet Écho",
				"settings.spiritEchoHint": "Actif, le volet Références garde l'onglet Écho listant les entrées d'écho et les passages rappelés de cette session (conservés après redémarrage). Désactivé, l'onglet disparaît.",
				"settings.unavailable": "Le canal de configuration est indisponible ; la section mémoire revient à sa valeur par défaut (activée).",
				"settings.readonly": "Cette configuration est en lecture seule ici ; aucune modification possible.",
				"section.spiritEcho": "Écho",
				"echo.segmentCount": "Cette session : {count} passages rappelés",
				"echo.stepCount": "Cette session : {count} entrées d'écho",
				"echo.openOriginal": "Ouvrir l'original",
				"echo.skippedSummary": "{count} tours sans injection ({reasons})",
				"echo.injectedEmpty": "(sans résumé)",
				"echo.totalHint": "Passages de cette session : {count} (conservés après redémarrage)",
				"echo.latest": "Dernier :",
				"echo.lastStep": "Tour précédent :",
				"echo.injected": "injecté",
				"echo.skipped": "ignoré",
				"echo.empty": "Aucun passage d'écho rappelé dans cette session",
				"echo.emptyHint": "Les passages rappelés par dsh-spirit dans cette session s'afficheront ici.",
				"echo.goto": "Entrées →",
				"echo.gotoGraph": "Carte stellaire →",
				"echo.gotoFail": "Impossible d'ouvrir l'écho",
				"echo.viewMenu": "Voir",
				"memoryView.button": "Détails",
				"memoryView.preview": "Aperçu",
				"memoryView.entry": "Entrées",
				"memoryView.graph2d": "Graphe 2D",
				"memoryView.graph3d": "Graphe 3D",
				"memoryView.failAbsent": "Bibliothèque mémoire indisponible (dsh-prime-memory n'est pas installé)",
				"memoryView.failDisabled": "L'entrée de la bibliothèque mémoire est désactivée dans les réglages",
				"memoryView.failUnmounted": "Cet hôte ne monte pas la page de la bibliothèque mémoire",
				"memoryView.failUnregistered": "L'hôte n'a pas enregistré la page de la bibliothèque mémoire"
			},
			de: {
				"tab.title": "Übersicht",
				"tab.desc": "Aufgaben, erzeugte Dateien und Pläne dieser Sitzung (schreibgeschützt)",
				"section.progress": "Fortschritt",
				"progress.tabTodos": "Aufgaben",
				"progress.tabPlans": "Plandateien",
				"plans.empty": "Noch keine Plandateien berührt",
				"plans.emptyHint": "Binde einen Plan mit /progress plan <slug> oder lies/schreibe eines der vier Artefakte unter .agents/plans/.",
				"plans.readTag": "gelesen",
				"plans.currentTag": "Aktuell",
				"section.deliverables": "Erzeugte Dateien",
				"board.empty": "Noch keine Aufgaben",
				"board.emptyHint": "Aufgaben erscheinen hier, sobald das Modell todo_write aufruft.",
				"board.moreCompleted": "noch {count} erledigt",
				"board.collapseCompleted": "{count} erledigte Aufgaben einklappen",
				"board.unavailable": "Aufgaben nicht verfügbar",
				"board.unavailableHint": "Diese Sitzung hat noch keine Todo-Daten erhalten; das Board füllt sich mit dem ersten Frame.",
				"status.pending": "Ausstehend",
				"status.inProgress": "In Bearbeitung",
				"status.completed": "Fertig",
				"deliverables.empty": "Keine Dateien in diesem Durchgang geändert",
				"deliverables.emptyHint": "In der Sitzung erfolgreich geschriebene oder geänderte Dateien erscheinen hier live.",
				"deliverables.history": "Frühere Änderungen · {count}",
				"deliverables.historyMore": "noch {count}",
				"deliverables.collapse": "Einklappen",
				"deliverables.currentTurn": "Dieser Durchlauf · {count}",
				"deliverables.historyCapped": "(die Sitzung erzeugte {total} Dateien; die Liste ist gekürzt)",
				"deliverable.codeplanTag": "Plan",
				"section.memorySlots": "Gedächtnis",
				"slots.empty": "Keine aktiven Speicherplätze",
				"slots.emptyHint": "Sobald dsh-prime-memory Slots aktiviert, erscheinen sie hier in Echtzeit.",
				"slots.openCount": "{count} Slots offen",
				"slots.viewMemory": "Anzeigen",
				"slots.status.open": "Offen",
				"slots.status.done": "Erledigt",
				"slots.status.dropped": "Verworfen",
				"slots.status.expired": "Abgelaufen",
				"section.memoryRecall": "Sitzungserinnerung",
				"recall.empty": "In dieser Sitzung wurden noch keine Erinnerungen geholt",
				"recall.count": "{count} eingefügt · die durch eine Zusammenfassung ersetzten sind nach der Komprimierung eingeklappt (bei /clear gelöscht)",
				"recall.rateHint": "Ein Eintrag auswählen zum Bewerten: 0–5 Relevanz; -1 erklärt ihn für veraltet und entfernt ihn (wiederherstellbar).",
				"recall.obsolete": "Veraltet",
				"recall.obsoleteConfirm": "Entfernen?",
				"recall.obsoleted": "Als veraltet markiert",
				"recall.rated": "Bewertet {count}/5",
				"recall.failed": "Bewertung fehlgeschlagen: ",
				"recall.obsoleteWhy": "Als veraltet erklären versetzt den Eintrag in den Ruhestand (wiederherstellbar) und informiert das Modell in der nächsten Runde",
				"recall.viewDetail": "Details",
				"recall.strikeHint": "; ein als veraltet markierter Eintrag bleibt durchgestrichen in der Liste (erst beim Leeren der Sitzung entfernt)",
				"recall.supersededHidden": "{count} ältere Treffer ausgeblendet — ihr Text wurde durch eine Zusammenfassung ersetzt",
				"recall.activeGroup": "Aktive Abrufe · {count}",
				"recall.historyGroup": "Weitere Abrufe · {count}",
				"recall.supersededTag": "durch Zusammenfassung ersetzt",
				"recall.noBody": "(dieser Rahmen enthält keinen vollständigen Text für diesen Eintrag)",
				"section.skillUsage": "Skill-Referenzen",
				"section.references": "Referenzen",
				"references.tabSkills": "Skills",
				"references.tabMemory": "Speicher",
				"skillUsage.empty": "In dieser Sitzung wurden keine Skills geladen",
				"skillUsage.emptyHint": "Skills erscheinen hier, sobald das Modell einen über das `skill`-Tool lädt oder du einen direkt aufrufst.",
				"skillUsage.uses": "{count}x",
				"skillUsage.count": "{count} Ladungen · {total} Skills",
				"skillUsage.latestTag": "diese Runde",
				"skillUsage.invokedGroup": "Referenziert · {count}",
				"skillUsage.availableGroup": "In dieser Sitzung verfügbar · {count}",
				"skillUsage.availableCapped": "({count} Skills im Katalog; die Liste ist gekürzt)",
				"section.searchRefs": "Websuchen",
				"references.tabSearch": "Suchen",
				"references.tabEcho": "Echo",
				"searchRefs.empty": "Keine Suchen in dieser Sitzung",
				"searchRefs.emptyHint": "Abfragen und die gelieferten Quellen erscheinen hier, sobald das Modell web_search oder advanced_search aufruft.",
				"searchRefs.queryGroup": "Abfragen · {count}",
				"searchRefs.sourceGroup": "Quellen · {count}",
				"searchRefs.hits": "{count} zurückgegeben",
				"searchRefs.latestTag": "Dieser Durchlauf",
				"searchRefs.noSourcesHint": "(dieser dsh-free-search-Build liefert keine Quellenliste; aktualisieren, um Quellen zu sehen)",
				"searchRefs.capped": "({total} in der Sitzung; die Liste ist gekürzt)",
				"settings.title": "Übersicht-Seitenleiste",
				"settings.desc": "Schalter für die Abschnitte des Übersicht-Tabs in der rechten Seitenleiste (schreibgeschützt).",
				"settings.memorySlots": "Speicherplätze-Abschnitt",
				"settings.memorySlotsHint": "Ist der Schalter eingeschaltet, listet der Übersicht-Tab die aktiven Speicherplätze aus dsh-prime-memory unter Fortschritt und erzeugten Dateien auf (schreibgeschützt).",
				"settings.memoryRecall": "Bereich Sitzungserinnerung",
				"settings.memoryRecallHint": "Aktiv: Der Tab „Zusammenfassung“ listet die in dieser Sitzung eingefügten Erinnerungen und erlaubt Bewertungen (0–5; -1 erklärt für veraltet und entfernt). Durch eine Zusammenfassung ersetzte Einträge werden eingeklappt.",
				"settings.spiritEcho": "Echo-Tab",
				"settings.spiritEchoHint": "Aktiv bleibt im Bereich „Referenzen“ der Echo-Tab erhalten: Er listet die Echo-Einträge und erinnerten Passagen dieser Sitzung (bleiben nach Neustart). Aus: Tab verschwindet.",
				"settings.unavailable": "Die Konfigurationsoberfläche ist nicht verfügbar; der Gedächtnis-Abschnitt fällt auf den Standard (ein) zurück.",
				"settings.readonly": "Diese Konfiguration ist hier schreibgeschützt; Änderungen sind nicht möglich.",
				"section.spiritEcho": "Echo",
				"echo.segmentCount": "Diese Sitzung: {count} erinnerte Passagen",
				"echo.stepCount": "Diese Sitzung: {count} Echo-Einträge",
				"echo.openOriginal": "Original öffnen",
				"echo.skippedSummary": "{count} Runden ohne Injektion ({reasons})",
				"echo.injectedEmpty": "(keine Zusammenfassung)",
				"echo.totalHint": "Passagen dieser Sitzung: {count} (bleiben nach Neustart)",
				"echo.latest": "Zuletzt:",
				"echo.lastStep": "Letzte Runde:",
				"echo.injected": "injiziert",
				"echo.skipped": "übersprungen",
				"echo.empty": "Noch keine Echo-Passage in dieser Sitzung erinnert",
				"echo.emptyHint": "Was dsh-spirit in dieser Sitzung erinnert, erscheint hier.",
				"echo.goto": "Einträge →",
				"echo.gotoGraph": "Sternkarte →",
				"echo.gotoFail": "Echo-Seite konnte nicht geöffnet werden",
				"echo.viewMenu": "Ansehen",
				"memoryView.button": "Details",
				"memoryView.preview": "Vorschau",
				"memoryView.entry": "Einträge",
				"memoryView.graph2d": "2D-Graph",
				"memoryView.graph3d": "3D-Graph",
				"memoryView.failAbsent": "Speicherbibliothek nicht verfügbar (dsh-prime-memory ist nicht installiert)",
				"memoryView.failDisabled": "Der Eintrag der Speicherbibliothek ist in den Speichereinstellungen deaktiviert",
				"memoryView.failUnmounted": "Dieser Host bindet die Speicherbibliothek-Seite nicht ein",
				"memoryView.failUnregistered": "Der Host hat die Speicherbibliothek-Seite nicht registriert"
			},
			it: {
				"tab.title": "Riepilogo",
				"tab.desc": "Attività, file prodotti e piani di questa sessione (sola lettura)",
				"section.progress": "Avanzamento",
				"progress.tabTodos": "Attività",
				"progress.tabPlans": "File di piano",
				"plans.empty": "Nessun file di piano toccato finora",
				"plans.emptyHint": "Collega un piano con /progress plan <slug>, oppure leggi/scrivi uno dei quattro artefatti sotto .agents/plans/.",
				"plans.readTag": "letto",
				"plans.currentTag": "Attuale",
				"section.deliverables": "File prodotti",
				"board.empty": "Nessuna attività per ora",
				"board.emptyHint": "Le attività appaiono qui quando il modello chiama todo_write.",
				"board.moreCompleted": "altri {count} completati",
				"board.collapseCompleted": "Ripiega {count} attività completate",
				"board.unavailable": "Attività non disponibili",
				"board.unavailableHint": "Questa sessione non ha ancora ricevuto dati todo; la bacheca si riempirà al primo frame.",
				"status.pending": "In attesa",
				"status.inProgress": "In corso",
				"status.completed": "Completato",
				"deliverables.empty": "Nessun file modificato in questo turno",
				"deliverables.emptyHint": "I file scritti o modificati nella sessione appaiono qui in tempo reale.",
				"deliverables.history": "Modifiche precedenti · {count}",
				"deliverables.historyMore": "altri {count}",
				"deliverables.collapse": "Ripiega",
				"deliverables.currentTurn": "Questo turno · {count}",
				"deliverables.historyCapped": "(la sessione ha prodotto {total} file; l’elenco è troncato)",
				"deliverable.codeplanTag": "Piano",
				"section.memorySlots": "Memoria",
				"slots.empty": "Nessuno slot di memoria attivo",
				"slots.emptyHint": "Gli slot appaiono qui in tempo reale quando dsh-prime-memory li attiva.",
				"slots.openCount": "{count} slot aperti",
				"slots.viewMemory": "Vedi",
				"slots.status.open": "Attivo",
				"slots.status.done": "Completato",
				"slots.status.dropped": "Scartato",
				"slots.status.expired": "Scaduto",
				"section.memoryRecall": "Richiamo della sessione",
				"recall.empty": "Nessun ricordo richiamato in questa sessione",
				"recall.count": "{count} inseriti · quelli sostituiti da un riassunto sono ripiegati dopo la compressione (rimossi con /clear)",
				"recall.rateHint": "Seleziona un ricordo per valutarlo: 0–5 pertinenza; -1 lo dichiara obsoleto e lo ritira (ripristinabile).",
				"recall.obsolete": "Obsoleto",
				"recall.obsoleteConfirm": "Ritirarlo?",
				"recall.obsoleted": "Dichiarato obsoleto",
				"recall.rated": "Valutato {count}/5",
				"recall.failed": "Valutazione non riuscita: ",
				"recall.obsoleteWhy": "Dichiararlo obsoleto congeda il record (ripristinabile) e avvisa il modello al turno successivo",
				"recall.viewDetail": "Dettagli",
				"recall.strikeHint": "; una voce dichiarata obsoleta resta elencata, barrata (rimossa solo svuotando la sessione)",
				"recall.supersededHidden": "{count} vecchi richiami nascosti — il testo è stato sostituito da un riassunto",
				"recall.activeGroup": "Richiami attivi · {count}",
				"recall.historyGroup": "Richiami precedenti · {count}",
				"recall.supersededTag": "sostituito dal riassunto",
				"recall.noBody": "(questo frame non contiene il testo completo di questa voce)",
				"section.skillUsage": "Riferimenti alle skill",
				"section.references": "Riferimenti",
				"references.tabSkills": "Skill",
				"references.tabMemory": "Memoria",
				"skillUsage.empty": "Nessuna skill caricata in questa sessione",
				"skillUsage.emptyHint": "Le skill compaiono qui quando il modello ne carica una con il tool `skill` o quando ne avvii una direttamente.",
				"skillUsage.uses": "{count}x",
				"skillUsage.count": "{count} caricamenti · {total} skill",
				"skillUsage.latestTag": "questo giro",
				"skillUsage.invokedGroup": "Referenziate · {count}",
				"skillUsage.availableGroup": "Disponibili in questa sessione · {count}",
				"skillUsage.availableCapped": "({count} skill nel catalogo; l’elenco è troncato)",
				"section.searchRefs": "Ricerche web",
				"references.tabSearch": "Ricerche",
				"references.tabEcho": "Eco",
				"searchRefs.empty": "Nessuna ricerca in questa sessione",
				"searchRefs.emptyHint": "Le query e le fonti ottenute compaiono qui quando il modello chiama web_search o advanced_search.",
				"searchRefs.queryGroup": "Query · {count}",
				"searchRefs.sourceGroup": "Fonti · {count}",
				"searchRefs.hits": "{count} restituite",
				"searchRefs.latestTag": "Questo turno",
				"searchRefs.noSourcesHint": "(questa build di dsh-free-search non restituisce l’elenco delle fonti; aggiorna per vederlo)",
				"searchRefs.capped": "({total} nella sessione; l’elenco è troncato)",
				"settings.title": "Barra laterale Riepilogo",
				"settings.desc": "Interruttori delle sezioni della scheda Riepilogo nella barra laterale destra (sola lettura).",
				"settings.memorySlots": "Sezione slot di memoria",
				"settings.memorySlotsHint": "Quando attivo, la scheda Riepilogo elenca gli slot di memoria attivi di dsh-prime-memory sotto avanzamento e file prodotti (sola lettura).",
				"settings.memoryRecall": "Sezione richiamo sessione",
				"settings.memoryRecallHint": "Attivo: la scheda Riepilogo elenca i ricordi inseriti in questa sessione e consente di valutarli (0–5; -1 dichiara obsoleto e ritira). Le voci sostituite da un riassunto vengono ripiegate.",
				"settings.spiritEcho": "Scheda Eco",
				"settings.spiritEchoHint": "Attivo: nel pannello Riferimenti resta la scheda Eco con le voci di eco e i passaggi richiamati di questa sessione (conservati dopo il riavvio). Disattivo: la scheda sparisce.",
				"settings.unavailable": "La superficie di configurazione non è disponibile; la sezione memoria torna al valore predefinito (attivo).",
				"settings.readonly": "Questa configurazione è in sola lettura qui; non è possibile modificarla.",
				"section.spiritEcho": "Eco",
				"echo.segmentCount": "Questa sessione: {count} passaggi richiamati",
				"echo.stepCount": "Questa sessione: {count} voci di eco",
				"echo.openOriginal": "Apri originale",
				"echo.skippedSummary": "{count} turni senza iniezione ({reasons})",
				"echo.injectedEmpty": "(nessun riepilogo)",
				"echo.totalHint": "Passaggi di questa sessione: {count} (conservati dopo il riavvio)",
				"echo.latest": "Ultimo:",
				"echo.lastStep": "Turno precedente:",
				"echo.injected": "iniettato",
				"echo.skipped": "saltato",
				"echo.empty": "Nessun passaggio di eco richiamato in questa sessione",
				"echo.emptyHint": "I passaggi richiamati da dsh-spirit in questa sessione appariranno qui.",
				"echo.goto": "Voci →",
				"echo.gotoGraph": "Mappa stellare →",
				"echo.gotoFail": "Impossibile aprire l'eco",
				"echo.viewMenu": "Apri",
				"memoryView.button": "Dettagli",
				"memoryView.preview": "Anteprima",
				"memoryView.entry": "Voci",
				"memoryView.graph2d": "Grafo 2D",
				"memoryView.graph3d": "Grafo 3D",
				"memoryView.failAbsent": "Libreria memorie non disponibile (dsh-prime-memory non è installato)",
				"memoryView.failDisabled": "L'ingresso della libreria memorie è disattivato nelle impostazioni",
				"memoryView.failUnmounted": "Questo host non monta la pagina della libreria memorie",
				"memoryView.failUnregistered": "L'host non ha registrato la pagina della libreria memorie"
			},
			ru: {
				"tab.title": "Сводка",
				"tab.desc": "Задачи, созданные файлы и планы этой сессии (только чтение)",
				"section.progress": "Ход работы",
				"progress.tabTodos": "Задачи",
				"progress.tabPlans": "Файлы плана",
				"plans.empty": "Файлы плана ещё не затрагивались",
				"plans.emptyHint": "Привяжите план через /progress plan <slug> или прочитайте/запишите один из четырёх артефактов в .agents/plans/.",
				"plans.readTag": "прочитано",
				"plans.currentTag": "Текущий",
				"section.deliverables": "Созданные файлы",
				"board.empty": "Задач пока нет",
				"board.emptyHint": "Задачи появятся здесь, когда модель вызовет todo_write.",
				"board.moreCompleted": "ещё {count} выполнено",
				"board.collapseCompleted": "Свернуть выполненные ({count})",
				"board.unavailable": "Задачи недоступны",
				"board.unavailableHint": "Эта сессия ещё не получила данные todo; доска заполнится после первого кадра.",
				"status.pending": "Ожидает",
				"status.inProgress": "В работе",
				"status.completed": "Готово",
				"deliverables.empty": "За этот ход файлы не менялись",
				"deliverables.emptyHint": "Успешно записанные или изменённые файлы появляются здесь в реальном времени.",
				"deliverables.history": "Более ранние изменения · {count}",
				"deliverables.historyMore": "ещё {count}",
				"deliverables.collapse": "Свернуть",
				"deliverables.currentTurn": "Этот ход · {count}",
				"deliverables.historyCapped": "(в сессии всего {total} файлов; список усечён)",
				"deliverable.codeplanTag": "План",
				"section.memorySlots": "Память",
				"slots.empty": "Активных слотов памяти нет",
				"slots.emptyHint": "Как только dsh-prime-memory активирует слоты, они появляются здесь в реальном времени.",
				"slots.openCount": "Открытых слотов: {count}",
				"slots.viewMemory": "Просмотр",
				"slots.status.open": "Активен",
				"slots.status.done": "Завершён",
				"slots.status.dropped": "Отброшен",
				"slots.status.expired": "Истёк",
				"section.memoryRecall": "Воспоминания сессии",
				"recall.empty": "В этой сессии воспоминания ещё не вызывались",
				"recall.count": "Вставлено {count} · заменённые кратким изложением свёрнуты после сжатия (удаляются при /clear)",
				"recall.rateHint": "Выберите запись, чтобы оценить: 0–5 релевантность; -1 объявляет её устаревшей и убирает (восстановимо).",
				"recall.obsolete": "Устарело",
				"recall.obsoleteConfirm": "Убрать?",
				"recall.obsoleted": "Объявлено устаревшим",
				"recall.rated": "Оценка {count}/5",
				"recall.failed": "Ошибка оценки: ",
				"recall.obsoleteWhy": "Объявить устаревшим значит снимает запись восстанавлимо и сообщает модель на следующем ходе",
				"recall.viewDetail": "Подробнее",
				"recall.strikeHint": "; помеченная как устаревшая запись остаётся в списке, зачёркнутой (удаляется только при очистке сессии)",
				"recall.supersededHidden": "Скрыто старых воспоминаний: {count} — их текст заменён кратким изложением",
				"recall.activeGroup": "Активные вызовы · {count}",
				"recall.historyGroup": "Прочие прежние вызовы · {count}",
				"recall.supersededTag": "заменено сводкой",
				"recall.noBody": "В этом кадре нет полного текста этой записи",
				"section.skillUsage": "Отсылки к скиллам",
				"section.references": "Отсылки",
				"references.tabSkills": "Навыки",
				"references.tabMemory": "Память",
				"skillUsage.empty": "В этой сессии скиллы не загружались",
				"skillUsage.emptyHint": "Навыки появятся здесь, когда модель загрузит их через инструмент `skill` или вы вызовете навык напрямую.",
				"skillUsage.uses": "{count} раз",
				"skillUsage.count": "Загрузок: {count} · скиллов: {total}",
				"skillUsage.latestTag": "этот ход",
				"skillUsage.invokedGroup": "Использованы · {count}",
				"skillUsage.availableGroup": "Доступны в этой сессии · {count}",
				"skillUsage.availableCapped": "({count} навыков в каталоге; список усечён)",
				"section.searchRefs": "Поиск в сети",
				"references.tabSearch": "Поиск",
				"references.tabEcho": "Эхо",
				"searchRefs.empty": "В этой сессии ещё не было поиска",
				"searchRefs.emptyHint": "Запросы и полученные источники появятся здесь, когда модель вызовет web_search или advanced_search.",
				"searchRefs.queryGroup": "Запросы · {count}",
				"searchRefs.sourceGroup": "Источники · {count}",
				"searchRefs.hits": "возвращено {count}",
				"searchRefs.latestTag": "Этот ход",
				"searchRefs.noSourcesHint": "(эта сборка dsh-free-search не возвращает список источников; обновите, чтобы видеть их)",
				"searchRefs.capped": "(в сессии всего {total}; список усечён)",
				"settings.title": "Боковая панель «Сводка»",
				"settings.desc": "Переключатели разделов вкладки «Сводка» на правой панели (только чтение).",
				"settings.memorySlots": "Раздел слотов памяти",
				"settings.memorySlotsHint": "Когда включено, вкладка «Сводка» показывает активные слоты памяти из dsh-prime-memory под ходом работы и созданными файлами (только чтение).",
				"settings.memoryRecall": "Раздел Воспоминания сессии",
				"settings.memoryRecallHint": "Включено: вкладка «Сводка» показывает вставленные в этой сессии воспоминания и позволяет оценить их (0–5; -1 объявляет устаревшим и выводит из обращения). Заменённые кратким изложением записи сворачиваются.",
				"settings.spiritEcho": "Вкладка «Эхо»",
				"settings.spiritEchoHint": "Включено: в «Ссылках» остаётся вкладка «Эхо» со списком эхо-записей и припомненных отрывков этой сессии (сохраняются после перезапуска). Выключено — вкладка скрыта.",
				"settings.unavailable": "Панель конфигурации недоступна; раздел памяти работает по умолчанию (включён).",
				"settings.readonly": "Эта конфигурация здесь только для чтения; изменить её нельзя.",
				"section.spiritEcho": "Эхо",
				"echo.segmentCount": "Эта сессия: {count} припомненных отрывков",
				"echo.stepCount": "Эта сессия: {count} записей эха",
				"echo.openOriginal": "Открыть оригинал",
				"echo.skippedSummary": "Ещё {count} раундов без внедрения ({reasons})",
				"echo.injectedEmpty": "(без сводки)",
				"echo.totalHint": "Отрывки этой сессии: {count} (сохраняются после перезапуска)",
				"echo.latest": "Последнее:",
				"echo.lastStep": "Прошлый раунд:",
				"echo.injected": "внедрено",
				"echo.skipped": "пропущено",
				"echo.empty": "В этой сессии пока не припомнено ни одного отрывка",
				"echo.emptyHint": "Здесь появятся отрывки, которые dsh-spirit припомнил в этой сессии.",
				"echo.goto": "Записи →",
				"echo.gotoGraph": "Звёздная карта →",
				"echo.gotoFail": "Не удалось открыть эхо",
				"echo.viewMenu": "Открыть",
				"memoryView.button": "Подробно",
				"memoryView.preview": "Просмотр",
				"memoryView.entry": "Записи",
				"memoryView.graph2d": "Граф 2D",
				"memoryView.graph3d": "Граф 3D",
				"memoryView.failAbsent": "Библиотека памяти недоступна (dsh-prime-memory не установлен)",
				"memoryView.failDisabled": "Вход в библиотеку памяти отключён в настройках памяти",
				"memoryView.failUnmounted": "Этот хост не монтирует страницу библиотеки памяти",
				"memoryView.failUnregistered": "Хост не зарегистрировал страницу библиотеки памяти"
			},
			es: {
				"tab.title": "Resumen",
				"tab.desc": "Tareas, archivos generados y planes de esta sesión (solo lectura)",
				"section.progress": "Avance",
				"progress.tabTodos": "Tareas",
				"progress.tabPlans": "Archivos de plan",
				"plans.empty": "Aún no se han tocado archivos de plan",
				"plans.emptyHint": "Vincula un plan con /progress plan <slug>, o lee/escribe uno de los cuatro artefactos en .agents/plans/.",
				"plans.readTag": "leído",
				"plans.currentTag": "Actual",
				"section.deliverables": "Archivos generados",
				"board.empty": "Aún no hay tareas",
				"board.emptyHint": "Las tareas aparecen aquí cuando el modelo llama a todo_write.",
				"board.moreCompleted": "{count} completadas más",
				"board.collapseCompleted": "Plegar las {count} completadas",
				"board.unavailable": "Tareas no disponibles",
				"board.unavailableHint": "Esta sesión aún no ha recibido datos de tareas; el tablero se llena con el primer fotograma.",
				"status.pending": "Pendiente",
				"status.inProgress": "En curso",
				"status.completed": "Hecho",
				"deliverables.empty": "Ningún archivo modificado en este turno",
				"deliverables.emptyHint": "Los archivos escritos o editados en la sesión aparecen aquí en directo.",
				"deliverables.history": "Cambios anteriores · {count}",
				"deliverables.historyMore": "{count} más",
				"deliverables.collapse": "Plegar",
				"deliverables.currentTurn": "Este turno · {count}",
				"deliverables.historyCapped": "(la sesión produjo {total} archivos; la lista está truncada)",
				"deliverable.codeplanTag": "Plan",
				"section.memorySlots": "Memoria",
				"slots.empty": "No hay ranuras de memoria activas",
				"slots.emptyHint": "Las ranuras aparecen aquí en directo en cuanto dsh-prime-memory las active.",
				"slots.openCount": "{count} ranuras abiertas",
				"slots.viewMemory": "Ver",
				"slots.status.open": "Activa",
				"slots.status.done": "Hecha",
				"slots.status.dropped": "Descartada",
				"slots.status.expired": "Caducada",
				"section.memoryRecall": "Recuerdo de la sesión",
				"recall.empty": "Aún no se ha recuperado ningún recuerdo en esta sesión",
				"recall.count": "{count} insertados · los reemplazados por un resumen se pliegan tras comprimir (se borran con /clear)",
				"recall.rateHint": "Selecciona un recuerdo para puntuarlo: 0–5 relevancia; -1 lo declara obsoleto y lo retira (recuperable).",
				"recall.obsolete": "Obsoleto",
				"recall.obsoleteConfirm": "¿Retirarlo?",
				"recall.obsoleted": "Declarado obsoleto",
				"recall.rated": "Puntuado {count}/5",
				"recall.failed": "Error al puntuar: ",
				"recall.obsoleteWhy": "Declararlo obsoleto retira el registro (recuperable) y avisa al modelo en el turno siguiente",
				"recall.viewDetail": "Detalles",
				"recall.strikeHint": "; una entrada marcada como obsoleta sigue en la lista, tachada (se retira solo al vaciar la sesión)",
				"recall.supersededHidden": "{count} recuerdos antiguos ocultos — su texto fue reemplazado por un resumen",
				"recall.activeGroup": "Recuerdos activos · {count}",
				"recall.historyGroup": "Recuerdos anteriores · {count}",
				"recall.supersededTag": "reemplazado por el resumen",
				"recall.noBody": "(este fotograma no trae el texto completo de este registro)",
				"section.skillUsage": "Referencias de skills",
				"section.references": "Referencias",
				"references.tabSkills": "Skills",
				"references.tabMemory": "Memoria",
				"skillUsage.empty": "Esta sesión no ha cargado ningún skill",
				"skillUsage.emptyHint": "Las skills aparecen aquí cuando el modelo carga una con la herramienta `skill` o cuando invocas una directamente.",
				"skillUsage.uses": "{count}x",
				"skillUsage.count": "{count} cargas · {total} skills",
				"skillUsage.latestTag": "este turno",
				"skillUsage.invokedGroup": "Referenciadas · {count}",
				"skillUsage.availableGroup": "Disponibles en esta sesión · {count}",
				"skillUsage.availableCapped": "({count} skills en el catálogo; la lista está truncada)",
				"section.searchRefs": "Búsquedas web",
				"references.tabSearch": "Búsquedas",
				"references.tabEcho": "Eco",
				"searchRefs.empty": "Sin búsquedas en esta sesión",
				"searchRefs.emptyHint": "Las consultas y las fuentes obtenidas aparecen aquí cuando el modelo llama a web_search o advanced_search.",
				"searchRefs.queryGroup": "Consultas · {count}",
				"searchRefs.sourceGroup": "Fuentes · {count}",
				"searchRefs.hits": "{count} devueltas",
				"searchRefs.latestTag": "Este turno",
				"searchRefs.noSourcesHint": "(esta versión de dsh-free-search no devuelve la lista de fuentes; actualiza para verla)",
				"searchRefs.capped": "({total} en la sesión; la lista está truncada)",
				"settings.title": "Barra lateral Resumen",
				"settings.desc": "Interruptores de las secciones de la pestaña Resumen en la barra lateral derecha (solo lectura).",
				"settings.memorySlots": "Sección de ranuras de memoria",
				"settings.memorySlotsHint": "Al activarla, la pestaña Resumen enumera las ranuras de memoria activas de dsh-prime-memory bajo el avance y los archivos generados (solo lectura).",
				"settings.memoryRecall": "Sección de recuerdo de sesión",
				"settings.memoryRecallHint": "Activado: la pestaña Resumen lista los recuerdos inyectados en esta sesión y permite puntuarlos (0–5; -1 declara obsoleto y retira). Las entradas reemplazadas por un resumen se pliegan.",
				"settings.spiritEcho": "Pestaña Eco",
				"settings.spiritEchoHint": "Activado: el panel Referencias conserva la pestaña Eco con las entradas de eco y los pasajes recordados de esta sesión (se conservan tras reiniciar). Desactivado, la pestaña desaparece.",
				"settings.unavailable": "La superficie de configuración no está disponible; la sección de memoria vuelve a su valor por defecto (activada).",
				"settings.readonly": "Esta configuración es de solo lectura aquí; no se puede modificar.",
				"section.spiritEcho": "Eco",
				"echo.segmentCount": "Esta sesión: {count} pasajes recordados",
				"echo.stepCount": "Esta sesión: {count} entradas de eco",
				"echo.openOriginal": "Abrir original",
				"echo.skippedSummary": "{count} rondas sin inyección ({reasons})",
				"echo.injectedEmpty": "(sin resumen)",
				"echo.totalHint": "Pasajes de esta sesión: {count} (se conservan tras reiniciar)",
				"echo.latest": "Último:",
				"echo.lastStep": "Ronda anterior:",
				"echo.injected": "inyectado",
				"echo.skipped": "omitido",
				"echo.empty": "Aún no hay pasajes de eco recordados en esta sesión",
				"echo.emptyHint": "Aquí aparecerán los pasajes que dsh-spirit recuerde en esta sesión.",
				"echo.goto": "Entradas →",
				"echo.gotoGraph": "Mapa estelar →",
				"echo.gotoFail": "No se pudo abrir el eco",
				"echo.viewMenu": "Ver",
				"memoryView.button": "Detalles",
				"memoryView.preview": "Vista rápida",
				"memoryView.entry": "Entradas",
				"memoryView.graph2d": "Grafo 2D",
				"memoryView.graph3d": "Grafo 3D",
				"memoryView.failAbsent": "Biblioteca de memoria no disponible (dsh-prime-memory no está instalado)",
				"memoryView.failDisabled": "La entrada de la biblioteca de memoria está desactivada en los ajustes",
				"memoryView.failUnmounted": "Este host no monta la página de la biblioteca de memoria",
				"memoryView.failUnregistered": "El host no ha registrado la página de la biblioteca de memoria"
			},
			pt: {
				"tab.title": "Resumo",
				"tab.desc": "Tarefas, arquivos produzidos e artefatos de planejamento desta sessão (somente leitura)",
				"section.progress": "Progresso",
				"progress.tabTodos": "Tarefas",
				"progress.tabPlans": "Arquivos de plano",
				"plans.empty": "Nenhum arquivo de plano tocado ainda",
				"plans.emptyHint": "Vincule um plano com /progress plan <slug>, ou leia/grave um dos quatro artefatos em .agents/plans/.",
				"plans.readTag": "lido",
				"plans.currentTag": "Atual",
				"section.deliverables": "Arquivos produzidos",
				"board.empty": "Nenhuma tarefa ainda",
				"board.emptyHint": "As tarefas aparecem aqui quando o modelo chama todo_write.",
				"board.moreCompleted": "mais {count} concluídas",
				"board.collapseCompleted": "Recolher as {count} concluídas",
				"board.unavailable": "Tarefas indisponíveis",
				"board.unavailableHint": "Esta sessão ainda não recebeu dados de todo; o painel se preenche no primeiro quadro.",
				"status.pending": "Pendente",
				"status.inProgress": "Em andamento",
				"status.completed": "Concluída",
				"deliverables.empty": "Nenhum arquivo alterado neste turno",
				"deliverables.emptyHint": "Arquivos gravados ou editados com sucesso na sessão aparecem aqui em tempo real.",
				"deliverables.history": "Alterações anteriores · {count}",
				"deliverables.historyMore": "Mais {count}",
				"deliverables.collapse": "Recolher",
				"deliverables.currentTurn": "Este turno · {count}",
				"deliverables.historyCapped": "(a sessão produziu {total} arquivos; a lista está truncada)",
				"deliverable.codeplanTag": "Planejamento",
				"section.memorySlots": "Memória",
				"slots.empty": "Nenhum slot de memória ativo",
				"slots.emptyHint": "Os slots aparecem aqui em tempo real quando o dsh-prime-memory os ativa.",
				"slots.openCount": "{count} slots abertos",
				"slots.viewMemory": "Ver",
				"slots.status.open": "Ativo",
				"slots.status.done": "Concluído",
				"slots.status.dropped": "Descartado",
				"slots.status.expired": "Expirado",
				"section.memoryRecall": "Recordação desta sessão",
				"recall.empty": "Nenhuma memória recordada nesta sessão ainda",
				"recall.count": "{count} injetadas · as substituídas por resumo ficam recolhidas (limpas só ao limpar a sessão)",
				"recall.rateHint": "Selecione uma memória para marcá-la: relevância 0–5; -1 declara obsoleta e a retira (recuperável).",
				"recall.obsolete": "Obsoleta",
				"recall.obsoleteConfirm": "Retirar?",
				"recall.obsoleted": "Marcada como obsoleta",
				"recall.rated": "Avaliada com {count}/5",
				"recall.failed": "Falha ao marcar: ",
				"recall.obsoleteWhy": "Declará-la obsoleta retira o registro (recuperável) e avisa o modelo no próximo turno",
				"recall.viewDetail": "Ver",
				"recall.strikeHint": "; uma entrada marcada como obsoleta continua na lista, riscada (removida só quando você limpa a sessão)",
				"recall.supersededHidden": "{count} recordações antigas ocultas — o texto foi substituído por um resumo",
				"recall.activeGroup": "Recordações ativas · {count}",
				"recall.historyGroup": "Recordações anteriores · {count}",
				"recall.supersededTag": "substituída por resumo",
				"recall.noBody": "(este quadro não traz o texto completo deste registro)",
				"section.skillUsage": "Referências de skills",
				"section.references": "Referências",
				"references.tabSkills": "Skills",
				"references.tabMemory": "Memória",
				"skillUsage.empty": "Nenhuma skill carregada nesta sessão",
				"skillUsage.emptyHint": "As skills aparecem aqui quando o modelo carrega uma com a ferramenta `skill`, ou quando você invoca uma diretamente.",
				"skillUsage.uses": "{count}x",
				"skillUsage.count": "{count} carregamentos - {total} skills",
				"skillUsage.latestTag": "este turno",
				"skillUsage.invokedGroup": "Referenciadas · {count}",
				"skillUsage.availableGroup": "Disponíveis nesta sessão · {count}",
				"skillUsage.availableCapped": "({count} skills no catálogo; a lista está truncada)",
				"section.searchRefs": "Buscas na web",
				"references.tabSearch": "Buscas",
				"references.tabEcho": "Eco",
				"searchRefs.empty": "Nenhuma busca nesta sessão",
				"searchRefs.emptyHint": "As consultas e as fontes retornadas aparecem aqui quando o modelo chama web_search ou advanced_search.",
				"searchRefs.queryGroup": "Consultas · {count}",
				"searchRefs.sourceGroup": "Fontes · {count}",
				"searchRefs.hits": "{count} retornadas",
				"searchRefs.latestTag": "Este turno",
				"searchRefs.noSourcesHint": "(esta compilação do dsh-free-search não devolve a lista de fontes; atualize para vê-las)",
				"searchRefs.capped": "({total} na sessão; a lista está truncada)",
				"settings.title": "Barra lateral de resumo",
				"settings.desc": "Interruptores de seção da aba de resumo na barra lateral direita (visões somente leitura).",
				"settings.memorySlots": "Seção de slots de memória",
				"settings.memorySlotsHint": "Quando ativa, a aba de resumo lista os slots de memória ativos do dsh-prime-memory abaixo de progresso e arquivos produzidos (somente leitura).",
				"settings.memoryRecall": "Seção de recordação da sessão",
				"settings.memoryRecallHint": "Quando ativa, a aba Resumo lista as memórias injetadas nesta sessão e permite avaliá-las (0–5; -1 declara uma obsoleta e a retira). Entradas que um resumo substituiu ficam recolhidas.",
				"settings.spiritEcho": "Aba Eco",
				"settings.spiritEchoHint": "Quando ativa, o painel de referências mantém a aba Eco, que lista as entradas ecoadas e os trechos recordados desta sessão (persistidos entre reinícios). Desligar esconde a aba inteira.",
				"settings.unavailable": "A superfície de configuração está indisponível; a seção de memória usa o padrão (ativa).",
				"settings.readonly": "Esta configuração é somente leitura aqui; não há como editá-la.",
				"section.spiritEcho": "Eco",
				"echo.segmentCount": "{count} trechos recordados nesta sessão",
				"echo.stepCount": "{count} entradas de eco nesta sessão",
				"echo.openOriginal": "Abrir original",
				"echo.skippedSummary": "{count} rodadas não injetaram nada ({reasons})",
				"echo.injectedEmpty": "(sem resumo)",
				"echo.totalHint": "Trechos nesta sessão: {count} (mantidos entre reinícios)",
				"echo.latest": "Mais recente:",
				"echo.lastStep": "Rodada anterior:",
				"echo.injected": "injetado",
				"echo.skipped": "pulado",
				"echo.empty": "Nenhum trecho de eco recordado nesta sessão ainda",
				"echo.emptyHint": "Os trechos que o dsh-spirit recordou para esta sessão serão listados aqui.",
				"echo.goto": "Entradas →",
				"echo.gotoGraph": "Mapa estelar →",
				"echo.gotoFail": "Não foi possível abrir a página do eco",
				"echo.viewMenu": "Ver",
				"memoryView.button": "Detalhes",
				"memoryView.preview": "Visão rápida",
				"memoryView.entry": "Entradas",
				"memoryView.graph2d": "Gráfico 2D",
				"memoryView.graph3d": "Gráfico 3D",
				"memoryView.failAbsent": "Biblioteca de memória indisponível (o dsh-prime-memory não está instalado)",
				"memoryView.failDisabled": "A entrada da biblioteca de memória está desativada nas configurações de memória",
				"memoryView.failUnmounted": "Este host não monta a página inteira da biblioteca de memória",
				"memoryView.failUnregistered": "O host não registrou a página da biblioteca de memória"
			}
		};
		/**
		* Expand the one `{count}` placeholder the deliverables totals line uses. The
		* locale binder is a plain key → string lookup (no interpolation machinery),
		* mirroring how `progressLine` composes its summary from parts.
		*/
		function expandCount(template, count) {
			return template.replace("{count}", String(count));
		}
		/**
		* Fill a `{total}` placeholder — the counter that says how many there really
		* are, as opposed to how many the (capped) list shows.
		*/
		function expandTotal(template, total) {
			return template.replace("{total}", String(total));
		}
		//#endregion
		//#region src/client/TodoBoardTab.tsx
		/**
		* The progress section: the `todos` projection drawn as one part of the
		* summary tab.
		*
		* The official composer-band panel is shadowed by this plugin (see
		* `brief/dock-shadow.tsx`), so the projection is read here and rendered as an
		* ordinary React view — no Canvas, no cross-package dependency. The full-height
		* shell and the scroll container live on the summary tab (`../SummaryTab`);
		* this component renders only its own slice and is the one section whose
		* absent state must stay VISIBLE: the official dock is hidden while this
		* plugin is mounted, so "unavailable" is a statement the reader needs.
		*
		* Colours come from `--dsw-alias-*` tokens only (skin contract), and the status
		* palette uses tokens that actually exist in the shipping theme:
		* `state-success-primary` / `state-business-primary` / `label-tertiary`.
		*/
		/** Status → token colour for the pill's text and border. */
		const STATUS_COLOR = {
			completed: "var(--dsw-alias-state-success-primary)",
			in_progress: "var(--dsw-alias-state-business-primary)",
			pending: "var(--dsw-alias-label-tertiary)"
		};
		const SECTION_STYLE$9 = {
			flexShrink: 0,
			borderBottom: "1px solid var(--dsw-alias-border-secondary)"
		};
		const HEADER_STYLE$10 = {
			padding: "10px 12px 0",
			color: "var(--dsw-alias-label-secondary)",
			fontSize: 12,
			fontWeight: 600
		};
		const PROGRESS_STYLE = {
			padding: "6px 12px 10px",
			color: "var(--dsw-alias-label-secondary)",
			fontSize: 12
		};
		const LIST_STYLE$6 = {
			listStyle: "none",
			margin: 0,
			padding: "6px 0",
			display: "flex",
			flexDirection: "column"
		};
		const ROW_STYLE$7 = {
			display: "flex",
			alignItems: "flex-start",
			gap: 8,
			padding: "6px 12px"
		};
		/** Pill style, coloured per status. */
		function pillStyle(status) {
			return {
				flexShrink: 0,
				color: STATUS_COLOR[status],
				border: `1px solid ${STATUS_COLOR[status]}`,
				borderRadius: 999,
				padding: "0 6px",
				fontSize: 11,
				lineHeight: "16px",
				whiteSpace: "nowrap"
			};
		}
		/** Task text: finished entries read as done, the working one as active. */
		function contentStyle(status) {
			return {
				minWidth: 0,
				overflowWrap: "anywhere",
				color: status === "completed" ? "var(--dsw-alias-label-tertiary)" : status === "in_progress" ? "var(--dsw-alias-label-primary)" : "var(--dsw-alias-label-secondary)",
				textDecoration: status === "completed" ? "line-through" : "none"
			};
		}
		/** Centred message block used by every non-list state. */
		function Notice(props) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("div", {
				style: {
					margin: "0 auto",
					padding: 24,
					maxWidth: 460,
					textAlign: "center",
					color: "var(--dsw-alias-label-tertiary)",
					lineHeight: 1.7,
					fontSize: 12
				},
				children: [/* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", {
					style: {
						marginBottom: 6,
						color: "var(--dsw-alias-label-secondary)"
					},
					children: props.title
				}), props.detail === void 0 ? null : /* @__PURE__ */ (0, react_jsx_runtime.jsx)("div", { children: props.detail })]
			});
		}
		/** One task row. */
		function TodoRow(props) {
			const { item, t } = props;
			return (0, react.createElement)("li", { style: ROW_STYLE$7 }, (0, react.createElement)("span", { style: pillStyle(item.status) }, t(statusKey(item.status))), (0, react.createElement)("span", { style: contentStyle(item.status) }, item.content));
		}
		/**
		* The progress section. The subscription is unconditional (a plain listener,
		* not IO); the three-state contract of the projection is preserved verbatim.
		* @param props - translation, client context, session scope.
		*/
		function TodoSection(props) {
			const { t, ctx, scope, embedded = false } = props;
			const todos = useTodos(ctx, scope?.sessionId);
			const [expanded, setExpanded] = (0, react.useState)(false);
			const sessionId = scope?.sessionId;
			(0, react.useEffect)(() => {
				setExpanded(false);
			}, [sessionId]);
			const sectionStyle = embedded ? {
				...SECTION_STYLE$9,
				borderBottom: "none"
			} : SECTION_STYLE$9;
			const header = embedded ? null : (0, react.createElement)("div", { style: HEADER_STYLE$10 }, t("section.progress"));
			if (todos === void 0) return (0, react.createElement)("div", {
				style: sectionStyle,
				"data-dsh-brief-sidebar": "progress-section"
			}, header, (0, react.createElement)(Notice, {
				title: t("board.unavailable"),
				detail: t("board.unavailableHint")
			}));
			if (todos.length === 0) return (0, react.createElement)("div", {
				style: sectionStyle,
				"data-dsh-brief-sidebar": "progress-section"
			}, header, (0, react.createElement)(Notice, {
				title: t("board.empty"),
				detail: t("board.emptyHint")
			}));
			const counts = countTodos(todos);
			const { rows, hiddenCompleted } = visibleTodos(todos, expanded);
			return (0, react.createElement)("div", {
				style: sectionStyle,
				"data-dsh-brief-sidebar": "progress-section"
			}, header, (0, react.createElement)("div", { style: PROGRESS_STYLE }, progressLine(counts, t)), (0, react.createElement)("ul", { style: LIST_STYLE$6 }, rows.map((item, index) => (0, react.createElement)(TodoRow, {
				key: `${index}:${item.content}`,
				item,
				t
			}))), (hiddenCompleted > 0 || expanded) && (0, react.createElement)(FoldToggle, {
				label: expanded ? expandCount(t("board.collapseCompleted"), counts.completed) : expandCount(t("board.moreCompleted"), hiddenCompleted),
				open: expanded,
				marker: "board-completed-toggle",
				onToggle: () => {
					setExpanded(!expanded);
				}
			}));
		}
		//#endregion
		//#region src/client/file-open.ts
		/** The address scheme every file resource opens with. */
		const FILE_ADDRESS_PREFIX = "dsh-resource://file/";
		/** Whether a path uses a Windows drive or UNC prefix. */
		function isWindowsStylePath(value) {
			return /^[A-Za-z]:[/\\]/.test(value) || value.startsWith("\\\\");
		}
		/**
		* Whether a path is absolute in either spelling the Host accepts: POSIX (`/a/b`)
		* or Windows drive or UNC.
		*/
		function isAbsoluteWorkspacePath(path) {
			return path.startsWith("/") || isWindowsStylePath(path);
		}
		/** Component-encode one id or path segment, keeping `:` literal for drive letters. */
		function encodeSegment(segment) {
			return encodeURIComponent(segment).replace(/%3A/gi, ":");
		}
		/** Encode a `/`-separated path segment by segment. */
		function encodePath(path) {
			return path.split("/").map(encodeSegment).join("/");
		}
		/**
		* Build the address of a file read through one Session.
		* @param sessionId - the Session whose Host workspace resolves the path.
		* @param path - absolute or workspace-relative path; backslashes are normalized
		*   to `/`, and leading `./` prefixes are dropped.
		*/
		function sessionFileAddress(sessionId, path) {
			const normalized = path.replace(/\\/g, "/").replace(/^(?:\.\/)+/, "");
			return `${FILE_ADDRESS_PREFIX}session/${encodeSegment(sessionId)}/${encodePath(normalized)}`;
		}
		/**
		* The address for a path as a caller holds it.
		* @param sessionId - the Session the path is read in.
		* @param cwd - that Session's workspace root, when known.
		* @param path - absolute or workspace-relative path, in either separator spelling.
		*/
		function fileAddressFor(sessionId, cwd, path) {
			const normalized = path.replace(/\\/g, "/");
			if (!isAbsoluteWorkspacePath(normalized)) return sessionFileAddress(sessionId, normalized);
			const root = cwd === void 0 ? "" : cwd.replace(/\\/g, "/").replace(/\/+$/, "");
			if (root !== "" && normalized === root) return sessionFileAddress(sessionId, "");
			if (root !== "" && normalized.startsWith(`${root}/`)) return sessionFileAddress(sessionId, normalized.slice(root.length + 1));
			return sessionFileAddress(sessionId, normalized);
		}
		/**
		* Build a sidebar file opener for one session, or `undefined` when the
		* environment cannot open previews (no `sidebarRight` service, no session).
		* The cwd is re-read per call inside the opener, so a workspace switch between
		* renders is picked up on the next click.
		*
		* @param ctx - the client root context.
		* @param sessionId - the session whose workspace resolves paths.
		* @returns an opener that routes a produced path to the Sidebar preview.
		*/
		function sidebarFileOpener(ctx, sessionId) {
			if (ctx === void 0 || sessionId === void 0) return void 0;
			const bar = ctx.get("sidebarRight");
			if (bar === void 0 || typeof bar.openResource !== "function") return void 0;
			return (path) => {
				const cwd = ctx.get("sessions")?.list?.getSnapshot?.().byId?.[sessionId]?.cwd;
				bar.openResource(fileAddressFor(sessionId, cwd, path));
			};
		}
		//#endregion
		//#region src/client/summary/plan-files.ts
		/**
		* Narrow a raw projection value into a plan-files view.
		*
		* A malformed ENTRY is dropped rather than failing the whole face: a shape
		* drift on one row must not blank a section that is otherwise true. A missing
		* `planSlug` is different — it is the outer shape drifting, and the section's
		* whole behavior keys on it, so that answer is capability absence.
		*
		* @param value - the raw `unknown` snapshot of the plan-files face.
		* @returns the validated view, or `undefined` when the capability is absent.
		*/
		function readPlanFiles(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			if (!Array.isArray(raw.files) || typeof raw.total !== "number" || typeof raw.planSlug !== "string") return;
			return {
				files: raw.files.filter(isPlanFileView),
				total: raw.total,
				planSlug: raw.planSlug
			};
		}
		/** Whether one raw entry is a well-formed plan file view. */
		function isPlanFileView(value) {
			if (value === null || typeof value !== "object") return false;
			const entry = value;
			return typeof entry.path === "string" && typeof entry.slug === "string" && typeof entry.file === "string" && typeof entry.reads === "number" && typeof entry.writes === "number" && typeof entry.lastTurn === "number";
		}
		/**
		* Group the touched files by plan, in first-seen order.
		*
		* The fold already publishes most-recently-touched first, so the group order is
		* "the plan this session worked on last comes first"; the per-group rows keep
		* that same order instead of being re-sorted.
		*
		* @param files - the touched files, in fold order.
		* @returns one group per plan directory, first-seen order.
		*/
		function groupPlanFiles(files) {
			const groups = [];
			const index = /* @__PURE__ */ new Map();
			for (const file of files) {
				const at = index.get(file.slug);
				if (at === void 0) {
					index.set(file.slug, groups.length);
					groups.push({
						slug: file.slug,
						files: [file]
					});
					continue;
				}
				const group = groups[at];
				groups[at] = {
					slug: group.slug,
					files: [...group.files, file]
				};
			}
			return groups;
		}
		/** The route path this plugin owns. */
		const ROUTE = "/dsh-brief-sidebar/plan";
		/**
		* Fetch the bound plan for one session.
		*
		* Every negative outcome collapses to `undefined` — no route (non-2xx, HTML
		* instead of JSON), a malformed payload, an aborted request. The caller's job
		* is to degrade to the touched-files view, not to report a failure it cannot
		* act on.
		*
		* @param sessionId - the session to ask about.
		* @param signal - optional abort signal (the caller aborts on unmount).
		* @returns the resolved plan, or `undefined` when there is nothing to show.
		*/
		async function fetchBoundPlan(sessionId, signal) {
			try {
				const response = await fetch(`${ROUTE}?sessionId=${encodeURIComponent(sessionId)}`, { signal });
				if (!response.ok) return void 0;
				return readBoundPlan(await response.json());
			} catch {
				return;
			}
		}
		/**
		* Narrow the route's payload into a bound plan.
		*
		* @param value - parsed JSON from the route.
		* @returns the validated plan, or `undefined` for any negative/malformed answer.
		*/
		function readBoundPlan(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			if (raw.ok !== true) return void 0;
			if (typeof raw.slug !== "string" || typeof raw.dir !== "string" || !Array.isArray(raw.files)) return;
			const files = [];
			for (const entry of raw.files) {
				if (entry === null || typeof entry !== "object") return void 0;
				const file = entry;
				if (typeof file.name !== "string" || typeof file.path !== "string" || typeof file.exists !== "boolean") return;
				files.push({
					name: file.name,
					path: file.path,
					exists: file.exists
				});
			}
			return {
				slug: raw.slug,
				dir: raw.dir,
				files,
				complete: raw.complete === true
			};
		}
		//#endregion
		//#region src/client/summary/PlanFilesSection.tsx
		/**
		* The plan-files pane: the plan this session is working to, plus the plan
		* artifacts it has actually touched.
		*
		* Two sources, deliberately layered:
		*
		* 1. **The bound plan** (`/progress plan <slug>`, resolved through the optional
		*    host route). When the route confirms the directory AND all four artifacts
		*    exist, the four handles come first — that is the strongest statement this
		*    section can make: "this is the plan, and its artifact set is complete".
		*    The route is optional; without it this half is simply empty and the
		*    touched-files groups below still carry the pane.
		* 2. **The touched files** (the `dshSummaryPlanFiles` projection). Grouped by
		*    plan directory, most recently touched first. A file this session only
		*    READ is tagged so the reader does not mistake it for something the model
		*    wrote this session.
		*
		* The bound plan's files are excluded from the groups below: they are the same
		* four rows, and printing them twice would suggest two different facts.
		*
		* Colours come from `--dsw-alias-*` tokens only (skin contract).
		*/
		const SECTION_STYLE$8 = {
			flexShrink: 0,
			borderBottom: "1px solid var(--dsw-alias-border-secondary)"
		};
		const HEADER_STYLE$9 = {
			padding: "10px 12px 0",
			color: "var(--dsw-alias-label-secondary)",
			fontSize: 12,
			fontWeight: 600
		};
		const LIST_STYLE$5 = {
			listStyle: "none",
			margin: 0,
			padding: "6px 0",
			display: "flex",
			flexDirection: "column"
		};
		const ROW_STYLE$6 = {
			display: "flex",
			alignItems: "flex-start",
			gap: 8,
			padding: "6px 12px"
		};
		const PATH_STYLE$1 = {
			minWidth: 0,
			overflowWrap: "anywhere",
			color: "var(--dsw-alias-label-secondary)"
		};
		/** Row-as-button reset: the row itself is the click target. */
		const BUTTON_STYLE$1 = {
			...PATH_STYLE$1,
			background: "none",
			border: "none",
			font: "inherit",
			fontSize: "inherit",
			padding: 0,
			textAlign: "left",
			cursor: "pointer"
		};
		/** The quiet pill: 「当前」(bound plan) and 「已读」(read-only file). */
		const TAG_STYLE$3 = {
			flexShrink: 0,
			color: "var(--dsw-alias-label-tertiary)",
			border: "1px solid var(--dsw-alias-label-tertiary)",
			borderRadius: 999,
			padding: "0 6px",
			fontSize: 11,
			lineHeight: "16px",
			whiteSpace: "nowrap"
		};
		/** A missing artifact is still listed, struck through so the gap is visible. */
		const MISSING_STYLE = {
			...PATH_STYLE$1,
			color: "var(--dsw-alias-label-tertiary)",
			textDecoration: "line-through"
		};
		/**
		* One artifact row. A file that exists becomes a button routed to the Sidebar
		* preview when the opener is available; otherwise it degrades to plain text.
		*/
		function FileRow(props) {
			const { label, path, missing = false, tag } = props;
			const pill = tag === void 0 ? null : (0, react.createElement)("span", { style: TAG_STYLE$3 }, tag);
			const title = props.open === void 0 ? void 0 : path;
			if (props.open === void 0 || missing) return (0, react.createElement)("li", {
				style: ROW_STYLE$6,
				"data-dsh-brief-sidebar": "plan-file-row"
			}, pill, (0, react.createElement)("span", {
				style: missing ? MISSING_STYLE : PATH_STYLE$1,
				title: path
			}, label));
			return (0, react.createElement)("li", {
				style: ROW_STYLE$6,
				"data-dsh-brief-sidebar": "plan-file-row"
			}, pill, (0, react.createElement)("button", {
				type: "button",
				style: BUTTON_STYLE$1,
				title,
				onClick: () => {
					props.open?.(path);
				}
			}, label));
		}
		/**
		* The plan-files pane.
		* @param props - translation, client context, session scope, embedded mode.
		*/
		function PlanFilesSection(props) {
			const { t, ctx, scope, embedded = false } = props;
			const sessionId = scope?.sessionId;
			const view = readPlanFiles(useProjectionValue(ctx, sessionId, PLAN_FILES_KEY));
			const planSlug = view?.planSlug ?? "";
			const [bound, setBound] = (0, react.useState)(void 0);
			(0, react.useEffect)(() => {
				if (sessionId === void 0 || planSlug.length === 0) {
					setBound(void 0);
					return;
				}
				const controller = new AbortController();
				let alive = true;
				fetchBoundPlan(sessionId, controller.signal).then((value) => {
					if (alive) setBound(value);
				});
				return () => {
					alive = false;
					controller.abort();
				};
			}, [sessionId, planSlug]);
			if (view === void 0) return null;
			const open = sidebarFileOpener(ctx, sessionId);
			const current = bound !== void 0 && bound.complete && bound.slug === planSlug ? bound : void 0;
			const groups = groupPlanFiles(view.files).filter((group) => group.slug !== current?.slug);
			const empty = current === void 0 && groups.length === 0;
			const sectionStyle = embedded ? {
				...SECTION_STYLE$8,
				borderBottom: "none"
			} : SECTION_STYLE$8;
			const header = embedded ? null : (0, react.createElement)("div", { style: HEADER_STYLE$9 }, t("section.progress"));
			if (empty) return (0, react.createElement)("div", {
				style: sectionStyle,
				"data-dsh-brief-sidebar": "plan-files-section"
			}, header, (0, react.createElement)(Notice, {
				title: t("plans.empty"),
				detail: t("plans.emptyHint")
			}));
			return (0, react.createElement)("div", {
				style: sectionStyle,
				"data-dsh-brief-sidebar": "plan-files-section"
			}, header, current === void 0 ? null : (0, react.createElement)("div", { "data-dsh-brief-sidebar": "plan-group-current" }, (0, react.createElement)("div", { style: {
				...HEADER_STYLE$9,
				display: "flex",
				gap: 6,
				alignItems: "center"
			} }, (0, react.createElement)("span", { style: { overflowWrap: "anywhere" } }, current.slug), (0, react.createElement)("span", { style: TAG_STYLE$3 }, t("plans.currentTag"))), (0, react.createElement)("ul", { style: LIST_STYLE$5 }, current.files.map((file) => (0, react.createElement)(FileRow, {
				key: `bound:${file.path}`,
				label: file.name,
				path: file.path,
				missing: !file.exists,
				open
			})))), groups.map((group) => (0, react.createElement)("div", {
				key: `group:${group.slug}`,
				"data-dsh-brief-sidebar": "plan-group"
			}, (0, react.createElement)(GroupHeader, {
				text: `${group.slug} · ${group.files.length}`,
				marker: "plan-group-header"
			}), (0, react.createElement)("ul", { style: LIST_STYLE$5 }, group.files.map((file) => (0, react.createElement)(FileRow, {
				key: file.path,
				label: file.file,
				path: file.path,
				tag: file.writes === 0 ? t("plans.readTag") : void 0,
				open
			}))))));
		}
		//#endregion
		//#region src/client/summary/ProgressSection.tsx
		/**
		* The 进展 section's two panes: 任务 (the `todos` board) and 计划文件 (the plan
		* artifacts this session touched plus the one it bound).
		*
		* Why tabs instead of stacking: both panes answer "what is this session doing
		* and against which plan", but the board can be long, and stacking pushed the
		* plan handles below the fold of a narrow sidebar. Tabs give each the full
		* width when the reader wants it.
		*
		* The tab strip is drawn ONLY when the plan projection is live. Without it
		* there is nothing to switch to, and a one-tab strip would be chrome that
		* teaches the reader a lie; in that case the original `TodoSection` renders
		* verbatim (zero regression on older compositions).
		*
		* The inactive pane stays mounted and is hidden with `display:none`, so a fold
		* the reader opened on one pane survives a glance at the other. The whole tab
		* body renders nothing while the summary tab is hidden, which bounds the cost.
		*
		* Colours come from `--dsw-alias-*` tokens only (skin contract).
		*/
		const ORDER$1 = ["todos", "plans"];
		const SECTION_STYLE$7 = {
			flexShrink: 0,
			borderBottom: "1px solid var(--dsw-alias-border-secondary)"
		};
		const HEADER_STYLE$8 = {
			padding: "10px 12px 0",
			color: "var(--dsw-alias-label-secondary)",
			fontSize: 12,
			fontWeight: 600
		};
		/** The tab strip: flush-left, same gutter as the section headers. */
		const TABS_STYLE$1 = {
			display: "flex",
			gap: 4,
			padding: "6px 12px 0"
		};
		/** One tab. Selected gets a hairline of secondary label; never a colour literal. */
		const TAB_STYLE$1 = {
			background: "none",
			border: "none",
			borderBottom: "1px solid transparent",
			font: "inherit",
			fontSize: 12,
			color: "var(--dsw-alias-label-tertiary)",
			cursor: "pointer",
			padding: "4px 8px 6px"
		};
		const TAB_ACTIVE_STYLE$1 = {
			...TAB_STYLE$1,
			borderBottom: "1px solid var(--dsw-alias-label-secondary)",
			color: "var(--dsw-alias-label-primary)",
			fontWeight: 600
		};
		/**
		* The progress section.
		* @param props - translation, client context, session scope.
		*/
		function ProgressSection(props) {
			const { t, ctx, scope } = props;
			const [tab, setTab] = (0, react.useState)("todos");
			const plansLive = readPlanFiles(useProjectionValue(ctx, scope?.sessionId, PLAN_FILES_KEY)) !== void 0;
			const onTabsKeyDown = (0, react.useCallback)((event) => {
				if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
				event.preventDefault();
				const at = ORDER$1.indexOf(tab);
				const step = event.key === "ArrowRight" ? 1 : ORDER$1.length - 1;
				setTab(ORDER$1[(at + step) % ORDER$1.length]);
			}, [tab]);
			if (!plansLive) return (0, react.createElement)(TodoSection, {
				t,
				ctx,
				scope
			});
			const tabButton = (id, label) => (0, react.createElement)("button", {
				key: id,
				type: "button",
				role: "tab",
				id: `dsh-brief-progress-tab-${id}`,
				"aria-selected": tab === id,
				"aria-controls": `dsh-brief-progress-pane-${id}`,
				style: tab === id ? TAB_ACTIVE_STYLE$1 : TAB_STYLE$1,
				"data-dsh-brief-sidebar": `progress-tab-${id}`,
				onClick: () => {
					setTab(id);
				}
			}, label);
			return (0, react.createElement)("div", {
				style: SECTION_STYLE$7,
				"data-dsh-brief-sidebar": "progress-section-with-tabs"
			}, (0, react.createElement)("div", { style: HEADER_STYLE$8 }, t("section.progress")), (0, react.createElement)("div", {
				role: "tablist",
				"aria-label": t("section.progress"),
				style: TABS_STYLE$1,
				onKeyDown: onTabsKeyDown,
				"data-dsh-brief-sidebar": "progress-tabs"
			}, tabButton("todos", t("progress.tabTodos")), tabButton("plans", t("progress.tabPlans"))), (0, react.createElement)("div", {
				role: "tabpanel",
				id: "dsh-brief-progress-pane-todos",
				"aria-labelledby": "dsh-brief-progress-tab-todos",
				hidden: tab !== "todos",
				style: tab === "todos" ? void 0 : { display: "none" },
				"data-dsh-brief-sidebar": "progress-pane-todos"
			}, (0, react.createElement)(TodoSection, {
				t,
				ctx,
				scope,
				embedded: true
			})), (0, react.createElement)("div", {
				role: "tabpanel",
				id: "dsh-brief-progress-pane-plans",
				"aria-labelledby": "dsh-brief-progress-tab-plans",
				hidden: tab !== "plans",
				style: tab === "plans" ? void 0 : { display: "none" },
				"data-dsh-brief-sidebar": "progress-pane-plans"
			}, (0, react.createElement)(PlanFilesSection, {
				t,
				ctx,
				scope,
				embedded: true
			})));
		}
		//#endregion
		//#region src/plan-path.ts
		/**
		* Codeplan artifact path classification — one place, two readers.
		*
		* The codeplan skill writes its four fixed artifacts under
		* `$workspace/.agents/plans/<任务名>/`, and paths may spell the separators
		* either way (`\` on Windows, `/` everywhere else). Two very different
		* consumers need that classification: the produced-files fold on the host and
		* the plan-files fold that groups by task name. Keeping the prefix and the
		* split in one module is what stops the two from drifting — a second copy of
		* `.agents/plans/` would be a silent bug the day one of them changes.
		*
		* This module is deliberately PURE — no imports, no IO — so both halves and
		* their tests can call it directly.
		*/
		/** The path segment that identifies a codeplan artifact. */
		const CODEPLAN_SEGMENT = ".agents/plans/";
		/**
		* Normalize path separators so one spelling of the codeplan prefix matches.
		* Only classification uses this; the displayed path keeps the tool's exact
		* spelling.
		*
		* @param path - any path spelling.
		* @returns the same path with `\` replaced by `/`.
		*/
		function normalizePlanPath(path) {
			return path.replaceAll("\\", "/");
		}
		/**
		* Split a codeplan path into its task name and file name.
		*
		* The marker's first occurrence wins, and the remainder is split at its FIRST
		* `/` — a plan directory never nests, so everything after that slash is the
		* file (it may itself contain slashes and stays intact).
		*
		* @param path - a path; need not actually be a codeplan artifact.
		* @returns task and file names, or `null` when the path is not under the
		*   plans directory (or names no file beneath the task folder).
		*/
		function splitPlanPath(path) {
			const normalized = normalizePlanPath(path);
			const marker = normalized.indexOf(CODEPLAN_SEGMENT);
			if (marker < 0) return null;
			const rest = normalized.slice(marker + 14);
			const slash = rest.indexOf("/");
			if (slash <= 0 || slash === rest.length - 1) return null;
			return {
				task: rest.slice(0, slash),
				file: rest.slice(slash + 1)
			};
		}
		//#endregion
		//#region src/client/summary/deliverables.ts
		/**
		* Narrow a raw projection value into a deliverables view.
		*
		* Two outcomes are kept apart on purpose, mirroring the store's contract:
		* - `undefined` — the capability is ABSENT (the host half never registered —
		*   e.g. an older composition — or no frame carried the key yet);
		* - a view — the projection is live. A view with `latest: null` and
		*   `sessionTotal: 0` IS the empty state; the fold starts publishing as soon
		*   as the unit registers, so "present but empty" is a real value here, not a
		*   sentinel.
		*
		* @param value - the raw `unknown` snapshot of the deliverables face.
		* @returns the validated view, or `undefined` when the capability is absent.
		*/
		function readDeliverables(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			if (raw.latest === void 0 || raw.sessionPaths === void 0 || raw.sessionTotal === void 0) return;
			if (!isBucket(raw.latest) || !Array.isArray(raw.sessionPaths) || typeof raw.sessionTotal !== "number") return;
			const paths = raw.sessionPaths.filter((path) => typeof path === "string");
			return {
				latest: raw.latest === null ? null : {
					turn: raw.latest.turn,
					paths: raw.latest.paths
				},
				sessionPaths: paths,
				sessionTotal: raw.sessionTotal
			};
		}
		/** Whether a value is a well-formed latest-turn bucket (or explicitly null). */
		function isBucket(value) {
			if (value === null) return true;
			if (typeof value !== "object") return false;
			const bucket = value;
			return typeof bucket.turn === "number" && Array.isArray(bucket.paths);
		}
		/**
		* Split a codeplan path into its task name and file name.
		*
		* @param path - a produced path; need not actually be a codeplan artifact.
		* @returns task and file names, or `null` when the path is not under the
		*   codeplan plans directory (or names no file beneath the task folder).
		*/
		function splitCodeplanPath(path) {
			return splitPlanPath(path);
		}
		/** The final path segment, under either separator. */
		function basename(path) {
			const normalizedPath = normalizePlanPath(path);
			const slash = normalizedPath.lastIndexOf("/");
			return slash < 0 ? normalizedPath : normalizedPath.slice(slash + 1);
		}
		/**
		* 历史文件 = 全会话去重路径 − 本回合活跃路径。
		*
		* 分隔符归一化后比较(`a\b` 与 `a/b` 视为同一路径),保持 sessionPaths 自带的
		* "最近在前"顺序;活跃路径一个都不出现——分层契约:活跃的已在上方列表里,
		* 折叠区只收"更早改过的文件"。
		*/
		function historyPaths(sessionPaths, latestPaths) {
			const active = new Set(latestPaths.map(normalizePlanPath));
			return sessionPaths.filter((path) => !active.has(normalizePlanPath(path)));
		}
		//#endregion
		//#region src/client/summary/DeliverablesSection.tsx
		/**
		* The deliverables section: the `dshSummaryDeliverables` projection drawn as
		* one part of the summary tab.
		*
		* Unlike the progress section this is an OPTIONAL capability: where the host
		* half never registered the unit (older composition, key absent), the section
		* hides entirely — absence is not an error state here, and the official
		* "本次产出" row in the conversation flow still covers the turn-end view.
		* When the projection is live, the latest turn's produced paths update
		* mid-turn: every successful mutation result publishes a frame, so the reader
		* sees files appear while the turn is still running, which is exactly the gap
		* the official turn-tail row has.
		*
		* Codeplan artifacts (paths under `.agents/plans/<任务名>/`) are ordinary
		* produced entries — they are marked with a pill, not split into a separate
		* section.
		*
		* Colours come from `--dsw-alias-*` tokens only (skin contract).
		*/
		const SECTION_STYLE$6 = {
			flexShrink: 0,
			borderBottom: "1px solid var(--dsw-alias-border-secondary)"
		};
		/**
		* How many earlier-change rows a reloaded session shows before the reader asks
		* for more. Five fills the visible slice of a narrow sidebar without turning
		* the section into a scroll well — the preview exists to prove "this session
		* produced files", not to be the full history.
		*/
		const HISTORY_PREVIEW = 5;
		/**
		* How many current-turn rows a busy turn shows before the tail folds away.
		*
		* A turn that touches a dozen files would otherwise push the earlier-change
		* group off screen; five keeps the newest rows in view (they are the ones a
		* reader is still checking) and leaves the rest one click away.
		*/
		const CURRENT_PREVIEW = 5;
		const HEADER_STYLE$7 = {
			padding: "10px 12px 0",
			color: "var(--dsw-alias-label-secondary)",
			fontSize: 12,
			fontWeight: 600
		};
		const LIST_STYLE$4 = {
			listStyle: "none",
			margin: 0,
			padding: "6px 0",
			display: "flex",
			flexDirection: "column"
		};
		const ROW_STYLE$5 = {
			display: "flex",
			alignItems: "flex-start",
			gap: 8,
			padding: "6px 12px"
		};
		const PATH_STYLE = {
			minWidth: 0,
			overflowWrap: "anywhere",
			color: "var(--dsw-alias-label-secondary)"
		};
		/** Row-as-button reset: the row itself is the click target, content unchanged. */
		const BUTTON_STYLE = {
			...PATH_STYLE,
			background: "none",
			border: "none",
			font: "inherit",
			fontSize: "inherit",
			color: "var(--dsw-alias-label-secondary)",
			padding: 0,
			textAlign: "left",
			cursor: "pointer"
		};
		/** The codeplan pill: same form as the status pills, tertiary emphasis. */
		const TAG_STYLE$2 = {
			flexShrink: 0,
			color: "var(--dsw-alias-label-tertiary)",
			border: "1px solid var(--dsw-alias-label-tertiary)",
			borderRadius: 999,
			padding: "0 6px",
			fontSize: 11,
			lineHeight: "16px",
			whiteSpace: "nowrap"
		};
		/**
		* One produced-file row. When the sidebar opener is available the row is a
		* button that routes the path to the Sidebar preview (the same channel the
		* conversation's produced-file chips use); otherwise it degrades to a plain
		* span. A codeplan artifact carries the pill either way.
		*/
		function PathRow(props) {
			const { path, t, open } = props;
			const plan = splitCodeplanPath(path);
			const title = plan === null ? path : `${t("deliverable.codeplanTag")}: ${plan.task} · ${path}`;
			const label = basename(path);
			const content = plan === null ? null : (0, react.createElement)("span", { style: TAG_STYLE$2 }, t("deliverable.codeplanTag"));
			if (open === void 0) return (0, react.createElement)("li", { style: ROW_STYLE$5 }, content, (0, react.createElement)("span", {
				style: PATH_STYLE,
				title
			}, label));
			return (0, react.createElement)("li", { style: ROW_STYLE$5 }, content, (0, react.createElement)("button", {
				style: BUTTON_STYLE,
				title,
				onClick: () => {
					open(path);
				}
			}, label));
		}
		/**
		* The deliverables section. The subscription is unconditional (a plain
		* listener, not IO).
		*
		* 分层:本回合改动(latest)与全会话更早改动分成两组各自计数——前者直列,后者
		* 折叠在开关行后面(与活跃文件按归一化路径去重),展开后是与活跃区相同的可点击
		* 文件行。列表有上限时,开关行说折叠区条数、附注说会话真数,两个数不混为一谈。
		*
		* **重载语义**:重新打开一个历史会话时,`latest` 要么是空的(还没跑新回合),
		* 要么指向上一回合——两种情况下「本回合改动」都读不出东西,而历史改动全被
		* 折叠收起,整节看起来像"没有产物"。所以本回合为空时历史区**默认展开并只
		* 预览前 {@link HISTORY_PREVIEW} 条**:读者一进来就能看见这个会话改过什么,
		* 又不至于把侧栏塞满;点「还有 N 条」看全量,点折叠行收起。
		* @param props - translation, client context, session scope.
		*/
		function DeliverablesSection(props) {
			const { t, ctx, scope } = props;
			const [historyOverride, setHistoryOverride] = (0, react.useState)(void 0);
			const [currentExpanded, setCurrentExpanded] = (0, react.useState)(false);
			const view = readDeliverables(useProjectionValue(ctx, scope?.sessionId, DELIVERABLES_KEY));
			const latestTurn = view?.latest?.turn;
			(0, react.useEffect)(() => {
				setCurrentExpanded(false);
			}, [latestTurn]);
			if (view === void 0) return null;
			const open = sidebarFileOpener(ctx, scope?.sessionId);
			const latestPaths = view.latest?.paths ?? [];
			const history = historyPaths(view.sessionPaths, latestPaths);
			const shownLatest = currentExpanded ? latestPaths : latestPaths.slice(0, CURRENT_PREVIEW);
			const hiddenLatest = latestPaths.length - shownLatest.length;
			const historyOpen = historyOverride ?? latestPaths.length === 0;
			const previewing = historyOpen && historyOverride !== true;
			const shownHistory = !historyOpen ? [] : previewing ? history.slice(0, HISTORY_PREVIEW) : history;
			const hiddenHistory = history.length - shownHistory.length;
			if (latestPaths.length === 0 && view.sessionTotal === 0) return (0, react.createElement)("div", {
				style: SECTION_STYLE$6,
				"data-dsh-brief-sidebar": "deliverables-section"
			}, (0, react.createElement)("div", { style: HEADER_STYLE$7 }, t("section.deliverables")), (0, react.createElement)("div", { style: {
				margin: "0 auto",
				padding: 24,
				maxWidth: 460,
				textAlign: "center",
				color: "var(--dsw-alias-label-tertiary)",
				lineHeight: 1.7,
				fontSize: 12
			} }, (0, react.createElement)("div", { style: {
				marginBottom: 6,
				color: "var(--dsw-alias-label-secondary)"
			} }, t("deliverables.empty")), (0, react.createElement)("div", null, t("deliverables.emptyHint"))));
			return (0, react.createElement)("div", {
				style: SECTION_STYLE$6,
				"data-dsh-brief-sidebar": "deliverables-section"
			}, (0, react.createElement)("div", { style: HEADER_STYLE$7 }, t("section.deliverables")), latestPaths.length > 0 && (0, react.createElement)(GroupHeader, {
				text: expandCount(t("deliverables.currentTurn"), latestPaths.length),
				marker: "deliverables-current-group"
			}), latestPaths.length > 0 && (0, react.createElement)("ul", { style: LIST_STYLE$4 }, shownLatest.map((path) => (0, react.createElement)(PathRow, {
				key: path,
				path,
				t,
				open
			}))), (hiddenLatest > 0 || currentExpanded) && (0, react.createElement)(FoldToggle, {
				label: currentExpanded ? t("deliverables.collapse") : expandCount(t("deliverables.historyMore"), hiddenLatest),
				open: currentExpanded,
				marker: "deliverables-current-more",
				onToggle: () => {
					setCurrentExpanded(!currentExpanded);
				}
			}), history.length > 0 && (0, react.createElement)(FoldToggle, {
				label: expandCount(t("deliverables.history"), history.length),
				open: historyOpen,
				marker: "deliverables-history-toggle",
				onToggle: () => {
					setHistoryOverride(!historyOpen);
				}
			}), history.length > 0 && view.sessionTotal > view.sessionPaths.length && (0, react.createElement)(GroupCaption, {
				text: expandTotal(t("deliverables.historyCapped"), view.sessionTotal),
				marker: "deliverables-history-capped"
			}), shownHistory.length > 0 && (0, react.createElement)("ul", { style: LIST_STYLE$4 }, shownHistory.map((path) => (0, react.createElement)(PathRow, {
				key: path,
				path,
				t,
				open
			}))), previewing && hiddenHistory > 0 && (0, react.createElement)(FoldToggle, {
				label: expandCount(t("deliverables.historyMore"), hiddenHistory),
				open: false,
				marker: "deliverables-history-more",
				onToggle: () => {
					setHistoryOverride(true);
				}
			}));
		}
		//#endregion
		//#region src/client/summary/skill-usage.ts
		/** Whether a value is a non-negative safe integer (the view's counter shape). */
		function isCounter$4(value) {
			return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
		}
		/** Narrow one skill tally; `undefined` = malformed, dropped. */
		function readEntry(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			if (typeof raw["name"] !== "string" || raw["name"].length === 0) return void 0;
			if (!isCounter$4(raw["count"]) || !isCounter$4(raw["lastTurn"])) return void 0;
			return {
				name: raw["name"],
				count: raw["count"],
				lastTurn: raw["lastTurn"]
			};
		}
		/**
		* The latest-turn bucket, or `null` when it is absent OR drifted. A drifted
		* bucket only costs the "本轮" tag, so it degrades instead of voiding the view.
		*/
		function readLatest$1(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
			const raw = value;
			if (!isCounter$4(raw["turn"]) || !Array.isArray(raw["names"])) return null;
			return {
				turn: raw["turn"],
				names: raw["names"].filter((n) => typeof n === "string" && n.length > 0)
			};
		}
		/**
		* The available-skill list of a frame, or `[]` when the frame carries none.
		*
		* Absent-by-age is the important case: a host half older than this reader
		* publishes no `available` field at all, and that must NOT void the whole view
		* — the session's references are still true. Only a drifted (non-array) value
		* reads as "nothing known", never as "nothing available".
		*/
		function readAvailable(value) {
			if (!Array.isArray(value)) return [];
			return value.filter((n) => typeof n === "string" && n.length > 0);
		}
		/**
		* Narrow a raw projection value into a skill-usage view.
		*
		* @param value - the raw `unknown` snapshot of the `dshSummarySkillUsage` face.
		* @returns the validated view, or `undefined` when the capability is absent.
		*/
		function readSkillUsage(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			if (!Array.isArray(raw["session"])) return void 0;
			if (!isCounter$4(raw["sessionTotal"]) || !isCounter$4(raw["callTotal"])) return void 0;
			const session = [];
			for (const entry of raw["session"]) {
				const narrowed = readEntry(entry);
				if (narrowed !== void 0) session.push(narrowed);
			}
			const available = readAvailable(raw["available"]);
			const availableCount = available.length === 0 ? 0 : isCounter$4(raw["availableCount"]) ? raw["availableCount"] : available.length;
			return {
				latest: readLatest$1(raw["latest"]),
				session,
				sessionTotal: raw["sessionTotal"],
				callTotal: raw["callTotal"],
				available,
				availableCount
			};
		}
		/**
		* The available list minus the names already shown as referenced.
		*
		* One skill must not occupy a row in both groups: the reference row is the
		* stronger fact, and a duplicate under "available" would read as "the model
		* had a choice it didn't make".
		*
		* @param available - the session's current catalog names, in catalog order.
		* @param referenced - names the fold counted as loaded or invoked.
		* @returns the remaining catalog names, order preserved.
		*/
		function availableExcept(available, referenced) {
			const seen = new Set(referenced);
			return available.filter((name) => !seen.has(name));
		}
		/**
		* Fill both placeholders of a template. `expandCount` only speaks `{count}`, and
		* this section's footer carries a second number on purpose: the capped list
		* needs the truthful distinct total next to the load count.
		*
		* @param template - a locale string carrying `{count}` and/or `{total}`.
		* @param count - the `{count}` value.
		* @param total - the `{total}` value.
		* @returns the filled string.
		*/
		function expandPair(template, count, total) {
			return template.replace("{count}", String(count)).replace("{total}", String(total));
		}
		//#endregion
		//#region src/projection/search-ref-fold.ts
		/**
		* The dedupe key. Host case and a trailing slash are not meaningful for
		* identity; path case IS, so it is left alone. Exported because the client
		* matches a row against the latest-turn bucket with the same algorithm.
		*/
		function urlKey(url) {
			const trimmed = url.trim();
			return (trimmed.endsWith("/") ? trimmed.slice(0, -1) : trimmed).replace(/^[a-z][a-z0-9+.-]*:\/\/[^/]+/i, (match) => match.toLowerCase());
		}
		//#endregion
		//#region src/client/summary/search-refs.ts
		/**
		* The `dshSummarySearchRefs` projection — reading it.
		*
		* The unit is registered by THIS plugin's host half (key `dshSummarySearchRefs`):
		* the queries this session ran — through the harness's `web_search` or the
		* user's own `advanced_search` — and the sources those searches brought back.
		* It answers "what did the session pull in from outside" — where the skill tab
		* says which instruction packs were loaded and the memory tab says which of the
		* user's own knowledge was injected.
		*
		* Reading discipline, same as every other brief section:
		* - `undefined` = the capability is ABSENT (no projection registry, or a frame
		*   drifted past repair) → the tab hides;
		* - empty lists = the honest empty state (the session has not searched yet);
		* - a malformed row is dropped, never thrown.
		*
		* The module is deliberately PURE — no React, no context, no IO.
		*/
		/** Whether a value is a non-negative safe integer (the view's counters). */
		function isCounter$3(value) {
			return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
		}
		/**
		* The tool a row came from, defaulting to the plugin's own for a frame written
		* before the host half started publishing `tool`. Absent is "we do not know",
		* never "not a search", so the row still shows.
		*/
		function readTool(value) {
			return typeof value === "string" && value.length > 0 ? value : "advanced_search";
		}
		/**
		* The queries that surfaced a source, newest first.
		*
		* Two legacy shapes are repaired rather than dropped: a frame written before
		* the cluster change carries a single `query` string, and a drifted value
		* (non-array, or an array of junk) reads as "member of no cluster" — the row
		* still shows, it just joins the tail group.
		*/
		function readQueries(value) {
			if (Array.isArray(value)) return [...new Set(value.filter((q) => typeof q === "string" && q.length > 0))];
			if (typeof value === "string" && value.length > 0) return [value];
			return [];
		}
		/** Narrow one source row; `undefined` = malformed, dropped. */
		function readItem$1(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			if (typeof raw["url"] !== "string" || raw["url"].length === 0) return void 0;
			if (typeof raw["host"] !== "string") return void 0;
			if (!isCounter$3(raw["count"]) || !isCounter$3(raw["lastTurn"])) return void 0;
			const item = {
				url: raw["url"],
				host: raw["host"],
				queries: readQueries(raw["queries"] ?? raw["query"]),
				tool: readTool(raw["tool"]),
				count: raw["count"],
				lastTurn: raw["lastTurn"]
			};
			if (typeof raw["title"] === "string" && raw["title"].length > 0) item.title = raw["title"];
			if (typeof raw["snippet"] === "string" && raw["snippet"].length > 0) item.snippet = raw["snippet"];
			return item;
		}
		/** Narrow one query row; `undefined` = malformed, dropped. */
		function readQuery(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			if (typeof raw["query"] !== "string" || raw["query"].length === 0) return void 0;
			if (!isCounter$3(raw["turn"]) || !isCounter$3(raw["hits"])) return void 0;
			return {
				query: raw["query"],
				tool: readTool(raw["tool"]),
				turn: raw["turn"],
				hits: raw["hits"]
			};
		}
		/** The latest-turn key set, or `null` when absent OR drifted (only a tag rides it). */
		function readLatest(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return null;
			const raw = value;
			if (!isCounter$3(raw["turn"]) || !Array.isArray(raw["urls"])) return null;
			return {
				turn: raw["turn"],
				urls: raw["urls"].filter((u) => typeof u === "string" && u.length > 0)
			};
		}
		/**
		* Narrow a raw projection value into a search-reference view.
		*
		* @param value - the raw `unknown` snapshot of the `dshSummarySearchRefs` face.
		* @returns the validated view, or `undefined` when the capability is absent.
		*/
		function readSearchRefs(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			if (!Array.isArray(raw["queries"]) || !Array.isArray(raw["sources"])) return void 0;
			if (!isCounter$3(raw["queryTotal"]) || !isCounter$3(raw["sourceTotal"])) return void 0;
			const queries = [];
			for (const entry of raw["queries"]) {
				const narrowed = readQuery(entry);
				if (narrowed !== void 0) queries.push(narrowed);
			}
			const sources = [];
			for (const entry of raw["sources"]) {
				const narrowed = readItem$1(entry);
				if (narrowed !== void 0) sources.push(narrowed);
			}
			return {
				latest: readLatest(raw["latest"]),
				queries,
				sources,
				queryTotal: raw["queryTotal"],
				sourceTotal: raw["sourceTotal"]
			};
		}
		/** Whether one source row was surfaced by the latest turn's searches. */
		function isLatestSource(view, url) {
			return view.latest?.urls.includes(urlKey(url)) === true;
		}
		/**
		* Cluster the result bubbles under the queries that surfaced them.
		*
		* Membership is the source's own `queries` list, so a source a merged
		* multi-query `web_search` brought back appears under each of them — that is
		* what happened, and hiding the repeat would make the counts under the headers
		* disagree with the cards on screen. Queries come newest-first from the fold;
		* a source no listed query claims (its query aged out of the capped list, or a
		* pre-cluster frame) lands in a tail group rather than disappearing.
		*
		* The section renders every cluster folded; nothing here decides what opens.
		*/
		function clusterByQuery(view) {
			const claimed = /* @__PURE__ */ new Set();
			const out = [];
			for (const row of view.queries) {
				const items = view.sources.filter((item) => item.queries.includes(row.query));
				for (const item of items) claimed.add(item.url);
				out.push({
					query: row.query,
					tool: row.tool,
					turn: row.turn,
					hits: row.hits,
					items
				});
			}
			const rest = view.sources.filter((item) => !claimed.has(item.url));
			if (rest.length > 0) out.push({
				query: "",
				tool: rest[0]?.tool ?? "",
				turn: rest[0]?.lastTurn ?? 0,
				hits: rest.length,
				items: rest
			});
			return out;
		}
		/**
		* The href to render for a source URL, or `undefined` when it must not be a link.
		*
		* Search results are untrusted external data: a `javascript:` or `data:` URL in
		* a provider response would otherwise become a clickable footgun in the user's
		* own sidebar. Only web schemes get an anchor; everything else renders as text.
		*/
		function safeHref(url) {
			try {
				const parsed = new URL(url);
				return parsed.protocol === "https:" || parsed.protocol === "http:" ? parsed.href : void 0;
			} catch {
				return;
			}
		}
		//#endregion
		//#region src/client/summary/memory-recall.ts
		/**
		* The `memoryRecall` projection — reading it.
		*
		* The projection unit is registered by `dsh-prime-memory` (key `memoryRecall`,
		* wire view `{rev, sessionId, count, items[]}`): the memories this session has
		* actually injected. Unlike
		* `memorySlots` (pinned, resident conventions written by hand), this set is
		* NOT resident — it is the at-a-glance answer to "what did the model see".
		* It survives compaction on purpose: `compact` only marks the entries whose
		* text left the context as `superseded` (and `/clear` empties the set), so a
		* retired row keeps its strike-through instead of vanishing.
		*
		* This plugin does NOT depend on prime-memory: with the unit unregistered the
		* client reads `undefined` from the face and the section hides. The module is
		* deliberately PURE — no React, no context, no IO — so the narrowing is
		* testable directly, exactly like `memory-slots.ts`.
		*/
		/** The projection key `dsh-prime-memory` registers (its canonical constant). */
		const MEMORY_RECALL_KEY = "memoryRecall";
		/** Whether a value is a non-negative safe integer (the view's counter shape). */
		function isCounter$2(value) {
			return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
		}
		/** Narrow one item entry; `undefined` = malformed, dropped. */
		function readItem(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			if (typeof raw["id"] !== "string" || raw["id"].length === 0) return void 0;
			if (typeof raw["type"] !== "string" || typeof raw["title"] !== "string") return void 0;
			if (typeof raw["priority"] !== "number") return void 0;
			const item = {
				id: raw["id"],
				type: raw["type"],
				title: raw["title"],
				priority: raw["priority"]
			};
			if (Array.isArray(raw["scenario"])) {
				const phrases = raw["scenario"].filter((s) => typeof s === "string" && s.length > 0);
				if (phrases.length > 0) item.scenario = phrases;
			}
			const rating = raw["rating"];
			if (typeof rating === "number" && Number.isInteger(rating) && rating >= -1 && rating <= 5) item.rating = rating;
			if (typeof raw["body"] === "string") item.body = raw["body"];
			if (raw["retired"] === true) item.retired = true;
			if (raw["superseded"] === true) item.superseded = true;
			return item;
		}
		/**
		* Narrow a raw projection value into a recall view.
		*
		* `undefined` means the capability is ABSENT (prime-memory not in the
		* composition, or no frame carried the key) or the frame drifted beyond repair;
		* a view with `items: []` IS the honest empty state (prime-memory publishes as
		* soon as the unit registers). Malformed items are dropped, never thrown on.
		*
		* @param value - the raw `unknown` snapshot of the `memoryRecall` face.
		* @returns the validated view, or `undefined` when the capability is absent.
		*/
		function readRecall$1(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			if (!isCounter$2(raw["rev"]) || !isCounter$2(raw["count"])) return void 0;
			if (typeof raw["sessionId"] !== "string") return void 0;
			if (!Array.isArray(raw["items"])) return void 0;
			const items = [];
			for (const entry of raw["items"]) {
				const item = readItem(entry);
				if (item !== void 0) items.push(item);
			}
			return {
				rev: raw["rev"],
				sessionId: raw["sessionId"],
				count: raw["count"],
				items
			};
		}
		//#endregion
		//#region src/client/summary/memory-slots.ts
		/**
		* The `memorySlots` projection — reading it.
		*
		* The projection unit is registered by `dsh-prime-memory` (key `memorySlots`,
		* wire view `{rev, count, openCount, slots[]}`); this plugin does NOT depend
		* on it — when the unit is not registered the client reads `undefined` from
		* `faceOf` and the section hides. This module is the read side of that
		* contract and is deliberately PURE — no React, no context, no IO — so the
		* narrowing can be tested directly.
		*
		* Forward compatibility: the shipped view carries `{id, title, kind, status,
		* priority}` only. A future prime-memory release may add `body`/`refs` to the
		* wire view (its projection plan keeps that door open); those fields are
		* narrowed opportunistically — present and well-formed → kept, absent or
		* malformed → dropped — so the section renders them without a brief-sidebar
		* change, and a malformed extra field can never blank the section.
		*/
		/** The projection key `dsh-prime-memory` registers (its canonical constant). */
		const MEMORY_SLOTS_KEY = "memorySlots";
		/**
		* Narrow a raw projection value into a memory-slots view.
		*
		* Two outcomes are kept apart, mirroring the deliverables read side:
		* - `undefined` — the capability is ABSENT (prime-memory is not in the
		*   composition, or no frame has carried the key yet), or the frame is
		*   malformed beyond repair (a shape drift must not blank the whole tab);
		* - a view — the projection is live. A view with `slots: []` IS the empty
		*   state: prime-memory publishes as soon as the unit registers, so "present
		*   but empty" is a real value, not a sentinel.
		*
		* Malformed slot entries are dropped rather than thrown on (trusted-Host
		* value, defensive display), like `readTodos`.
		*
		* @param value - the raw `unknown` snapshot of the `memorySlots` face.
		* @returns the validated view, or `undefined` when the capability is absent.
		*/
		function readSlots(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			if (!isCounter$1(raw["rev"]) || !isCounter$1(raw["count"]) || !isCounter$1(raw["openCount"])) return void 0;
			if (!Array.isArray(raw["slots"])) return void 0;
			const slots = [];
			for (const entry of raw["slots"]) {
				const slot = readSlot(entry);
				if (slot !== void 0) slots.push(slot);
			}
			return {
				rev: raw["rev"],
				count: raw["count"],
				openCount: raw["openCount"],
				slots
			};
		}
		/** Whether a value is a non-negative safe integer (the view's counter shape). */
		function isCounter$1(value) {
			return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
		}
		/** Narrow one slot entry; `undefined` = malformed, dropped. */
		function readSlot(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			if (typeof raw["id"] !== "string" || raw["id"].length === 0) return void 0;
			if (typeof raw["title"] !== "string") return void 0;
			if (typeof raw["kind"] !== "string" || typeof raw["status"] !== "string") return void 0;
			if (typeof raw["priority"] !== "number") return void 0;
			const slot = {
				id: raw["id"],
				title: raw["title"],
				kind: raw["kind"],
				status: raw["status"],
				priority: raw["priority"]
			};
			if (typeof raw["body"] === "string" && raw["body"].length > 0) slot.body = raw["body"];
			if (Array.isArray(raw["refs"])) {
				const refs = raw["refs"].filter((ref) => typeof ref === "string" && ref.length > 0);
				if (refs.length > 0) slot.refs = refs;
			}
			if (Array.isArray(raw["refViews"])) {
				const views = [];
				for (const entry of raw["refViews"]) {
					if (entry === null || typeof entry !== "object" || Array.isArray(entry)) continue;
					const view = entry;
					if (typeof view["ref"] !== "string" || view["ref"].length === 0) continue;
					if (typeof view["title"] !== "string" || view["title"].length === 0) continue;
					views.push({
						ref: view["ref"],
						title: view["title"],
						...typeof view["filePath"] === "string" && view["filePath"].length > 0 ? { filePath: view["filePath"] } : {},
						...typeof view["workspaceId"] === "string" && view["workspaceId"].length > 0 ? { workspaceId: view["workspaceId"] } : {}
					});
				}
				if (views.length > 0) slot.refViews = views;
			}
			return slot;
		}
		/**
		* One-line truncation for a slot body. Already-short bodies pass through;
		* longer ones are cut at the limit with an ellipsis.
		*/
		function truncateBody(body, limit = 120) {
			const flat = body.replaceAll(/\s+/g, " ").trim();
			return flat.length <= limit ? flat : `${flat.slice(0, limit)}…`;
		}
		/**
		* Resolve the switch from one snapshot (pure; testable). Any
		* cannot-answer shape falls back to {@link DEFAULT_SHOW_MEMORY_SLOTS}; an
		* explicit `false` is the only off.
		*/
		function resolveShowMemorySlots(snapshot) {
			if (snapshot === void 0 || snapshot.status !== "ready") return false;
			return snapshot.value?.showMemorySlots === true;
		}
		/**
		* Resolve the session-recall switch from one snapshot (pure; testable).
		* Any cannot-answer shape falls back to {@link DEFAULT_SHOW_MEMORY_RECALL};
		* an explicit `false` is the only off.
		*/
		function resolveShowMemoryRecall(snapshot) {
			if (snapshot === void 0 || snapshot.status !== "ready") return true;
			return snapshot.value?.showMemoryRecall !== false;
		}
		/**
		* Resolve the echo-tab switch from one snapshot (pure; testable). Any
		* cannot-answer shape falls back to {@link DEFAULT_SHOW_SPIRIT_ECHO}; an
		* explicit `false` is the only off — same rule as the two memory switches.
		*/
		function resolveShowSpiritEcho(snapshot) {
			if (snapshot === void 0 || snapshot.status !== "ready") return true;
			return snapshot.value?.showSpiritEcho !== false;
		}
		//#endregion
		//#region src/client/summary/use-config-flag.ts
		/**
		* The shared `configForms` subscription behind this plugin's section switches.
		*
		* Both memory sections (pinned slots / session recall) gate on one boolean of
		* this plugin's entry config. The plumbing — defensive scope resolution,
		* `useSyncExternalStore`, and a stable absent-snapshot — is identical, so it
		* lives here once; each section passes its own pure resolver, which is what
		* the unit tests pin.
		*
		* A host without `configForms` (or a scope still loading) degrades to the
		* resolver's default instead of throwing inside a render.
		*/
		/**
		* The snapshot served while no config scope is reachable — every resolver
		* maps it to its own default.
		*/
		const ABSENT_SNAPSHOT = {
			status: "unavailable",
			value: void 0,
			revision: void 0,
			writable: false
		};
		/** A no-op unsubscribe source, kept as one identity so the absent-scope
		*  subscription never thrashes (a store contract requires a disposer). */
		const NO_SUBSCRIBE$1 = () => () => {};
		/**
		* Read one config switch, live.
		*
		* @param ctx - the client root context handed to the tab body.
		* @param resolve - pure snapshot → boolean resolver (owns the default).
		* @returns the resolved switch value.
		*/
		function useConfigFlag(ctx, resolve) {
			const scope = (0, react.useMemo)(() => {
				if (ctx === void 0) return void 0;
				const configForms = ctx.get("configForms");
				if (configForms === void 0 || typeof configForms.get !== "function") return void 0;
				return configForms.get("dsh-brief-sidebar");
			}, [ctx]);
			const subscribe = (0, react.useCallback)((listener) => scope?.subscribe(listener) ?? NO_SUBSCRIBE$1(), [scope]);
			const getSnapshot = (0, react.useCallback)(() => scope?.getSnapshot() ?? ABSENT_SNAPSHOT, [scope]);
			return resolve((0, react.useSyncExternalStore)(subscribe, getSnapshot, getSnapshot));
		}
		//#endregion
		//#region src/client/summary/SkillUsageSection.tsx
		/**
		* The skill-usage section: the `dshSummarySkillUsage` projection drawn as one
		* part of the summary tab.
		*
		* Where `MemoryRecallSection` answers "what memories did the model see", this
		* answers "which instruction packs entered the context, and which ones were on
		* the menu". Two groups, deliberately not merged:
		*
		* - **已引用** — the skill's instructions reached the conversation, either
		*   because the model called the `skill` tool or because the user invoked it
		*   directly (the host then injects `<skill_content>` and tells the model not
		*   to call the tool — reading only the tool would miss over half of those
		*   sessions, measured on 250 real ones).
		* - **本会话可用** — the session's current catalog. Available is NOT used: the
		*   model may never touch any of these, so it is collapsed behind a counted
		*   toggle and never mixed into the reference rows.
		*
		* Like the deliverables section this is an OPTIONAL capability on both sides:
		* no projection registry (or a host half that never registered the unit) means
		* the client reads capability absence and the section hides. No settings switch
		* gates it either — the list is a read-only fact about the session, not a
		* preference.
		*
		* Two contracts this row honours, both learned on the recall section:
		* - **no native `title` attribute** — it paints an unskinable tooltip that
		*   overlaps the plugin's own bubble; nothing here needs one;
		* - **colours from `--dsw-alias-*` tokens only** (skin contract).
		*/
		const SECTION_STYLE$5 = {
			flexShrink: 0,
			borderBottom: "1px solid var(--dsw-alias-border-secondary)"
		};
		const HEADER_STYLE$6 = {
			padding: "10px 12px 0",
			color: "var(--dsw-alias-label-secondary)",
			fontSize: 12,
			fontWeight: 600
		};
		const LIST_STYLE$3 = {
			listStyle: "none",
			margin: 0,
			padding: "6px 0",
			display: "flex",
			flexDirection: "column"
		};
		const ROW_STYLE$4 = {
			display: "flex",
			alignItems: "baseline",
			gap: 8,
			padding: "6px 12px"
		};
		/** The skill name: primary-ish but never the loudest thing in the row. */
		const NAME_STYLE$2 = {
			minWidth: 0,
			overflowWrap: "anywhere",
			color: "var(--dsw-alias-label-secondary)"
		};
		/** The per-skill load tally, tertiary so the name stays the reading target. */
		const COUNT_STYLE = {
			flexShrink: 0,
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 11
		};
		/** The "本轮" pill: same form as the deliverables codeplan tag. */
		const TAG_STYLE$1 = {
			flexShrink: 0,
			color: "var(--dsw-alias-label-tertiary)",
			border: "1px solid var(--dsw-alias-label-tertiary)",
			borderRadius: 999,
			padding: "0 6px",
			fontSize: 11,
			lineHeight: "16px",
			whiteSpace: "nowrap"
		};
		const FOOTER_STYLE$3 = {
			padding: "0 12px 10px",
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 11
		};
		const EMPTY_STYLE$3 = {
			margin: "0 auto",
			padding: 24,
			maxWidth: 460,
			textAlign: "center",
			color: "var(--dsw-alias-label-tertiary)",
			lineHeight: 1.7,
			fontSize: 12
		};
		/**
		* The skill-usage section. The subscription is unconditional (a plain listener,
		* not IO); the view decides whether anything is drawn.
		*
		* @param props - translation, client context, session scope.
		*/
		function SkillUsageSection(props) {
			const { t, ctx, scope, hideHeader = false } = props;
			const [availableOpen, setAvailableOpen] = (0, react.useState)(false);
			const view = readSkillUsage(useProjectionValue(ctx, scope?.sessionId, SKILL_USAGE_KEY));
			if (view === void 0) return null;
			const referenced = view.session.map((entry) => entry.name);
			const rest = availableExcept(view.available, referenced);
			const latestNames = view.latest?.names ?? [];
			return (0, react.createElement)("div", {
				style: SECTION_STYLE$5,
				"data-dsh-brief-sidebar": "skill-usage-section"
			}, !hideHeader && (0, react.createElement)("div", { style: HEADER_STYLE$6 }, t("section.skillUsage")), view.session.length === 0 && (0, react.createElement)("div", { style: EMPTY_STYLE$3 }, (0, react.createElement)("div", { style: {
				marginBottom: 6,
				color: "var(--dsw-alias-label-secondary)"
			} }, t("skillUsage.empty")), (0, react.createElement)("div", null, t("skillUsage.emptyHint"))), view.session.length > 0 && (0, react.createElement)(GroupHeader, {
				text: expandCount(t("skillUsage.invokedGroup"), view.session.length),
				marker: "skill-usage-invoked-group"
			}), (0, react.createElement)("ul", { style: LIST_STYLE$3 }, view.session.map((entry) => (0, react.createElement)("li", {
				key: entry.name,
				style: ROW_STYLE$4,
				"data-dsh-brief-sidebar": "skill-usage-row"
			}, (0, react.createElement)("span", { style: NAME_STYLE$2 }, entry.name), (0, react.createElement)("span", { style: COUNT_STYLE }, expandPair(t("skillUsage.uses"), entry.count, entry.count)), latestNames.includes(entry.name) && (0, react.createElement)("span", { style: TAG_STYLE$1 }, t("skillUsage.latestTag"))))), rest.length > 0 && (0, react.createElement)(FoldToggle, {
				label: expandCount(t("skillUsage.availableGroup"), rest.length),
				open: availableOpen,
				marker: "skill-usage-available-toggle",
				onToggle: () => {
					setAvailableOpen((current) => !current);
				}
			}), rest.length > 0 && view.availableCount > view.available.length && (0, react.createElement)(GroupCaption, {
				text: expandCount(t("skillUsage.availableCapped"), view.availableCount),
				marker: "skill-usage-available-capped"
			}), availableOpen && (0, react.createElement)("ul", { style: LIST_STYLE$3 }, rest.map((name) => (0, react.createElement)("li", {
				key: name,
				style: ROW_STYLE$4,
				"data-dsh-brief-sidebar": "skill-usage-available-row"
			}, (0, react.createElement)("span", { style: NAME_STYLE$2 }, name)))), view.session.length > 0 && (0, react.createElement)("div", { style: FOOTER_STYLE$3 }, expandPair(t("skillUsage.count"), view.callTotal, view.sessionTotal)));
		}
		//#endregion
		//#region src/client/summary/SearchRefSection.tsx
		/**
		* The search-reference section: the `dshSummarySearchRefs` projection drawn as
		* one tab of the references section.
		*
		* It answers "what did this session pull in from outside" as a list of the
		* questions the session asked: **one line per query, every one folded**. Opening
		* a line reveals that query's results as left-aligned bubbles — title as a link,
		* host and provider snippet under it — in the same reading idiom as the
		* conversation to the left.
		*
		* Folded-by-default is a deliberate call, not a leftover: a tab that spills its
		* whole result set the moment it is clicked buries the question list the reader
		* came to scan, and one session can carry forty results across eight queries.
		*
		* Each line counts what it actually holds, never what the call returned: a query
		* whose results aged out of the capped source list reads "0" and is drawn as a
		* plain line with no chevron, because a switch that opens onto nothing is worse
		* than no switch. Sources no listed query claims (their query aged out, or the
		* frame predates the cluster change) collect in a tail group rather than vanish.
		*
		* The fold still records which tool (`web_search` or the user's own
		* `advanced_search`) answered each query; that stays in the frame for any surface
		* that wants it and is not drawn here. An older `dsh-free-search` without
		* `presentationMeta` yields queries with no sources at all — that degraded case
		* is stated (`searchRefs.noSourcesHint`) rather than left as an empty pane,
		* because an empty list reads as "the search found nothing".
		*
		* Optional on both sides: no registry, or a host half that never registered the
		* unit, means the client reads capability absence and the section hides.
		*
		* Two contracts inherited from the recall section:
		* - **no native `title` attribute** — the whole text rides the row or is left
		*   out; an unskinable tooltip would overlap the plugin's own surfaces;
		* - **colours from `--dsw-alias-*` tokens only** (skin contract).
		*
		* Source links are untrusted external data, so only `http`/`https` become
		* anchors (see `safeHref`) and they open with `rel="noreferrer noopener"`.
		*/
		const SECTION_STYLE$4 = {
			flexShrink: 0,
			borderBottom: "1px solid var(--dsw-alias-border-secondary)"
		};
		const HEADER_STYLE$5 = {
			padding: "10px 12px 0",
			color: "var(--dsw-alias-label-secondary)",
			fontSize: 12,
			fontWeight: 600
		};
		const LIST_STYLE$2 = {
			listStyle: "none",
			margin: 0,
			padding: "8px 12px 10px",
			display: "flex",
			flexDirection: "column",
			alignItems: "flex-start",
			gap: 8
		};
		/**
		* One result, drawn as a chat bubble: left-aligned, background-filled, rounded,
		* and narrower than the column. The reader reads this tab the way they read the
		* conversation to its left — each bubble is one thing the session pulled in — so
		* the list chrome (row rules, group headers, per-query title lines) is dropped
		* rather than restyled.
		*
		* `alignItems: flex-start` on the list is what keeps bubbles hugging the left
		* edge; without it a flex child stretches to the full column and the bubble
		* reads as a plain card.
		*/
		const BUBBLE_STYLE$1 = {
			maxWidth: "92%",
			padding: "8px 10px",
			borderRadius: 10,
			background: "var(--dsw-alias-bg-layer-3)",
			border: "1px solid var(--dsw-alias-border-l2)",
			color: "var(--dsw-alias-label-primary)",
			fontSize: 12,
			lineHeight: "17px",
			minWidth: 0,
			display: "flex",
			flexDirection: "column",
			gap: 2
		};
		/** The source title, up to three lines: inside a bubble it IS the content. */
		const TITLE_STYLE$2 = {
			minWidth: 0,
			overflowWrap: "anywhere",
			display: "-webkit-box",
			WebkitLineClamp: 3,
			WebkitBoxOrient: "vertical",
			overflow: "hidden"
		};
		const SNIPPET_STYLE = {
			margin: 0,
			minWidth: 0,
			overflowWrap: "anywhere",
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 11,
			lineHeight: "16px"
		};
		const HOST_STYLE = {
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 11,
			lineHeight: "16px",
			overflowWrap: "anywhere"
		};
		/** The bubble's own footer strip — where the "本轮" pill lives now. */
		const BUBBLE_FOOT_STYLE = {
			display: "flex",
			alignItems: "center",
			gap: 6,
			marginTop: 2,
			minWidth: 0
		};
		/** The "本轮" pill: same form as the skill tag, tertiary emphasis. */
		const TAG_STYLE = {
			flexShrink: 0,
			color: "var(--dsw-alias-label-tertiary)",
			border: "1px solid var(--dsw-alias-label-tertiary)",
			borderRadius: 999,
			padding: "0 6px",
			fontSize: 11,
			lineHeight: "16px",
			whiteSpace: "nowrap"
		};
		const FOOTER_STYLE$2 = {
			padding: "0 12px 10px",
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 11
		};
		const EMPTY_STYLE$2 = {
			margin: "0 auto",
			padding: 24,
			maxWidth: 460,
			textAlign: "center",
			color: "var(--dsw-alias-label-tertiary)",
			lineHeight: 1.7,
			fontSize: 12
		};
		/**
		* The search-reference section. The subscription is unconditional (a plain
		* listener, not IO); the view decides whether anything is drawn.
		*
		* @param props - translation, client context, session scope, header switch.
		*/
		function SearchRefSection(props) {
			const { t, ctx, scope, hideHeader = false } = props;
			const view = readSearchRefs(useProjectionValue(ctx, scope?.sessionId, SEARCH_REFS_KEY));
			const [openMap, setOpenMap] = (0, react.useState)({});
			if (view === void 0) return null;
			if (view.queries.length === 0 && view.sources.length === 0) return (0, react.createElement)("div", {
				style: SECTION_STYLE$4,
				"data-dsh-brief-sidebar": "search-refs-section"
			}, !hideHeader && (0, react.createElement)("div", { style: HEADER_STYLE$5 }, t("section.searchRefs")), (0, react.createElement)("div", { style: EMPTY_STYLE$2 }, (0, react.createElement)("div", { style: {
				marginBottom: 6,
				color: "var(--dsw-alias-label-secondary)"
			} }, t("searchRefs.empty")), (0, react.createElement)("div", null, t("searchRefs.emptyHint"))));
			const body = [];
			/** One result bubble; shared by every cluster so the cards stay identical. */
			const renderBubble = (item) => {
				const href = safeHref(item.url);
				const label = item.title ?? item.url;
				const link = href === void 0 ? (0, react.createElement)("span", { style: TITLE_STYLE$2 }, label) : (0, react.createElement)("a", {
					style: TITLE_STYLE$2,
					href,
					target: "_blank",
					rel: "noreferrer noopener"
				}, label);
				const latest = isLatestSource(view, item.url);
				return (0, react.createElement)("li", {
					key: item.url,
					style: { minWidth: 0 },
					"data-dsh-brief-sidebar": "search-refs-source"
				}, (0, react.createElement)("div", {
					style: BUBBLE_STYLE$1,
					"data-dsh-brief-sidebar": "search-refs-bubble"
				}, link, (0, react.createElement)("span", { style: HOST_STYLE }, item.host), item.snippet !== void 0 && (0, react.createElement)("p", { style: SNIPPET_STYLE }, item.snippet), (latest || item.count > 1) && (0, react.createElement)("div", { style: BUBBLE_FOOT_STYLE }, latest && (0, react.createElement)("span", { style: TAG_STYLE }, t("searchRefs.latestTag")), item.count > 1 && (0, react.createElement)("span", { style: HOST_STYLE }, `\u00d7${item.count}`))));
			};
			if (view.sources.length > 0) for (const cluster of clusterByQuery(view)) {
				const key = cluster.query === "" ? "\0tail" : cluster.query;
				const shown = expandCount(t("searchRefs.hits"), cluster.items.length);
				if (cluster.items.length === 0) {
					body.push((0, react.createElement)(GroupHeader, {
						key: `h:${key}`,
						text: `${cluster.query} · ${shown}`,
						marker: "search-refs-cluster-empty"
					}));
					continue;
				}
				const open = openMap[key] === true;
				body.push((0, react.createElement)(FoldToggle, {
					key: `h:${key}`,
					label: cluster.query === "" ? expandCount(t("searchRefs.sourceGroup"), cluster.items.length) : `${cluster.query} · ${shown}`,
					open,
					marker: "search-refs-cluster",
					onToggle: () => {
						setOpenMap((prev) => ({
							...prev,
							[key]: !open
						}));
					}
				}));
				if (!open) continue;
				body.push((0, react.createElement)("ul", {
					key: `b:${key}`,
					style: LIST_STYLE$2,
					"data-dsh-brief-sidebar": "search-refs-cluster-items"
				}, cluster.items.map(renderBubble)));
			}
			else body.push((0, react.createElement)("div", {
				key: "ns",
				style: FOOTER_STYLE$2,
				"data-dsh-brief-sidebar": "search-refs-no-sources"
			}, t("searchRefs.noSourcesHint")));
			if (view.queryTotal > view.queries.length || view.sourceTotal > view.sources.length) body.push((0, react.createElement)("div", {
				key: "cap",
				style: FOOTER_STYLE$2,
				"data-dsh-brief-sidebar": "search-refs-capped"
			}, expandTotal(t("searchRefs.capped"), Math.max(view.queryTotal, view.sourceTotal))));
			return (0, react.createElement)("div", {
				style: SECTION_STYLE$4,
				"data-dsh-brief-sidebar": "search-refs-section"
			}, !hideHeader && (0, react.createElement)("div", { style: HEADER_STYLE$5 }, t("section.searchRefs")), ...body);
		}
		//#endregion
		//#region src/client/summary/recall-feedback.ts
		/**
		* The write channel back into `dsh-prime-memory`: rating one recalled memory.
		*
		* This is the FIRST write this plugin performs, and deliberately the only one.
		* Reading goes through the host's projection face (`memoryRecall`); there is no
		* projection for writes, so the mark travels over prime-memory's own client RPC
		* route — `POST /dsh-memory/rpc/<method>`, the same envelope its panel uses.
		* That is a cross-plugin HTTP contract, so everything that makes it safe to
		* hold lives here:
		*
		* - **Optional by construction.** A composition without dsh-prime-memory, or an
		*   older one without this endpoint, answers 404/405. That is reported as
		*   `absent`, and the section stops offering the control instead of failing on
		*   every click.
		* - **No invented semantics.** `-1` and `0..5` are prime-memory's domain; this
		*   module refuses anything else locally so a bad click cannot reach the server.
		* - **Nothing is optimistic about retirement.** The caller only hides a row
		*   after the server confirms `retired` — a lost request must not silently
		*   remove a memory from view.
		*
		* `fetch` is injected so the parse and the status mapping are testable without
		* a browser.
		*/
		/** The route prime-memory's server half registers for its client RPC surface. */
		const RECALL_FEEDBACK_ROUTE = "/dsh-memory/rpc/recall-feedback";
		/** A relevance mark (`0..5`) or `-1` = "this is obsolete", prime-memory's domain. */
		const FEEDBACK_SCORES = [
			-1,
			0,
			1,
			2,
			3,
			4,
			5
		];
		/** Whether a value is a score this plugin is allowed to send. */
		function isFeedbackScore(value) {
			return typeof value === "number" && FEEDBACK_SCORES.includes(value);
		}
		/** How long to wait before giving up on one click. */
		const FEEDBACK_TIMEOUT_MS = 8e3;
		/** Whether a status code means "no such route" rather than "the call failed". */
		function isAbsentStatus(status) {
			return status === 404 || status === 405 || status === 501;
		}
		/** The host's RpcResult envelope, narrowed enough to read the two branches. */
		function parseEnvelope(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			if (raw["ok"] === true && raw["value"] !== null && typeof raw["value"] === "object") return {
				ok: true,
				value: raw["value"]
			};
			if (raw["ok"] === false) {
				const err = raw["error"];
				const message = err !== null && typeof err === "object" ? err["message"] : void 0;
				return {
					ok: false,
					reason: typeof message === "string" && message.length > 0 ? message : "rejected"
				};
			}
		}
		function num(value) {
			return typeof value === "number" && Number.isFinite(value) ? value : 0;
		}
		/**
		* Send one rating.
		*
		* Never throws: every failure mode comes back as a discriminated outcome, so a
		* click cannot break the render.
		*/
		async function sendRecallFeedback(fetchImpl, request) {
			if (typeof fetchImpl !== "function") return { status: "absent" };
			if (request.sessionId.length === 0 || request.id.length === 0) return {
				status: "rejected",
				reason: "missing-session-or-id"
			};
			if (!isFeedbackScore(request.score)) return {
				status: "rejected",
				reason: "invalid-score"
			};
			const abort = typeof AbortController === "function" ? new AbortController() : void 0;
			const timer = abort === void 0 ? void 0 : setTimeout(() => {
				abort.abort();
			}, FEEDBACK_TIMEOUT_MS);
			try {
				const response = await fetchImpl(RECALL_FEEDBACK_ROUTE, {
					method: "POST",
					headers: { "content-type": "application/json" },
					body: JSON.stringify({
						sessionId: request.sessionId,
						id: request.id,
						score: request.score
					}),
					...abort === void 0 ? {} : { signal: abort.signal }
				});
				if (!response.ok) return isAbsentStatus(response.status) ? { status: "absent" } : {
					status: "transport",
					reason: `HTTP ${response.status}`
				};
				let envelope;
				try {
					envelope = await response.json();
				} catch {
					return {
						status: "transport",
						reason: "unparseable-response"
					};
				}
				const parsed = parseEnvelope(envelope);
				if (parsed === void 0) return {
					status: "transport",
					reason: "unexpected-envelope"
				};
				if (parsed.ok === false) return {
					status: "rejected",
					reason: parsed.reason
				};
				const value = parsed.value;
				const rating = value["rating"] !== null && typeof value["rating"] === "object" ? value["rating"] : {};
				return {
					status: "sent",
					retired: value["retired"] === true,
					announced: value["announced"] === true,
					mean: num(rating["mean"]),
					rated: num(rating["rated"])
				};
			} catch (err) {
				return {
					status: "transport",
					reason: err instanceof Error && (err.name === "AbortError" || err.name === "TimeoutError") ? "timeout" : err instanceof Error ? err.message : "network"
				};
			} finally {
				if (timer !== void 0) clearTimeout(timer);
			}
		}
		//#endregion
		//#region src/client/summary/RecallBubble.tsx
		/**
		* The hover bubble for one recalled memory — the whole body, straight off the
		* projection frame, no second round-trip.
		*
		* Two shapes are load-bearing here:
		*
		* - **Stateless.** The section owns when a bubble opens and which row it shows;
		*   this only draws what it is handed. No hooks, no buttons, no timers.
		* - **`position: fixed`.** The summary tab body is `overflow: auto`, so a box
		*   absolutely positioned inside a row gets clipped by the scroller's border as
		*   soon as the row sits near an edge. Fixed positioning plus `bubblePos`
		*   clamping keeps the bubble inside the viewport instead, and anchored to the
		*   row's *left* so it never lands on the list it describes.
		*
		* `pointerEvents: 'none'` is not decoration: a bubble that captures the mouse
		* would strand the very row it hovers over and leave the section unable to
		* receive the click that selects it.
		*
		* Colours come from `--dsw-alias-*` tokens only (skin contract, asserted by
		* `tests/purity.spec.ts`). There is no shadow token in that family, so the
		* bubble separates from the list by border and background layer rather than by
		* elevation — a literal `box-shadow` colour would break the contract.
		*/
		/** Bubble box size, mirrored by `bubblePos`'s defaults (keep the two in sync). */
		const BUBBLE_W = 360;
		const BUBBLE_H = 220;
		/** Viewport gutter kept on every side when clamping. */
		const EDGE = 8;
		/**
		* Clamp the bubble into the viewport.
		*
		* It opens to the **left** of the row on purpose. The sidebar is right-docked
		* and only a few hundred pixels wide, so the old "anchor + 8" placement dropped
		* the box straight onto the row it came from — covering that row's rating strip
		* (the bubble is click-transparent, so the buttons stayed clickable *under* it:
		* blind-clicking a score is not an option). Opening left puts the text over the
		* chat area and leaves the whole list readable.
		*
		* Order of preference: left of the row → right of the row (only when the row
		* sits so far left that the box would run off the window) → clamped inside the
		* viewport. Pure and total.
		*
		* @param r - the hovered row's rect (`top`/`left`/`right` are read).
		* @param vw - viewport width (`window.innerWidth`).
		* @param vh - viewport height (`window.innerHeight`).
		* @param w - bubble width.
		* @param h - bubble height.
		* @returns fixed-position coordinates for the bubble.
		*/
		function bubblePos(r, vw, vh, w = BUBBLE_W, h = BUBBLE_H) {
			const right = r.right ?? r.left;
			const preferred = r.left - w - EDGE;
			const fallback = right + EDGE;
			const roomOnLeft = preferred >= EDGE;
			const roomOnRight = fallback + w <= vw - EDGE;
			return {
				left: Math.max(EDGE, Math.min(roomOnLeft ? preferred : roomOnRight ? fallback : Math.min(preferred, fallback), vw - w - EDGE)),
				top: Math.max(EDGE, Math.min(r.top, vh - h - EDGE))
			};
		}
		const BUBBLE_STYLE = {
			position: "fixed",
			pointerEvents: "none",
			zIndex: 1e3,
			maxWidth: BUBBLE_W,
			maxHeight: "45vh",
			overflow: "hidden",
			padding: "8px 10px",
			borderRadius: 6,
			background: "var(--dsw-alias-bg-layer-3)",
			border: "1px solid var(--dsw-alias-border-l2)",
			color: "var(--dsw-alias-label-primary)",
			fontSize: 12,
			lineHeight: "17px"
		};
		const TYPE_STYLE$1 = {
			display: "inline-block",
			marginBottom: 4,
			color: "var(--dsw-alias-label-tertiary)",
			border: "1px solid var(--dsw-alias-label-tertiary)",
			borderRadius: 999,
			padding: "0 6px",
			fontSize: 11,
			lineHeight: "16px"
		};
		const BODY_STYLE$3 = {
			minWidth: 0,
			overflowWrap: "anywhere",
			whiteSpace: "pre-wrap",
			color: "var(--dsw-alias-label-primary)"
		};
		const SCENARIO_STYLE$1 = {
			marginTop: 4,
			minWidth: 0,
			overflowWrap: "anywhere",
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 11,
			lineHeight: "16px"
		};
		const FOOTER_STYLE$1 = {
			marginTop: 4,
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 11,
			lineHeight: "16px"
		};
		/** A retired record stays readable in the bubble, just marked. */
		const STALE_BODY_STYLE = {
			...BODY_STYLE$3,
			textDecoration: "line-through"
		};
		const MD_H_STYLES = [
			{
				fontSize: 14,
				fontWeight: 700,
				margin: "6px 0 2px",
				color: "var(--dsw-alias-label-primary)"
			},
			{
				fontSize: 13,
				fontWeight: 600,
				margin: "5px 0 2px",
				color: "var(--dsw-alias-label-primary)"
			},
			{
				fontSize: 12,
				fontWeight: 600,
				margin: "4px 0 1px",
				color: "var(--dsw-alias-label-secondary)"
			},
			{
				fontSize: 12,
				fontWeight: 600,
				margin: "4px 0 1px",
				color: "var(--dsw-alias-label-secondary)"
			},
			{
				fontSize: 11,
				fontWeight: 600,
				margin: "3px 0 1px",
				color: "var(--dsw-alias-label-secondary)"
			},
			{
				fontSize: 11,
				fontWeight: 600,
				margin: "3px 0 1px",
				color: "var(--dsw-alias-label-tertiary)"
			}
		];
		const MD_P_STYLE = {
			margin: "2px 0",
			whiteSpace: "pre-wrap"
		};
		const MD_LI_STYLE = {
			margin: "1px 0 1px 12px",
			whiteSpace: "pre-wrap"
		};
		const MD_CODE_STYLE = {
			fontFamily: "var(--dsw-alias-font-mono, monospace)",
			fontSize: 11,
			background: "var(--dsw-alias-fill-tertiary)",
			padding: "0 3px",
			borderRadius: 3
		};
		/** Parse inline bold (`**x**`) and code (`` `x` ``) spans. */
		function renderInline(text, key) {
			const nodes = [];
			const re = /\*\*(.+?)\*\*|`(.+?)`/;
			let rest = text;
			let i = 0;
			while (rest.length > 0) {
				const m = re.exec(rest);
				if (m === null) {
					nodes.push(rest);
					break;
				}
				if (m.index > 0) nodes.push(rest.slice(0, m.index));
				if (m[1] !== void 0) nodes.push((0, react.createElement)("strong", { key: `${key}-b${i++}` }, m[1]));
				else nodes.push((0, react.createElement)("code", {
					key: `${key}-c${i++}`,
					style: MD_CODE_STYLE
				}, m[2]));
				rest = rest.slice(m.index + m[0].length);
			}
			return nodes;
		}
		/**
		* Render a markdown string into React nodes.
		* Supports: headings (h1-h6), unordered/ordered lists, bold, inline code, paragraphs.
		*/
		function renderMd$1(md) {
			const lines = md.split("\n");
			const out = [];
			let idx = 0;
			for (const line of lines) {
				const trimmed = line.trim();
				if (trimmed.length === 0) continue;
				const hMatch = /^(#{1,6})\s+(.+)/.exec(trimmed);
				if (hMatch) {
					const level = hMatch[1].length;
					out.push((0, react.createElement)(`h${level}`, {
						key: `h${idx}`,
						style: MD_H_STYLES[level - 1]
					}, ...renderInline(hMatch[2], `h${idx}`)));
					idx++;
					continue;
				}
				const ulMatch = /^[-*]\s+(.+)/.exec(trimmed);
				if (ulMatch) {
					out.push((0, react.createElement)("span", {
						key: `li${idx}`,
						style: MD_LI_STYLE
					}, "• ", ...renderInline(ulMatch[1], `li${idx}`)));
					idx++;
					continue;
				}
				const olMatch = /^\d+\.\s+(.+)/.exec(trimmed);
				if (olMatch) {
					out.push((0, react.createElement)("span", {
						key: `li${idx}`,
						style: MD_LI_STYLE
					}, trimmed.slice(0, trimmed.indexOf(".") + 2), ...renderInline(olMatch[1], `li${idx}`)));
					idx++;
					continue;
				}
				out.push((0, react.createElement)("span", {
					key: `p${idx}`,
					style: MD_P_STYLE
				}, ...renderInline(trimmed, `p${idx}`)));
				idx++;
			}
			return (0, react.createElement)(react.Fragment, null, ...out);
		}
		/**
		* The bubble itself.
		*
		* @param props - the item to show, the clamped coordinates, and the lookup.
		* @returns the bubble element.
		*/
		function RecallBubble(props) {
			const { item, pos, t } = props;
			const scenario = item.scenario === void 0 ? void 0 : item.scenario.join(" · ");
			const stale = item.retired === true;
			const rated = item.rating !== void 0 && Number.isInteger(item.rating) && item.rating >= 0 && item.rating <= 5;
			const foot = [
				`P${item.priority}`,
				rated ? expandCount(t("recall.rated"), item.rating) : void 0,
				stale ? t("recall.obsoleted") : void 0
			].filter((s) => s !== void 0).join(" · ");
			return (0, react.createElement)("div", {
				style: {
					...BUBBLE_STYLE,
					top: pos.top,
					left: pos.left
				},
				"data-dsh-brief-sidebar": "recall-bubble",
				role: "tooltip"
			}, (0, react.createElement)("span", { style: TYPE_STYLE$1 }, item.type), (0, react.createElement)("div", { style: stale ? STALE_BODY_STYLE : BODY_STYLE$3 }, item.body !== void 0 ? renderMd$1(item.body) : `${item.title}\n${t("recall.noBody")}`), scenario !== void 0 && (0, react.createElement)("div", { style: SCENARIO_STYLE$1 }, scenario), (0, react.createElement)("div", { style: FOOTER_STYLE$1 }, foot));
		}
		//#endregion
		//#region src/client/memory-open.ts
		/**
		* Opening the prime-memory library page in a chosen mode (cross-bundle deep link).
		*
		* Mirror of `spirit-open.ts`: `dsh-prime-memory` owns the explorer main panel
		* (its sidebar row calls `layout.selectPanel('dsh-memory-explorer')`), so the
		* panel owner performs the jump and answers synchronously. This plugin only
		* sends one cancelable event — no import, no layout access, no version coupling.
		*
		* Three modes map to the explorer's internal views:
		* - `entry` — query mode with the entry pane;
		* - `2d` / `3d` — graph mode with the G6 / canvas view.
		*/
		/** The event `dsh-prime-memory` listens for (`client/src/entry.tsx`, same literal). */
		const MEMORY_OPEN_EVENT = "dsh-prime-memory:open-explorer";
		/**
		* Ask prime-memory to open its 记忆库 in the given mode.
		*
		* @param mode - which view to show.
		* @param recordId - optional memory id to focus (kept for per-row entry points).
		* @returns the owner's ack, or `absent` when nothing listened.
		*/
		function openMemoryLibrary(mode, recordId) {
			if (typeof window === "undefined") return {
				ok: false,
				reason: "absent"
			};
			const detail = recordId === void 0 || recordId === "" ? { mode } : {
				mode,
				recordId
			};
			const event = new CustomEvent(MEMORY_OPEN_EVENT, {
				detail,
				cancelable: true
			});
			window.dispatchEvent(event);
			if (detail.ack !== void 0) return detail.ack;
			return event.defaultPrevented ? { ok: true } : {
				ok: false,
				reason: "absent"
			};
		}
		//#endregion
		//#region src/client/memory-tab.ts
		let _openTab;
		/** Set by apply() once the better-sidebar service is available. */
		function setOpenTab(fn) {
			_openTab = fn;
		}
		/** Open a memory viewer tab by memoryId. No-op if the service is absent. */
		function openMemoryTab(memoryId) {
			_openTab?.({
				type: "dsh-md-memory-viewer:memory",
				path: memoryId,
				title: memoryId.slice(0, 16)
			});
		}
		/** 回响原文查看器 tab 的类型（与 index.tsx 的注册串一致）。 */
		const ECHO_VIEWER_TAB = "dsh-md-echo-viewer:echo";
		/**
		* Open the echo viewer for one echo entry.
		*
		* `path` 里同时带 sessionId 与编号（`<sessionId>|<id>`）：回响编号只在本会话内唯一，
		* 只传 id 会让“看原文”变成跨会话张冠李戴。
		*/
		function openEchoTab(sessionId, id) {
			_openTab?.({
				type: ECHO_VIEWER_TAB,
				path: `${sessionId}|${id}`,
				title: id.slice(-10)
			});
		}
		//#endregion
		//#region src/client/summary/MemoryViewMenu.tsx
		/**
		* The 「详细展示 ▾」 control for the memory pane.
		*
		* The sidebar does not redraw prime-memory's 2D/3D graphs: the panel owner does,
		* with its own G6/canvas implementation. This control only asks it to open the
		* 记忆库 page in one of three modes (条目 / 2D / 3D) through the same deep-link
		* event its own sidebar row uses. The owner answers synchronously, so a failure
		* (entry disabled, host without a main page) lands as readable copy here instead
		* of a dead click.
		*
		* Colours come from `--dsw-alias-*` tokens only (skin contract).
		*/
		/** Owner reason → locale key. Unknown reasons fall back to the absent copy. */
		const REASON_KEY = {
			absent: "memoryView.failAbsent",
			disabled: "memoryView.failDisabled",
			unmounted: "memoryView.failUnmounted",
			unregistered: "memoryView.failUnregistered"
		};
		const MODES = [
			{
				mode: "preview",
				key: "memoryView.preview"
			},
			{
				mode: "entry",
				key: "memoryView.entry"
			},
			{
				mode: "2d",
				key: "memoryView.graph2d"
			},
			{
				mode: "3d",
				key: "memoryView.graph3d"
			}
		];
		const BAR_STYLE = {
			display: "flex",
			alignItems: "center",
			flexWrap: "wrap",
			gap: 6,
			padding: "8px 12px 0"
		};
		/** Row-strip variant: hangs at the right edge, no section padding. */
		const COMPACT_BAR_STYLE = {
			display: "flex",
			alignItems: "center",
			flexWrap: "wrap",
			gap: 4,
			marginLeft: "auto"
		};
		const TRIGGER_STYLE$1 = {
			padding: "1px 8px",
			border: "1px solid var(--dsw-alias-border-secondary)",
			borderRadius: 4,
			background: "none",
			font: "inherit",
			fontSize: 11,
			lineHeight: "18px",
			color: "var(--dsw-alias-label-secondary)",
			cursor: "pointer"
		};
		const MENU_STYLE = {
			display: "flex",
			alignItems: "center",
			gap: 4
		};
		const ITEM_STYLE$1 = {
			padding: "1px 8px",
			border: "1px solid var(--dsw-alias-label-tertiary)",
			borderRadius: 999,
			background: "none",
			font: "inherit",
			fontSize: 11,
			lineHeight: "18px",
			color: "var(--dsw-alias-label-primary)",
			cursor: "pointer"
		};
		/** Compact trigger mirrors the strip's other buttons. */
		const COMPACT_TRIGGER_STYLE = {
			...ITEM_STYLE$1,
			color: "var(--dsw-alias-label-secondary)",
			border: "1px solid var(--dsw-alias-border-secondary)",
			borderRadius: 4,
			minWidth: 0,
			whiteSpace: "nowrap"
		};
		const FAIL_STYLE$1 = {
			flexBasis: "100%",
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 11,
			lineHeight: "16px"
		};
		/**
		* Row-strip popover: FIXED so the row's clipped height cannot cut the chips'
		* bottom border, and so a long row list never paints the menu behind the next
		* row. Anchored to the trigger's bottom edge and clamped into the viewport.
		*/
		const POPOVER_STYLE$1 = {
			position: "fixed",
			zIndex: 1100,
			display: "flex",
			alignItems: "center",
			gap: 4,
			padding: "6px 8px",
			background: "var(--dsw-alias-bg-layer-1)",
			border: "1px solid var(--dsw-alias-border-secondary)",
			borderRadius: 8
		};
		/**
		* The memory view menu. All hooks run before any conditional rendering.
		* @param props - translation.
		*/
		function MemoryViewMenu(props) {
			const { t, recordId, label, compact = false } = props;
			const [open, setOpen] = (0, react.useState)(false);
			const [fail, setFail] = (0, react.useState)(void 0);
			const [anchor, setAnchor] = (0, react.useState)(void 0);
			const rootRef = (0, react.useRef)(null);
			const triggerRef = (0, react.useRef)(null);
			const entries = recordId === void 0 ? MODES.filter((entry) => entry.mode !== "preview") : MODES;
			(0, react.useEffect)(() => {
				if (!open) return;
				const onDocDown = (event) => {
					const root = rootRef.current;
					if (root !== null && event.target instanceof Node && root.contains(event.target)) return;
					setOpen(false);
				};
				document.addEventListener("mousedown", onDocDown);
				return () => {
					document.removeEventListener("mousedown", onDocDown);
				};
			}, [open]);
			const pick = (0, react.useCallback)((mode) => {
				if (mode === "preview") {
					openMemoryTab(recordId ?? "");
					setOpen(false);
					setFail(void 0);
					return;
				}
				const result = openMemoryLibrary(mode, recordId);
				setOpen(false);
				setFail(result.ok ? void 0 : {
					reason: result.reason ?? "absent",
					detail: result.detail
				});
			}, [recordId]);
			const onKeyDown = (0, react.useCallback)((event) => {
				if (event.key !== "Escape") return;
				setOpen(false);
			}, []);
			/** Open/close; compact menus measure the trigger so the fixed chips stay attached. */
			const toggle = (0, react.useCallback)((event) => {
				event.stopPropagation();
				setFail(void 0);
				if (open) {
					setOpen(false);
					return;
				}
				if (compact) {
					const el = triggerRef.current;
					if (el !== null) {
						const rect = el.getBoundingClientRect();
						const left = Math.max(8, Math.min(rect.left, window.innerWidth - 260 - 8));
						setAnchor({
							top: rect.bottom + 4,
							left
						});
					}
				}
				setOpen(true);
			}, [compact, open]);
			return (0, react.createElement)("div", {
				ref: rootRef,
				style: compact ? COMPACT_BAR_STYLE : BAR_STYLE,
				onKeyDown,
				"data-dsh-brief-sidebar": compact ? "memory-view-row-menu" : "memory-view-menu"
			}, (0, react.createElement)("button", {
				ref: triggerRef,
				type: "button",
				style: compact ? COMPACT_TRIGGER_STYLE : TRIGGER_STYLE$1,
				"aria-haspopup": "menu",
				"aria-expanded": open,
				onClick: toggle
			}, `${label ?? t("memoryView.button")} ▾`), open && (0, react.createElement)("div", {
				role: "menu",
				style: compact && anchor !== void 0 ? {
					...POPOVER_STYLE$1,
					top: anchor.top,
					left: anchor.left,
					maxWidth: "calc(100vw - 16px)"
				} : MENU_STYLE,
				"aria-label": t("memoryView.button")
			}, ...entries.map((entry) => (0, react.createElement)("button", {
				key: entry.mode,
				type: "button",
				role: "menuitem",
				style: ITEM_STYLE$1,
				"data-dsh-brief-sidebar": `memory-view-${entry.mode}`,
				onClick: (e) => {
					e.stopPropagation();
					pick(entry.mode);
				}
			}, t(entry.key)))), fail !== void 0 && (0, react.createElement)("div", {
				style: FAIL_STYLE$1,
				"data-dsh-brief-sidebar": "memory-view-fail",
				...fail.detail === void 0 ? {} : { title: fail.detail }
			}, t(REASON_KEY[fail.reason] ?? "memoryView.failAbsent")));
		}
		//#endregion
		//#region src/client/summary/MemoryRecallSection.tsx
		/**
		* The session-recall section: what this session actually injected, drawn as a
		* part of the summary tab — and now annotatable.
		*
		* Where `MemorySlotsSection` lists hand-pinned resident conventions (written
		* once, injected every turn), this one answers a different question: **which
		* memories did the model see this session, and which are still in context**.
		* The set is not resident — it is relevance recall. Compaction does NOT drop
		* entries: prime-memory marks the ones whose text a summary replaced as
		* `superseded`, and this section hides those (the footer keeps the count).
		* Retired rows are the exception and stay visible. Only `/clear` empties the list.
		*
		* TWO gates, both fail-open to "hidden", mirroring the slots section:
		*
		* 1. **The switch.** This plugin's entry config (`configForms` → field
		*    `showMemoryRecall`, default on).
		* 2. **The capability.** The `memoryRecall` projection must exist for the
		*    session; `undefined` hides the section entirely — a composition without
		*    dsh-prime-memory paints nothing here.
		*
		* Rating is a THIRD gate, and it fails open the same way: the mark goes back to
		* prime-memory over its client RPC route (`recall-feedback.ts`). A composition
		* whose prime-memory predates that endpoint answers 404, and the section falls
		* back to the read-only list it used to be — no per-click error, no dead button.
		*
		* What the marks mean (prime-memory owns the semantics, this only offers them):
		* - `0..5` — how relevant this recall actually was. Aggregated; it does NOT
		*   rewrite any ranking on its own.
		* - `-1`  — "this memory is obsolete": prime-memory retires the record (soft
		*   delete, restorable from its panel) and tells the model next turn. That is
		*   why it takes a second confirming click and says so on the button.
		*
		* A retired row does NOT leave this list: the retirement is the human's verdict
		* on that memory, so the row stays, struck through and unselectable, until the
		* session is cleared. A `superseded` row (its text was replaced by a summary, so
		* it is no longer in context) IS hidden, with the count kept in the footer.
		* Hovering a row opens one bubble with the whole body (`RecallBubble`)
		* — the row itself is clamped to two lines and the sidebar is narrow.
		*
		* Colours come from `--dsw-alias-*` tokens only (skin contract, enforced by
		* `tests/purity.spec.ts`).
		*/
		const SECTION_STYLE$3 = {
			flexShrink: 0,
			borderBottom: "1px solid var(--dsw-alias-border-secondary)"
		};
		const HEADER_STYLE$4 = {
			padding: "10px 12px 0",
			color: "var(--dsw-alias-label-secondary)",
			fontSize: 12,
			fontWeight: 600
		};
		const HINT_STYLE$1 = {
			padding: "2px 12px 0",
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 11,
			lineHeight: "15px"
		};
		const LIST_STYLE$1 = {
			listStyle: "none",
			margin: 0,
			padding: "6px 0",
			display: "flex",
			flexDirection: "column"
		};
		const ROW_STYLE$3 = {
			display: "flex",
			alignItems: "flex-start",
			gap: 8,
			padding: "6px 12px"
		};
		/** Selected row: one hairline of accent, no colour literal (skin contract). */
		const ROW_SELECTED_STYLE = {
			...ROW_STYLE$3,
			background: "var(--dsw-alias-fill-quaternary)"
		};
		/** The type pill: same form as the slot kind pill, tertiary emphasis. */
		const TYPE_STYLE = {
			flexShrink: 0,
			color: "var(--dsw-alias-label-tertiary)",
			border: "1px solid var(--dsw-alias-label-tertiary)",
			borderRadius: 999,
			padding: "0 6px",
			fontSize: 11,
			lineHeight: "16px",
			whiteSpace: "nowrap"
		};
		const TITLE_STYLE$1 = {
			minWidth: 0,
			color: "var(--dsw-alias-label-primary)",
			fontWeight: 600,
			display: "-webkit-box",
			WebkitLineClamp: 2,
			WebkitBoxOrient: "vertical",
			overflow: "hidden",
			fontSize: 13,
			lineHeight: "18px"
		};
		/**
		* Struck-through text for a retired row. Colour drops to tertiary because a
		* dead entry must not compete with a live one for the eye.
		*/
		const STRIKE_STYLE = {
			textDecoration: "line-through",
			color: "var(--dsw-alias-label-tertiary)"
		};
		const SCENARIO_STYLE = {
			margin: 0,
			minWidth: 0,
			overflowWrap: "anywhere",
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 10,
			lineHeight: "14px"
		};
		const META_STYLE$1 = {
			flexShrink: 0,
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 11,
			lineHeight: "18px",
			whiteSpace: "nowrap"
		};
		const FOOTER_STYLE = {
			padding: "6px 12px 10px",
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 12
		};
		const EMPTY_STYLE$1 = {
			margin: "0 auto",
			padding: 24,
			maxWidth: 460,
			textAlign: "center",
			color: "var(--dsw-alias-label-tertiary)",
			lineHeight: 1.7,
			fontSize: 12
		};
		const STRIP_STYLE = {
			display: "flex",
			flexWrap: "wrap",
			gap: 4,
			marginTop: 4
		};
		const SCORE_BUTTON_STYLE = {
			minWidth: 24,
			padding: "0 5px",
			height: 20,
			fontSize: 11,
			lineHeight: "18px",
			color: "var(--dsw-alias-label-secondary)",
			background: "none",
			border: "1px solid var(--dsw-alias-border-secondary)",
			borderRadius: 4,
			cursor: "pointer"
		};
		/** The chosen mark: same box, filled so it survives a re-render without colour literals. */
		const SCORE_ACTIVE_STYLE = {
			...SCORE_BUTTON_STYLE,
			border: "1px solid var(--dsw-alias-label-secondary)",
			color: "var(--dsw-alias-label-primary)"
		};
		/** `-1` reads as an action, not a score: text instead of a number. */
		const OBSOLETE_BUTTON_STYLE = {
			...SCORE_BUTTON_STYLE,
			minWidth: 0,
			whiteSpace: "nowrap"
		};
		const OBSOLETE_ARMED_STYLE = {
			...OBSOLETE_BUTTON_STYLE,
			border: "1px solid var(--dsw-alias-border-color-danger)",
			color: "var(--dsw-alias-label-primary)",
			fontWeight: 600
		};
		const MARK_STYLE = {
			marginTop: 2,
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 11,
			lineHeight: "15px"
		};
		const ERROR_STYLE = {
			marginTop: 2,
			color: "var(--dsw-alias-label-secondary)",
			fontSize: 11,
			lineHeight: "15px",
			overflowWrap: "anywhere"
		};
		/**
		* The rating strip of one selected row: `-1` (two-step) plus `0..5`.
		*
		* Exported for tests — the section itself only mounts it for the selected row,
		* and a static render never has one selected.
		*
		* **Every click here must stop propagating.** The strip lives INSIDE the row,
		* and the row's own `onClick` toggles the selection — so an un-stopped click
		* deselects the row, this strip unmounts mid-gesture, and the `-1` button's
		* armed "确认退场？" state is rendered on a node that is already gone. That is
		* the whole "按了没反应、也没有删除线" report: the request was never sent, the
		* confirmation was never shown, the control simply vanished on the first press.
		* @param props - labels, current mark, and the click handlers.
		*/
		function RatingStrip(props) {
			const { current, pending, armed } = props;
			const swallow = (e) => {
				e.stopPropagation();
			};
			return (0, react.createElement)("div", {
				style: STRIP_STYLE,
				onClick: swallow,
				"data-dsh-brief-sidebar": "recall-rating-strip"
			}, (0, react.createElement)("button", {
				type: "button",
				style: armed ? OBSOLETE_ARMED_STYLE : OBSOLETE_BUTTON_STYLE,
				disabled: pending,
				title: armed ? props.confirmLabel : props.whyLabel,
				onClick: (e) => {
					e.stopPropagation();
					props.onScore(-1);
				}
			}, armed ? props.confirmLabel : props.obsoleteLabel), ...FEEDBACK_SCORES.filter((s) => s >= 0).map((score) => (0, react.createElement)("button", {
				key: score,
				type: "button",
				style: current === score ? SCORE_ACTIVE_STYLE : SCORE_BUTTON_STYLE,
				disabled: pending,
				"aria-pressed": current === score,
				onClick: (e) => {
					e.stopPropagation();
					props.onScore(score);
				}
			}, String(score))), props.recordId !== void 0 && (0, react.createElement)(MemoryViewMenu, {
				t: props.t,
				recordId: props.recordId,
				label: props.t("recall.viewDetail"),
				compact: true
			}));
		}
		/**
		* One recalled memory: type pill, first two lines of the body, its own
		* priority, and — once selected and still alive — the rating strip. Hovering
		* opens the bubble with the whole text; a retired row is struck through and
		* cannot be selected (there is nothing left to mark on a record prime-memory
		* has already retired).
		*/
		function RecallRow(props) {
			const { item, selected, stale, wasSuperseded, mark, error, t } = props;
			const scenario = item.scenario === void 0 ? void 0 : item.scenario.join(" · ");
			const markText = mark === void 0 ? void 0 : mark === -1 ? t("recall.obsoleted") : expandCount(t("recall.rated"), mark);
			const staleText = stale && mark !== -1 ? t("recall.obsoleted") : void 0;
			const selectable = props.rating && !stale;
			const titleStyle = stale ? {
				...TITLE_STYLE$1,
				...STRIKE_STYLE
			} : TITLE_STYLE$1;
			return (0, react.createElement)("li", {
				style: selected && props.rating ? ROW_SELECTED_STYLE : ROW_STYLE$3,
				onClick: selectable ? props.onSelect : void 0,
				onMouseEnter: (e) => {
					const el = e.currentTarget;
					if (el instanceof HTMLElement) props.onEnter(el);
				},
				onMouseLeave: () => {
					props.onLeave();
				}
			}, (0, react.createElement)("span", { style: TYPE_STYLE }, item.type), (0, react.createElement)("div", { style: {
				minWidth: 0,
				flex: "1 1 auto",
				display: "flex",
				flexDirection: "column",
				gap: 2
			} }, (0, react.createElement)("span", { style: titleStyle }, item.title), scenario !== void 0 && (0, react.createElement)("p", { style: stale ? {
				...SCENARIO_STYLE,
				...STRIKE_STYLE
			} : SCENARIO_STYLE }, scenario), staleText !== void 0 && (0, react.createElement)("span", { style: MARK_STYLE }, staleText), wasSuperseded && (0, react.createElement)("span", {
				style: TYPE_STYLE,
				"data-dsh-brief-sidebar": "recall-superseded-tag"
			}, t("recall.supersededTag")), markText !== void 0 && (0, react.createElement)("span", { style: MARK_STYLE }, markText), error !== void 0 && (0, react.createElement)("span", { style: ERROR_STYLE }, `${t("recall.failed")}${error}`), selected && !stale && props.rating && (0, react.createElement)(RatingStrip, {
				current: mark,
				pending: props.pending,
				armed: props.armed,
				obsoleteLabel: t("recall.obsolete"),
				confirmLabel: t("recall.obsoleteConfirm"),
				whyLabel: t("recall.obsoleteWhy"),
				recordId: item.id,
				t,
				onScore: props.onScore
			})), (0, react.createElement)("span", { style: META_STYLE$1 }, `P${item.priority}`));
		}
		/** How long the `-1` button stays armed before reverting to its plain label. */
		const ARM_WINDOW_MS = 5e3;
		/** Delay before a hover opens its bubble (ms) — swiping past rows must not paint. */
		const HOVER_DELAY_MS = 150;
		/**
		* The session-recall section. All hooks run unconditionally (a conditional hook
		* order would break the moment the switch flips); the gates only decide whether
		* the resolved view paints and whether rows are clickable.
		* @param props - translation, client context, session scope, transport.
		*/
		function MemoryRecallSection(props) {
			const { t, ctx, scope } = props;
			const [selectedId, setSelectedId] = (0, react.useState)(void 0);
			const [marks, setMarks] = (0, react.useState)({});
			const [staleIds, setStaleIds] = (0, react.useState)([]);
			const [hover, setHover] = (0, react.useState)(void 0);
			const pendingHover = (0, react.useRef)(null);
			const [pendingId, setPendingId] = (0, react.useState)(void 0);
			const [errors, setErrors] = (0, react.useState)({});
			const [armed, setArmed] = (0, react.useState)(false);
			const [writeAbsent, setWriteAbsent] = (0, react.useState)(false);
			const [historyOpen, setHistoryOpen] = (0, react.useState)(false);
			const show = useConfigFlag(ctx, resolveShowMemoryRecall);
			const view = readRecall$1(useProjectionValue(ctx, scope?.sessionId, MEMORY_RECALL_KEY));
			const sessionId = scope?.sessionId ?? "";
			const rating = writeAbsent === false && sessionId.length > 0;
			const rate = (0, react.useCallback)((id, score) => {
				if (score === -1 && armed === false) {
					setArmed(true);
					setTimeout(() => {
						setArmed(false);
					}, ARM_WINDOW_MS);
					return;
				}
				if (pendingId !== void 0) return;
				setArmed(false);
				setPendingId(id);
				sendRecallFeedback(props.fetchImpl ?? (typeof fetch === "function" ? fetch : void 0), {
					sessionId,
					id,
					score
				}).then((outcome) => {
					setPendingId(void 0);
					if (outcome.status === "sent") {
						setMarks((current) => ({
							...current,
							[id]: score
						}));
						setErrors((current) => {
							const next = { ...current };
							delete next[id];
							return next;
						});
						if (score === -1) setStaleIds((current) => current.includes(id) ? current : [...current, id]);
						setHover(void 0);
						if (score !== -1) setSelectedId(void 0);
					} else if (outcome.status === "absent") {
						setWriteAbsent(true);
						setSelectedId(void 0);
					} else setErrors((current) => ({
						...current,
						[id]: outcome.reason
					}));
				});
			}, [
				armed,
				pendingId,
				props.fetchImpl,
				sessionId
			]);
			const onSelect = (0, react.useCallback)((id) => {
				setArmed(false);
				setSelectedId((current) => current === id ? void 0 : id);
			}, []);
			const onEnter = (0, react.useCallback)((id, el) => {
				if (pendingHover.current !== null) clearTimeout(pendingHover.current);
				const rect = el.getBoundingClientRect();
				pendingHover.current = setTimeout(() => {
					pendingHover.current = null;
					setHover({
						id,
						top: rect.top,
						left: rect.left,
						right: rect.right
					});
				}, HOVER_DELAY_MS);
			}, []);
			const onLeave = (0, react.useCallback)(() => {
				if (pendingHover.current !== null) {
					clearTimeout(pendingHover.current);
					pendingHover.current = null;
				}
				setHover(void 0);
			}, []);
			(0, react.useEffect)(() => () => {
				if (pendingHover.current !== null) clearTimeout(pendingHover.current);
			}, []);
			if (show === false) return null;
			if (view === void 0) return null;
			const isStale = (item) => item.retired === true || staleIds.includes(item.id);
			const rows = view.items.filter((item) => item.superseded !== true || item.retired === true);
			const historyRows = view.items.filter((item) => item.superseded === true && item.retired !== true);
			const hidden = historyRows.length;
			if (rows.length === 0) return (0, react.createElement)("div", {
				style: SECTION_STYLE$3,
				"data-dsh-brief-sidebar": "memory-recall-section"
			}, (0, react.createElement)("div", { style: HEADER_STYLE$4 }, t("section.memoryRecall")), (0, react.createElement)("div", {
				style: EMPTY_STYLE$1,
				...hidden > 0 ? { "data-dsh-brief-sidebar": "recall-superseded-note" } : {}
			}, hidden > 0 ? expandCount(t("recall.supersededHidden"), hidden) : t("recall.empty")), historyRows.length > 0 && (0, react.createElement)(FoldToggle, {
				label: expandCount(t("recall.historyGroup"), historyRows.length),
				open: historyOpen,
				marker: "recall-history-toggle",
				onToggle: () => {
					setHistoryOpen((current) => !current);
				}
			}), historyOpen && (0, react.createElement)("ul", { style: LIST_STYLE$1 }, historyRows.map((item) => (0, react.createElement)(RecallRow, {
				key: item.id,
				item,
				selected: false,
				stale: isStale(item),
				wasSuperseded: true,
				pending: false,
				armed: false,
				mark: void 0,
				error: void 0,
				rating: false,
				t,
				onSelect: () => {},
				onScore: () => {},
				onEnter: () => {},
				onLeave: () => {}
			}))));
			return (0, react.createElement)("div", {
				style: SECTION_STYLE$3,
				"data-dsh-brief-sidebar": "memory-recall-section"
			}, (0, react.createElement)("div", { style: HEADER_STYLE$4 }, t("section.memoryRecall")), rating && (0, react.createElement)("div", { style: HINT_STYLE$1 }, `${t("recall.rateHint")}${t("recall.strikeHint")}`), rows.length > 0 && (0, react.createElement)(GroupHeader, {
				text: expandCount(t("recall.activeGroup"), rows.length),
				marker: "recall-active-group"
			}), (0, react.createElement)("ul", { style: LIST_STYLE$1 }, rows.map((item) => (0, react.createElement)(RecallRow, {
				key: item.id,
				item,
				selected: selectedId === item.id,
				stale: isStale(item),
				wasSuperseded: item.superseded === true,
				pending: pendingId === item.id,
				armed: armed && selectedId === item.id,
				mark: marks[item.id] ?? item.rating,
				error: errors[item.id],
				rating,
				t,
				onSelect: () => {
					onSelect(item.id);
				},
				onScore: (score) => {
					rate(item.id, score);
				},
				onEnter: (el) => {
					onEnter(item.id, el);
				},
				onLeave
			}))), historyRows.length > 0 && (0, react.createElement)(FoldToggle, {
				label: expandCount(t("recall.historyGroup"), historyRows.length),
				open: historyOpen,
				marker: "recall-history-toggle",
				onToggle: () => {
					setHistoryOpen((current) => !current);
				}
			}), historyOpen && (0, react.createElement)("ul", { style: LIST_STYLE$1 }, historyRows.map((item) => (0, react.createElement)(RecallRow, {
				key: item.id,
				item,
				selected: false,
				stale: isStale(item),
				wasSuperseded: true,
				pending: false,
				armed: false,
				mark: void 0,
				error: void 0,
				rating: false,
				t,
				onSelect: () => {},
				onScore: () => {},
				onEnter: () => {},
				onLeave: () => {}
			}))), (0, react.createElement)("div", { style: FOOTER_STYLE }, expandCount(t("recall.count"), view.count), hidden > 0 && (0, react.createElement)("div", { "data-dsh-brief-sidebar": "recall-superseded-note" }, expandCount(t("recall.supersededHidden"), hidden))), hover !== void 0 && typeof window !== "undefined" && (() => {
				const item = view.items.find((i) => i.id === hover.id);
				if (item === void 0) return null;
				return (0, react.createElement)(RecallBubble, {
					item,
					pos: bubblePos(hover, window.innerWidth, window.innerHeight),
					t
				});
			})());
		}
		//#endregion
		//#region src/client/summary/MemorySlotsSection.tsx
		/**
		* The memory-slots section: the `memorySlots` projection drawn as the third
		* part of the summary tab (fixed last: 进展 → 产物 → 记忆).
		*
		* TWO gates, both fail-open to "hidden", so a host without dsh-prime-memory
		* paints nothing here:
		*
		* 1. **The switch.** This plugin's entry config (`configForms` → entry
		*    `dsh-brief-sidebar`, field `showMemorySlots`, default OFF — the pinned
		*    list moved out of the summary pane's way in favour of the session-recall
		*    section). When the config face cannot answer (service absent, scope not
		*    ready, field unset) the default applies — see `scope-face.ts`.
		* 2. **The capability.** The `memorySlots` projection must exist for the
		*    session; `undefined` hides the section entirely, exactly like the
		*    optional deliverables section.
		*
		* Colours come from `--dsw-alias-*` tokens only (skin contract, enforced by
		* `tests/purity.spec.ts`).
		*/
		const SECTION_STYLE$2 = {
			flexShrink: 0,
			borderBottom: "1px solid var(--dsw-alias-border-secondary)"
		};
		const HEADER_STYLE$3 = {
			padding: "10px 12px 0",
			color: "var(--dsw-alias-label-secondary)",
			fontSize: 12,
			fontWeight: 600
		};
		const LIST_STYLE = {
			listStyle: "none",
			margin: 0,
			padding: "6px 0",
			display: "flex",
			flexDirection: "column"
		};
		const ROW_STYLE$2 = {
			display: "flex",
			alignItems: "flex-start",
			gap: 8,
			padding: "6px 12px"
		};
		const TITLE_STYLE = {
			minWidth: 0,
			overflowWrap: "anywhere",
			color: "var(--dsw-alias-label-secondary)"
		};
		const META_STYLE = {
			flexShrink: 0,
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 11,
			lineHeight: "18px",
			whiteSpace: "nowrap"
		};
		/** The kind pill: same form as the codeplan pill, tertiary emphasis. */
		const KIND_STYLE = {
			flexShrink: 0,
			color: "var(--dsw-alias-label-tertiary)",
			border: "1px solid var(--dsw-alias-label-tertiary)",
			borderRadius: 999,
			padding: "0 6px",
			fontSize: 11,
			lineHeight: "16px",
			whiteSpace: "nowrap"
		};
		/** The status pill: filled tint for an open slot, plain text otherwise. */
		const STATUS_OPEN_STYLE = {
			flexShrink: 0,
			color: "var(--dsw-alias-label-primary)",
			border: "1px solid var(--dsw-alias-label-secondary)",
			borderRadius: 999,
			padding: "0 6px",
			fontSize: 11,
			lineHeight: "16px",
			whiteSpace: "nowrap"
		};
		const STATUS_SETTLED_STYLE = {
			...STATUS_OPEN_STYLE,
			color: "var(--dsw-alias-label-tertiary)",
			border: "1px solid var(--dsw-alias-label-tertiary)"
		};
		const BODY_STYLE$2 = {
			margin: 0,
			minWidth: 0,
			overflowWrap: "anywhere",
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 12,
			lineHeight: "18px"
		};
		const REFS_STYLE = {
			...BODY_STYLE$2,
			fontSize: 11
		};
		const TOTAL_STYLE = {
			padding: "6px 12px 10px",
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 12
		};
		const EMPTY_STYLE = {
			margin: "0 auto",
			padding: 24,
			maxWidth: 460,
			textAlign: "center",
			color: "var(--dsw-alias-label-tertiary)",
			lineHeight: 1.7,
			fontSize: 12
		};
		/** Locale key per known slot status; unknown statuses fall back to the raw wire value. */
		const STATUS_KEY = {
			open: "slots.status.open",
			done: "slots.status.done",
			dropped: "slots.status.dropped",
			expired: "slots.status.expired"
		};
		/** The “查看” button beside a mem_* refView. */
		const VIEW_BTN_STYLE$1 = {
			display: "inline-block",
			marginLeft: 6,
			padding: "0 4px",
			fontSize: 10,
			lineHeight: "14px",
			color: "var(--dsw-alias-label-secondary)",
			border: "1px solid var(--dsw-alias-border-secondary)",
			borderRadius: 3,
			cursor: "pointer",
			background: "none",
			verticalAlign: "middle"
		};
		/**
		* One slot row: kind pill, title (full body rides the tooltip), status pill,
		* priority; body line underneath when the wire view carries it; refs as
		* resolved 名称简述 (record_id → title) with a 「查看」 button for mem_* refs.
		*/
		function SlotRow(props) {
			const { slot, t, onViewMemory } = props;
			const statusLabel = STATUS_KEY[slot.status] === void 0 ? slot.status : t(STATUS_KEY[slot.status]);
			const title = slot.body === void 0 ? slot.title : `${slot.title} — ${slot.body}`;
			const refsLine = slot.refViews !== void 0 ? slot.refViews.map((view) => view.title).join(" · ") : slot.refs !== void 0 ? slot.refs.join(" · ") : void 0;
			return (0, react.createElement)("li", { style: ROW_STYLE$2 }, (0, react.createElement)("span", { style: KIND_STYLE }, slot.kind), (0, react.createElement)("div", { style: {
				minWidth: 0,
				flex: "1 1 auto",
				display: "flex",
				flexDirection: "column",
				gap: 2
			} }, (0, react.createElement)("span", {
				style: TITLE_STYLE,
				title
			}, slot.title), slot.body !== void 0 && (0, react.createElement)("p", { style: BODY_STYLE$2 }, truncateBody(slot.body)), refsLine !== void 0 && (0, react.createElement)("p", {
				style: REFS_STYLE,
				title: slot.refs !== void 0 ? slot.refs.join("\n") : void 0
			}, ...slot.refViews !== void 0 ? slot.refViews.flatMap((view) => {
				const nodes = [view.title];
				if (view.ref.startsWith("mem_") && onViewMemory !== void 0) nodes.push((0, react.createElement)("button", {
					key: `view-${view.ref}`,
					type: "button",
					style: VIEW_BTN_STYLE$1,
					onClick: (e) => {
						e.stopPropagation();
						onViewMemory(view.ref);
					}
				}, t("slots.viewMemory")));
				return nodes;
			}).flatMap((node, i) => i === 0 ? [node] : [" · ", node]) : [refsLine])), (0, react.createElement)("span", { style: META_STYLE }, `P${slot.priority}`), (0, react.createElement)("span", { style: slot.status === "open" ? STATUS_OPEN_STYLE : STATUS_SETTLED_STYLE }, statusLabel));
		}
		/**
		* Subscribe to this plugin's entry config and resolve the slots switch.
		* Plumbing lives in `use-config-flag`; the default (off) lives in the resolver.
		*
		* @param ctx - the client root context handed to the tab body.
		* @returns whether the memory-slots section may render at all.
		*/
		function useShowMemorySlots(ctx) {
			return useConfigFlag(ctx, resolveShowMemorySlots);
		}
		/**
		* The memory-slots section. Both hooks run unconditionally (a conditional
		* hook order would break the moment the switch flips); the switch only
		* decides whether the resolved view paints.
		* @param props - translation, client context, session scope.
		*/
		function MemorySlotsSection(props) {
			const { t, ctx, scope } = props;
			const show = useShowMemorySlots(ctx);
			const view = readSlots(useProjectionValue(ctx, scope?.sessionId, MEMORY_SLOTS_KEY));
			const onViewMemory = (0, react.useCallback)((ref) => {
				openMemoryTab(ref);
			}, []);
			if (show === false) return null;
			if (view === void 0) return null;
			if (view.slots.length === 0) return (0, react.createElement)("div", {
				style: SECTION_STYLE$2,
				"data-dsh-brief-sidebar": "memory-slots-section"
			}, (0, react.createElement)("div", { style: HEADER_STYLE$3 }, t("section.memorySlots")), (0, react.createElement)("div", { style: EMPTY_STYLE }, (0, react.createElement)("div", { style: {
				marginBottom: 6,
				color: "var(--dsw-alias-label-secondary)"
			} }, t("slots.empty")), (0, react.createElement)("div", null, t("slots.emptyHint"))));
			return (0, react.createElement)("div", {
				style: SECTION_STYLE$2,
				"data-dsh-brief-sidebar": "memory-slots-section"
			}, (0, react.createElement)("div", { style: HEADER_STYLE$3 }, t("section.memorySlots")), (0, react.createElement)("ul", { style: LIST_STYLE }, view.slots.map((slot) => (0, react.createElement)(SlotRow, {
				key: slot.id,
				slot,
				t,
				onViewMemory
			}))), (0, react.createElement)("div", { style: TOTAL_STYLE }, expandCount(t("slots.openCount"), view.openCount)));
		}
		//#endregion
		//#region src/client/spirit-echo.ts
		/**
		* The `spiritEcho` projection — reading it.
		*
		* Registered by `dsh-spirit` (key `spiritEcho`). Since spirit 0.8.3 the wire view is
		* `{token, total, segments, lastStep?}` and its source is spirit's `echo_recall` table,
		* so what rides this face is **this session's recalled echo passages** — and they
		* survive a restart (that is the whole point of moving off the in-process buffer).
		*
		* Two outcomes stay apart, mirroring the memory-slots reader:
		* - `undefined` — capability ABSENT (spirit not composed, or a shape drift bad enough
		*   that rendering it would lie);
		* - a view — `segments: []` IS the empty state (a fresh session simply has no recall yet).
		*
		* Malformed rows are dropped rather than thrown on: this is a trusted-Host value
		* rendered defensively. The excerpt is already capped by spirit (≤240 chars).
		*/
		/** The projection key `dsh-spirit` registers (its canonical constant). */
		const SPIRIT_ECHO_KEY = "spiritEcho";
		/**
		* Narrow a raw projection value into an echo view.
		*
		* @param value - the raw `unknown` snapshot of the `spiritEcho` face.
		* @returns the validated view, or `undefined` when the capability is absent.
		*/
		function readSpiritEcho(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			if (!isCounter(raw["token"]) || !isCounter(raw["total"])) return void 0;
			if (!Array.isArray(raw["segments"])) return void 0;
			const segments = [];
			for (const entry of raw["segments"]) {
				const segment = readSegment(entry);
				if (segment !== void 0) segments.push(segment);
			}
			const step = readStep(raw["lastStep"]);
			const steps = [];
			if (Array.isArray(raw["steps"])) for (const entry of raw["steps"]) {
				const row = readStep(entry);
				if (row !== void 0) steps.push(row);
			}
			const records = [];
			for (const source of [raw["records"], raw["refs"]]) {
				if (!Array.isArray(source)) continue;
				for (const entry of source) {
					const row = readRecord(entry);
					if (row !== void 0 && !records.some((item) => item.echoId === row.echoId && item.sessionId === row.sessionId)) records.push(row);
				}
			}
			const recall = readRecall(raw["recall"]);
			const tone = readTone(raw["tone"]);
			return {
				token: raw["token"],
				total: raw["total"],
				segments,
				steps,
				...step === void 0 ? {} : { lastStep: step },
				...records.length === 0 ? {} : {
					records,
					refs: records
				},
				...recall === void 0 ? {} : { recall },
				...tone === void 0 ? {} : { tone }
			};
		}
		/** Whether a value is a non-negative safe integer (the view's counter shape). */
		function isCounter(value) {
			return typeof value === "number" && Number.isSafeInteger(value) && value >= 0;
		}
		/** Narrow one record; `undefined` = malformed, dropped (old frames lack it). */
		function readRecord(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			const echoId = typeof raw["echoId"] === "string" && raw["echoId"] !== "" ? raw["echoId"] : typeof raw["refId"] === "string" ? raw["refId"] : "";
			if (echoId === "") return void 0;
			if (typeof raw["kind"] !== "string" || raw["kind"] === "") return void 0;
			if (typeof raw["memId"] !== "string" || raw["memId"] === "") return void 0;
			if (!isCounter(raw["times"]) || !isCounter(raw["firstTs"]) || !isCounter(raw["lastTs"])) return void 0;
			const recordTs = isCounter(raw["recordTs"]) ? raw["recordTs"] : raw["firstTs"];
			const lastRecallId = typeof raw["lastRecallId"] === "string" ? raw["lastRecallId"] : typeof raw["lastEchoStepId"] === "string" ? raw["lastEchoStepId"] : "";
			return {
				echoId,
				sessionId: typeof raw["sessionId"] === "string" ? raw["sessionId"] : "",
				kind: raw["kind"],
				memId: raw["memId"],
				title: typeof raw["title"] === "string" ? raw["title"] : "",
				times: raw["times"],
				recordTs,
				firstTs: raw["firstTs"],
				lastTs: raw["lastTs"],
				lastRecallId
			};
		}
		/** Narrow the optional recall event row. */
		function readRecall(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			if (typeof raw["recallId"] !== "string" || raw["recallId"] === "") return void 0;
			if (!isCounter(raw["at"])) return void 0;
			return {
				recallId: raw["recallId"],
				at: raw["at"],
				flashback: raw["flashback"] === true
			};
		}
		/** Narrow the optional tone row (special format; absent on old frames). */
		function readTone(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			if (!isCounter(raw["at"])) return void 0;
			const state = typeof raw["state"] === "string" && raw["state"] !== "" ? raw["state"] : void 0;
			const opening = typeof raw["opening"] === "string" && raw["opening"] !== "" ? raw["opening"] : void 0;
			if (state === void 0 && opening === void 0) return void 0;
			return {
				at: raw["at"],
				...state === void 0 ? {} : { state },
				...opening === void 0 ? {} : { opening }
			};
		}
		/** Narrow one recalled passage; `undefined` = malformed, dropped. */
		function readSegment(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			if (typeof raw["excerpt"] !== "string" || raw["excerpt"] === "") return void 0;
			if (!isCounter(raw["firstTs"]) || !isCounter(raw["lastTs"]) || !isCounter(raw["times"])) return void 0;
			return {
				excerpt: raw["excerpt"],
				firstTs: raw["firstTs"],
				lastTs: raw["lastTs"],
				times: raw["times"]
			};
		}
		/** Narrow the optional last-step row. */
		function readStep(value) {
			if (value === null || typeof value !== "object" || Array.isArray(value)) return void 0;
			const raw = value;
			if (!isCounter(raw["at"])) return void 0;
			if (raw["kind"] !== "injected" && raw["kind"] !== "skipped") return void 0;
			if (typeof raw["reason"] !== "string") return void 0;
			const id = typeof raw["id"] === "string" && raw["id"] !== "" ? raw["id"] : `echo-${raw["at"]}`;
			const refs = [];
			if (Array.isArray(raw["refs"])) for (const entry of raw["refs"]) {
				if (entry === null || typeof entry !== "object" || Array.isArray(entry)) continue;
				const ref = entry;
				if (typeof ref["kind"] !== "string" || ref["kind"] === "") continue;
				if (typeof ref["id"] !== "string" || ref["id"] === "") continue;
				refs.push({
					kind: ref["kind"],
					id: ref["id"],
					label: typeof ref["label"] === "string" ? ref["label"] : ""
				});
			}
			return {
				id,
				at: raw["at"],
				kind: raw["kind"],
				reason: raw["reason"],
				preview: typeof raw["preview"] === "string" ? raw["preview"] : "",
				...typeof raw["title"] === "string" && raw["title"] !== "" ? { title: raw["title"] } : {},
				...refs.length === 0 ? {} : { refs }
			};
		}
		//#endregion
		//#region src/client/spirit-open.ts
		/**
		* Opening the spirit echo page (cross-bundle deep link).
		*
		* `dsh-spirit` owns the Memory Sea panel; this plugin must not import it and
		* must not call `layout.selectPanel` itself — that call THROWS when the main
		* key is not registered (host contract). So the request rides one cancelable
		* `CustomEvent` and the owner answers synchronously: it writes `detail.ack`
		* and calls `preventDefault()` on success.
		*
		* Absence is a normal outcome: no listener → `ack` missing and the event not
		* prevented → `{ok:false, reason:'absent'}` and the caller shows fallback copy.
		*/
		/** The event `dsh-spirit` listens for (`client/src/entry.ts`, same literal). */
		const SPIRIT_OPEN_EVENT = "dsh-spirit:open-sea";
		/**
		* Ask spirit to reveal one of its echo views.
		*
		* @param target - `echo` (default, the recalled-passage list) or `graph` (the star map).
		* @returns `{ok:true}` when the owner opened the panel; otherwise the owner's
		*   reason, or `absent` when nothing listened.
		*/
		function openSpiritEcho(target = "echo") {
			if (typeof window === "undefined") return {
				ok: false,
				reason: "absent"
			};
			const detail = { target };
			const event = new CustomEvent(SPIRIT_OPEN_EVENT, {
				detail,
				cancelable: true
			});
			window.dispatchEvent(event);
			if (detail.ack !== void 0) return detail.ack;
			return event.defaultPrevented ? { ok: true } : {
				ok: false,
				reason: "absent"
			};
		}
		//#endregion
		//#region src/client/summary/EchoViewMenu.tsx
		/**
		* The 「查看 ▾」 control for one echo row (and the echo section header).
		*
		* Rows used to be a single button straight into the original-card viewer. That
		* answered "what did the card say", but not "where does this live in spirit":
		* the 条目 list and the star map are two different pages there, and the footer
		* links sit far below a long row list. So each row gets the same popover the
		* memory rows already have (速览 / 条目 / 2D·3D), with echo's three targets:
		*
		* - 原文 → this plugin's own viewer tab (`dsh-md-echo-viewer:echo`);
		* - 条目 → spirit 翻阅 → 回响 (`dsh-spirit:open-sea` target=`echo`);
		* - 星图 → spirit 星海星图 (`dsh-spirit:open-sea` target=`graph`).
		*
		* The owner answers synchronously, so a failure lands as readable copy on the
		* trigger's tooltip instead of a dead click.
		*
		* Colours come from `--dsw-alias-*` tokens only (skin contract).
		*/
		/** Menu entries, in reading order. */
		const ENTRIES = [
			{
				mode: "original",
				key: "echo.openOriginal"
			},
			{
				mode: "entry",
				key: "echo.goto"
			},
			{
				mode: "graph",
				key: "echo.gotoGraph"
			}
		];
		const TRIGGER_STYLE = {
			padding: "1px 8px",
			border: "1px solid var(--dsw-alias-border-secondary)",
			borderRadius: 4,
			background: "none",
			font: "inherit",
			fontSize: 11,
			lineHeight: "18px",
			color: "var(--dsw-alias-label-secondary)",
			cursor: "pointer",
			whiteSpace: "nowrap"
		};
		const ITEM_STYLE = {
			padding: "1px 8px",
			border: "1px solid var(--dsw-alias-label-tertiary)",
			borderRadius: 999,
			background: "none",
			font: "inherit",
			fontSize: 11,
			lineHeight: "18px",
			color: "var(--dsw-alias-label-primary)",
			cursor: "pointer",
			whiteSpace: "nowrap"
		};
		/**
		* Anchored INSIDE the row wrapper (absolute), not fixed-to-viewport.
		*
		* 实测：主栏带缩放的皮肤下，用按钮的 viewport 坐标去摆 fixed 弹层会落到视口外
		* （量到 trigger(1613,926) 而弹层在 (1692,1730)）。不量坐标就没有这类错位——弹层
		* 跟着行走，唯一代价是贴到面板边缘时可能被裁一点，滚一下就能看全。
		*/
		const POPOVER_STYLE = {
			position: "absolute",
			top: "calc(100% + 4px)",
			right: 0,
			zIndex: 1100,
			display: "flex",
			alignItems: "center",
			gap: 4,
			padding: "6px 8px",
			background: "var(--dsw-alias-bg-layer-1)",
			border: "1px solid var(--dsw-alias-border-secondary)",
			borderRadius: 8
		};
		const WRAP_STYLE = {
			position: "relative",
			display: "flex",
			alignItems: "center",
			gap: 4,
			minWidth: 0
		};
		/**
		* The echo row menu. All hooks run before any conditional rendering.
		* @param props - translation, session scope, row id.
		*/
		function EchoViewMenu(props) {
			const { t, sessionId, echoId, label } = props;
			const [open, setOpen] = (0, react.useState)(false);
			const [fail, setFail] = (0, react.useState)(void 0);
			const rootRef = (0, react.useRef)(null);
			const triggerRef = (0, react.useRef)(null);
			(0, react.useEffect)(() => {
				if (!open) return;
				const onDocDown = (event) => {
					const root = rootRef.current;
					if (root !== null && event.target instanceof Node && root.contains(event.target)) return;
					setOpen(false);
				};
				document.addEventListener("mousedown", onDocDown);
				return () => {
					document.removeEventListener("mousedown", onDocDown);
				};
			}, [open]);
			const pick = (0, react.useCallback)((mode) => {
				setOpen(false);
				if (mode === "original") {
					openEchoTab(sessionId ?? "", echoId ?? "");
					setFail(void 0);
					return;
				}
				const result = openSpiritEcho(mode === "entry" ? "echo" : "graph");
				setFail(result.ok ? void 0 : {
					reason: result.reason ?? "absent",
					detail: result.detail
				});
			}, [echoId, sessionId]);
			const onKeyDown = (0, react.useCallback)((event) => {
				if (event.key !== "Escape") return;
				setOpen(false);
			}, []);
			/** Open/close. The chips hang off the trigger's own box, so no coordinates are measured. */
			const toggle = (0, react.useCallback)((event) => {
				event.stopPropagation();
				setFail(void 0);
				setOpen((value) => !value);
			}, []);
			return (0, react.createElement)("div", {
				ref: rootRef,
				style: WRAP_STYLE,
				onKeyDown,
				"data-dsh-brief-sidebar": echoId === void 0 ? "echo-view-menu" : "echo-view-row-menu"
			}, (0, react.createElement)("button", {
				ref: triggerRef,
				type: "button",
				style: TRIGGER_STYLE,
				"aria-haspopup": "menu",
				"aria-expanded": open,
				...fail === void 0 ? {} : { title: `${t("echo.gotoFail")}（${fail.reason}）${fail.detail ?? ""}` },
				onClick: toggle
			}, `${label ?? t("echo.viewMenu")} ▾`), open && (0, react.createElement)("div", {
				role: "menu",
				style: {
					...POPOVER_STYLE,
					maxWidth: "calc(100vw - 16px)"
				},
				"aria-label": t("echo.viewMenu")
			}, ...ENTRIES.map((entry) => (0, react.createElement)("button", {
				key: entry.mode,
				type: "button",
				role: "menuitem",
				style: ITEM_STYLE,
				"data-dsh-brief-sidebar": `echo-view-${entry.mode}`,
				onClick: (e) => {
					e.stopPropagation();
					pick(entry.mode);
				}
			}, t(entry.key)))));
		}
		//#endregion
		//#region src/client/summary/SpiritEchoSection.tsx
		/**
		* The spirit-echo tab: which echo passages dsh-spirit recalled **in this session**,
		* drawn from the `spiritEcho` projection (v0.8.3: spirit's durable `echo_recall`).
		*
		* Contract mirrors the memory sections:
		* - capability absent (`spiritEcho` unit missing) → render nothing;
		* - `segments: []` → honest empty state (a fresh session has recalled nothing yet);
		* - data → this session's passage count + the latest passage + two pointers:
		*   「星图」 (the star map) and 「条目」 (翻阅 → 回响). Both ride the same deep link.
		*
		* The `lastStep` line answers "why no card this round" and is deliberately kept
		* apart from the passage list: one is an observation, the other is memory.
		*
		* Colours come from `--dsw-alias-*` tokens only (skin contract).
		*/
		const SECTION_STYLE$1 = {
			flexShrink: 0,
			borderBottom: "1px solid var(--dsw-alias-border-secondary)"
		};
		const HEADER_STYLE$2 = {
			padding: "10px 12px 0",
			color: "var(--dsw-alias-label-secondary)",
			fontSize: 12,
			fontWeight: 600
		};
		const BODY_STYLE$1 = {
			padding: "6px 12px 10px",
			display: "flex",
			flexDirection: "column",
			gap: 2,
			fontSize: 12,
			lineHeight: "18px"
		};
		const LINE_STYLE = {
			color: "var(--dsw-alias-label-secondary)",
			overflowWrap: "anywhere"
		};
		const MUTED_STYLE = { color: "var(--dsw-alias-label-tertiary)" };
		const VIEW_BTN_STYLE = {
			alignSelf: "flex-start",
			marginTop: 2,
			padding: 0,
			border: "none",
			background: "none",
			font: "inherit",
			fontSize: 12,
			color: "var(--dsw-alias-label-secondary)",
			cursor: "pointer",
			textDecoration: "underline"
		};
		const FAIL_STYLE = {
			...MUTED_STYLE,
			fontSize: 11
		};
		/** 一行里的两个跳转链接（星图 / 条目）。 */
		const LINK_ROW_STYLE = {
			display: "flex",
			alignItems: "center",
			gap: 12,
			marginTop: 2
		};
		/** 一行：摘要文本按钮（开原文）+ 查看选单（原文 / 条目 / 星图）。 */
		const ROW_STYLE$1 = {
			display: "flex",
			alignItems: "center",
			gap: 4,
			minWidth: 0
		};
		const ROW_TEXT_STYLE$1 = {
			...LINE_STYLE,
			flex: "1 1 auto",
			minWidth: 0,
			padding: 0,
			border: "none",
			background: "none",
			font: "inherit",
			textAlign: "left",
			cursor: "pointer",
			overflow: "hidden",
			textOverflow: "ellipsis",
			whiteSpace: "nowrap"
		};
		/** 最近一段的显示长度：侧栏一行，不让一句回忆把整列顶开。 */
		const LATEST_MAX = 60;
		/**
		* 卡片分段行的词表（与 spirit 的 `ECHO_SEGMENTS` 同口径）。
		* 旧版落档没有清洗过的摘要（<system-reminder> 开头、后面跟免责声明），
		* 侧栏得自己把它剥掉——旧数据不会因为新版本重写。
		*/
		const CARD_MARKERS = [
			"状态：",
			"反馈：",
			"线程：",
			"事务：",
			"刚刚：",
			"想起：",
			"开场："
		];
		/** 把一张卡的摘要剥成一句：从第一个分段行开切，否则只去标签。 */
		function cleanPreview(text) {
			let cut = -1;
			for (const marker of CARD_MARKERS) {
				const at = text.indexOf(marker);
				if (at >= 0 && (cut < 0 || at < cut)) cut = at;
			}
			return (cut > 0 ? text.slice(cut) : text).replaceAll(/<[^>]*>/g, " ").replaceAll(/（角色体验快照[^）]*）/g, " ").replaceAll(/\s+/g, " ").trim();
		}
		/** 展示短号：`echo-` + UUID 去连字符前 12 位（与 spirit 侧同口径）。 */
		function shortEcho(echoId) {
			return `echo-${(echoId.startsWith("echo-") ? echoId.slice(5) : echoId).replaceAll("-", "").slice(0, 12)}`;
		}
		/** 记录时间：`M/D HH:mm`。 */
		function recordTime(ms) {
			const date = new Date(ms);
			const pad = (value) => String(value).padStart(2, "0");
			return `${date.getMonth() + 1}/${date.getDate()} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
		}
		/** 行文字：标题（无则 memId）；编号/时间/次数另起副行（v7：记录持 echo 号）。 */
		function rowLabel(row) {
			const title = (row.title ?? "").trim();
			return shorten(title !== "" ? title : row.memId);
		}
		/** 副行：`echo-xxxx · 11/9 02:46 ×3`。 */
		function rowMeta(row) {
			const times = row.times > 1 ? ` ×${row.times}` : "";
			return `${shortEcho(row.echoId)} · ${recordTime(row.recordTs)}${times}`;
		}
		function shorten(text) {
			const flat = cleanPreview(text);
			return flat.length <= LATEST_MAX ? flat : `${flat.slice(0, LATEST_MAX)}…`;
		}
		/**
		* 跳过的日志压成一句：`门名 ×次数`。逐条列门名对用户没有信息量，
		* 但「这轮为什么没卡」需要能一眼看出来，所以保留汇总而不是全删。
		*/
		function summarizeSkips(rows) {
			if (rows.length === 0) return "";
			const counts = /* @__PURE__ */ new Map();
			for (const row of rows) {
				const key = row.reason === "" ? "?" : row.reason;
				counts.set(key, (counts.get(key) ?? 0) + 1);
			}
			return [...counts.entries()].map(([reason, times]) => times > 1 ? `${reason} ×${times}` : reason).join("、");
		}
		/**
		* The echo section. The hook runs unconditionally so the absent case never
		* changes hook order.
		* @param props - translation, client context, session scope.
		*/
		function SpiritEchoSection(props) {
			const { t, ctx, scope, hideHeader = false } = props;
			const view = readSpiritEcho(useProjectionValue(ctx, scope?.sessionId, SPIRIT_ECHO_KEY));
			const [fail, setFail] = (0, react.useState)(void 0);
			const onOpen = (0, react.useCallback)((target) => {
				const result = openSpiritEcho(target);
				setFail(result.ok ? void 0 : {
					reason: result.reason ?? "absent",
					detail: result.detail
				});
			}, []);
			if (view === void 0) return null;
			const latest = view.segments[0];
			const listed = view.steps.filter((row) => row.kind === "injected" && row.preview !== "");
			const last = view.lastStep;
			const injected = last !== void 0 && last.kind === "injected" && last.preview !== "" && !listed.some((row) => row.id === last.id) ? [last, ...listed] : listed;
			const skips = view.steps.filter((row) => row.kind === "skipped");
			const skipSummary = summarizeSkips(skips);
			const refs = view.records ?? view.refs ?? [];
			const hasAny = injected.length > 0 || latest !== void 0 || refs.length > 0;
			return (0, react.createElement)("div", {
				style: SECTION_STYLE$1,
				"data-dsh-brief-sidebar": "spirit-echo-section",
				title: expandCount(t("echo.totalHint"), view.total)
			}, hideHeader ? null : (0, react.createElement)("div", { style: HEADER_STYLE$2 }, t("section.spiritEcho")), (0, react.createElement)("div", { style: BODY_STYLE$1 }, hasAny ? (0, react.createElement)("div", { style: {
				display: "flex",
				flexDirection: "column",
				gap: 2
			} }, (0, react.createElement)("div", { style: LINE_STYLE }, expandCount(t("echo.stepCount"), refs.length > 0 ? refs.length : injected.length)), ...refs.length > 0 ? refs.slice(0, 3).map((row, index) => (0, react.createElement)("div", {
				key: `${row.sessionId}-${row.echoId}`,
				style: ROW_STYLE$1,
				"data-dsh-brief-sidebar": "spirit-echo-ref"
			}, (0, react.createElement)("button", {
				type: "button",
				style: {
					...ROW_TEXT_STYLE$1,
					...index === 0 ? {} : MUTED_STYLE
				},
				"data-dsh-brief-sidebar": "spirit-echo-ref-title",
				title: `${row.echoId} · ${new Date(row.recordTs).toLocaleString()} · ${t("echo.openOriginal")}`,
				onClick: () => {
					openEchoTab(row.sessionId !== "" ? row.sessionId : scope?.sessionId ?? "", row.lastRecallId);
				}
			}, rowLabel(row)), (0, react.createElement)("div", {
				style: {
					...MUTED_STYLE,
					fontSize: 11
				},
				"data-dsh-brief-sidebar": "spirit-echo-ref-meta",
				title: row.echoId
			}, rowMeta(row)), (0, react.createElement)(EchoViewMenu, {
				t,
				sessionId: row.sessionId !== "" ? row.sessionId : scope?.sessionId ?? "",
				echoId: row.lastRecallId
			}))) : injected.slice(0, 3).map((row, index) => (0, react.createElement)("div", {
				key: `${row.id}-${index}`,
				style: ROW_STYLE$1,
				"data-dsh-brief-sidebar": "spirit-echo-row"
			}, (0, react.createElement)("button", {
				type: "button",
				style: {
					...ROW_TEXT_STYLE$1,
					...index === 0 ? {} : MUTED_STYLE
				},
				"data-dsh-brief-sidebar": "spirit-echo-row-injected",
				title: `${row.id} · ${new Date(row.at).toLocaleString()} · ${t("echo.openOriginal")}`,
				onClick: () => {
					openEchoTab(scope?.sessionId ?? "", row.id);
				}
			}, (row.title ?? "").trim() !== "" ? shorten(row.title ?? "") : shorten(row.preview)), (0, react.createElement)(EchoViewMenu, {
				t,
				sessionId: scope?.sessionId ?? "",
				echoId: row.id
			})))) : (0, react.createElement)("div", { style: MUTED_STYLE }, (0, react.createElement)("div", null, t("echo.empty")), (0, react.createElement)("div", { style: { fontSize: 11 } }, t("echo.emptyHint"))), skipSummary !== "" && (0, react.createElement)("div", {
				style: {
					...MUTED_STYLE,
					fontSize: 11
				},
				"data-dsh-brief-sidebar": "spirit-echo-skips"
			}, expandCount(t("echo.skippedSummary"), skips.length).replace("{reasons}", skipSummary)), (refs.length > 0 || latest !== void 0) && (0, react.createElement)("div", {
				style: {
					...LINE_STYLE,
					...MUTED_STYLE
				},
				"data-dsh-brief-sidebar": "spirit-echo-latest"
			}, refs.length > 0 ? `${t("echo.latest")}${refs[0].title !== "" ? refs[0].title : refs[0].memId} · ${shortEcho(refs[0].echoId)}` : `${t("echo.latest")}${latest === void 0 ? "" : shorten(latest.excerpt)}`), (0, react.createElement)("div", { style: LINK_ROW_STYLE }, (0, react.createElement)("button", {
				type: "button",
				style: VIEW_BTN_STYLE,
				"data-dsh-brief-sidebar": "spirit-echo-goto-graph",
				onClick: () => {
					onOpen("graph");
				}
			}, t("echo.gotoGraph")), (0, react.createElement)("button", {
				type: "button",
				style: VIEW_BTN_STYLE,
				"data-dsh-brief-sidebar": "spirit-echo-goto",
				onClick: () => {
					onOpen("echo");
				}
			}, t("echo.goto"))), fail !== void 0 && (0, react.createElement)("div", {
				style: FAIL_STYLE,
				"data-dsh-brief-sidebar": "spirit-echo-fail",
				...fail.detail === void 0 ? {} : { title: fail.detail }
			}, `${t("echo.gotoFail")}（${fail.reason}）`)));
		}
		//#endregion
		//#region src/client/summary/ReferenceSection.tsx
		/**
		* The references section: 技能与记忆并列成两个可左右切换的页签。
		*
		* Why a tab strip instead of three stacked sections: the two lists answer the
		* same question — "what entered this session's context" — from two different
		* providers (this plugin's own skill fold, and prime-memory's recall/slots).
		* Stacked, they pushed the board and the produced files off screen on a narrow
		* sidebar; side by side, each gets the full width when the reader actually
		* wants it.
		*
		* Two decisions worth knowing when editing this file:
		*
		* 1. **The inactive pane stays mounted and is hidden with `display:none`.**
		*    The recall pane carries real interaction state (selected row, pending
		*    rating, the expanded history group); unmounting it would silently reset
		*    what the human just did every time they glanced at the skills tab. The
		*    cost is that a hidden pane keeps re-rendering on projection frames —
		*    bounded, because the whole tab still renders nothing while `visible` is
		*    false (see `SummaryTab`).
		* 2. **The parent repeats its children's gates.** A section that hides itself
		*    leaves the tab strip pointing at an empty pane, so the availability
		*    question is answered here with the SAME readers and resolvers the children
		*    use. `tests/reference-section.spec.tsx` pins both sides against the same
		*    fixtures — if a child gate ever drifts from this one, that test goes red
		*    rather than the UI growing a dead tab.
		*
		* Colours come from `--dsw-alias-*` tokens only (skin contract).
		*/
		const SECTION_STYLE = {
			flexShrink: 0,
			borderBottom: "1px solid var(--dsw-alias-border-secondary)"
		};
		const HEADER_STYLE$1 = {
			padding: "10px 12px 0",
			color: "var(--dsw-alias-label-secondary)",
			fontSize: 12,
			fontWeight: 600
		};
		/** The tab strip: flush-left, same gutter as section headers. */
		const TABS_STYLE = {
			display: "flex",
			gap: 4,
			padding: "6px 12px 0"
		};
		/** One tab. Selected gets a hairline of secondary label; never a colour literal. */
		const TAB_STYLE = {
			background: "none",
			border: "none",
			borderBottom: "1px solid transparent",
			font: "inherit",
			fontSize: 12,
			color: "var(--dsw-alias-label-tertiary)",
			cursor: "pointer",
			padding: "4px 8px 6px"
		};
		const TAB_ACTIVE_STYLE = {
			...TAB_STYLE,
			borderBottom: "1px solid var(--dsw-alias-label-secondary)",
			color: "var(--dsw-alias-label-primary)",
			fontWeight: 600
		};
		const ORDER = [
			"skills",
			"memory",
			"search",
			"echo"
		];
		/**
		* The references section. All hooks run before any early return, so the tab
		* strip can disappear (no capability at all) without ever changing hook order.
		*
		* @param props - translation, client context, session scope, rating transport.
		*/
		function ReferenceSection(props) {
			const { t, ctx, scope, fetchImpl } = props;
			const [tab, setTab] = (0, react.useState)("skills");
			const skillsLive = readSkillUsage(useProjectionValue(ctx, scope?.sessionId, SKILL_USAGE_KEY)) !== void 0;
			const searchLive = readSearchRefs(useProjectionValue(ctx, scope?.sessionId, SEARCH_REFS_KEY)) !== void 0;
			const recallFrame = readRecall$1(useProjectionValue(ctx, scope?.sessionId, MEMORY_RECALL_KEY));
			const slotsFrame = readSlots(useProjectionValue(ctx, scope?.sessionId, MEMORY_SLOTS_KEY));
			const echoFrame = readSpiritEcho(useProjectionValue(ctx, scope?.sessionId, SPIRIT_ECHO_KEY));
			const recallOn = useConfigFlag(ctx, resolveShowMemoryRecall) !== false;
			const slotsOn = useConfigFlag(ctx, resolveShowMemorySlots) === true;
			const echoOn = useConfigFlag(ctx, resolveShowSpiritEcho) !== false;
			const memoryLive = recallFrame !== void 0 && recallOn || slotsFrame !== void 0 && slotsOn;
			const echoLive = echoFrame !== void 0 && echoOn;
			const live = {
				skills: skillsLive,
				memory: memoryLive,
				search: searchLive,
				echo: echoLive
			};
			const active = live[tab] ? tab : ORDER.find((id) => live[id]) ?? "skills";
			const onTabsKeyDown = (0, react.useCallback)((event) => {
				if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
				event.preventDefault();
				const shown = ORDER.filter((id) => live[id]);
				if (shown.length < 2) return;
				const at = shown.indexOf(active);
				const step = event.key === "ArrowRight" ? 1 : shown.length - 1;
				setTab(shown[(at + step) % shown.length]);
			}, [live, active]);
			if (!skillsLive && !memoryLive && !searchLive && !echoLive) return null;
			const tabButton = (id, label) => (0, react.createElement)("button", {
				key: id,
				type: "button",
				role: "tab",
				id: `dsh-brief-reference-tab-${id}`,
				"aria-selected": active === id,
				"aria-controls": `dsh-brief-reference-pane-${id}`,
				style: active === id ? TAB_ACTIVE_STYLE : TAB_STYLE,
				"data-dsh-brief-sidebar": `reference-tab-${id}`,
				onClick: () => {
					setTab(id);
				}
			}, label);
			return (0, react.createElement)("div", {
				style: SECTION_STYLE,
				"data-dsh-brief-sidebar": "references-section"
			}, (0, react.createElement)("div", { style: HEADER_STYLE$1 }, t("section.references")), (0, react.createElement)("div", {
				role: "tablist",
				"aria-label": t("section.references"),
				style: TABS_STYLE,
				onKeyDown: onTabsKeyDown,
				"data-dsh-brief-sidebar": "reference-tabs"
			}, skillsLive && tabButton("skills", t("references.tabSkills")), memoryLive && tabButton("memory", t("references.tabMemory")), searchLive && tabButton("search", t("references.tabSearch")), echoLive && tabButton("echo", t("references.tabEcho"))), skillsLive && (0, react.createElement)("div", {
				role: "tabpanel",
				id: "dsh-brief-reference-pane-skills",
				"aria-labelledby": "dsh-brief-reference-tab-skills",
				hidden: active !== "skills",
				style: active === "skills" ? void 0 : { display: "none" },
				"data-dsh-brief-sidebar": "reference-pane-skills"
			}, (0, react.createElement)(SkillUsageSection, {
				t,
				ctx,
				scope,
				hideHeader: true
			})), memoryLive && (0, react.createElement)("div", {
				role: "tabpanel",
				id: "dsh-brief-reference-pane-memory",
				"aria-labelledby": "dsh-brief-reference-tab-memory",
				hidden: active !== "memory",
				style: active === "memory" ? void 0 : { display: "none" },
				"data-dsh-brief-sidebar": "reference-pane-memory"
			}, (0, react.createElement)(MemoryViewMenu, {
				key: "memory-view",
				t
			}), (0, react.createElement)(MemoryRecallSection, {
				t,
				ctx,
				scope,
				fetchImpl
			}), (0, react.createElement)(MemorySlotsSection, {
				t,
				ctx,
				scope
			})), searchLive && (0, react.createElement)("div", {
				role: "tabpanel",
				id: "dsh-brief-reference-pane-search",
				"aria-labelledby": "dsh-brief-reference-tab-search",
				hidden: active !== "search",
				style: active === "search" ? void 0 : { display: "none" },
				"data-dsh-brief-sidebar": "reference-pane-search"
			}, (0, react.createElement)(SearchRefSection, {
				t,
				ctx,
				scope,
				hideHeader: true
			})), echoLive && (0, react.createElement)("div", {
				role: "tabpanel",
				id: "dsh-brief-reference-pane-echo",
				"aria-labelledby": "dsh-brief-reference-tab-echo",
				hidden: active !== "echo",
				style: active === "echo" ? void 0 : { display: "none" },
				"data-dsh-brief-sidebar": "reference-pane-echo"
			}, (0, react.createElement)(SpiritEchoSection, {
				t,
				ctx,
				scope,
				hideHeader: true
			})));
		}
		//#endregion
		//#region src/client/SummaryTab.tsx
		/**
		* The summary tab body: the session's at-a-glance state, composed of sections.
		*
		* Section order: 进展 (two panes — the todos board and the plan files) → 产物
		* (produced files, codeplan artifacts marked inline) → 引用 (switchable tabs:
		* 技能 / 记忆 / 搜索 / 回响).
		* The reference tabs replaced three stacked sections: which skills entered the
		* session, what prime-memory injected and compaction has not overwritten, and
		* the hand-pinned resident slots — all three answer "what is in this session's
		* context", and stacking them pushed the board off a narrow sidebar. Each pane
		* keeps its own data chain and its own gating contract; this component owns
		* only the shell.
		*
		* Two better-sidebar contracts are honoured:
		*
		* 1. **Height contract.** The tab body mounts inside a full-height column flex
		*    host whose `.paneBody` is a definite-height BLOCK scroll container. The
		*    root declares `height: 100%` + `min-height: 0`, and the scrolling element
		*    is an inner div — not the root. Sections are non-scrolling slices with a
		*    bottom border; the inner div scrolls them all.
		* 2. **`visible` pause.** Nothing is drawn while the tab is not the active
		*    one, so a hidden tab does not re-render on every projection frame.
		*/
		const ROOT_STYLE = {
			display: "flex",
			flexDirection: "column",
			height: "100%",
			minHeight: 0,
			background: "var(--dsw-alias-bg-layer-1)",
			color: "var(--dsw-alias-label-primary)",
			font: "inherit",
			fontSize: 13
		};
		const SCROLL_STYLE = {
			flex: 1,
			minHeight: 0,
			overflow: "auto"
		};
		/**
		* The summary tab.
		* @param props - translation, client context, session scope, visibility.
		*/
		function SummaryTab(props) {
			const { t, ctx, scope, visible = true } = props;
			if (!visible) return null;
			return (0, react.createElement)("div", {
				style: ROOT_STYLE,
				"data-dsh-brief-sidebar": "board"
			}, (0, react.createElement)("div", { style: SCROLL_STYLE }, (0, react.createElement)(ProgressSection, {
				key: "progress",
				t,
				ctx,
				scope
			}), (0, react.createElement)(DeliverablesSection, {
				key: "deliverables",
				t,
				ctx,
				scope
			}), (0, react.createElement)(ReferenceSection, {
				key: "references",
				t,
				ctx,
				scope
			})));
		}
		//#endregion
		//#region src/client/native-sidebar.tsx
		/** A disposer for an attempt that registered nothing. */
		const NOTHING = () => {};
		/** The keyed seat a tab type registers its body under. */
		const PANE_TAB_SEAT = "sidebar.right.pane.tab";
		/**
		* Register the board as a native right-sidebar tab type.
		*
		* The registry arrives as a parameter, read from the deferred `ctx.inject`
		* scope in `apply` — the 0.1.7+ strict-proxy ctx refuses a root `ctx.get`
		* of an undeclared service, so reaching for `sidebarRightTabs` from the root
		* context is what made the native seat silently no-op on 0.1.7 (the "cannot
		* register directly" observation). better-sidebar's own native bridge reads
		* it the same way: from the inject callback's scope.
		*
		* @param ctx - the client root context (for the declared `slots` service).
		* @param registry - the host tab-type registry from the injected scope.
		* @param deps - the stable ids and the translator from `apply`.
		* @returns `{ registered, dispose }` — `registered: false` means the host had
		*   no usable seat, so the caller must NOT claim this surface. `dispose`
		*   unregisters the seat first, then the type (the registry refuses opens for
		*   a type whose body is already gone).
		*/
		function registerNativeBoardTab(ctx, registry, deps) {
			const slots = ctx.get("slots");
			if (registry === void 0 || typeof registry.register !== "function" || slots === void 0) return {
				registered: false,
				dispose: NOTHING
			};
			const disposeType = registry.register({
				id: deps.id,
				kind: deps.kind,
				title: () => deps.t("tab.title"),
				guide: [{
					id: deps.id,
					order: deps.order,
					title: () => deps.t("tab.title"),
					description: () => deps.t("tab.desc")
				}]
			});
			const disposeSeat = slots.inject(PANE_TAB_SEAT, () => slots.register({
				name: PANE_TAB_SEAT,
				key: deps.id,
				inject: (sessionId) => ({
					t: deps.t,
					ctx,
					scope: { sessionId },
					visible: true
				})
			}, SummaryTab));
			return {
				registered: true,
				dispose: () => {
					try {
						disposeSeat();
					} finally {
						disposeType();
					}
				}
			};
		}
		//#endregion
		//#region src/client/echo-viewer/echo-viewer.tsx
		/**
		* 回响原文查看器：按编号取一条回响当时注入的卡全文。
		*
		* 为什么单开一个 tab（与记忆查看器同款）：侧栏一行只能放摘要，而「这条当时到底写了
		* 什么」是回响的原文事实，不能拿摘要冒充。数据来自 spirit 的 `echo-detail` RPC
		* （本仓不跨包 import，只走同源 loopback 路由）。
		*
		* 失败面同样是数据：条目不在了 / spirit 没装 / 网络抖动，都显示成人话，不吞成空白。
		*/
		const WRAP$1 = {
			padding: "12px 14px",
			overflow: "auto",
			height: "100%",
			fontSize: 13,
			lineHeight: 1.65,
			color: "var(--dsw-alias-label-primary)"
		};
		const HEAD = {
			display: "flex",
			flexWrap: "wrap",
			alignItems: "center",
			gap: 8,
			marginBottom: 10,
			paddingBottom: 8,
			borderBottom: "1px solid var(--dsw-alias-border-secondary)",
			fontSize: 11,
			color: "var(--dsw-alias-label-tertiary)"
		};
		const ID_STYLE = {
			fontFamily: "ui-monospace,monospace",
			color: "var(--dsw-alias-label-secondary)"
		};
		const CARD = {
			whiteSpace: "pre-wrap",
			wordBreak: "break-word",
			fontFamily: "ui-monospace,monospace",
			fontSize: 12.5,
			color: "var(--dsw-alias-label-primary)"
		};
		const MUTED = {
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 12
		};
		/** `path` = `<sessionId>|<echoId>`；任何一半缺失都不发请求。 */
		function splitEchoPath(path) {
			const raw = path ?? "";
			const at = raw.indexOf("|");
			if (at <= 0) return {
				sessionId: "",
				id: ""
			};
			return {
				sessionId: raw.slice(0, at),
				id: raw.slice(at + 1)
			};
		}
		/**
		* The echo viewer body.
		* @param props - the better-sidebar tab seat (path carries sessionId|id).
		*/
		function EchoViewer(props) {
			const { sessionId, id } = splitEchoPath(props.tab?.path);
			const [item, setItem] = (0, react.useState)(void 0);
			const [error, setError] = (0, react.useState)(void 0);
			(0, react.useEffect)(() => {
				if (sessionId === "" || id === "") return;
				let cancelled = false;
				setError(void 0);
				setItem(void 0);
				fetch("/dsh-spirit/rpc/echo-detail", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({
						sessionId,
						id
					})
				}).then(async (r) => {
					if (!r.ok) throw new Error(`HTTP ${r.status}`);
					return await r.json();
				}).then((env) => {
					if (cancelled) return;
					if (env.ok === true && env.value?.item !== void 0) {
						setItem(env.value.item);
						return;
					}
					setError("该回响条目已不在库里");
				}).catch((e) => {
					if (!cancelled) setError(e instanceof Error ? e.message : String(e));
				});
				return () => {
					cancelled = true;
				};
			}, [sessionId, id]);
			if (sessionId === "" || id === "") return (0, react.createElement)("div", { style: WRAP$1 }, (0, react.createElement)("div", { style: MUTED }, "未选择回响条目"));
			if (error !== void 0) return (0, react.createElement)("div", { style: WRAP$1 }, (0, react.createElement)("div", { style: MUTED }, `⚠️ ${error}`));
			if (item === void 0) return (0, react.createElement)("div", { style: WRAP$1 }, (0, react.createElement)("div", { style: MUTED }, "加载中…"));
			return (0, react.createElement)("div", {
				style: WRAP$1,
				"data-dsh-brief-sidebar": "echo-viewer"
			}, (0, react.createElement)("div", { style: HEAD }, (0, react.createElement)("span", {
				style: ID_STYLE,
				"data-dsh-brief-sidebar": "echo-viewer-id"
			}, item.id), (0, react.createElement)("span", null, item.kind === "injected" ? "注入" : `跳过（${item.reason}）`), (0, react.createElement)("span", null, new Date(item.at).toLocaleString()), item.fingerprint !== "" ? (0, react.createElement)("span", null, item.fingerprint.slice(0, 24)) : null), item.text === "" ? (0, react.createElement)("div", {
				style: MUTED,
				"data-dsh-brief-sidebar": "echo-viewer-no-text"
			}, `早期落档（${new Date(item.at).toLocaleString()}）：这条当时只存了摘要、没存原文。`, (0, react.createElement)("div", { style: { marginTop: 6 } }, item.preview)) : (0, react.createElement)("div", { style: CARD }, item.text));
		}
		//#endregion
		//#region src/client/memory-viewer/viewer.tsx
		/**
		* Memory viewer component: fetches full metadata by memoryId via records-meta API,
		* renders a structured header bar + markdown body.
		*/
		/**
		* 把失败信封说成人话。
		*
		* 直接把 `error` 当字符串拼进模板会得到 `⚠️ [object Object]`——用户看不到原因，
		* 排查只能靠猜。取 `error.message`，拿不到才给兜底文案。
		*/
		function describeEnvelopeError(env) {
			const e = env.error;
			if (typeof e === "string" && e.length > 0) return e;
			if (e !== null && typeof e === "object" && typeof e.message === "string" && e.message.length > 0) return e.message;
			return "未找到该记忆";
		}
		const WRAP = {
			padding: "12px 16px",
			overflow: "auto",
			height: "100%",
			fontSize: 13,
			lineHeight: 1.6,
			color: "var(--dsw-alias-label-primary)"
		};
		const HEADER = {
			marginBottom: 12,
			paddingBottom: 8,
			borderBottom: "1px solid var(--dsw-alias-border-secondary)"
		};
		const BADGE = {
			display: "inline-block",
			fontSize: 11,
			padding: "1px 6px",
			borderRadius: 999,
			border: "1px solid var(--dsw-alias-label-tertiary)",
			color: "var(--dsw-alias-label-tertiary)",
			marginRight: 6,
			marginBottom: 4
		};
		const NAME_STYLE$1 = {
			fontSize: 15,
			fontWeight: 700,
			marginBottom: 4,
			color: "var(--dsw-alias-label-primary)"
		};
		const META_LINE = {
			fontSize: 11,
			color: "var(--dsw-alias-label-tertiary)",
			marginBottom: 2
		};
		const LABEL = {
			fontSize: 11,
			color: "var(--dsw-alias-label-tertiary)",
			marginBottom: 4,
			fontWeight: 600,
			display: "block"
		};
		const CHIP = {
			display: "inline-block",
			fontSize: 11,
			padding: "3px 10px",
			borderRadius: 6,
			border: "1px solid var(--dsw-alias-label-tertiary)",
			color: "var(--dsw-alias-label-primary)",
			marginRight: 8,
			marginBottom: 6
		};
		const CHIP_ROW = { marginBottom: 8 };
		const PLACEHOLDER = {
			padding: 24,
			textAlign: "center",
			color: "var(--dsw-alias-label-tertiary)"
		};
		const H_STYLES = [
			{
				fontSize: 15,
				fontWeight: 700,
				margin: "8px 0 4px"
			},
			{
				fontSize: 14,
				fontWeight: 600,
				margin: "6px 0 3px"
			},
			{
				fontSize: 13,
				fontWeight: 600,
				margin: "5px 0 2px"
			},
			{
				fontSize: 12,
				fontWeight: 600,
				margin: "4px 0 2px"
			},
			{
				fontSize: 12,
				fontWeight: 600,
				margin: "3px 0 1px"
			},
			{
				fontSize: 11,
				fontWeight: 600,
				margin: "3px 0 1px"
			}
		];
		const P_STYLE = {
			margin: "2px 0",
			whiteSpace: "pre-wrap",
			wordBreak: "break-word"
		};
		const LI_STYLE = {
			margin: "1px 0 1px 12px",
			whiteSpace: "pre-wrap"
		};
		const CODE_STYLE = {
			fontFamily: "ui-monospace,monospace",
			fontSize: "0.9em",
			background: "var(--dsw-alias-fill-tertiary)",
			padding: "0 3px",
			borderRadius: 3
		};
		function inline(text, key) {
			const nodes = [];
			const re = /\*\*(.+?)\*\*|`(.+?)`/;
			let rest = text;
			let i = 0;
			while (rest.length > 0) {
				const m = re.exec(rest);
				if (m === null) {
					nodes.push(rest);
					break;
				}
				if (m.index > 0) nodes.push(rest.slice(0, m.index));
				if (m[1] !== void 0) nodes.push((0, react.createElement)("strong", { key: `${key}-b${i++}` }, m[1]));
				else nodes.push((0, react.createElement)("code", {
					key: `${key}-c${i++}`,
					style: CODE_STYLE
				}, m[2]));
				rest = rest.slice(m.index + m[0].length);
			}
			return nodes;
		}
		function renderMd(md) {
			const lines = md.split("\n");
			const out = [];
			let idx = 0;
			for (const line of lines) {
				const t = line.trim();
				if (!t) continue;
				const h = /^(#{1,6})\s+(.+)/.exec(t);
				if (h) {
					out.push((0, react.createElement)(`h${h[1].length}`, {
						key: `h${idx}`,
						style: H_STYLES[h[1].length - 1]
					}, ...inline(h[2], `h${idx}`)));
					idx++;
					continue;
				}
				const ul = /^[-*]\s+(.+)/.exec(t);
				if (ul) {
					out.push((0, react.createElement)("div", {
						key: `li${idx}`,
						style: LI_STYLE
					}, "• ", ...inline(ul[1], `li${idx}`)));
					idx++;
					continue;
				}
				const ol = /^\d+\.\s+(.+)/.exec(t);
				if (ol) {
					out.push((0, react.createElement)("div", {
						key: `li${idx}`,
						style: LI_STYLE
					}, t.slice(0, t.indexOf(".") + 2), ...inline(ol[1], `li${idx}`)));
					idx++;
					continue;
				}
				out.push((0, react.createElement)("div", {
					key: `p${idx}`,
					style: P_STYLE
				}, ...inline(t, `p${idx}`)));
				idx++;
			}
			return (0, react.createElement)(react.Fragment, null, ...out);
		}
		function MemoryViewer(props) {
			const { memoryId } = props;
			const [record, setRecord] = (0, react.useState)(void 0);
			const [error, setError] = (0, react.useState)(void 0);
			(0, react.useEffect)(() => {
				if (memoryId.length === 0) return;
				let cancelled = false;
				setError(void 0);
				fetch("/dsh-memory/rpc/records-meta", {
					method: "POST",
					headers: { "Content-Type": "application/json" },
					body: JSON.stringify({ ids: [memoryId] })
				}).then(async (r) => {
					if (!r.ok) throw new Error(`HTTP ${r.status}`);
					return await r.json();
				}).then((env) => {
					if (cancelled) return;
					const first = env.ok === true ? env.value?.items?.[0] : void 0;
					if (first !== void 0) {
						setRecord(first);
						return;
					}
					setError(describeEnvelopeError(env));
				}).catch((e) => {
					if (!cancelled) setError(e instanceof Error ? e.message : String(e));
				});
				return () => {
					cancelled = true;
				};
			}, [memoryId]);
			if (memoryId.length === 0) return (0, react.createElement)("div", { style: WRAP }, (0, react.createElement)("div", { style: PLACEHOLDER }, "未在本轮启动周期选择查看的记忆"));
			if (error !== void 0) return (0, react.createElement)("div", { style: WRAP }, (0, react.createElement)("div", { style: PLACEHOLDER }, `⚠️ ${error}`));
			if (record === void 0) return (0, react.createElement)("div", { style: WRAP }, (0, react.createElement)("div", { style: PLACEHOLDER }, "加载中…"));
			return (0, react.createElement)("div", { style: WRAP }, (0, react.createElement)("div", { style: HEADER }, (0, react.createElement)("div", { style: NAME_STYLE$1 }, record.name ?? record.id), (0, react.createElement)("div", null, (0, react.createElement)("span", { style: BADGE }, record.type), (0, react.createElement)("span", { style: BADGE }, record.scope === "workspace" ? "工作区" : "全局"), record.maturity && (0, react.createElement)("span", { style: BADGE }, `成熟:${record.maturity}`), (0, react.createElement)("span", { style: BADGE }, `P${record.priority}`), record.retired && (0, react.createElement)("span", { style: {
				...BADGE,
				borderColor: "var(--dsw-alias-border-color-danger)",
				color: "var(--dsw-alias-border-color-danger)"
			} }, "已退场")), (0, react.createElement)("div", { style: META_LINE }, `创建: ${record.createdAt ? new Date(record.createdAt).toLocaleString() : "-"}`), record.scene && (0, react.createElement)("div", { style: META_LINE }, `情境: ${record.scene}`), (0, react.createElement)("div", { style: META_LINE }, `范围: ${record.scope === "workspace" && record.workspaceId ? record.workspaceId : "用户默认 (global)"}`), record.keywords && record.keywords.length > 0 && (0, react.createElement)("div", { style: CHIP_ROW }, (0, react.createElement)("span", { style: LABEL }, "关键词"), ...record.keywords.map((k, i) => (0, react.createElement)("span", {
				key: i,
				style: CHIP
			}, k))), record.usageScenario && record.usageScenario.length > 0 && (0, react.createElement)("div", { style: CHIP_ROW }, (0, react.createElement)("span", { style: LABEL }, "使用场景"), ...record.usageScenario.map((s, i) => (0, react.createElement)("span", {
				key: i,
				style: CHIP
			}, s)))), renderMd(record.content));
		}
		//#endregion
		//#region src/client/BriefIcon.tsx
		/**
		* A checklist mark: three rows with ticks and text rails — the same status
		* vocabulary the board paints.
		* @param size - square edge in px (the host passes its own tab-icon size).
		*/
		function BriefIcon(size) {
			return /* @__PURE__ */ (0, react_jsx_runtime.jsxs)("svg", {
				width: size,
				height: size,
				viewBox: "0 0 16 16",
				fill: "none",
				"aria-hidden": "true",
				focusable: "false",
				style: {
					display: "block",
					flex: "none"
				},
				children: [
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("rect", {
						x: 1.6,
						y: 2.4,
						width: 12.8,
						height: 11.2,
						rx: 2,
						stroke: "var(--dsw-alias-label-tertiary)",
						strokeWidth: 1.2
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M4.2 6.1l1 1 1.8-2",
						stroke: "var(--dsw-alias-state-success-primary)",
						strokeWidth: 1.3,
						strokeLinecap: "round",
						strokeLinejoin: "round"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M4.2 10.6l1 1 1.8-2",
						stroke: "var(--dsw-alias-label-tertiary)",
						strokeWidth: 1.3,
						strokeLinecap: "round",
						strokeLinejoin: "round"
					}),
					/* @__PURE__ */ (0, react_jsx_runtime.jsx)("path", {
						d: "M8.4 6.4h4M8.4 10.9h4",
						stroke: "var(--dsw-alias-label-tertiary)",
						strokeWidth: 1.2,
						strokeLinecap: "round"
					})
				]
			});
		}
		//#endregion
		//#region src/client/brief/dock-shadow.tsx
		/** The built-in cell id of the official todo dock. */
		const TODO_CELL_ID = "todo";
		/** The replacement entry: deliberately empty. */
		function TodoDockShadow() {
			return null;
		}
		/**
		* Register the shadowing entry.
		*
		* The caller wraps this in `ctx.effect(...)` so the returned disposer rides the
		* plugin fiber: unloading the plugin restores the official dock.
		*
		* @param ctx - the client root context.
		* @returns the disposer, or undefined when the slots service is unreachable.
		*/
		function registerTodoDockShadow(ctx) {
			const slots = ctx.get("slots");
			if (slots === void 0 || typeof slots.inject !== "function") return void 0;
			return slots.inject("conversation.input.dock", () => slots.register({
				name: "conversation.input.dock",
				id: TODO_CELL_ID,
				order: 0,
				priority: -1,
				registrant: "dsh-brief-sidebar"
			}, TodoDockShadow));
		}
		//#endregion
		//#region src/client/star-row-copy.ts
		/**
		* star-row 真源（面板 star 快车道行，v1）——纯 DOM 实现，零依赖。
		*
		* 副本约束：生成文件名 star-row-copy.ts，头部须保留 /** 块注释，单行 ≤140
		* 字宽（sidebar-fold 仓 lint 门禁：max-line + file-header）。
		*
		* 契约（对齐 panel-star-row spec）：
		*  - 渲染一行 <a>：GitHub 单色 SVG + `owner/name`；variant A 追加一句工程话术；
		*  - 整行即链接（A/L 档），新标签页打开；不做弹窗、不做按钮交互；
		*  - 文案内嵌 10 语，按 `document.documentElement.lang` 前缀自选
		*    （同 sidebar-fold `pickDictionary` 口径），不依赖宿主 locale 服务，
		*    避免逐仓动字典文件；
		*  - 样式一次性注入 <style data-dsh-star-row>，色随 currentColor，深浅主题自适应；
		*  - 副本由 _tools/star-row/sync.mjs 生成到各仓 `src/client/star-row-copy.ts`
		*    （文件名含 copy，locale 守卫豁免规则命中），改副本无效，改真源后重跑 sync。
		*
		* 每仓生成时在文件头部烘焙 REPO_URL / STAR_NS / STAR_VARIANT 三个常量。
		*/
		/** 生成段：REPO_URL / STAR_NS / STAR_VARIANT 由 sync 注入。 */
		const REPO_URL = "https://github.com/drscrewdriver/dsh-brief-sidebar";
		const STAR_NS = "brief-sidebar";
		const STAR_LANGS = [
			"zh",
			"en",
			"ja",
			"ko",
			"fr",
			"de",
			"it",
			"ru",
			"es",
			"pt"
		];
		/** GitHub mark（Simple Icons / octicon 轮廓，24 视口），fill 随 currentColor。 */
		const GITHUB_MARK_PATH = "M12 .297c-6.63 0-12 5.373-12 12 0 5.303 3.438 9.8 8.205 11.385.6.113.82-.258.82-.577 0-.285-.01-1.04-.015-2.04-3.338.724-4.042-1.61-4.042-1.61C4.422 18.07 3.633 17.7 3.633 17.7c-1.087-.744.084-.729.084-.729 1.205.084 1.838 1.236 1.838 1.236 1.07 1.835 2.809 1.305 3.495.998.108-.776.417-1.305.76-1.605-2.665-.3-5.466-1.332 -5.466-5.93 0-1.31.465-2.38 1.235-3.22-.135-.303-.54-1.523.105-3.176 0 0 1.005-.322 3.3 1.23.96-.267 1.98-.399 3-.405 1.02.006 2.04.138 3 .405 2.28-1.552 3.285-1.23 3.285-1.23.645 1.653.24 2.873.12 3.176.765.84 1.23 1.91 1.23 3.22 0 4.61-2.805 5.625-5.475 5.92.42.36.81 1.096.81 2.22 0 1.606-.015 2.896-.015 3.286 0 .315.21.69.825.57C20.565 22.092 24 17.592 24 12.297c0-6.627-5.373-12-12-12";
		const STYLE_ID = "dsh-star-row-style";
		const STYLE_CSS = [
			".dsh-star-row{display:flex;align-items:center;gap:7px;font-size:12px;",
			"line-height:1.5;color:inherit;text-decoration:none;opacity:.72;padding:3px 0;",
			"margin-top:6px;min-width:0;flex-wrap:wrap}",
			".dsh-star-row:hover{opacity:1;text-decoration:underline}",
			".dsh-star-row svg{width:14px;height:14px;flex:none;display:block}",
			".dsh-star-row .dsh-star-ask{opacity:.85;font-weight:400}"
		].join("");
		const STAR_FOOT_COPY = {
			zh: {
				ask: "觉得好用？",
				star: "去 GitHub 点个 Star",
				issue: "反馈建议 / 提 issue",
				support: "我已支持"
			},
			en: {
				ask: "Finding it useful?",
				star: "Star on GitHub",
				issue: "Feedback / open an issue",
				support: "Supported, thanks"
			},
			ja: {
				ask: "お役に立っていますか？",
				star: "GitHub でスター",
				issue: "ご意見・不具合報告",
				support: "サポートしました"
			},
			ko: {
				ask: "유용한가요?",
				star: "GitHub 에서 스타",
				issue: "피드백 / 이슈 열기",
				support: "지원했습니다"
			},
			fr: {
				ask: "Utile ?",
				star: "Une étoile sur GitHub",
				issue: "Retour / ouvrir un ticket",
				support: "Déjà soutenu"
			},
			de: {
				ask: "Hilfreich?",
				star: "Stern auf GitHub",
				issue: "Feedback / Issue öffnen",
				support: "Unterstützt, danke"
			},
			it: {
				ask: "Ti è utile?",
				star: "Stella su GitHub",
				issue: "Feedback / apri una issue",
				support: "Ho già supportato"
			},
			ru: {
				ask: "Полезно?",
				star: "Звезда на GitHub",
				issue: "Отзыв / открыть issue",
				support: "Уже поддержал"
			},
			es: {
				ask: "¿Te resulta útil?",
				star: "Danos una estrella",
				issue: "Sugerencias / abrir issue",
				support: "Ya lo apoyé"
			},
			pt: {
				ask: "Achou útil?",
				star: "Dê uma estrela no GitHub",
				issue: "Feedback / abrir uma issue",
				support: "Já apoiei"
			}
		};
		const STAR_FOOT_STYLE_ID = "dsh-star-foot-style";
		const STAR_FOOT_STYLE = [
			".dsh-star-foot{display:flex;flex-direction:column;align-items:flex-start;gap:6px;",
			"font-size:12px;line-height:1.6;color:inherit;opacity:.85;margin-top:10px}",
			".dsh-star-foot:hover{opacity:1}",
			".dsh-star-foot-line{display:flex;align-items:center;gap:6px;flex-wrap:wrap;min-width:0}",
			".dsh-star-foot .dsh-star-ver{opacity:.6;font-variant-numeric:tabular-nums}",
			".dsh-star-foot .dsh-star-dot{opacity:.4}",
			".dsh-star-foot .dsh-star-ask{opacity:.8;font-weight:400}",
			".dsh-star-btn{display:inline-flex;align-items:center;gap:4px;flex:none;appearance:none;",
			"font:inherit;font-size:11px;line-height:1.5;padding:2px 10px;border-radius:999px;",
			"border:1px solid currentColor;background:transparent;color:inherit;cursor:pointer;",
			"text-decoration:none;opacity:.75}",
			".dsh-star-btn:hover{opacity:1;text-decoration:none}",
			".dsh-star-foot-collapsed{display:flex;align-items:center;gap:8px;flex-wrap:wrap;",
			"font-size:12px;line-height:1.6;color:inherit;opacity:.72;margin-top:10px}",
			".dsh-star-foot-collapsed .dsh-star-row{display:inline-flex;align-items:center;gap:7px;",
			"color:inherit;text-decoration:none}",
			".dsh-star-foot-collapsed a{color:inherit;text-decoration:none}"
		].join("");
		/** 宿主语言标签归一：取 `documentElement.lang` 的前缀，命中 STAR_LANGS 即用。 */
		function starLang() {
			const low = (typeof document !== "undefined" && document.documentElement.lang || "").toLowerCase();
			for (const cand of STAR_LANGS) if (low.startsWith(cand)) return cand;
			return "en";
		}
		/** v4 确认键：只有按「我已支持」才写（v3 的 `v3.supported` 已作废，加载即清）。 */
		const STAR_SUPPORT_KEY = "dsh.star." + STAR_NS + ".v4.supported";
		/** 三个作废旧键：读到即清、不迁值。 */
		const STAR_SUPPORTED_KEY_V3 = "dsh.star." + STAR_NS + ".v3.supported";
		const STAR_DISMISS_KEY_V2 = "dsh.star." + STAR_NS + ".v2.dismissed";
		const STAR_DISMISS_KEY_V1 = "dsh.star." + STAR_NS + ".dismissed";
		/** 是否已确认支持过。隐私模式读失败按未确认处理（只影响本次会话）。 */
		function starSupported() {
			try {
				return localStorage.getItem(STAR_SUPPORT_KEY) === "1";
			} catch {
				return false;
			}
		}
		/** 加载即清三个旧键（v3.supported + v2 误点自动收敛的脏数据），不迁值。 */
		function cleanLegacyStarKeys() {
			try {
				if (localStorage.getItem(STAR_SUPPORTED_KEY_V3) !== null) localStorage.removeItem(STAR_SUPPORTED_KEY_V3);
				if (localStorage.getItem(STAR_DISMISS_KEY_V2) !== null) localStorage.removeItem(STAR_DISMISS_KEY_V2);
				if (localStorage.getItem(STAR_DISMISS_KEY_V1) !== null) localStorage.removeItem(STAR_DISMISS_KEY_V1);
			} catch {}
		}
		/** 记住「我已支持」。隐私模式写失败不报错：本次收敛、刷新复活。 */
		function starSupport() {
			try {
				localStorage.setItem(STAR_SUPPORT_KEY, "1");
			} catch {}
		}
		/** 一次性注入页脚样式。 */
		function injectFootStyle(d) {
			if (d.getElementById(STAR_FOOT_STYLE_ID)) return;
			const style = d.createElement("style");
			style.id = STAR_FOOT_STYLE_ID;
			style.textContent = STAR_FOOT_STYLE;
			d.head.appendChild(style);
		}
		/** 页脚里的一段：可点即 <a>，纯文字即 <span>。 */
		function footItem(d, tag, text, href) {
			const el = d.createElement(tag);
			el.className = "dsh-star-ask";
			if (tag === "a" && href) {
				const a = el;
				a.href = href;
				a.target = "_blank";
				a.rel = "noopener noreferrer";
			}
			el.textContent = text;
			return el;
		}
		/** 描边胶囊动作：链接与按钮共用一套外观（issue 也不再是裸链接）。 */
		function footBtn(d, tag, text, href) {
			const el = d.createElement(tag);
			el.className = "dsh-star-btn";
			if (tag === "a" && href) {
				const a = el;
				a.href = href;
				a.target = "_blank";
				a.rel = "noopener noreferrer";
			}
			if (tag === "button") el.type = "button";
			el.textContent = text;
			return el;
		}
		/** 分隔点。 */
		function footDot(d) {
			const dot = d.createElement("span");
			dot.className = "dsh-star-dot";
			dot.textContent = "·";
			return dot;
		}
		/** 收敛态：仓库地址（中性链接）+ 独立 💬 issue；星号话术与按钮都不再出现。 */
		function collapsedFoot(neutral, d, issuesUrl) {
			const box = d.createElement("div");
			box.className = "dsh-star-foot-collapsed";
			neutral.className = "dsh-star-row";
			box.appendChild(neutral);
			box.appendChild(footBtn(d, "a", "💬 " + (STAR_FOOT_COPY[starLang()] ?? STAR_FOOT_COPY.en).issue, issuesUrl));
			return box;
		}
		/**
		* S 档：两行页脚；非 S 档返回 null（走裸链接原路径）。
		* 已确认支持 → 收敛态；⭐ / 💬 仅跳转不收敛；只有「我已支持」按钮写 v4 新键并收敛。
		*/
		function extendedStarRow(neutral, d) {
			cleanLegacyStarKeys();
			const copy = STAR_FOOT_COPY[starLang()] ?? STAR_FOOT_COPY.en;
			const issuesUrl = REPO_URL.replace(/\/+$/, "") + "/issues/new";
			if (starSupported()) return collapsedFoot(neutral, d, issuesUrl);
			injectFootStyle(d);
			const row = d.createElement("div");
			row.className = "dsh-star-foot";
			const line1 = d.createElement("div");
			line1.className = "dsh-star-foot-line";
			const ver = d.createElement("span");
			ver.className = "dsh-star-ver";
			ver.textContent = "v0.9.91-rc.1";
			line1.appendChild(ver);
			line1.appendChild(footDot(d));
			line1.appendChild(footItem(d, "span", copy.ask));
			line1.appendChild(footBtn(d, "a", "⭐ " + copy.star, REPO_URL));
			line1.appendChild(footDot(d));
			const support = d.createElement("button");
			support.type = "button";
			support.className = "dsh-star-btn dsh-star-support";
			support.textContent = copy.support;
			support.addEventListener("click", function() {
				starSupport();
				if (row.parentNode) row.parentNode.replaceChild(collapsedFoot(neutral, d, issuesUrl), row);
			});
			line1.appendChild(support);
			const line2 = d.createElement("div");
			line2.className = "dsh-star-foot-line";
			line2.appendChild(footBtn(d, "a", "💬 " + copy.issue, issuesUrl));
			row.appendChild(line1);
			row.appendChild(line2);
			return row;
		}
		/** 在目标文档上建出快车道行（一次性注入样式）。纯 DOM，React 仓经 ref 回调挂载。 */
		function mountStarRow(doc) {
			const d = doc ?? document;
			if (!d.getElementById(STYLE_ID)) {
				const tag = d.createElement("style");
				tag.id = STYLE_ID;
				tag.textContent = STYLE_CSS;
				d.head.appendChild(tag);
			}
			const match = REPO_URL.match(/github\.com\/([^/]+\/[^/#?]+)/);
			const repo = match ? match[1] : "drscrewdriver";
			const a = d.createElement("a");
			a.className = "dsh-star-row";
			a.href = REPO_URL;
			a.target = "_blank";
			a.rel = "noreferrer";
			a.dataset.starNs = STAR_NS;
			const svg = d.createElementNS("http://www.w3.org/2000/svg", "svg");
			svg.setAttribute("viewBox", "0 0 24 24");
			svg.setAttribute("aria-hidden", "true");
			const path = d.createElementNS("http://www.w3.org/2000/svg", "path");
			path.setAttribute("fill", "currentColor");
			path.setAttribute("d", GITHUB_MARK_PATH);
			svg.appendChild(path);
			a.appendChild(svg);
			const label = d.createElement("span");
			label.textContent = repo;
			a.appendChild(label);
			const row = extendedStarRow(a, d);
			if (row) return row;
			return a;
		}
		//#endregion
		//#region src/client/settings-card.tsx
		/**
		* BriefSettingsCard — the brief-sidebar settings card.
		*
		* One component mounted at TWO seats, fed by the SAME inject factory (one
		* source of truth, the dsh-thinking-levels arrangement):
		*
		* - the plugin-family settings section (「起子插件设置」, the `settings.section`
		*   entry dsh-thinking-levels registers; this plugin contributes its card to
		*   the `dsh-family.tab` child slot — the inject idles harmlessly when the
		*   family section is absent);
		* - the Plugins-page configuration card (`plugins.bundle.config`, keyed by
		*   the package name, rendered on the bundle's detail page).
		*
		* The card binds this plugin's entry config through the `configForms` service
		* and renders the fields the summary tab reads. Every change commits
		* immediately through the scope (no staged form), so a flip applies to the
		* open summary tab on its next render.
		*
		* The `t` binder is injected by the factory (the same closure the tab uses) —
		* the card does not rely on the framework's locale props, so it renders the
		* active language on every host generation. Kept dependency-free beyond
		* react: inline styles over `--dsw-alias-*` tokens only (no CSS modules, no
		* hex/rgba literals — the purity spec enforces the token contract).
		*/
		/** A no-op unsubscribe source, kept as one identity so effects never thrash. */
		const NO_SUBSCRIBE = () => () => {};
		/** The snapshot served while no scope is reachable. */
		const ABSENT = {
			status: "unavailable",
			value: void 0,
			revision: void 0,
			writable: false
		};
		const CARD_STYLE = {
			border: "1px solid var(--dsw-alias-border-l2)",
			background: "var(--dsw-alias-bg-layer-3)",
			borderRadius: 12,
			transition: "border-color 0.16s, background 0.16s"
		};
		const HEADER_STYLE = {
			appearance: "none",
			width: "100%",
			font: "inherit",
			color: "inherit",
			textAlign: "left",
			cursor: "pointer",
			background: "none",
			border: 0,
			borderRadius: 12,
			display: "flex",
			alignItems: "center",
			gap: 12,
			padding: "14px 16px"
		};
		const HEADER_TEXT_STYLE = {
			flex: "1 1 0%",
			minWidth: 0
		};
		const NAME_STYLE = {
			fontSize: 14,
			fontWeight: 600,
			color: "var(--dsw-alias-label-primary)"
		};
		const DESC_STYLE = {
			color: "var(--dsw-alias-label-tertiary)",
			fontSize: 13,
			lineHeight: 1.5
		};
		const CHEVRON_STYLE = (open) => ({
			color: "var(--dsw-alias-label-tertiary)",
			flex: "0 0 auto",
			transition: "transform 0.16s",
			transform: open ? "rotate(180deg)" : "none"
		});
		const BODY_STYLE = { padding: "12px 16px" };
		const ROW_STYLE = {
			display: "flex",
			alignItems: "flex-start",
			justifyContent: "space-between",
			gap: 12,
			padding: "8px 0",
			fontSize: 13,
			lineHeight: "20px"
		};
		const ROW_TEXT_STYLE = {
			display: "flex",
			flexDirection: "column",
			gap: 4,
			minWidth: 0
		};
		const LABEL_STYLE = {
			margin: 0,
			color: "var(--dsw-alias-label-primary)"
		};
		const HINT_STYLE = {
			margin: 0,
			fontSize: 12,
			lineHeight: "18px",
			color: "var(--dsw-alias-label-tertiary)"
		};
		const SWITCH_STYLE = {
			flexShrink: 0,
			margin: 0,
			cursor: "pointer"
		};
		/**
		* One switch row: label + hint on the left, checkbox on the right. Extracted
		* because the card now binds two sections (session recall / pinned slots).
		*/
		function FlagRow(props) {
			return (0, react.createElement)("div", { style: ROW_STYLE }, (0, react.createElement)("div", { style: ROW_TEXT_STYLE }, (0, react.createElement)("label", {
				htmlFor: props.id,
				style: LABEL_STYLE
			}, props.label), (0, react.createElement)("p", { style: HINT_STYLE }, props.hint)), (0, react.createElement)("input", {
				id: props.id,
				type: "checkbox",
				checked: props.checked,
				disabled: props.disabled,
				style: SWITCH_STYLE,
				onChange: (event) => {
					props.onToggle(event.currentTarget.checked);
				}
			}));
		}
		/**
		* The settings card body. `scope` is optional on purpose: the inject factory
		* always provides it, but a host whose `configForms` face degrades must not
		* crash the settings page — the card renders the unavailable note and keeps
		* its header.
		*/
		function BriefSettingsCard(props) {
			const { t, scope } = props;
			const [open, setOpen] = (0, react.useState)(true);
			const snapshot = (0, react.useSyncExternalStore)((0, react.useCallback)((listener) => scope?.subscribe(listener) ?? NO_SUBSCRIBE(), [scope]), (0, react.useCallback)(() => scope?.getSnapshot() ?? ABSENT, [scope]), (0, react.useCallback)(() => scope?.getSnapshot() ?? ABSENT, [scope]));
			const unavailable = scope === void 0 || snapshot.status === "unavailable";
			const readonly = unavailable || !snapshot.writable;
			const slotsChecked = resolveShowMemorySlots(snapshot);
			const recallChecked = resolveShowMemoryRecall(snapshot);
			return (0, react.createElement)("div", {
				style: CARD_STYLE,
				"data-dsh-brief-sidebar": "settings-card"
			}, (0, react.createElement)("button", {
				type: "button",
				"aria-expanded": open,
				style: HEADER_STYLE,
				onClick: () => {
					setOpen((current) => !current);
				}
			}, (0, react.createElement)("span", { style: HEADER_TEXT_STYLE }, (0, react.createElement)("div", { style: NAME_STYLE }, t("settings.title")), (0, react.createElement)("div", { style: DESC_STYLE }, t("settings.desc"))), (0, react.createElement)("svg", {
				width: 16,
				height: 16,
				viewBox: "0 0 16 16",
				"aria-hidden": true,
				style: CHEVRON_STYLE(open)
			}, (0, react.createElement)("path", {
				d: "M4 6l4 4 4-4",
				fill: "none",
				stroke: "currentColor",
				strokeWidth: 1.5,
				strokeLinecap: "round",
				strokeLinejoin: "round"
			}))), open && (0, react.createElement)("div", { style: BODY_STYLE }, unavailable ? (0, react.createElement)("p", { style: HINT_STYLE }, t("settings.unavailable")) : (0, react.createElement)("div", { style: {
				display: "flex",
				flexDirection: "column",
				gap: 12
			} }, (0, react.createElement)(FlagRow, {
				key: "recall",
				id: "dsh-brief-sidebar-show-memory-recall",
				label: t("settings.memoryRecall"),
				hint: t("settings.memoryRecallHint"),
				checked: recallChecked,
				disabled: readonly,
				onToggle: (next) => {
					scope?.set("showMemoryRecall", next);
				}
			}), (0, react.createElement)(FlagRow, {
				key: "slots",
				id: "dsh-brief-sidebar-show-memory-slots",
				label: t("settings.memorySlots"),
				hint: t("settings.memorySlotsHint"),
				checked: slotsChecked,
				disabled: readonly,
				onToggle: (next) => {
					scope?.set("showMemorySlots", next);
				}
			})), !unavailable && !snapshot.writable && (0, react.createElement)("p", { style: HINT_STYLE }, t("settings.readonly"))), (0, react.createElement)("span", { ref: (node) => {
				if (node && !node.firstChild) node.appendChild(mountStarRow());
			} }));
		}
		//#endregion
		//#region src/client/family-host.tsx
		/**
		* 家族容器兜底接管（family host backstop）。
		*
		* 为什么需要：本插件把设置卡挂在 `dsh-family.tab` 上，而那个子席位由**别的插件**
		* （thinking-levels / session-guard / session-steward / dsh-mcp-registry）声明。
		* 宿主的规则是「注册未声明的槽直接抛」，且声明全局唯一、先到先得——所以只要那几家
		* 全部让位或声明失败，本插件的设置面就整轮启动不可见，而且**不报任何错**
		* （inject 工厂在槽未声明时压根不跑）。
		*
		* 本模块把"看不见"变成"自己上位"：延迟到分级时刻检查**自己的 tab 工厂有没有被跑过**
		* ——那是插件侧唯一合法的「有人声明了吗」探针（宿主只在声明成立后才执行工厂）。
		* 没跑过 → 自己注册一个通用容器，声明子席位，按账本渲染所有贡献卡（含自己的）。
		*
		* declare-or-withdraw：声明子席位失败（别人已持有）时**绝不**退回不带 children 的
		* 裸注册——残废容器会占住导航行、让后来者按「已有 dsh-family」集体退场，
		* 这正是 2026-10-14 家族面板丢失的成因。
		*/
		/** 家族节固定 id 与子席位 key（与 thinking-levels 的声明严格一致）。 */
		const FAMILY_SECTION_ID = "dsh-family";
		const FAMILY_CHILD_KEY = "dsh-family.tab";
		/** 派生而非硬编码：改 rank 表就自动改时刻。 */
		const FAMILY_CLAIM_DELAY_MS = 3800;
		/** 接管行的遮蔽优先级：必须大于任何正牌 owner（TL 无=0、guard=10），
		* 这样 owner 一旦上位就自然遮蔽本兜底行（宿主规则：同 cell 最低者渲染）。 */
		const FAMILY_HOST_PRIORITY = 50;
		const NO_TABS = [];
		/** 通用容器渲染：按 order 依次画出账本里每张贡献卡，不含任何"本插件特例"。 */
		function FamilyHostSection(props) {
			const raw = props.hooks?.tabs;
			const [polled, setPolled] = (0, react.useState)(() => raw?.getSnapshot() ?? NO_TABS);
			(0, react.useEffect)(() => {
				if (props.useTabs !== void 0 || raw === void 0) return;
				return raw.subscribe(() => setPolled(raw.getSnapshot()));
			});
			const tabs = props.useTabs !== void 0 ? props.useTabs((value) => value) : polled;
			const ownId = props.ownId ?? "__own__";
			const rows = props.renderOwn ? [{
				id: ownId,
				order: Number.NEGATIVE_INFINITY,
				label: ownId
			}, ...tabs.filter((tab) => tab.id !== ownId)] : tabs;
			return (0, react.createElement)("div", { style: {
				display: "grid",
				gap: "12px"
			} }, rows.map((row) => (0, react.createElement)("div", { key: row.id }, props.renderOwn && row.id === ownId ? props.renderOwn() : props.renderSlot ? props.renderSlot(FAMILY_CHILD_KEY, {}, {
				only: row.id,
				fallback: null
			}) : props.renderContributor?.(row.id) ?? null)));
		}
		/** 取条目上的具名面（宿主条目是结构化对象，这里只做安全读取）。 */
		function face(entry, key) {
			if (entry === null || typeof entry !== "object") return void 0;
			return entry[key];
		}
		/** 条目的 options 收窄（宿主侧是结构化对象，缺失时当空对象读）。 */
		function optionsOf(entry) {
			const raw = face(entry, "options");
			return raw !== null && typeof raw === "object" ? raw : {};
		}
		/** 把账本条目投影成标题行：label 可能是函数，抛错退化成 id，绝不带崩整节。 */
		function projectLedger(slots) {
			return slots.entries(FAMILY_CHILD_KEY).map((rawEntry) => {
				const options = rawEntry.options ?? {};
				const id = String(options["id"] ?? "");
				const rawLabel = options["label"];
				let label = id;
				if (typeof rawLabel === "function") try {
					label = String(rawLabel() ?? id);
				} catch {
					label = id;
				}
				else if (typeof rawLabel === "string") label = rawLabel;
				return {
					id,
					order: Number(options["order"] ?? 0),
					label
				};
			}).sort((a, b) => a.order - b.order);
		}
		/** 账本内容比对：id/order/已解析 label 全等才算未变。 */
		function sameLedger(a, b) {
			if (a === b) return true;
			if (a.length !== b.length) return false;
			return a.every((entry, index) => {
				const other = b[index];
				return entry.id === other.id && entry.order === other.order && entry.label === other.label;
			});
		}
		/**
		* 账本快照源：按内容比对沿用上次数组引用。
		*
		* 为什么必须：宿主把 hooks.tabs 绑成 `useSyncExternalStore` 的快照源，uSES 要求
		* 「数据未变就返回同一引用」；每次 `map+sort` 产出新数组会让 uSES 判定 store 变了
		* → 强制重渲 → 再取快照又是新数组 → 无限提交 → 该 settings.section 被下架成空白页。
		* label 是函数、每次调用才求值，所以缓存按内容比对而非按 slots 事件失效：
		* 语言切换 / 条目增删 / order 变化都会得到新引用。
		*/
		function createTabLedger(slots) {
			let snapshot;
			return {
				getSnapshot: () => {
					const next = projectLedger(slots);
					if (snapshot === void 0 || !sameLedger(snapshot, next)) snapshot = next;
					return snapshot;
				},
				subscribe: (listener) => slots.subscribe ? slots.subscribe(FAMILY_CHILD_KEY, listener) : () => void 0
			};
		}
		/**
		* 若到点仍无人声明子席位，则自己接管容器。
		* @param slots - 客户端槽门面。
		* @param isHeld - 探针：本插件的 tab 工厂是否已被执行（= 有人声明了子席位）。
		* @param label - 导航标题；家族共享节的标题，不是本插件名。
		* @param log - console 前缀（带插件名）。
		* @returns 取消定时器与撤销接管注册的 disposer。
		*/
		function claimFamilyHostIfOrphaned(slots, isHeld, label, log, ownTab) {
			let disposeClaim;
			let claimed = false;
			const timer = setTimeout(() => {
				if (isHeld()) return;
				const ledger = createTabLedger(slots);
				/** ≤0.1.5 壳没有 renderSlot：从账本条目现挂组件，失败一律 null。 */
				const renderContributor = (id) => {
					try {
						const entry = slots.entries(FAMILY_CHILD_KEY).find((candidate) => String(optionsOf(candidate)["id"] ?? "") === id);
						const component = entry ? face(entry, "component") : void 0;
						const inject = entry ? face(entry, "inject") : void 0;
						if (typeof component !== "function") return null;
						const injected = typeof inject === "function" ? inject() : {};
						return (0, react.createElement)(component, injected ?? {});
					} catch {
						return null;
					}
				};
				try {
					const dispose = slots.register({
						name: "settings.section",
						id: FAMILY_SECTION_ID,
						order: 40,
						priority: FAMILY_HOST_PRIORITY,
						label,
						inject: () => ({
							hooks: { tabs: ledger },
							renderContributor,
							ownId: ownTab?.id,
							renderOwn: ownTab === void 0 ? void 0 : () => (0, react.createElement)(ownTab.component, ownTab.inject ? ownTab.inject() : {})
						}),
						children: { [FAMILY_CHILD_KEY]: {
							kind: "list",
							scope: "root"
						} }
					}, FamilyHostSection);
					if (typeof dispose === "function") disposeClaim = dispose;
					claimed = true;
					console.warn(`${log} family container unclaimed — took it over (children declared)`);
				} catch (error) {
					console.warn(`${log} family claim lost — withdrawing (${error instanceof Error ? error.message : String(error)})`);
				}
			}, FAMILY_CLAIM_DELAY_MS);
			return () => {
				clearTimeout(timer);
				if (claimed) disposeClaim?.();
			};
		}
		//#endregion
		//#region src/client/index.tsx
		/**
		* Browser half: the task board tab, plus the shadow that hides the official
		* composer-band todo panel.
		*
		* Registration order matters and is deliberate:
		*
		* 1. **Dictionaries first.** Every later registration can render translated
		*    copy, and a dictionary that lands after the first paint would show raw
		*    keys for a frame.
		* 2. **Sidebar surface, deferred.** The board needs a sidebar to live in:
		*    better-sidebar when it is installed (richer: badge + rail icon), else the
		*    host's own right-sidebar tab system (0.1.5+ `sidebarRightTabs` +
		*    `sidebar.right.pane.tab`). Both are acquired through the deferred
		*    `ctx.inject` because neither service is ordered against this apply —
		*    an immediate `ctx.get` was the 0.1.2 inert bug. With neither — ≤0.1.2
		*    hosts without better-sidebar — the plugin stays sidebar-inert: the
		*    official panel keeps rendering and the shadow never installs.
		* 3. **Shadow the official dock.** Deliberately BEFORE the tab registration:
		*    the panel is the only other carrier of the list, so the replacement has to
		*    exist in the same activation.
		* 4. **Register the tab.**
		* 5. **Register the settings cards.** The memory-section switch gets TWO
		*    faces from ONE component + ONE inject factory: a card in the plugin-family
		*    settings section (「起子插件设置」, hosted by dsh-thinking-levels) and the
		*    Plugins-page configuration card. `configForms` resolves through a
		*    deferred inject (the service may start after apply — the same lateness
		*    the composer model panel in dsh-thinking-levels guards against); on a
		*    host without it the cards never register and the section gate falls back
		*    to its default (on).
		*
		* Every registration rides `ctx.effect(fn, label)` so its disposer is revoked on
		* fiber teardown (HMR / disable), which is also what makes the shadow
		* reversible: unload the plugin and the official dock renders again. The
		* settings cards are the family-proven exception: they ride the deferred
		* `configForms` inject whose disposers are not held (same as
		* dsh-thinking-levels' composer panel registration).
		*
		* Contract notes for the two surfaces touched here:
		* - better-sidebar tabs are hosted by DSH's native right Sidebar, so the tab
		*   body receives `TabComponentProps` (`ctx` + `scope` + `visible`) and NOT the
		*   framework's session-scoped slot props.
		* - `conversation.input.dock` is the DSH slot the official todo panel occupies;
		*   see `brief/dock-shadow.tsx` for why a lower priority wins the cell.
		*/
		/**
		* Tab type id. Package-prefixed so it cannot collide with a built-in type.
		* Unchanged since the 0.1.0 board tab: the summary tab REPLACES the board tab
		* in place, so an opened or pinned tab survives the upgrade.
		*/
		const TAB_ID = "dsh-brief-sidebar:board";
		/**
		* Tab kind on the native host-sidebar path (`openTab`/guide dispatch key).
		* Only the native registration uses it; better-sidebar keeps addressing the
		* tab by {@link TAB_ID}.
		*/
		const TAB_KIND = "brief-board";
		/**
		* Position in the host's new-tab guide.
		*
		* Built-ins on this host generation sit at editor 10 / git 20 / subagent 30 /
		* sidechat 35 / terminal 40 / browser 50. 15 places a per-session task board
		* right after the editor, which is where a reader looks for session state.
		*/
		const TAB_ORDER = 15;
		/** Services required before `apply` runs. */
		const inject = ["slots", "locale"];
		/**
		* An effect body must return a disposer (cordis rejects `undefined` with a
		* `TypeError`), so a path that could not register anything returns this no-op
		* instead of nothing.
		*/
		const NOOP = () => {};
		/** Console prefix for the environment probe and registration attribution. */
		const LOG = "[dsh-brief-sidebar]";
		/**
		* Run a registration thunk, reporting success SEPARATELY from a failure the
		* console explains. The distinction is the whole point: a surface is only
		* claimed after it accepted the registration, so a throwing `registerTab`
		* leaves the next arm free to seat the tab instead of leaving the plugin with
		* a surface that draws nothing.
		*/
		function attempt(label, run) {
			try {
				const dispose = run();
				return {
					ok: true,
					dispose: typeof dispose === "function" ? dispose : NOOP
				};
			} catch (error) {
				console.error(`${LOG} ${label} failed`, error);
				return {
					ok: false,
					dispose: NOOP
				};
			}
		}
		/**
		* Browser-face apply.
		*
		* @param ctx - the client root context.
		*/
		function apply(ctx) {
			const locale = ctx.get("locale");
			if (locale !== void 0) ctx.effect(() => locale.register(NS, dictionaries), "dsh-brief-sidebar: dictionaries");
			/**
			* Translate one of our keys. `bind` returns a cached function that reads the
			* ACTIVE locale at call time, so a language switch needs no re-apply; an
			* unknown namespace or key falls back to the key itself rather than throwing
			* inside a render.
			*/
			const t = (key) => {
				if (locale === void 0) return key;
				try {
					return locale.bind("dsh-brief-sidebar")(key) || key;
				} catch {
					return key;
				}
			};
			let surface = "none";
			let shadowDone = false;
			let nativeDisposer;
			let nativeRegistry;
			let boundBar;
			let barDisposers = [];
			let disposed = false;
			/** Hide the official composer-band panel (reversible on unload), once. */
			const shadowDock = () => {
				if (shadowDone) return;
				shadowDone = true;
				ctx.effect(() => registerTodoDockShadow(ctx) ?? NOOP, "dsh-brief-sidebar: dock shadow");
			};
			/** Release the current native seat (if any); safe to call repeatedly. */
			const releaseNative = () => {
				const release = nativeDisposer;
				nativeDisposer = void 0;
				if (typeof release !== "function") return;
				try {
					release();
				} catch (error) {
					console.error(`${LOG} native tab dispose failed`, error);
				}
			};
			/**
			* Seat the board on the host's own sidebar. The handle is explicit and
			* re-seatable: better-sidebar handover releases it, and the bar scope's
			* cleanup calls this again to restore the native seat when the service is
			* withdrawn. Only a registration that ACTUALLY took claims the surface.
			*/
			const registerOnNative = (registry) => {
				if (disposed || registry === void 0) return;
				const previousRegistry = nativeRegistry;
				nativeRegistry = registry;
				if (surface === "bar" || boundBar !== void 0) return;
				if (surface === "native" && nativeDisposer !== void 0) {
					if (previousRegistry === registry) return;
					surface = "none";
					releaseNative();
				}
				if (surface !== "none") return;
				const handle = attemptNative(registry);
				if (!handle.registered) {
					console.error(`${LOG} native right-sidebar seat unavailable; plugin stays inert`);
					return;
				}
				nativeDisposer = handle.dispose;
				surface = "native";
				console.info(`${LOG} surface=native`);
				shadowDock();
			};
			/** One native attempt, never throwing (the two-stage call can throw). */
			function attemptNative(registry) {
				try {
					return registerNativeBoardTab(ctx, registry, {
						id: TAB_ID,
						kind: TAB_KIND,
						order: 15,
						t
					});
				} catch (error) {
					console.error(`${LOG} native tab failed`, error);
					return {
						registered: false,
						dispose: NOOP
					};
				}
			}
			/** Register the memory detail viewer tab (hidden, opened via openMemoryTab). */
			const registerMemoryTab = (bar) => {
				return attempt("memory tab", () => bar.registerTab({
					id: "dsh-md-memory-viewer:memory",
					title: "Memory",
					description: "查看记忆条目详情",
					hidden: true,
					order: 200,
					dedupeKey: (tab) => tab.path ? `memory:${tab.path}` : void 0,
					component: (props) => {
						const memoryId = props.tab?.path ?? "";
						return (0, react.createElement)(MemoryViewer, {
							ctx: props.ctx,
							memoryId,
							scope: props.scope ?? {}
						});
					}
				})).dispose;
			};
			/** Register the echo（回响原文）viewer tab (hidden, opened via openEchoTab). */
			const registerEchoTab = (bar) => {
				return attempt("echo tab", () => bar.registerTab({
					id: ECHO_VIEWER_TAB,
					title: "Echo",
					description: "查看回响条目当时的注入原文",
					hidden: true,
					order: 201,
					dedupeKey: (tab) => tab.path ? `echo:${tab.path}` : void 0,
					component: (props) => (0, react.createElement)(EchoViewer, {
						tab: props.tab,
						ctx: props.ctx
					})
				})).dispose;
			};
			/** Release every registration made on the currently bound bar (reverse order). */
			const releaseBar = () => {
				const disposers = barDisposers.splice(0).reverse();
				boundBar = void 0;
				for (const dispose of disposers) try {
					dispose();
				} catch (error) {
					console.error(`${LOG} bar disposer failed`, error);
				}
			};
			/** Identity-guarded cleanup for one bar scope; restores the native seat. */
			const cleanupBarScope = (service) => {
				if (boundBar !== service) return;
				releaseBar();
				surface = "none";
				registerOnNative(nativeRegistry);
			};
			/**
			* Seat the board + hidden viewer tabs on one better-sidebar service. Returns
			* false when the board was rejected, so the native arm keeps the surface.
			*/
			const bindBar = (service) => {
				if (typeof service.registerTab !== "function") {
					console.error(`${LOG} better-sidebar has no registerTab; surface stays ${surface}`);
					return false;
				}
				if (boundBar === service) return true;
				if (boundBar !== void 0) {
					releaseBar();
					surface = "none";
				}
				const registration = attempt("registerTab", () => service.registerTab({
					id: TAB_ID,
					title: () => t("tab.title"),
					description: () => t("tab.desc"),
					icon: (size) => BriefIcon(size),
					order: 15,
					single: true,
					/**
					* Unfinished count on the tab strip. Called on every tab-bar render, so
					* it reads one snapshot and allocates no subscription; a completed list
					* shows no badge at all.
					*/
					badge: (badgeCtx, badgeScope) => {
						const todos = readTodos(projectionSnapshot(badgeCtx, badgeScope.sessionId, TODOS_KEY));
						if (todos === void 0) return null;
						const pending = unfinishedCount(todos);
						return pending > 0 ? pending : null;
					},
					component: (props) => (0, react.createElement)(SummaryTab, {
						t,
						ctx: props.ctx,
						scope: props.scope,
						visible: props.visible
					})
				}));
				if (!registration.ok) {
					console.error(`${LOG} better-sidebar rejected registerTab; surface stays ${surface}`);
					if (surface === "none") registerOnNative(nativeRegistry);
					return false;
				}
				if (surface === "native") {
					releaseNative();
					console.info(`${LOG} surface=bar (handed over from native)`);
				} else console.info(`${LOG} surface=bar`);
				surface = "bar";
				boundBar = service;
				barDisposers = [
					registration.dispose,
					registerMemoryTab(service),
					registerEchoTab(service)
				];
				shadowDock();
				return true;
			};
			setOpenTab((seed) => {
				const service = boundBar;
				if (service === void 0) return;
				const open = service.openTab;
				if (typeof open !== "function") return;
				try {
					open.call(service, seed);
				} catch (error) {
					console.error(`${LOG} openTab wiring failed`, error);
				}
			});
			ctx.inject(["betterSidebar"], (scope) => {
				const service = scope.betterSidebar ?? (typeof scope.get === "function" ? scope.get("betterSidebar") : void 0);
				if (service === void 0) return;
				if (!bindBar(service)) return;
				const cleanup = () => cleanupBarScope(service);
				if (typeof scope.effect === "function") scope.effect(() => cleanup, "dsh-brief-sidebar: bar binding");
				return cleanup;
			});
			ctx.inject(["sidebarRightTabs"], (scope) => {
				registerOnNative(scope.sidebarRightTabs);
			});
			ctx.effect(() => () => {
				disposed = true;
				releaseBar();
				surface = "none";
				releaseNative();
			}, "dsh-brief-sidebar: surface cleanup");
			const slots = ctx.get("slots");
			let configFormsHandle;
			ctx.inject(["configForms"], (scope) => {
				const configForms = scope.configForms;
				if (slots === void 0 || configForms === void 0 || typeof configForms.get !== "function") return;
				configFormsHandle = configForms;
				/** Same face for both seats: the entry scope plus the applied-time binder. */
				const injectFactory = () => ({
					t,
					scope: configForms.get("dsh-brief-sidebar")
				});
				/** The slot core hands the component `unknown` props (registry typing). */
				const component = BriefSettingsCard;
				slots.inject("dsh-family.tab", () => slots.register({
					name: "dsh-family.tab",
					id: "brief-sidebar",
					order: 30,
					label: () => t("settings.title"),
					inject: injectFactory
				}, component));
				slots.inject("plugins.bundle.config", () => slots.register({
					name: "plugins.bundle.config",
					key: "dsh-brief-sidebar",
					inject: injectFactory
				}, component));
			});
			if (slots !== void 0) ctx.effect(() => claimFamilyHostIfOrphaned(slots, () => {
				try {
					return slots.entries("settings.section").some((e) => String((e.options ?? {}).id ?? "") === "dsh-family");
				} catch {
					return false;
				}
			}, () => "起子插件设置", LOG, {
				id: "brief-sidebar",
				component: BriefSettingsCard,
				inject: () => ({
					t,
					scope: configFormsHandle?.get("dsh-brief-sidebar")
				})
			}), "brief: family host backstop");
			try {
				let nativeTabsAtApply = false;
				try {
					nativeTabsAtApply = ctx.get("sidebarRightTabs") !== void 0;
				} catch {
					nativeTabsAtApply = false;
				}
				console.info(`${LOG} env ${JSON.stringify({
					locale: locale !== void 0,
					barAtApply: boundBar !== void 0,
					nativeTabsAtApply: nativeTabsAtApply || nativeRegistry !== void 0
				})}`);
			} catch {}
		}
		//#endregion
		exports.TAB_ID = TAB_ID;
		exports.TAB_KIND = TAB_KIND;
		exports.TAB_ORDER = TAB_ORDER;
		exports.apply = apply;
		exports.inject = inject;
		return module.exports;
	}
});

//# sourceMappingURL=client.js.map