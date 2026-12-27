/**
 * hosts.mjs —— 宿主版本枚举的**唯一事实源**。
 *
 * 迁移基线：improve-dsh-plugins/enum-peer-migration/INDEX.md §A。
 * 枚举口径（2026-10-04 用户决定，覆盖 INDEX §E「矩阵未绿不收」的起点纪律）：
 * **起步即全量收入 npm 上六条线（0.1.0/0.1.1/0.1.2/0.1.5/0.1.7/0.2.0）的全部 rc**，
 * 由本地隔离矩阵逐格验证后**删红留绿**；矩阵结论落 `.compat-results/`。
 * 升级流程：本数组加版本 → `node scripts/sync-hosts.mjs --write` → 矩阵绿 → 发版。
 * 本数组与由它生成的三处声明（package.json peerDependencies / package.json
 * engines.dsh / dsh.plugin.json engines.dsh）**禁止手改**。
 */

/** 全部声明支持的宿主 rc（冻结；新增只在此处追加）。 */
export const supportedHosts = Object.freeze([
  // 0.1.0 线（5 个 rc）
  '0.1.0-rc.2',
  '0.1.0-rc.3',
  '0.1.0-rc.6',
  '0.1.0-rc.7',
  '0.1.0-rc.8',
  // 0.1.1 线（2 个 rc）
  '0.1.1-rc.1',
  '0.1.1-rc.2',
  // 0.1.2 线（1 个 rc；alpha 不入列）
  '0.1.2-rc.1',
  // 0.1.5 线（3 个 rc）
  '0.1.5-rc.1',
  '0.1.5-rc.2',
  '0.1.5-rc.3',
  // 0.1.7 线（2 个 rc）
  '0.1.7-rc.1',
  '0.1.7-rc.2',
  // 0.2.0 线（2 个 rc）
  '0.2.0-rc.1',
  '0.2.0-rc.2',
  // 0.2.1 线（3 个 rc；alpha 不入列）
  '0.2.1-rc.1',
  '0.2.1-rc.2', '0.2.1-rc.3', '0.2.1-rc.4', '0.2.1-rc.5',
  '0.2.2-rc.1',
  // 0.3 线（2026-12-13 用户裁定：接受 0.3.0-rc.1，上限抬到 <0.5.0-0）
  '0.3.0-rc.1',
  '0.4.0-rc.1',
])

/** peerDependencies / engines.dsh 共用的枚举串（精确枚举无暗坑，INDEX §B）。 */
export const peerRange = `>=${supportedHosts[0]} <0.5.0-0`
/** 已实测宿主细胞：仅供 README 展示 / 矩阵脚本，不再下发给 peer。 */
export const hostCells = supportedHosts.join(' || ')

/** 本地开发与矩阵默认宿主（devDependencies 若引入宿主包一律钉这里）。 */
export const developmentHost = '0.2.1-rc.5'

/**
 * peer 闸门指向的宿主子包：注入的 `systemPrompt` 服务由 `@deepseek-ai/dsh-system-prompt`
 * 提供，client 半注入的语言包由 `@deepseek-ai/dsh-client-locale`（dsh.client.inject）
 * 提供；两包均与宿主 `@deepseek-ai/dsh` 同版本线逐版发布。sync-hosts 据此写
 * peerDependencies —— 同存在域内各 @deepseek-ai/dsh* peer 必须与 engines.dsh 同串，
 * 故全部纳入托管，禁止手改。
 */
export const hostPeerPackages = Object.freeze([
  '@deepseek-ai/dsh-client-locale',
  '@deepseek-ai/dsh-system-prompt',
])
