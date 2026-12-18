# 进阶开发（主题索引）

> 本站在线文档侧重安装部署与入门演示；**权威开发文档在 xadmin-server 仓库内**
> （随代码发布、与实现同步）。本页提供「按主题」的指针，正文只保留本站四篇进阶文章。

## 本站进阶文章

| 文章 | 内容 |
|------|------|
| [权限体系（速览）](./permission) | 三层权限（API/菜单 + 数据行 + 字段列）速览 |
| [第三方存储](./storages) | 阿里云 OSS / MinIO（S3 兼容）接入 |
| [表单上传协议（FormData v1）](./form-data-upload) | multipart 键格式契约（前端请求构造 / 后端解析） |
| [功能裁剪（模块化）](./module-trim) | 三级分层 / 发行预设 / 六层裁剪 |
| [二开插件（不改宿主源码）](./plugin) | 插件开发者专区入口：按角色选最短路径 + 15 分钟主路径 + 模板矩阵 + 权限 / 信任 / 签名 / 严格模式 + 错误码 |
| [快速上手（15 分钟）](./plugin/quickstart) | `fullstack-runtime` 从生成 → 本地校验 → 构建前端 → 统一归档 → 安装 / 授权 → 验收；零宿主命令与 `dev up` 最小运行时 |
| [开发规范与清单字段](./plugin/development) | `xadmin.json` v2、`plugin.py` 契约（`inprocess` / `subprocess`）、`PluginContext`、路由 / 菜单 / 存储 / 种子、扩展点与前端贡献 |
| [信任、授权与隔离](./plugin/security) | 信任等级与严格模式、授权账本与撤销收敛、worker 隔离与 bwrap 最小绑定、本地完整性、路由权限、深度校验与供应链 |
| [打包分发与运维](./plugin/distribution) | `.xadminpkg` 打包签名、离线介质、安装 / 升级 / 回滚 / 卸载与 HTTP 端点、出箱运维、兼容矩阵 / watch 预算 / 发布流水线 |
| [API / CLI / 错误码速查](./plugin/api-reference) | SDK 导出、CLI 命令、HTTP 端点、9 个标准扩展点（执行策略）、问题码与环境变量 |
| [排障与边界（FAQ）](./plugin/faq) | 按现象查原因与处置；`inprocess` vs `subprocess`、严格模式、签名、授权收敛、制品形态等常见疑问 |
| [二开任务处方索引](./recipes) | 按「我要做什么 → 去哪篇 / 哪一节」编排的二开索引：加字段 / 加按钮 / 列表页 / 表单弹层 / 审批接入与回写 / AI 动作 / 导入导出 / 权限与菜单 / 插件 / 测试门禁 |

## 按主题查权威文档（xadmin-server/docs）

| 主题 | 文档 |
|------|------|
| **二开主线（先读这四篇）** | [30 分钟第一个模块](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/first-module-30min.md) · [扩展处方集（23 条）](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) · [组件手册](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/component-handbook.md) · [框架能力速查](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/framework-cookbook.md) |
| **二开插件（独立分发）** | [15 分钟插件主路径](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-15min.md) · [插件机制与边界](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-development.md) · [示例分发包](https://github.com/nineaiyu/xadmin-server/blob/dev/examples/plugins/xadmin-demo-plugin/README.md) |
| 架构总览 / 选型 | [overview.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/overview.md) · [方案选型与对比.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/%E6%96%B9%E6%A1%88%E9%80%89%E5%9E%8B%E4%B8%8E%E5%AF%B9%E6%AF%94.md) |
| 元数据协议 | [metadata-protocol.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/metadata-protocol.md) |
| 三层权限（API/菜单 / 数据 / 字段） | [permission.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/permission.md) |
| 模块化与裁剪 | [模块化与功能裁剪.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/%E6%A8%A1%E5%9D%97%E5%8C%96%E4%B8%8E%E5%8A%9F%E8%83%BD%E8%A3%81%E5%89%AA.md) |
| 认证扩展（MFA / 第三方登录） | [mfa.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/mfa.md) · [oauth-login.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/oauth-login.md) |
| 目录同步（LDAP / SCIM） | [ldap-readiness.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/ldap-readiness.md) · [scim.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/scim.md) · [scim-idp-readiness.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/scim-idp-readiness.md) |
| 通知渠道（新增一个渠道） | [notification-channels.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/notification-channels.md) |
| 缓存与索引 | [cache.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/cache.md) |
| 错误码规范 | [exception-handling.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/exception-handling.md) |
| 开放平台 / Webhook | [open-platform/README.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/open-platform/README.md) · [open-platform/events.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/open-platform/events.md) |
| 陷阱清单（静默失败先查） | [dev-pitfalls.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/dev-pitfalls.md) · [框架开发遵循准则.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/%E6%A1%86%E6%9E%B6%E5%BC%80%E5%8F%91%E9%81%B5%E5%BE%AA%E5%87%86%E5%88%99.md) |
| 前端开发（xadmin-client 仓库） | [docs/README.md](https://github.com/nineaiyu/xadmin-client/blob/dev/docs/README.md) |
| 部署与运维 | [ops/deployment.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/ops/deployment.md) · [ops/runbook.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/ops/runbook.md) |
| 完整文档索引 | [docs/README.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/README.md) |
