# 二开插件（不改宿主源码）

> 面向**第三方开发者**：用三步把一块自维护能力装进 xadmin——**模板创建 → 本地调试 → 安装 / 托管启用**。
> 插件独立发包、独立迁移、独立种子，支持运行时热加载、权限声明、信任分级与沙箱隔离，**不需要 fork 或改动宿主源码**。
>
> 本页是**开发者专区入口**；专题页：
> [15 分钟快速上手](./plugin/quickstart) · [开发规范与清单字段](./plugin/development) ·
> [信任、授权与隔离](./plugin/security) · [打包分发与运维](./plugin/distribution) ·
> [API / CLI / 错误码速查](./plugin/api-reference) · [排障与边界（FAQ）](./plugin/faq)。
> 完整参数、签名、问题码与架构细节以 xadmin-server 仓库文档为准
> （[三步接入指南](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-quickstart.md)、
> [API 与命令参考](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-api-reference.md)）。

## 角色入口：按你的场景选最短路径

| 角色 | 典型诉求 | 推荐模板 / 路径 | 先看 |
| --- | --- | --- | --- |
| 业务全栈开发者 | 带菜单 / 权限 / CRUD / 页面的业务模块 | `fullstack-runtime`（后端 runtime 插件 + 独立前端源码）或 `fullstack`（Django 应用型） | [快速上手](./plugin/quickstart) → [开发规范](./plugin/development) |
| 纯后端 / API 开发者 | 接口、定时任务、事件订阅、服务注册 | `backend`（runtime 或 installed） | [快速上手](./plugin/quickstart) §后端路径 |
| 适配器开发者 | 通知渠道 / AI 动作 / 审批渲染器 / 导出格式 | `adapter`（能力 SPI） | [开发规范](./plugin/development) §扩展点与能力 |
| 前端扩展开发者 | 顶栏动作、表单渲染器、仪表盘卡片、页面 | `widget` + `@xadmin-io/cli`（`xadmin-ext`） | [开发规范](./plugin/development) §前端贡献 |
| 存量 Django app 迁移者 | 已有 app 接入 xadmin | `xadmin package adopt <app>` / `migrate-plugin` | [快速上手](./plugin/quickstart) §迁移存量 |
| 平台管理员 | 安装、升级、权限授权、签名策略、回滚、排障 | 管理页 / CLI / 离线介质 | [信任、授权与隔离](./plugin/security) · [打包分发与运维](./plugin/distribution) |

**15 分钟最短路径**（不克隆宿主前端仓、不改宿主源码）：

```bash
xadmin package create acme-notes --template fullstack-runtime --with-demo-model
xadmin dev ./acme-notes --once --json          # 本地加载 / 启用校验（不写库）
xadmin package validate ./acme-notes --deep --json   # 深度校验默认严格
xadmin-ext ./acme-notes/frontend --out ./dist-ext --version 0.1.0
xadmin package build ./acme-notes/acme_notes --frontend-dir ./dist-ext/acme-notes/0.1.0 \
  --output ./acme-notes-0.1.0.xadminpkg
xadmin runtime install ./acme-notes-0.1.0.xadminpkg --json
xadmin package grant acme_notes extension.register --json
xadmin runtime enable acme_notes --json
xadmin runtime health --json
```

> 命令默认在宿主 `xadmin-server/` 内用 `uv run python manage.py xadmin ...`（或已安装的 `xadmin ...`）执行；
> 文件类命令（`create` / `validate` / `build` / `verify` / `dev --once`）零宿主可用，`dev up` 无宿主 `manage.py` 时走 Docker 最小运行时。
> 逐步验收与前置条件见 [快速上手](./plugin/quickstart)。

## 一、插件由什么组成

一个插件由 v2 清单（`xadmin.json`，schemaVersion 2）、可选运行时入口 `plugin.py`、可选后端 Django 应用、
种子与前端扩展页组成，按需要选择落位方式：

| 组成 | 位置 | 作用 |
| --- | --- | --- |
| 清单（必需） | `<包目录>/xadmin.json` | 身份、兼容区间、依赖、模块、前后端与种子声明、`permissions`、`sandbox` |
| 运行时入口（可选） | `plugin.py` | 导出 `register(ctx)` 与生命周期回调，向宿主注册服务 / 扩展点 / 事件 / 能力 |
| 后端应用（路线 A 可选） | `apps.py`、`models.py`、`views.py`、`serializers.py`、`urls.py`、`migrations/` | 复用宿主元数据驱动 ViewSet，独立迁移链 |
| 菜单与权限点 | `seeds/{manifest,menu,menumeta}.json` | 静态种子，随插件安装才入库，未装不残留 |
| 前端扩展 | `xadmin-client/src/extensions/<目录>/` | 页面或扩展贡献，动态路由自动发现，无需改宿主路由文件 |
| 能力适配器（可选） | `adapter.py`（`adapter` 模板） | 无路由 / 无模型的轻量能力登记 |

插件有**两条落位路线**（可同时使用）：

- **路线 A · Django 应用型插件**：完整插件、CRUD、菜单、权限点、迁移与种子，走 `xadmin package install`。
- **路线 B · 运行时插件**：以 `plugin.py` 的启停 / 扩展点 / 服务 / 热更新为主，走 `xadmin runtime` 目录托管或 `.xadminpkg` 安装，免迁移与种子。

`fullstack` + `--with-demo-model` 且找到前端仓根时的主要布局（省略 `--with-demo-model` 时 `models.py` /
`serializers.py` / `views.py` / `urls.py` 为空骨架、无 `migrations/0001_initial.py`；未找到前端仓根时不生成前端扩展页）：

```text
plugins/my-notes/                    # 分发包根（pyproject.toml 在此）
├── pyproject.toml                   # [project.entry-points."xadmin.packages"] my_notes = "my_notes:package_manifest"
├── README.md
└── my_notes/                        # 包目录（xadmin.json 与 apps.py / plugin.py 同级）
    ├── xadmin.json                  # v2 清单
    ├── plugin.py                    # 运行时入口（可选）
    ├── apps.py  config.py  modules.py
    ├── models.py  serializers.py  views.py  urls.py
    ├── migrations/0001_initial.py
    ├── seeds/{manifest,menu,menumeta}.json
    └── tests/test_plugin_smoke.py
```

## 二、前置条件

| 项 | 要求 | 自检 |
| --- | --- | --- |
| 宿主版本 | xadmin 6.x（清单 `host` 默认 `>=6.0,<7`；当前版本以 `server/const.py` 的 `VERSION` 为准） | `python manage.py xadmin package validate <插件目录> --json` |
| Python / uv | Python 3.14 + `uv` | `uv --version` |
| Node / pnpm（仅前端产物） | Node ≥ 26、pnpm ≥ 11 | `node -v && pnpm -v` |
| 前端仓 | `fullstack` / `widget` 需同级 `xadmin-client`（或 `--frontend-root` / `XADMIN_CLIENT_DIR`）；`fullstack-runtime` 自带独立前端源码，**不需要** | `ls ../xadmin-client/package.json` |
| 前端扩展构建工具 | `@xadmin-io/cli` 的 `xadmin-ext`（独立工具包；`npm i -g @xadmin-io/cli` 或仓内 `pnpm exec xadmin-ext`） | `xadmin-ext --help` |
| 本地开发宿主 | 有宿主仓时用宿主；**没有宿主 `manage.py`** 时 `xadmin dev up` 走 Docker 最小运行时（镜像 `nineaiyu/xadmin-server:<VERSION>`，可用 `XADMIN_RUNTIME_IMAGE` / `--runtime-image` 覆盖；`--host-repo` 显式指定宿主仓） | `xadmin dev up --dry-run --json` |

以下命令默认在 **`xadmin-server/` 目录**执行：本地 uv 环境用 `uv run python manage.py xadmin ...` 或等价的
`xadmin ...` 控制台入口，容器内用 `python manage.py xadmin ...`，两者参数一致。**文件类命令零宿主可用**：
未设置 `DJANGO_SETTINGS_MODULE` 且找不到 `server.settings` 时自动回退 `xadmin_cli.minimal_settings`，
`package create/validate/build/verify`、`dev init`、`dev <目录> --once` 可在任意目录执行。

## 三、三步接入

### 第 1 步：生成骨架

```bash
# 完整插件：后端 CRUD 示例 + 运行时入口 plugin.py + 前端扩展页 + 种子 / 测试
python manage.py xadmin package create my-notes --template fullstack --with-demo-model

# 先看将生成哪些文件（不落盘）
python manage.py xadmin package create my-notes --template fullstack --with-demo-model --dry-run
```

命名会自动归一：`my-notes` / `my_notes` → 包 id `my_notes`、组件名 `MyNotes`、前端目录 `my-notes`；
缺省输出到 `plugins/my-notes`。

#### 模板选择

| 模板 | 产出 | 清单默认声明 | 需要前端仓根 | 适用场景 |
| --- | --- | --- | --- | --- |
| `fullstack` | 后端 v2 骨架 + `plugin.py` + 种子 + 冒烟测试；找到前端仓根时生成 `src/extensions/<dir>/`；`--with-demo-model` 追加示例模型 / CRUD / 迁移 / 权限点 | `permissions=["service.register","extension.register","event.subscribe"]`、默认 `sandbox`、1 个模块、`seeds=("seeds",)` | 可选（缺失时只生成后端并告警） | 完整插件（后端 CRUD + 前端页 + 运行时入口） |
| `fullstack-runtime` | 包根独立 `frontend/` 源码 + 运行时 `plugin.py` + 冒烟测试；**默认 `sandbox.mode="subprocess"`**（`import xadmin_host` + `on_load/on_enable/on_disable/on_unload`）；`XADMIN_PACKAGE_TRUSTED_INPROCESS=1`（脚手架选项 `--trusted-inprocess`）生成 `inprocess` 契约版本 | `backend.apps=()`、`frontend.mode="runtime"`、`permissions=["extension.register"]`、`runtime.capabilities=["menus","extensions","frontend"]`；`--with-demo-model` 时 `backend.apps=(id,)` | **不需要**（`--no-frontend` 同用报 `XADM-PKG-001`） | 独立前端 + 运行时后端一体包（第三方首选） |
| `backend` | 同 `fullstack` 后端 + `plugin.py` | 同上（`frontend.extensions=""`） | 强制不生成（忽略前端根） | 纯后端 API / 运行时扩展 |
| `adapter` | `pyproject.toml` / `README.md` / `xadmin.json` / `apps.py` / `adapter.py` / 冒烟测试（`register_adapter()` + 能力登记） | `permissions=["capability.register","extension.register"]`、默认 `sandbox`；无 `modules` / `seeds` | 不需要 | 轻量能力适配（无路由 / 模型） |
| `widget` | 后端最小清单包 + `src/extensions/<dir>/`：`index.ts`（`defineExtension` + `registerExtension` 贡献 `shellSlots: navbar-actions`）、`Widget.vue`、`style.css`、词条、README | `frontend.extensions=<dir>`、`sdk.frontend="^1"`、`permissions=["extension.register"]`、默认 `sandbox` | **必须**（缺前端根或同时传 `--no-frontend` 报 `XADM-PKG-001`） | 只加前端扩展贡献（如顶栏动作） |
| 省略 `--template` | 既有 v2 骨架（无 `plugin.py`） | 无 `permissions`、省略 `sandbox`（默认） | 可选 | 兼容既有流程 |

通用参数：`--with-demo-model`、`--no-frontend`、`--path <输出根>`、`--frontend-root <根>`、`--host <版本区间>`、
`--force`（覆盖非空目标目录中的同名文件）、`--dry-run`、`--json`。

**模板安全默认**：`fullstack-runtime` 等运行时模板默认 `sandbox.mode="subprocess"`；`inprocess` 仅对受信插件显式生成
（`XADMIN_PACKAGE_TRUSTED_INPROCESS=1`）。生产严格模式下 `unverified` 非 `subprocess` 插件会被拒绝加载，详见
[信任、授权与隔离](./plugin/security)。

### 第 2 步：本地验证与调试

```bash
# 清单校验（可选，xadmin dev 也会先校验）
python manage.py xadmin package validate plugins/my-notes --json

# 校验 → 独立运行时管理器加载并启用 → 输出状态 / 扩展点贡献 / 服务 / 能力 / health，然后退出清理
python manage.py xadmin dev plugins/my-notes --once --json

# 持续监听：修改插件文件后自动热重载（默认 0.5 秒轮询；--json 按行输出 JSONL 事件）
python manage.py xadmin dev plugins/my-notes --json
python manage.py xadmin dev plugins/my-notes --interval 1
```

`xadmin dev` 使用**独立的**运行时管理器：不写状态文件、不访问数据库、不修改宿主配置，退出时移除插件并清理模块缓存。
`--once` 成功退出码 `0` / 失败 `1`；监听模式 `Ctrl-C` 优雅退出（`0`），忽略 `__pycache__` / `.git` / `node_modules` / `*.pyc`。
`--once --json` 的关键字段：`ok`、`package_id`、`state`、`enabled`、`registered`、`services`、`extensions`、`capabilities`、`health`、`problems`。

### 第 3 步：安装或托管启用

#### 路线 A · 安装为 Django 应用（CRUD / 菜单 / 权限点 / 迁移）

```bash
# ① 预演：只打印计划（不写配置 / 不装包 / 不迁移 / 不写库）
python manage.py xadmin package install plugins/my-notes --dry-run

# ② 正式执行：校验 → 可编辑安装 → 写 XADMIN_APPS → migrate → load_init_json + 权限缺口扫描 → doctor
python manage.py xadmin package install plugins/my-notes

# ③ 让装配期配置生效（路由 / 模块声明 / 种子 / 周期任务在启动期读取）
docker restart xadmin-server xadmin-celery-worker xadmin-celery-heavy
```

常用参数：`--dry-run`、`--json`、`--no-install`（跳过可编辑安装）、`--skip-migrate`、`--skip-seeds`、`--no-enable`（不改 `XADMIN_APPS`）。

验收：`python manage.py doctor --plugin my_notes`、`python manage.py sync_menu_permissions --dry-run`（缺口 0 条）、
`python manage.py xadmin package list --json`（`registered=true`）。需要生成自有模型 CRUD 时，可在 `models.py` 写模型后执行
`python manage.py generate_crud my_notes.MyNote --plugin my_notes`（未装进 `XADMIN_APPS` 时改用 `--plugin-path plugins/my-notes`），
随后 `migrate` → `load_init_json` → 权限缺口扫描。

#### 路线 B · 运行时托管（`plugin.py` / 扩展点 / 服务 / 热更新，免迁移与种子）

运行时根目录约定：`<root>/<package_id>/xadmin.json` **直接位于插件子目录下**（与分发包根不同，需拷贝内层包目录或使用离线包安装）。
根目录优先级：`--dir` > 环境变量 `XADMIN_PLUGIN_RUNTIME_DIR` > `<PROJECT_DIR>/plugins_runtime`。

```bash
# 方式 1：目录托管
mkdir -p plugins_runtime
cp -R plugins/my-notes/my_notes plugins_runtime/my_notes
python manage.py xadmin runtime list --json
python manage.py xadmin runtime enable my_notes --json
python manage.py xadmin runtime status my_notes --json
python manage.py xadmin runtime health --json

# 方式 2：离线包（.xadminpkg）
python manage.py xadmin package build plugins/my-notes --output /tmp/my_notes-0.1.0.xadminpkg
python manage.py xadmin runtime install /tmp/my_notes-0.1.0.xadminpkg --enable --json
```

- `runtime` 子命令支持 `list` / `status <id>` / `health` / `enable <id>` / `disable <id>` / `reload <id>` /
  `install <归档> [--enable] [--force] [--key <公钥>]` / `upgrade <归档> [--key <公钥>]`，通用 `--dir`、`--json`。
- 启用意图持久化在 `<root>/.runtime-state.json`；**长驻服务默认开启**启动期 `sync()` + 文件轮询，
  执行 `runtime enable/disable/reload/install/upgrade` 或修改 `plugins_runtime` 文件后自动热生效，无需重启主进程。
  显式设 `XADMIN_PLUGIN_RUNTIME_WATCH=0/false/no/off` 可关闭；pytest 与 `migrate` / `test` / `xadmin` / `load_init_json` 等命令自动跳过。
- 构建归档：`xadmin package build <插件目录> --output <路径> [--force] [--sign-key <Ed25519 私钥>]`；
  校验：`xadmin package verify <归档> [--key <Ed25519 公钥>]`。`runtime upgrade` 保留启用状态，版本变化触发热更新、同版本重装触发热重载。

#### HTTP 管理端点

运行时托管提供与 CLI 对齐的 `/api/xadmin/plugins` 管理接口（无尾斜杠，走 DRF 默认鉴权 + 菜单权限点；
权限码维护在 `system/seeds/menu.json` 的 `SystemCodeGen` 页面下）：

| 方法与路径 | 权限码 | 说明 |
| --- | --- | --- |
| `GET /api/xadmin/plugins` | `list:SystemCodeGen` | 只读列表（条目 + 依赖顺序 + 问题，含 `integrity`） |
| `GET /api/xadmin/plugins/health` | `health:SystemCodeGen` | 健康快照（有插件问题时仍返回 200，由 `ok` 反映） |
| `GET /api/xadmin/plugins/routes` | `routes:SystemCodeGen` | 进程内 runtime 路由表只读快照（pattern / methods / package / auth / permission） |
| `GET /api/xadmin/plugins/<id>` | `retrieve:SystemCodeGen` | 单插件详情；未知插件 404 |
| `POST /api/xadmin/plugins/<id>/enable` | `enable:SystemCodeGen` | 校验依赖后持久化并加载 |
| `POST /api/xadmin/plugins/<id>/disable` | `disable:SystemCodeGen` | 移除启用意图并停用 / 卸载 |
| `POST /api/xadmin/plugins/<id>/reload` | `reload:SystemCodeGen` | 热重载（保留启用状态，失败回滚） |
| `POST /api/xadmin/plugins/<id>/rollback` | `rollback:SystemCodeGen` | 恢复 `.history` 最近版本并同步（保留启用状态） |
| `POST /api/xadmin/plugins/<id>/remove` | `remove:SystemCodeGen` | 卸载（删目录 / 历史 / 启用意图 / 安装记录 / 制品）；`confirm` 必须与 id 精确一致，否则 409 / `XADM-PKG-407` |
| `POST /api/xadmin/plugins/install` | `install:SystemCodeGen` | `multipart` 上传 `file`（`.xadminpkg`），可选 `enable` / `force` |
| `POST /api/xadmin/plugins/upgrade` | `upgrade:SystemCodeGen` | `multipart` 上传 `file`，覆盖落盘并保留启用状态 |

响应信封 `{code, detail, requestId, timestamp, data}`：成功 `code=1000` / HTTP 200；失败 `code=1001`、`data.problems[]` 带问题码，
HTTP 状态 `XADM-PKG-301` → 404、`XADM-PKG-409` / `XADM-PKG-407` → 409、其余失败 → 400。上传归档默认上限 **20 MB**
（`XADMIN_PLUGIN_UPLOAD_MAX_BYTES` 字节数可覆盖），缺文件 / 空文件 400、超限 413。签名归档的 `--key` 校验仅 CLI 支持。

## 四、清单与运行时契约

### 清单字段（`xadmin.json`）

| 字段 | 说明 |
| --- | --- |
| `schemaVersion` | 固定为 `2` |
| `id` / `name` / `version` | 包 id（`^[a-z][a-z0-9_]*$`，同时作 Django app label 时与 `backend.apps` 对齐）、显示名、版本 |
| `kind` | `official` / `third-party`；第三方默认最小权限 |
| `host` | 宿主版本区间（默认 `>=6.0,<7`） |
| `sdk` | `backend` / `frontend` SDK 版本区间（后端当前主版本 `1`） |
| `requires` | 包级依赖：`<package-id>[<PEP 440 约束>]`，按拓扑序加载，缺失 / 成环 / 不满足报 `203/206/207` |
| `contracts` | `provides` / `requires` 契约声明 |
| `modules` | 功能模块声明（等级、路由、WS、周期任务、菜单、权限点、归属、前端贡献） |
| `backend` | `apps`（Django app 列表）、`settingsSchema`、`appConfigs`、`assembly`、`order` |
| `frontend` | `package` / `mode` / `i18n` / `contributions` / `extensions`（前端扩展相对目录） |
| `seeds` | 种子目录列表，例如 `["seeds"]` |
| `data` | 数据保留声明（默认 `retention="keep-on-disable"`、`purge="explicit"`） |
| `permissions` | 最小权限声明（字符串数组，缺失 / `null` = 空数组；重复或非法报 `103`） |
| `sandbox` | 沙箱策略声明：`mode`、`timeoutMs`、`maxConcurrency`、`circuitBreakerThreshold`、`resetMs`、`memoryMb`、`cpuSeconds` |
| `runtime` | 运行时能力：`capabilities`（`routes` / `menus` / `storage` / `extensions` / `capabilities` / `events` / `i18n` / `hooks` / `frontend`）、`seeds`、`requiresRestart`、`publicRoutes`（匿名路由 pattern，必须 `^/api/xadmin-ext/<package_id>/` 开头） |

未知字段、类型错误报 `XADM-PKG-102`；身份 / 版本区间 / 权限名 / 沙箱枚举非法报 `XADM-PKG-103`。
最小清单示例：

```json
{
  "schemaVersion": 2,
  "id": "my_notes",
  "name": "My Notes",
  "version": "0.1.0",
  "kind": "third-party",
  "description": "示例插件",
  "host": ">=6.0,<7",
  "sdk": { "backend": ">=1,<2", "frontend": "^1" },
  "requires": [],
  "contracts": { "provides": [], "requires": [] },
  "backend": { "apps": ["my_notes"], "settingsSchema": "" },
  "frontend": { "extensions": "my-notes" },
  "seeds": ["seeds"],
  "modules": [],
  "permissions": ["service.register", "extension.register", "event.subscribe"],
  "sandbox": { "mode": "inprocess", "timeoutMs": 5000, "maxConcurrency": 4 }
}
```

### `plugin.py` 可选导出

运行时入口查找顺序：描述符显式 `module` → `<root>/plugin.py` → `<root>/<package-id>/plugin.py` →
`<root>/<backend.apps[0]>/plugin.py`；都不存在则为声明式插件（空上下文完成加载与启用）。

| 导出 | 触发时机 |
| --- | --- |
| `register(ctx)` | 启用时装配（含禁用后重新启用），在此注册服务 / 扩展点 / 事件 |
| `on_load(ctx)` / `on_enable(ctx)` | 加载完成 / 启用（`register` 之后） |
| `on_disable(ctx)` / `on_unload(ctx)` | 禁用（撤销注册之前）/ 卸载（清理之前） |
| `handle_hook(event, payload)` | 本插件每次生命周期转换时通知（异常隔离） |

回调均在权限作用域 + 沙箱策略内执行。清单 `sandbox.mode="subprocess"` 时运行时管理器**不在进程内导入**
`plugin.py`：入口只调用 `on_load` / `on_enable` / `on_disable` / `on_unload` / `on_activate` / `on_deactivate` /
`handle_hook`（经持久 worker 执行，超时进程组强杀），**不调用 `register(ctx)`、不提供 `PluginContext`**；
`on_load` / `on_enable` 可返回 `extensions` / `capabilities` / `events` 声明式代理，或由 worker 内
`import xadmin_host` 调用 `emit_event` / `register_extension` / `provide_capability` / `register_menu` /
`register_route` / `get_config`（按清单权限校验）。服务注册面需 `inprocess`；强隔离目标可用 `execute_remote`。
模板默认值：`fullstack-runtime` 默认 `sandbox.mode="subprocess"`；`inprocess` 仅受信插件显式选择。

### `PluginContext` 提供的受控能力

| 方法 | 所需权限 | 说明 / 清理特性 |
| --- | --- | --- |
| `provide_service(token, factory, ...)` | `service.register` | 注册插件本地服务（singleton / transient / scoped） |
| `resolve_service(token, ...)` | — | 先本地再宿主容器 |
| `register_extension(point_id, contribution_id, provider, ...)` | `extension.register` | 贡献扩展点（支持 `priority`、`version`、`replace`），清理时自动撤销 |
| `define_extension_point(point_id, ...)` | `extension.register` | 定义扩展点，清理时移除或恢复原定义 |
| `on_event(name, handler, ...)` | `event.subscribe` | 订阅领域事件（如 `core.plugin.lifecycle`），清理时撤销 |
| `provide_capability(name, provider, ...)` | `capability.register` | 登记单提供方能力，清理时撤销或恢复被覆盖旧能力 |
| `emit_event(name, payload, ...)` | `event.publish` | 广播领域事件 |
| `register_lifecycle_hook(handler, ...)` | `extension.register` | 挂到 `core.lifecycle.hook` 标准点 |
| `execute(fn, *args, fallback=..., key=...)` | — | 在权限作用域内按插件沙箱策略执行，返回 `SandboxResult` |
| `execute_remote(target, payload, fallback=...)` | `sandbox.spawn` | 在子进程沙箱执行 `module:function` |

权限名为小写点分至少两段，支持 `*` 与 `prefix.*` 通配；`third-party` 插件只获得清单 `permissions` + 宿主
`trusted_permissions`，`official` 隐式拥有 `*`。受控调用缺权限抛 `XADM-PKG-410`（fail-closed）。
权限目录还包括 `lifecycle.manage`、`settings.read/write`、`data.read/write`、`network.outbound`、
`filesystem.read/write` 等供宿主能力面约定使用。禁用 / 卸载时 `cleanup()` 逆序撤销全部注册并释放本地容器。

### 扩展点与能力的分工

- **能力（Capability）**表达「单提供方 SPI」：通知渠道、AI 动作、审批渲染器等，一个名字换一个实现。
- **扩展点（Extension Point）**表达「多贡献、可排序、可版本兼容」的挂点：按 `priority` 降序调用、异常隔离并返回调用报告；
  贡献主版本不一致时须由注册方登记主版本适配器。

标准扩展点 9 个：`core.lifecycle.hook`（生命周期钩子）、`core.auth.policy`（认证策略）、`core.search.provider`（搜索提供方）、
`core.data.export_formatter`（导出格式器）、`core.notification.channel`（通知渠道）、`core.ai.action`（AI 动作）、
`core.approval.biz_renderer`（审批渲染器）、`core.menu.provider`（动态菜单）、`core.http.interceptor`（HTTP 拦截器）。

### 沙箱、热更新、回滚与降级

- **沙箱**：清单 `mode` 缺省 `inprocess`（独立线程池 + 超时 / 并发上限 / 熔断，超时后立即返回但不能强杀线程）；
  `subprocess` 为真子进程 + JSON 协议，超时直接 `kill` 并回收，可选 POSIX 资源限制（`memoryMb` / `cpuSeconds`，`0` 表示不设）。
  **Worker 隔离**：`XADMIN_PLUGIN_WORKER_ISOLATION` 默认 `auto`（有 `bwrap` 即启用最小只读绑定 + 断网，缺 bwrap 告警回退无隔离；`off` 显式关闭），
  `XADMIN_PLUGIN_WORKER_WRAPPER` 优先；bwrap 不可用 / 关闭时同用户可读宿主文件、可联网，不受信代码建议容器隔离。
  异常 / 超时 / 熔断 / 并发满统一返回 `SandboxResult`；提供 `fallback` 时降级为 `ok=true, degraded=true, value=fallback`，不向宿主抛异常。
- **热更新与回滚**：`reload` / `update` 先暂存新版本再切换，保留原状态；失败时用旧源码快照重建旧版本并重新装配，
  不影响其它插件。`disable` 保留数据与目录；`upgrade` 覆盖落盘失败不触碰旧目录；`runtime rollback <id>` 恢复 `.history` 最近版本。
- **前端扩展**：`src/extensions/<目录>/` 为前端页面与扩展贡献落点；`@xadmin-io/sdk`（兼容别名 `@/sdk/plugin`）
  提供 runtime 扩展加载 / 热重载（`reloadRuntimeExtension(id)`、`unloadRuntimeExtension(id)`，新版本完整成功后才替换旧版本）
  与动态扩展点（`defineExtensionPoint` / `registerExtensionPoint` / `invokeExtensionPoint`），扩展错误码 `XADM-EXT-001~009`。
- **完整性与授权收敛**：归档安装落盘 `.xadminpkg-checksums`，`sync()` 前复核本地目录（`XADMIN_PLUGIN_LOCAL_VERIFY=strict|warn|off`，默认 `strict`；不一致 `XADM-PKG-402`；`xadmin runtime verify <id>`）；`package grant/revoke` 推进控制面代次并触发热重载，撤销即时收敛。

### 已知限制与遗留待办

进程内沙箱超时不能强杀线程、`subprocess` 持久 worker 无宿主 `PluginContext` 注册面、全文件快照上限（单文件 2 MB / 1000 个 / 总 16 MB）、隔离导入下 `importlib` 动态导入仍走宿主标准导入、前端动态 `import()` 与样式注入不可中断、配置 Schema 仅后端覆盖（前端自动渲染设置表单未实现）等边界，以及专项实机验证结论与待决策项，统一收口在
[插件框架已知限制、验证边界与遗留待办](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-limitations-and-roadmap.md)；
安全与隔离细节见本站 [信任、授权与隔离](./plugin/security)。

## 五、最小后端 `plugin.py` 示例

与示例包 [`examples/plugins/xadmin-runtime-plugin`](https://github.com/nineaiyu/xadmin-server/blob/dev/examples/plugins/xadmin-runtime-plugin/README.md)
同构的最小片段（同时声明 `permissions` 后再使用对应受控 API）：

```python
"""最小运行时插件：服务注册 + 搜索扩展点贡献 + 生命周期事件订阅。"""

from typing import Any

GREETING = "hello from my_notes"


def greet(name: str = "world") -> str:
    return f"{GREETING}, {name}"


def search(query: str, context: Any = None) -> list[dict[str, Any]]:
    return [{"title": "My Notes", "value": f"{GREETING}:{query}"}]


def register(ctx: Any) -> None:
    """启用时装配（权限作用域内执行；禁用 / 卸载时自动逆序撤销）。"""
    ctx.provide_service("my_notes.greeter", lambda: greet, lifetime="singleton", replace=True)
    ctx.register_extension("core.search.provider", "my_notes.search", search, priority=10, replace=True)
    ctx.on_event("core.plugin.lifecycle", lambda event: None)


def on_load(ctx: Any) -> None: ...
def on_enable(ctx: Any) -> None: ...
def on_disable(ctx: Any) -> None: ...
def on_unload(ctx: Any) -> None: ...


def handle_hook(event: str, payload: dict[str, Any]) -> None:
    """本插件每次生命周期转换时通知（可选）。"""
```

对应最小权限声明：`"permissions": ["service.register", "extension.register", "event.subscribe"]`。
更多可复制模板（CRUD 插件、审批终态回写、AI 受限动作）见
[15 分钟插件全流程](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-15min.md)。

## 六、发布与升级

1. **版本对齐**：`xadmin.json` 的 `version` ↔ `pyproject.toml` 的 `version`；不兼容旧宿主改 `host`，不兼容旧 SDK 改 `sdk.backend`。
2. **不改 package id**：`runtime upgrade` 与运行时管理器均拒绝更改 package id。
3. **迁移（路线 A）**：`makemigrations <id>` 生成新迁移，已发布迁移不改；迁移依赖写到宿主已发布迁移。
4. **种子与权限点（路线 A）**：`sync_menu_permissions --update-seed` → `load_init_json --check`（0 error）→ `load_init_json` →
   `sync_menu_permissions --dry-run`（缺口 0 条）。未入库的权限点 = 非超管恒 403。
5. **打包分发**：`xadmin package build <目录> --output <归档> [--force] [--sign-key <私钥>] [--frontend-dir <产物>]` →
   `xadmin package verify <归档>` → `xadmin runtime install <归档>` → `xadmin package grant <id> <permissions...>` →
   `xadmin runtime enable <id>` / `xadmin runtime upgrade <归档>`；离线介质用 `xadmin distro export <lock> --output <tar.gz>` /
   `xadmin distro inspect <tar.gz>`。
6. **回滚与卸载**：路线 A 从 `config.yml` 的 `XADMIN_APPS` 移除插件 app 并重启（数据默认保留）；
   路线 B 用 `runtime rollback <id>` 恢复 `.history` 最近版本、`runtime disable <id>` 停用（保留数据与目录）、
   `runtime remove <id> --confirm <id>` 卸载（删目录 / 历史 / 安装记录 / 制品）。
7. **发布流水线**：`@xadmin-io/sdk`（`publish-sdk.yml`）、`@xadmin-io/cli`（`publish-cli.yml`）、`xadmin-cli`（`publish-xadmin-cli.yml`）
   均已就绪且默认 `dry_run=true`；已公网发布 npm `@xadmin-io/sdk@1.0.0` / `@xadmin-io/cli@1.0.1` 与 PyPI `xadmin-io` / `xadmin-cli` / `xadmin-devtools` / `xadmin-common`；
   已发布 5.1.0 / 5.1.1 镜像不含插件运行时框架，安装级多宿主矩阵待包含插件框架的新版本镜像，详见 [打包分发与运维](./plugin/distribution)。

## 七、排障与错误码

先跑 `xadmin dev <插件目录> --once`（验证清单与生命周期）或 `xadmin runtime health --json`（验证托管状态）。

| 现象 / 退出码 | 可能原因 | 处理 |
| --- | --- | --- |
| `dev` 退出码 1，`state="invalid"`，`problems` 含 `XADM-PKG-101/102/103` | 清单缺失 / 坏 JSON / 字段或权限 / `sandbox` 声明非法 | 按问题码修正 `xadmin.json`，重跑 `xadmin package validate <目录> --json` |
| `state="failed"`，错误含 `XADM-PKG-409` 或 `PluginLoadError` | `plugin.py` 导入失败、回调抛错 / 超时 / 熔断，或回调缺权限抛 `XADM-PKG-410` | 查看 stderr / `problems`；补 `permissions` 声明；检查回调逻辑与沙箱超时 |
| `runtime enable` 报 `XADM-PKG-301` | 运行时根下没有该插件（或目录下无直接 `xadmin.json` / 清单非法） | 确认 `<root>/<package_id>/xadmin.json` 与 `runtime list --json` |
| `runtime` 报 `XADM-PKG-203/206/207` | `requires` 依赖缺失 / host 或 SDK 区间不匹配 / 依赖成环 | 补齐依赖插件、修正 `host` / `sdk.backend`、打破环 |
| 报 `XADM-PKG-208` | `backend.apps` 跨包重复 | 调整 `backend.apps` 避免与其他插件重名 |
| `runtime install` 报 `XADM-PKG-409` | 目标已存在且未 `--force`，或状态文件 / 替换失败 | 升级用 `runtime upgrade`；重装加 `--force` |
| `runtime install/upgrade` 报 `XADM-PKG-401/402/403` | 归档损坏 / 校验和或 sbom 不一致 / 签名或密钥失败 | 重建归档；核对 `--key` 公钥与签名私钥 |
| `runtime verify` 或 `sync()` 报 `XADM-PKG-402`（`integrity=mismatch`） | 本地落位目录与 `.xadminpkg-checksums` 不一致（被改动 / 缺失 / 清单缺失） | 重新安装或升级；核对 `XADMIN_PLUGIN_LOCAL_VERIFY=strict|warn|off` |
| 插件路由返回 401 / 403 | 未登录（401）；无 `metadata.permission` 权限点（403，超管放行）；匿名路由未在清单 `runtime.publicRoutes` 声明 | 携带登录态；补权限点或清单声明；`XADMIN_RUNTIME_ROUTE_AUTH=0` 仅 `DEBUG` / `XADMIN_DEV_MODE` 生效 |
| `package validate --deep` 报 `XADM-PKG-501/502/503/504` | 导入边界（含延迟导入）/ 种子权限点 / 前端贡献与导入边界 / 四向对账不通过 | 按问题码修正；只从 `xadmin.sdk` / `common.plugin_sdk` 公共面导入；对齐菜单 `component` 与前端 `pages` |
| `XADMIN_PACKAGE_AUDIT_STRICT=1` 构建报 `XADM-PKG-405` | 依赖漏洞审计发现高危项（`pip-audit` / `npm audit`） | 升级依赖或改用非严格审计；`XADMIN_PACKAGE_AUDIT=1` 启用扫描 |
| HTTP 上传返回 413 / 400 | 归档超过 20 MB 上限 / 缺 `file` 或空文件 | 调 `XADMIN_PLUGIN_UPLOAD_MAX_BYTES` 或精简归档；检查表单字段名 `file` |
| `xadmin dev` 正常但长驻服务未生效 | 服务显式关闭 watcher（`XADMIN_PLUGIN_RUNTIME_WATCH=0`），或服务与 CLI 的 `XADMIN_PLUGIN_RUNTIME_DIR` 不一致 | 移除禁用并确认根目录一致，或 `runtime reload <id>` / 宿主调用 `get_runtime_host().sync()` |
| 修改 `plugins_runtime` 文件后服务未重载 | 关闭了 watcher，或改动位于忽略目录（`__pycache__` 等） | 开启 watcher 或手动 `runtime reload <id>` |
| 路线 A：菜单不出现 / 接口 404 | 未重启进程，或 `XADMIN_APPS` 未写入 | `xadmin package list --json` 检查 `registered`；重启服务进程 |
| 路线 A：非超管 403 | 权限点未入库 | `sync_menu_permissions --update-seed` → `load_init_json` → `--dry-run` 确认缺口 0 |
| 路线 A：`doctor --plugin` 报迁移未应用 | 模型表不存在 | `python manage.py migrate <id>` |
| `widget` 模板报 `XADM-PKG-001` | 缺前端仓根或与 `--no-frontend` 同用 | 传 `--frontend-root` 或使用同级 `xadmin-client`；去掉 `--no-frontend` |

**问题码速查**：`001` 参数 / 写盘 / 未知子命令；`101` 清单缺失或坏 JSON；`102` 类型 / 必填 / 未知字段；
`103` 身份 / 版本区间 / 权限名 / 沙箱枚举非法；`104` 模块声明非法；`105` 相对路径非法；`106` contracts 非法；
`201` / `202` / `208` 包 id / 模块 id / `backend.apps` 重复；
`203` / `204` / `205` 依赖问题；`206` / `207` 兼容区间不满足 / 依赖成环；`301` 目标不存在；
`401` / `402` / `403` 归档损坏 / 校验和或本地完整性 / 签名失败；`404` / `405` / `406` 缺制品 / 漏洞审计或 distro 依赖阻断 / 锁文件非法；
`407` / `408` 缺少 `--confirm` / 备份读取失败；
`409` 操作失败 / 目标冲突；`410` 插件越权（缺权限）；
`501` 导入边界违规 / 语法错误（默认含延迟导入）；`502` 种子 / 权限点对账；`503` 前端贡献 / 词条 / 导入边界；`504` 四向对账。

## 八、延伸阅读

- 本站专题：[快速上手（15 分钟）](./plugin/quickstart) · [开发规范与清单字段](./plugin/development) ·
  [信任、授权与隔离](./plugin/security) · [打包分发与运维](./plugin/distribution) ·
  [API / CLI / 错误码速查](./plugin/api-reference) · [排障与边界（FAQ）](./plugin/faq)
- 三步接入指南：[plugin-quickstart.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-quickstart.md)
- 全量 API、清单字段、CLI 与错误码：[plugin-api-reference.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-api-reference.md)
- 安全与信任：[plugin-security-and-trust.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/plugin-security-and-trust.md)
- 分发与运维：[plugin-distribution-and-ops.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-distribution-and-ops.md)
- 运行时框架架构（DI / 扩展点 / 沙箱 / 权限 / 生命周期）：[plugin-framework.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/architecture/plugin-framework.md)
- 设计决策：[ADR-109 插件运行时框架](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/adr/ADR-109-plugin-runtime-framework.md)
- 15 分钟全流程（落库 / 前端页 / 业务模板 / 发布）：[plugin-15min.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-15min.md)
- 契约注入 / 模块声明 / 种子与裁剪：[plugin-development.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/guide/plugin-development.md)
- 示例包：[xadmin-runtime-plugin](https://github.com/nineaiyu/xadmin-server/blob/dev/examples/plugins/xadmin-runtime-plugin/README.md) ·
  [xadmin-demo-plugin](https://github.com/nineaiyu/xadmin-server/blob/dev/examples/plugins/xadmin-demo-plugin/README.md)
- 本站相关：[功能裁剪（模块化）](./module-trim) · [权限体系（速览）](./permission)
