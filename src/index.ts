/**
 * Node half of the brief sidebar plugin.
 *
 * The Cordis loader needs an entry point for the profile row; the browser half
 * (`./client`, served by `dsh-client-modules`) renders the summary tab.
 *
 * Since the summary upgrade, this half owns THREE behaviours:
 *
 * 1. contributing the `dshSummaryDeliverables` projection unit (see
 *    `./projection/register`), which folds successful mutation calls into a
 *    live produced-file feed. The contribution is optional —
 *    `registerDeliverablesProjection` waits for the `sessionProjections`
 *    service via `ctx.inject`, so a composition without the registry still
 *    loads this profile row and simply hides the deliverables section
 *    client-side.
 * 2. declaring the entry's `Config` schema — two `.volatile()` booleans,
 *    `showMemorySlots` and `showMemoryRecall`, that gate the summary tab's two
 *    memory sections (both come from `dsh-prime-memory` projections:
 *    `memorySlots` = hand-pinned resident conventions, default OFF; and
 *    `memoryRecall` = what this session actually injected, default ON). The
 *    value is read CLIENT-side through the `configForms` service; this half
 *    never reads it, the export exists so the host has a settings surface to
 *    validate and persist against (the DSH 0.1.7+ declarative-settings
 *    contract, same as dsh-thinking-levels).
 * 3. contributing the `dshSummarySkillUsage` projection unit, which folds the
 *    host's `skill` tool calls into "which skills did this session actually
 *    load". Same optional-contribution shape as (1), and the same reason for
 *    reading it off `tool/call.arguments`: the skill tool publishes no
 *    `presentationMeta` on any supported line (verified per tag from
 *    `dsh-v0.1.0-rc.8` to `dsh-v0.2.0-rc.2`), so the argument is the only
 *    durable fact about a skill load.
 * 4. contributing the `dshSummaryPlanFiles` projection unit, which folds reads
 *    and writes of the four codeplan artifacts under `.agents/plans/` plus the
 *    `/progress plan <slug>` binding. Same optional-contribution shape; the
 *    workspace `cwd` comes from the session header, so this half still reads
 *    no file itself.
 *
 * In particular this half still never touches the filesystem at load time: a
 * profile row is instantiated on the boot path, and a synchronous read there
 * would delay the host's startup. The fold is event-driven and stores paths
 * only.
 */
import type { Context } from '@deepseek-ai/cordis'
import z from '@deepseek-ai/schemastery'
import {
  registerDeliverablesProjection,
  registerPlanFilesProjection,
  registerSearchRefProjection,
  registerSkillUsageProjection,
} from './projection/register'
import { registerPlanRoute } from './plan-route'

/** Profile row identity. */
export const name = 'dsh-brief-sidebar'

/**
 * Composition-entry schema: the runtime switches the settings faces write
 * (family settings card + Plugins-page config card) and the summary tab's
 * memory sections read. `.volatile()` = editable at runtime without a plugin
 * remount; the defaults mirror {@link DEFAULT_SHOW_MEMORY_SLOTS} and
 * {@link DEFAULT_SHOW_MEMORY_RECALL} in the client.
 *
 * Why slots default off: a permanent "resident slots" card taught users to read
 * memory as resident, which is the opposite of relevance recall. The switch
 * stays there for anyone who wants the pinned list back.
 */
export const Config = z.object({
  showMemorySlots: z.boolean().default(false).volatile(),
  showMemoryRecall: z.boolean().default(true).volatile(),
  // 回响页签：默认开（它是本会话被召回段落的诚实面）；关掉 ⇒ 页签整页不出现，
  // 与记忆两个分区同一种控制方式（同一个开关面，不另造第二套）。
  showSpiritEcho: z.boolean().default(true).volatile(),
})

/**
 * Node-face apply. The loader hands the resolved entry config as the second
 * argument (volatile fields as live refs); this half has no server-side use
 * for it — the gate is consumed in the browser half.
 *
 * @param ctx - the host context the loader hands this profile row.
 */
export function apply(ctx: Context): void {
  registerDeliverablesProjection(ctx)
  registerSkillUsageProjection(ctx)
  // 搜索引用：本会话用 `advanced_search` 查了什么、取回了哪些来源。与技能一样
  // 是可选贡献：没有 sessionProjections 服务的组合不注册也不影响本行加载。
  registerSearchRefProjection(ctx)
  // 计划文件：本会话碰过的四件套产物 + `/progress plan <slug>` 绑定。
  registerPlanFilesProjection(ctx)
  // 计划目录有效性：需要 webServer/sessions 的可选路由；缺任一即不注册。
  registerPlanRoute(ctx)
}
