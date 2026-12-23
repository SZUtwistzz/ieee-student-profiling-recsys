-- ============================================================================
-- IEEE 荣誉班学生画像与科研推荐系统 (Lab 04 · Topic 12)
-- DBMS: MySQL 8.0+ (InnoDB, utf8mb4)
-- Scale: 23 Core Entities, 4 Views, 6 Non-PK/FK Indexes, 4 Triggers,
--        2 Stored Functions, 3 Transactional Stored Procedures
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS `ieee_profiling_recsys`
  DEFAULT CHARACTER SET utf8mb4
  DEFAULT COLLATE utf8mb4_0900_ai_ci;

USE `ieee_profiling_recsys`;

-- Drop routines, views, triggers, tables cleanly for idempotent re-runs
DROP PROCEDURE IF EXISTS `sp_compute_recommendations`;
DROP PROCEDURE IF EXISTS `sp_create_profile_snapshot`;
DROP PROCEDURE IF EXISTS `sp_refresh_student_profile_wide`;
DROP FUNCTION IF EXISTS `fn_check_privacy_access`;
DROP FUNCTION IF EXISTS `fn_calc_tag_affinity`;

DROP VIEW IF EXISTS `v_rec_funnel_analytics`;
DROP VIEW IF EXISTS `v_rec_explainable_detail`;
DROP VIEW IF EXISTS `v_student_profile_authorized`;
DROP VIEW IF EXISTS `v_student_profile_realtime`;

DROP TABLE IF EXISTS `profile_access_log`;
DROP TABLE IF EXISTS `privacy_auth_policy`;
DROP TABLE IF EXISTS `rec_feedback_log`;
DROP TABLE IF EXISTS `rec_result`;
DROP TABLE IF EXISTS `rec_scoring_rule`;
DROP TABLE IF EXISTS `target_tag_req`;
DROP TABLE IF EXISTS `student_profile_snapshot`;
DROP TABLE IF EXISTS `student_profile_wide`;
DROP TABLE IF EXISTS `tag_review_log`;
DROP TABLE IF EXISTS `student_tag`;
DROP TABLE IF EXISTS `tag`;
DROP TABLE IF EXISTS `tag_category`;
DROP TABLE IF EXISTS `student_research_record`;
DROP TABLE IF EXISTS `research_project`;
DROP TABLE IF EXISTS `student_competition_record`;
DROP TABLE IF EXISTS `competition`;
DROP TABLE IF EXISTS `student_course_grade`;
DROP TABLE IF EXISTS `course`;
DROP TABLE IF EXISTS `academic_admin`;
DROP TABLE IF EXISTS `teacher_mentor`;
DROP TABLE IF EXISTS `student`;
DROP TABLE IF EXISTS `term`;
DROP TABLE IF EXISTS `sys_user`;

SET FOREIGN_KEY_CHECKS = 1;

-- ============================================================================
-- DOMAIN 1: Accounts, Roles & Academic Calendar (5 Tables)
-- ============================================================================

-- 1. Unified system user accounts
CREATE TABLE `sys_user` (
  `user_id`        BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '用户主键ID',
  `username`       VARCHAR(64)     NOT NULL COMMENT '登录用户名',
  `password_hash`  VARCHAR(255)    NOT NULL COMMENT 'PBKDF2-SHA256 密码哈希',
  `role`           ENUM('ADMIN','STUDENT','MENTOR') NOT NULL COMMENT '用户角色：学业中心管理员/学生/教师导师',
  `display_name`   VARCHAR(64)     NOT NULL COMMENT '界面展示姓名',
  `email`          VARCHAR(128)    NOT NULL COMMENT '联系邮箱',
  `status`         ENUM('ACTIVE','DISABLED') NOT NULL DEFAULT 'ACTIVE' COMMENT '账号状态',
  `last_login_at`  DATETIME        NULL     COMMENT '最近登录时间',
  `created_at`     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  `updated_at`     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`user_id`),
  UNIQUE KEY `uk_sys_user_username` (`username`),
  UNIQUE KEY `uk_sys_user_email` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='1. 系统统一用户表';

-- 2. Academic terms / semesters
CREATE TABLE `term` (
  `term_id`     INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '学期主键ID',
  `term_code`   VARCHAR(16)  NOT NULL COMMENT '学期编码，如 2025-FALL',
  `term_name`   VARCHAR(64)  NOT NULL COMMENT '学期名称',
  `start_date`  DATE         NOT NULL COMMENT '开始日期',
  `end_date`    DATE         NOT NULL COMMENT '结束日期',
  `is_current`  TINYINT(1)   NOT NULL DEFAULT 0 COMMENT '是否当前学期(1是/0否)',
  PRIMARY KEY (`term_id`),
  UNIQUE KEY `uk_term_code` (`term_code`),
  CONSTRAINT `chk_term_dates` CHECK (`end_date` > `start_date`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='2. 学期表';

-- 3. Student profiles
CREATE TABLE `student` (
  `student_id`   BIGINT UNSIGNED   NOT NULL AUTO_INCREMENT COMMENT '学生主键ID',
  `user_id`      BIGINT UNSIGNED   NOT NULL COMMENT '关联用户ID',
  `student_no`   VARCHAR(32)       NOT NULL COMMENT '学号',
  `full_name`    VARCHAR(64)       NOT NULL COMMENT '学生姓名',
  `gender`       ENUM('M','F','OTHER') NOT NULL COMMENT '性别',
  `grade_year`   SMALLINT UNSIGNED NOT NULL COMMENT '入学年级',
  `class_name`   VARCHAR(64)       NOT NULL COMMENT '所属IEEE荣誉班级',
  `major_track`  VARCHAR(64)       NOT NULL COMMENT '专业/培养方向',
  `phone`        VARCHAR(32)       NULL     COMMENT '联系电话(敏感字段，受隐私策略保护)',
  `github_url`   VARCHAR(255)      NULL     COMMENT 'GitHub 主页链接',
  `career_goal`  ENUM('PHD','MASTER','INDUSTRY_RD','UNDECIDED') NOT NULL DEFAULT 'PHD' COMMENT '深造/发展意向',
  `bio`          VARCHAR(500)      NULL     COMMENT '个人科研简介',
  `created_at`   DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '建档时间',
  PRIMARY KEY (`student_id`),
  UNIQUE KEY `uk_student_user_id` (`user_id`),
  UNIQUE KEY `uk_student_no` (`student_no`),
  CONSTRAINT `fk_student_sys_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_student_grade_year` CHECK (`grade_year` BETWEEN 2018 AND 2035)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='3. IEEE荣誉班学生表';

-- 4. Teachers / Research Mentors (Third User Role)
CREATE TABLE `teacher_mentor` (
  `mentor_id`             BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT COMMENT '导师主键ID',
  `user_id`               BIGINT UNSIGNED  NOT NULL COMMENT '关联用户ID',
  `employee_no`           VARCHAR(32)      NOT NULL COMMENT '教师工号',
  `full_name`             VARCHAR(64)      NOT NULL COMMENT '导师姓名',
  `title`                 ENUM('PROFESSOR','ASSOC_PROF','ASST_PROF','LECTURER','INDUSTRY_MENTOR') NOT NULL COMMENT '职称',
  `department`            VARCHAR(100)     NOT NULL COMMENT '所属院系/研究所',
  `lab_name`              VARCHAR(128)     NOT NULL COMMENT '所属实验室/课题组',
  `research_direction`    VARCHAR(255)     NOT NULL COMMENT '主要研究方向',
  `min_gpa_req`           DECIMAL(3,2)     NOT NULL DEFAULT 3.20 COMMENT '建议最低GPA门槛',
  `max_mentee_quota`      TINYINT UNSIGNED NOT NULL DEFAULT 5 COMMENT '最大带生名额',
  `current_mentee_count`  TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '当前已带学生数',
  `accepting_students`    TINYINT(1)       NOT NULL DEFAULT 1 COMMENT '是否接收本科科研生(1是/0否)',
  `office_location`       VARCHAR(128)     NULL     COMMENT '办公室地点',
  `bio`                   VARCHAR(600)     NULL     COMMENT '导师学术简介',
  `created_at`            DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '建档时间',
  PRIMARY KEY (`mentor_id`),
  UNIQUE KEY `uk_mentor_user_id` (`user_id`),
  UNIQUE KEY `uk_mentor_employee_no` (`employee_no`),
  CONSTRAINT `fk_mentor_sys_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_mentor_min_gpa` CHECK (`min_gpa_req` BETWEEN 0.00 AND 4.50),
  CONSTRAINT `chk_mentor_quota` CHECK (`current_mentee_count` <= `max_mentee_quota`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='4. 教师与科研导师表';

-- 5. Academic Center Administrators
CREATE TABLE `academic_admin` (
  `admin_id`     BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '管理员主键ID',
  `user_id`      BIGINT UNSIGNED NOT NULL COMMENT '关联用户ID',
  `staff_no`     VARCHAR(32)     NOT NULL COMMENT '行政工号',
  `full_name`    VARCHAR(64)     NOT NULL COMMENT '管理员姓名',
  `office_name`  VARCHAR(100)    NOT NULL DEFAULT 'IEEE荣誉班学业发展中心' COMMENT '所属中心',
  `duty_scope`   VARCHAR(255)    NOT NULL COMMENT '职责范围',
  `created_at`   DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '建档时间',
  PRIMARY KEY (`admin_id`),
  UNIQUE KEY `uk_admin_user_id` (`user_id`),
  UNIQUE KEY `uk_admin_staff_no` (`staff_no`),
  CONSTRAINT `fk_admin_sys_user` FOREIGN KEY (`user_id`) REFERENCES `sys_user` (`user_id`) ON DELETE RESTRICT ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='5. 学业中心管理员表';

-- ============================================================================
-- DOMAIN 2: Courses, Competitions & Research Source Data (6 Tables)
-- ============================================================================

-- 6. Courses catalog
CREATE TABLE `course` (
  `course_id`    INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '课程主键ID',
  `course_code`  VARCHAR(32)  NOT NULL COMMENT '课程代码',
  `course_name`  VARCHAR(128) NOT NULL COMMENT '课程名称',
  `course_type`  ENUM('CORE','HONORS_LAB','ELECTIVE','RESEARCH_SEMINAR') NOT NULL COMMENT '课程类别',
  `credits`      DECIMAL(3,1) NOT NULL COMMENT '学分',
  `domain_area`  VARCHAR(64)  NOT NULL COMMENT '学科领域',
  PRIMARY KEY (`course_id`),
  UNIQUE KEY `uk_course_code` (`course_code`),
  CONSTRAINT `chk_course_credits` CHECK (`credits` > 0.0 AND `credits` <= 12.0)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='6. 荣誉班课程库表';

-- 7. Student course grades
CREATE TABLE `student_course_grade` (
  `grade_id`       BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '成绩记录ID',
  `student_id`     BIGINT UNSIGNED NOT NULL COMMENT '学生ID',
  `course_id`      INT UNSIGNED    NOT NULL COMMENT '课程ID',
  `term_id`        INT UNSIGNED    NOT NULL COMMENT '修读学期ID',
  `numeric_score`  DECIMAL(5,2)    NOT NULL COMMENT '百分制成绩',
  `grade_point`    DECIMAL(3,2)    NOT NULL COMMENT '绩点(0.00-4.50)',
  `is_passed`      TINYINT(1)      NOT NULL DEFAULT 1 COMMENT '是否通过(1是/0否)',
  `recorded_at`    DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '录入时间',
  PRIMARY KEY (`grade_id`),
  UNIQUE KEY `uk_grade_student_course_term` (`student_id`, `course_id`, `term_id`),
  CONSTRAINT `fk_grade_student` FOREIGN KEY (`student_id`) REFERENCES `student` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_grade_course`  FOREIGN KEY (`course_id`)  REFERENCES `course` (`course_id`)   ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_grade_term`    FOREIGN KEY (`term_id`)    REFERENCES `term` (`term_id`)       ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_grade_score`  CHECK (`numeric_score` BETWEEN 0.00 AND 100.00),
  CONSTRAINT `chk_grade_gp`     CHECK (`grade_point` BETWEEN 0.00 AND 4.50)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='7. 学生课程成绩表';

-- 8. Competitions catalog (also a Recommendation Target)
CREATE TABLE `competition` (
  `competition_id`         INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '竞赛主键ID',
  `comp_code`              VARCHAR(32)  NOT NULL COMMENT '竞赛编码',
  `comp_name`              VARCHAR(128) NOT NULL COMMENT '竞赛名称',
  `comp_level`             ENUM('INTERNATIONAL','NATIONAL','PROVINCIAL','UNIVERSITY') NOT NULL COMMENT '竞赛级别',
  `organizer`              VARCHAR(128) NOT NULL COMMENT '主办单位',
  `min_gpa_req`            DECIMAL(3,2) NOT NULL DEFAULT 3.00 COMMENT '推荐最低GPA参考',
  `registration_deadline`  DATE         NOT NULL COMMENT '报名截止日期',
  `status`                 ENUM('OPEN','ONGOING','CLOSED') NOT NULL DEFAULT 'OPEN' COMMENT '竞赛状态',
  `description`            VARCHAR(500) NULL     COMMENT '竞赛简介与考察方向',
  PRIMARY KEY (`competition_id`),
  UNIQUE KEY `uk_comp_code` (`comp_code`),
  CONSTRAINT `chk_comp_min_gpa` CHECK (`min_gpa_req` BETWEEN 0.00 AND 4.50)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='8. 学科竞赛库表';

-- 9. Student competition participation and awards
CREATE TABLE `student_competition_record` (
  `comp_rec_id`     BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '参赛记录ID',
  `student_id`      BIGINT UNSIGNED NOT NULL COMMENT '学生ID',
  `competition_id`  INT UNSIGNED    NOT NULL COMMENT '竞赛ID',
  `term_id`         INT UNSIGNED    NOT NULL COMMENT '获奖学期ID',
  `role_in_team`    ENUM('LEADER','CORE_MEMBER','MEMBER') NOT NULL DEFAULT 'CORE_MEMBER' COMMENT '队内角色',
  `award_tier`      ENUM('SPECIAL','FIRST','SECOND','THIRD','PARTICIPATION') NOT NULL COMMENT '获奖等级',
  `award_score`     DECIMAL(5,2)    NOT NULL DEFAULT 0.00 COMMENT '竞赛量化折算分(0-100)',
  `award_date`      DATE            NOT NULL COMMENT '获奖日期',
  `certificate_no`  VARCHAR(64)     NULL     COMMENT '证书编号',
  PRIMARY KEY (`comp_rec_id`),
  UNIQUE KEY `uk_comp_rec_student_comp_term` (`student_id`, `competition_id`, `term_id`),
  CONSTRAINT `fk_comp_rec_student`     FOREIGN KEY (`student_id`)     REFERENCES `student` (`student_id`)         ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_comp_rec_competition` FOREIGN KEY (`competition_id`) REFERENCES `competition` (`competition_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_comp_rec_term`        FOREIGN KEY (`term_id`)        REFERENCES `term` (`term_id`)               ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_comp_award_score`    CHECK (`award_score` BETWEEN 0.00 AND 100.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='9. 学生学科竞赛经历与获奖表';

-- 10. Research projects published by mentors (also a Recommendation Target)
CREATE TABLE `research_project` (
  `project_id`        BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT COMMENT '科研课题主键ID',
  `project_code`      VARCHAR(32)      NOT NULL COMMENT '课题编号',
  `title`             VARCHAR(160)     NOT NULL COMMENT '课题名称',
  `mentor_id`         BIGINT UNSIGNED  NOT NULL COMMENT '负责导师ID',
  `project_type`      ENUM('NSFC','KEY_LAB','ENTERPRISE','UNDERGRAD_INNOVATION') NOT NULL COMMENT '课题类型',
  `difficulty_level`  TINYINT UNSIGNED NOT NULL DEFAULT 3 COMMENT '难度星级(1-5)',
  `min_gpa_req`       DECIMAL(3,2)     NOT NULL DEFAULT 3.30 COMMENT '建议最低GPA门槛',
  `max_students`      TINYINT UNSIGNED NOT NULL DEFAULT 3 COMMENT '最大招募学生数',
  `current_students`  TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '当前已加入人数',
  `status`            ENUM('RECRUITING','IN_PROGRESS','COMPLETED','CLOSED') NOT NULL DEFAULT 'RECRUITING' COMMENT '课题状态',
  `summary`           VARCHAR(600)     NOT NULL COMMENT '课题研究内容与目标简介',
  `created_at`        DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '发布时间',
  PRIMARY KEY (`project_id`),
  UNIQUE KEY `uk_project_code` (`project_code`),
  CONSTRAINT `fk_project_mentor`      FOREIGN KEY (`mentor_id`) REFERENCES `teacher_mentor` (`mentor_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_project_difficulty` CHECK (`difficulty_level` BETWEEN 1 AND 5),
  CONSTRAINT `chk_project_min_gpa`    CHECK (`min_gpa_req` BETWEEN 0.00 AND 4.50),
  CONSTRAINT `chk_project_capacity`   CHECK (`current_students` <= `max_students`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='10. 科研课题库表';

-- 11. Student research experiences and outputs
CREATE TABLE `student_research_record` (
  `res_rec_id`         BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '科研经历ID',
  `student_id`         BIGINT UNSIGNED NOT NULL COMMENT '学生ID',
  `project_id`         BIGINT UNSIGNED NOT NULL COMMENT '参与课题ID',
  `term_id`            INT UNSIGNED    NOT NULL COMMENT '主要参与学期ID',
  `contribution_role`  ENUM('LEAD_STUDENT','ALGORITHM','SYSTEM','EXPERIMENT','ASSISTANT') NOT NULL COMMENT '承担角色',
  `output_type`        ENUM('PAPER_TOP','PAPER_CONF','PATENT','OPEN_SOURCE','REPORT','NONE') NOT NULL DEFAULT 'NONE' COMMENT '代表性产出类型',
  `output_title`       VARCHAR(200)    NULL     COMMENT '产出标题(论文/专利/开源仓库)',
  `research_score`     DECIMAL(5,2)    NOT NULL DEFAULT 0.00 COMMENT '科研量化折算分(0-100)',
  `joined_at`          DATE            NOT NULL COMMENT '加入日期',
  PRIMARY KEY (`res_rec_id`),
  UNIQUE KEY `uk_res_rec_student_project` (`student_id`, `project_id`),
  CONSTRAINT `fk_res_rec_student` FOREIGN KEY (`student_id`) REFERENCES `student` (`student_id`)          ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_res_rec_project` FOREIGN KEY (`project_id`) REFERENCES `research_project` (`project_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_res_rec_term`    FOREIGN KEY (`term_id`)    REFERENCES `term` (`term_id`)                ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_res_score`      CHECK (`research_score` BETWEEN 0.00 AND 100.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='11. 学生科研经历与成果表';

-- ============================================================================
-- DOMAIN 3: 4-Dimensional Tag System & Review Workflow (4 Tables)
-- ============================================================================

-- 12. Tag categories (Course / Skill / Competition / Research)
CREATE TABLE `tag_category` (
  `category_id`     TINYINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '标签大类ID',
  `category_code`   ENUM('COURSE','SKILL','COMPETITION','RESEARCH') NOT NULL COMMENT '大类编码',
  `category_name`   VARCHAR(64)      NOT NULL COMMENT '大类中文名称',
  `default_weight`  DECIMAL(4,2)     NOT NULL DEFAULT 1.00 COMMENT '默认推荐权重系数',
  `description`     VARCHAR(255)     NULL     COMMENT '分类说明',
  PRIMARY KEY (`category_id`),
  UNIQUE KEY `uk_tag_category_code` (`category_code`),
  CONSTRAINT `chk_tag_cat_weight` CHECK (`default_weight` > 0.00 AND `default_weight` <= 5.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='12. 四维标签分类表(课程/技能/竞赛/科研)';

-- 13. Hierarchical tag dictionary
CREATE TABLE `tag` (
  `tag_id`         INT UNSIGNED     NOT NULL AUTO_INCREMENT COMMENT '标签主键ID',
  `category_id`    TINYINT UNSIGNED NOT NULL COMMENT '所属标签大类ID',
  `parent_tag_id`  INT UNSIGNED     NULL     COMMENT '父标签ID(支持层级标签树)',
  `tag_code`       VARCHAR(64)      NOT NULL COMMENT '标签唯一编码',
  `tag_name`       VARCHAR(64)      NOT NULL COMMENT '标签名称',
  `base_weight`    DECIMAL(4,2)     NOT NULL DEFAULT 1.00 COMMENT '标签基础权重',
  `is_active`      TINYINT(1)       NOT NULL DEFAULT 1 COMMENT '是否启用(1启用/0停用)',
  `description`    VARCHAR(255)     NULL     COMMENT '标签定义说明',
  PRIMARY KEY (`tag_id`),
  UNIQUE KEY `uk_tag_code` (`tag_code`),
  CONSTRAINT `fk_tag_category` FOREIGN KEY (`category_id`)   REFERENCES `tag_category` (`category_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_tag_parent`   FOREIGN KEY (`parent_tag_id`) REFERENCES `tag` (`tag_id`)               ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `chk_tag_weight`  CHECK (`base_weight` > 0.00 AND `base_weight` <= 5.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='13. 层级标签字典表';

-- 14. Student-tag assignments with review state machine
CREATE TABLE `student_tag` (
  `student_tag_id`     BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT COMMENT '学生标签关联ID',
  `student_id`         BIGINT UNSIGNED  NOT NULL COMMENT '学生ID',
  `tag_id`             INT UNSIGNED     NOT NULL COMMENT '标签ID',
  `source_type`        ENUM('SYSTEM_AUTO','SELF_DECLARED','MENTOR_ENDORSED') NOT NULL DEFAULT 'SELF_DECLARED' COMMENT '标签来源',
  `proficiency`        TINYINT UNSIGNED NOT NULL DEFAULT 3 COMMENT '熟练度等级(1入门-5精通)',
  `confidence_weight`  DECIMAL(4,2)     NOT NULL DEFAULT 1.00 COMMENT '置信度系数',
  `evidence_text`      VARCHAR(500)     NULL     COMMENT '佐证说明(项目/课程/代码链接描述)',
  `evidence_url`       VARCHAR(255)     NULL     COMMENT '佐证材料URL',
  `review_status`      ENUM('PENDING','APPROVED','REJECTED','REVISION_REQUIRED') NOT NULL DEFAULT 'PENDING' COMMENT '审核状态机',
  `reviewed_by`        BIGINT UNSIGNED  NULL     COMMENT '最近审核人用户ID',
  `reviewed_at`        DATETIME         NULL     COMMENT '最近审核时间',
  `created_at`         DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '申报时间',
  `updated_at`         DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`student_tag_id`),
  UNIQUE KEY `uk_student_tag_pair` (`student_id`, `tag_id`),
  CONSTRAINT `fk_student_tag_student`  FOREIGN KEY (`student_id`)  REFERENCES `student` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_student_tag_tag`      FOREIGN KEY (`tag_id`)      REFERENCES `tag` (`tag_id`)         ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_student_tag_reviewer` FOREIGN KEY (`reviewed_by`) REFERENCES `sys_user` (`user_id`)   ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `chk_student_tag_prof`    CHECK (`proficiency` BETWEEN 1 AND 5),
  CONSTRAINT `chk_student_tag_conf`    CHECK (`confidence_weight` BETWEEN 0.10 AND 2.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='14. 学生标签关联与状态表';

-- 15. Immutable tag review audit log (drives trigger to sync student_tag & wide table)
CREATE TABLE `tag_review_log` (
  `review_log_id`         BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT COMMENT '标签审核流水ID',
  `student_tag_id`        BIGINT UNSIGNED  NOT NULL COMMENT '被审核的学生标签ID',
  `reviewer_user_id`      BIGINT UNSIGNED  NOT NULL COMMENT '审核人用户ID(管理员或导师)',
  `decision`              ENUM('APPROVED','REJECTED','REVISION_REQUIRED') NOT NULL COMMENT '审核结论',
  `adjusted_proficiency`  TINYINT UNSIGNED NULL     COMMENT '审核核定熟练度(1-5，空则沿用原值)',
  `review_comment`        VARCHAR(500)     NOT NULL COMMENT '审核意见',
  `reviewed_at`           DATETIME         NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '审核时间',
  PRIMARY KEY (`review_log_id`),
  CONSTRAINT `fk_tag_review_student_tag` FOREIGN KEY (`student_tag_id`)   REFERENCES `student_tag` (`student_tag_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_tag_review_user`        FOREIGN KEY (`reviewer_user_id`) REFERENCES `sys_user` (`user_id`)           ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_tag_review_adj_prof`   CHECK (`adjusted_proficiency` IS NULL OR `adjusted_proficiency` BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='15. 标签审核记录表';

-- ============================================================================
-- DOMAIN 4: Profile Wide Table (Materialized View) & Snapshots (2 Tables)
-- ============================================================================

-- 16. Physical Profile Wide Table (MySQL Materialized View counterpart)
CREATE TABLE `student_profile_wide` (
  `student_id`               BIGINT UNSIGNED   NOT NULL COMMENT '学生ID(与student一对一)',
  `student_no`               VARCHAR(32)       NOT NULL COMMENT '冗余学号(加速检索)',
  `full_name`                VARCHAR(64)       NOT NULL COMMENT '冗余姓名',
  `grade_year`               SMALLINT UNSIGNED NOT NULL COMMENT '冗余年级',
  `major_track`              VARCHAR(64)       NOT NULL COMMENT '冗余培养方向',
  `gpa`                      DECIMAL(3,2)      NOT NULL DEFAULT 0.00 COMMENT '加权平均GPA',
  `total_credits`            DECIMAL(5,1)      NOT NULL DEFAULT 0.0  COMMENT '已获总学分',
  `course_count`             INT UNSIGNED      NOT NULL DEFAULT 0    COMMENT '已修课程数',
  `competition_count`        INT UNSIGNED      NOT NULL DEFAULT 0    COMMENT '竞赛获奖次数',
  `competition_award_score`  DECIMAL(6,2)      NOT NULL DEFAULT 0.00 COMMENT '竞赛累计折算分',
  `research_project_count`   INT UNSIGNED      NOT NULL DEFAULT 0    COMMENT '参与科研课题数',
  `research_output_count`    INT UNSIGNED      NOT NULL DEFAULT 0    COMMENT '有效科研产出数',
  `research_score`           DECIMAL(6,2)      NOT NULL DEFAULT 0.00 COMMENT '科研累计折算分',
  `approved_tag_count`       INT UNSIGNED      NOT NULL DEFAULT 0    COMMENT '已审核通过标签数',
  `pending_tag_count`        INT UNSIGNED      NOT NULL DEFAULT 0    COMMENT '待审核标签数',
  `academic_radar_score`     DECIMAL(5,2)      NOT NULL DEFAULT 0.00 COMMENT '雷达-学业能力分(0-100)',
  `skill_radar_score`        DECIMAL(5,2)      NOT NULL DEFAULT 0.00 COMMENT '雷达-工程技能分(0-100)',
  `competition_radar_score`  DECIMAL(5,2)      NOT NULL DEFAULT 0.00 COMMENT '雷达-竞赛竞争力分(0-100)',
  `research_radar_score`     DECIMAL(5,2)      NOT NULL DEFAULT 0.00 COMMENT '雷达-科研潜力分(0-100)',
  `overall_index_score`      DECIMAL(5,2)      NOT NULL DEFAULT 0.00 COMMENT '综合画像指数(0-100)',
  `approved_tags_json`       JSON              NULL     COMMENT '已认证标签JSON摘要(宽表反范式聚合)',
  `is_dirty`                 TINYINT(1)        NOT NULL DEFAULT 0    COMMENT '是否待刷新(由触发器标脏)',
  `version_no`               INT UNSIGNED      NOT NULL DEFAULT 1    COMMENT '宽表物化刷新版本号',
  `last_refreshed_at`        DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '最近物化刷新时间',
  PRIMARY KEY (`student_id`),
  CONSTRAINT `fk_profile_wide_student` FOREIGN KEY (`student_id`) REFERENCES `student` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_wide_gpa`            CHECK (`gpa` BETWEEN 0.00 AND 4.50),
  CONSTRAINT `chk_wide_overall`        CHECK (`overall_index_score` BETWEEN 0.00 AND 100.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='16. 学生画像物理宽表(物化视图载体)';

-- 17. Immutable Profile Snapshots for Longitudinal Growth Comparison
CREATE TABLE `student_profile_snapshot` (
  `snapshot_id`              BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '快照主键ID',
  `student_id`               BIGINT UNSIGNED NOT NULL COMMENT '学生ID',
  `term_id`                  INT UNSIGNED    NOT NULL COMMENT '所属学期ID',
  `snapshot_label`           VARCHAR(64)     NOT NULL COMMENT '快照标签，如 2025春期末快照',
  `gpa`                      DECIMAL(3,2)    NOT NULL COMMENT '快照时刻GPA',
  `total_credits`            DECIMAL(5,1)    NOT NULL COMMENT '快照时刻总学分',
  `competition_count`        INT UNSIGNED    NOT NULL COMMENT '快照时刻竞赛数',
  `research_project_count`   INT UNSIGNED    NOT NULL COMMENT '快照时刻科研课题数',
  `approved_tag_count`       INT UNSIGNED    NOT NULL COMMENT '快照时刻已认证标签数',
  `academic_radar_score`     DECIMAL(5,2)    NOT NULL COMMENT '快照学业能力分',
  `skill_radar_score`        DECIMAL(5,2)    NOT NULL COMMENT '快照工程技能分',
  `competition_radar_score`  DECIMAL(5,2)    NOT NULL COMMENT '快照竞赛竞争力分',
  `research_radar_score`     DECIMAL(5,2)    NOT NULL COMMENT '快照科研潜力分',
  `overall_index_score`      DECIMAL(5,2)    NOT NULL COMMENT '快照综合指数',
  `tags_snapshot_json`       JSON            NOT NULL COMMENT '快照时刻已认证标签冻结清单',
  `created_by`               BIGINT UNSIGNED NULL     COMMENT '触发快照的用户ID',
  `snapshot_time`            DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '快照固化时间',
  PRIMARY KEY (`snapshot_id`),
  UNIQUE KEY `uk_snapshot_student_term_label` (`student_id`, `term_id`, `snapshot_label`),
  CONSTRAINT `fk_snapshot_student` FOREIGN KEY (`student_id`) REFERENCES `student` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_snapshot_term`    FOREIGN KEY (`term_id`)    REFERENCES `term` (`term_id`)       ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_snapshot_creator` FOREIGN KEY (`created_by`) REFERENCES `sys_user` (`user_id`)   ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='17. 学生画像历史快照表';

-- ============================================================================
-- DOMAIN 5: Recommendation Scoring Engine & Feedback/Click Logs (4 Tables)
-- ============================================================================

-- 18. Target tag requirements (for Mentors, Projects, and Competitions)
CREATE TABLE `target_tag_req` (
  `req_id`                BIGINT UNSIGNED  NOT NULL AUTO_INCREMENT COMMENT '目标标签需求ID',
  `target_type`           ENUM('MENTOR','PROJECT','COMPETITION') NOT NULL COMMENT '推荐目标类型',
  `target_id`             BIGINT UNSIGNED  NOT NULL COMMENT '目标主键ID(导师/课题/竞赛)',
  `tag_id`                INT UNSIGNED     NOT NULL COMMENT '要求标签ID',
  `required_proficiency`  TINYINT UNSIGNED NOT NULL DEFAULT 3 COMMENT '期望熟练度(1-5)',
  `importance_weight`     DECIMAL(4,2)     NOT NULL DEFAULT 1.00 COMMENT '该标签在目标中的重要度权重',
  `is_mandatory`          TINYINT(1)       NOT NULL DEFAULT 0 COMMENT '是否核心必选标签(1是/0否)',
  PRIMARY KEY (`req_id`),
  UNIQUE KEY `uk_target_tag_req` (`target_type`, `target_id`, `tag_id`),
  CONSTRAINT `fk_target_tag_req_tag`     FOREIGN KEY (`tag_id`) REFERENCES `tag` (`tag_id`) ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_target_tag_req_prof`   CHECK (`required_proficiency` BETWEEN 1 AND 5),
  CONSTRAINT `chk_target_tag_req_weight` CHECK (`importance_weight` > 0.00 AND `importance_weight` <= 5.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='18. 推荐目标(导师/课题/竞赛)标签需求权重表';

-- 19. Configurable recommendation scoring rules
CREATE TABLE `rec_scoring_rule` (
  `rule_id`          INT UNSIGNED  NOT NULL AUTO_INCREMENT COMMENT '打分规则ID',
  `rule_code`        VARCHAR(32)   NOT NULL COMMENT '规则编码',
  `target_type`      ENUM('MENTOR','PROJECT','COMPETITION') NOT NULL COMMENT '适用目标类型',
  `rule_name`        VARCHAR(64)   NOT NULL COMMENT '规则名称',
  `w_tag_match`      DECIMAL(4,3)  NOT NULL DEFAULT 0.450 COMMENT '标签匹配权重',
  `w_academic_fit`   DECIMAL(4,3)  NOT NULL DEFAULT 0.250 COMMENT '学业达标权重',
  `w_research_comp`  DECIMAL(4,3)  NOT NULL DEFAULT 0.200 COMMENT '科研/竞赛匹配权重',
  `w_feedback_pref`  DECIMAL(4,3)  NOT NULL DEFAULT 0.100 COMMENT '历史行为偏好权重',
  `is_active`        TINYINT(1)    NOT NULL DEFAULT 1 COMMENT '是否当前生效规则',
  `updated_by`       BIGINT UNSIGNED NULL COMMENT '最近配置人用户ID',
  `updated_at`       DATETIME      NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`rule_id`),
  UNIQUE KEY `uk_rec_rule_code` (`rule_code`),
  CONSTRAINT `fk_rec_rule_updater` FOREIGN KEY (`updated_by`) REFERENCES `sys_user` (`user_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `chk_rec_rule_nonneg` CHECK (`w_tag_match` >= 0 AND `w_academic_fit` >= 0 AND `w_research_comp` >= 0 AND `w_feedback_pref` >= 0),
  CONSTRAINT `chk_rec_rule_sum`    CHECK (ABS((`w_tag_match` + `w_academic_fit` + `w_research_comp` + `w_feedback_pref`) - 1.000) < 0.005)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='19. 推荐多因子打分规则配置表';

-- 20. Ranked recommendation results with explainable score breakdowns
CREATE TABLE `rec_result` (
  `rec_id`               BIGINT UNSIGNED   NOT NULL AUTO_INCREMENT COMMENT '推荐结果ID',
  `student_id`           BIGINT UNSIGNED   NOT NULL COMMENT '目标学生ID',
  `target_type`          ENUM('MENTOR','PROJECT','COMPETITION') NOT NULL COMMENT '推荐对象类型',
  `target_id`            BIGINT UNSIGNED   NOT NULL COMMENT '推荐对象ID',
  `rule_id`              INT UNSIGNED      NOT NULL COMMENT '本次打分所采用规则ID',
  `tag_match_score`      DECIMAL(5,2)      NOT NULL DEFAULT 0.00  COMMENT '标签匹配得分(0-100)',
  `academic_fit_score`   DECIMAL(5,2)      NOT NULL DEFAULT 0.00  COMMENT '学业达标得分(0-100)',
  `research_comp_score`  DECIMAL(5,2)      NOT NULL DEFAULT 0.00  COMMENT '科研/竞赛能力匹配分(0-100)',
  `feedback_pref_score`  DECIMAL(5,2)      NOT NULL DEFAULT 60.00 COMMENT '行为反馈修正分(0-100)',
  `total_score`          DECIMAL(5,2)      NOT NULL DEFAULT 0.00  COMMENT '加权推荐总分(0-100)',
  `rank_no`              SMALLINT UNSIGNED NOT NULL DEFAULT 1     COMMENT '同类型推荐排名',
  `matched_tags_json`    JSON              NULL     COMMENT '命中标签JSON明细',
  `missing_tags_json`    JSON              NULL     COMMENT '缺失建议补齐标签JSON明细',
  `explanation_text`     VARCHAR(500)      NOT NULL COMMENT '自然语言可解释推荐理由',
  `click_count`          INT UNSIGNED      NOT NULL DEFAULT 0     COMMENT '累计点击/交互次数(触发器维护)',
  `latest_action`        ENUM('NONE','IMPRESSION','CLICK','BOOKMARK','APPLY','DISMISS','RATE') NOT NULL DEFAULT 'NONE' COMMENT '最近一次学生交互动作',
  `is_dismissed`         TINYINT(1)        NOT NULL DEFAULT 0     COMMENT '学生是否已屏蔽/不感兴趣',
  `generated_at`         DATETIME          NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '本次计算时间',
  PRIMARY KEY (`rec_id`),
  UNIQUE KEY `uk_rec_student_target` (`student_id`, `target_type`, `target_id`),
  CONSTRAINT `fk_rec_result_student` FOREIGN KEY (`student_id`) REFERENCES `student` (`student_id`)          ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_rec_result_rule`    FOREIGN KEY (`rule_id`)    REFERENCES `rec_scoring_rule` (`rule_id`)   ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `chk_rec_total_score`   CHECK (`total_score` BETWEEN 0.00 AND 100.00)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='20. 科研推荐打分结果与可解释明细表';

-- 21. Recommendation feedback and click telemetry logs
CREATE TABLE `rec_feedback_log` (
  `feedback_id`    BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '反馈/点击日志ID',
  `rec_id`         BIGINT UNSIGNED NULL     COMMENT '关联推荐记录ID',
  `student_id`     BIGINT UNSIGNED NOT NULL COMMENT '学生ID',
  `target_type`    ENUM('MENTOR','PROJECT','COMPETITION') NOT NULL COMMENT '推荐对象类型',
  `target_id`      BIGINT UNSIGNED NOT NULL COMMENT '推荐对象ID',
  `action_type`    ENUM('IMPRESSION','CLICK','BOOKMARK','APPLY','DISMISS','RATE') NOT NULL COMMENT '行为类型',
  `rating_value`   TINYINT UNSIGNED NULL    COMMENT '显式满意度评分(1-5，仅RATE时有效)',
  `dwell_seconds`  INT UNSIGNED    NULL     COMMENT '详情页停留时长(秒)',
  `feedback_note`  VARCHAR(300)    NULL     COMMENT '反馈文字备注',
  `created_at`     DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '行为发生时间',
  PRIMARY KEY (`feedback_id`),
  CONSTRAINT `fk_feedback_rec`     FOREIGN KEY (`rec_id`)     REFERENCES `rec_result` (`rec_id`) ON DELETE SET NULL ON UPDATE CASCADE,
  CONSTRAINT `fk_feedback_student` FOREIGN KEY (`student_id`) REFERENCES `student` (`student_id`) ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `chk_feedback_rating` CHECK (`rating_value` IS NULL OR `rating_value` BETWEEN 1 AND 5)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='21. 推荐反馈与点击行为日志表';

-- ============================================================================
-- DOMAIN 6: Fine-Grained Privacy Authorization & Access Audit (2 Tables)
-- ============================================================================

-- 22. Privacy authorization policies & scopes
CREATE TABLE `privacy_auth_policy` (
  `policy_id`           BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '隐私授权策略ID',
  `student_id`          BIGINT UNSIGNED NOT NULL COMMENT '授权主体学生ID',
  `audience_type`       ENUM('ALL_MENTORS','MATCHED_MENTORS','SPECIFIC_MENTOR','PEERS') NOT NULL COMMENT '受众范围类型',
  `specific_mentor_id`  BIGINT UNSIGNED NULL     COMMENT '指定导师ID(仅SPECIFIC_MENTOR时非空)',
  `allow_gpa_grades`    TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '是否授权查看成绩与GPA',
  `allow_skill_tags`    TINYINT(1)      NOT NULL DEFAULT 1 COMMENT '是否授权查看技能与标签',
  `allow_competition`   TINYINT(1)      NOT NULL DEFAULT 1 COMMENT '是否授权查看竞赛经历',
  `allow_research`      TINYINT(1)      NOT NULL DEFAULT 1 COMMENT '是否授权查看科研经历',
  `allow_contact`       TINYINT(1)      NOT NULL DEFAULT 0 COMMENT '是否授权查看手机号等联系方式',
  `valid_from`          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '授权生效起始时间',
  `valid_until`         DATETIME        NOT NULL COMMENT '授权截止有效期',
  `is_active`           TINYINT(1)      NOT NULL DEFAULT 1 COMMENT '策略是否启用',
  `updated_at`          DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP COMMENT '更新时间',
  PRIMARY KEY (`policy_id`),
  CONSTRAINT `fk_privacy_student` FOREIGN KEY (`student_id`)         REFERENCES `student` (`student_id`)        ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_privacy_mentor`  FOREIGN KEY (`specific_mentor_id`) REFERENCES `teacher_mentor` (`mentor_id`)  ON DELETE RESTRICT ON UPDATE RESTRICT,
  CONSTRAINT `chk_privacy_valid_range` CHECK (`valid_until` > `valid_from`),
  CONSTRAINT `chk_privacy_specific_mentor` CHECK (
    (`audience_type` = 'SPECIFIC_MENTOR' AND `specific_mentor_id` IS NOT NULL)
    OR (`audience_type` <> 'SPECIFIC_MENTOR' AND `specific_mentor_id` IS NULL)
  )
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='22. 学生画像隐私授权与范围策略表';

-- 23. Profile access audit log
CREATE TABLE `profile_access_log` (
  `access_log_id`     BIGINT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '访问审计日志ID',
  `student_id`        BIGINT UNSIGNED NOT NULL COMMENT '被查看画像的学生ID',
  `viewer_user_id`    BIGINT UNSIGNED NOT NULL COMMENT '访问者用户ID',
  `viewer_role`       ENUM('ADMIN','STUDENT','MENTOR') NOT NULL COMMENT '访问者角色',
  `accessed_modules`  VARCHAR(255)    NOT NULL COMMENT '本次实际放行的数据模块清单',
  `denied_modules`    VARCHAR(255)    NOT NULL DEFAULT '' COMMENT '本次被隐私策略拦截脱敏的模块清单',
  `policy_id`         BIGINT UNSIGNED NULL     COMMENT '命中的隐私授权策略ID',
  `access_result`     ENUM('FULL_GRANTED','PARTIAL_REDACTED','DENIED') NOT NULL COMMENT '鉴权结果',
  `accessed_at`       DATETIME        NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '访问时间',
  PRIMARY KEY (`access_log_id`),
  CONSTRAINT `fk_access_log_student` FOREIGN KEY (`student_id`)     REFERENCES `student` (`student_id`)            ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_access_log_viewer`  FOREIGN KEY (`viewer_user_id`) REFERENCES `sys_user` (`user_id`)              ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_access_log_policy`  FOREIGN KEY (`policy_id`)      REFERENCES `privacy_auth_policy` (`policy_id`) ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_0900_ai_ci COMMENT='23. 画像隐私访问审计日志表';

-- ============================================================================
-- 6 NON-PK / NON-FK SECONDARY INDEXES (Query Acceleration & EXPLAIN Verified)
-- ============================================================================

-- Index 1: Top-N recommendation retrieval without filesort
CREATE INDEX `idx_rec_student_type_score`
  ON `rec_result` (`student_id`, `target_type`, `is_dismissed`, `total_score` DESC);

-- Index 2: Feedback & click funnel aggregation covering index
CREATE INDEX `idx_feedback_analytics`
  ON `rec_feedback_log` (`target_type`, `action_type`, `created_at`, `student_id`);

-- Index 3: Profile wide table multi-dimensional track ranking & mentor candidate filtering
CREATE INDEX `idx_profile_wide_rank`
  ON `student_profile_wide` (`major_track`, `gpa` DESC, `research_score` DESC);

-- Index 4: Fast tag taxonomy search by category and name
CREATE INDEX `idx_tag_category_name`
  ON `tag` (`category_id`, `tag_name`);

-- Index 5: Student profile snapshot longitudinal timeline queries
CREATE INDEX `idx_snapshot_student_time`
  ON `student_profile_snapshot` (`student_id`, `term_id`, `snapshot_time` DESC);

-- Index 6: Active privacy policy lookup by student, audience, and expiry
CREATE INDEX `idx_privacy_student_scope_valid`
  ON `privacy_auth_policy` (`student_id`, `audience_type`, `is_active`, `valid_until`);

-- ============================================================================
-- 4 BUSINESS VIEWS
-- ============================================================================

-- View 1: Real-time SQL aggregation view (live counterpart to student_profile_wide)
CREATE OR REPLACE VIEW `v_student_profile_realtime` AS
SELECT
  s.student_id,
  s.student_no,
  s.full_name,
  s.grade_year,
  s.class_name,
  s.major_track,
  s.career_goal,
  COALESCE(g.weighted_gpa, 0.00)           AS realtime_gpa,
  COALESCE(g.total_credits, 0.0)           AS realtime_credits,
  COALESCE(g.course_count, 0)              AS realtime_course_count,
  COALESCE(c.comp_count, 0)                AS realtime_competition_count,
  COALESCE(c.comp_score, 0.00)             AS realtime_competition_score,
  COALESCE(r.res_count, 0)                 AS realtime_research_count,
  COALESCE(r.output_count, 0)              AS realtime_output_count,
  COALESCE(r.res_score, 0.00)              AS realtime_research_score,
  COALESCE(t.approved_tags, 0)             AS realtime_approved_tags,
  COALESCE(t.pending_tags, 0)              AS realtime_pending_tags
FROM `student` s
LEFT JOIN (
  SELECT
    scg.student_id,
    ROUND(SUM(scg.grade_point * co.credits) / NULLIF(SUM(co.credits), 0), 2) AS weighted_gpa,
    SUM(CASE WHEN scg.is_passed = 1 THEN co.credits ELSE 0 END)              AS total_credits,
    COUNT(*)                                                                 AS course_count
  FROM `student_course_grade` scg
  JOIN `course` co ON co.course_id = scg.course_id
  GROUP BY scg.student_id
) g ON g.student_id = s.student_id
LEFT JOIN (
  SELECT
    student_id,
    COUNT(*)          AS comp_count,
    SUM(award_score)  AS comp_score
  FROM `student_competition_record`
  GROUP BY student_id
) c ON c.student_id = s.student_id
LEFT JOIN (
  SELECT
    student_id,
    COUNT(*)                                                          AS res_count,
    SUM(CASE WHEN output_type <> 'NONE' THEN 1 ELSE 0 END)            AS output_count,
    SUM(research_score)                                               AS res_score
  FROM `student_research_record`
  GROUP BY student_id
) r ON r.student_id = s.student_id
LEFT JOIN (
  SELECT
    student_id,
    SUM(CASE WHEN review_status = 'APPROVED' THEN 1 ELSE 0 END)       AS approved_tags,
    SUM(CASE WHEN review_status = 'PENDING'  THEN 1 ELSE 0 END)       AS pending_tags
  FROM `student_tag`
  GROUP BY student_id
) t ON t.student_id = s.student_id;

-- View 2: Authorized student profile view per active privacy policy (field-level masking)
CREATE OR REPLACE VIEW `v_student_profile_authorized` AS
SELECT
  p.policy_id,
  p.student_id,
  p.audience_type,
  p.specific_mentor_id,
  p.valid_from,
  p.valid_until,
  w.student_no,
  w.full_name,
  w.grade_year,
  w.major_track,
  CASE WHEN p.allow_gpa_grades = 1 THEN w.gpa ELSE NULL END                     AS visible_gpa,
  CASE WHEN p.allow_gpa_grades = 1 THEN w.total_credits ELSE NULL END           AS visible_credits,
  CASE WHEN p.allow_gpa_grades = 1 THEN w.academic_radar_score ELSE NULL END    AS visible_academic_radar,
  CASE WHEN p.allow_skill_tags = 1 THEN w.approved_tag_count ELSE NULL END      AS visible_approved_tag_count,
  CASE WHEN p.allow_skill_tags = 1 THEN w.skill_radar_score ELSE NULL END       AS visible_skill_radar,
  CASE WHEN p.allow_skill_tags = 1 THEN w.approved_tags_json ELSE NULL END      AS visible_tags_json,
  CASE WHEN p.allow_competition = 1 THEN w.competition_count ELSE NULL END      AS visible_competition_count,
  CASE WHEN p.allow_competition = 1 THEN w.competition_radar_score ELSE NULL END AS visible_competition_radar,
  CASE WHEN p.allow_research = 1 THEN w.research_project_count ELSE NULL END    AS visible_research_count,
  CASE WHEN p.allow_research = 1 THEN w.research_radar_score ELSE NULL END      AS visible_research_radar,
  CASE WHEN p.allow_contact = 1 THEN s.phone ELSE '已由隐私策略脱敏' END          AS visible_phone,
  CASE WHEN p.allow_contact = 1 THEN u.email ELSE '已由隐私策略脱敏' END          AS visible_email,
  p.allow_gpa_grades,
  p.allow_skill_tags,
  p.allow_competition,
  p.allow_research,
  p.allow_contact
FROM `privacy_auth_policy` p
JOIN `student_profile_wide` w ON w.student_id = p.student_id
JOIN `student` s              ON s.student_id = p.student_id
JOIN `sys_user` u             ON u.user_id = s.user_id
WHERE p.is_active = 1
  AND p.valid_from <= NOW()
  AND p.valid_until >= NOW();

-- View 3: Explainable recommendation detail view uniting Mentors, Projects, and Competitions
CREATE OR REPLACE VIEW `v_rec_explainable_detail` AS
SELECT
  rr.rec_id,
  rr.student_id,
  s.student_no,
  s.full_name AS student_name,
  rr.target_type,
  rr.target_id,
  CASE rr.target_type
    WHEN 'MENTOR'      THEN m.full_name
    WHEN 'PROJECT'     THEN rp.title
    WHEN 'COMPETITION' THEN co.comp_name
  END AS target_name,
  CASE rr.target_type
    WHEN 'MENTOR'      THEN CONCAT(m.lab_name, ' · ', m.research_direction)
    WHEN 'PROJECT'     THEN CONCAT(rp.project_type, ' · 导师:', pm.full_name, ' · 难度', rp.difficulty_level, '星')
    WHEN 'COMPETITION' THEN CONCAT(co.comp_level, ' · 主办:', co.organizer)
  END AS target_subtitle,
  CASE rr.target_type
    WHEN 'MENTOR'      THEN m.min_gpa_req
    WHEN 'PROJECT'     THEN rp.min_gpa_req
    WHEN 'COMPETITION' THEN co.min_gpa_req
  END AS target_min_gpa,
  r.rule_code,
  r.rule_name,
  rr.tag_match_score,
  rr.academic_fit_score,
  rr.research_comp_score,
  rr.feedback_pref_score,
  rr.total_score,
  rr.rank_no,
  rr.matched_tags_json,
  rr.missing_tags_json,
  rr.explanation_text,
  rr.click_count,
  rr.latest_action,
  rr.is_dismissed,
  rr.generated_at
FROM `rec_result` rr
JOIN `student` s               ON s.student_id = rr.student_id
JOIN `rec_scoring_rule` r      ON r.rule_id = rr.rule_id
LEFT JOIN `teacher_mentor` m   ON rr.target_type = 'MENTOR'      AND m.mentor_id = rr.target_id
LEFT JOIN `research_project` rp ON rr.target_type = 'PROJECT'    AND rp.project_id = rr.target_id
LEFT JOIN `teacher_mentor` pm  ON rp.mentor_id = pm.mentor_id
LEFT JOIN `competition` co     ON rr.target_type = 'COMPETITION' AND co.competition_id = rr.target_id;

-- View 4: Recommendation engagement & conversion funnel analytics
CREATE OR REPLACE VIEW `v_rec_funnel_analytics` AS
SELECT
  f.target_type,
  f.target_id,
  CASE f.target_type
    WHEN 'MENTOR'      THEN MAX(m.full_name)
    WHEN 'PROJECT'     THEN MAX(rp.title)
    WHEN 'COMPETITION' THEN MAX(co.comp_name)
  END AS target_name,
  SUM(CASE WHEN f.action_type = 'IMPRESSION' THEN 1 ELSE 0 END) AS impression_cnt,
  SUM(CASE WHEN f.action_type = 'CLICK'      THEN 1 ELSE 0 END) AS click_cnt,
  SUM(CASE WHEN f.action_type = 'BOOKMARK'   THEN 1 ELSE 0 END) AS bookmark_cnt,
  SUM(CASE WHEN f.action_type = 'APPLY'      THEN 1 ELSE 0 END) AS apply_cnt,
  SUM(CASE WHEN f.action_type = 'DISMISS'    THEN 1 ELSE 0 END) AS dismiss_cnt,
  COUNT(f.rating_value)                                         AS rating_cnt,
  ROUND(AVG(f.rating_value), 2)                                 AS avg_rating,
  ROUND(
    100.0 * SUM(CASE WHEN f.action_type = 'CLICK' THEN 1 ELSE 0 END) /
    NULLIF(SUM(CASE WHEN f.action_type = 'IMPRESSION' THEN 1 ELSE 0 END), 0),
    2
  ) AS ctr_pct,
  ROUND(
    100.0 * SUM(CASE WHEN f.action_type IN ('BOOKMARK','APPLY') THEN 1 ELSE 0 END) /
    NULLIF(SUM(CASE WHEN f.action_type = 'CLICK' THEN 1 ELSE 0 END), 0),
    2
  ) AS conversion_pct
FROM `rec_feedback_log` f
LEFT JOIN `teacher_mentor` m    ON f.target_type = 'MENTOR'      AND m.mentor_id = f.target_id
LEFT JOIN `research_project` rp ON f.target_type = 'PROJECT'     AND rp.project_id = f.target_id
LEFT JOIN `competition` co      ON f.target_type = 'COMPETITION' AND co.competition_id = f.target_id
GROUP BY f.target_type, f.target_id;

-- ============================================================================
-- 2 STORED FUNCTIONS
-- ============================================================================

DELIMITER $$

-- Function 1: Weighted tag affinity score (0-100) using ONLY APPROVED student tags
CREATE FUNCTION `fn_calc_tag_affinity` (
  `p_student_id`  BIGINT UNSIGNED,
  `p_target_type` VARCHAR(16),
  `p_target_id`   BIGINT UNSIGNED
) RETURNS DECIMAL(5,2)
READS SQL DATA
DETERMINISTIC
BEGIN
  DECLARE v_total_weight   DECIMAL(10,4) DEFAULT 0.0000;
  DECLARE v_matched_weight DECIMAL(10,4) DEFAULT 0.0000;

  SELECT
    COALESCE(SUM(ttr.importance_weight * tg.base_weight), 0.0000),
    COALESCE(SUM(
      CASE
        WHEN st.student_tag_id IS NOT NULL AND st.review_status = 'APPROVED' THEN
          ttr.importance_weight * tg.base_weight *
          LEAST(1.0000, (st.proficiency / NULLIF(ttr.required_proficiency, 0))) *
          LEAST(1.1500, st.confidence_weight)
        ELSE 0.0000
      END
    ), 0.0000)
  INTO v_total_weight, v_matched_weight
  FROM `target_tag_req` ttr
  JOIN `tag` tg ON tg.tag_id = ttr.tag_id AND tg.is_active = 1
  LEFT JOIN `student_tag` st
    ON st.student_id = p_student_id
   AND st.tag_id = ttr.tag_id
  WHERE ttr.target_type = p_target_type
    AND ttr.target_id = p_target_id;

  IF v_total_weight <= 0 THEN
    RETURN 0.00;
  END IF;

  RETURN LEAST(100.00, ROUND((v_matched_weight / v_total_weight) * 100.00, 2));
END$$

-- Function 2: Database-level privacy authorization check for a specific profile module
CREATE FUNCTION `fn_check_privacy_access` (
  `p_student_id`     BIGINT UNSIGNED,
  `p_viewer_user_id` BIGINT UNSIGNED,
  `p_module_code`    VARCHAR(32)
) RETURNS TINYINT(1)
READS SQL DATA
NOT DETERMINISTIC
BEGIN
  DECLARE v_viewer_role   VARCHAR(16) DEFAULT NULL;
  DECLARE v_self_user_id  BIGINT UNSIGNED DEFAULT NULL;
  DECLARE v_mentor_id     BIGINT UNSIGNED DEFAULT NULL;
  DECLARE v_is_matched    TINYINT(1) DEFAULT 0;
  DECLARE v_allowed       TINYINT(1) DEFAULT 0;

  SELECT `role` INTO v_viewer_role FROM `sys_user` WHERE `user_id` = p_viewer_user_id LIMIT 1;
  SELECT `user_id` INTO v_self_user_id FROM `student` WHERE `student_id` = p_student_id LIMIT 1;

  -- Academic Center Admins and the student themselves always have full access
  IF v_viewer_role = 'ADMIN' OR v_self_user_id = p_viewer_user_id THEN
    RETURN 1;
  END IF;

  IF v_viewer_role = 'MENTOR' THEN
    SELECT `mentor_id` INTO v_mentor_id FROM `teacher_mentor` WHERE `user_id` = p_viewer_user_id LIMIT 1;

    -- Determine whether this mentor is considered a matched mentor (active project or applied/top-recommended)
    SELECT CASE WHEN EXISTS (
      SELECT 1
      FROM `student_research_record` srr
      JOIN `research_project` rp ON rp.project_id = srr.project_id
      WHERE srr.student_id = p_student_id AND rp.mentor_id = v_mentor_id
      UNION ALL
      SELECT 1
      FROM `rec_result` rr
      WHERE rr.student_id = p_student_id
        AND rr.target_type = 'MENTOR'
        AND rr.target_id = v_mentor_id
        AND (rr.rank_no <= 2 OR rr.latest_action IN ('BOOKMARK','APPLY'))
    ) THEN 1 ELSE 0 END INTO v_is_matched;

    -- Priority order: SPECIFIC_MENTOR > MATCHED_MENTORS > ALL_MENTORS
    SELECT
      CASE p_module_code
        WHEN 'GPA_GRADES'  THEN p.allow_gpa_grades
        WHEN 'SKILL_TAGS'  THEN p.allow_skill_tags
        WHEN 'COMPETITION' THEN p.allow_competition
        WHEN 'RESEARCH'    THEN p.allow_research
        WHEN 'CONTACT'     THEN p.allow_contact
        ELSE 0
      END
    INTO v_allowed
    FROM `privacy_auth_policy` p
    WHERE p.student_id = p_student_id
      AND p.is_active = 1
      AND p.valid_from <= NOW()
      AND p.valid_until >= NOW()
      AND (
        (p.audience_type = 'SPECIFIC_MENTOR' AND p.specific_mentor_id = v_mentor_id)
        OR (p.audience_type = 'MATCHED_MENTORS' AND v_is_matched = 1)
        OR (p.audience_type = 'ALL_MENTORS')
      )
    ORDER BY
      CASE p.audience_type
        WHEN 'SPECIFIC_MENTOR' THEN 1
        WHEN 'MATCHED_MENTORS' THEN 2
        WHEN 'ALL_MENTORS'     THEN 3
        ELSE 9
      END ASC,
      p.updated_at DESC
    LIMIT 1;

    RETURN COALESCE(v_allowed, 0);
  END IF;

  IF v_viewer_role = 'STUDENT' THEN
    SELECT
      CASE p_module_code
        WHEN 'GPA_GRADES'  THEN p.allow_gpa_grades
        WHEN 'SKILL_TAGS'  THEN p.allow_skill_tags
        WHEN 'COMPETITION' THEN p.allow_competition
        WHEN 'RESEARCH'    THEN p.allow_research
        WHEN 'CONTACT'     THEN p.allow_contact
        ELSE 0
      END
    INTO v_allowed
    FROM `privacy_auth_policy` p
    WHERE p.student_id = p_student_id
      AND p.audience_type = 'PEERS'
      AND p.is_active = 1
      AND p.valid_from <= NOW()
      AND p.valid_until >= NOW()
    ORDER BY p.updated_at DESC
    LIMIT 1;

    RETURN COALESCE(v_allowed, 0);
  END IF;

  RETURN 0;
END$$

-- ============================================================================
-- 3 TRANSACTIONAL STORED PROCEDURES
-- ============================================================================

-- Procedure 1: Refresh Physical Profile Wide Table (Materialized View Sync)
-- Pass p_student_id = NULL to refresh all students in batch.
CREATE PROCEDURE `sp_refresh_student_profile_wide` (
  IN `p_student_id` BIGINT UNSIGNED
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  INSERT INTO `student_profile_wide` (
    `student_id`, `student_no`, `full_name`, `grade_year`, `major_track`,
    `gpa`, `total_credits`, `course_count`,
    `competition_count`, `competition_award_score`,
    `research_project_count`, `research_output_count`, `research_score`,
    `approved_tag_count`, `pending_tag_count`,
    `academic_radar_score`, `skill_radar_score`, `competition_radar_score`, `research_radar_score`,
    `overall_index_score`, `approved_tags_json`,
    `is_dirty`, `version_no`, `last_refreshed_at`
  )
  SELECT
    s.student_id,
    s.student_no,
    s.full_name,
    s.grade_year,
    s.major_track,
    COALESCE(g.weighted_gpa, 0.00)                                           AS gpa,
    COALESCE(g.total_credits, 0.0)                                           AS total_credits,
    COALESCE(g.course_count, 0)                                              AS course_count,
    COALESCE(c.comp_count, 0)                                                AS competition_count,
    COALESCE(c.comp_score, 0.00)                                             AS competition_award_score,
    COALESCE(r.res_count, 0)                                                 AS research_project_count,
    COALESCE(r.output_count, 0)                                              AS research_output_count,
    COALESCE(r.res_score, 0.00)                                              AS research_score,
    COALESCE(t.approved_cnt, 0)                                              AS approved_tag_count,
    COALESCE(t.pending_cnt, 0)                                               AS pending_tag_count,
    LEAST(100.00, ROUND((COALESCE(g.weighted_gpa, 0.00) / 4.00) * 90.0 + LEAST(10.0, COALESCE(g.total_credits, 0.0) * 0.4), 2)) AS academic_radar_score,
    LEAST(100.00, ROUND(COALESCE(sk.skill_pts, 0.00), 2))                    AS skill_radar_score,
    LEAST(100.00, ROUND(COALESCE(c.comp_score, 0.00) * 0.65 + COALESCE(c.comp_count, 0) * 8.0, 2)) AS competition_radar_score,
    LEAST(100.00, ROUND(COALESCE(r.res_score, 0.00) * 0.65 + COALESCE(r.output_count, 0) * 15.0 + COALESCE(r.res_count, 0) * 6.0, 2)) AS research_radar_score,
    LEAST(100.00, ROUND(
      0.30 * LEAST(100.00, (COALESCE(g.weighted_gpa, 0.00) / 4.00) * 90.0 + LEAST(10.0, COALESCE(g.total_credits, 0.0) * 0.4)) +
      0.25 * LEAST(100.00, COALESCE(sk.skill_pts, 0.00)) +
      0.20 * LEAST(100.00, COALESCE(c.comp_score, 0.00) * 0.65 + COALESCE(c.comp_count, 0) * 8.0) +
      0.25 * LEAST(100.00, COALESCE(r.res_score, 0.00) * 0.65 + COALESCE(r.output_count, 0) * 15.0 + COALESCE(r.res_count, 0) * 6.0),
      2
    )) AS overall_index_score,
    COALESCE(t.tags_json, JSON_ARRAY())                                      AS approved_tags_json,
    0                                                                        AS is_dirty,
    1                                                                        AS version_no,
    NOW()                                                                    AS last_refreshed_at
  FROM `student` s
  LEFT JOIN (
    SELECT
      scg.student_id,
      ROUND(SUM(scg.grade_point * co.credits) / NULLIF(SUM(co.credits), 0), 2) AS weighted_gpa,
      SUM(CASE WHEN scg.is_passed = 1 THEN co.credits ELSE 0 END)              AS total_credits,
      COUNT(*)                                                                 AS course_count
    FROM `student_course_grade` scg
    JOIN `course` co ON co.course_id = scg.course_id
    GROUP BY scg.student_id
  ) g ON g.student_id = s.student_id
  LEFT JOIN (
    SELECT student_id, COUNT(*) AS comp_count, SUM(award_score) AS comp_score
    FROM `student_competition_record`
    GROUP BY student_id
  ) c ON c.student_id = s.student_id
  LEFT JOIN (
    SELECT
      student_id,
      COUNT(*) AS res_count,
      SUM(CASE WHEN output_type <> 'NONE' THEN 1 ELSE 0 END) AS output_count,
      SUM(research_score) AS res_score
    FROM `student_research_record`
    GROUP BY student_id
  ) r ON r.student_id = s.student_id
  LEFT JOIN (
    SELECT
      st.student_id,
      SUM(CASE WHEN st.review_status = 'APPROVED' THEN 1 ELSE 0 END) AS approved_cnt,
      SUM(CASE WHEN st.review_status = 'PENDING'  THEN 1 ELSE 0 END) AS pending_cnt,
      JSON_ARRAYAGG(
        CASE WHEN st.review_status = 'APPROVED' THEN
          JSON_OBJECT(
            'tag_id', tg.tag_id,
            'tag_name', tg.tag_name,
            'category', tc.category_code,
            'proficiency', st.proficiency
          )
        END
      ) AS raw_tags_json,
      (
        SELECT COALESCE(
          JSON_ARRAYAGG(
            JSON_OBJECT(
              'tag_id', tg2.tag_id,
              'tag_name', tg2.tag_name,
              'category', tc2.category_code,
              'proficiency', st2.proficiency
            )
          ),
          JSON_ARRAY()
        )
        FROM `student_tag` st2
        JOIN `tag` tg2 ON tg2.tag_id = st2.tag_id
        JOIN `tag_category` tc2 ON tc2.category_id = tg2.category_id
        WHERE st2.student_id = st.student_id AND st2.review_status = 'APPROVED'
      ) AS tags_json
    FROM `student_tag` st
    JOIN `tag` tg ON tg.tag_id = st.tag_id
    JOIN `tag_category` tc ON tc.category_id = tg.category_id
    GROUP BY st.student_id
  ) t ON t.student_id = s.student_id
  LEFT JOIN (
    SELECT
      st.student_id,
      SUM(st.proficiency * tg.base_weight * 4.5) AS skill_pts
    FROM `student_tag` st
    JOIN `tag` tg ON tg.tag_id = st.tag_id
    WHERE st.review_status = 'APPROVED'
    GROUP BY st.student_id
  ) sk ON sk.student_id = s.student_id
  WHERE p_student_id IS NULL OR s.student_id = p_student_id
  ON DUPLICATE KEY UPDATE
    `student_no`              = VALUES(`student_no`),
    `full_name`               = VALUES(`full_name`),
    `grade_year`              = VALUES(`grade_year`),
    `major_track`             = VALUES(`major_track`),
    `gpa`                     = VALUES(`gpa`),
    `total_credits`           = VALUES(`total_credits`),
    `course_count`            = VALUES(`course_count`),
    `competition_count`       = VALUES(`competition_count`),
    `competition_award_score` = VALUES(`competition_award_score`),
    `research_project_count`  = VALUES(`research_project_count`),
    `research_output_count`   = VALUES(`research_output_count`),
    `research_score`          = VALUES(`research_score`),
    `approved_tag_count`      = VALUES(`approved_tag_count`),
    `pending_tag_count`       = VALUES(`pending_tag_count`),
    `academic_radar_score`    = VALUES(`academic_radar_score`),
    `skill_radar_score`       = VALUES(`skill_radar_score`),
    `competition_radar_score` = VALUES(`competition_radar_score`),
    `research_radar_score`    = VALUES(`research_radar_score`),
    `overall_index_score`     = VALUES(`overall_index_score`),
    `approved_tags_json`      = VALUES(`approved_tags_json`),
    `is_dirty`                = 0,
    `version_no`              = `student_profile_wide`.`version_no` + 1,
    `last_refreshed_at`       = NOW();

  COMMIT;
END$$

-- Procedure 2: Create Immutable Profile Snapshot(s) for Longitudinal Comparison
CREATE PROCEDURE `sp_create_profile_snapshot` (
  IN `p_term_id`        INT UNSIGNED,
  IN `p_student_id`     BIGINT UNSIGNED,
  IN `p_snapshot_label` VARCHAR(64),
  IN `p_created_by`     BIGINT UNSIGNED
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  -- Ensure physical wide table is fresh before snapshotting
  CALL `sp_refresh_student_profile_wide`(p_student_id);

  START TRANSACTION;

  INSERT INTO `student_profile_snapshot` (
    `student_id`, `term_id`, `snapshot_label`,
    `gpa`, `total_credits`, `competition_count`, `research_project_count`, `approved_tag_count`,
    `academic_radar_score`, `skill_radar_score`, `competition_radar_score`, `research_radar_score`,
    `overall_index_score`, `tags_snapshot_json`, `created_by`, `snapshot_time`
  )
  SELECT
    w.student_id,
    p_term_id,
    p_snapshot_label,
    w.gpa,
    w.total_credits,
    w.competition_count,
    w.research_project_count,
    w.approved_tag_count,
    w.academic_radar_score,
    w.skill_radar_score,
    w.competition_radar_score,
    w.research_radar_score,
    w.overall_index_score,
    COALESCE(w.approved_tags_json, JSON_ARRAY()),
    p_created_by,
    NOW()
  FROM `student_profile_wide` w
  WHERE p_student_id IS NULL OR w.student_id = p_student_id
  ON DUPLICATE KEY UPDATE
    `gpa`                     = VALUES(`gpa`),
    `total_credits`           = VALUES(`total_credits`),
    `competition_count`       = VALUES(`competition_count`),
    `research_project_count`  = VALUES(`research_project_count`),
    `approved_tag_count`      = VALUES(`approved_tag_count`),
    `academic_radar_score`    = VALUES(`academic_radar_score`),
    `skill_radar_score`       = VALUES(`skill_radar_score`),
    `competition_radar_score` = VALUES(`competition_radar_score`),
    `research_radar_score`    = VALUES(`research_radar_score`),
    `overall_index_score`     = VALUES(`overall_index_score`),
    `tags_snapshot_json`      = VALUES(`tags_snapshot_json`),
    `created_by`              = VALUES(`created_by`),
    `snapshot_time`           = NOW();

  COMMIT;
END$$

-- Procedure 3: Compute Explainable Recommendations (Mentors / Projects / Competitions)
-- Pass p_student_id = NULL for batch computation, p_target_type = 'ALL' or specific type.
CREATE PROCEDURE `sp_compute_recommendations` (
  IN `p_student_id`  BIGINT UNSIGNED,
  IN `p_target_type` VARCHAR(16)
)
BEGIN
  DECLARE EXIT HANDLER FOR SQLEXCEPTION
  BEGIN
    ROLLBACK;
    RESIGNAL;
  END;

  START TRANSACTION;

  -- 1. MENTOR recommendations
  IF p_target_type IN ('ALL', 'MENTOR') THEN
    INSERT INTO `rec_result` (
      `student_id`, `target_type`, `target_id`, `rule_id`,
      `tag_match_score`, `academic_fit_score`, `research_comp_score`, `feedback_pref_score`,
      `total_score`, `rank_no`, `matched_tags_json`, `missing_tags_json`, `explanation_text`, `generated_at`
    )
    SELECT
      base.student_id,
      'MENTOR',
      base.target_id,
      base.rule_id,
      base.tag_match_score,
      base.academic_fit_score,
      base.research_comp_score,
      base.feedback_pref_score,
      LEAST(100.00, ROUND(
        base.w_tag_match     * base.tag_match_score +
        base.w_academic_fit  * base.academic_fit_score +
        base.w_research_comp * base.research_comp_score +
        base.w_feedback_pref * base.feedback_pref_score,
        2
      )) AS total_score,
      1 AS rank_no,
      base.matched_tags_json,
      base.missing_tags_json,
      CONCAT(
        '标签匹配 ', base.tag_match_score, ' 分；GPA(', base.student_gpa,
        ') 相对导师门槛(', base.min_gpa_req, ') 达标度 ', base.academic_fit_score,
        ' 分；科研潜力 ', base.research_comp_score, ' 分。'
      ) AS explanation_text,
      NOW()
    FROM (
      SELECT
        w.student_id,
        w.gpa AS student_gpa,
        m.mentor_id AS target_id,
        m.min_gpa_req,
        r.rule_id,
        r.w_tag_match,
        r.w_academic_fit,
        r.w_research_comp,
        r.w_feedback_pref,
        `fn_calc_tag_affinity`(w.student_id, 'MENTOR', m.mentor_id) AS tag_match_score,
        LEAST(100.00, GREATEST(20.00, ROUND(
          CASE
            WHEN w.gpa >= m.min_gpa_req + 0.30 THEN 100.00
            WHEN w.gpa >= m.min_gpa_req        THEN 82.00 + ((w.gpa - m.min_gpa_req) / 0.30) * 18.00
            ELSE GREATEST(20.00, 82.00 - (m.min_gpa_req - w.gpa) * 60.00)
          END, 2
        ))) AS academic_fit_score,
        LEAST(100.00, ROUND(0.65 * w.research_radar_score + 0.35 * w.skill_radar_score, 2)) AS research_comp_score,
        LEAST(100.00, GREATEST(0.00, 60.00 + COALESCE((
          SELECT SUM(
            CASE f.action_type
              WHEN 'APPLY'    THEN 25.00
              WHEN 'BOOKMARK' THEN 15.00
              WHEN 'CLICK'    THEN 4.00
              WHEN 'DISMISS'  THEN -40.00
              WHEN 'RATE'     THEN (COALESCE(f.rating_value, 3) - 3) * 10.00
              ELSE 0.00
            END
          )
          FROM `rec_feedback_log` f
          WHERE f.student_id = w.student_id AND f.target_type = 'MENTOR' AND f.target_id = m.mentor_id
        ), 0.00))) AS feedback_pref_score,
        (
          SELECT COALESCE(JSON_ARRAYAGG(tg.tag_name), JSON_ARRAY())
          FROM `target_tag_req` ttr
          JOIN `tag` tg ON tg.tag_id = ttr.tag_id
          JOIN `student_tag` st ON st.student_id = w.student_id AND st.tag_id = ttr.tag_id AND st.review_status = 'APPROVED'
          WHERE ttr.target_type = 'MENTOR' AND ttr.target_id = m.mentor_id
        ) AS matched_tags_json,
        (
          SELECT COALESCE(JSON_ARRAYAGG(tg.tag_name), JSON_ARRAY())
          FROM `target_tag_req` ttr
          JOIN `tag` tg ON tg.tag_id = ttr.tag_id
          LEFT JOIN `student_tag` st ON st.student_id = w.student_id AND st.tag_id = ttr.tag_id AND st.review_status = 'APPROVED'
          WHERE ttr.target_type = 'MENTOR' AND ttr.target_id = m.mentor_id AND st.student_tag_id IS NULL
        ) AS missing_tags_json
      FROM `student_profile_wide` w
      JOIN `teacher_mentor` m ON m.accepting_students = 1 AND m.current_mentee_count < m.max_mentee_quota
      JOIN `rec_scoring_rule` r ON r.target_type = 'MENTOR' AND r.is_active = 1
      WHERE p_student_id IS NULL OR w.student_id = p_student_id
    ) base
    ON DUPLICATE KEY UPDATE
      `rule_id`             = VALUES(`rule_id`),
      `tag_match_score`     = VALUES(`tag_match_score`),
      `academic_fit_score`  = VALUES(`academic_fit_score`),
      `research_comp_score` = VALUES(`research_comp_score`),
      `feedback_pref_score` = VALUES(`feedback_pref_score`),
      `total_score`         = VALUES(`total_score`),
      `matched_tags_json`   = VALUES(`matched_tags_json`),
      `missing_tags_json`   = VALUES(`missing_tags_json`),
      `explanation_text`    = VALUES(`explanation_text`),
      `generated_at`        = NOW();
  END IF;

  -- 2. PROJECT recommendations
  IF p_target_type IN ('ALL', 'PROJECT') THEN
    INSERT INTO `rec_result` (
      `student_id`, `target_type`, `target_id`, `rule_id`,
      `tag_match_score`, `academic_fit_score`, `research_comp_score`, `feedback_pref_score`,
      `total_score`, `rank_no`, `matched_tags_json`, `missing_tags_json`, `explanation_text`, `generated_at`
    )
    SELECT
      base.student_id,
      'PROJECT',
      base.target_id,
      base.rule_id,
      base.tag_match_score,
      base.academic_fit_score,
      base.research_comp_score,
      base.feedback_pref_score,
      LEAST(100.00, ROUND(
        base.w_tag_match     * base.tag_match_score +
        base.w_academic_fit  * base.academic_fit_score +
        base.w_research_comp * base.research_comp_score +
        base.w_feedback_pref * base.feedback_pref_score,
        2
      )) AS total_score,
      1 AS rank_no,
      base.matched_tags_json,
      base.missing_tags_json,
      CONCAT(
        '课题标签重合 ', base.tag_match_score, ' 分；学业门槛适配 ', base.academic_fit_score,
        ' 分；科研与工程能力 ', base.research_comp_score, ' 分。'
      ) AS explanation_text,
      NOW()
    FROM (
      SELECT
        w.student_id,
        rp.project_id AS target_id,
        r.rule_id,
        r.w_tag_match,
        r.w_academic_fit,
        r.w_research_comp,
        r.w_feedback_pref,
        `fn_calc_tag_affinity`(w.student_id, 'PROJECT', rp.project_id) AS tag_match_score,
        LEAST(100.00, GREATEST(20.00, ROUND(
          CASE
            WHEN w.gpa >= rp.min_gpa_req + 0.30 THEN 100.00
            WHEN w.gpa >= rp.min_gpa_req        THEN 82.00 + ((w.gpa - rp.min_gpa_req) / 0.30) * 18.00
            ELSE GREATEST(20.00, 82.00 - (rp.min_gpa_req - w.gpa) * 60.00)
          END, 2
        ))) AS academic_fit_score,
        LEAST(100.00, ROUND(0.55 * w.research_radar_score + 0.45 * w.skill_radar_score, 2)) AS research_comp_score,
        LEAST(100.00, GREATEST(0.00, 60.00 + COALESCE((
          SELECT SUM(
            CASE f.action_type
              WHEN 'APPLY'    THEN 25.00
              WHEN 'BOOKMARK' THEN 15.00
              WHEN 'CLICK'    THEN 4.00
              WHEN 'DISMISS'  THEN -40.00
              WHEN 'RATE'     THEN (COALESCE(f.rating_value, 3) - 3) * 10.00
              ELSE 0.00
            END
          )
          FROM `rec_feedback_log` f
          WHERE f.student_id = w.student_id AND f.target_type = 'PROJECT' AND f.target_id = rp.project_id
        ), 0.00))) AS feedback_pref_score,
        (
          SELECT COALESCE(JSON_ARRAYAGG(tg.tag_name), JSON_ARRAY())
          FROM `target_tag_req` ttr
          JOIN `tag` tg ON tg.tag_id = ttr.tag_id
          JOIN `student_tag` st ON st.student_id = w.student_id AND st.tag_id = ttr.tag_id AND st.review_status = 'APPROVED'
          WHERE ttr.target_type = 'PROJECT' AND ttr.target_id = rp.project_id
        ) AS matched_tags_json,
        (
          SELECT COALESCE(JSON_ARRAYAGG(tg.tag_name), JSON_ARRAY())
          FROM `target_tag_req` ttr
          JOIN `tag` tg ON tg.tag_id = ttr.tag_id
          LEFT JOIN `student_tag` st ON st.student_id = w.student_id AND st.tag_id = ttr.tag_id AND st.review_status = 'APPROVED'
          WHERE ttr.target_type = 'PROJECT' AND ttr.target_id = rp.project_id AND st.student_tag_id IS NULL
        ) AS missing_tags_json
      FROM `student_profile_wide` w
      JOIN `research_project` rp ON rp.status = 'RECRUITING' AND rp.current_students < rp.max_students
      JOIN `rec_scoring_rule` r  ON r.target_type = 'PROJECT' AND r.is_active = 1
      WHERE p_student_id IS NULL OR w.student_id = p_student_id
    ) base
    ON DUPLICATE KEY UPDATE
      `rule_id`             = VALUES(`rule_id`),
      `tag_match_score`     = VALUES(`tag_match_score`),
      `academic_fit_score`  = VALUES(`academic_fit_score`),
      `research_comp_score` = VALUES(`research_comp_score`),
      `feedback_pref_score` = VALUES(`feedback_pref_score`),
      `total_score`         = VALUES(`total_score`),
      `matched_tags_json`   = VALUES(`matched_tags_json`),
      `missing_tags_json`   = VALUES(`missing_tags_json`),
      `explanation_text`    = VALUES(`explanation_text`),
      `generated_at`        = NOW();
  END IF;

  -- 3. COMPETITION recommendations
  IF p_target_type IN ('ALL', 'COMPETITION') THEN
    INSERT INTO `rec_result` (
      `student_id`, `target_type`, `target_id`, `rule_id`,
      `tag_match_score`, `academic_fit_score`, `research_comp_score`, `feedback_pref_score`,
      `total_score`, `rank_no`, `matched_tags_json`, `missing_tags_json`, `explanation_text`, `generated_at`
    )
    SELECT
      base.student_id,
      'COMPETITION',
      base.target_id,
      base.rule_id,
      base.tag_match_score,
      base.academic_fit_score,
      base.research_comp_score,
      base.feedback_pref_score,
      LEAST(100.00, ROUND(
        base.w_tag_match     * base.tag_match_score +
        base.w_academic_fit  * base.academic_fit_score +
        base.w_research_comp * base.research_comp_score +
        base.w_feedback_pref * base.feedback_pref_score,
        2
      )) AS total_score,
      1 AS rank_no,
      base.matched_tags_json,
      base.missing_tags_json,
      CONCAT(
        '赛项技能标签匹配 ', base.tag_match_score, ' 分；学业基础 ', base.academic_fit_score,
        ' 分；竞赛竞争力 ', base.research_comp_score, ' 分。'
      ) AS explanation_text,
      NOW()
    FROM (
      SELECT
        w.student_id,
        co.competition_id AS target_id,
        r.rule_id,
        r.w_tag_match,
        r.w_academic_fit,
        r.w_research_comp,
        r.w_feedback_pref,
        `fn_calc_tag_affinity`(w.student_id, 'COMPETITION', co.competition_id) AS tag_match_score,
        LEAST(100.00, GREATEST(25.00, ROUND(
          CASE
            WHEN w.gpa >= co.min_gpa_req + 0.30 THEN 100.00
            WHEN w.gpa >= co.min_gpa_req        THEN 84.00 + ((w.gpa - co.min_gpa_req) / 0.30) * 16.00
            ELSE GREATEST(25.00, 84.00 - (co.min_gpa_req - w.gpa) * 55.00)
          END, 2
        ))) AS academic_fit_score,
        LEAST(100.00, ROUND(0.65 * w.competition_radar_score + 0.35 * w.skill_radar_score, 2)) AS research_comp_score,
        LEAST(100.00, GREATEST(0.00, 60.00 + COALESCE((
          SELECT SUM(
            CASE f.action_type
              WHEN 'APPLY'    THEN 25.00
              WHEN 'BOOKMARK' THEN 15.00
              WHEN 'CLICK'    THEN 4.00
              WHEN 'DISMISS'  THEN -40.00
              WHEN 'RATE'     THEN (COALESCE(f.rating_value, 3) - 3) * 10.00
              ELSE 0.00
            END
          )
          FROM `rec_feedback_log` f
          WHERE f.student_id = w.student_id AND f.target_type = 'COMPETITION' AND f.target_id = co.competition_id
        ), 0.00))) AS feedback_pref_score,
        (
          SELECT COALESCE(JSON_ARRAYAGG(tg.tag_name), JSON_ARRAY())
          FROM `target_tag_req` ttr
          JOIN `tag` tg ON tg.tag_id = ttr.tag_id
          JOIN `student_tag` st ON st.student_id = w.student_id AND st.tag_id = ttr.tag_id AND st.review_status = 'APPROVED'
          WHERE ttr.target_type = 'COMPETITION' AND ttr.target_id = co.competition_id
        ) AS matched_tags_json,
        (
          SELECT COALESCE(JSON_ARRAYAGG(tg.tag_name), JSON_ARRAY())
          FROM `target_tag_req` ttr
          JOIN `tag` tg ON tg.tag_id = ttr.tag_id
          LEFT JOIN `student_tag` st ON st.student_id = w.student_id AND st.tag_id = ttr.tag_id AND st.review_status = 'APPROVED'
          WHERE ttr.target_type = 'COMPETITION' AND ttr.target_id = co.competition_id AND st.student_tag_id IS NULL
        ) AS missing_tags_json
      FROM `student_profile_wide` w
      JOIN `competition` co     ON co.status IN ('OPEN', 'ONGOING')
      JOIN `rec_scoring_rule` r ON r.target_type = 'COMPETITION' AND r.is_active = 1
      WHERE p_student_id IS NULL OR w.student_id = p_student_id
    ) base
    ON DUPLICATE KEY UPDATE
      `rule_id`             = VALUES(`rule_id`),
      `tag_match_score`     = VALUES(`tag_match_score`),
      `academic_fit_score`  = VALUES(`academic_fit_score`),
      `research_comp_score` = VALUES(`research_comp_score`),
      `feedback_pref_score` = VALUES(`feedback_pref_score`),
      `total_score`         = VALUES(`total_score`),
      `matched_tags_json`   = VALUES(`matched_tags_json`),
      `missing_tags_json`   = VALUES(`missing_tags_json`),
      `explanation_text`    = VALUES(`explanation_text`),
      `generated_at`        = NOW();
  END IF;

  -- 4. Recompute per-(student, target_type) ranks via MySQL 8.0 window function
  UPDATE `rec_result` rr
  JOIN (
    SELECT
      `rec_id`,
      ROW_NUMBER() OVER (
        PARTITION BY `student_id`, `target_type`
        ORDER BY `is_dismissed` ASC, `total_score` DESC, `target_id` ASC
      ) AS new_rank
    FROM `rec_result`
    WHERE (p_student_id IS NULL OR `student_id` = p_student_id)
      AND (p_target_type = 'ALL' OR `target_type` = p_target_type)
  ) ranked ON ranked.rec_id = rr.rec_id
  SET rr.rank_no = ranked.new_rank;

  COMMIT;
END$$

-- ============================================================================
-- 4 BUSINESS TRIGGERS
-- ============================================================================

-- Trigger 1: Sync student_tag review_status & mark profile wide table dirty on tag review
CREATE TRIGGER `trg_tag_review_after_insert`
AFTER INSERT ON `tag_review_log`
FOR EACH ROW
BEGIN
  DECLARE v_student_id BIGINT UNSIGNED;

  SELECT `student_id` INTO v_student_id
  FROM `student_tag`
  WHERE `student_tag_id` = NEW.student_tag_id;

  UPDATE `student_tag`
  SET
    `review_status` = NEW.decision,
    `proficiency`   = COALESCE(NEW.adjusted_proficiency, `proficiency`),
    `reviewed_by`   = NEW.reviewer_user_id,
    `reviewed_at`   = NEW.reviewed_at
  WHERE `student_tag_id` = NEW.student_tag_id;

  UPDATE `student_profile_wide`
  SET
    `approved_tag_count` = (
      SELECT COUNT(*) FROM `student_tag`
      WHERE `student_id` = v_student_id AND `review_status` = 'APPROVED'
    ),
    `pending_tag_count` = (
      SELECT COUNT(*) FROM `student_tag`
      WHERE `student_id` = v_student_id AND `review_status` = 'PENDING'
    ),
    `is_dirty` = 1
  WHERE `student_id` = v_student_id;
END$$

-- Trigger 2: Recalculate GPA/credits and mark profile wide table dirty when new grade is recorded
CREATE TRIGGER `trg_grade_after_insert`
AFTER INSERT ON `student_course_grade`
FOR EACH ROW
BEGIN
  DECLARE v_gpa          DECIMAL(3,2) DEFAULT 0.00;
  DECLARE v_credits      DECIMAL(5,1) DEFAULT 0.0;
  DECLARE v_course_cnt   INT UNSIGNED DEFAULT 0;

  SELECT
    COALESCE(ROUND(SUM(scg.grade_point * co.credits) / NULLIF(SUM(co.credits), 0), 2), 0.00),
    COALESCE(SUM(CASE WHEN scg.is_passed = 1 THEN co.credits ELSE 0 END), 0.0),
    COUNT(*)
  INTO v_gpa, v_credits, v_course_cnt
  FROM `student_course_grade` scg
  JOIN `course` co ON co.course_id = scg.course_id
  WHERE scg.student_id = NEW.student_id;

  UPDATE `student_profile_wide`
  SET
    `gpa`                  = v_gpa,
    `total_credits`        = v_credits,
    `course_count`         = v_course_cnt,
    `academic_radar_score` = LEAST(100.00, ROUND((v_gpa / 4.00) * 90.0 + LEAST(10.0, v_credits * 0.4), 2)),
    `is_dirty`             = 1
  WHERE `student_id` = NEW.student_id;
END$$

-- Trigger 3: Update recommendation click_count, latest_action & dismiss flag on feedback log insert
CREATE TRIGGER `trg_rec_feedback_after_insert`
AFTER INSERT ON `rec_feedback_log`
FOR EACH ROW
BEGIN
  UPDATE `rec_result`
  SET
    `click_count` = `click_count` + CASE
      WHEN NEW.action_type IN ('CLICK', 'BOOKMARK', 'APPLY') THEN 1
      ELSE 0
    END,
    `latest_action` = NEW.action_type,
    `is_dismissed` = CASE
      WHEN NEW.action_type = 'DISMISS' THEN 1
      WHEN NEW.action_type IN ('BOOKMARK', 'APPLY') THEN 0
      ELSE `is_dismissed`
    END
  WHERE (NEW.rec_id IS NOT NULL AND `rec_id` = NEW.rec_id)
     OR (NEW.rec_id IS NULL AND `student_id` = NEW.student_id
         AND `target_type` = NEW.target_type
         AND `target_id` = NEW.target_id);
END$$

-- Trigger 4: Enforce domain invariants on privacy policy updates
CREATE TRIGGER `trg_privacy_policy_before_update`
BEFORE UPDATE ON `privacy_auth_policy`
FOR EACH ROW
BEGIN
  IF NEW.valid_until <= NEW.valid_from THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Privacy policy violation: valid_until must be strictly later than valid_from.';
  END IF;

  IF NEW.audience_type = 'SPECIFIC_MENTOR' AND NEW.specific_mentor_id IS NULL THEN
    SIGNAL SQLSTATE '45000'
      SET MESSAGE_TEXT = 'Privacy policy violation: specific_mentor_id is required for SPECIFIC_MENTOR scope.';
  END IF;
END$$

DELIMITER ;
