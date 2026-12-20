# GitHub Actions 新服务器部署

## 部署链路

推送到 `schadcn` 后，GitHub Actions 比较服务器最后成功发布的 `current-sha`、正在运行的应用镜像版本和本次提交，只构建变更的服务。上一次失败或跳过的推送也会纳入比较。首次部署、版本缺失时重新构建相应镜像；前端 API 地址变化时重建前端。手动触发工作流可重建并拉取两个应用镜像。服务器不执行源码构建。

当前入口使用服务器 IP 的可信 HTTPS 证书：

- 站点：`https://SERVER_IP/`
- 后台：`https://SERVER_IP/admin/login`
- API：`https://SERVER_IP/api/v1`

Traefik 监听 80/443 端口。80 端口保留 Certbot HTTP-01 校验路径，其余请求永久重定向到 HTTPS；443 端口以 `/api` 和 `/uploads` 转发后端，其余路径转发前端。Certbot 使用 Let's Encrypt `shortlived` 配置签发约六天有效的 IP 地址证书，并每 12 小时检查续期。

## 生产服务

`docker-compose.production.yml` 包含：

- Traefik `v3.7.4`
- PostgreSQL `16-alpine`
- Prometheus `v3.5.0`
- node-exporter `v1.8.2`
- cAdvisor `v0.49.1`
- Certbot `v5.4.0`
- 博客后端与前端 GHCR 镜像

PostgreSQL、Prometheus、上传目录、ACME 校验目录和 Let's Encrypt 证书使用固定命名卷。PostgreSQL 与监控端口不映射到公网；只有 Traefik 的 80/443 端口对外提供服务。Prometheus 默认保留 15 天、最多 512MB 数据，以适配小内存服务器。

除 Certbot 和应用外，基础镜像需提前存在于服务器。服务器需要 Docker Compose、GNU timeout、flock、rsync 和可写的 `/dev/shm`。备用传输需要为单个服务的新旧镜像归档留出临时空间。

## 服务器文件

服务器配置目录默认为 `/opt/my-blog`：

```text
/opt/my-blog/
├── deploy.conf       # 非敏感部署参数
├── backend.env       # 后端密钥、数据库 URL、R2 配置
├── postgres.env      # PostgreSQL 账号和密码
├── backups/          # 迁移备份
├── releases/         # 按完整 SHA 保存的 Compose 与 Prometheus 配置
├── current-sha
└── previous-images.env
```

权限建议：目录 `0700`，三个配置文件和数据库备份 `0600`。示例 `deploy.conf`：

```bash
COMPOSE_PROJECT_NAME=my-blog
PUBLIC_IP=SERVER_IP
PUBLIC_API_BASE_URL=https://SERVER_IP/api/v1
# LETSENCRYPT_EMAIL=OPTIONAL_EMAIL
BACKEND_ENV_FILE=/opt/my-blog/backend.env
POSTGRES_ENV_FILE=/opt/my-blog/postgres.env
POSTGRES_VOLUME=my-blog-postgres
UPLOADS_VOLUME=my-blog-uploads
PROMETHEUS_VOLUME=my-blog-prometheus
LETSENCRYPT_VOLUME=my-blog-letsencrypt
CERTBOT_WEBROOT_VOLUME=my-blog-certbot-webroot
```

`backend.env` 至少应正确配置：

```text
DATABASE_URL=postgresql+psycopg://USER:PASSWORD@postgres:5432/DATABASE
SECRET_KEY=LONG_RANDOM_SECRET
BACKEND_CORS_ORIGINS=["https://SERVER_IP"]
PROMETHEUS_ENABLED=true
PROMETHEUS_BASE_URL=http://prometheus:9090
```

真实密钥只保存在服务器和 GitHub Actions Secrets，不提交仓库。

## GitHub Actions 配置

Repository Secrets：

| 名称 | 内容 |
| --- | --- |
| `SERVER_HOST` | 新服务器 IP |
| `SERVER_USER` | SSH 部署用户 |
| `SERVER_PORT` | SSH 端口 |
| `SERVER_SSH_KEY` | 专用部署私钥 |
| `SERVER_KNOWN_HOSTS` | 已与服务器本机公钥核对的 known_hosts 行 |

Repository Variables：

| 名称 | 内容 |
| --- | --- |
| `ENABLE_AUTO_DEPLOY` | `true` |
| `DEPLOY_PATH` | `/opt/my-blog` |
| `DEPLOY_API_BASE_URL` | `https://SERVER_IP/api/v1` |
| `BUILD_RUNNER` | 可省略，默认 `ubuntu-latest` |

工作流要求显式设置 `DEPLOY_API_BASE_URL`，防止误把旧地址编译进前端镜像。

## 发布和回滚

部署脚本会：

1. runner 将变更的镜像按完整提交 SHA 推送到 GHCR。未变更的服务沿用原镜像标签。
2. 服务器复用已有镜像。更新已有服务时，runner 先将 Docker 导出层统一为未压缩格式，再通过 SSH + rsync 对比线上容器的镜像，只传差异块，导入后核对镜像 ID。无需把令牌发送给服务器。
3. 没有运行实例或缺少 rsync 时，先让服务器直接拉取缺少的层。GHCR 只读短期令牌经已验证的 SSH 标准输入传递，临时登录配置放在内存中，拉取结束后删除。已有 Certbot 不重复传输。直拉失败时通过 rsync 传输该服务的镜像，无基准时需传输完整镜像。
4. 后端版本、基础配置和证书挂载未变且后端健康时，只协调前端容器，不重启代理或数据库。其他情况按完整 Compose 流程启动服务并检查证书。
5. 健康检查通过才更新 `current-sha`，各服务的实际标签记录在 `releases/<SHA>/images.env`。增量发布可能链接先前版本的 `traefik-dynamic`，勿删除正在挂载的版本目录。应用启动检查失败时尝试恢复原镜像。

回滚只切换应用镜像，不回滚数据库 migration。服务器不会自动 prune 镜像或删除卷。

## 本地验证

```bash
for script in scripts/deploy/*.sh; do bash -n "$script"; done
bash scripts/deploy/test-deploy.sh
python3 scripts/deploy/test-normalize-image.py
git diff --check
```
