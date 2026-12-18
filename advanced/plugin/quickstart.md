# 快速上手：15 分钟做一个全栈 runtime 插件

> 目标：不克隆宿主前端仓、不改宿主源码，用一条命令生成「后端 runtime 插件 + 独立前端扩展 + 种子 + 冒烟测试」，
> 本地校验后打成统一 `.xadminpkg`，安装、授权并验收。
> 返回入口：[二开插件（总览）](../plugin) · 下一步：[开发规范与清单字段](./development)。

## 一、前置条件

| 项 | 要求 | 自检 |
| --- | --- | --- |
| 宿主 / CLI | 宿主 `xadmin-server/`（`uv run python manage.py xadmin ...` 或已安装的 `xadmin ...`）；文件类命令**零宿主可用** | `xadmin --help` |
| Python / uv | Python 3.14 + `uv` | `uv --version` |
| Node / pnpm（仅前端构建） | Node ≥ 26、pnpm ≥ 11 | `node -v && pnpm -v` |
| 前端扩展构建工具 | `@xadmin-io/cli` 的 `xadmin-ext`（独立包；`npm i -g @xadmin-io/cli` 或仓内 `pnpm exec xadmin-ext`） | `xadmin-ext --help` |
| 本地开发宿主 | 有宿主仓直接用宿主；**没有宿主 `manage.py`** 时 `xadmin dev up` 走 Docker 最小运行时 | `xadmin dev up --dry-run --json` |

**零宿主文件命令**：未显式设置 `DJANGO_SETTINGS_MODULE` 且无法发现 `server.settings` 时，CLI 自动回退
`xadmin_cli.minimal_settings`，`package create/validate/build/verify`、`dev init`、`dev <目录> --once` 可在任意目录执行。

**`dev up` 最小运行时**：工作区没有 `manage.py` 时，镜像按 `--runtime-image` > `XADMIN_RUNTIME_IMAGE` >
`nineaiyu/xadmin-server:<VERSION>` 解析；独立库创建 / `migrate` / `load_init_json` / `seed_demo_all` 与 `runserver`
经 `docker exec` 在常驻容器内执行；`--host-repo <path>` 可显式指定宿主仓库（含 `manage.py`）；Docker 不可用会返回
结构化问题（`XADM-PKG-409`）与修复指引。

## 二、15 分钟路径

以下命令在宿主 `xadmin-server/` 下执行（零宿主时省略 `uv run python manage.py`，直接用 `xadmin ...`）：

```bash
# ① 生成骨架（包根 frontend/ 独立前端源码 + 运行时 plugin.py + 冒烟测试）
uv run python manage.py xadmin package create acme-notes --template fullstack-runtime --with-demo-model

# ② 本地校验与独立加载（不装库、不写状态、不重启）
uv run python manage.py xadmin package validate plugins/acme-notes --deep --json
uv run python manage.py xadmin dev plugins/acme-notes --once --json

# ③ 构建独立前端 runtime 扩展产物
xadmin-ext plugins/acme-notes/frontend --out dist-ext --version 0.1.0

# ④ 打入统一归档（后端 + frontend/ + checksums + sbom，可选 --sign-key）
uv run python manage.py xadmin package build plugins/acme-notes/acme_notes \
  --frontend-dir dist-ext/acme-notes/0.1.0 \
  --output acme-notes-0.1.0.xadminpkg --force --json

# ⑤ 校验归档（可选 --key / --trusted-keys）
uv run python manage.py xadmin package verify acme-notes-0.1.0.xadminpkg --json

# ⑥ 安装（含前端扩展联动安装；生产严格模式必需归档托管）
uv run python manage.py xadmin runtime install acme-notes-0.1.0.xadminpkg --json

# ⑦ 授权所需权限（托管包授权账本；grant/revoke 后热重载收敛），再启用
uv run python manage.py xadmin package grant acme_notes extension.register --json
uv run python manage.py xadmin runtime enable acme_notes --json

# ⑧ 验收
uv run python manage.py xadmin runtime health --json
uv run python manage.py xadmin runtime status acme_notes --json
```

说明：

- `--deep` **默认即严格**（检查模块级与函数 / 类内延迟导入、种子 / 权限点对账、前端贡献 / 词条 / 导入边界、四向对账）。
- `fullstack-runtime` 清单默认 `sandbox.mode="subprocess"`，`plugin.py` 使用子进程契约（`import xadmin_host` +
  `on_load/on_enable/on_disable/on_unload`）；确需进程内 `ctx` 的受信插件用 `XADMIN_PACKAGE_TRUSTED_INPROCESS=1`
  （或脚手架选项 `--trusted-inprocess`）生成 `inprocess` 契约版本。
- 生产严格模式下，非 builtin 运行时插件需经 `runtime install` 成为托管包并 `package grant` 授权后再 `runtime enable`
  （顺序 install → grant → enable；先 enable 会因空授权 `XADM-PKG-410` 失败）；`unverified` 且非 `subprocess` / 非 dev 的插件会在
  `load()` 被拒绝（`XADM-PKG-410` / `PluginLoadError`）。
- 签名策略默认按环境判定：生产语义 `signed-only`（拒绝未签名归档 `XADM-PKG-403`）；显式
  `XADMIN_PACKAGE_SIGNATURE_POLICY=allow-unsigned` 或 `DEBUG` / pytest 放行未签名。生产发布请用 `--sign-key` 签名并
  把公钥放入可信公钥目录（默认 `<BASE_DIR>/extensions/trusted_keys/*.pub`）。
- 归档安装会把 `checksums.txt` 落为插件目录下 `.xadminpkg-checksums`；`sync()` 加载前复核本地完整性
  （`XADMIN_PLUGIN_LOCAL_VERIFY=strict|warn|off`，默认 `strict`；不一致 `XADM-PKG-402`）。只读复核：
  `xadmin runtime verify acme_notes --json`。

## 三、本地开发宿主（可选）

```bash
# 生成最小工作区并启动宿主（有宿主仓时用宿主 manage.py；无则走 Docker 最小运行时）
uv run python manage.py xadmin dev init --dir ./xadmin-dev
uv run python manage.py xadmin dev up --dir ./xadmin-dev --with-demo [--isolated-db] [--container] [--dry-run]
uv run python manage.py xadmin dev clean --dir ./xadmin-dev --db-name <name> --confirm <name>
```

`--with-demo` 写入演示数据（`admin/admin123`）；`--isolated-db` 使用独立 PostgreSQL 开发库（缺省
`xadmin_dev_<8位sha1>`），`--container` 用独立容器承载 runserver；`--dry-run` 只看计划、`--no-serve` 只准备不启动。

## 四、模板矩阵

| 模板 | 产出 | 清单默认 | 需要宿主前端仓 | 适用 |
| --- | --- | --- | --- | --- |
| `fullstack-runtime` | 包根独立 `frontend/` + 运行时 `plugin.py` + 冒烟测试 | `sandbox.mode="subprocess"`、`backend.apps=()`、`frontend.mode="runtime"`、`permissions=["extension.register"]` | 不需要 | 第三方全栈首选（独立前端 + 热加载后端） |
| `fullstack` | 后端 v2 骨架 + `plugin.py` + 种子 + 冒烟测试；可生成宿主前端扩展页 | 默认 `sandbox` 声明、`seeds=("seeds",)`、`permissions=["service.register","extension.register","event.subscribe"]` | 可选（缺失只生成后端并告警） | 完整插件（Django 应用型，走 `package install`） |
| `backend` | 同 `fullstack` 后端 + `plugin.py` | 同 `fullstack`（无前端） | 强制不生成 | 纯后端 API / 运行时扩展 |
| `adapter` | `apps.py` + `adapter.py`（能力登记）+ 冒烟测试 | `permissions=["capability.register","extension.register"]`、无 `modules`/`seeds` | 不需要 | 轻量能力 SPI 适配 |
| `widget` | 最小清单包 + `src/extensions/<dir>/`（顶栏动作示例） | `frontend.extensions=<dir>`、`permissions=["extension.register"]` | **必须**（缺根或 `--no-frontend` 报 `XADM-PKG-001`） | 只加前端扩展贡献 |

通用参数：`--with-demo-model`、`--no-frontend`、`--path`、`--frontend-root`、`--host`、`--force`、`--dry-run`、`--json`。
`--with-demo-model` 会追加示例模型 / CRUD / 迁移 / 权限点（路线 A 可 `package install` 落库）。

## 五、两条落位路线

- **路线 A · Django 应用型**（`fullstack` / `backend` / `adapter` 带 `backend.apps`）：`xadmin package install <目录>`
  → 写 `XADMIN_APPS` → `migrate` → `load_init_json` → 权限缺口扫描 → `doctor`；变更需重启进程。
- **路线 B · 运行时托管**（`fullstack-runtime` 等 `plugin.py`）：`xadmin runtime install/upgrade/enable/disable/reload/rollback/remove`
  或 HTTP `/api/xadmin/plugins`；状态后端 `auto`（DB 控制面可用时走 DB，否则文件），`web` 角色启动 watcher 自动收敛。

## 六、存量 app 迁移

```bash
# 存量 Django app → v2 清单草案（默认仅预览，不访问 DB）
uv run python manage.py xadmin package adopt <app_label|目录> [--output xadmin.json]
# v1 旧插件清单 → v2 映射（未知字段记 diff: dropped，原文件只读）
uv run python manage.py xadmin package migrate-plugin <旧清单|目录> [--output xadmin.json]
# 产物再深度校验
uv run python manage.py xadmin package validate <输出> --deep --json
```

## 七、下一步

- 清单字段、子进程 / 进程内契约、扩展点与前端贡献：[开发规范与清单字段](./development)
- 严格模式、授权账本、worker 隔离、完整性复核：[信任、授权与隔离](./security)
- 签名、离线介质、升级回滚、发布流水线：[打包分发与运维](./distribution)
- 命令 / 端点 / 错误码速查：[API / CLI / 错误码速查](./api-reference) · 排障：[FAQ](./faq)
