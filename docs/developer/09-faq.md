---
@file: docs/developer/09-faq.md
@description: YYC³ Administration 开发者文档 · 常见问题——启动、数据路径、CSRF、覆盖率口径、依赖安装、合并纪律等高频问答
@author: YanYuCloudCube Team
@version: v1.0.1
@created: 2026-12-23
@updated: 2026-12-23
@status: published
@tags: [开发者文档],[FAQ]
@trace_id: yyc3-admin-devdocs-20261223
---

> _**YanYuCloudCube**_
> _言启象限 | 语枢未来_
> _**Words Initiate Quadrants, Language Serves as Core for Future**_
> _万象归元于云枢 | 深栈智启新纪元_
> _**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_

---

# 常见问题 · FAQ

## 核心理念

**五高架构**：高可用 | 高性能 | 高安全 | 高扩展 | 高智能  
**五标体系**：标准化 | 规范化 | 自动化 | 可视化 | 智能化  
**五化转型**：流程化 | 数字化 | 生态化 | 工具化 | 服务化  
**五维评估**：时间维 | 空间维 | 属性维 | 事件维 | 关联维

---

## 文档概述

按提问频率排列的高频问题。每条答案都指向可核实的配置或源码；需要细节时顺着「详见」跳转。

---

## 启动与数据

**Q1：没有数据库能开发吗？**
能。只跑 `pnpm dev` 即可，应用进入本地演示模式，数据存在浏览器本地（IndexedDB / LocalStorage）。详见 [快速开始](./01-quick-start.md)。

**Q2：为什么我操作的数据没有进数据库？**
因为前端没有进入 API 模式。构建期设置 `VITE_API_MODE=true` 后，认证与数据同步才走自托管 API。详见 [环境配置](./02-environment.md)。

**Q3：接口都调通了，为什么写请求返回 403？**
`csrf_rejected`。经 Vite 代理时 API 看到的 Host 是 `localhost:8787`，与浏览器 Origin（`localhost:3171`）不同源，
需要在 `.env` 设 `API_ALLOWED_ORIGINS=http://localhost:3171`。详见 [调试](./07-debugging.md)。

**Q4：注册或登录返回 500？**
最常见的是 `JWT_SECRET` 未配置或长度不足 32；其次是数据库未迁移。先 `curl localhost:8787/healthz`，
再按 [调试](./07-debugging.md) 第 3 节处理。

---

## 测试与 CI

**Q5：覆盖率有好几个数字，哪个是真的？**
都是真的，口径不同——按层看三道门。`pnpm test:coverage`（逻辑层，约 93% 量级，2026-12-23 起含服务端）是 CI 必需门禁；
`pnpm test:coverage:all`（全口径，约 65% 量级）把业务页面计入分母，同样带下限棘轮；数据访问层由 PostgreSQL 真库集成测试
（`pnpm test:server:integration`）单独门禁。详见 [构建与测试](./06-build-and-test.md)。

**Q5b：本地跑覆盖率显示 `Unknown% (0/0)`，是不是没测到？**
不是。这是 istanbul 收集异常（在 git worktree 检出里会出现），而且此时阈值不会被求值、退出码仍是 0。
请换到主检出复跑；CI 另有"覆盖率分母低于下限即失败"的兜底步骤。

**Q6：CI 的 Type check 过了，为什么 Build 还是失败？**
类型检查不验证依赖的运行时兼容性。例如 `@vitejs/plugin-react` 6.x 的类型没问题，但运行时要 import `vite/internal`，
与被钉在 6.4.x 的 Vite 不兼容。依赖升级后请本地把 `typecheck → build → test` 全部跑完。

**Q7：本地 E2E 跑不起来？**
三个前提：`pnpm exec playwright install`；`.env` 有可用的 `DATABASE_URL` 与 `JWT_SECRET`；端口 5173 / 8787 上没有残留的旧进程
（配置会复用已存在的服务）。详见 [构建与测试](./06-build-and-test.md)。

**Q8：为什么 CI 只跑 chromium？**
`playwright.config.ts` 定义了 5 个浏览器 / 设备项目，CI 出于时长考虑只跑 `--project=chromium --workers=1`。本地可以跑全部项目。

---

## 依赖

**Q9：`pnpm install` 提示目标版本「太新」装不上？**
仓库启用了供应链冷却期：发布不满 24 小时的版本不会被解析（`minimum-release-age=1440`）。等一天，或按 `.npmrc` 注释在单次安装命令上显式覆盖。

**Q10：某个 scope 的包 404？**
该 scope 在你的 `~/.npmrc` 里被路由到了自定义镜像，而镜像上游取不到。核对 `pnpm config get <scope>:registry`；
需要时临时在项目 `.npmrc` 改走官方源，**提交前还原**。

**Q11：为什么 `package.json` 里写了 `pnpm.overrides` 却不生效？**
pnpm 11 不再读取 `package.json` 的 `pnpm` 字段。overrides、冷却期等配置的单一真源是 `pnpm-workspace.yaml`。

**Q12：Vite 为什么停在 6.x？**
为 vitest 组件渲染环境的稳定性，仓库用 overrides 把 vite 钉在 6.4.x。连带地，`@vitejs/plugin-react` 须保持 5.x
（6.x 仅支持 Vite ^8），`dependabot.yml` 已忽略其大版本升级。

---

## 协作与发布

**Q13：合入 main 后会自动上线吗？**
会。main 上 CI 成功后 `deploy.yml` 自动部署到 `admin.yyc3.vip`。所以**不要在检查未通过时合并**。详见 [发布](./08-release.md)。

**Q14：Dependabot 的 PR 被自动合并了，会自动上线吗？**
会，但不是靠合并事件本身。自动合并以仓库 `GITHUB_TOKEN` 启用，GitHub 不为该 token 产生的事件触发新的 workflow run。
所以 `dependabot-auto-merge.yml` 在同一个 job 里等到 PR 合并完成后，显式补跑主干 CI（CI 成功后自动触发 Deploy），最多等 30 分钟。
等待超时或 Deploy 瞬时失败时，由 `ci-sync.yml` 守卫兜底；该守卫靠定时触发，而 GitHub 的定时触发在本仓库每天只生效数次，不能单独依赖。详见 [发布](./08-release.md) 第 3、4 节。

**Q15：怎么新增一个页面 / 一个接口 / 一个测试？**
见 [项目结构](./03-project-structure.md) 第 4 节的落位约定。

**Q16：发现安全漏洞怎么上报？**
不要公开提 Issue，按 [`../../SECURITY.md`](../../SECURITY.md) 的渠道私密上报。

**Q17：本地 Node 版本有什么要求？**
项目文档约定 Node ≥ 22.13；CI 矩阵为 22 与 24。注意 lint-staged 17 要求 **Node ≥ 22.22.1**，否则提交时的 pre-commit 钩子会受影响。

---

## 文档追溯信息

| 属性     | 值                                                                                |
| :------- | :-------------------------------------------------------------------------------- |
| 文档版本 | v1.0.1                                                                            |
| 创建日期 | 2026-12-23                                                                        |
| 更新日期 | 2026-12-23                                                                        |
| 追溯ID   | yyc3-admin-devdocs-20261223                                                       |
| 关联文档 | [开发者文档索引](./README.md)、[调试](./07-debugging.md)、[发布](./08-release.md) |

---

<div align="center">

> 「_**YanYuCloudCube**_」
> 「_**<admin@0379.email>**_」
> 「_**Words Initiate Quadrants, Language Serves as Core for the Future**_」
> 「_**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_」

**© 2025-2026 YYC³ Team. All Rights Reserved.**

</div>
