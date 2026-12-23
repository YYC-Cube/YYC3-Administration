---
@file: docs/developer/07-debugging.md
@description: YYC³ Administration 开发者文档 · 调试——端口与代理、按状态码定位、常见报错与排障步骤
@author: YanYuCloudCube Team
@version: v1.0.0
@created: 2026-12-23
@updated: 2026-12-23
@status: published
@tags: [开发者文档],[调试],[排障]
@trace_id: yyc3-admin-devdocs-20261223
---

> _**YanYuCloudCube**_
> _言启象限 | 语枢未来_
> _**Words Initiate Quadrants, Language Serves as Core for Future**_
> _万象归元于云枢 | 深栈智启新纪元_
> _**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_

---

# 调试 · Debugging

## 核心理念

**五高架构**：高可用 | 高性能 | 高安全 | 高扩展 | 高智能  
**五标体系**：标准化 | 规范化 | 自动化 | 可视化 | 智能化  
**五化转型**：流程化 | 数字化 | 生态化 | 工具化 | 服务化  
**五维评估**：时间维 | 空间维 | 属性维 | 事件维 | 关联维

---

## 文档概述

按「端口 → 状态码 → 报错原文」三条线索定位问题。每条都给出原因与处置，内容对照源码与 CI 日志核实（2026-12-23）。

---

## 1. 端口一览

| 端口  | 进程                 | 由谁启动                                | 说明                         |
| :---- | :------------------- | :-------------------------------------- | :--------------------------- |
| 3171  | Vite dev server      | `pnpm dev`                              | 前端开发；`/api` 代理到 8787 |
| 4173  | Vite preview         | `pnpm preview`                          | 默认端口；E2E 显式改用 5173  |
| 5173  | Vite preview（E2E）  | `playwright.config.ts` 的 webServer     | 用生产构建跑 E2E             |
| 8787  | Hono API             | `pnpm dev:server` / `pnpm start:server` | `PORT` 可改；`/healthz` 探针 |
| 55432 | PostgreSQL（容器栈） | `docker compose --profile server up -d` | 仅绑定 `127.0.0.1`           |
| 8080  | 前端容器（nginx）    | 同上                                    | GHCR 镜像                    |

> 前端请求同源的 `/api/*`，由 Vite 或反向代理去掉 `/api` 前缀后转发到 8787。浏览器里直接访问 `localhost:8787` 只应用于探活。

---

## 2. 按状态码定位（API）

| 状态 | 错误码                | 含义                             | 处置                                                                 |
| :--- | :-------------------- | :------------------------------- | :------------------------------------------------------------------- |
| 401  | `unauthorized`        | 会话缺失、过期或签名不符         | 重新登录；若所有人同时失效，检查 `JWT_SECRET` 是否被改动             |
| 401  | `invalid_credentials` | 用户名或密码错误                 | 核对凭据                                                             |
| 403  | `csrf_rejected`       | 写请求的 Origin 校验失败         | 把前端 Origin 加入 `API_ALLOWED_ORIGINS`；确认请求带 `Origin` 头     |
| 403  | `forbidden`           | 角色不足                         | 需要路由白名单内的角色（`viewer` / `agent` / `manager` / `admin`）   |
| 404  | `not_found`           | 资源不存在，**或不属于当前用户** | 属主作用域的设计行为；核对登录用户                                   |
| 409  | `conflict`            | 用户名或邮箱已被占用             | 更换或走登录                                                         |
| 422  | `invalid_input`       | 请求体未通过校验                 | 读响应体的 `issues[]`，`path` 为字段名                               |
| 429  | `rate_limited`        | 触发限流                         | 按 `retryAfterSec` 等待；本地演练可设 `AUTH_RATELIMIT_DISABLED=true` |
| 500  | `internal_error`      | 未捕获异常，响应不含堆栈         | 看 API 进程日志里的 `[server] unhandled:`                            |
| 503  | —                     | `/healthz` 返回 `degraded`       | 数据库不可达：核对 `DATABASE_URL`、确认 PG 已启动                    |

---

## 3. 常见报错

### 3.1 安装依赖

| 报错                                    | 原因                                                                                     | 处置                                                                                          |
| :-------------------------------------- | :--------------------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------- |
| `ERR_PNPM_NO_MATURE_MATCHING_VERSION`   | 目标版本发布不满 24 小时，被供应链冷却期（`minimum-release-age=1440`）拒绝               | 等一天，或按 `.npmrc` 注释在安装命令上显式覆盖；不要把冷却期全局关掉                          |
| `ERR_PNPM_FETCH_404`（某个 scope 的包） | 该 scope 在 `~/.npmrc` 中被路由到自定义镜像，而镜像上游取不到（例如私有镜像缓存了 404）  | 核对 `pnpm config get <scope>:registry`；需要时**临时**在项目 `.npmrc` 改走官方源，提交前还原 |
| `ERR_PNPM_LOCKFILE_MISSING_DEPENDENCY`  | 锁文件与 `package.json` 不一致，通常是多个依赖 PR 各自基于旧 main 生成锁文件后被一起合并 | `pnpm install --no-frozen-lockfile` 重新解析并提交锁文件；避免连续盲合依赖 PR                 |

### 3.2 构建与测试

| 报错                                                 | 原因                                                                                       | 处置                                                      |
| :--------------------------------------------------- | :----------------------------------------------------------------------------------------- | :-------------------------------------------------------- |
| `ERR_PACKAGE_PATH_NOT_EXPORTED … vite/internal`      | `@vitejs/plugin-react` 6.x 与被钉在 6.4.x 的 Vite 不兼容                                   | 保持 plugin-react 5.x（`dependabot.yml` 已忽略其大版本）  |
| `Module '"lucide-react"' has no exported member '…'` | lucide 1.x 移除了品牌图标等导出                                                            | 改用仍存在的图标，或删除未使用的导入                      |
| `failed to load config from vitest.config.ts`        | 多为上游依赖不兼容导致 Vite 无法加载配置                                                   | 先跑 `pnpm build` 复现，再查最近一次依赖变更              |
| 覆盖率门禁失败                                       | 某一维度低于阈值（S / F / L ≥ 85，B ≥ 84）                                                 | 为改动补测试；**不要下调阈值**（棘轮只升不降）            |
| E2E 浏览器启动失败                                   | Playwright 浏览器 revision 与 `@playwright/test` 版本不匹配                                | `pnpm exec playwright install`                            |
| E2E 大面积 `ERR_CONNECTION_REFUSED`                  | webServer 未就绪，或端口上残留了旧进程（配置为 `reuseExistingServer: true`，会复用旧服务） | 结束残留的 preview / API 进程后重跑                       |
| E2E 中 dev server 被 OOM 杀死                        | `page-smoke` 遍历全部页面触发全量编译                                                      | 配置已改用 `vite preview` 跑生产构建；不要改回 dev server |

### 3.3 接口

| 现象                                           | 原因                                                                       | 处置                                                           |
| :--------------------------------------------- | :------------------------------------------------------------------------- | :------------------------------------------------------------- |
| 注册 / 登录返回 `500 internal_error`           | `JWT_SECRET` 未配置或长度不足 32（签发会话时抛错）                         | 在 `.env` 设置 `JWT_SECRET=$(openssl rand -hex 32)` 后重启 API |
| 所有数据面请求 `500`，`/healthz` 为 `degraded` | 数据库未迁移或连接串有误                                                   | `pnpm db:migrate`；核对 `DATABASE_URL`                         |
| 写请求 `403 csrf_rejected`                     | 经 Vite 代理时 API 看到的 Host 是 `localhost:8787`，与浏览器 Origin 不同源 | `API_ALLOWED_ORIGINS=http://localhost:3171`                    |
| 前端能打开但登录后数据不落库                   | 前端未进入 API 模式                                                        | 构建期设置 `VITE_API_MODE=true`                                |

---

## 4. 排障顺序

1. **先探活**：`curl -s localhost:8787/healthz`——`db:false` 说明问题在数据库侧，与本 PR 的业务代码无关。
2. **再看进程日志**：API 的未捕获异常以 `[server] unhandled:` 开头；前端错误在未配置 Sentry 时只进浏览器控制台。
3. **区分两条数据路径**：未置 `VITE_API_MODE` 时数据只存浏览器本地（IndexedDB / LocalStorage），「接口没被调用」是预期行为。
4. **本地复现 CI**：按 [构建与测试](./06-build-and-test.md) 的顺序逐项执行，哪一步先红就查哪一步。
5. **依赖变更后全量验证**：大版本升级必须本地跑完 `typecheck → build → test`，CI 的 typecheck 通过不代表 build 能过。

---

## 文档追溯信息

| 属性     | 值                                                                                                                                                         |
| :------- | :--------------------------------------------------------------------------------------------------------------------------------------------------------- |
| 文档版本 | v1.0.0                                                                                                                                                     |
| 创建日期 | 2026-12-23                                                                                                                                                 |
| 更新日期 | 2026-12-23                                                                                                                                                 |
| 追溯ID   | yyc3-admin-devdocs-20261223                                                                                                                                |
| 关联文档 | [构建与测试](./06-build-and-test.md)、[环境配置](./02-environment.md)、[API 参考](./10-api-reference.md)、[`../RELEASE-RUNBOOK.md`](../RELEASE-RUNBOOK.md) |

---

<div align="center">

> 「_**YanYuCloudCube**_」
> 「_**<admin@0379.email>**_」
> 「_**Words Initiate Quadrants, Language Serves as Core for the Future**_」
> 「_**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_」

**© 2025-2026 YYC³ Team. All Rights Reserved.**

</div>
