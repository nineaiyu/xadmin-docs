# 安装器升级（自动）

> 适用于 **xadmin-installer 一键部署**（安装见 [一键部署](./demo.md)）。脚本按
> **预检 → 加载镜像 → 备份 → 迁移收尾** 执行，逐步给出中止/继续选项，结束时打印回滚指引。
>
> 手工 compose / 源码部署请看 [手动升级](./upgrade-manual.md)；升级路径的判定与选择见
> [版本升级与回滚](./upgrade.md)。

## 一、升级前准备

1. **拿到新版本安装包**：解压后在原安装目录执行（升级脚本读当前目录的 `static.env` 与 `compose/`）；
2. **确认版本门槛**：当前版本需 ≥ `v4.2.5`（更早的库需走
   [清库重建 + 回灌](./upgrade-manual.md#二、4-x-→-5-x-原地升级-推荐-清库重建-回灌-兜底)）。
   **版本号达标不等于结构达标**：判定由升级流程的前置体检给出——`legacy-inplace-capable` 才可原地
   升级（**5.0.0 ~ 5.0.2 的库自 2026-12-05 起同样判 `legacy-inplace-capable`**，走同一原地对齐链路，
   数据保留）；判 `legacy-chain` 的库才须重建 + 回灌（有数据损失面）；
3. **留出窗口**：迁移期间短暂停服；
4. 建议先看该版本 Release Notes / [升级到 5.0](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/ops/upgrade-5.0.md)
   的变更核对项。

## 二、执行升级

```bash
# 升级到 static.env 指定版本（默认最新）
./xadmin.sh upgrade

# 升级到指定版本（推荐：明确写出版本号）
./xadmin.sh upgrade vX.Y.Z
```

脚本逐步执行（每步失败会给出中止 / 继续选项，生产环境建议中止排查）：

| 步骤 | 内容 | 说明 |
|------|------|------|
| 1 | **预检** | 磁盘空间 ≥ 5 GiB；`xadmin-postgresql` / `xadmin-redis` 健康（未运行视为冷升级放行）；`${VOLUME_DIR}/db_backup` 可写；版本门槛 |
| 2 | **加载新版本镜像** | `scripts/3_load_images.sh`，镜像可从阿里云镜像仓拉取或本地包加载 |
| 3 | **数据库备份** | 产物在 `${VOLUME_DIR}/db_backup/`；**备份失败不要跳过** |
| 4 | **配置备份** | 路径打印在终端：`${VOLUME_DIR}/db_backup/config-<旧版本>-<时间>.conf` |
| 5 | **PostgreSQL 大版本迁移**（按需） | 见第三节：数据目录 16 → 17 时自动导出 / 重建 / 恢复 |
| 6 | **迁移前体检 → 原地对齐（按需）→ `migrate`** | 先 `upgrade_check` 判定；若结论是 `legacy-inplace-capable`（按域分表之前的旧库但结构可自动对齐），脚本打印**完整预演**并询问是否执行原地对齐（表改名 / 补列 / 补表 / 引用与账本重写；数据、主键、附件与二开表都保留）；退出码 1 的结论（`legacy-chain` / `legacy-chain-pre-split` / `schema-drift`）会**中止**并打印该结论对应的处置指引；随后执行 `migrate` |
| 7 | **升级后收尾** | 自动执行 `post_upgrade`（API 前缀平移 / 种子 / 权限点 / 语言包 / 缓存，幂等） |
| 8 | **启动并健康校验** | 自动执行 `./xadmin.sh start`，等待 `xadmin-server`（及启用的 celery / web）healthy；失败即中止并打印回滚指引 |
| 9 | 旧镜像清理（可选）+ 完成提示 | **默认保留旧镜像**（离线回滚的唯一退路）；健康校验通过后才询问是否清理 |

> 升级结束时服务已经启动并校验过健康；无需再手工 `./xadmin.sh start`。
> 只有健康校验失败时才会保留现场退出，按终端打印的回滚指引操作。

## 三、PostgreSQL 大版本自动迁移

4.x 的 PG 数据目录由 `postgres:16.8` 初始化，5.0 起镜像是 `pgvector:pg17`（知识库向量检索需要
`vector` 扩展），**大版本的数据目录不兼容**。升级脚本在内置步骤 5 里自动处理：

1. 停服前记录当前运行的 PG 镜像；
2. 用该镜像导出逻辑备份（`pg_dump -Fc`）到 `${VOLUME_DIR}/db_backup/`；
3. 归档旧数据目录为 `.../postgresql/data.pg16-<时间>`，用新镜像初始化空目录；
4. `pg_restore` 回灌并打印迁移记录数校验；
5. 继续后续迁移步骤。

相关开关与产物：

| 项 | 说明 |
|----|------|
| `SKIP_PG_DATA_MIGRATION=1 ./xadmin.sh upgrade vX.Y.Z` | 跳过该步骤（自行处理过数据目录迁移时使用） |
| 归档目录 | `${VOLUME_DIR}/postgresql/data.pg16-<时间>`（确认升级成功后可自行清理） |
| 逻辑备份 | `${VOLUME_DIR}/db_backup/pg16-to-pg17-<时间>.dump` |
| 数据目录版本高于目标镜像 | 直接中止（不支持降级），需用匹配的大版本备份恢复 |

> Redis 7.4 → 8.10 的数据目录兼容，脚本不做处置。

## 四、预检未通过时怎么办

升级流程会先跑 `python manage.py upgrade_check`，按结论分流：

| 体检结论 | 退出码 | 脚本行为 |
|----------|--------|----------|
| `up-to-date` / `needs-migrate` | 0 | 直接继续 `migrate` |
| `legacy-inplace-capable` | 0 | **原地对齐**：旧链库（按域分表之前的 4.x，或 5.0.x 同名基线重写前），结构差异可自动对齐——脚本先打印预演，确认后执行对齐再 `migrate`（数据、主键、附件、二开表都保留） |
| `legacy-chain-reconcilable` | 0 | 仅作兼容保留（链名不对应任何已发布版本）：按标准流程继续 `migrate`，无需手工认领 |
| `legacy-chain-pre-split` | 1 | **中止**：结构差异**无法自动对齐**（有未登记映射的框架表 / 缺列），输出里会列出阻断项 |
| `legacy-chain` | 1 | **中止**：存在不在当前链中的迁移记录，且无法自动对齐（游离记录来自未知 app / 阻断项）——须备份 → 清库重建 → 导出 / 回灌（**有数据损失面**） |
| `schema-drift` | 1 | **中止**：缺表 / 缺列 / 定长 varchar 长度与模型不符，需人工排查；旧版同名迁移的漂移库清库重建 |

**原地对齐怎么工作**：脚本内部先 `legacy_align --probe` 探询（退出码 `0` 需要对齐 / `1` 结构已一致 /
`2` 有阻断项 / `3` 无法判定），需要时打印 `legacy_align` 的完整预演（改名哪些表、补哪些列、建哪些表、
内容类型与存量引用重指、账本重写），确认后才执行。跳过对齐用 `SKIP_INPLACE_ALIGN=1`（此时仍是旧行为，
对旧链库会失败）；无人值守（CI / 演练 / 灾备脚本）用 `INPLACE_ALIGN=1 ./xadmin.sh upgrade vX.Y.Z`
直接执行，**不要用管道喂 `y`**——流程里的 `docker exec -i` 会先读走 stdin，答案会被吞掉。

升级收尾的 `post_upgrade` 会自动补「权限菜单 → 模型」绑定、按接口自身模型补齐字段白名单并清缓存
（只加不减），避免出现「有菜单、没有列」。另需注意：5.x 的菜单/字段权限按**角色**生效，**没有任何角色的
账号**升级后拿不到字段与菜单，需要绑定角色或使用超管。

`legacy-chain-pre-split` 的处置：先看输出里的**阻断项**——多数是「旧框架表没有被登记的映射」，
可在服务端 `docs/plans/原地升级立项与方案-2026.10.md` 的映射目录登记后重跑；不便处理时按
[手动升级 · 4.x → 5.x](./upgrade-manual.md#二、4-x-→-5-x-原地升级-推荐-清库重建-回灌-兜底) 的
**备份 → 清库重建 → 导出/回灌 → 验收** 执行（导出脚本 `ops/legacy_export.py` 随新版本发布）。
`legacy-chain`（无法自动对齐的库）走同一条重建 + 回灌路径。**重建 + 回灌不是无损迁移**：
只搬运组织、角色、用户、数据权限、系统与个人配置、附件、公告、消息订阅、字段权限；审批流、
动态表单、数据集 / 仪表盘 / 报表 / 大屏、任务中心、开放平台配置（PAT / OAuth / Webhook）、
AI 知识库与会话、聊天记录、登录与操作日志不在搬运面内（原库备份保留，必要时人工迁移）。
确需强行继续可设 `SKIP_UPGRADE_CHECK=1`，但会得到一个结构不完整的库，**不推荐**。

## 五、升级后验证

```bash
curl http://<你的地址>/api/common/api/health
# status / db_status / redis_status / storage_status 应为 true（未起 worker 时 celery_status 为 false 正常）

docker ps          # 容器全部 healthy
```

若出现「新菜单 / 按钮 403」或「界面文案回退英文」，补跑一次收尾：

```bash
docker exec -i xadmin-server python manage.py post_upgrade
```

随后登录抽查核心功能（列表、上传、消息、审批、报表）。

## 六、回滚

升级成功/失败时终端会打印完整回滚指引，并自动带入本次的数据库备份文件路径。

```bash
# 1. 停止服务
./xadmin.sh stop

# 2. 恢复数据库（脚本会要求输入 y 确认，并强制停 server / celery 后再恢复）
./xadmin.sh restore_db <本次数据库备份文件>

# 3. 恢复配置（用第 4 步打印的配置备份路径）
cp <配置备份文件> /opt/xadmin/config/config.txt

# 4. 回退版本并重新加载镜像
#    编辑 static.env 将 VERSION 改回旧版本号
./xadmin.sh load_image
./xadmin.sh start
```

> 旧镜像默认**不会**被清理；若在完成提示处手动选择了清理，离线回滚将无法进行，
> 只能重新导入旧版本镜像包。`restore_db` 非交互执行可设 `YES_I_KNOW=1`。

> 若升级过程中执行过 PostgreSQL 大版本迁移，回滚时还需把数据目录换回归档的
> `data.pg16-<时间>`（并让旧版本镜像使用它）。

## 七、注意事项

- **备份优先**：没有可用备份的升级不得执行；脚本询问「备份失败是否继续」时应选择中止；
- **停机窗口**：数据库迁移期间短暂停服，避开业务高峰；
- **数据卷**：升级不触碰数据卷（数据库 / 媒体文件），仅替换容器与镜像；
- **PITR 兜底**：若启用 WAL 归档，可在极端情况下按时间点恢复；
- **跨大版本**：4.x → 5.x 若体检判为 `legacy-chain-pre-split` 或 `legacy-chain`（无法自动对齐），
  请走 [手动升级](./upgrade-manual.md) 的重建 + 回灌路径，脚本不会替你重建数据（该路径有数据损失面）。

> 服务端权威细节见
> [docs/ops/deployment-upgrade.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/ops/deployment-upgrade.md)
> 与 [docs/ops/upgrade-stock.md](https://github.com/nineaiyu/xadmin-server/blob/dev/docs/ops/upgrade-stock.md)。
