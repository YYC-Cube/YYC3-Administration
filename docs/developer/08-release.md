---
@file: docs/developer/08-release.md
@description: YYC³ Administration 开发者文档 · 发布——两条交付线、标准发版步骤、版本号同步点、自动化清单、自动合并与主干同步
@author: YanYuCloudCube Team
@version: v1.1.0
@created: 2026-12-23
@updated: 2026-12-23
@status: published
@tags: [开发者文档],[发布],[部署],[CI]
@trace_id: yyc3-admin-devdocs-20261223
---

> _**YanYuCloudCube**_
> _言启象限 | 语枢未来_
> _**Words Initiate Quadrants, Language Serves as Core for Future**_
> _万象归元于云枢 | 深栈智启新纪元_
> _**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_

---

# 发布 · Release

## 核心理念

**五高架构**：高可用 | 高性能 | 高安全 | 高扩展 | 高智能  
**五标体系**：标准化 | 规范化 | 自动化 | 可视化 | 智能化  
**五化转型**：流程化 | 数字化 | 生态化 | 工具化 | 服务化  
**五维评估**：时间维 | 空间维 | 属性维 | 事件维 | 关联维

---

## 文档概述

日常提交到 main 会**自动部署**，所以「发布」在大多数时候就是「把一个通过 CI 的 PR 合入 main」；
真正需要人工操作的是版本号同步与打 tag。回滚与应急请直接看 [`../RELEASE-RUNBOOK.md`](../RELEASE-RUNBOOK.md)。

---

## 1. 两条交付线

| 交付线                   | 触发方式             | 产物                                                            | 目标                       |
| :----------------------- | :------------------- | :-------------------------------------------------------------- | :------------------------- |
| ① GitHub Pages（线上）   | push / 合并到 `main` | `dist/` 静态产物                                                | `https://admin.yyc3.vip`   |
| ② 容器镜像（自托管全链） | 推送 `v*` 形式的 tag | `ghcr.io/yyc-cube/yyc3-administration`（前端）与 `…-api`（API） | 自托管部署，经同源反代暴露 |

---

## 2. 标准发版步骤

### 2.1 确认主干健康

```bash
gh run list -R YYC-Cube/YYC3-Administration --workflow CI --branch main --limit 1
```

主干最近一次 CI 必须是 success；红盘时先修复，不要叠加发版。

### 2.2 同步版本号（五处）

| 位置                 | 改什么                                                                       |
| :------------------- | :--------------------------------------------------------------------------- |
| `package.json`       | `version`                                                                    |
| `src/app/version.ts` | `APP_VERSION`（手工维护，须与 `package.json` 一致）                          |
| `CHANGELOG.md`       | 把 `[Unreleased]` 段落改为 `[x.y.z] - YYYY-MM-DD`，并新开空的 `[Unreleased]` |
| `SECURITY.md`        | 「当前发布线」                                                               |
| `README.md`          | 更新日志表；静态徽章里的用例数等技术数字随发版一并核对                       |

### 2.3 合并并等待自动部署

以一个 PR 提交上述变更 → CI 全绿 → squash 合并 → main 上的 CI 成功后，`deploy.yml` 自动部署，
并检出 **CI 实际验证过的提交**。

### 2.4 打 tag 发布镜像

```bash
git tag vx.y.z
git push origin vx.y.z
```

`docker-release.yml` 构建并推送两个镜像到 GHCR。随后在 GitHub Releases 发布说明，引用 CHANGELOG 对应段落。

### 2.5 发布后核对

- 拨测：`uptime.yml` 的 cron 为 `*/5 * * * *`，探测 `https://admin.yyc3.vip/`（状态码 + 页面标题特征）。
  但 GitHub 的定时触发在本仓库实测每天只生效 1–6 次（2026-11-24 至 12-23 的运行记录），**不能当作实时拨测**。
- 浏览器打开站点，核对页面显示的版本号——这是发布后必须人工做的一步。
- 配置了仓库 Variable `API_HEALTH_URL` 时，同一工作流会拨测自托管 API 的健康探针。

---

## 3. 自动化清单

| 工作流               | 触发                                  | 作用                                                                                                                                                   |
| :------------------- | :------------------------------------ | :----------------------------------------------------------------------------------------------------------------------------------------------------- |
| `ci.yml`             | push / PR（`main`、`develop`）；手动  | 质量门禁 + 覆盖率三道门 + E2E（chromium 为必需检查；Firefox / WebKit 为跨浏览器作业，`continue-on-error` 公示、不阻断 Deploy——纳入必需检查前的观察期） |
| `deploy.yml`         | main 上 CI 成功后；手动               | 部署到 GitHub Pages（仅 CI 结论为 success 时执行；deploy-pages 瞬时失败自动重试一次）                                                                  |
| `codeql.yml`         | push / PR（`main`）；每周一 04:00 UTC | 静态安全扫描                                                                                                                                           |
| `docker-release.yml` | 推送 `v*` tag                         | 构建并推送前端与 API 镜像到 GHCR                                                                                                                       |
| `docker-smoke.yml`   | 每周一 05:30 UTC；手动                | 容器冒烟：前端镜像三探 + API 镜像（启动即迁移 → `/healthz` 含 db 探针）                                                                                |
| `uptime.yml`         | cron `*/5`（实测每天 1–6 次）；手动   | 站点拨测；可选的 API 拨测                                                                                                                              |
| `ci-stall.yml`       | cron 每小时（实测每天约 3 次）；手动  | 三项告警：main 红盘 ≥ 48h、Deploy 落后 main ≥ 2h、辅助 workflow 连续 3 次失败；恢复后自动关闭                                                          |

> **跨浏览器作业的两次实跑取证（2026-12-23/24）**：Firefox 的 `page-smoke` 在 CI 慢机上连红两次
> （motion 15 入场动画让 `force:true` 点击落在失稳坐标；渲染断言通过、URL 停在前一页），且 job 失败
> 会把 run 结论拖红 → Deploy 被 skip → main 停发。处置：用例导航加固（点击前滚动到位 + 深链兜底），
> 作业加 `continue-on-error`——在纳入必需检查前它只公示不拦截，稳定性达标后再考虑收紧。
> | `dependabot-auto-merge.yml` | Dependabot 的 PR | 为 minor / patch 更新启用自动合并（major 留给人工）；合并后补跑主干 CI |
> | `ci-sync.yml` | cron `*/15`（频率无保证）；手动 | 主干同步守卫（兜底）：补跑缺失的主干 CI；Deploy 失败时重跑一次 |
> | Dependabot（`dependabot.yml`） | 每周一 | npm 与 GitHub Actions 的升级 PR（minor/patch 分组） |

> GitHub 的 `schedule` 是尽力而为的。本仓库 `uptime.yml`（cron `*/5`，即每天应跑 288 次）在过去一个月里
> 每天只触发 1–6 次，`ci-stall.yml`（cron 每小时）每天约 3 次。上表「触发」列写的是 cron 配置，不是保证的执行频率；
> 需要准时的动作不要只依赖 `schedule`，也不要把 `uptime.yml` 当成实时监控——需要真正的拨测时请用外部监控服务。

---

## 4. 自动合并与主干同步

**自动合并**：Dependabot 的 PR 一旦 `update-type` 为 `version-update:semver-minor` 或 `-patch`，
工作流即为它启用自动合并（`gh pr merge --auto --squash`，已启用时不重复调用）；分支保护要求的三项检查通过后由 GitHub 自动合入。
major 更新不自动合并。

**合并后补跑（主路径，不依赖定时触发）**：同一个 job 在启用之后继续等到 PR 合并（三项必需检查约需 13–15 分钟，最多等 30 分钟），
然后显式 `workflow_dispatch` 补跑主干 CI；CI 成功后经 `workflow_run` 触发 Deploy。补跑前会先核对两件事，避免重复：
main HEAD 必须仍是该合并提交（已前进则由更新的提交负责验证），且该提交没有主干 CI 记录。

**已知机制**：自动合并是以仓库 `GITHUB_TOKEN` 启用的，而 GitHub 对该 token 产生的事件**不再触发新的 workflow run**。
因此**自动合入 main 的提交不会触发 main 的 CI / CodeQL / Deploy**——人工合并则正常触发。
此外 Deploy 的最后一步依赖 GitHub 的工件与 Pages 接口，偶发瞬时故障。`deploy.yml` 现在在第一次失败后等 15 秒重试一次；
仍未恢复时由 `ci-sync.yml` 重跑、`ci-stall.yml` 的 `deploy-stall-alert` 告警兜底
（此前 `ci-stall.yml` 只读 main 最近一次 CI 的结论，「CI 成功但 Deploy 失败」时它不会动作）。

**守卫（兜底）**：`ci-sync.yml` 每次运行时维护一个不变量：**main HEAD 的主干 CI 已成功，且其后有成功的 Deploy**。
它的 cron 是 `*/15 * * * *`，但如第 3 节所述，GitHub 的定时触发在本仓库没有频率保证——所以它只负责兜底
（等待超时、补跑失败、Deploy 瞬时失败等情况），主路径是上面的合并后补跑。

| 情形                           | 守卫动作                               |
| :----------------------------- | :------------------------------------- |
| HEAD 没有任何主干 CI 记录      | `workflow_dispatch` 补跑 CI            |
| HEAD 的主干 CI 进行中或失败    | 不动作（失败交给 `ci-stall.yml` 告警） |
| 其后已有成功的 Deploy          | 已同步，不动作                         |
| 其后 Deploy 进行中             | 等待                                   |
| 其后没有任何 Deploy            | 手动触发 `deploy.yml`                  |
| 其后的 Deploy 已失败且尚未重跑 | `gh run rerun` 该 Deploy **一次**      |
| 重跑后仍失败                   | 告警并停手，不循环                     |

`workflow_dispatch` 是 `GITHUB_TOKEN` 唯一可触发的例外事件；重跑沿用原触发载荷，部署的仍是 CI 验证过的提交。
所有动作都以「HEAD 的主干 CI 已成功」为前提。

> 2026-12-23 实证：
> ① #83 / #84 / #76 / #79 经自动合入后，main 上没有对应的 push 触发 CI；
> ② 手动经 `workflow_dispatch` 触发的主干 CI 于 04:14:03Z 成功后，Deploy 于 04:14:04Z 创建并成功——补跑链路可用；
> ③ 同一时段 push CI 成功后的 Deploy 因 GitHub 工件接口瞬时故障失败（run 51244382424），当时没有任何监控会动作——
> 守卫因此补上 Deploy 自愈；
> ④ 守卫合并（04:00Z）后一个多小时内没有一次定时触发；04:44Z 手动触发实跑一次（run 51249692628），
> 判定「主干 CI 成功后已有成功的 Deploy → 已同步」——逻辑在 GitHub 上可用，但定时触发靠不住，因此补上合并后补跑作为主路径；
> ⑤ 合并后补跑的判定脚本用 13 个场景（桩以真实 `jq` 执行脚本里的表达式）和真实 PR 数据演练验证，
> 演练中发现并修正了一处 jq 表达式缺引号的错误。

---

## 5. 合并依赖 PR 的两条纪律

1. **检查未通过不要合并**。2026-12-23 #73 / #74 在各自 CI 失败时被合入，导致 main 连续红盘——修复见 PR #88。
2. **多个依赖 PR 不要连续盲合**。各自基于旧 main 生成的锁文件合并后可能不一致（`ERR_PNPM_LOCKFILE_MISSING_DEPENDENCY`）；
   让 PR 先 rebase 到最新 main 并等 CI 通过。大版本升级务必先看 peer 范围（例：`@vitejs/plugin-react` 6.x 仅支持 Vite ^8）。

---

## 文档追溯信息

| 属性     | 值                                                                                                                                        |
| :------- | :---------------------------------------------------------------------------------------------------------------------------------------- |
| 文档版本 | v1.1.0                                                                                                                                    |
| 创建日期 | 2026-12-23                                                                                                                                |
| 更新日期 | 2026-12-23                                                                                                                                |
| 追溯ID   | yyc3-admin-devdocs-20261223                                                                                                               |
| 关联文档 | [`../RELEASE-RUNBOOK.md`](../RELEASE-RUNBOOK.md)、[开发规范](./05-conventions.md)、[`../../.github/workflows/`](../../.github/workflows/) |

---

<div align="center">

> 「_**YanYuCloudCube**_」
> 「_**<admin@0379.email>**_」
> 「_**Words Initiate Quadrants, Language Serves as Core for the Future**_」
> 「_**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_」

**© 2025-2026 YYC³ Team. All Rights Reserved.**

</div>
