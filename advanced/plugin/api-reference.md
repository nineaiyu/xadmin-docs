# API / CLI / 错误码速查

> 第三方开发者常用入口的速查页：SDK 导出、CLI 命令、HTTP 端点、9 个标准扩展点、问题码。
> 完整签名与字段以服务端仓库文档为准：
> [plugin-api-reference.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-api-reference.md) ·
> [CLI 与 HTTP 参考](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-api-reference-cli.md) ·
> [沙箱 / 权限 / 依赖](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-api-reference-sandbox.md) ·
> [生命周期与上下文](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-api-reference-lifecycle.md) ·
> [前端 SDK](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-api-reference-frontend.md)。
> 返回入口：[二开插件（总览）](../plugin) · 相关：[开发规范](./development) · [排障 FAQ](./faq)。

## 一、SDK 导出

- **后端**：`xadmin.sdk` / `common.plugin_sdk`（稳定面只增不删，后端 `PLUGIN_SDK_VERSION="1"`）：
  - DI：`ServiceContainer` / `ServiceScope` / `ServiceLifetime` / `get_container`
  - 扩展点：`ExtensionPointRegistry` / `ExtensionPointSpec` / `ExtensionHub` / `get_extension_hub` / `STANDARD_EXTENSION_POINTS` / `STABLE_EXTENSION_POINTS`
  - 沙箱：`SandboxPolicy` / `SandboxResult` / `CircuitBreaker` / `InProcessSandbox` / `SubprocessSandbox` / `SandboxManager`
  - 权限：15 个权限常量 / `PluginSecurityContext` / `PermissionPolicy` / `TrustResolver` / `require_permission`
  - 生命周期：`PluginRuntimeManager` / `PluginContext` / `PluginState` / `PluginStatus`
  - 路由 / 存储 / i18n：`RuntimeRouteRegistry` / `PluginStorage` / `StorageBackend` / `InMemoryStorageBackend` / `PackageTranslator`
  - 托管：`RuntimePluginHost` / `DjangoPluginStorageBackend`
- **前端**：`@xadmin-io/sdk`（兼容别名 `@/sdk/plugin`）提供 `defineExtension` / `registerExtension`、runtime 扩展加载 / 热重载 /
  卸载（`reloadRuntimeExtension` / `unloadRuntimeExtension`）、动态扩展点（`defineExtensionPoint` / `registerExtensionPoint` /
  `invokeExtensionPoint`）、页面注册 `getRegisteredPage` 与 RePlusPage / DataTable / 弹层等组件；构建由 `@xadmin-io/cli`（`xadmin-ext`）完成。
  错误码 `XADM-EXT-001~009`（`009` = 卸载 / 重置 / 外部 `options.signal` 取消，无副作用）。

## 二、CLI 命令

命令默认在宿主 `xadmin-server/` 下用 `uv run python manage.py xadmin ...` 或 `xadmin ...`；文件类命令零宿主可用；
`--json` 时 stdout 仅单个合法 JSON，退出码 `0`/`1`/`2`（成功 / 失败 / 用法）。

| 命令 | 用途 |
| --- | --- |
| `xadmin package create <name> --template fullstack\|fullstack-runtime\|backend\|adapter\|widget [--with-demo-model] [--dry-run] [--json]` | 生成骨架（`fullstack-runtime` 默认 `subprocess`） |
| `xadmin package validate <路径> [--host <ver>] [--deep] [--strict] [--json]` | 清单 / 深度校验（`--deep` 默认严格；`501/502/503/504`） |
| `xadmin package build <目录> --output <归档> [--frontend-dir <产物>] [--sign-key <私钥>] [--force] [--json]` | 构建 `.xadminpkg` |
| `xadmin package verify <归档> [--key <公钥>] [--trusted-keys <目录>] [--json]` | 校验归档与签名 |
| `xadmin package adopt <app> \| migrate-plugin <path> [--output <xadmin.json>] [--json]` | 存量 app / v1 清单迁移 |
| `xadmin package install <目录> [--dry-run] [--skip-migrate] [--skip-seeds] [--no-enable]` | Django 应用型安装（写 `XADMIN_APPS` / 迁移 / 种子 / 自检） |
| `xadmin package grant\|revoke\|grants <id> [<permissions...>] [--actor] [--reason] [--json]` | 托管包授权账本 |
| `xadmin package check [--host <ver>] [--json]` / `why <name> [--json]` / `settings [<id>] [--json]` | 兼容预检 / 归属反查 / 配置 Schema 诊断 |
| `xadmin dev <目录> [--once] [--json] [--interval <秒>]` | 独立运行时管理器加载 / 启用 / 热重载调试（不写库） |
| `xadmin dev init\|up\|clean [--dir <path>] [...]` | 最小工作区 / 开发宿主（无宿主 `manage.py` 走 Docker 最小运行时；`--runtime-image` / `--host-repo`） |
| `xadmin runtime list\|status <id>\|health\|verify <id>\|enable\|disable\|reload\|rollback\|install\|upgrade\|clear-storage\|remove` | 运行时托管全生命周期（`--dir` / `--json`） |
| `xadmin runtime routes [--json]` / `xadmin runtime metrics [--format prometheus\|json]` | 路由表 / 指标只读（Prometheus 文本或 JSON） |
| `xadmin distro plan\|build\|verify` / `export <lock> --output <tar.gz> [--artifacts <dir>]` / `inspect <tar.gz>` | Distro 锁与离线介质 |
| `xadmin extension list\|verify\|install\|remove\|pack\|publish` | 前端 runtime 扩展产物托管 |
| `xadmin_outbox list\|dispatch\|dead-letters\|replay [--limit] [--loop] [--interval] [--json]` | 领域事件出箱运维 |
| `xadmin-ext <source-dir> --out <out-dir> [--version x.y.z] [--minify] [--sign-key <pem>] [--key-id <id>]` | 独立前端扩展构建（`@xadmin-io/cli`） |

## 三、HTTP 管理端点

`/api/xadmin/plugins`（无尾斜杠，DRF 默认鉴权 + 菜单权限点，权限码挂 `SystemCodeGen` 页面；未登录 401、无权限 403）：

| 方法与路径 | 权限码 | 说明 |
| --- | --- | --- |
| `GET /api/xadmin/plugins` | `list:SystemCodeGen` | 只读列表（含 `integrity`） |
| `GET /api/xadmin/plugins/health` | `health:SystemCodeGen` | 健康快照 |
| `GET /api/xadmin/plugins/routes` | `routes:SystemCodeGen` | runtime 路由表只读快照 |
| `GET /api/xadmin/plugins/<id>` | `retrieve:SystemCodeGen` | 单插件详情 |
| `POST /api/xadmin/plugins/<id>/enable\|disable\|reload\|rollback\|remove` | `enable\|disable\|reload\|rollback\|remove:SystemCodeGen` | 启停 / 热重载 / 回滚 / 卸载（`remove` 需 `confirm=<id>`） |
| `POST /api/xadmin/plugins/install\|upgrade` | `install\|upgrade:SystemCodeGen` | `multipart` 上传 `file`（`.xadminpkg`，默认上限 20 MB） |

响应信封 `{code, detail, requestId, timestamp, data}`：成功 `code=1000`；失败 `code=1001`、`data.problems[]` 带问题码；
HTTP 状态 `XADM-PKG-301` → 404、`XADM-PKG-409` / `407` → 409、其余 400。前端扩展管理：`/api/xadmin/extensions-admin`
（`list|install|remove:ExtensionAdmin`）。

## 四、标准扩展点（9 个，全部 `stable`）

| 扩展点 | 用途 | `timeoutMs` / 并发 | 特殊治理 |
| --- | --- | --- | --- |
| `core.lifecycle.hook` | 生命周期钩子（install / enable / disable / uninstall / upgrade） | 5000 / 4 | — |
| `core.auth.policy` | 认证 / 授权策略（任一贡献显式拒绝即拒绝，含超管） | 1000 / 8 | `host_opt_in` + `risk=critical` |
| `core.search.provider` | 全局搜索提供方 | 800 / 4 | — |
| `core.data.export_formatter` | 导出格式器（`type` 非 xlsx/csv 时匹配） | 60000 / 2 | — |
| `core.notification.channel` | 通知渠道（`metadata.code` 必填，不扩 `BACKEND` 枚举） | 10000 / 4 | — |
| `core.ai.action` | AI 受限动作（参数 / 权限 / 审批） | 30000 / 4 | — |
| `core.approval.biz_renderer` | 审批业务渲染器（能力表回退） | 3000 / 4 | — |
| `core.menu.provider` | 动态菜单提供方 | 3000 / 4 | — |
| `core.http.interceptor` | HTTP 请求 / 响应拦截器（可短路 / 改写响应） | 2000 / 4 | `host_opt_in` + `risk=critical` |

所有标准点 `circuitBreaker=5`、`breakerScope="contribution"`、`executor="hub"`；熔断键 `extension.<point_id>.<contribution_id>`；
单次 ≥1000ms 告警慢调用。贡献按 `priority` 降序，主版本不一致需 `register_adapter`；应急旁路 `XADMIN_DISABLED_EXTENSION_POINTS`。

## 五、问题码速查

| 码 | 含义 |
| --- | --- |
| `001` | 参数 / 写盘 / 未知子命令 |
| `101` / `102` / `103` | 清单缺失或坏 JSON / 类型·必填·未知字段 / 身份·区间·权限名·sandbox 枚举非法 |
| `104` / `105` / `106` | 模块声明非法 / 相对路径非法 / contracts 非法 |
| `201` / `202` / `208` | 包 id / 模块 id / `backend.apps` 重复 |
| `203` / `204` / `205` | 依赖问题（缺失 / 版本 / 不满足） |
| `206` / `207` | 兼容区间不满足 / 依赖成环 |
| `301` | 目标不存在 |
| `401` / `402` / `403` | 归档损坏 / 校验和或本地完整性 / 签名或密钥失败 |
| `404` / `405` / `406` | 缺制品 / 漏洞审计或 distro 依赖阻断 / 锁文件非法 |
| `407` / `408` | 缺少或错误的 `--confirm` / 备份读取失败 |
| `409` | 操作失败 / 目标冲突 / 控制面写锁忙 |
| `410` | 插件越权（缺权限）或敏感点未 opt-in |
| `501` / `502` / `503` / `504` | 深度校验：导入边界（含延迟导入）/ 种子权限点 / 前端贡献·词条·导入边界 / 四向对账 |

## 六、关键环境变量

| 变量 | 默认 | 说明 |
| --- | --- | --- |
| `XADMIN_PLUGIN_STRICT_SECURITY` | 按环境判定（生产开启） | 严格模式开关（pytest / `DEBUG` 关闭） |
| `XADMIN_PLUGIN_WORKER_ISOLATION` | `auto` | worker 隔离：`auto` / `bwrap` / `off`（非法值告警回落 `off`） |
| `XADMIN_PLUGIN_WORKER_WRAPPER` | 空 | 运维隔离命令前缀（优先级最高） |
| `XADMIN_PLUGIN_LOCAL_VERIFY` | `strict` | 本地完整性复核：`strict` / `warn` / `off` |
| `XADMIN_PACKAGE_SIGNATURE_POLICY` | 按环境判定（生产 `signed-only`） | 归档签名策略：`signed-only` / `allow-unsigned` |
| `XADMIN_PACKAGE_TRUSTED_INPROCESS` | 空 | 设为 `1` 生成 `inprocess` 契约版本（仅受信插件） |
| `XADMIN_PACKAGE_AUDIT` / `XADMIN_PACKAGE_AUDIT_STRICT` | 空 | 构建时漏洞扫描 / 发现漏洞以 `405` 阻断 |
| `XADMIN_ENABLED_SENSITIVE_EXTENSION_POINTS` | 空 | 宿主显式开启的敏感扩展点（逗号分隔） |
| `XADMIN_DISABLED_EXTENSION_POINTS` | 空 | 应急旁路禁用扩展点 |
| `XADMIN_RUNTIME_ROUTE_AUTH` | 开启 | 设为 `0` 仅 `DEBUG` / `XADMIN_DEV_MODE` 生效，否则忽略告警 |
| `XADMIN_PLUGIN_RUNTIME_DIR` / `XADMIN_PLUGIN_RUNTIME_WATCH` / `XADMIN_PROCESS_ROLE` | `<PROJECT_DIR>/plugins_runtime` / 开启 / 按 argv | 运行时根目录 / watcher 开关 / 角色（仅 `web` 启动 watcher） |
| `XADMIN_PLUGIN_ARTIFACT_MAX_BYTES` / `XADMIN_PLUGIN_ARTIFACT_DIR` / `XADMIN_PLUGIN_ARTIFACT_SYNC_VERSION` | `8388608` / 空 / 开启 | 制品上限 / 目录回退 / 版本强收敛开关（`0` 关闭） |
| `XADMIN_RUNTIME_IMAGE` | `nineaiyu/xadmin-server:<VERSION>` | `dev up` 最小运行时镜像（`--runtime-image` 优先） |
| `XADMIN_EVENT_OUTBOX_ENABLED` / `MAX_ATTEMPTS` / `RETRY_BASE_SECONDS` / `LEASE_SECONDS` / `DISPATCH_INTERVAL_SECONDS` | 生产开启 / 5 / 5 / 300 / 1 | 领域事件出箱参数 |
