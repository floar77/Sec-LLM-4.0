# 部署说明

本文档覆盖本地开发环境与后续服务器部署。原则：代码在本地与服务器上应使用同一套
`backend/requirements-dev.txt` 安装依赖，不依赖某台机器的特殊路径或手工降级。

## 1. 前置条件

- Python 3.10 或 3.12（CI 使用 3.10；不建议用 3.13，依赖解析与某些扩展包兼容性较差）
- Node.js 22+
- MySQL 8（项目仅支持 MySQL，无 SQLite 回退）
- （可选）Ollama，用于本地模型
- （可选）Docker，用于 nmap/sqlmap/shell 等工具沙箱与 RSI 真实容器验收

## 2. 后端部署

```bash
cd backend
python -m venv .venv
# Windows
.venv\Scripts\activate
# Linux / macOS
source .venv/bin/activate

python -m pip install --upgrade pip
# 国内网络可用镜像加速：
#   pip install -r requirements-dev.txt -i https://pypi.tuna.tsinghua.edu.cn/simple
pip install -r requirements-dev.txt
```

说明：`fastapi-mail` 已钉在 `<1.6`，避免其新版本强制升级 starlette 到 1.x
从而与 fastapi 0.128 冲突。

创建数据库与配置：

```sql
CREATE DATABASE sec_llm_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
```

```bash
cp .env.example .env
# 至少设置：
#   ENV_MODE=dev
#   JWT_SECRET_KEY=<至少32字节随机值>
#   INITIAL_ADMIN_PASSWORD=<至少12位，首次启动创建 admin>
#   MYSQL_USER / MYSQL_PASSWORD / MYSQL_HOST / MYSQL_PORT / MYSQL_DB
#   LLM_PROVIDER=local 以及 OLLAMA_MODEL_NAME（默认 llama3:8b，可改为已有模型）
```

执行迁移并启动：

```bash
alembic upgrade head
uvicorn main:app --host 0.0.0.0 --port 8000
```

健康检查：`GET /` 返回 `{"status":"online",...}`；接口文档在 `/docs`。

> 本机（Windows + mini Python 发行版）存在 venv 内 `_ssl` DLL 加载问题，
> 仓库根目录提供了 `run-backend.ps1` 作为本机一键启动方式（用全局 Python 加载
> venv 的 site-packages）。这只影响这一台开发机，服务器上的标准 Python 不需要。

## 3. 前端部署

```bash
cd frontend
npm ci
# 开发模式
npm run dev
# 生产构建
NEXT_PUBLIC_API_URL=http://<后端地址>:8000 npm run build
npm run start
```

开发时前端默认请求 `http://localhost:8000`；服务器上通过 `NEXT_PUBLIC_API_URL`
指向后端实际地址（构建时注入）。

## 4. 服务器部署要点

1. 用 Linux + Python 3.10/3.12 + MySQL 8；不要照搬本机的 `D:\mini1` 或 phpStudy 配置。
2. 生产必须设 `ENV_MODE=prod`，并显式配置强随机 `JWT_SECRET_KEY`。
3. 按需配置 `CORS_ALLOW_ORIGINS` 为前端实际域名，不要用 `*` 加凭据。
4. `AGENT_ALLOWED_TARGETS` 必须填精确允许扫描的主机名/IP；保持
   `AGENT_ALLOW_PRIVATE_TARGETS=false`，除非服务器只扫自建内网/靶场。
5. 邮件注册验证需要配置 `MAIL_*`；不配则注册邮件不可用，可用管理员账号先登录。
6. 需要真实工具扫描时，在服务器上装 Docker 并构建 `sandbox/Dockerfile`
   （镜像名 `sec-llm-sandbox:latest`）；浏览器可用系统 Chrome/Edge
   （设置 `AGENT_BROWSER_CHANNEL`）。
7. 反向代理（Nginx 等）注意 WebSocket/SSE 长连接（Agent 日志流）超时配置。

## 5. 验证清单

- 后端：`alembic upgrade head` 成功；`GET /` 返回 online；`/docs` 可打开
- 登录：用 `INITIAL_ADMIN_PASSWORD` 登录 admin，拿到 token
- 前端：`npm run build` 与 `npm run lint` 通过；登录后各页面可访问
- 协作：创建团队、添加成员、建项目接口正常
- 安全扫描：仅对授权目标执行；先用仓库内 `backend/tests/fixtures/vuln_target.py`
  自建靶场验证链路
