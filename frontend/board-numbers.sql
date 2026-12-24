-- 供需图谱（管理员首页）上每个数字的出处。只读，不改数据。
-- 每条查询上面写着它对应页面的哪一处，下面以 "-- >" 开头的是在初始种子数据上的查询结果，小数位和页面一致。
-- 演示会写库，之后查到的数字和注释不同，和页面仍然相同。
-- 用法：
--   docker exec -i ieee_profiling_mysql sh -c 'mysql -uroot -p"$MYSQL_ROOT_PASSWORD" --default-character-set=utf8mb4 --table ieee_profiling_recsys' < frontend/board-numbers.sql

SET NAMES utf8mb4 COLLATE utf8mb4_0900_ai_ci;
-- 页面上的筛选。方向可以填 人工智能、集成电路、机器人、网络安全，空串是全部；年级填 0 是全部。
SET @track = '', @grade = 0, @gpa = 0;
-- 页面上选中的学生和机会：林知行，导师陈志强。
SET @student = 1, @kind = 'MENTOR', @target = 1;

-- 1. 图两侧的标题「22 个机会里」「12 名学生里」和右上角的「全部 12 名学生」。算过推荐的导师、课题和竞赛都是机会。
SELECT (SELECT COUNT(DISTINCT target_type, target_id) FROM rec_result) AS 机会,
       (SELECT COUNT(*) FROM student_profile_wide WHERE major_track LIKE CONCAT(@track, '%') AND @grade IN (0, grade_year) AND gpa >= @gpa) AS 筛选后的学生,
       (SELECT COUNT(*) FROM student_profile_wide) AS 全部学生;
-- > 22 | 12 | 12

-- 2. 图中间每个标签两边的数字、珠子伸出的长度和上下顺序。第一行也是页面的大标题。
WITH s AS (
  SELECT * FROM student_profile_wide WHERE major_track LIKE CONCAT(@track, '%') AND @grade IN (0, grade_year) AND gpa >= @gpa
), opp AS (
  SELECT DISTINCT target_type, target_id FROM rec_result
), size AS (
  SELECT (SELECT COUNT(*) FROM opp) AS opps, (SELECT COUNT(*) FROM s) AS students
), tags AS (
  SELECT t.tag_id, t.tag_name, t.category_id, COALESCE(t.parent_tag_id, 0) AS parent_id,
         (SELECT COUNT(DISTINCT r.target_type, r.target_id) FROM target_tag_req r JOIN opp USING (target_type, target_id) WHERE r.tag_id = t.tag_id) AS need,
         (SELECT COUNT(*) FROM s WHERE JSON_CONTAINS(s.approved_tags_json->'$[*].tag_name', JSON_QUOTE(t.tag_name))) AS have,
         (SELECT COUNT(*) FROM student_tag x JOIN s USING (student_id) WHERE x.tag_id = t.tag_id AND x.review_status = 'PENDING') AS waiting
  FROM tag t
  WHERE t.is_active = 1
)
SELECT tag_name AS 标签, need AS 要求它的机会, have AS 具备它的学生, waiting AS 待审核的申报,
       ROUND(100 * need / opps, 1) AS 要求占比, ROUND(100 * have / students, 1) AS 具备占比
FROM tags CROSS JOIN size
ORDER BY need * students - have * opps DESC, need DESC, category_id, parent_id, tag_id;
-- > 大语言模型与推理加速 | 5 | 1 | 0 | 22.7 | 8.3
-- > PyTorch 深度学习 | 10 | 4 | 1 | 45.5 | 33.3
-- > 算法与数据结构 | 4 | 1 | 0 | 18.2 | 8.3
-- > 最优化与概率统计 | 4 | 1 | 0 | 18.2 | 8.3
-- > 机密计算与系统安全 | 2 | 0 | 1 | 9.1 | 0.0
-- > CUDA / Triton 算子 | 5 | 2 | 0 | 22.7 | 16.7
-- > 分布式存储与Raft | 3 | 1 | 1 | 13.6 | 8.3
-- > FPGA 原型验证 | 3 | 1 | 1 | 13.6 | 8.3
-- > AI Agent 与 RAG | 3 | 1 | 1 | 13.6 | 8.3
-- > C++ 高性能编程 | 6 | 3 | 0 | 27.3 | 25.0
-- > Python 工程开发 | 2 | 1 | 0 | 9.1 | 8.3
-- > Linux 内核与安全 | 2 | 1 | 0 | 9.1 | 8.3
-- > MuJoCo / Isaac 仿真 | 2 | 1 | 0 | 9.1 | 8.3
-- > ACM-ICPC 算法竞技 | 2 | 1 | 0 | 9.1 | 8.3
-- > 集创赛芯片实战 | 2 | 1 | 0 | 9.1 | 8.3
-- > RISC-V 体系结构 | 2 | 1 | 0 | 9.1 | 8.3
-- > 存内计算与低功耗芯片 | 2 | 1 | 1 | 9.1 | 8.3
-- > 具身智能与VLA控制 | 2 | 1 | 0 | 9.1 | 8.3
-- > 云原生数据库内核 | 2 | 1 | 0 | 9.1 | 8.3
-- > 三维视觉与3DGS | 2 | 1 | 0 | 9.1 | 8.3
-- > 图神经网络与组合优化 | 2 | 1 | 0 | 9.1 | 8.3
-- > SLAM 与自主导航 | 2 | 1 | 0 | 9.1 | 8.3
-- > Rust 系统编程 | 0 | 0 | 1 | 0.0 | 0.0
-- > ROS2 机器人框架 | 3 | 2 | 0 | 13.6 | 16.7
-- > 超算并行优化竞赛 | 1 | 1 | 0 | 4.5 | 8.3
-- > 信息安全与CTF攻防 | 1 | 1 | 0 | 4.5 | 8.3
-- > 机器学习理论 | 4 | 3 | 0 | 18.2 | 25.0
-- > SystemVerilog / RTL | 4 | 3 | 0 | 18.2 | 25.0
-- > 计算机体系结构 | 2 | 2 | 0 | 9.1 | 16.7
-- > 操作系统内核 | 2 | 2 | 0 | 9.1 | 16.7
-- > 数据库系统内核 | 2 | 2 | 0 | 9.1 | 16.7
-- > 数字集成电路基础 | 2 | 2 | 0 | 9.1 | 16.7
-- > 机器人学与控制 | 1 | 2 | 0 | 4.5 | 16.7
-- > MySQL 与查询调优 | 1 | 2 | 0 | 4.5 | 16.7
-- > 机器人对抗与电控 | 1 | 2 | 0 | 4.5 | 16.7
-- > 数学建模与英文写作 | 1 | 2 | 0 | 4.5 | 16.7

-- 3. 右栏的综合指数和全班表格的每一列。NULL 表示没有竞赛或科研记录，页面写「无记录」。
SELECT w.full_name AS 学生, w.student_no AS 学号, SUBSTRING_INDEX(w.major_track, '与', 1) AS 方向, w.grade_year AS 年级,
       ROUND(w.overall_index_score, 1) AS 综合指数, ROUND(w.academic_radar_score, 1) AS 学业, ROUND(w.skill_radar_score, 1) AS 技能,
       IF(w.competition_count = 0, NULL, ROUND(w.competition_radar_score, 1)) AS 竞赛,
       IF(w.research_project_count = 0, NULL, ROUND(w.research_radar_score, 1)) AS 科研,
       w.gpa AS GPA, COALESCE(JSON_LENGTH(w.approved_tags_json), 0) AS 标签,
       (SELECT COUNT(*) FROM student_tag x WHERE x.student_id = w.student_id AND x.review_status = 'PENDING') AS 待审, w.version_no AS 版本
FROM student_profile_wide w
WHERE w.major_track LIKE CONCAT(@track, '%') AND @grade IN (0, w.grade_year) AND w.gpa >= @gpa
ORDER BY w.overall_index_score DESC, w.gpa DESC;
-- > 林知行 | IEEE2023001 | 人工智能 | 2023 | 94.7 | 97.1 | 100.0 | 100.0 | 82.1 | 3.95 | 6 | 1 | 2
-- > 徐清妍 | IEEE2023006 | 人工智能 | 2023 | 94.3 | 95.5 | 100.0 | 100.0 | 82.8 | 3.96 | 6 | 0 | 2
-- > 吴承宇 | IEEE2023002 | 集成电路 | 2023 | 86.0 | 93.8 | 100.0 | 66.5 | 78.2 | 3.83 | 6 | 1 | 2
-- > 何沐阳 | IEEE2023005 | 人工智能 | 2023 | 85.5 | 93.2 | 100.0 | 63.9 | 78.9 | 3.84 | 5 | 0 | 2
-- > 张语桐 | IEEE2023003 | 机器人 | 2023 | 84.8 | 91.8 | 100.0 | 65.2 | 76.9 | 3.77 | 6 | 1 | 2
-- > 陈子墨 | IEEE2023004 | 网络安全 | 2023 | 84.8 | 90.4 | 100.0 | 66.5 | 77.6 | 3.68 | 6 | 1 | 2
-- > 高欣怡 | IEEE2024005 | 集成电路 | 2024 | 75.2 | 91.1 | 70.2 | 58.7 | 74.3 | 3.79 | 3 | 0 | 2
-- > 罗嘉豪 | IEEE2024004 | 人工智能 | 2024 | 63.4 | 86.4 | 82.1 | NULL | 67.8 | 3.58 | 4 | 0 | 2
-- > 黄思哲 | IEEE2024003 | 网络安全 | 2024 | 54.4 | 83.2 | 65.7 | 65.2 | NULL | 3.44 | 3 | 1 | 2
-- > 马天宇 | IEEE2024006 | 网络安全 | 2024 | 53.5 | 85.0 | 63.9 | 60.0 | NULL | 3.51 | 3 | 1 | 2
-- > 周婉清 | IEEE2024002 | 机器人 | 2024 | 52.9 | 87.9 | 60.1 | 57.4 | NULL | 3.65 | 3 | 0 | 2
-- > 杨景轩 | IEEE2024001 | 集成电路 | 2024 | 35.2 | 84.3 | 39.6 | NULL | NULL | 3.48 | 2 | 1 | 2

-- 4. 全班表格的标题，和下面那句「技能分有 6 人到了 100 分的上限」。
SELECT grade_year AS 年级, COUNT(*) AS 人数, ROUND(MIN(overall_index_score), 1) AS 最低, ROUND(MAX(overall_index_score), 1) AS 最高,
       SUM(skill_radar_score = 100) AS 技能分到上限
FROM student_profile_wide
WHERE major_track LIKE CONCAT(@track, '%') AND @grade IN (0, grade_year) AND gpa >= @gpa
GROUP BY grade_year
ORDER BY grade_year;
-- > 2023 | 6 | 84.8 | 94.7 | 6
-- > 2024 | 6 | 35.2 | 75.2 | 0

-- 5. 右栏的标题。每人每学期取最后一次快照，只比较快照学期完全相同的一批学生，取学期最多的那一批。
WITH s AS (
  SELECT * FROM student_profile_wide WHERE major_track LIKE CONCAT(@track, '%') AND @grade IN (0, grade_year) AND gpa >= @gpa
), latest AS (
  SELECT x.student_id, x.term_id, x.overall_index_score, ROW_NUMBER() OVER (PARTITION BY x.student_id, x.term_id ORDER BY x.snapshot_id DESC) AS k
  FROM student_profile_snapshot x JOIN s USING (student_id)
), runs AS (
  SELECT student_id, COUNT(*) AS terms, GROUP_CONCAT(term_id ORDER BY term_id) AS run FROM latest WHERE k = 1 GROUP BY student_id
)
SELECT t.term_code AS 学期, COUNT(*) AS 人数, ROUND(AVG(l.overall_index_score), 1) AS 平均综合指数
FROM latest l JOIN runs USING (student_id) JOIN term t USING (term_id)
WHERE l.k = 1 AND run = (SELECT run FROM runs WHERE terms > 1 GROUP BY run ORDER BY MAX(terms) DESC, COUNT(*) DESC LIMIT 1)
GROUP BY t.term_id, t.term_code
ORDER BY t.term_id;
-- > 2024-FALL | 3 | 46.3
-- > 2025-SPRING | 3 | 79.8
-- > 2025-FALL | 3 | 88.5

-- 6. 右栏横线上较小的灰点：除了最近一期，每名学生以前各学期的综合指数。
WITH latest AS (
  SELECT x.*, ROW_NUMBER() OVER (PARTITION BY student_id, term_id ORDER BY snapshot_id DESC) AS k,
         MAX(term_id) OVER (PARTITION BY student_id) AS last_term
  FROM student_profile_snapshot x
)
SELECT w.full_name AS 学生, t.term_code AS 学期, l.overall_index_score AS 综合指数
FROM latest l JOIN student_profile_wide w USING (student_id) JOIN term t USING (term_id)
WHERE l.k = 1 AND l.term_id < l.last_term AND w.major_track LIKE CONCAT(@track, '%') AND @grade IN (0, w.grade_year) AND w.gpa >= @gpa
ORDER BY w.overall_index_score DESC, w.gpa DESC, l.term_id;
-- > 林知行 | 2024-FALL | 45.67
-- > 林知行 | 2025-SPRING | 81.68
-- > 徐清妍 | 2025-SPRING | 87.94
-- > 吴承宇 | 2024-FALL | 45.52
-- > 吴承宇 | 2025-SPRING | 79.65
-- > 张语桐 | 2024-FALL | 47.80
-- > 张语桐 | 2025-SPRING | 78.11
-- > 陈子墨 | 2025-SPRING | 78.48

-- 7. 左栏的标题「推荐被看到 12 次，收到 3 次申请」和下面的四个次数。不受筛选影响。
SELECT SUM(action_type = 'IMPRESSION') AS 曝光, SUM(action_type = 'CLICK') AS 点击, SUM(action_type = 'BOOKMARK') AS 收藏,
       SUM(action_type = 'APPLY') AS 申请, SUM(action_type = 'DISMISS') AS 不感兴趣
FROM rec_feedback_log;
-- > 12 | 9 | 4 | 3 | 1

-- 8. 左栏每个机会前面的「申请 1」「收藏 1」：写的是走得最远的一步。推荐配置页最下面的表用的也是这些次数。
SELECT x.kind AS 类型, x.name AS 机会, COALESCE(SUM(f.action_type = 'IMPRESSION'), 0) AS 曝光, COALESCE(SUM(f.action_type = 'CLICK'), 0) AS 点击,
       COALESCE(SUM(f.action_type = 'BOOKMARK'), 0) AS 收藏, COALESCE(SUM(f.action_type = 'APPLY'), 0) AS 申请,
       COALESCE(SUM(f.action_type = 'DISMISS'), 0) AS 不感兴趣
FROM (
  SELECT 'MENTOR' AS kind, mentor_id AS id, full_name AS name, 1 AS place FROM teacher_mentor
  UNION ALL SELECT 'PROJECT', project_id, title, 2 FROM research_project
  UNION ALL SELECT 'COMPETITION', competition_id, comp_name, 3 FROM competition
) x
LEFT JOIN rec_feedback_log f ON f.target_type = x.kind AND f.target_id = x.id
WHERE (x.kind, x.id) IN (SELECT target_type, target_id FROM rec_result)
GROUP BY x.kind, x.id, x.name, x.place
ORDER BY x.place, x.id;
-- > MENTOR | 陈志强 | 1 | 1 | 1 | 0 | 0
-- > MENTOR | 王海涛 | 2 | 1 | 0 | 1 | 1
-- > MENTOR | 赵晓琳 | 1 | 1 | 0 | 0 | 0
-- > MENTOR | 刘建国 | 0 | 0 | 0 | 0 | 0
-- > MENTOR | 周雨晴 | 1 | 1 | 0 | 0 | 0
-- > MENTOR | 孙文博 | 0 | 0 | 0 | 0 | 0
-- > PROJECT | 面向长上下文大模型的低比特 KV-Cache 压缩与 CUDA 推理引擎 | 1 | 1 | 0 | 1 | 0
-- > PROJECT | 多智能体科学文献检索与自动化实验规划系统 | 0 | 0 | 0 | 0 | 0
-- > PROJECT | 开源 RISC-V 向量扩展(RVV 1.0)矩阵加速单元设计与 FPGA 验证 | 1 | 1 | 0 | 0 | 0
-- > PROJECT | 低功耗存内计算(CIM)边缘芯片高层次综合建模 | 0 | 0 | 0 | 0 | 0
-- > PROJECT | 基于视觉-语言-动作(VLA)模型的桌面灵巧操作与仿真迁移 | 1 | 0 | 1 | 0 | 0
-- > PROJECT | 云原生分布式 HTAP 数据库混合事务与查询优化器原型 | 1 | 1 | 0 | 1 | 0
-- > PROJECT | 动态场景 3D 高斯泼溅(4D-GS)实时重建与几何一致性优化 | 0 | 0 | 0 | 0 | 0
-- > PROJECT | 面向大规模组合优化问题的图神经网络求解器理论与实现 | 0 | 0 | 1 | 0 | 0
-- > COMPETITION | ACM-ICPC 国际大学生程序设计竞赛 | 1 | 1 | 0 | 0 | 0
-- > COMPETITION | 全国大学生集成电路创新创业大赛(集创赛) | 0 | 0 | 0 | 0 | 0
-- > COMPETITION | RoboMaster 机甲大师高校联盟赛 | 0 | 0 | 0 | 0 | 0
-- > COMPETITION | ASC 世界大学生超级计算机竞赛 | 1 | 1 | 0 | 0 | 0
-- > COMPETITION | 全国大学生信息安全竞赛(作品赛/创新实践) | 0 | 0 | 0 | 0 | 0
-- > COMPETITION | IEEE LLM Agent 科研评测挑战赛 | 1 | 0 | 1 | 0 | 0
-- > COMPETITION | 美国大学生数学建模竞赛 (MCM/ICM) | 0 | 0 | 0 | 0 | 0
-- > COMPETITION | 全国大学生计算机系统能力大赛(OS/DB赛道) | 0 | 0 | 0 | 0 | 0

-- 9. 「7 个标签等审核」，左侧导航上的 7。先看哪一个，按第 2 条的顺序取最靠前的标签。
SELECT s.full_name AS 学生, t.tag_name AS 标签
FROM student_tag x JOIN tag t USING (tag_id) JOIN student_profile_wide s USING (student_id)
WHERE x.review_status = 'PENDING' AND s.major_track LIKE CONCAT(@track, '%') AND @grade IN (0, s.grade_year) AND s.gpa >= @gpa
ORDER BY x.student_tag_id;
-- > 林知行 | AI Agent 与 RAG
-- > 吴承宇 | 存内计算与低功耗芯片
-- > 张语桐 | PyTorch 深度学习
-- > 陈子墨 | Rust 系统编程
-- > 杨景轩 | FPGA 原型验证
-- > 黄思哲 | 机密计算与系统安全
-- > 马天宇 | 分布式存储与Raft

-- 10. 「画像都是最新的」（待刷新为 0）、「12 份画像都和实时视图一致」和最近刷新的时间。
SELECT SUM(w.is_dirty) AS 待刷新, SUM(w.gpa = v.realtime_gpa AND w.approved_tag_count = v.realtime_approved_tags) AS 和实时视图一致,
       DATE_FORMAT(MAX(w.last_refreshed_at), '%Y-%m-%d %H:%i') AS 最近刷新
FROM student_profile_wide w JOIN v_student_profile_realtime v USING (student_id)
WHERE w.major_track LIKE CONCAT(@track, '%') AND @grade IN (0, w.grade_year) AND w.gpa >= @gpa;
-- > 0 | 12 | 建库的时间

-- 11. 「画像被查看 5 次，1 次隐藏了部分内容」和页面最下面的查看记录。接口最多返回最近 60 条。
SELECT DATE_FORMAT(p.accessed_at, '%Y-%m-%d %H:%i') AS 时间, u.display_name AS 查看人, s.full_name AS 学生,
       p.accessed_modules AS 看到了, p.denied_modules AS 没看到
FROM (SELECT * FROM profile_access_log ORDER BY accessed_at DESC LIMIT 60) p
JOIN sys_user u ON u.user_id = p.viewer_user_id
JOIN student_profile_wide s USING (student_id)
WHERE s.major_track LIKE CONCAT(@track, '%') AND @grade IN (0, s.grade_year) AND s.gpa >= @gpa
ORDER BY p.accessed_at DESC;
-- > 2025-11-08 08:30 | 周明远(学业中心) | 林知行 | BASIC,GPA_GRADES,SKILL_TAGS,COMPETITION,RESEARCH,CONTACT | 无
-- > 2025-11-07 09:45 | 赵晓琳 副教授 | 张语桐 | BASIC,GPA_GRADES,SKILL_TAGS,COMPETITION,RESEARCH,CONTACT | 无
-- > 2025-11-06 11:30 | 王海涛 教授 | 吴承宇 | BASIC,GPA_GRADES,SKILL_TAGS,COMPETITION,RESEARCH,CONTACT | 无
-- > 2025-11-06 10:15 | 王海涛 教授 | 林知行 | BASIC,SKILL_TAGS,COMPETITION,RESEARCH | GPA_GRADES,CONTACT
-- > 2025-11-05 14:20 | 陈志强 教授 | 林知行 | BASIC,GPA_GRADES,SKILL_TAGS,COMPETITION,RESEARCH,CONTACT | 无

-- 12. 选中一名学生以后，左栏变成这名学生和每个机会的匹配分；再选一个机会，图上面写出四个分项和权重。
SELECT r.target_type AS 类型, r.target_id AS 编号, ROUND(r.total_score, 1) AS 匹配分,
       CONCAT(ROUND(r.tag_match_score, 1), ' × ', ROUND(100 * w.w_tag_match), '%') AS 标签,
       CONCAT(ROUND(r.academic_fit_score, 1), ' × ', ROUND(100 * w.w_academic_fit), '%') AS 学业,
       CONCAT(ROUND(r.research_comp_score, 1), ' × ', ROUND(100 * w.w_research_comp), '%') AS 科研竞赛,
       CONCAT(ROUND(r.feedback_pref_score, 1), ' × ', ROUND(100 * w.w_feedback_pref), '%') AS 历史偏好,
       COALESCE(JSON_LENGTH(r.matched_tags_json), 0) AS 命中,
       COALESCE(JSON_LENGTH(r.matched_tags_json), 0) + COALESCE(JSON_LENGTH(r.missing_tags_json), 0) AS 要求
FROM rec_result r JOIN rec_scoring_rule w USING (target_type)
WHERE r.student_id = @student
ORDER BY FIELD(r.target_type, 'MENTOR', 'PROJECT', 'COMPETITION'), r.target_id;
-- > MENTOR | 1 | 95.5 | 95.3 × 45% | 100.0 × 25% | 88.4 × 20% | 99.0 × 10% | 4 | 5
-- > MENTOR | 2 | 44.7 | 0.0 × 45% | 100.0 × 25% | 88.4 × 20% | 20.0 × 10% | 0 | 5
-- > MENTOR | 3 | 57.0 | 18.6 × 45% | 100.0 × 25% | 88.4 × 20% | 60.0 × 10% | 1 | 5
-- > MENTOR | 4 | 56.9 | 18.2 × 45% | 100.0 × 25% | 88.4 × 20% | 60.0 × 10% | 1 | 5
-- > MENTOR | 5 | 82.6 | 75.4 × 45% | 100.0 × 25% | 88.4 × 20% | 60.0 × 10% | 3 | 4
-- > MENTOR | 6 | 56.6 | 17.6 × 45% | 100.0 × 25% | 88.4 × 20% | 60.0 × 10% | 1 | 5
-- > PROJECT | 1 | 96.9 | 100.0 × 50% | 100.0 × 20% | 90.2 × 20% | 89.0 × 10% | 4 | 4
-- > PROJECT | 2 | 71.5 | 54.9 × 50% | 100.0 × 20% | 90.2 × 20% | 60.0 × 10% | 2 | 4
-- > PROJECT | 3 | 44.0 | 0.0 × 50% | 100.0 × 20% | 90.2 × 20% | 60.0 × 10% | 0 | 4
-- > PROJECT | 4 | 44.0 | 0.0 × 50% | 100.0 × 20% | 90.2 × 20% | 60.0 × 10% | 0 | 4
-- > PROJECT | 5 | 54.7 | 21.3 × 50% | 100.0 × 20% | 90.2 × 20% | 60.0 × 10% | 1 | 4
-- > PROJECT | 6 | 53.3 | 18.6 × 50% | 100.0 × 20% | 90.2 × 20% | 60.0 × 10% | 1 | 5
-- > PROJECT | 7 | 82.1 | 76.1 × 50% | 100.0 × 20% | 90.2 × 20% | 60.0 × 10% | 3 | 4
-- > PROJECT | 8 | 55.5 | 22.9 × 50% | 100.0 × 20% | 90.2 × 20% | 60.0 × 10% | 1 | 4
-- > COMPETITION | 1 | 61.0 | 22.1 × 45% | 100.0 × 15% | 100.0 × 30% | 60.0 × 10% | 1 | 4
-- > COMPETITION | 2 | 51.0 | 0.0 × 45% | 100.0 × 15% | 100.0 × 30% | 60.0 × 10% | 0 | 4
-- > COMPETITION | 3 | 51.0 | 0.0 × 45% | 100.0 × 15% | 100.0 × 30% | 60.0 × 10% | 0 | 4
-- > COMPETITION | 4 | 96.4 | 100.0 × 45% | 100.0 × 15% | 100.0 × 30% | 64.0 × 10% | 4 | 4
-- > COMPETITION | 5 | 51.0 | 0.0 × 45% | 100.0 × 15% | 100.0 × 30% | 60.0 × 10% | 0 | 4
-- > COMPETITION | 6 | 81.3 | 64.0 × 45% | 100.0 × 15% | 100.0 × 30% | 75.0 × 10% | 2 | 4
-- > COMPETITION | 7 | 61.2 | 22.6 × 45% | 100.0 × 15% | 100.0 × 30% | 60.0 × 10% | 1 | 4
-- > COMPETITION | 8 | 62.2 | 24.9 × 45% | 100.0 × 15% | 100.0 × 30% | 60.0 × 10% | 1 | 4

-- 13. 选中一个机会以后，右栏变成每名学生和它的匹配分。NULL 表示没有算过推荐，页面写「没有算过」。
SELECT s.full_name AS 学生, ROUND(r.total_score, 1) AS 匹配分
FROM student_profile_wide s
LEFT JOIN rec_result r ON r.student_id = s.student_id AND r.target_type = @kind AND r.target_id = @target
WHERE s.major_track LIKE CONCAT(@track, '%') AND @grade IN (0, s.grade_year) AND s.gpa >= @gpa
ORDER BY s.overall_index_score DESC, s.gpa DESC;
-- > 林知行 | 95.5
-- > 徐清妍 | 58.4
-- > 吴承宇 | 47.1
-- > 何沐阳 | 73.9
-- > 张语桐 | 46.1
-- > 陈子墨 | 44.8
-- > 高欣怡 | 43.9
-- > 罗嘉豪 | 62.3
-- > 黄思哲 | 28.7
-- > 马天宇 | 29.6
-- > 周婉清 | 31.5
-- > 杨景轩 | 27.5

-- 14. 数据库观测台最上面的六个数。
SELECT (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'BASE TABLE') AS 表,
       (SELECT COUNT(*) FROM information_schema.TABLES WHERE TABLE_SCHEMA = DATABASE() AND TABLE_TYPE = 'VIEW') AS 视图,
       (SELECT COUNT(DISTINCT TABLE_NAME, INDEX_NAME) FROM information_schema.STATISTICS WHERE TABLE_SCHEMA = DATABASE() AND INDEX_NAME LIKE 'idx\_%') AS 二级索引,
       (SELECT COUNT(*) FROM information_schema.TRIGGERS WHERE TRIGGER_SCHEMA = DATABASE()) AS 触发器,
       (SELECT COUNT(*) FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA = DATABASE() AND ROUTINE_TYPE = 'PROCEDURE') AS 存储过程,
       (SELECT COUNT(*) FROM information_schema.ROUTINES WHERE ROUTINE_SCHEMA = DATABASE() AND ROUTINE_TYPE = 'FUNCTION') AS 函数;
-- > 23 | 4 | 6 | 4 | 3 | 2
