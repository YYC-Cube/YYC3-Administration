---
@file: docs/developer/08-release.md
@description: YYC³ Administration 开发者文档 · 发布——两条交付线、标准发版步骤、版本号同步点、自动化清单、自动合并与主干同步
@author: YanYuCloudCube Team
@version: v1.0.0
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

- 拨测：`uptime.yml` 每 5 分钟探测 `https://admin.yyc3.vip/`（状态码 + 页面标题特征）。
- 浏览器打开站点，核对页面显示的版本号。
- 配置了仓库 Variable `API_HEALTH_URL` 时，同一工作流会拨测自托管 API 的健康探针。

---

## 3. 自动化清单

| 工作流                         | 触发                                  | 作用                                                             |
| :----------------------------- | :------------------------------------ | :--------------------------------------------------------------- |
| `ci.yml`                       | push / PR（`main`、`develop`）；手动  | 质量门禁 + E2E                                                   |
| `deploy.yml`                   | main 上 CI 成功后；手动               | 部署到 GitHub Pages（仅 CI 结论为 success 时执行）               |
| `codeql.yml`                   | push / PR（`main`）；每周一 04:00 UTC | 静态安全扫描                                                     |
| `docker-release.yml`           | 推送 `v*` tag                         | 构建并推送前端与 API 镜像到 GHCR                                 |
| `docker-smoke.yml`             | 每周一 05:30 UTC                      | 容器冒烟                                                         |
| `uptime.yml`                   | 每 5 分钟                             | 站点拨测；可选的 API 拨测                                        |
| `ci-stall.yml`                 | 每小时                                | main 连续红盘 ≥ 48 小时时建告警 Issue，恢复后自动关闭            |
| `dependabot-auto-merge.yml`    | Dependabot 的 PR                      | 为 minor / patch 更新启用自动合并（major 留给人工）              |
| `ci-sync.yml`                  | 每 15 分钟；手动                      | 主干同步守卫：补跑缺失的主干 CI；Deploy 失败时重跑一次（见下节） |
| Dependabot（`dependabot.yml`） | 每周一                                | npm 与 GitHub Actions 的升级 PR（minor/patch 分组）              |

---

## 4. 自动合并与主干同步

**自动合并**：Dependabot 的 PR 一旦 `update-type` 为 `version-update:semver-minor` 或 `-patch`，
工作流即执行 `gh pr merge --auto --squash`；分支保护要求的三项检查通过后由 GitHub 自动合入。major 更新不自动合并。

**已知机制与对策**：自动合并是以仓库 `GITHUB_TOKEN` 启用的，而 GitHub 对该 token 产生的事件**不再触发新的 workflow run**。
因此**自动合入 main 的提交不会触发 main 的 CI / CodeQL / Deploy**——人工合并则正常触发。
此外 Deploy 的最后一步依赖 GitHub 的工件与 Pages 接口，偶发瞬时故障；而 `ci-stall.yml` 只读 main 最近一次 CI 的结论，
「CI 成功但 Deploy 失败」时它不会动作。

`ci-sync.yml` 每 15 分钟维护一个不变量：**main HEAD 的主干 CI 已成功，且其后有成功的 Deploy**。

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
> 守卫因此补上 Deploy 自愈。

---

## 5. 合并依赖 PR 的两条纪律

1. **检查未通过不要合并**。2026-12-23 #73 / #74 在各自 CI 失败时被合入，导致 main 连续红盘——修复见 PR #88。
2. **多个依赖 PR 不要连续盲合**。各自基于旧 main 生成的锁文件合并后可能不一致（`ERR_PNPM_LOCKFILE_MISSING_DEPENDENCY`）；
   让 PR 先 rebase 到最新 main 并等 CI 通过。大版本升级务必先看 peer 范围（例：`@vitejs/plugin-react` 6.x 仅支持 Vite ^8）。

---

## 文档追溯信息

| 属性     | 值                                                                                                                                        |
| :------- | :---------------------------------------------------------------------------------------------------------------------------------------- |
| 文档版本 | v1.0.0                                                                                                                                    |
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
