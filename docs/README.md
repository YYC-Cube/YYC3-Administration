---
@file: README.md
@description: YYC³ Administration 文档总索引——按「总览 · 架构 · 开发 · API · 测试 · 部署 · 运维 · 安全 · 贡献 · 变更日志 · 附录」组织的文档导航
@author: YanYuCloudCube Team
@version: v1.0.0
@created: 2026-12-23
@updated: 2026-12-23
@status: published
@tags: [文档索引],[README],[文档架构]
@trace_id: yyc3-admin-devdocs-20261223
---

> _**YanYuCloudCube**_
> _言启象限 | 语枢未来_
> _**Words Initiate Quadrants, Language Serves as Core for Future**_
> _万象归元于云枢 | 深栈智启新纪元_
> _**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_

---

# YYC³ Administration 文档总索引

## 核心理念

**五高架构**：高可用 | 高性能 | 高安全 | 高扩展 | 高智能  
**五标体系**：标准化 | 规范化 | 自动化 | 可视化 | 智能化  
**五化转型**：流程化 | 数字化 | 生态化 | 工具化 | 服务化  
**五维评估**：时间维 | 空间维 | 属性维 | 事件维 | 关联维

---

## 目录概述

本目录是 YYC³ Administration（React 18 + TypeScript + Vite 前端，Hono + PostgreSQL 自托管后端）的全部文档入口。
文档按用途分为十一类；每类先列「推荐入口」，再列该类的全部目录。

- **要动手写代码** → 从 [developer/README.md](./developer/README.md) 进入开发者文档（快速开始 → 环境配置 → 开发规范 → 构建测试 → 调试 → 发布）。
- **要了解系统怎么运转** → [developer/04-architecture.md](./developer/04-architecture.md)，再按需深入 `backend/` 的 ADR 与构建记录。
- **要上线或排障** → [RELEASE-RUNBOOK.md](./RELEASE-RUNBOOK.md)（发布 / 回滚 / 应急 / 数据库巡检）。
- **要贡献** → 仓库根目录的 [CONTRIBUTING.md](../CONTRIBUTING.md) 与 [SECURITY.md](../SECURITY.md)。

---

## 文档索引

> 图例：🧭 规范 · 🧩 模块 · 🎨 设计 · 🧪 质量 · 🔒 安全/治理 · 🚀 交付 · 🗄️ 归档 · 👨‍💻 开发者文档

### ① 总览

| 序号 | 文档名称                                                             | 描述                                                                | 标签            |
| :--: | :------------------------------------------------------------------- | :------------------------------------------------------------------ | :-------------- |
| 1.1  | [../README.md](../README.md)                                         | 项目主页：特性、徽章体系、架构图、快速开始（中英）                  | [README],[总览] |
| 1.2  | 本文件                                                               | 文档总索引                                                          | [文档索引]      |
| 1.3  | [YYC3-M07-Project-项目管理/](./YYC3-M07-Project-项目管理/)           | 项目管理文档（12 篇）：视觉概览、深度分析报告、执行计划、开源声明等 | [项目管理]      |
| 1.4  | [yyc3-family-ai-agents/README.md](./yyc3-family-ai-agents/README.md) | YYC³ 智能体族谱与 A2A 协同（53 个文件）                             | [智能体],[A2A]  |

### ② 架构

| 序号 | 文档名称                                                                             | 描述                                                          | 标签           |
| :--: | :----------------------------------------------------------------------------------- | :------------------------------------------------------------ | :------------- |
| 2.1  | [developer/04-architecture.md](./developer/04-architecture.md)                       | 系统架构说明：前端分层、后端分层、两条交付线、关键交互        | [架构]         |
| 2.2  | [backend/ADR-0001-backend-route.md](./backend/ADR-0001-backend-route.md)             | ADR-0001：后端路线（推翻 1.0.4 Supabase 决策）                | [ADR],[后端]   |
| 2.3  | [backend/ADR-0002-supabase-free-route.md](./backend/ADR-0002-supabase-free-route.md) | ADR-0002：排除 Supabase，改走自托管轻后端                     | [ADR],[后端]   |
| 2.4  | [backend/ADR-0003-pg15-dialect.md](./backend/ADR-0003-pg15-dialect.md)               | ADR-0003：数据库方言定为 PostgreSQL 15 + drizzle-orm          | [ADR],[数据库] |
| 2.5  | [backend/P0-DATA-INVENTORY.md](./backend/P0-DATA-INVENTORY.md)                       | P0：前端存储键实测总表、十域矩阵、M1 范围冻结                 | [后端],[P0]    |
| 2.6  | [backend/P2-DATA-MODEL.md](./backend/P2-DATA-MODEL.md)                               | P2：数据模型（6 表、约束、迁移与回滚）                        | [后端],[P2]    |
| 2.7  | [YYC3-M02-Navigation-导航系统/](./YYC3-M02-Navigation-导航系统/)                     | 复式导航系统设计规范、图标发光优化（2 篇）                    | [导航]         |
| 2.8  | [YYC3-M03-Theme-主题系统/](./YYC3-M03-Theme-主题系统/)                               | 双主题系统（Cyberpunk / Liquid Glass）设计与修复记录（10 篇） | [主题]         |
| 2.9  | [YYC3-M13-MultiEnd-多端适配/](./YYC3-M13-MultiEnd-多端适配/)                         | 多端适配开发者指南、实施报告、运维指导手册（3 篇）            | [多端],[PWA]   |

### ③ 开发

| 序号 | 文档名称                                                                 | 描述                                                                             | 标签          |
| :--: | :----------------------------------------------------------------------- | :------------------------------------------------------------------------------- | :------------ |
| 3.1  | [developer/01-quick-start.md](./developer/01-quick-start.md)             | 快速开始：前置要求、安装、三种启动方式、常用命令                                 | [快速开始]    |
| 3.2  | [developer/02-environment.md](./developer/02-environment.md)             | 环境配置：前端 `VITE_*` 与服务端变量全表、密钥生成                               | [环境变量]    |
| 3.3  | [developer/03-project-structure.md](./developer/03-project-structure.md) | 项目结构：目录树、模块职责、文件落位约定                                         | [项目结构]    |
| 3.4  | [developer/05-conventions.md](./developer/05-conventions.md)             | 开发规范：编码 / i18n / 双主题 / 提交约定与门禁                                  | [开发规范]    |
| 3.5  | [developer/07-debugging.md](./developer/07-debugging.md)                 | 调试：端口与代理、常见报错定位、测试与构建排障                                   | [调试]        |
| 3.6  | [YYC3-M01-Guidelines-开发规范/](./YYC3-M01-Guidelines-开发规范/)         | 编码规范基线：核心规范、编码规范 01/02、AI 编码规范、TypeScript 类型指南（5 篇） | [规范]        |
| 3.7  | [backend/P3-AUTH.md](./backend/P3-AUTH.md)                               | P3：认证设计（JWT、argon2id、CSRF、限流）                                        | [后端],[认证] |
| 3.8  | [backend/P4-CONTRACT.md](./backend/P4-CONTRACT.md)                       | P4：前后端契约层（zod schema、错误码映射）                                       | [后端],[契约] |
| 3.9  | [backend/M1-WIRING.md](./backend/M1-WIRING.md)                           | M1：前端接线（API 模式、数据面同步、同源代理）                                   | [后端],[M1]   |
| 3.10 | [backend/M2-BATCH1-DOC-SCOPES.md](./backend/M2-BATCH1-DOC-SCOPES.md)     | M2 批次一：通用域文档表与 doc-sync 作用域                                        | [后端],[M2]   |
| 3.11 | [backend/M2-DOMAIN-DRAFT.md](./backend/M2-DOMAIN-DRAFT.md)               | M2 批次三草案：业务域字段级建模（待修订）                                        | [后端],[M2]   |

### ④ API

| 序号 | 文档名称                                                         | 描述                                            | 标签         |
| :--: | :--------------------------------------------------------------- | :---------------------------------------------- | :----------- |
| 4.1  | [developer/10-api-reference.md](./developer/10-api-reference.md) | API 参考：端点、认证与 CSRF、错误信封、健康探针 | [API]        |
| 4.2  | [backend/P4-CONTRACT.md](./backend/P4-CONTRACT.md)               | 请求 / 响应 schema 的权威来源（代码即契约）     | [API],[契约] |

### ⑤ 测试

| 序号 | 文档名称                                                           | 描述                                                               | 标签        |
| :--: | :----------------------------------------------------------------- | :----------------------------------------------------------------- | :---------- |
| 5.1  | [developer/06-build-and-test.md](./developer/06-build-and-test.md) | 构建与测试：命令、覆盖率三道门与阈值阶梯、E2E 运行前提、CI 矩阵    | [测试],[CI] |
| 5.2  | [YYC3-M04-Testing-测试体系/](./YYC3-M04-Testing-测试体系/)         | 测试指南、测试套件、测试示例、测试说明、实现摘要、快速参考（6 篇） | [测试]      |

### ⑥ 部署

| 序号 | 文档名称                                             | 描述                                                                            | 标签            |
| :--: | :--------------------------------------------------- | :------------------------------------------------------------------------------ | :-------------- |
| 6.1  | [developer/08-release.md](./developer/08-release.md) | 发布：两条交付线、发布流程、自动合并与主干同步机制                              | [发布],[部署]   |
| 6.2  | [RELEASE-RUNBOOK.md](./RELEASE-RUNBOOK.md)           | 生产发布手册：检查单、发布 / 回滚、应急预案、数据库巡检                         | [发布],[运维]   |
| 6.3  | [../docker-compose.yml](../docker-compose.yml)       | 容器编排：app（GHCR 镜像）、server profile（api + db）                          | [Docker],[部署] |
| 6.4  | [../.github/workflows/](../.github/workflows/)       | 全部工作流（CI / Deploy / CodeQL / Docker / 拨测 / 告警 / 自动合并 / 主干同步） | [CI],[CD]       |

### ⑦ 运维

| 序号 | 文档名称                                                                                       | 描述                                         | 标签            |
| :--: | :--------------------------------------------------------------------------------------------- | :------------------------------------------- | :-------------- |
| 7.1  | [RELEASE-RUNBOOK.md](./RELEASE-RUNBOOK.md) §五–§六                                             | 应急预案、数据库巡检四查与恢复演练、已知缺口 | [运维]          |
| 7.2  | [backend/数据库生产闭环构建记录-2026-11-21.md](./backend/数据库生产闭环构建记录-2026-11-21.md) | 生产库投产记录（账号、迁移、巡检结论）       | [运维],[数据库] |
| 7.3  | [YYC3-M13-MultiEnd-多端适配/](./YYC3-M13-MultiEnd-多端适配/) 中的运维指导手册                  | 多端发布与缓存运维                           | [运维],[PWA]    |

### ⑧ 安全

| 序号 | 文档名称                                                     | 描述                                               | 标签              |
| :--: | :----------------------------------------------------------- | :------------------------------------------------- | :---------------- |
| 8.1  | [../SECURITY.md](../SECURITY.md)                             | 安全政策：支持版本、上报通道、响应时间线、安全架构 | [安全]            |
| 8.2  | [backend/P3-AUTH.md](./backend/P3-AUTH.md)                   | 认证与 CSRF 设计；越权演练结论                     | [安全],[认证]     |
| 8.3  | [developer/02-environment.md](./developer/02-environment.md) | 密钥与凭据的生成、存放与轮换约定                   | [安全],[环境变量] |
| 8.4  | [YYC3-闭环审核-报告建议/](./YYC3-闭环审核-报告建议/)         | 历次闭环审核报告、改进建议与会话日志               | [审核],[安全]     |

### ⑨ 贡献

| 序号 | 文档名称                                                                   | 描述                                            | 标签   |
| :--: | :------------------------------------------------------------------------- | :---------------------------------------------- | :----- |
| 9.1  | [../CONTRIBUTING.md](../CONTRIBUTING.md)                                   | 贡献指南：分支策略、代码规范、提交约定、PR 清单 | [贡献] |
| 9.2  | [../CODE_OF_CONDUCT.md](../CODE_OF_CONDUCT.md)                             | 行为准则（Contributor Covenant 2.1）            | [社区] |
| 9.3  | [../.github/PULL_REQUEST_TEMPLATE.md](../.github/PULL_REQUEST_TEMPLATE.md) | PR 模板                                         | [贡献] |
| 9.4  | [../.github/ISSUE_TEMPLATE/](../.github/ISSUE_TEMPLATE/)                   | Issue 模板（Bug / Feature / Question）          | [贡献] |
| 9.5  | [YYC3-M07-Project-项目管理/](./YYC3-M07-Project-项目管理/) 中的开源声明    | 开源许可与声明                                  | [开源] |

### ⑩ 变更日志与审核

| 序号 | 文档名称                                             | 描述                                           | 标签          |
| :--: | :--------------------------------------------------- | :--------------------------------------------- | :------------ |
| 10.1 | [../CHANGELOG.md](../CHANGELOG.md)                   | 变更日志（Keep a Changelog + 语义化版本）      | [变更日志]    |
| 10.2 | [YYC3-闭环审核-报告建议/](./YYC3-闭环审核-报告建议/) | 审核总结、改进建议、闭环大纲、会话日志（7 篇） | [审核],[报告] |

### ⑪ 附录与参考

| 序号 | 文档名称                                                                                                                                                                                                                                         | 描述                                              | 标签   |
| :--: | :----------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | :------------------------------------------------ | :----- |
| 11.1 | [design-references/](./design-references/)                                                                                                                                                                                                       | 设计参考：数据面一期 Runbook、edge-proxy 参考实现 | [设计] |
| 11.2 | [mvp-expansion/](./mvp-expansion/)                                                                                                                                                                                                               | 功能扩展规划、功能规格、实施计划（3 篇）          | [规划] |
| 11.3 | [YYC3-M05-Feature-功能模块/](./YYC3-M05-Feature-功能模块/)                                                                                                                                                                                       | 功能模块实现与交接文档（12 篇）                   | [功能] |
| 11.4 | [YYC3-M06-Fix-问题修复/](./YYC3-M06-Fix-问题修复/)                                                                                                                                                                                               | 问题修复集成与修复指南                            | [修复] |
| 11.5 | [YYC3-M08-Platform-平台集成/](./YYC3-M08-Platform-平台集成/)                                                                                                                                                                                     | 平台集成：用户指南、集成实现与清单                | [集成] |
| 11.6 | [YYC3-M09-Platform-客户系统/](./YYC3-M09-Platform-客户系统/)、[YYC3-M10-Platform-智能转型/](./YYC3-M10-Platform-智能转型/)、[YYC3-M11-Finance-财务管理/](./YYC3-M11-Finance-财务管理/)、[YYC3-M12-Salary-薪资系统/](./YYC3-M12-Salary-薪资系统/) | 客户系统、智能转型、财务、薪资专项文档            | [模块] |
| 11.7 | [archive/](./archive/)                                                                                                                                                                                                                           | 历史会话素材存档（24 个文件）                     | [归档] |
| 11.8 | [YYC3-Administration-trae-20260926/](./YYC3-Administration-trae-20260926/)、[YYC3-Administration-trae-20261018/](./YYC3-Administration-trae-20261018/)                                                                                           | 历史工具会话的现状审核与执行日志                  | [归档] |

> `YYC3-团队通用-标规文档/`（文档模版 `template_config.yaml`、开发标准、文档闭环规范等）为团队内部资料，已在 `.gitignore` 中排除，不随仓库分发。

---

## 文档规范

- **命名规范**：`{编号}-{阶段}-{模块}-{文档名称}.md`；开发者文档采用 `docs/developer/{两位序号}-{英文短名}.md`，标题用中文。
- **版本规范**：主版本.次版本.修订版本（如 v3.1.0）。
- **标签规范**：使用方括号包裹，如 `[标签1],[标签2]`。
- **版式规范**：每篇文档含元数据头（`@file` / `@description` / `@version` / `@tags` / `@trace_id`）、品牌头、核心理念、正文、文档追溯信息、品牌尾。
- **链接纪律**：文档内只链接仓库中真实存在的路径；数字（用例数、覆盖率、版本号）必须写明实测日期与来源。

---

## 文档追溯信息

| 属性     | 值                                                                                                                                           |
| :------- | :------------------------------------------------------------------------------------------------------------------------------------------- |
| 文档版本 | v1.0.0                                                                                                                                       |
| 创建日期 | 2026-12-23                                                                                                                                   |
| 更新日期 | 2026-12-23                                                                                                                                   |
| 追溯ID   | yyc3-admin-devdocs-20261223                                                                                                                  |
| 关联文档 | [开发者文档索引](./developer/README.md)、[审核总结与改进建议](./YYC3-闭环审核-报告建议/YYC3-Administration-审核总结与改进建议-2026-12-23.md) |

---

<div align="center">

> 「_**YanYuCloudCube**_」
> 「_**<admin@0379.email>**_」
> 「_**Words Initiate Quadrants, Language Serves as Core for the Future**_」
> 「_**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_」

**© 2025-2026 YYC³ Team. All Rights Reserved.**

</div>
