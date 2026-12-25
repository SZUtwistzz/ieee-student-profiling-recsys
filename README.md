# IEEE 荣誉班学生画像与科研推荐系统（Database Lab 04 · Topic 12）

面向 **IEEE 荣誉班管理系统** 课程设计 **选题 12（学生画像与科研推荐系统）** 的全栈数据库应用系统，严格采用 **MySQL 8.0 + FastAPI + React (TypeScript + Tailwind + ECharts)** 实现。

---

## 核心特性与评分点覆盖

| 考核维度 | 本项目实现 | 验证方式 |
|---|---|---|
| **数据库选型** | **MySQL 8.0** (InnoDB, `utf8mb4_0900_ai_ci`) | `docker-compose.yml` 与本地实跑 |
| **实体与关系规模** | **23 个核心实体** + **35 条显式命名外键** + 全字段注释 + `CHECK` 约束 | `database/schema.sql` / `verify_db.sql` |
| **三类用户角色** | 学业中心管理员 (`ADMIN`) · 学生 (`STUDENT`) · 教师/导师 (`MENTOR`) | JWT 认证 + 角色权限守卫 |
| **7 项基本功能** | ① 物理画像宽表与实时视图 ② 四维层级标签体系 ③ 导师/课题/竞赛可解释推荐打分与动态调权 ④ 曝光/点击/收藏/申请/屏蔽反馈日志 ⑤ 细粒度隐私授权与访问审计 ⑥ 跨学期画像快照雷达对比 ⑦ 标签审核闭环 | 全部落库 + `pytest` 端到端闭环通过 |
| **高级数据库对象** | **4 视图** · **6 非主外键索引** · **4 联动触发器** · **3 事务存储过程** · **2 存储函数** | 管理员端内置「数据库观测台」+ `EXPLAIN` |
| **建模与答辩交付** | CDM / LDM / PDM 建模文档（含 PowerDesigner 零报错导入指南）+ 5 分钟演示脚本 | [`docs/DATABASE_DESIGN.md`](docs/DATABASE_DESIGN.md) / [`docs/DEMO_SCRIPT_5MIN.md`](docs/DEMO_SCRIPT_5MIN.md) |

---

## 项目目录结构

```text
ieee-student-profiling-recsys/
├── database/
│   ├── schema.sql               # 23表 + 4视图 + 6二级索引 + 4触发器 + 5存储过程/函数
│   ├── seed.sql                 # 3学期 IEEE 荣誉班高仿真种子数据 (12学生/6导师/8课题/8竞赛/36标签)
│   └── verify_db.sql            # 数据库对象清点与 EXPLAIN 索引命中验证脚本
├── backend/
│   ├── Dockerfile
│   ├── requirements.txt
│   ├── app/
│   │   ├── main.py              # FastAPI 入口与路由装配
│   │   ├── db.py                # PyMySQL 连接管理、存储过程调用与序列化
│   │   ├── auth.py              # PBKDF2-SHA256 校验 + JWT RBAC 鉴权
│   │   ├── schemas.py           # Pydantic 边界校验模型
│   │   └── routers/             # auth / profile / tags / recommendations / privacy / mentor / observatory
│   └── tests/
│       └── test_e2e_db_and_api.py # 针对真实 MySQL 8.0 的 6 项全闭环 E2E 自动化测试
├── frontend/
│   ├── Dockerfile & nginx.conf
│   └── src/
│       ├── components/EChartBox.tsx
│       └── pages/               # LoginPage / StudentDashboard / MentorDashboard / AdminDashboard
├── docs/
│   ├── DATABASE_DESIGN.md       # CDM -> LDM -> PDM 设计文档与 PowerDesigner 反向工程指南
│   └── DEMO_SCRIPT_5MIN.md      # 5 分钟视频录制与答辩脚本
├── scripts/
│   └── start_local.sh           # 本地一键启动脚本
└── docker-compose.yml           # MySQL 8.0 + FastAPI + React 一键容器编排
```

---

## 快速部署与运行

### 方式一：Docker Compose 一键部署（推荐）

```bash
docker compose up -d --build
```

启动完成后访问：
- 前端交互界面：`http://localhost:5173`
- 后端 Swagger API 文档：`http://localhost:8000/docs`
- MySQL 8.0 端口：`127.0.0.1:3306`（库名 `ieee_profiling_recsys`，应用账号 `ieee_app` / `ieee_app_2026`）

### 方式二：本地开发环境启动

1. **启动 MySQL 8.0 并导入脚本**：
   ```bash
   docker run -d --name ieee_profiling_mysql -p 3306:3306 \
     -e MYSQL_ROOT_PASSWORD=ieee_root_2026 \
     -e MYSQL_DATABASE=ieee_profiling_recsys \
     -e MYSQL_USER=ieee_app -e MYSQL_PASSWORD=ieee_app_2026 \
     mysql:8.0 --character-set-server=utf8mb4 --collation-server=utf8mb4_0900_ai_ci --log-bin-trust-function-creators=1

   docker exec -i ieee_profiling_mysql mysql -uroot -pieee_root_2026 --default-character-set=utf8mb4 < database/schema.sql
   docker exec -i ieee_profiling_mysql mysql -uroot -pieee_root_2026 --default-character-set=utf8mb4 < database/seed.sql
   docker exec -i ieee_profiling_mysql mysql -uroot -pieee_root_2026 --default-character-set=utf8mb4 -e "GRANT ALL PRIVILEGES ON ieee_profiling_recsys.* TO 'ieee_app'@'%'; FLUSH PRIVILEGES;"
   ```
2. **启动后端与前端**：
   ```bash
   ./scripts/start_local.sh
   ```

---

## 演示账号（默认密码：`Ieee2026!`）

| 角色 | 用户名 | 姓名 / 说明 |
|---|---|---|
| 学业中心管理员 | `admin` | 周明远（标签审核、权重调参、全班快照、数据库观测台） |
| 学生 | `stu_lin` | 林知行（AI/LLM 方向，含 3 学期历史快照、隐私差异化策略） |
| 学生 | `stu_wu` | 吴承宇（RISC-V / 芯片方向） |
| 教师/导师（被特许授权） | `mentor_chen` | 陈志强 教授（查看林知行画像时 `FULL_GRANTED`） |
| 教师/导师（受通配脱敏） | `mentor_wang` | 王海涛 教授（查看林知行画像时 `PARTIAL_REDACTED`，GPA/联系方式脱敏） |

---

## 数据库与端到端自动化验证

```bash
# 1. 数据库对象清点与 EXPLAIN 索引命中实测
docker exec -i ieee_profiling_mysql mysql -uroot -pieee_root_2026 --default-character-set=utf8mb4 --table < database/verify_db.sql

# 2. 真实 MySQL 8.0 端到端闭环 pytest 测试
cd backend && PYTHONPATH=. .venv/bin/pytest -v tests/test_e2e_db_and_api.py
```

---

## GitHub 版本控制推送步骤

本项目已完成本地 Git 规范初始化与分阶段语义化提交，在 GitHub 创建空仓库后执行：

```bash
git remote add origin https://github.com/<你的GitHub用户名>/ieee-student-profiling-recsys.git
git push -u origin main
```

> 若课程系统最终需要同步提交 Gitee 链接，可额外添加镜像远端：`git remote add gitee https://gitee.com/<用户名>/ieee-student-profiling-recsys.git && git push -u gitee main`。
