-- ============================================================================
-- IEEE 荣誉班学生画像与科研推荐系统 - 数据库对象与 EXPLAIN 索引实证脚本
-- ============================================================================
USE `ieee_profiling_recsys`;

SELECT '=== 1. TABLE COUNT (Expected: 23) ===' AS section;
SELECT COUNT(*) AS table_count
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'ieee_profiling_recsys' AND TABLE_TYPE = 'BASE TABLE';

SELECT TABLE_NAME, TABLE_ROWS, TABLE_COMMENT
FROM information_schema.TABLES
WHERE TABLE_SCHEMA = 'ieee_profiling_recsys' AND TABLE_TYPE = 'BASE TABLE'
ORDER BY TABLE_NAME;

SELECT '=== 2. VIEWS (Expected: 4) ===' AS section;
SELECT TABLE_NAME AS view_name, IS_UPDATABLE
FROM information_schema.VIEWS
WHERE TABLE_SCHEMA = 'ieee_profiling_recsys'
ORDER BY TABLE_NAME;

SELECT '=== 3. NON-PK / NON-FK SECONDARY INDEXES (Expected: 6) ===' AS section;
SELECT DISTINCT TABLE_NAME, INDEX_NAME, GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX) AS indexed_columns
FROM information_schema.STATISTICS
WHERE TABLE_SCHEMA = 'ieee_profiling_recsys'
  AND INDEX_NAME LIKE 'idx_%'
GROUP BY TABLE_NAME, INDEX_NAME
ORDER BY TABLE_NAME, INDEX_NAME;

SELECT '=== 4. TRIGGERS (Expected: 4) ===' AS section;
SELECT TRIGGER_NAME, EVENT_MANIPULATION, ACTION_TIMING, EVENT_OBJECT_TABLE
FROM information_schema.TRIGGERS
WHERE TRIGGER_SCHEMA = 'ieee_profiling_recsys'
ORDER BY TRIGGER_NAME;

SELECT '=== 5. STORED PROCEDURES & FUNCTIONS (Expected: 5 = 3 PROC + 2 FUNC) ===' AS section;
SELECT ROUTINE_NAME, ROUTINE_TYPE, DTD_IDENTIFIER
FROM information_schema.ROUTINES
WHERE ROUTINE_SCHEMA = 'ieee_profiling_recsys'
ORDER BY ROUTINE_TYPE, ROUTINE_NAME;

SELECT '=== 6. EXPLAIN INDEX HIT VERIFICATION ===' AS section;
EXPLAIN SELECT rec_id, target_id, total_score, rank_no
FROM rec_result
WHERE student_id = 1 AND target_type = 'PROJECT' AND is_dismissed = 0
ORDER BY total_score DESC;

EXPLAIN SELECT target_type, action_type, COUNT(*)
FROM rec_feedback_log
WHERE target_type = 'MENTOR' AND action_type = 'CLICK' AND created_at >= '2025-01-01'
GROUP BY target_type, action_type;

EXPLAIN SELECT student_id, full_name, gpa, research_score
FROM student_profile_wide
WHERE major_track = '人工智能与机器学习'
ORDER BY gpa DESC;

SELECT '=== 7. FUNCTION & VIEW SPOT CHECK ===' AS section;
SELECT
  fn_calc_tag_affinity(1, 'PROJECT', 1) AS stu1_proj1_tag_affinity,
  fn_check_privacy_access(1, 3, 'GPA_GRADES') AS mentor_chen_can_see_stu1_gpa,
  fn_check_privacy_access(1, 4, 'GPA_GRADES') AS mentor_wang_can_see_stu1_gpa,
  fn_check_privacy_access(1, 4, 'SKILL_TAGS') AS mentor_wang_can_see_stu1_tags;

SELECT student_no, full_name, gpa, approved_tag_count, overall_index_score, version_no
FROM student_profile_wide
ORDER BY overall_index_score DESC
LIMIT 5;

SELECT student_name, target_type, target_name, total_score, rank_no, latest_action
FROM v_rec_explainable_detail
WHERE student_id = 1
ORDER BY target_type, rank_no
LIMIT 9;
