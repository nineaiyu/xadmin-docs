# 信任、授权与隔离

> 平台管理员与第三方开发者都需要理解的安全边界：信任等级、严格模式、授权账本与撤销收敛、worker 隔离、
> 本地完整性复核、路由权限、扩展点执行策略、深度校验与供应链。
> 返回入口：[二开插件（总览）](../plugin) · 相关：[开发规范](./development) · [打包分发与运维](./distribution)。

## 一、信任等级与严格模式

- **信任由宿主判定**：`TrustResolver` 只认宿主声明的官方 id / 路径（`builtin`）、验签通过的安装记录（`verified`）与其余
  （`unverified`）；清单自声明的 `kind="official"` **不参与授权**。
- **严格模式**：`runtime_strict_security_enabled()` 按「显式 `XADMIN_PLUGIN_STRICT_SECURITY` > pytest > `DEBUG` / `DEBUG_DEV` >
  默认开启」决策。开启时：
  - `unverified` 且非 `subprocess` / 非 `dev_mode` 的插件在 `load()` 被拒绝（`PluginLoadError(stage="validate")`）；
  - 未托管包按空授权 fail-closed；托管包生效权限 = 授权账本 ∩ 清单声明。
- **安全摘要与自检**：`security_posture_summary()` 输出 `strict` / `strict_reason` / `signature_policy` / `worker_isolation`；
  严格模式关闭且非 pytest 时启动日志告警；`doctor` 的「插件运行时安全」项给出 `pass` / `warn` 与修复建议
  （`XADMIN_PLUGIN_STRICT_SECURITY=1` 且 `DEBUG=false`）。
- **模板安全默认**：`fullstack-runtime` 等模板默认 `sandbox.mode="subprocess"`；`inprocess` 仅受信插件显式选择
  （`XADMIN_PACKAGE_TRUSTED_INPROCESS=1`）。

## 二、授权账本与撤销收敛

- **声明 ≠ 授权**：清单 `permissions` 是申请；托管包（有 `PackageInstallation` 记录）的授权由 `PackagePermissionGrant` 承载。
  CLI：`xadmin package grant|revoke|grants <id> [<permissions...>] [--actor] [--reason] [--json]`（拒绝通配 `*`，允许 `prefix.*`；
  未托管包 `XADM-PKG-301`；非法权限名 `XADM-PKG-103`）。
- **变更即收敛**：`grant` / `revoke` 写账本后经 `bump_control_generation()` 推进控制面代次；DB 控制面下 `sync()` 检测到代次变化后
  对已启用且已加载的包执行 `reload()`，新权限上下文立即生效；`on_activate` 仍由 `claim_activation` 同代次单写，不重复执行。
- **风险分级**：`PERMISSION_RISKS` 把 15 项权限分为 high（`lifecycle.manage` / `extension.register` / `capability.register` /
  `route.register` / `settings.write` / `network.outbound` / `filesystem.write` / `sandbox.spawn`）/ medium / low，授权时优先按最小集合授予。
- **敏感扩展点**：`core.auth.policy` 与 `core.http.interceptor` 声明 `host_opt_in`；第三方注册须宿主显式开启
  `XADMIN_ENABLED_SENSITIVE_EXTENSION_POINTS`（`builtin` 与 `dev_mode=True` 免开关），否则 `XADM-PKG-410` 且无副作用。

## 三、Worker 隔离（`sandbox.mode="subprocess"`）

- **环境白名单**：worker 只透传 `PATH` / `LANG` / `LC_ALL` / `LC_CTYPE` / `TZ` / `TMPDIR`，固定 `PYTHONIOENCODING` /
  `PYTHONDONTWRITEBYTECODE` / `PYTHONUNBUFFERED`，不继承宿主 `os.environ` 与 `PYTHONPATH`。
- **隔离数据目录**：`XADMIN_PLUGIN_DATA_DIR_ROOT` 或 `<module_root.parent>/.plugin-data/<package_id>`，注入
  `XADMIN_PLUGIN_DATA_DIR` / `HOME` / `TMPDIR`（创建失败仅告警）。
- **隔离模式 `XADMIN_PLUGIN_WORKER_ISOLATION`**：
  - `auto`（**默认**）：找到 `bwrap` 即启用内置最小只读绑定隔离；找不到则告警并回退无 OS 隔离启动；
  - `bwrap`：要求内置 bwrap，缺失同样回退并告警；
  - `off`（及 `0` / `false` / `no`）：显式关闭，仅环境白名单 + rlimit；
  - 非法值：告警后回落 `off`。
- **内置 bwrap 挂载面**：`--die-with-parent --new-session --unshare-all`（独立 PID / 网络等命名空间）+ `--tmpfs /` +
  `--proc /proc` + `--dev /dev` + `--tmpfs /tmp`；随后只读绑定存在的系统必要路径（`/usr` `/bin` `/sbin` `/lib` `/lib64`
  `/etc/ld.so.cache` `/etc/alternatives` `/etc/localtime` `/etc/passwd` `/etc/group` `/etc/nsswitch.conf` `/etc/ssl`
  `/etc/ca-certificates`）、Python 运行时、worker 脚本与插件 `module_root`；隔离数据目录 `--bind` 可写并 `--chdir` 到插件根。
  **不绑定宿主根、项目目录、`config.yml`、`.env` 与备份目录**，`--unshare-all` 同时断网。
- **优先级**：`XADMIN_PLUGIN_WORKER_WRAPPER`（运维注入的隔离命令前缀，`shlex.split`）最高优先，高于内置 bwrap。
- **边界**：`rlimit`（`memoryMb` / `cpuSeconds`，默认 256 MB / 300 秒）为 POSIX best-effort；无 seccomp；bwrap 依赖系统安装
  与 user namespace / 特权；bwrap 不可用或 `off` 时同用户可读宿主文件、可联网；不信任代码生产建议容器隔离。
  `inprocess` 是进程内线程池，**不是安全沙箱**。

## 四、本地完整性复核

- **材料**：归档安装 / 升级把归档内 `checksums.txt` 落为插件目录下 `.xadminpkg-checksums`；仅对 `source="runtime_archive"`
  且 `artifact_sha256` 非空的托管包复核（目录复制 / 开发模式与未托管包跳过）。
- **策略 `XADMIN_PLUGIN_LOCAL_VERIFY`**：`strict`（默认，阻断加载：`sync()` 停用并跳过该包）/ `warn`（告警但仍加载）/ `off`（跳过）；
  非法值告警回落 `strict`。不一致统一报 `XADM-PKG-402`。
- **只读校验**：`xadmin runtime verify <id> [--dir] [--json]` 输出 `integrity`（`ok` / `mismatch` / `skipped`）、`mode`、`problems`；
  `runtime list` / `status` / `health` 的插件条目带 `integrity` 字段。
- 仅版本与控制面记录不一致（回滚 / 版本收敛过渡期）时状态仍为 `mismatch` 但不阻断加载。

## 五、runtime 路由鉴权

- 保留前缀 `^/api/xadmin-ext/<package_id>/`；metadata 支持 `permission`（权限点）与 `public`（须清单 `runtime.publicRoutes` 声明）。
- 中间件：public 放行；否则先校验登录（未登录 401），再校验 `permission`（无权限 403，超管放行，支持 `*` / `prefix.*` 通配，
  权限查询异常 fail-closed）。
- `XADMIN_RUNTIME_ROUTE_AUTH=0` 仅在 `DEBUG` 或 `XADMIN_DEV_MODE` 生效，其余环境忽略并告警。
- 只读路由表：`GET /api/xadmin/plugins/routes`（权限点 `routes:SystemCodeGen`）与 `xadmin runtime routes [--json]`。

## 六、扩展点执行策略

- 9 个标准点在 `standard_points.py` 声明 `metadata.execution`：`executor`、`timeoutMs`（800–60000ms 按点）、
  `maxConcurrency`（2–8）、`circuitBreaker=5`、`breakerScope="contribution"`；`executor: "inline"` 表示直连（当前标准点均为 `hub`）。
- 熔断键 `extension.<point_id>.<contribution_id>`（贡献级隔离，单个坏贡献不影响同点其他贡献）；单次执行 ≥1000ms 告警慢调用。
- 应急旁路 `XADMIN_DISABLED_EXTENSION_POINTS` 可禁用指定点（`call` 空报告 / `call_first` 返回 `default` / `chain` 返回初始值 /
  `call_contribution` 返回 `None`）。

## 七、深度校验与供应链

`xadmin package validate <路径> --deep [--strict]` 默认严格（`strict = strict or deep`；`--strict` 也隐含 `--deep`）：

| 问题码 | 校验内容 |
| --- | --- |
| `XADM-PKG-501` | 导入边界（模块级 + 函数 / 类内延迟导入、源码语法错误）；允许 `xadmin.sdk` / `common.plugin_sdk` / `common.core.modules` |
| `XADM-PKG-502` | 种子 / 权限点对账（`seeds/` 结构、`menu.json` / `menumeta.json`、模块菜单声明） |
| `XADM-PKG-503` | 前端贡献 / 词条对称（`zh-CN.yaml ↔ en.yaml`、后端 `locales/*.json`）与前端导入边界（禁 `@/`（`@/sdk/` 除外）、`@build/`、宿主模块、越界相对路径） |
| `XADM-PKG-504` | 菜单种子 `component` / `name` ↔ 前端 `pages` ↔ 权限点 ↔ 清单 / 种子四向对账 |

- **SBOM**：`package build` 优先解析 `uv.lock` / `pnpm-lock.yaml` / `package-lock.json` 产出 resolved 依赖（`source` 标锁文件），
  无锁回退声明依赖。
- **漏洞扫描**：`XADMIN_PACKAGE_AUDIT=1` 调用可用的 `pip-audit` / `npm audit`（缺失或失败按 `skipped` 记录）；
  `XADMIN_PACKAGE_AUDIT_STRICT=1` 发现漏洞以 `XADM-PKG-405` 阻断构建。`xadmin package build --audit`（或环境变量
  `XADMIN_PACKAGE_AUDIT=1`）可显式开启扫描。
- **归档签名**：`package verify` 校验条目路径、`checksums.txt`、`sbom.json`、清单与 Ed25519 签名；生产默认 `signed-only`，
  验签通过写 `trust_level="verified"`。

## 八、事务出箱与可观测

- `enqueue_domain_event` 在 Django 事务内 `transaction.on_commit` 延迟入箱（回滚不产生 outbox 行），非事务立即写入；
  入箱失败不阻断业务，`outbox_enqueue_failure_stats()` 暴露失败计数与最近错误（日志不含 payload）。
- 运维：`xadmin_outbox list|dispatch|dead-letters|replay`，`dispatch --loop [--interval 5] [--limit 100] [--json]` 可独立循环。

## 九、真实剩余边界

- `inprocess` 不是安全沙箱；bwrap 为可选内置隔离（依赖 user namespace / 特权），无 bwrap 时回退无隔离并告警；无 seccomp。
  已在 OrbStack `--privileged` 容器实机验证 7/7 PASS（只读 `module_root`、可写数据目录、拒写 `module_root`、拒读宿主/工作区秘密文件、断网、
  `auto/off/wrapper` 选择、真实 `PersistentPluginWorker` 启停与 `invoke`；脚本 `scripts/verify_worker_bwrap_linux.sh`）。
- 完整性复核只覆盖 `runtime_archive` 托管包；`warn` / `off` 策略会放行，且不替代验签。
- 公开路由只校验「清单声明 + 前缀」，不额外要求逐条授权。
- 深度校验为静态扫描；SBOM 以锁文件为准；漏洞扫描依赖外部工具与网络。
- 发布流水线已就绪；已公网发布 npm `@xadmin-io/sdk@1.0.0` / `@xadmin-io/cli@1.0.1` 与 PyPI `xadmin-io` / `xadmin-cli` / `xadmin-devtools` / `xadmin-common`；已发布 5.1.0 / 5.1.1 镜像不含插件运行时框架
  （安装级矩阵脚本报 `host_unsupported`），待新版本镜像；`runtime metrics` / `routes` / `distro export|inspect` 已接入 CLI。
