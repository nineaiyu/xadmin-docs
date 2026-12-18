# 开发规范与清单字段

> 写一个可被宿主安全加载、授权与运维的 xadmin 插件需要遵守的约定：清单 `xadmin.json` v2、`plugin.py` 契约、
> `PluginContext` 受控 API、扩展点 / 能力、路由 / 菜单 / 存储 / 种子、前端贡献与导入边界。
> 返回入口：[二开插件（总览）](../plugin) · 相关：[快速上手](./quickstart) · [信任、授权与隔离](./security)。

## 一、插件形态

| 形态 | 入口 | 落位方式 | 适用 |
| --- | --- | --- | --- |
| Runtime 插件（`inprocess`） | `plugin.py` 的 `register(ctx)` + 生命周期回调 | `plugins_runtime/<id>/` 或 `.xadminpkg`（`runtime install`） | 服务 / 扩展点 / 路由 / 菜单 / 存储 / 热更新 |
| Runtime 插件（`subprocess`） | `plugin.py` 顶层回调 + `import xadmin_host` | 同上（持久 worker） | 不受信代码、需硬超时 / 崩溃隔离 |
| Django 应用型插件 | `apps.py` / `models.py` / `views.py` / `seeds/` | `xadmin package install`（写入 `XADMIN_APPS`，变更需重启） | CRUD / 模型 / 迁移 / 菜单与权限点 |
| 前端 runtime 扩展 | `@xadmin-io/sdk` 的 `defineExtension` + `xadmin-ext` 构建产物 | `frontend/` 随归档安装到 `<extensions_dir>/<id>/<version>/` | 页面 / 顶栏动作 / 渲染器 / 卡片 |

## 二、清单 `xadmin.json`（schemaVersion 2）

| 字段 | 必填 | 说明 |
| --- | --- | --- |
| `schemaVersion` | 是 | 固定 `2` |
| `id` / `name` / `version` | 是 | 包 id 匹配 `^[a-z][a-z0-9_-]*$`；作 Django app label 时与 `backend.apps` 对齐 |
| `kind` | 是 | `official` / `third-party`；**`kind` 不参与授权**，信任等级由宿主判定 |
| `host` / `sdk` | 是 | 宿主 / SDK 版本区间（如 `>=6.0,<7`；`sdk.backend` 当前主版本 `1`） |
| `requires` | 否 | 包级依赖，按拓扑序加载；缺失 / 成环 / 不满足报 `203/206/207` |
| `contracts` | 否 | `provides` / `requires` 契约声明 |
| `modules` | 否 | 功能模块声明（等级、路由、WS、周期任务、菜单、权限点、归属、前端贡献） |
| `backend` | 否 | `apps`、`settingsSchema`、`appConfigs`、`assembly`、`order` |
| `frontend` | 否 | `package` / `mode`（`bundled` / `runtime`）/ `i18n` / `contributions` / `extensions` |
| `seeds` | 否 | 种子目录列表（如 `["seeds"]`） |
| `data` | 否 | 数据保留声明（默认 `retention="keep-on-disable"`、`purge="explicit"`） |
| `permissions` | 否 | 最小权限声明（字符串数组；重复 / 非法报 `103`；未知字段报 `102`） |
| `sandbox` | 否 | `mode`、`timeoutMs`、`maxConcurrency`、`circuitBreakerThreshold`、`resetMs`、`memoryMb`、`cpuSeconds` |
| `runtime` | 否 | `capabilities`、`seeds`、`requiresRestart`、`publicRoutes` |

**`runtime` 段**：

- `capabilities`：合法值 `routes` / `menus` / `storage` / `extensions` / `capabilities` / `events` / `i18n` / `hooks` / `frontend`；
  声明 `models` / `migrations` 报 `XADM-PKG-102`（模型 / 迁移走 Django-app 形态）。
- `seeds`：`[{collection, file, keyField?="key", overwrite?=false}]`，在 `load` / `enable` / 热更新 / 回滚回调前幂等灌入。
- `publicRoutes`：匿名路由 pattern 数组（camelCase），每项必须以 `^/api/xadmin-ext/<package_id>/` 开头，否则 `XADM-PKG-102`。
- `requiresRestart`：是否需重启生效（宿主有效值 = 显式声明或 `backend.apps` 非空）。

最小示例：

```json
{
  "schemaVersion": 2,
  "id": "acme_notes",
  "name": "Acme Notes",
  "version": "0.1.0",
  "kind": "third-party",
  "host": ">=6.0,<7",
  "sdk": { "backend": ">=1,<2", "frontend": "^1" },
  "backend": { "apps": [], "settingsSchema": "" },
  "frontend": { "mode": "runtime", "extensions": "acme-notes" },
  "runtime": { "capabilities": ["menus", "extensions", "frontend"], "publicRoutes": [] },
  "permissions": ["extension.register"],
  "sandbox": { "mode": "subprocess", "timeoutMs": 5000, "maxConcurrency": 4 }
}
```

> 模板 `fullstack-runtime` 默认 `sandbox.mode="subprocess"`；`inprocess` 仅受信插件显式选择
> （`XADMIN_PACKAGE_TRUSTED_INPROCESS=1`）。清单未知字段一律拒收（`XADM-PKG-102`）。

## 三、`plugin.py` 契约

**查找序**：描述符显式 `module` → `<root>/plugin.py` → `<root>/<package-id>/plugin.py` → `<root>/<backend.apps[0]>/plugin.py`；
均不存在则为声明式插件。

**回调职责**：

| 回调 | 执行位置 | 约束 |
| --- | --- | --- |
| `register(ctx)`（仅 `inprocess`） | 每个 web 进程本地 | 纯注册、幂等、快速；不得产生全局副作用 |
| `on_load` / `on_enable` / `on_disable` / `on_unload` | 进程本地（`subprocess` 经持久 worker） | 幂等；禁用 / 卸载时 `cleanup()` 逆序撤销注册 |
| `on_activate` / `on_deactivate` | 全局一次性副作用 | DB 控制面下同代次仅 leader 执行（`claim_activation` 单写） |
| `handle_hook(event, payload)` | 每次生命周期转换 | 异常隔离 |

**`inprocess` 受控 API（`PluginContext`）**：

| 方法 | 所需权限 | 说明 |
| --- | --- | --- |
| `provide_service(token, factory, ...)` | `service.register` | 插件本地 DI 服务（singleton / transient / scoped） |
| `resolve_service(token, ...)` | — | 先本地容器再宿主容器 |
| `register_extension(point_id, contribution_id, provider, ...)` | `extension.register` | 贡献扩展点（`priority` / `version` / `replace`），清理自动撤销 |
| `define_extension_point(point_id, ...)` | `extension.register` | 定义扩展点，清理时移除或恢复原定义 |
| `on_event(name, handler, ...)` | `event.subscribe` | 订阅领域事件，清理时撤销 |
| `provide_capability(name, provider, ...)` | `capability.register` | 登记单提供方能力 |
| `emit_event(name, payload, ...)` | `event.publish` | 广播领域事件（事务内 `on_commit` 延迟入箱） |
| `register_route(pattern, handler, methods=..., metadata=...)` | `route.register` | 强制保留前缀 `^/api/xadmin-ext/<package_id>/`；metadata 支持 `permission` / `public` |
| `register_menu(...)` / `register_menu_provider(...)` | `extension.register` | 向 `core.menu.provider` 贡献菜单 |
| `translate(key, ...)` | — | 读取包根 `locales/<lang>.json`（仅 JSON） |
| `storage` | `data.read` / `data.write` | 按 `(package_id, collection, key)` 隔离的 JSON 存储与 `seed` |
| `execute(fn, ...)` / `execute_remote(target, ...)` | — / `sandbox.spawn` | 在权限作用域 / 子进程沙箱执行 |

**`subprocess` 契约**：源码不在宿主进程导入（仅 AST 预检）；只调用 `on_load` / `on_enable` / `on_disable` /
`on_unload` / `on_activate` / `on_deactivate` / `handle_hook`，**不调用 `register(ctx)`、无 `PluginContext`**。
`on_load` / `on_enable` 可返回 `{"extensions": [...], "capabilities": [...], "events": [...]}` 声明式代理；
worker 内可 `import xadmin_host` 调用 `emit_event` / `register_extension` / `provide_capability` / `register_menu` /
`register_route` / `get_config`（参数与返回值须 JSON 可序列化，`context` 参数被丢弃）。

## 四、路由、菜单与存储

- **保留前缀**：`^/api/xadmin-ext/<package_id>/`，越界抛 `RuntimeRouteError`，不遮蔽宿主 URL。
- **鉴权**：默认登录；`metadata.permission` 配权限点（中间件校验，无权限 403，超管放行，支持 `*` / `prefix.*` 通配）；
  `metadata.public=true` 必须同时在清单 `runtime.publicRoutes` 声明（匿名放行）。`XADMIN_RUNTIME_ROUTE_AUTH=0`
  仅在 `DEBUG` 或 `XADMIN_DEV_MODE` 生效，其余环境忽略并告警。只读路由表：`GET /api/xadmin/plugins/routes`、`xadmin runtime routes [--json]`。
- **存储**：`context.storage` 按 `package_id` 隔离并深拷贝；默认内存后端，宿主可切 Django ORM 后端；`cleanup()` / 卸载不清数据，
  显式清理用 `storage.clear(collection)` 或 `xadmin runtime clear-storage <id> --confirm <id>`。
- **Django 应用型**：模型 / 迁移 / 种子走 `package install`；列表页遵循元数据协议（`BaseViewSet` + `SearchFieldsAction` +
  `SearchColumnsAction` + `table_fields`）；权限点落 `<app>/seeds/menu.json` + `menumeta.json`。

## 五、扩展点与能力

- **能力（Capability）**：单提供方 SPI（通知渠道 / AI 动作 / 审批渲染器 / 导出格式）。
- **扩展点（Extension Point）**：多贡献、按 `priority` 降序、异常隔离、主版本不一致需 `register_adapter` 适配。

9 个标准扩展点（全部 `stable`）：`core.lifecycle.hook`、`core.auth.policy`、`core.search.provider`、
`core.data.export_formatter`、`core.notification.channel`、`core.ai.action`、`core.approval.biz_renderer`、
`core.menu.provider`、`core.http.interceptor`。其中 `core.auth.policy` / `core.http.interceptor` 为敏感点，
第三方注册须宿主显式开启 `XADMIN_ENABLED_SENSITIVE_EXTENSION_POINTS`（否则 `XADM-PKG-410` 且无副作用）。
每个标准点在 `standard_points.py` 声明 `metadata.execution`（`timeoutMs` / `maxConcurrency` / `circuitBreaker` /
`breakerScope="contribution"` / `executor`），贡献级熔断键 `extension.<point_id>.<contribution_id>`。
详见 [API / CLI / 错误码速查](./api-reference) §标准扩展点。

## 六、前端贡献与导入边界

- 前端源码只依赖 `@xadmin-io/sdk`（兼容别名 `@/sdk/plugin`）；列表页 `RePlusPage`、只读 / 弹窗 `DataTable`、
  弹层 `addDialog` / `addDrawer`；样式用语义令牌，不写字面量字号 / 颜色 / 间距。
- runtime 扩展清单 `xadmin.extension.json` 由 `xadmin-ext` 构建生成（`entry.js` / `style.css` / `locales/*.json`，
  `files` 重算 SHA-256，可选 Ed25519 签名）；页面贡献 `pages` 键匹配 `^[a-z0-9][a-z0-9_./:-]*$` 且不含 `..`。
- 前端词条 `locales/{zh-CN,en}.yaml` 键对称；后端包级词条 `locales/<lang>.json` 键对称（仅 JSON）。
- **导入边界**：扩展源码与 `frontend/` 构建产物禁止 `@/`（`@/sdk/` 除外）、`@build/`、宿主模块与相对越界路径（`validate --deep` 报 `XADM-PKG-503`）。
- **四向对账**：菜单种子 `component` / `name` ↔ 前端 `pages` ↔ 权限点 ↔ 清单 / 种子必须一致（`XADM-PKG-504`）。

## 七、开发自检清单

1. `xadmin package validate <目录> --deep --json`：0 问题（默认严格，含延迟导入 / 四向对账）。
2. `xadmin dev <目录> --once --json`：`ok=true`、`state="enabled"`、`problems=[]`。
3. 只从 `xadmin.sdk` / `common.plugin_sdk` 公共面导入；不写宿主内部路径。
4. 清单只声明最小权限；`subprocess` 插件不依赖 `PluginContext`。
5. 发布前跑 `xadmin package build` → `verify` → `runtime install` → `package grant` → `runtime enable` → `runtime health`。
