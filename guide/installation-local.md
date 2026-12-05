# 本地安装部署

## xadmin-server 安装部署

xadmin-server 是基于 Python 环境开发，建议使用 Python 3.14+ 进行安装部署

## 环境依赖

```
python >=3.14
nodejs >=24（与客户端 package.json 的 engines 一致）
pnpm >=11
redis >=6
mariadb > 10.5 或 mysql > 8.0 | postgresql 17
```

## 支持的数据库

`DB_ENGINE` 支持 `postgresql`（默认）/ `mysql` / `oracle` / `sqlite3` / `vastbase`
（ MariaDB 走 `mysql` 引擎，见 [MariaDB 安装文档](./installation-mariadb.md)），
具体参考官方文档：https://docs.djangoproject.com/zh-hans/6.0/ref/databases/

## Centos 9 Stream 下本地直接安装部署

## 1.Python环境安装

```shell
dnf install python3.14 python3.14-devel -y
```

## 2.1安装postgresql依赖环境  [mysql和postgresql 二选一，默认postgresql]
```shell
dnf module switch-to postgresql:16 -y
dnf install postgresql-server -y
postgresql-setup --initdb
systemctl enable postgresql
echo -e '\n127.0.0.1 postgresql' >> /etc/hosts   # 用于添加postgresql本地解析
```

修改配置，支持md5密码认证 ```/var/lib/pgsql/data/pg_hba.conf```

```shell
sed -i "/^host    all             all             127.0.0.1/d"  /var/lib/pgsql/data/pg_hba.conf
echo "host    all             all             127.0.0.1/32            md5" >> /var/lib/pgsql/data/pg_hba.conf
```

重启服务

```shell
systemctl restart postgresql
```

创建数据库并添加授权

```shell
su - postgres
```

```shell
cat <<EOF > create_and_permission.sql
-- 创建数据库
create database xadmin;

-- 创建用户并设置密码
CREATE USER server WITH PASSWORD 'KGzKjZpWBp4R4RSa';

-- 授予用户对数据库的所有权限
GRANT ALL PRIVILEGES ON DATABASE xadmin TO server;

-- 切换到xadmin数据库
\c xadmin;

-- 授予用户对 schema 的使用和创建权限
GRANT USAGE ON SCHEMA public TO server;
GRANT CREATE ON SCHEMA public TO server;

-- 授予用户对 schema 中现有对象（如表和序列）的权限
GRANT ALL PRIVILEGES ON ALL TABLES IN SCHEMA public TO server;
GRANT ALL PRIVILEGES ON ALL SEQUENCES IN SCHEMA public TO server;

-- 配置默认权限，确保未来创建的表和序列也授予用户权限
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON TABLES TO server;
ALTER DEFAULT PRIVILEGES IN SCHEMA public GRANT ALL ON SEQUENCES TO server;
EOF

psql -f create_and_permission.sql

exit

```

## 2.2 安装MySQL-client依赖环境，参考 mariadb 安装文档

## 3.安装启动Redis，并设置所需密码和hosts解析

```shell
dnf module switch-to redis:8 -y
dnf install redis -y
echo -e '\nrequirepass nineven' >> /etc/redis/redis.conf   # 用于添加redis密码
echo -e '\n127.0.0.1 redis' >> /etc/hosts   # 用于添加redis本地解析
systemctl enable redis
systemctl restart redis
```

## 4.创建虚拟环境

```shell
mkdir -pv /data/xadmin/
cd /data/xadmin/
python3.14 -m venv py314
```

## 5.克隆后端代码到本地

```shell
dnf install git -y
cd /data/xadmin/
git clone https://github.com/nineaiyu/xadmin-server.git
```

## 6.安装依赖包

### 安装mariadb依赖

```shell
curl -sS https://downloads.mariadb.com/MariaDB/mariadb_repo_setup | sudo bash
dnf install MariaDB-devel -y
```

```shell
cd /data/xadmin/xadmin-server
uv sync --all-groups        # 推荐（以 uv.lock 为准）：开发环境；仅部署运行用 uv sync --locked --no-dev
# 无 uv 环境（pip 路径，安装 uv export 产物）：
# source /data/xadmin/py314/bin/activate
# pip install --upgrade pip
# pip install -r requirements.txt -r requirements-dev.txt
```

## 7.0 生成配置（或手工编辑）

推荐用脚本一条命令生成（幂等：`config.yml` 缺失时从模板创建并写入随机
`SECRET_KEY` / `DB_PASSWORD` / `REDIS_PASSWORD`；已有配置不会被覆盖）：

```shell
bash ops/init_config.sh
```

本地（非 Docker）形态需把 `config.yml` 里的数据库 / Redis 主机改为 `127.0.0.1` 并确认密码值，
然后重跑一次 `bash ops/init_config.sh` 补齐空缺项（`.env` 同步对本地形态非必需，可忽略）。

想手工编辑的话：`cp config_example.yml config.yml` 后取消注释 `DB_PASSWORD` / `REDIS_PASSWORD`
并填值，再生成 `SECRET_KEY`（生产服必须保证唯一性与安全性，否则攻击者可以用它来伪造签名值）：

```shell
sed -i "s@^SECRET_KEY.*@SECRET_KEY: $(cat /dev/urandom | tr -dc A-Za-z0-9 | head -c 49)@" config.yml
```

## 7.1 生成数据表并迁移

```shell
python manage.py migrate
```

> 只需执行 `migrate`（迁移文件随仓库分发）。部署阶段不要跑 `makemigrations`——
> 它会在运行环境生成新迁移文件，造成代码仓库与实际库的迁移漂移。

## 7.2 收集静态资源，编译国际化，下载IP数据库
```shell
python manage.py collectstatic
python manage.py compilemessages
python manage.py download_ip_db -f
```

## 8.初始化数据：创建管理员 + 导入默认菜单/权限/角色等（仅新部署执行一次；幂等，操作之前必须配置好 Redis 和数据库）

```shell
python ops/init_data.py
# 自动：migrate + 创建超管（默认 xadmin，随机密码仅打印一次，可用 XADMIN_ADMIN_PASSWORD=xxx 指定）+ 导入默认种子（菜单/权限/角色/配置）
```

## 9.启动程序(启动之前必须配置好Redis和数据库)

### A.一键执行命令【不支持windows平台，如果是Windows，请使用 手动执行命令】

```shell
python manage.py start all -d  # -d 参数是后台运行，如果去掉，则前台运行
# all = gunicorn(API 服务) + flower(任务监控) + celery + beat 两个任务队列 worker
```

### B.手动执行命令【下面命令一般是开发阶段操作】

#### 1.api服务

```shell
python manage.py runserver 0.0.0.0:8896
```

#### 2.定时任务

```shell
python -m celery -A server beat -l INFO --scheduler django_celery_beat.schedulers:DatabaseScheduler --max-interval 60
python -m celery -A server worker -P threads -l INFO -c 10 -Q celery --heartbeat-interval 10 -n celery@%h --without-mingle
# heavy 队列（导入/导出等重任务）另起一个 worker：
python -m celery -A server worker -P threads -l INFO -c 10 -Q heavy --heartbeat-interval 10 -n heavy@%h --without-mingle --prefetch-multiplier 1
```

#### 3.任务监控[windows可能会异常]

```shell
python -m celery -A server flower -logging=info --url_prefix=api/flower --auto_refresh=False  --address=0.0.0.0 --port=5566
# 注意：--address=0.0.0.0 会暴露到外网，仅限本地开发；生产请绑定 127.0.0.1 并配置 CELERY_FLOWER_AUTH basic-auth
```

# 前端构建部署

## 10.克隆前端代码到本地

```shell
dnf install git -y
mkdir -pv /data/xadmin/
cd /data/xadmin/
git clone https://github.com/nineaiyu/xadmin-client.git
```

## 11. 安装 Node 26 环境与 pnpm
```shell
curl -o- https://raw.githubusercontent.com/nvm-sh/nvm/v0.40.3/install.sh | bash
```

```shell
source ~/.bashrc
nvm install 26
node -v # 应输出 v26.14.0（与仓库 .nvmrc 一致；最低要求 Node >= 26，见 package.json 的 engines）。
npm install -g pnpm@11.25.0 # Node 25+ 不再自带 corepack，改用 npm 钉版安装 pnpm
pnpm -v
```

## 12.编译安装

```shell
cd /data/xadmin/xadmin-client
pnpm install --frozen-lockfile
pnpm build
```

## [13.部署NGINX,并访问](../guide/installation-nginx)