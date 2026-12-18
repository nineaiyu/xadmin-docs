# 打包分发与运维

> 从统一归档 `.xadminpkg`、Ed25519 签名、离线介质到安装 / 升级 / 回滚 / 卸载、多节点同步、出箱运维与发布流水线。
> 返回入口：[二开插件（总览）](../plugin) · 相关：[信任、授权与隔离](./security) · [API / CLI / 错误码速查](./api-reference)。

## 一、打包与签名

```bash
# 构建确定性归档（后端文件 + xadmin.json + checksums.txt + sbom.json；可选 Ed25519 签名与前端产物）
xadmin package build <包目录> --output <归档.xadminpkg> [--force] \
  [--frontend-dir <xadmin-ext 产物目录>] [--sign-key <Ed25519 私钥>] [--json]

# 校验归档（条目路径 / 校验和 / sbom / 清单兼容 / 签名）
xadmin package verify <归档.xadminpkg> [--key <公钥>] [--trusted-keys <目录>] [--json]
```

- `--frontend-dir` 指向 `xadmin-ext` 产物目录（含 `xadmin.extension.json`），产物按 `frontend/<相对路径>` 打入同一归档，
  与 `files/` 同入 `checksums.txt` 与 `sbom.json` 的 `files`；`verify` 输出 `frontend_files`。
- **签名策略**（`XADMIN_PACKAGE_SIGNATURE_POLICY`）：环境变量 → 同名 Django settings → pytest / `DEBUG` / `DEBUG_DEV`
  `allow-unsigned` → 生产与独立脚本 `signed-only`；非法值告警忽略。`signed-only` 拒绝未签名归档（`XADM-PKG-403`）；
  带 `signature.ed25519` 的归档必须验签通过（优先 `--key`，否则逐钥尝试可信公钥目录 `<BASE_DIR>/extensions/trusted_keys/*.pub`）。
- **SBOM**：`sbom.json` 优先解析 `uv.lock` / `pnpm-lock.yaml` / `package-lock.json` 产出 resolved 依赖；`XADMIN_PACKAGE_AUDIT=1`
  调用 `pip-audit` / `npm audit`，`XADMIN_PACKAGE_AUDIT_STRICT=1` 以 `XADM-PKG-405` 阻断构建。
- **深度校验**：`xadmin package validate <目录> --deep [--strict] --json`（默认严格；`501/502/503/504`）。

## 二、安装、升级、回滚、卸载

```bash
xadmin runtime install <归档.xadminpkg> [--enable] [--force] [--key <公钥>] [--trusted-keys <目录>] \
  [--signature-policy signed-only|allow-unsigned] [--dir <root>] [--json]
xadmin runtime upgrade <归档.xadminpkg> [--key ...] [--trusted-keys ...] [--signature-policy ...] [--json]
xadmin runtime rollback <id> [--dir] [--json]
xadmin runtime remove <id> --confirm <id> [--dir] [--json]
xadmin runtime clear-storage <id> [--collection <name>] [--confirm <id>] [--dry-run] [--json]
xadmin runtime verify <id> [--dir] [--json]
xadmin runtime routes [--json]        # 路由表只读快照
xadmin runtime metrics [--format prometheus|json] [--json]  # 运行指标聚合
xadmin package grant <id> <permissions...> [--actor <who>] [--reason <why>] [--json]
```

- 安装 / 升级经控制面单写者租约锁互斥（忙时 `XADM-PKG-409`）；旧版本移入 `<root>/.history/<id>/<时间戳-版本>/`（保留最近 2 份）；
  `upgrade` 保留启用状态（版本变化热更新、同版本重装热重载）；`rollback` 换回最近历史版本并同步。
- `remove` 删除本地目录 / 历史 / 启用意图 / 安装记录 / 制品；`clear-storage` 清理 runtime JSON 存储（默认保留数据）。
- 归档含 `frontend/` 时联动安装前端扩展到 `<extensions_dir>/<ext_id>/<version>/`（默认 `settings.BASE_DIR/extensions`），
  前端失败回滚后端目录。
- **HTTP 管理端点**（`/api/xadmin/plugins`，权限码挂 `SystemCodeGen`）：`GET /`（`list`）、`GET /health`、`GET /routes`、
  `GET /<id>`、`POST /<id>/enable|disable|reload|rollback|remove`、`POST /install|upgrade`（`multipart` 上传 `file`，默认上限
  20 MB，`XADMIN_PLUGIN_UPLOAD_MAX_BYTES`）。`remove` 需 body 或 query 的 `confirm` 与 id 精确一致，否则 409 / `XADM-PKG-407`。
  签名归档的 `--key` 校验仅 CLI 支持。

## 三、多节点与离线介质

- **制品分发**：归档安装 / 升级成功写 `PackageArtifact`（DB 制品上限默认 8 MiB，`XADMIN_PLUGIN_ARTIFACT_MAX_BYTES`；超限可配置
  `XADMIN_PLUGIN_ARTIFACT_DIR` 目录回退）。DB 控制面 `sync()` 对已启用 `runtime_archive` 记录：本地缺失拉取（`overwrite=False`）、
  本地版本与控制面 `version` 不一致强收敛（`overwrite=True`，旧版本入 `.history`；`XADMIN_PLUGIN_ARTIFACT_SYNC_VERSION=0` 关闭仅补缺失）；
  缺制品 `404`、摘要不一致 `402`、落位失败 `409`。
- **离线介质（Distro）**：
  - `xadmin distro plan|build|verify`：生成 / 校验 `xadmin.lock`（包集合、版本、哈希、模块组合）；
  - `xadmin distro export <lock> --output <tar.gz> [--artifacts <dir>] [--force]`：确定性离线介质（`xadmin.lock`、官方包清单快照、
    可选 `.xadminpkg` 与 `bundle-manifest.json` 逐文件 sha256）；
  - `xadmin distro inspect <tar.gz>`：只读检视并校验清单结构、逐文件摘要与大小、多余 / 缺失文件。
  > `export` / `inspect` 已接入 `xadmin distro` 子命令并提供 `--json` 输出。
- **本地完整性**：归档安装落盘 `.xadminpkg-checksums`；`sync()` 前复核（`XADMIN_PLUGIN_LOCAL_VERIFY=strict|warn|off`，默认 strict；
  不一致 `XADM-PKG-402`）；`runtime verify <id>` 只读校验；`list/status/health` 带 `integrity`。

## 四、运行时托管与出箱运维

- **角色矩阵**：仅 `web` 角色（`XADMIN_PROCESS_ROLE=web` 或进程识别为 web）执行 `sync()` + watcher；`worker` / `beat` / `cli` / `test`
  跳过。watcher 默认 1 秒轮询 + ±10% 抖动（`XADMIN_PLUGIN_RUNTIME_WATCH_JITTER`）；装有可选 `watchdog` 时事件驱动（`driver="watchdog"`），
  否则回退轮询；`XADMIN_PLUGIN_RUNTIME_WATCH=0` 关闭。状态后端 `file` / `db` / `auto`（DB 控制面含全局代次与租约锁）。
- **事件出箱**：`xadmin_outbox list|dispatch|dead-letters|replay`；`dispatch --loop [--interval 5] [--limit 100] [--json]` 独立循环；
  事务内 `on_commit` 入箱（回滚不产生行），入箱失败计数见 `outbox_enqueue_failure_stats()`。一个事件只由集群中一个有订阅 handler 的
  进程领取（不广播）；无 watcher 的部署用 `dispatch --loop` 或定时任务补充分派。
- **健康与指标**：`xadmin runtime health --json` 含 `plugins[]`（含 `integrity`）、`watcher` 统计、`manager` 健康；
  `devtools/services/plugin_metrics.py` 提供 `collect_plugin_metrics()` / `render_prometheus()` 聚合沙箱 / watcher / 插件 / outbox 指标
  （`xadmin runtime metrics --format prometheus|json`）。

## 五、发布流水线

| 包 | 工作流 | 说明 |
| --- | --- | --- |
| `@xadmin-io/sdk` | `xadmin-client/.github/workflows/publish-sdk.yml` | 默认 `dry_run=true`；真实 `npm publish` 需 `NPM_TOKEN` / `NODE_AUTH_TOKEN` 与包名归属 |
| `@xadmin-io/cli`（`xadmin-ext`） | `xadmin-client/.github/workflows/publish-cli.yml` | `workflow_dispatch`，支持 `dry_run` / `dist_tag` / `registry` |
| `xadmin-cli` | `xadmin-server/.github/workflows/publish-xadmin-cli.yml` | 版本校验 + `uv build` + wheel 内容校验 + CycloneDX SBOM；上传需 `XADMIN_CLI_PUBLISH_URL` / `XADMIN_CLI_PUBLISH_TOKEN` |

## 六、兼容矩阵与门禁

- `scripts/check_plugin_compat_matrix.py`：官方包 / 示例 / 模板清单与前端扩展清单的兼容矩阵（`host` / `sdk` / `requires` / 契约 /
  模块依赖）；`--host-versions 6.0.0` 做多宿主静态矩阵；已接入 `lint.yml`，多宿主由 `plugin-compat-matrix.yml` 夜间与手动运行。
- `scripts/check_plugin_watch_budget.py --json`：watcher 事件驱动 / 轮询回退统计字段与短基准，已接入 `lint.yml`。
- 文档与跨仓门禁见服务端 `docs/ci-gates.md`。

## 七、升级与回滚纪律

1. `xadmin.json` 的 `version` ↔ `pyproject.toml` 的 `version`；不兼容旧宿主改 `host`，不兼容旧 SDK 改 `sdk.backend`。
2. 不改 package id；已发布迁移不改（expand-contract）。
3. 升级前备份；升级后 `xadmin runtime health --json` / `doctor` 自检；失败用 `runtime rollback` 或重装旧归档。
4. 生产严格模式：归档托管 + `package grant` 授权后再 `runtime enable`（顺序 install → grant → enable）；未签名包需显式 `allow-unsigned`（不推荐生产）。

## 八、如实边界

- 三条发布流水线默认 dry-run；已公网发布 npm `@xadmin-io/sdk@1.0.0` / `@xadmin-io/cli@1.0.1`（`NPM_TOKEN` 已配置）
  与 PyPI `xadmin-io` / `xadmin-cli` / `xadmin-devtools` / `xadmin-common`，干净安装验证通过（`xadmin --help` / `package create` / `validate`）。
- 多宿主矩阵：静态清单校验 `--host-versions` 已接入 CI；安装级脚本 `scripts/run_plugin_host_matrix.py` 已就绪，但已发布
  5.1.0 / 5.1.1 镜像构建于插件框架合入之前（镜像内无 `xadmin` 命令与插件内核），实测报 `host_unsupported`，待包含插件框架的新版本镜像。
- `dev up` 最小运行时已用 5.1.1 镜像实跑（`dev init → dev up --isolated-db`，`/api/common/api/health` HTTP 200，SIGINT/SIGTERM 清理容器）；
  bwrap 隔离已在 OrbStack 特权容器实机 7/7 PASS（`scripts/verify_worker_bwrap_linux.sh`）。
- `watchdog>=4` 已声明为默认依赖（`uv.lock` / `requirements.txt`），现有基础镜像 tag 需重建后携带；缺失自动回退 1 秒轮询。
- `.xadminpkg` 仍为源码 + 前端 + 校验和 + SBOM 形态，不含 wheel / 依赖闭包；installed 形态安装仍依赖宿主环境。
- `runtime metrics` / `runtime routes` / `distro export|inspect` 均已接入 CLI 子命令并提供 JSON 输出。
