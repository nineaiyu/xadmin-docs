# 排障与边界（FAQ）

> 按现象查原因与处置；先跑 `xadmin dev <目录> --once --json`（验证清单与生命周期）或
> `xadmin runtime health --json` / `xadmin runtime verify <id> --json`（验证托管状态与完整性）。
> 返回入口：[二开插件（总览）](../plugin) · 相关：[快速上手](./quickstart) · [信任、授权与隔离](./security)。

## 一、常见问题

| 现象 | 可能原因 | 处理 |
| --- | --- | --- |
| `dev` 退出码 1，`state="invalid"`，含 `XADM-PKG-101/102/103` | 清单缺失 / 坏 JSON / 字段或权限 / `sandbox` 声明非法 | 按问题码修正 `xadmin.json`，重跑 `xadmin package validate <目录> --json` |
| `state="failed"`，含 `XADM-PKG-409` 或 `PluginLoadError` | `plugin.py` 导入失败、回调抛错 / 超时 / 熔断，或回调缺权限抛 `XADM-PKG-410` | 看 stderr / `problems`；补 `permissions`；检查回调逻辑与沙箱超时 |
| `runtime enable` 报 `XADM-PKG-301` | 运行时根下没有该插件（或目录下无直接 `xadmin.json` / 清单非法） | 确认 `<root>/<package_id>/xadmin.json` 与 `runtime list --json` |
| `runtime` 报 `XADM-PKG-203/206/207` | `requires` 依赖缺失 / host 或 SDK 区间不匹配 / 依赖成环 | 补齐依赖插件、修正 `host` / `sdk.backend`、打破环 |
| `runtime install` 报 `XADM-PKG-409` | 目标已存在且未 `--force`，或状态文件 / 替换失败，或控制面写锁忙 | 升级用 `runtime upgrade`；重装加 `--force`；写锁忙等待前序操作结束 |
| `runtime install/upgrade` 报 `XADM-PKG-401/402/403` | 归档损坏 / 校验和或 sbom 不一致 / 签名或密钥失败；或生产 `signed-only` 下未签名 | 重建归档；核对 `--key` / `--trusted-keys`；签名或显式 `allow-unsigned`（不推荐生产） |
| `runtime verify` 或 `sync()` 报 `XADM-PKG-402`（`integrity=mismatch`） | 本地落位目录与 `.xadminpkg-checksums` 不一致（被改动 / 缺失 / 清单缺失） | 重新安装或升级；确认 `XADMIN_PLUGIN_LOCAL_VERIFY` 策略 |
| 插件路由返回 401 | 未登录；或 `XADMIN_RUNTIME_ROUTE_AUTH=0` 未生效 | 携带登录态 / 令牌 |
| 插件路由返回 403 | 用户缺少路由 `metadata.permission` 权限点；或匿名路由未在清单 `runtime.publicRoutes` 声明 | 授权权限点或补清单声明；超管放行 |
| 路由注册报 `RuntimeRouteError` | pattern 未使用保留前缀 `^/api/xadmin-ext/<package_id>/`，或 `public` 未在 `publicRoutes` 声明 | 改为保留前缀；补清单声明 |
| 注册 `core.auth.policy` / `core.http.interceptor` 抛 `XADM-PKG-410` | 敏感扩展点默认拒绝第三方注册 | 宿主配置 `XADMIN_ENABLED_SENSITIVE_EXTENSION_POINTS`；本地 `dev_mode=True` 免开关 |
| 生产环境全部受控注册报 `XADM-PKG-410` 或加载被拒绝 | 严格模式：未托管包空授权 fail-closed；`unverified` 非 subprocess / 非 dev 被拒绝；或 `install --enable` 先于 `grant` | 归档托管（`runtime install`）→ `package grant` 授权 → `runtime enable`；不受信代码改 `subprocess`；仅调试设 `XADMIN_PLUGIN_STRICT_SECURITY=0` |
| `runtime install --enable` 报 `XADM-PKG-410` 缺 `extension.register` | 严格模式下启用时立即加载，授权账本尚为空 | 先 `runtime install <pkg>`（不启用）→ `package grant <id> <permissions...>` → `runtime enable <id>` |
| 容器镜像里 `xadmin` 命令不存在 | 已发布 5.1.0 / 5.1.1 镜像早于插件运行时框架合入 | 使用包含插件框架的新版本镜像；本机可用工作区源码宿主或 `run_plugin_host_matrix.py` 验证 |
| 非超管访问官方包 403 | `kind="official"` 不授予 `*`，需宿主判定 `builtin` | 补齐清单 `permissions`，或由宿主配置 `XADMIN_OFFICIAL_PACKAGES` |
| `package validate --deep` 报 `501` | 包源码（含函数 / 类内延迟导入）import 了宿主内部 app 或 `common.core.*` 内部路径 | 改用 `xadmin.sdk` / `common.plugin_sdk` / `common.core.modules` 公共面 |
| `package validate --deep` 报 `502/503/504` | 种子 / 权限点对不上；前端缺源码、词条不对称或导入越界；菜单↔pages↔权限点↔清单不一致 | 补齐 `seeds/` 与词条；前端只从 `@xadmin.sdk` 导入；对齐菜单 `component` 与 `pages` key |
| `XADMIN_PACKAGE_AUDIT_STRICT=1` 构建报 `XADM-PKG-405` | 依赖漏洞审计发现高危项 | 升级依赖；或关闭严格审计（`XADMIN_PACKAGE_AUDIT=0`） |
| `xadmin dev` 正常但长驻服务未生效 | 关闭了 watcher（`XADMIN_PLUGIN_RUNTIME_WATCH=0`），或服务与 CLI 的 `XADMIN_PLUGIN_RUNTIME_DIR` 不一致 | 取消禁用并确认根目录一致，或 `runtime reload <id>` / 宿主 `sync()` |
| 修改 `plugins_runtime` 文件后服务未重载 | 关闭 watcher，或改动在忽略目录（`__pycache__` 等） | 开启 watcher 或手动 `runtime reload <id>` |
| 授权/撤销后运行中插件权限未变 | 未走 `package grant/revoke`，或非 DB 控制面（文件后端单进程语义） | 用 `package grant/revoke`；确认状态后端 `auto`/`db`；DB 下 `sync()` 按代次热重载 |
| 子进程插件 `register(ctx)` 无效 / 无 `PluginContext` | `subprocess` 不调用 `register` 且不提供 `PluginContext` | 改用 `inprocess`（受信），或用 `on_load/on_enable` 声明式代理 / `import xadmin_host` |
| 路线 A：菜单不出现 / 接口 404 | 未重启进程，或 `XADMIN_APPS` 未写入 | `xadmin package list --json` 检查 `registered`；重启服务进程 |
| 路线 A：非超管 403 | 权限点未入库 | `sync_menu_permissions --update-seed` → `load_init_json` → `--dry-run` 缺口 0 |
| `widget` 模板报 `XADM-PKG-001` | 缺前端仓根或与 `--no-frontend` 同用 | 传 `--frontend-root` 或放到同级 `xadmin-client`；去掉 `--no-frontend` |
| `dev up` 报 Docker 不可用 / `XADM-PKG-409` | 无宿主 `manage.py` 且 Docker CLI 不可用或镜像拉取失败 | 启动 Docker / OrbStack 并 `docker pull`；或 `--host-repo <xadmin-server 路径>` |
| `runtime metrics` / `runtime routes` / `distro export` 提示未知子命令 | 命令未接入或版本过旧 | 升级到包含对应子命令的版本，或先用 `runtime health --json`、`GET /api/xadmin/plugins/routes` 等既有入口 |

## 二、概念边界 FAQ

**`inprocess` 与 `subprocess` 怎么选？**
需注册扩展点 / 服务 / 能力、持有内存态或高频回调选 `inprocess`；不受信代码、需硬超时强杀或崩溃隔离选 `subprocess`。
`inprocess` 是进程内线程池，超时不能强杀线程，**不是安全沙箱**；`subprocess` 有环境白名单、rlimit 与默认 `auto` 的 bwrap
最小只读绑定（缺 bwrap 告警回退）。

**bwrap 模式一定可用吗？**
需要系统安装 `bwrap` 且允许 user namespace / 特权；普通受限容器可能报 `No permissions to create a new namespace`。
此时可用 `XADMIN_PLUGIN_WORKER_WRAPPER` 注入外部包装（bwrap / nsjail / docker run）或使用容器隔离；无 seccomp。

**严格模式在 `DEBUG=true` 下为什么关了？**
`runtime_strict_security_enabled()` 在 pytest / `DEBUG` / `DEBUG_DEV` 下关闭；启动日志会告警、`doctor` 的「插件运行时安全」
项会给出 `warn`。预发 / 生产请设 `XADMIN_PLUGIN_STRICT_SECURITY=1` 且 `DEBUG=false`。

**为什么我本地能加载，生产严格模式不行？**
生产严格模式要求：非 builtin 插件经归档安装成为托管包 + `package grant` 授权；`unverified` 插件必须 `subprocess`（或显式
`dev_mode`）；敏感扩展点另需宿主 opt-in。模板已默认 `subprocess`，按 [快速上手](./quickstart) 的归档 + 授权流程走即可。

**为什么签了名还报 `XADM-PKG-403`？**
验签需要可信公钥：`--key <公钥>` 优先，否则 `--trusted-keys <目录>`（默认 `<BASE_DIR>/extensions/trusted_keys/*.pub`，`keyId`
为文件名去 `.pub`）；归档带 `signature.ed25519` 时必须验签通过，策略 `signed-only` 下未签名归档直接拒绝。

**`grant` 之后为什么还要 `reload`？**
不需要手工重载：`grant` / `revoke` 会推进控制面代次，`sync()` 检测到代次变化后对已启用且已加载的包热重载；文件状态后端
为单进程语义，多进程部署请用 DB 控制面（`auto` / `db`）。

**`.xadminpkg` 里有什么？缺什么？**
包含包源码、`xadmin.json`、可选 `frontend/`、`checksums.txt`、`sbom.json`（锁文件优先解析依赖）与可选 `signature.ed25519`；
**不包含** wheel / 依赖闭包，installed 形态仍依赖宿主环境。生产发布用 `--sign-key` 签名并保留可信公钥。

**多宿主版本兼容矩阵覆盖什么？**
`plugin-compat-matrix.yml` 按 `--host-versions` 做多宿主**静态清单**校验（`host` / `sdk` / `requires` / 契约 / 模块依赖）；
按已发布制品构建的安装级矩阵需要制品环境，当前以 `host_versions` 输入占位。

## 三、延伸阅读

- 完整边界与限制：[plugin-limitations-and-roadmap.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-limitations-and-roadmap.md)
- 专项验证与复跑命令：[plugin-verification-and-roadmap.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-verification-and-roadmap.md)
- 安全与信任架构：[plugin-security-and-trust.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/plugin-security-and-trust.md)
- 分发与运维：[plugin-distribution-and-ops.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-distribution-and-ops.md)
