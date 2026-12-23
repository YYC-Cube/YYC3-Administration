---
@file: docs/developer/06-build-and-test.md
@description: YYC³ Administration 开发者文档 · 构建与测试——本地复现 CI 的全部检查、覆盖率双口径与棘轮阈值、E2E 运行前提、CI 矩阵
@author: YanYuCloudCube Team
@version: v1.1.0
@created: 2026-12-23
@updated: 2026-12-23
@status: published
@tags: [开发者文档],[构建],[测试],[CI]
@trace_id: yyc3-admin-devdocs-20261223
---

> _**YanYuCloudCube**_
> _言启象限 | 语枢未来_
> _**Words Initiate Quadrants, Language Serves as Core for Future**_
> _万象归元于云枢 | 深栈智启新纪元_
> _**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_

---

# 构建与测试 · Build & Test

## 核心理念

**五高架构**：高可用 | 高性能 | 高安全 | 高扩展 | 高智能  
**五标体系**：标准化 | 规范化 | 自动化 | 可视化 | 智能化  
**五化转型**：流程化 | 数字化 | 生态化 | 工具化 | 服务化  
**五维评估**：时间维 | 空间维 | 属性维 | 事件维 | 关联维

---

## 文档概述

目标只有一个：**本地能把 CI 的每一道门禁原样跑一遍**。下文的数字均为 2026-12-23 实测，并标注来源。

---

## 1. 构建与静态检查

| 命令                | 实际执行                                        | 说明                                                               |
| :------------------ | :---------------------------------------------- | :----------------------------------------------------------------- |
| `pnpm typecheck`    | `tsc --noEmit`                                  | 覆盖 `src`、`server`、`tests`                                      |
| `pnpm build`        | `tsc -b && vite build`                          | 产物在 `dist/`；含 PWA 预缓存（实测 92 条，约 5.8 MiB）与 CSP 加固 |
| `pnpm lint`         | `eslint . --max-warnings 320`                   | 0 error；warning 总数不得超过 320（实测 89）                       |
| `pnpm format:check` | `prettier --check "src/**/*.{ts,tsx,css,json}"` | 只检查 `src/`                                                      |

- **CSP**：`vite.config.ts` 的 `csp-harden` 插件在构建期读取 `VITE_*` 变量加固内容安全策略——生产移除回环地址，
  配置了 `VITE_AI_PROXY_URL` 时把它的源注入 `connect-src`。
- **PWA**：`vite-plugin-pwa`（`registerType: 'autoUpdate'`）。

---

## 2. 单元测试与组件测试（Vitest）

```bash
pnpm test                        # 单次运行
pnpm test:watch                  # 监听模式
TEST_DATABASE_URL=<一次性数据库> pnpm test:server:integration   # 真库集成（见 2.2）
```

- **框架**：Vitest（jsdom 环境，`globals: true`），全局 setup 在 `tests/setup.ts`。
- **范围**：`tests/**/*.{test,spec}.{ts,tsx}`，排除 `tests/e2e/` 与 `*.integration.test.ts`。
- **规模**：94 个测试文件 / 1117 个用例，全部通过（2026-12-23 本地实测）。
- **后端测试**：路由 / 认证 / 加密 / 契约的数据库访问全部 mock，无需 PostgreSQL 即可运行；
  数据访问层（repositories）另有真库集成测试，见 2.2。

### 2.1 写测试的约定

| 约定                                                                                  | 说明                                                                                                 |
| :------------------------------------------------------------------------------------ | :--------------------------------------------------------------------------------------------------- |
| 渲染依赖全局 Provider 的组件，统一用 `renderWithProviders`（`@tests/helpers/render`） | 自动补齐 `I18nProvider` + `ThemeSwitcherProvider`（缺失即 throw）；`useApp` / `useContacts` 按需开启 |
| 测试间共享工具放 `tests/helpers/`，经 `@tests/*` 别名导入                             | ESLint 禁止跨目录相对导入；别名同时声明在 `tsconfig.json` 与 `vitest.config.ts`                      |
| 页面 / 组件的"能否挂载"用参数化渲染冒烟（见 `tests/features/*-render.test.tsx`）      | 真实 Provider 树下不抛错、内容非空、卸载无残留；Provider 缺失与渲染期空引用秒级暴露                  |
| 测试口令 / 密钥材料运行时派生或随机生成，不写凭据字面量                               | 安全扫描会把 `password: '<字面量>'` 判为硬编码凭据；仓库既有约定见 `tests/server/contract.test.ts`   |
| 逻辑模块（store / 数据层 / 工具）写行为测试，页面组件写渲染冒烟 + 关键交互            | 页面目录下的 `.ts` 逻辑模块在门禁分母内（见 §3）                                                     |

### 2.2 服务端真库集成测试

```bash
# 需要一个可随意建表 / 写数据的一次性 PostgreSQL；数据挂在随机命名的测试用户下，结束级联清理
TEST_DATABASE_URL=postgres://user:pass@127.0.0.1:5432/yyc3_it pnpm test:server:integration
```

- 配置：`vitest.integration.config.ts`（node 环境，只收 `tests/server/**/*.integration.test.ts`）。
- 覆盖：迁移幂等应用、users 小写归一 + 唯一索引、settings / docs 单文档 upsert 与 256KB 护栏、
  ai-configs CRUD 与单激活约束、chat 200 条 / 50 会话护栏、exportAll 不含 `password_hash`、
  属主隔离（他人资源 = 0 行受影响）、`assertUserId` 守卫、无连接串拒绝启动。
- 覆盖率门禁（只度量 `server/db/{client,repositories}.ts`）：语句 ≥ 95、分支 ≥ 85、函数 ≥ 95、行 ≥ 95；
  2026-12-23 实测 S 100% / B 88.46% / F 100%。
- 在 CI 里由 `e2e` job 执行（复用其 PostgreSQL service），未设置 `TEST_DATABASE_URL` 时该文件不会进入普通测试。

---

## 3. 覆盖率：三道门与阈值阶梯

覆盖率由 `@vitest/coverage-istanbul` 产出，按**层**分三道门，数字不要混用：

| 门                  | 命令                                               | 分母                                                    | 实测（2026-12-23）                        |
| :------------------ | :------------------------------------------------- | :------------------------------------------------------ | :---------------------------------------- |
| 前端 + 服务端逻辑层 | `pnpm test:coverage`                               | `src` 逻辑层 + `server/**` 逻辑层（页面 `.tsx` 不计入） | S 93.62% / B 86.68% / F 91.64% / L 95.41% |
| 整体（全口径）      | `pnpm test:coverage:all`                           | `src` + `server` 全量，仅入口脚本与数据访问层除外       | S 65.06% / B 50.32% / F 55.36% / L 66.09% |
| 数据访问层（真库）  | `TEST_DATABASE_URL=… pnpm test:server:integration` | `server/db/{client,repositories}.ts`                    | S 100% / B 88.46% / F 100% / L 100%       |

三道门都是**只升不降的棘轮**，阈值定义在 `vitest.config.ts` 与 `vitest.integration.config.ts`：

| 层                | 范围                                                   | 行业常见基线              | 本仓库阈值（S / B / F / L）     | 余量说明                                        |
| :---------------- | :----------------------------------------------------- | :------------------------ | :------------------------------ | :---------------------------------------------- |
| 服务端逻辑层      | `server/auth`、`crypto`、`contract`、`routes`、`app`   | 安全关键逻辑 ≥ 80%        | 90 / 80 / 85 / 90               | 实测 92.2 / 84.1 / 87.5                         |
| 数据访问层        | `server/db/client.ts`、`repositories.ts`               | 数据访问层 ≥ 90%          | 95 / 85 / 95 / 95               | 实测 100 / 88.5 / 100                           |
| 前端 + 服务端整体 | 逻辑层门的全局阈值（`server/**` 另按 glob 单列上表值） | 业务系统整体 ≥ 80%        | 85 / 84 / 85 / 85               | 分支取 84 为 CI 抖动留 ~0.9pp（配置注释有取证） |
| 全口径整体        | 含全部页面组件                                         | 整体 ≥ 60% 起步、持续棘轮 | 63 / 48 / 54 / 64               | 实测留 1.4–2.3pp；每批次至少 +1pp               |
| 页面交互          | Playwright                                             | 关键路径须有端到端用例    | Chromium 必需；Firefox / WebKit | 见 §4                                           |

**口径修订记录（2026-12-23）**

1. 此前 `server/**` 完全不在覆盖率分母里，实测仅 35.3% 语句；现纳入度量与门禁。
2. 页面目录原先整体排除（`src/features/**/pages/**`），连带把同目录的 `.ts` 逻辑模块
   （状态、数据、工具）也排出了度量；现只排 `.tsx` 页面组件。
3. 进程入口脚本（`server/index.ts`、`server/db/migrate.ts`）与 `src/main.tsx` 同等对待，
   由容器冒烟验证（启动即迁移 → `/healthz` `db:true`）。
4. 全口径此前"只公示、不设阈值"；现带下限棘轮——同日基线为 S 37.79% / B 24.00%，
   零覆盖文件 75 个 → 4 个（剩余：`left-panel-page.tsx`、`ndb-contacts-tab.tsx`、
   `task-modal.tsx`、`list-view.tsx`，共 228 条语句）。

> 门禁失败时请为改动补测试，**不要下调阈值**。
>
> **收集失败的兜底**：istanbul 收集异常时报告会是 `0/0` 且退出码为 0，阈值根本不会被求值
> （2026-12-23 在 git worktree 检出里实测踩中；主检出与 CI 正常）。CI 因此另有一道
> "覆盖率分母低于下限即失败"的步骤，本地若看到 `Unknown% (0/0)` 请换到主检出复跑。

---

## 4. E2E 测试（Playwright）

### 4.1 运行前提

1. `pnpm exec playwright install`（浏览器 revision 须与 `@playwright/test` 版本匹配）。
2. `.env` 中有可用的 `DATABASE_URL`（PostgreSQL）与 `JWT_SECRET`——M1 全链与越权演练需要真实 API 与数据库。

### 4.2 运行

```bash
pnpm test:e2e                                               # 桌面三项目（chromium / firefox / webkit）
pnpm test:e2e --project=chromium --workers=1                # 与 CI 必需门禁相同
pnpm test:e2e --project=firefox --project=webkit --workers=1  # 跨浏览器
E2E_MOBILE=1 pnpm test:e2e                                  # 额外带上移动端项目（按需，见 4.3）
pnpm test:e2e:ui                                            # UI 模式
pnpm test:e2e:report                                        # 打开 HTML 报告
```

`playwright.config.ts` 会自行启动两个 webServer（已启动则复用）：

| webServer | 启动命令                                                                    | 地址                            |
| :-------- | :-------------------------------------------------------------------------- | :------------------------------ |
| 前端      | `VITE_E2E=true VITE_API_MODE=true pnpm build && pnpm preview --port 5173`   | `http://localhost:5173`         |
| API       | `pnpm db:migrate && pnpm start:server`（放行 5173 的 Origin、关闭注册限流） | `http://localhost:8787/healthz` |

> E2E 跑的是**生产构建**（`vite preview`），不是 dev server——`page-smoke` 遍历全部页面，dev server 按需编译的内存峰值会被 OOM 杀死。
> 该构建同时注入 `MotionConfig reducedMotion="always"`（仅 `VITE_E2E=true` 生效，见 `src/main.tsx`）：motion 动画即时到位、
> 点击几何稳定——这是 CI 慢机上 firefox / webkit 时序型 flake 的治本措施（2026-12-23/24 取证，PR #101）。

### 4.3 规模

- **9 个 spec**：`authz-drill`、`chat-workflow`、`developer-workspace`、`i18n-audit`、`m1-full-chain`、`navigation-flow`、`page-smoke`、`settings-flow`、`window-bar-dnd`。
- **75 个用例：74 通过 + 1 跳过**（chromium 项目，主干 CI run 51224698123，2026-12-23）。跳过的是 `navigation-flow.spec.ts` 的 `E2E-NAV-006: 移动端导航`。
- **桌面三项目**（2026-12-23 本地 macOS 实测，`--workers=1`，无重试）：

  | 项目     | 结果   | 说明                                                         |
  | :------- | :----- | :----------------------------------------------------------- |
  | chromium | 74 / 1 | 唯一失败是 `File Explorer` 前置步骤（已修，见下）            |
  | firefox  | 73 / 1 | 唯一失败是全页遍历冒烟撞 30s 单例预算（已修：预算改为 120s） |
  | webkit   | 74 / 0 | —                                                            |

- **移动端项目按需启用**（`E2E_MOBILE=1`）：同一轮实测 Mobile Chrome 与 Mobile Safari **均为 11 过 / 62 败**。
  通过的是移动端适配用例；失败项全是桌面专属控件（侧栏、窗口标签页、Ctrl 快捷键）在移动视口下不可达导致的
  `click` 超时（约 11s/例，两个项目合计多跑约 25 分钟）。用例尚未按项目区分，故默认不启用，
  避免裸跑 `pnpm test:e2e` 落入必败陷阱；适配后移除该开关。
- **两处用例修订（2026-12-23）**：
  - `developer-workspace.spec.ts` 的 `File Explorer` 前置步骤：活动栏 Explorer 是"当前面板"的折叠开关，
    面板已展开时再点反而把它折叠（motion 15 升级时退出动画放大了该竞态，见 PR #91）。现以文件树实际可见性为准。
  - `page-smoke.spec.ts`：35 页挤在一个用例里，预算须与页数成正比。

---

## 5. CI 做了什么

`.github/workflows/ci.yml`，由 push 与 pull_request（目标 `main` / `develop`）触发：

**quality job（Node 22 × 24 矩阵）**，依次执行：

1. `pnpm install --frozen-lockfile`
2. Type check → Lint → Format check
3. Supply-chain audit：`pnpm audit --prod --audit-level high`
4. Dependency audit（仅 Node 22，不阻断）：全范围高危及以上告警写入 job summary 并打 warning
5. Dead code gate：`unimported`（未用依赖 = 0 且未引用文件 = 0）
6. Circular dependency gate：`madge --circular`
7. Unit tests with coverage（逻辑层棘轮门禁）
8. Coverage full scope（仅 Node 22：全口径棘轮门禁）并上传 `coverage/` 工件（保留 30 天）
9. Coverage sanity：覆盖率分母低于下限即失败（收集为空时阈值不会被求值，见 §3）
10. Build

**e2e job**（`needs: quality`，Node 22）：

- `postgres:15-alpine` service（映射到 5433）+ 测试专用 `JWT_SECRET`
- Server integration tests：`pnpm test:server:integration`（数据访问层真库门禁，复用同一 PostgreSQL）
- 以 `VITE_E2E=true VITE_API_MODE=true` 构建 → `db:migrate` → 预启动 API（8787）与 preview（5173）
- `pnpm test:e2e --project=chromium --workers=1`
- 上传 Playwright 报告（30 天）与测试结果（7 天）

**e2e-cross-browser job**（`needs: quality`，矩阵 firefox / webkit）：步骤同 `e2e`，只换浏览器项目。

**合并门槛**：分支保护要求 `quality (22)`、`quality (24)`、`e2e` 三项全部通过。
`e2e-cross-browser` 尚未列入必需检查——纳入前它只公示不拦截。

---

## 文档追溯信息

| 属性     | 值                                                                                                                                                                                                                                                       |
| :------- | :------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 文档版本 | v1.1.0                                                                                                                                                                                                                                                   |
| 创建日期 | 2026-12-23                                                                                                                                                                                                                                               |
| 更新日期 | 2026-12-23                                                                                                                                                                                                                                               |
| 追溯ID   | yyc3-admin-devdocs-20261223                                                                                                                                                                                                                              |
| 关联文档 | [构建命令与调试](./07-debugging.md)、[开发规范](./05-conventions.md)、[`../../vitest.config.ts`](../../vitest.config.ts)、[`../../playwright.config.ts`](../../playwright.config.ts)、[`../../.github/workflows/ci.yml`](../../.github/workflows/ci.yml) |

---

<div align="center">

> 「_**YanYuCloudCube**_」
> 「_**<admin@0379.email>**_」
> 「_**Words Initiate Quadrants, Language Serves as Core for the Future**_」
> 「_**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_」

**© 2025-2026 YYC³ Team. All Rights Reserved.**

</div>
