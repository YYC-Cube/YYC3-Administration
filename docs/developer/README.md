---
@file: docs/developer/README.md
@description: YYC³ Administration 开发者文档索引——从快速开始到发布的完整开发路径
@author: YanYuCloudCube Team
@version: v1.0.0
@created: 2026-12-23
@updated: 2026-12-23
@status: published
@tags: [开发者文档],[文档索引],[README]
@trace_id: yyc3-admin-devdocs-20261223
---

> _**YanYuCloudCube**_
> _言启象限 | 语枢未来_
> _**Words Initiate Quadrants, Language Serves as Core for Future**_
> _万象归元于云枢 | 深栈智启新纪元_
> _**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_

---

# 开发者文档 · Developer Docs

## 核心理念

**五高架构**：高可用 | 高性能 | 高安全 | 高扩展 | 高智能  
**五标体系**：标准化 | 规范化 | 自动化 | 可视化 | 智能化  
**五化转型**：流程化 | 数字化 | 生态化 | 工具化 | 服务化  
**五维评估**：时间维 | 空间维 | 属性维 | 事件维 | 关联维

---

## 目录概述

本目录是参与 YYC³ Administration 开发的完整路径。十篇文档按「先跑起来 → 再看懂 → 最后规范地改」排列，
全部内容对照仓库源码与工作流核实（核实日期 2026-12-23）；数字均标注实测来源。

---

## 文档索引

| 序号 | 文档                                  | 读完后你能                                                     | 核实日期   |
| :--: | :------------------------------------ | :------------------------------------------------------------- | :--------- |
|  01  | [快速开始](./01-quick-start.md)       | 15 分钟内以三种方式把项目跑起来，掌握全部常用命令              | 2026-12-23 |
|  02  | [环境配置](./02-environment.md)       | 分清构建期 `VITE_*` 与服务端变量，知道每个变量的用途与消费位置 | 2026-12-23 |
|  03  | [项目结构](./03-project-structure.md) | 说清每个目录的职责，知道新页面 / 新接口 / 新测试该放在哪里     | 2026-12-23 |
|  04  | [架构说明](./04-architecture.md)      | 画出两条交付线、前后端分层与登录同步时序                       | 2026-12-23 |
|  05  | [开发规范](./05-conventions.md)       | 按项目约定写代码、走分支、提 PR，并知道每道质量门禁卡什么      | 2026-12-23 |
|  06  | [构建与测试](./06-build-and-test.md)  | 本地复现 CI 的全部检查，理解覆盖率三道门与 E2E 的运行前提      | 2026-12-23 |
|  07  | [调试](./07-debugging.md)             | 按端口、状态码、报错信息快速定位前端 / API / 测试问题          | 2026-12-23 |
|  08  | [发布](./08-release.md)               | 走完一次发版，理解自动合并与主干同步机制                       | 2026-12-23 |
|  09  | [常见问题](./09-faq.md)               | 直接查到高频问题的答案                                         | 2026-12-23 |
|  10  | [API 参考](./10-api-reference.md)     | 知道每个端点的认证要求、CSRF 规则与错误信封                    | 2026-12-23 |

---

## 延伸阅读

| 主题         | 入口                                                                           |
| :----------- | :----------------------------------------------------------------------------- |
| 编码规范基线 | [`../YYC3-M01-Guidelines-开发规范/`](../YYC3-M01-Guidelines-开发规范/)（5 篇） |
| 测试体系详解 | [`../YYC3-M04-Testing-测试体系/`](../YYC3-M04-Testing-测试体系/)（6 篇）       |
| 后端决策记录 | [`../backend/`](../backend/)：ADR-0001…0003、P0–P4、M1/M2 构建记录             |
| 生产运维     | [`../RELEASE-RUNBOOK.md`](../RELEASE-RUNBOOK.md)                               |
| 贡献流程     | [`../../CONTRIBUTING.md`](../../CONTRIBUTING.md)                               |
| 全量文档索引 | [`../README.md`](../README.md)                                                 |

---

## 文档规范

- **命名**：`{两位序号}-{英文短名}.md`，正文标题用中文，命令与代码保持原文。
- **数字纪律**：用例数、覆盖率、版本号必须写明实测日期；发版时同步更新。
- **链接纪律**：只链接仓库中真实存在的路径。
- **安全纪律**：文档中不出现真实密钥、令牌与内网拓扑；示例一律用占位符。

---

## 文档追溯信息

| 属性     | 值                                                          |
| :------- | :---------------------------------------------------------- |
| 文档版本 | v1.0.0                                                      |
| 创建日期 | 2026-12-23                                                  |
| 更新日期 | 2026-12-23                                                  |
| 追溯ID   | yyc3-admin-devdocs-20261223                                 |
| 关联文档 | [文档总索引](../README.md)、[快速开始](./01-quick-start.md) |

---

<div align="center">

> 「_**YanYuCloudCube**_」
> 「_**<admin@0379.email>**_」
> 「_**Words Initiate Quadrants, Language Serves as Core for the Future**_」
> 「_**All things converge in cloud pivot; Deep stacks ignite a new era of intelligence**_」

**© 2025-2026 YYC³ Team. All Rights Reserved.**

</div>
