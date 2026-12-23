# 数据库设计与建模文档（CDM → LDM → PDM → MySQL 8.0 SQL）

> **课程实验**：Database Lab 04 · 主题：IEEE 荣誉班管理系统  
> **选定题目**：选题 12 · 学生画像与科研推荐系统（C 科研类/产学研类）  
> **DBMS**：MySQL 8.0 (InnoDB, `utf8mb4_0900_ai_ci`)  
> **建模规模**：23 个核心实体 · 28 条显式命名外键关系 · 4 个业务视图 · 6 个非主外键二级索引 · 4 个联动触发器 · 2 个存储函数 · 3 个事务型存储过程

---

## 1. 需求分析与角色边界

| 用户角色 | 对应实体 | 核心业务职责 |
|---|---|---|
| **管理员（学业中心）** | `academic_admin` | 四维标签体系维护、学生标签审核与审计、推荐打分多因子权重动态调参、全班画像宽表刷新与学期快照调度、推荐漏斗监控、数据库观测台验真 |
| **学生** | `student` | 查看个人 360° 画像宽表与多期成长快照雷达对比、申报技能/竞赛/科研标签及佐证材料、浏览导师/课题/竞赛可解释推荐与打分拆解、提交点击/收藏/申请/屏蔽/评分反馈、配置细粒度隐私授权矩阵与查看访问审计日志 |
| **第三类用户（教师/导师）** | `teacher_mentor` | 发布科研课题及所需标签权重（自动触发推荐重算）、在学生隐私授权范围内查看候选学生画像（未授权字段由数据库策略拦截脱敏）、审核学生科研/技能标签 |

完整覆盖选题 12 全部 7 项基本功能：
1. **画像宽表 / 物化视图**：`student_profile_wide` + `v_student_profile_realtime` + `sp_refresh_student_profile_wide`
2. **标签体系（课程/技能/竞赛/科研）**：`tag_category` + `tag`（支持父子层级树）+ `student_tag` + `target_tag_req`
3. **推荐打分（导师/课题/竞赛）**：`rec_scoring_rule` + `rec_result` + `fn_calc_tag_affinity` + `sp_compute_recommendations`
4. **推荐反馈与点击日志**：`rec_feedback_log` + `trg_rec_feedback_after_insert` + `v_rec_funnel_analytics`
5. **隐私授权与授权范围**：`privacy_auth_policy` + `profile_access_log` + `fn_check_privacy_access` + `v_student_profile_authorized`
6. **画像快照**：`student_profile_snapshot` + `sp_create_profile_snapshot`
7. **标签审核**：`tag_review_log` + `trg_tag_review_after_insert`

---

## 2. 概念数据模型（CDM / E-R 图）

```mermaid
erDiagram
    sys_user ||--o| student : "1:1 账号绑定"
    sys_user ||--o| teacher_mentor : "1:1 账号绑定"
    sys_user ||--o| academic_admin : "1:1 账号绑定"

    student ||--o{ student_course_grade : "修读成绩"
    course ||--o{ student_course_grade : "被修读"
    term ||--o{ student_course_grade : "所属学期"

    student ||--o{ student_competition_record : "竞赛获奖"
    competition ||--o{ student_competition_record : "赛项记录"
    term ||--o{ student_competition_record : "获奖学期"

    teacher_mentor ||--o{ research_project : "发布指导"
    student ||--o{ student_research_record : "参与科研"
    research_project ||--o{ student_research_record : "科研成员"
    term ||--o{ student_research_record : "参与学期"

    tag_category ||--o{ tag : "四维分类"
    tag ||--o{ tag : "父子层级"
    student ||--o{ student_tag : "持有/申报"
    tag ||--o{ student_tag : "标签定义"
    student_tag ||--o{ tag_review_log : "审核流水"
    sys_user ||--o{ tag_review_log : "审核人"

    student ||--|| student_profile_wide : "1:1 物化宽表"
    student ||--o{ student_profile_snapshot : "历次快照"
    term ||--o{ student_profile_snapshot : "快照学期"

    tag ||--o{ target_tag_req : "目标标签需求"
    rec_scoring_rule ||--o{ rec_result : "打分规则"
    student ||--o{ rec_result : "推荐结果"
    rec_result ||--o{ rec_feedback_log : "交互反馈"
    student ||--o{ rec_feedback_log : "点击行为"

    student ||--o{ privacy_auth_policy : "隐私授权策略"
    teacher_mentor ||--o{ privacy_auth_policy : "指定授权导师"
    student ||--o{ profile_access_log : "被访问主体"
    sys_user ||--o{ profile_access_log : "访问者"
    privacy_auth_policy ||--o{ profile_access_log : "命中策略"
```

---

## 3. 逻辑数据模型（LDM）与 23 实体清点

### 3.1 规范化（3NF）与受控反范式（画像宽表）权衡
- **源数据域与业务流水表（21 张表）严格满足第三范式（3NF）**：消除传递依赖与更新异常，如课程库 `course` 与修读成绩 `student_course_grade` 分离、标签字典 `tag` 与审核流水 `tag_review_log` 分离、推荐目标标签需求 `target_tag_req` 统一抽象。
- **核心建模点——画像宽表（`student_profile_wide`）采用受控反范式物化模式**：
  - 由于 MySQL 8.0 不原生支持 `CREATE MATERIALIZED VIEW`，直接实时聚合 6 张源表（成绩、课程、竞赛、科研、标签、分类）在并发筛选与推荐批量打分时开销较高。
  - 因此设计 **物理画像宽表 `student_profile_wide`**（含四维雷达分、已认证标签 JSON、`is_dirty` 脏标记、`version_no` 版本号与 `last_refreshed_at`）搭配 **实时视图 `v_student_profile_realtime`**。
  - 当触发器检测到新成绩入库（`trg_grade_after_insert`）或标签审核完成（`trg_tag_review_after_insert`）时自动将 `is_dirty = 1`；通过事务存储过程 `sp_refresh_student_profile_wide` 完成原子物化刷新，既保证高查询性能，又保证数据最终强一致。

### 3.2 全部 23 张实体表清单

| # | 表名 | 所属业务域 | 主键 (PK) | 核心外键与约束 |
|---|---|---|---|---|
| 1 | `sys_user` | 账号与组织 | `user_id` | `UNIQUE(username, email)`, `ENUM(role)` |
| 2 | `term` | 账号与组织 | `term_id` | `UNIQUE(term_code)`, `CHECK(end_date > start_date)` |
| 3 | `student` | 账号与组织 | `student_id` | `FK(user_id)`, `UNIQUE(student_no)`, `CHECK(grade_year)` |
| 4 | `teacher_mentor` | 账号与组织 | `mentor_id` | `FK(user_id)`, `CHECK(current_mentee_count <= max_mentee_quota)` |
| 5 | `academic_admin` | 账号与组织 | `admin_id` | `FK(user_id)`, `UNIQUE(staff_no)` |
| 6 | `course` | 学业与成果 | `course_id` | `UNIQUE(course_code)`, `CHECK(credits > 0)` |
| 7 | `student_course_grade` | 学业与成果 | `grade_id` | `FK(student_id, course_id, term_id)`, `CHECK(numeric_score, grade_point)` |
| 8 | `competition` | 学业与成果 | `competition_id` | `UNIQUE(comp_code)`, `CHECK(min_gpa_req)` |
| 9 | `student_competition_record` | 学业与成果 | `comp_rec_id` | `FK(student_id, competition_id, term_id)`, `CHECK(award_score)` |
| 10 | `research_project` | 学业与成果 | `project_id` | `FK(mentor_id)`, `CHECK(current_students <= max_students)` |
| 11 | `student_research_record` | 学业与成果 | `res_rec_id` | `FK(student_id, project_id, term_id)`, `CHECK(research_score)` |
| 12 | `tag_category` | 标签与审核 | `category_id` | `UNIQUE(category_code)` (`COURSE/SKILL/COMPETITION/RESEARCH`) |
| 13 | `tag` | 标签与审核 | `tag_id` | `FK(category_id)`, 自关联 `FK(parent_tag_id)` |
| 14 | `student_tag` | 标签与审核 | `student_tag_id` | `FK(student_id, tag_id, reviewed_by)`, 审核状态机 `ENUM` |
| 15 | `tag_review_log` | 标签与审核 | `review_log_id` | `FK(student_tag_id, reviewer_user_id)`, 驱动触发器同步状态 |
| 16 | `student_profile_wide` | 画像与快照 | `student_id` | `FK(student_id)` 1:1 物理画像宽表 (`is_dirty`, `version_no`) |
| 17 | `student_profile_snapshot` | 画像与快照 | `snapshot_id` | `FK(student_id, term_id, created_by)`, 不可变成长快照 |
| 18 | `target_tag_req` | 推荐与反馈 | `req_id` | `FK(tag_id)`, `UNIQUE(target_type, target_id, tag_id)` |
| 19 | `rec_scoring_rule` | 推荐与反馈 | `rule_id` | `FK(updated_by)`, `CHECK(四因子权重之和 = 1.000)` |
| 20 | `rec_result` | 推荐与反馈 | `rec_id` | `FK(student_id, rule_id)`, 含分项得分与可解释标签 JSON |
| 21 | `rec_feedback_log` | 推荐与反馈 | `feedback_id` | `FK(rec_id, student_id)`, 曝光/点击/收藏/申请/屏蔽/评分 |
| 22 | `privacy_auth_policy` | 隐私与审计 | `policy_id` | `FK(student_id, specific_mentor_id)`, `CHECK(有效期与特定导师约束)` |
| 23 | `profile_access_log` | 隐私与审计 | `access_log_id` | `FK(student_id, viewer_user_id, policy_id)`, 记录放行与脱敏模块 |

---

## 4. 物理设计（PDM）与高级数据库对象

### 4.1 6 个非主外键二级索引（实测 `EXPLAIN` 全部命中）
1. `idx_rec_student_type_score` ON `rec_result (student_id, target_type, is_dismissed, total_score DESC)` — 消除推荐 Top-N 排序 `filesort`（实测 `type=range, Extra=Using index condition`）。
2. `idx_feedback_analytics` ON `rec_feedback_log (target_type, action_type, created_at, student_id)` — 漏斗分析覆盖索引（实测 `type=range, Extra=Using where; Using index`）。
3. `idx_profile_wide_rank` ON `student_profile_wide (major_track, gpa DESC, research_score DESC)` — 宽表按培养方向排行（实测 `type=ref, Extra=NULL`）。
4. `idx_tag_category_name` ON `tag (category_id, tag_name)` — 四维标签检索加速。
5. `idx_snapshot_student_time` ON `student_profile_snapshot (student_id, term_id, snapshot_time DESC)` — 学生历次快照时间轴排序。
6. `idx_privacy_student_scope_valid` ON `privacy_auth_policy (student_id, audience_type, is_active, valid_until)` — 隐私鉴权热路径加速。

### 4.2 4 个视图、4 个触发器、5 个存储过程/函数
- **4 个视图**：`v_student_profile_realtime`、`v_student_profile_authorized`、`v_rec_explainable_detail`、`v_rec_funnel_analytics`
- **4 个触发器**：`trg_tag_review_after_insert`、`trg_grade_after_insert`、`trg_rec_feedback_after_insert`、`trg_privacy_policy_before_update`
- **2 个存储函数**：`fn_calc_tag_affinity`（仅计算已认证标签加权重合度）、`fn_check_privacy_access`（按 `SPECIFIC_MENTOR > MATCHED_MENTORS > ALL_MENTORS` 优先级鉴权）
- **3 个事务型存储过程**：`sp_refresh_student_profile_wide`、`sp_create_profile_snapshot`、`sp_compute_recommendations`（含 `ROW_NUMBER()` 窗口函数排名）

---

## 5. PowerDesigner 反向工程生成 CDM / LDM / PDM 指南（零报错）

本项目的 `database/schema.sql` 已专门规避指导书第 5 节提到的两大常见报错（显式为每条外键赋予全局唯一名称 `fk_*`，且未在主键/外键列重复创建多余单列索引）：

1. 打开 PowerDesigner → `File -> Reverse Engineer -> Database...`
2. DBMS 选择 `MySQL 5.0`（或 `MySQL 8.0`），Model name 填 `IEEE_Profiling_RecSys_PDM`。
3. 选择 `Using script files`，导入本项目 `database/schema.sql`，点击确定自动生成完整 **PDM** 图（23 张表、全部外键、6 个二级索引、视图与触发器）。
4. 在 PDM 界面点击 `Tools -> Generate Logical Data Model (Ctrl+Shift+L)` 自动生成 **LDM**（Notation 建议改为 `Entity/Relationship`）。
5. 在 LDM 界面点击 `Tools -> Generate Conceptual Data Model (Ctrl+Shift+C)` 自动生成 **CDM**，点击 `Tools -> Check Model (F4)` 确认 `0 error(s)` 后导出高清大图插入实验报告即可。
