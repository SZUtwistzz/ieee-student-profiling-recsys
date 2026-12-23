-- 看板原型里每一类数字的出处。注释里的结果是在初始种子数据上查到的，保留一位小数，和页面一致。
-- 用法：mysql -u<用户> -p ieee_profiling_recsys < frontend/prototypes/numbers.sql

-- 1. 机会总数和学生总数，也就是占比的分母：22，12
SELECT (SELECT COUNT(*) FROM teacher_mentor) + (SELECT COUNT(*) FROM research_project) + (SELECT COUNT(*) FROM competition) AS opportunities,
       (SELECT COUNT(*) FROM student) AS students;

-- 2. 每个标签有多少机会要求、多少学生具备、多少申报待审，按占比之差排序（能力缺口、供需图谱）
--    「具备」读的是宽表里汇总好的标签，画像刷新后和 student_tag 里已通过的条数相同（见第 9 条）
--    36 行，前三行：大语言模型与推理加速 5 1 0，PyTorch 深度学习 10 4 1，算法与数据结构 4 1 0
WITH size AS (
  SELECT (SELECT COUNT(*) FROM teacher_mentor) + (SELECT COUNT(*) FROM research_project) + (SELECT COUNT(*) FROM competition) AS opportunities,
         (SELECT COUNT(*) FROM student) AS students
), supply AS (
  SELECT t.tag_id, t.tag_name, t.category_id, t.parent_tag_id,
         (SELECT COUNT(DISTINCT r.target_type, r.target_id) FROM target_tag_req r WHERE r.tag_id = t.tag_id) AS need,
         (SELECT COUNT(*) FROM student_profile_wide w WHERE JSON_CONTAINS(w.approved_tags_json->'$[*].tag_name', JSON_QUOTE(t.tag_name))) AS have,
         (SELECT COUNT(*) FROM student_tag s WHERE s.tag_id = t.tag_id AND s.review_status IN ('PENDING', 'REVISION_REQUIRED')) AS waiting
  FROM tag t
  WHERE t.is_active = 1
)
SELECT tag_name, need, have, waiting,
       ROUND(100 * need / opportunities, 1) AS need_pct, ROUND(100 * have / students, 1) AS have_pct
FROM supply CROSS JOIN size
ORDER BY need / opportunities - have / students DESC, need DESC, category_id, COALESCE(parent_tag_id, 0), tag_id;

-- 3. 每名学生的 GPA、综合指数和四维分；NULL 表示没有竞赛或科研记录，页面写「无记录」
SELECT student_id, full_name, gpa, ROUND(overall_index_score, 1) AS overall, ROUND(academic_radar_score, 1) AS academic,
       ROUND(skill_radar_score, 1) AS skill,
       IF(competition_count = 0, NULL, ROUND(competition_radar_score, 1)) AS competition,
       IF(research_project_count = 0, NULL, ROUND(research_radar_score, 1)) AS research
FROM student_profile_wide
ORDER BY overall_index_score DESC;

-- 4. 两个年级的综合指数范围：2023 级 6 人 84.8 到 94.7，2024 级 6 人 35.2 到 75.2；技能分到 100 上限的有 6 人
SELECT grade_year, COUNT(*) AS n, ROUND(MIN(overall_index_score), 1) AS lowest, ROUND(MAX(overall_index_score), 1) AS highest,
       SUM(skill_radar_score = 100) AS skill_at_cap
FROM student_profile_wide
GROUP BY grade_year;

-- 5. 成长：每人每学期取最后一次快照
--    所有人的平均 46.3、81.2、72.0（3、5、12 人），快照期数最多的同一批 3 人的平均 46.3、79.8、88.5
WITH ranked AS (
  SELECT s.*, ROW_NUMBER() OVER (PARTITION BY student_id, term_id ORDER BY snapshot_id DESC) AS k
  FROM student_profile_snapshot s
), latest AS (
  SELECT ranked.*, COUNT(*) OVER (PARTITION BY student_id) AS terms FROM ranked WHERE k = 1
)
SELECT t.term_code, COUNT(*) AS n, ROUND(AVG(l.overall_index_score), 1) AS everyone,
       ROUND(AVG(IF(l.terms = (SELECT MAX(terms) FROM latest), l.overall_index_score, NULL)), 1) AS same_students
FROM latest l
JOIN term t USING (term_id)
GROUP BY t.term_id, t.term_code
ORDER BY t.term_id;

-- 6. 推荐互动次数：曝光 12，点击 9，收藏 4，申请 3，评分 3，不感兴趣 1
SELECT action_type, COUNT(*) AS n FROM rec_feedback_log GROUP BY action_type;

-- 7. 每个机会的曝光、点击、收藏、申请次数（报告的明细表，供需图谱左栏）
SELECT target_type, target_id, SUM(action_type = 'IMPRESSION') AS seen, SUM(action_type = 'CLICK') AS opened,
       SUM(action_type = 'BOOKMARK') AS saved, SUM(action_type = 'APPLY') AS applied
FROM rec_feedback_log
GROUP BY target_type, target_id
ORDER BY applied DESC, saved DESC, opened DESC;

-- 8. 等审核的标签 7 个，待刷新的画像 0 份
SELECT (SELECT COUNT(*) FROM student_tag WHERE review_status IN ('PENDING', 'REVISION_REQUIRED')) AS waiting_reviews,
       (SELECT COUNT(*) FROM student_profile_wide WHERE is_dirty = 1) AS stale_profiles;

-- 9. 宽表和实时视图一致的画像：12
SELECT COUNT(*) AS consistent
FROM student_profile_wide w
JOIN v_student_profile_realtime v USING (student_id)
WHERE w.gpa = v.realtime_gpa AND w.approved_tag_count = v.realtime_approved_tags;

-- 10. 画像被查看 5 次，其中 1 次隐藏了部分内容
SELECT COUNT(*) AS visits, SUM(denied_modules <> '') AS with_hidden_parts FROM profile_access_log;

-- 11. 一对学生和机会的匹配分和权重，换 WHERE 里的编号可以查任意一对：林知行和陈志强 95.5
SELECT s.full_name, r.target_type, r.target_id, ROUND(r.total_score, 1) AS total,
       ROUND(r.tag_match_score, 1) AS tag_match, w.w_tag_match, ROUND(r.academic_fit_score, 1) AS academic, w.w_academic_fit,
       ROUND(r.research_comp_score, 1) AS research, w.w_research_comp, ROUND(r.feedback_pref_score, 1) AS preference, w.w_feedback_pref
FROM rec_result r
JOIN student s USING (student_id)
JOIN rec_scoring_rule w ON w.rule_id = r.rule_id
WHERE s.student_id = 1 AND r.target_type = 'MENTOR' AND r.target_id = 1;
