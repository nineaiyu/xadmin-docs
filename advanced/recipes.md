# 二开任务处方索引

> 按「**我要做什么 → 去哪篇 / 哪一节**」编排的二次开发索引：本站只做索引，**不复制实现细节**；
> 步骤、命令与样例一律以 xadmin-server 仓库文档为准（随代码发布、与实现同步）。
> 第一次动手建议先走 [30 分钟第一个模块](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/first-module-30min.md)；
> 本页用于上手之后的按任务查阅。

## 一、先读这几篇（全局认识）

| 文档 | 回答什么 |
| --- | --- |
| [30 分钟第一个模块](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/first-module-30min.md) | 从零建一个业务模块：建 app / 模型 → 注册 `XADMIN_APPS` → `generate_crud` → 菜单授权 → `doctor` 自检 |
| [扩展处方集（23 条）](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) | 按任务编号的步骤化处方（`R1`–`R23`）：场景 → 步骤 → 验证 |
| [组件手册（二次开发）](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/component-handbook.md) | 有哪些组件、每个组件怎么用 / 怎么配 / 往哪扩；含「表单选型判定」与前后端咬合点 |
| [框架能力速查（二开 CookBook）](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/framework-cookbook.md) | ViewSet 选型、内建 Action ↔ 前端 `BaseApi` 对照、覆写红线、前端契约 |
| [二开速查（场景 → 权威入口）](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/secondary-dev-quickref.md) | 上手之后的速查页：门禁清单、模块注册、契约同步、审批接入裁决 |
| [15 分钟插件](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-15min.md) · [插件机制与边界](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-development.md) | 独立分发、不改宿主源码的二开路线（本站速览见 [二开插件](./plugin)） |

## 二、按任务查处方

> 「去哪看」里的 `R1`–`R23` 是处方编号与标题（点开处方集后按编号查找对应小节）；
> 同一行其余文档是同一任务的权威展开或机制说明。

### 模型与接口

| 我要做什么 | 去哪看 | 关键点 |
| --- | --- | --- |
| 从零新建一个业务模块 | [first-module-30min.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/first-module-30min.md)（步骤 0–5） | `generate_crud` 一条命令产出四件套 + 前端页 + 菜单种子 |
| 给已有模块加一个字段（端到端） | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R1` 给已有模块加一个字段 | 模型 → 迁移 → 序列化器 `fields` / `table_fields` → `sync_field_permissions --update-seed --app <app>` → 重启进程 |
| 加一个自定义动作（`@action`）+ 前端按钮 | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R2` 加一个自定义动作 + 前端按钮 | docstring / summary 必写；`sync_menu_permissions` 登记权限点；hook 的 `auth` 补权限位 |
| 加一个非 CRUD 接口（自定义动作的放大版） | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R3` 加一个非 CRUD 接口 · [framework-cookbook.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/framework-cookbook.md) §三 | 优先 ViewSet + `@action(detail=False)`；返回统一 `ApiResponse` |
| 加搜索 / 筛选字段 | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R4` 加搜索/筛选字段 | FilterSet 声明过滤器，**同时**列入 `Meta.fields` |
| 大表关联字段走远程联想 | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R5` 大表关联字段走远程联想 | `PkMultipleFilter` / `suggestion_fields`，前端自动升级为联想选择 |
| 加导入导出能力 | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R6` 加导入导出能力 | ViewSet 混入 `ImportExportDataAction`；前端按 `auth.exportData` / `auth.importData` 显隐 |
| 枚举接入数据字典（文案可运营） | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R7` 枚举接入数据字典 | `DictChoiceField`，字典类型落所属应用 `seeds/` |
| 加软删除与回收站 | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R8` 加软删除与回收站 · [framework-cookbook.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/framework-cookbook.md) §四 | `SoftDeleteModel` 放 MRO 首位 + `RecycleBinAction`；批删走逐行看覆写红线 |
| 选 ViewSet 基类（只读 / 仅详列等） | [framework-cookbook.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/framework-cookbook.md) §二 ViewSet 选型 | `BaseModelSet` / `ListDeleteModelSet` / `DetailUpdateModelSet` / `OnlyListModelSet` |
| 覆写 `get_queryset` / `perform_destroy` / `batch_destroy` | [framework-cookbook.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/framework-cookbook.md) §四 常用覆写点 + 覆写红线 | 数据权限不可绕过；覆写必须附守护测试 |

### 前端页面

| 我要做什么 | 去哪看 | 关键点 |
| --- | --- | --- |
| 最小可用列表页（二开向，可复制片段） | 本站 [组件最小可用示例](/components/quick-start) | `defineListPage` + `RePlusPage`，只用 `@/sdk/plugin` 稳定面 |
| 定制列表列 / 搜索控件 / 表单（页面级） | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R9` 定制列表列 / 表单 · 本站 [页面容器与数据展示](/components/containers) | `listColumnsFormat` / `searchColumnsFormat` / `addOrEditOptions` |
| 新增 / 修改表单：元数据表单还是手写表单 | [component-handbook.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/component-handbook.md) §六 表单选型判定 | 标准 CRUD 走元数据表单；无模型元数据才手写并登记豁免 |
| 自定义 `input_type` 渲染器（全局级） | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R10` 自定义 `input_type` 渲染器 · [framework-cookbook.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/framework-cookbook.md) §六 新增 input_type 检查清单 | 四通道互不兜底；需在分类清单登记 |
| 加一个独立页面（非 RePlusPage） | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R11` 加一个独立页面 | 菜单 `component` 指向 `src/views` 下相对路径 |
| 加一个弹窗 / 抽屉 | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R12` 加一个弹窗 / 抽屉 · 本站 [表单、输入与弹层](/components/forms) | `addDialog` / `addDrawer`；先 `done()` 关弹层再刷新 |
| 补 i18n 词条 | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R13` 补 i18n 词条 | zh / en 同一路径成对补；重复 key 会白屏 |
| 页面内嵌表格选择器（选数据） | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R14` 页面内嵌表格选择器 | `RePlusSearch` / `api-search-*` / `fetchAllRows` |
| 按钮级 / 页面级权限判断 | [framework-cookbook.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/framework-cookbook.md) §六 权限 · 本站 [权限体系（速览）](./permission) | `usePageAuth` / `hasAuth("动作:组件名")` |
| 组件怎么选、怎么用 | [component-handbook.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/component-handbook.md) §4.1 要做什么 → 用哪个组件 · 本站 [组件库总览](/components/) | 扩展点总表 / 前后端咬合点见同文 §4.2 / §4.3 |
| 前端开发规范（页面范式 / 样式 / 门禁） | 本站 [客户端开发](/devguidelines/client) | |

### 平台能力（审批 / 通知 / 任务 / 裁剪 / AI / 插件）

| 我要做什么 | 去哪看 | 关键点 |
| --- | --- | --- |
| 业务接入审批流（提交 / 回写 / 流转） | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R17` 业务接入审批流 · [secondary-dev-quickref.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/secondary-dev-quickref.md) §4 审批接入 | 先按 [approval/README.md](https://github.com/nineaiyu/xadmin-server/blob/dev/packages/xadmin-approval/approval/README.md) 的双审批决策树裁决；提交用 `create_instance(biz_type, biz_id)` |
| 审批终态回写业务单（不改核心） | [plugin-15min.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-15min.md) 模板 B 审批终态回写业务单 | 在业务 app 自身 `config.py` 声明 `APPROVAL_BIZ_SYNCERS`；回写函数幂等、不改 `modifier` |
| 让 AI 助手可执行受限动作 | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R23` 加一个 AI 受限动作 · [plugin-15min.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-15min.md) 模板 C AI 受限动作 | `<app>/ai_declarations.py` 声明 `AI_ACTIONS`；权限双门 + 可审计 + 灰度开关 |
| 加定时任务 | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R15` 加定时任务 | `@register_as_period_task(module=...)` 放 `{app}/tasks.py`；重活声明 `TASK_ROUTES` |
| 加消息通知（业务 → 用户） | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R16` 加消息通知 | `@register_message` 消息类 + `.publish(is_async=True)` |
| 新增通知渠道（短信 / IM 服务商） | [notification-channels.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/notification-channels.md) · [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R16` | `notifications/backends/<name>.py` + 渠道枚举补项 |
| 对外投递 Webhook 事件 | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R18` 对外投递 Webhook 事件 | 先登记 `EVENT_CATALOG`，仅经 `emit_webhook_event` 发射 |
| 让模块可裁剪 | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R19` 让模块可裁剪 · 本站 [功能裁剪（模块化）](./module-trim) | `generate_module` + `config.yml` 的 `MODULE_*` |
| 二开插件（独立分发、不改宿主源码） | 本站 [二开插件](./plugin) · [三步接入指南](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-quickstart.md) · [plugin-15min.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-15min.md) | `xadmin package create --template` → `xadmin dev` 本地调试 → `xadmin package install`（路线 A）或 `xadmin runtime`（路线 B）；前端只用 `@/sdk/plugin` |
| 升级 / 发布收尾 | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R20` 升级 / 发布收尾 | `post_upgrade` + `doctor`；新增权限点 `sync_menu_permissions --update-seed` 入库 |

### 权限、字典与菜单

| 我要做什么 | 去哪看 | 关键点 |
| --- | --- | --- |
| 三层权限（API/菜单 + 数据行 + 字段列）怎么配 | 本站 [权限体系（速览）](./permission) · [permission.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/permission.md) | |
| 新增权限点 / 菜单种子 | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R2` · [menu-maintenance.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/menu-maintenance.md) | 权限点是数据：落所属应用 `seeds/menu.json` + `menumeta.json`；`sync_menu_permissions --dry-run` 期望「缺口 0 条」 |
| 字段权限白名单 | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R1` · [permission.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/permission.md) | 新增字段后 `sync_field_permissions --update-seed --app <app>`；白名单 fail-closed |
| 元数据协议（`search-columns` / `search-fields`） | [metadata-protocol.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/metadata-protocol.md) | 列表列 / 表单 / 搜索都由它驱动 |

### 验证与测试 / 交付门禁

| 我要做什么 | 去哪看 | 关键点 |
| --- | --- | --- |
| 后端单测 / 集成测试 | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R21` 后端测试 | 新功能 100% 携带测试 |
| 前端 E2E 补一条 | [recipes.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) `R22` 前端 E2E 补一条 · [e2e/README.md](https://github.com/nineaiyu/xadmin-client/blob/dev/e2e/README.md) | 改后端先跑 `*:fresh`；双浏览器共享库要求用例幂等 |
| 门禁清单（改代码前先知道会被什么拦） | [secondary-dev-quickref.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/secondary-dev-quickref.md) §1 门禁清单 | |
| 踩坑 / 静默失败 | [dev-pitfalls.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/dev-pitfalls.md) | 元数据 / 权限码 / 渲染器注册等高频坑 |

## 三、几篇权威文档怎么分工

| 我想…… | 读这篇 |
| --- | --- |
| 第一次动手建一个模块 | [30 分钟第一个模块](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/first-module-30min.md) |
| 按任务找步骤（加字段 / 加按钮 / 加任务……） | [扩展处方集](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/recipes.md) |
| 搞清楚某个组件是什么、怎么用 / 怎么配 / 往哪扩 | [组件手册](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/component-handbook.md) |
| 确认 ViewSet 覆写红线与前端契约 | [框架能力速查](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/framework-cookbook.md) |
| 理解某个机制的设计与边界 | [overview.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/overview.md) 与各机制篇章 |
| 完整文档索引 | [docs/README.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/README.md) |

## 四、本站延伸（速览与上手）

| 文章 | 内容 |
| --- | --- |
| [二开插件（不改宿主源码）](./plugin) | 15 分钟插件主路径与稳定 SDK 速览 |
| [组件最小可用示例（二开向）](/components/quick-start) | 列表页 / 弹层 / 只读表格的最小可复制片段与选型指引 |
| [权限体系（速览）](./permission) | 三层权限速览 |
| [表单上传协议（FormData v1）](./form-data-upload) | multipart 键格式契约 |
| [功能裁剪（模块化）](./module-trim) | 三级分层 / 发行预设 / 六层裁剪 |
| 新手五篇教程 | [后端操作](/example/new-app-api) · [前端操作](/example/new-app-client) · [添加菜单](/example/new-app-menu) · [添加权限](/example/new-app-data-permission) · [测试效果](/example/new-app-test) |
