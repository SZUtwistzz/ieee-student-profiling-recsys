-- ============================================================================
-- IEEE 荣誉班学生画像与科研推荐系统 - 3学期高仿真种子数据
-- 默认演示密码 (所有账号): Ieee2026!
-- 密码哈希算法: pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10
-- ============================================================================

SET NAMES utf8mb4;
USE `ieee_profiling_recsys`;

-- 1. sys_user (2 Admins + 6 Mentors + 12 Students = 20 Users)
INSERT INTO `sys_user` (`user_id`, `username`, `password_hash`, `role`, `display_name`, `email`, `status`) VALUES
(1,  'admin',       'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'ADMIN',   '周明远(学业中心)', 'admin@ieee-honors.edu.cn',       'ACTIVE'),
(2,  'admin_li',    'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'ADMIN',   '李思琪(教务专员)', 'lisiqi@ieee-honors.edu.cn',      'ACTIVE'),
(3,  'mentor_chen', 'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'MENTOR',  '陈志强 教授',     'chenzq@ieee-honors.edu.cn',      'ACTIVE'),
(4,  'mentor_wang', 'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'MENTOR',  '王海涛 教授',     'wanght@ieee-honors.edu.cn',      'ACTIVE'),
(5,  'mentor_zhao', 'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'MENTOR',  '赵晓琳 副教授',   'zhaoxl@ieee-honors.edu.cn',      'ACTIVE'),
(6,  'mentor_liu',  'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'MENTOR',  '刘建国 教授',     'liujg@ieee-honors.edu.cn',       'ACTIVE'),
(7,  'mentor_zhou', 'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'MENTOR',  '周雨晴 助理教授', 'zhouyq@ieee-honors.edu.cn',      'ACTIVE'),
(8,  'mentor_sun',  'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'MENTOR',  '孙文博 副教授',   'sunwb@ieee-honors.edu.cn',       'ACTIVE'),
(9,  'stu_lin',     'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'STUDENT', '林知行',          'linzhixing@ieee-honors.edu.cn',  'ACTIVE'),
(10, 'stu_wu',      'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'STUDENT', '吴承宇',          'wuchengyu@ieee-honors.edu.cn',   'ACTIVE'),
(11, 'stu_zhang',   'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'STUDENT', '张语桐',          'zhangyutong@ieee-honors.edu.cn', 'ACTIVE'),
(12, 'stu_chen',    'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'STUDENT', '陈子墨',          'chenzimo@ieee-honors.edu.cn',    'ACTIVE'),
(13, 'stu_he',      'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'STUDENT', '何沐阳',          'hemuyang@ieee-honors.edu.cn',    'ACTIVE'),
(14, 'stu_xu',      'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'STUDENT', '徐清妍',          'xuqingyan@ieee-honors.edu.cn',   'ACTIVE'),
(15, 'stu_yang',    'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'STUDENT', '杨景轩',          'yangjingxuan@ieee-honors.edu.cn','ACTIVE'),
(16, 'stu_zhou',    'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'STUDENT', '周婉清',          'zhouwanqing@ieee-honors.edu.cn', 'ACTIVE'),
(17, 'stu_huang',   'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'STUDENT', '黄思哲',          'huangsizhe@ieee-honors.edu.cn',  'ACTIVE'),
(18, 'stu_luo',     'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'STUDENT', '罗嘉豪',          'luojiahao@ieee-honors.edu.cn',   'ACTIVE'),
(19, 'stu_gao',     'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'STUDENT', '高欣怡',          'gaoxinyi@ieee-honors.edu.cn',    'ACTIVE'),
(20, 'stu_ma',      'pbkdf2_sha256$120000$ieee2026salt$2501ee0e1c2c1fffd3a19cda7d138e6c0ea816b3be9df970869699a4adc93b10', 'STUDENT', '马天宇',          'matianyu@ieee-honors.edu.cn',    'ACTIVE');

-- 2. term (3 semesters)
INSERT INTO `term` (`term_id`, `term_code`, `term_name`, `start_date`, `end_date`, `is_current`) VALUES
(1, '2024-FALL',   '2024-2025学年第一学期', '2024-09-01', '2025-01-15', 0),
(2, '2025-SPRING', '2024-2025学年第二学期', '2025-02-24', '2025-07-05', 0),
(3, '2025-FALL',   '2025-2026学年第一学期', '2025-09-01', '2026-01-18', 1);

-- 3. academic_admin
INSERT INTO `academic_admin` (`admin_id`, `user_id`, `staff_no`, `full_name`, `office_name`, `duty_scope`) VALUES
(1, 1, 'A202001', '周明远', 'IEEE荣誉班学业发展中心', '标签体系治理、推荐打分策略配置、全班画像评估与快照归档'),
(2, 2, 'A202108', '李思琪', 'IEEE荣誉班学业发展中心', '成绩导入核验、竞赛与科研标签初审、隐私合规巡检');

-- 4. teacher_mentor (6 mentors)
INSERT INTO `teacher_mentor` (`mentor_id`, `user_id`, `employee_no`, `full_name`, `title`, `department`, `lab_name`, `research_direction`, `min_gpa_req`, `max_mentee_quota`, `current_mentee_count`, `accepting_students`, `office_location`, `bio`) VALUES
(1, 3, 'T201601', '陈志强', 'PROFESSOR',  '计算机与人工智能学院', '基础模型与智能系统实验室 (FMSL)', '大语言模型高效推理、检索增强生成与AI Agent系统', 3.60, 6, 2, 1, '信息大楼 A-802', '国家优青，近五年在 NeurIPS/ICML/ACL/OSDI 发表论文 30 余篇，注重系统与算法结合。'),
(2, 4, 'T201509', '王海涛', 'PROFESSOR',  '微电子与体系结构系',   '开源芯片与异构计算实验室 (OSCL)', 'RISC-V 向量处理器、AI 加速器微架构与 FPGA 原型验证', 3.50, 5, 2, 1, '工程中心 B-412', '主持多项国家重点研发计划芯片专项，指导本科生多次获集创赛全国一等奖。'),
(3, 5, 'T201904', '赵晓琳', 'ASSOC_PROF', '自动化与机器人研究所', '具身智能与仿生机器人实验室',       '视觉-语言-动作(VLA)控制、灵巧手操作与SLAM自主导航', 3.40, 5, 1, 1, '机电楼 C-305', 'IEEE RA-L 编委，长期招收对机器人控制、ROS2 与强化学习有浓厚兴趣的荣誉班学生。'),
(4, 6, 'T201412', '刘建国', 'PROFESSOR',  '网络空间安全与系统系', '可信分布式系统实验室 (TDSL)',     '云原生数据库内核、分布式共识协议与机密计算安全', 3.45, 5, 2, 1, '信息大楼 A-610', '深耕分布式事务与系统安全，与头部云厂商联合设立 IEEE 班本科科研实训基地。'),
(5, 7, 'T202203', '周雨晴', 'ASST_PROF',  '计算机与人工智能学院', '三维视觉与多模态计算组 (3DVM)',   '3D 高斯泼溅、世界模型与多模态医学影像理解', 3.55, 4, 1, 1, '信息大楼 A-915', '斯坦福博士后归国，CVPR/ICCV 领域主席，欢迎动手能力强的本科生直接参与顶会投稿。'),
(6, 8, 'T201807', '孙文博', 'ASSOC_PROF', '数学与计算科学交叉中心','智能优化与理论计算机组',           '组合优化、图神经网络理论与量子启发式算法', 3.35, 5, 1, 1, '理科楼 D-208', 'ACM-ICPC 总教练，擅长将算法竞赛思维转化为理论机器学习与运筹优化科研产出。');

-- 5. student (12 IEEE Honors Class students)
INSERT INTO `student` (`student_id`, `user_id`, `student_no`, `full_name`, `gender`, `grade_year`, `class_name`, `major_track`, `phone`, `github_url`, `career_goal`, `bio`) VALUES
(1,  9,  'IEEE2023001', '林知行', 'M', 2023, 'IEEE荣誉班2301', '人工智能与机器学习',   '13800138001', 'https://github.com/linzhixing-ai',  'PHD',         '专注 LLM 推理加速与分布式训练系统，具备 PyTorch 与 CUDA 底层开发经验。'),
(2,  10, 'IEEE2023002', '吴承宇', 'M', 2023, 'IEEE荣誉班2301', '集成电路与体系结构',   '13800138002', 'https://github.com/wuchengyu-rtl',  'PHD',         '热爱 RISC-V 处理器微架构与 SystemVerilog/FPGA 硬件原型验证。'),
(3,  11, 'IEEE2023003', '张语桐', 'F', 2023, 'IEEE荣誉班2301', '机器人与具身智能',     '13800138003', 'https://github.com/zhangyutong-bot','PHD',         '聚焦 ROS2 自主导航、SLAM 与多模态强化学习机器人控制。'),
(4,  12, 'IEEE2023004', '陈子墨', 'M', 2023, 'IEEE荣誉班2301', '网络安全与分布式系统', '13800138004', 'https://github.com/chenzimo-sys',   'MASTER',      '熟悉 C++/Rust 分布式存储、MySQL 内核与 Raft 共识实现。'),
(5,  13, 'IEEE2023005', '何沐阳', 'M', 2023, 'IEEE荣誉班2302', '人工智能与机器学习',   '13800138005', 'https://github.com/hemuyang-cv',    'PHD',         '研究三维重建与扩散模型，具备扎实的计算机视觉与图形学基础。'),
(6,  14, 'IEEE2023006', '徐清妍', 'F', 2023, 'IEEE荣誉班2302', '人工智能与机器学习',   '13800138006', 'https://github.com/xuqingyan-opt',  'PHD',         'ACM 金牌选手，关注图神经网络与组合优化的算法理论创新。'),
(7,  15, 'IEEE2024001', '杨景轩', 'M', 2024, 'IEEE荣誉班2401', '集成电路与体系结构',   '13800138007', 'https://github.com/yangjx-fpga',    'MASTER',      '大二荣誉班成员，已完成单周期/流水线 CPU 课程设计，意向芯片验证方向。'),
(8,  16, 'IEEE2024002', '周婉清', 'F', 2024, 'IEEE荣誉班2401', '机器人与具身智能',     '13800138008', 'https://github.com/zhouwq-embodied','PHD',         '参与校队智能车视觉感知模块开发，希望深入具身智能与视觉伺服。'),
(9,  17, 'IEEE2024003', '黄思哲', 'M', 2024, 'IEEE荣誉班2401', '网络安全与分布式系统', '13800138009', 'https://github.com/huangsizhe-sec', 'INDUSTRY_RD', 'CTF 校队成员，擅长 Linux 内核安全、容器逃逸防护与云原生系统。'),
(10, 18, 'IEEE2024004', '罗嘉豪', 'M', 2024, 'IEEE荣誉班2402', '人工智能与机器学习',   '13800138010', 'https://github.com/luojh-nlp',      'MASTER',      '对多智能体协作与大模型评测基准感兴趣，具备扎实 Python 全栈工程能力。'),
(11, 19, 'IEEE2024005', '高欣怡', 'F', 2024, 'IEEE荣誉班2402', '集成电路与体系结构',   '13800138011', 'https://github.com/gaoxinyi-ic',    'PHD',         '专注低功耗存内计算芯片建模与高层次综合(HLS)工具链。'),
(12, 20, 'IEEE2024006', '马天宇', 'M', 2024, 'IEEE荣誉班2402', '网络安全与分布式系统', '13800138012', 'https://github.com/matianyu-db',    'INDUSTRY_RD', '热爱数据库查询优化器与分布式流处理引擎开发。');

-- 6. course (12 Honors Courses)
INSERT INTO `course` (`course_id`, `course_code`, `course_name`, `course_type`, `credits`, `domain_area`) VALUES
(1,  'IEEE101', '高等数据结构与算法(荣誉)',   'CORE',             4.0, '算法与理论'),
(2,  'IEEE102', '计算机体系结构与处理器设计', 'CORE',             4.0, '体系结构'),
(3,  'IEEE103', '操作系统内核实验(荣誉)',     'HONORS_LAB',       4.0, '系统与安全'),
(4,  'IEEE104', '数据库系统原理与内核实践',   'CORE',             3.5, '系统与安全'),
(5,  'IEEE201', '机器学习与统计学习理论',     'CORE',             4.0, '人工智能'),
(6,  'IEEE202', '深度学习与大模型系统',       'ELECTIVE',         3.0, '人工智能'),
(7,  'IEEE203', '数字集成电路与Verilog实验',  'HONORS_LAB',       3.5, '集成电路'),
(8,  'IEEE204', '机器人运动学与SLAM实践',     'HONORS_LAB',       3.5, '机器人'),
(9,  'IEEE205', '计算机视觉与三维重建',       'ELECTIVE',         3.0, '人工智能'),
(10, 'IEEE206', '分布式系统与云计算架构',     'ELECTIVE',         3.5, '系统与安全'),
(11, 'IEEE207', '最优化方法与随机过程',       'CORE',             3.0, '算法与理论'),
(12, 'IEEE301', 'IEEE科研方法论与顶会研讨',   'RESEARCH_SEMINAR', 2.0, '科研通识');

-- 7. student_course_grade (rich 3-term course grades)
INSERT INTO `student_course_grade` (`student_id`, `course_id`, `term_id`, `numeric_score`, `grade_point`, `is_passed`) VALUES
-- Student 1 (林知行: Top AI/System student, GPA ~3.92)
(1, 1, 1, 96.0, 4.00, 1), (1, 3, 1, 94.0, 3.90, 1), (1, 5, 2, 97.5, 4.00, 1), (1, 6, 2, 95.0, 4.00, 1), (1, 4, 3, 93.0, 3.85, 1), (1, 12, 3, 95.0, 4.00, 1),
-- Student 2 (吴承宇: Top IC/Arch student, GPA ~3.83)
(2, 1, 1, 90.0, 3.70, 1), (2, 2, 1, 97.0, 4.00, 1), (2, 7, 2, 96.5, 4.00, 1), (2, 3, 2, 92.0, 3.80, 1), (2, 4, 3, 89.0, 3.65, 1),
-- Student 3 (张语桐: Robotics student, GPA ~3.76)
(3, 1, 1, 91.0, 3.75, 1), (3, 5, 1, 92.5, 3.80, 1), (3, 8, 2, 96.0, 4.00, 1), (3, 9, 2, 90.5, 3.70, 1), (3, 11, 3, 88.0, 3.55, 1),
-- Student 4 (陈子墨: Distributed Systems student, GPA ~3.68)
(4, 1, 1, 89.0, 3.65, 1), (4, 3, 1, 95.0, 4.00, 1), (4, 4, 2, 94.5, 3.95, 1), (4, 10, 2, 91.0, 3.75, 1), (4, 5, 3, 82.0, 3.10, 1),
-- Student 5 (何沐阳: 3D Vision student, GPA ~3.84)
(5, 1, 1, 93.0, 3.85, 1), (5, 5, 1, 94.0, 3.90, 1), (5, 9, 2, 97.0, 4.00, 1), (5, 6, 3, 91.0, 3.75, 1), (5, 11, 3, 90.0, 3.70, 1),
-- Student 6 (徐清妍: Algo/Theory student, GPA ~3.95)
(6, 1, 1, 99.0, 4.00, 1), (6, 11, 1, 98.0, 4.00, 1), (6, 5, 2, 96.0, 4.00, 1), (6, 12, 2, 94.0, 3.90, 1), (6, 6, 3, 93.0, 3.85, 1),
-- Student 7 (杨景轩: Sophomore IC, GPA ~3.48)
(7, 1, 1, 85.0, 3.35, 1), (7, 2, 2, 91.0, 3.75, 1), (7, 7, 3, 88.0, 3.55, 1), (7, 4, 3, 84.0, 3.25, 1),
-- Student 8 (周婉清: Sophomore Robotics, GPA ~3.65)
(8, 1, 1, 89.0, 3.65, 1), (8, 8, 2, 93.5, 3.85, 1), (8, 9, 3, 87.5, 3.50, 1), (8, 5, 3, 88.5, 3.60, 1),
-- Student 9 (黄思哲: Security/Systems, GPA ~3.42)
(9, 1, 1, 84.0, 3.25, 1), (9, 3, 2, 92.0, 3.80, 1), (9, 10, 3, 89.0, 3.65, 1), (9, 11, 3, 79.0, 2.95, 1),
-- Student 10 (罗嘉豪: NLP/Agent, GPA ~3.58)
(10, 1, 1, 88.0, 3.55, 1), (10, 5, 2, 90.0, 3.70, 1), (10, 6, 3, 91.5, 3.75, 1), (10, 4, 3, 85.0, 3.35, 1),
-- Student 11 (高欣怡: IC/HLS, GPA ~3.78)
(11, 1, 1, 91.0, 3.75, 1), (11, 2, 2, 94.0, 3.90, 1), (11, 7, 3, 93.0, 3.85, 1), (11, 11, 3, 89.0, 3.65, 1),
-- Student 12 (马天宇: DB/Distributed, GPA ~3.52)
(12, 1, 1, 87.0, 3.50, 1), (12, 4, 2, 93.0, 3.85, 1), (12, 10, 3, 88.0, 3.55, 1), (12, 3, 3, 83.0, 3.20, 1);

-- 8. competition (8 competitions, recommendation targets)
INSERT INTO `competition` (`competition_id`, `comp_code`, `comp_name`, `comp_level`, `organizer`, `min_gpa_req`, `registration_deadline`, `status`, `description`) VALUES
(1, 'ICPC-2026',   'ACM-ICPC 国际大学生程序设计竞赛',     'INTERNATIONAL', 'ICPC Foundation',           3.30, '2026-09-15', 'OPEN',    '考察高级算法设计、数据结构与高强度团队编程能力。'),
(2, 'CICC-2026',   '全国大学生集成电路创新创业大赛(集创赛)','NATIONAL',     '工业和信息化部人才交流中心', 3.20, '2026-05-20', 'OPEN',    '聚焦 RISC-V 处理器、FPGA 加速器与数字前端 RTL 验证。'),
(3, 'ROBOM-2026',  'RoboMaster 机甲大师高校联盟赛',       'NATIONAL',      '全国大学生机器人大赛组委会', 3.10, '2026-06-10', 'OPEN',    '综合考察机器人视觉感知、ROS2 导航、嵌入式控制与机械电控协作。'),
(4, 'ASC-2026',    'ASC 世界大学生超级计算机竞赛',        'INTERNATIONAL', 'ASC 组委会',                3.40, '2026-04-30', 'OPEN',    '聚焦高性能计算、CUDA 并行优化、大模型推理吞吐与集群调优。'),
(5, 'CISCN-2026',  '全国大学生信息安全竞赛(作品赛/创新实践)','NATIONAL',     '教育部高等学校网安教指委',   3.10, '2026-05-30', 'OPEN',    '覆盖内核攻防、可信计算、云原生安全与密码协议工程实现。'),
(6, 'KAGGLE-LLM',  'IEEE LLM Agent 科研评测挑战赛',       'INTERNATIONAL', 'IEEE Computer Society',     3.35, '2026-07-15', 'OPEN',    '面向大模型推理加速、工具调用与多智能体复杂推理评测。'),
(7, 'MCM-2026',    '美国大学生数学建模竞赛 (MCM/ICM)',    'INTERNATIONAL', 'COMAP',                     3.20, '2026-01-25', 'ONGOING', '考察数学建模、组合优化、统计分析与全英文学术论文撰写。'),
(8, 'OSCOMP-2026', '全国大学生计算机系统能力大赛(OS/DB赛道)','NATIONAL',    '教育部计算机教指委',         3.25, '2026-06-25', 'OPEN',    '自主实现操作系统内核或关系型数据库存储与查询引擎。');

-- 9. student_competition_record
INSERT INTO `student_competition_record` (`student_id`, `competition_id`, `term_id`, `role_in_team`, `award_tier`, `award_score`, `award_date`, `certificate_no`) VALUES
(1, 4, 2, 'LEADER',      'FIRST',   92.0, '2025-05-15', 'ASC2025-0102'),
(1, 6, 3, 'LEADER',      'SPECIAL', 96.0, '2025-11-10', 'IEEE-LLM-2025-001'),
(2, 2, 2, 'LEADER',      'FIRST',   90.0, '2025-06-20', 'CICC2025-0341'),
(3, 3, 2, 'CORE_MEMBER', 'FIRST',   88.0, '2025-06-18', 'RM2025-0881'),
(4, 8, 2, 'LEADER',      'FIRST',   90.0, '2025-06-28', 'OSCOMP2025-0211'),
(5, 7, 2, 'CORE_MEMBER', 'FIRST',   86.0, '2025-04-28', 'MCM2025-M1023'),
(6, 1, 1, 'LEADER',      'SPECIAL', 98.0, '2024-11-24', 'ICPC2024-GOLD-09'),
(6, 7, 2, 'LEADER',      'FIRST',   90.0, '2025-04-28', 'MCM2025-F0891'),
(8, 3, 2, 'MEMBER',      'SECOND',  76.0, '2025-06-18', 'RM2025-1129'),
(9, 5, 2, 'CORE_MEMBER', 'FIRST',   88.0, '2025-06-12', 'CISCN2025-0412'),
(11, 2, 2, 'CORE_MEMBER','SECOND',  78.0, '2025-06-20', 'CICC2025-0792'),
(12, 8, 3, 'CORE_MEMBER','SECOND',  80.0, '2025-11-05', 'OSCOMP2025-0544');

-- 10. research_project (8 projects, recommendation targets)
INSERT INTO `research_project` (`project_id`, `project_code`, `title`, `mentor_id`, `project_type`, `difficulty_level`, `min_gpa_req`, `max_students`, `current_students`, `status`, `summary`) VALUES
(1, 'RP-2026-01', '面向长上下文大模型的低比特 KV-Cache 压缩与 CUDA 推理引擎', 1, 'NSFC',                 5, 3.65, 4, 1, 'RECRUITING', '设计硬件感知的 INT4/FP8 KV-Cache 稀疏压缩算子，并在多卡环境验证吞吐提升。'),
(2, 'RP-2026-02', '多智能体科学文献检索与自动化实验规划系统',               1, 'KEY_LAB',              4, 3.45, 4, 1, 'RECRUITING', '基于 RAG 与工具调用构建面向科研场景的多 Agent 协作框架与评测集。'),
(3, 'RP-2026-03', '开源 RISC-V 向量扩展(RVV 1.0)矩阵加速单元设计与 FPGA 验证',2, 'NSFC',                 5, 3.55, 3, 1, 'RECRUITING', '使用 SystemVerilog 实现可配置 RVV 矩阵乘加单元，完成 Xilinx FPGA 原型验证与性能剖析。'),
(4, 'RP-2026-04', '低功耗存内计算(CIM)边缘芯片高层次综合建模',               2, 'ENTERPRISE',           4, 3.40, 3, 1, 'RECRUITING', '探索存内计算阵列能耗建模与 HLS 自动映射流程，联合头部芯片企业开展实测。'),
(5, 'RP-2026-05', '基于视觉-语言-动作(VLA)模型的桌面灵巧操作与仿真迁移',     3, 'NSFC',                 4, 3.45, 4, 1, 'RECRUITING', '在 MuJoCo/Isaac Sim 中训练多任务操作策略并部署到真实机械臂与 ROS2 节点。'),
(6, 'RP-2026-06', '云原生分布式 HTAP 数据库混合事务与查询优化器原型',       4, 'KEY_LAB',              5, 3.50, 4, 1, 'RECRUITING', '基于 Raft 共识与行列混存引擎实现支持实时分析与高并发事务的数据库内核原型。'),
(7, 'RP-2026-07', '动态场景 3D 高斯泼溅(4D-GS)实时重建与几何一致性优化',     5, 'NSFC',                 4, 3.55, 3, 1, 'RECRUITING', '面向动态视角视频流优化 3DGS 显存占用与时空一致性，冲刺 CVPR/ICCV 顶会。'),
(8, 'RP-2026-08', '面向大规模组合优化问题的图神经网络求解器理论与实现',     6, 'UNDERGRAD_INNOVATION', 4, 3.40, 4, 1, 'RECRUITING', '结合图神经网络与分支定界算法加速 NP-Hard 调度与路径规划问题求解。');

-- 11. student_research_record
INSERT INTO `student_research_record` (`student_id`, `project_id`, `term_id`, `contribution_role`, `output_type`, `output_title`, `research_score`, `joined_at`) VALUES
(1, 1, 2, 'LEAD_STUDENT', 'PAPER_TOP',   'FlashSparseKV: Hardware-Aware 4-bit KV Cache Compression (NeurIPS Workshop)', 94.0, '2025-03-05'),
(2, 3, 2, 'SYSTEM',       'OPEN_SOURCE', 'OpenRVV-Mat: Open-Source RVV 1.0 Matrix Unit RTL',                             88.0, '2025-03-10'),
(3, 5, 2, 'ALGORITHM',    'PAPER_CONF',  'Sim2Real VLA Grasping under Partial Occlusion (ICRA Submitted)',             86.0, '2025-03-12'),
(4, 6, 2, 'SYSTEM',       'OPEN_SOURCE', 'MiniHTAP: Raft-Backed Hybrid Row-Column Engine in C++',                        87.0, '2025-03-08'),
(5, 7, 2, 'ALGORITHM',    'PAPER_CONF',  'Compact4DGS: Memory-Efficient Dynamic Scene Splatting',                        89.0, '2025-03-15'),
(6, 8, 2, 'LEAD_STUDENT', 'PAPER_TOP',   'Neural Branch-and-Bound with Equivariant Graph Attention (ICML Submitted)',  95.0, '2025-03-01'),
(10, 2, 3, 'EXPERIMENT',  'REPORT',      'Multi-Agent Scientific QA Benchmark Evaluation Report',                        72.0, '2025-09-12'),
(11, 4, 3, 'EXPERIMENT',  'PATENT',      '一种面向边缘存内计算阵列的数据流调度方法(实质审查)',                         82.0, '2025-09-15');

-- 12. tag_category (4 required dimensions: COURSE / SKILL / COMPETITION / RESEARCH)
INSERT INTO `tag_category` (`category_id`, `category_code`, `category_name`, `default_weight`, `description`) VALUES
(1, 'COURSE',      '课程基础标签', 1.00, '由荣誉班核心课程与高分领域自动映射的学科底座标签'),
(2, 'SKILL',       '工程技能标签', 1.25, '编程语言、深度学习框架、硬件HDL、系统与工具链实操技能'),
(3, 'COMPETITION', '竞赛能力标签', 1.15, '由学科竞赛经历与奖项沉淀的竞技与团队实战能力'),
(4, 'RESEARCH',    '科研方向标签', 1.40, '面向导师课题组的细分前沿科研领域与研究方法标签');

-- 13. tag (36 hierarchical tags across 4 categories)
INSERT INTO `tag` (`tag_id`, `category_id`, `parent_tag_id`, `tag_code`, `tag_name`, `base_weight`, `is_active`, `description`) VALUES
-- COURSE (1-8)
(1,  1, NULL, 'CRS_ALGO',     '算法与数据结构',     1.10, 1, '高等数据结构与算法核心基础'),
(2,  1, NULL, 'CRS_ARCH',     '计算机体系结构',     1.15, 1, '处理器微架构与存储层次'),
(3,  1, NULL, 'CRS_OS',       '操作系统内核',       1.15, 1, '进程调度、虚存与文件系统内核基础'),
(4,  1, NULL, 'CRS_DB',       '数据库系统内核',     1.15, 1, '关系模型、事务并发与查询优化'),
(5,  1, NULL, 'CRS_ML',       '机器学习理论',       1.20, 1, '统计学习、泛化界与模型优化'),
(6,  1, NULL, 'CRS_IC',       '数字集成电路基础',   1.15, 1, '数字电路、时序收敛与综合'),
(7,  1, NULL, 'CRS_ROBOT',    '机器人学与控制',     1.10, 1, '运动学、动力学与状态估计'),
(8,  1, NULL, 'CRS_OPT',      '最优化与概率统计',   1.15, 1, '凸优化、随机过程与数学建模'),
-- SKILL (9-20)
(9,  2, NULL, 'SKL_PYTHON',   'Python 工程开发',    1.00, 1, '科学计算与后端工程开发'),
(10, 2, 9,    'SKL_PYTORCH',  'PyTorch 深度学习',   1.35, 1, '神经网络训练、自定义算子与分布式训练'),
(11, 2, NULL, 'SKL_CPP',      'C++ 高性能编程',     1.25, 1, '现代 C++、内存优化与并发编程'),
(12, 2, 11,   'SKL_CUDA',     'CUDA / Triton 算子', 1.50, 1, 'GPU 并行内核与推理算子优化'),
(13, 2, NULL, 'SKL_RUST',     'Rust 系统编程',      1.20, 1, '内存安全的高并发系统开发'),
(14, 2, NULL, 'SKL_SV',       'SystemVerilog / RTL',1.40, 1, '数字前端设计与芯片验证'),
(15, 2, 14,   'SKL_FPGA',     'FPGA 原型验证',      1.30, 1, 'Xilinx/Vivado 综合与板级调试'),
(16, 2, NULL, 'SKL_ROS2',     'ROS2 机器人框架',    1.30, 1, '机器人通信节点、仿真与真机部署'),
(17, 2, NULL, 'SKL_DIST',     '分布式存储与Raft',   1.35, 1, '分布式一致性协议与云原生存储'),
(18, 2, NULL, 'SKL_LINUX',    'Linux 内核与安全',   1.25, 1, 'eBPF、内核调试与容器安全'),
(19, 2, NULL, 'SKL_SQL',      'MySQL 与查询调优',   1.15, 1, '关系型数据库建模、索引与事务调优'),
(20, 2, NULL, 'SKL_MUJOCO',   'MuJoCo / Isaac 仿真',1.25, 1, '物理引擎仿真与策略迁移'),
-- COMPETITION (21-26)
(21, 3, NULL, 'CMP_ICPC',     'ACM-ICPC 算法竞技',  1.40, 1, '国际程序设计竞赛实战能力'),
(22, 3, NULL, 'CMP_CICC',     '集创赛芯片实战',     1.30, 1, '集成电路设计与验证赛项经验'),
(23, 3, NULL, 'CMP_ROBO',     '机器人对抗与电控',   1.25, 1, 'RoboMaster 等综合机器人竞赛能力'),
(24, 3, NULL, 'CMP_HPC',      '超算并行优化竞赛',   1.35, 1, 'ASC 超算集群与异构加速实战'),
(25, 3, NULL, 'CMP_CTF',      '信息安全与CTF攻防',  1.25, 1, '二进制安全、系统攻防竞赛经验'),
(26, 3, NULL, 'CMP_MCM',      '数学建模与英文写作', 1.15, 1, '美赛建模与高质量论文表达'),
-- RESEARCH (27-36)
(27, 4, NULL, 'RES_LLM',      '大语言模型与推理加速',1.50, 1, 'LLM 压缩、KV-Cache 与高效服务'),
(28, 4, 27,   'RES_AGENT',    'AI Agent 与 RAG',    1.35, 1, '检索增强生成、规划与工具调用'),
(29, 4, NULL, 'RES_RISCV',    'RISC-V 体系结构',    1.45, 1, '开源指令集与向量/矩阵加速器'),
(30, 4, NULL, 'RES_CIM',      '存内计算与低功耗芯片',1.35, 1, '边缘 AI 芯片与高层次综合'),
(31, 4, NULL, 'RES_EMBODIED', '具身智能与VLA控制',  1.45, 1, '视觉-语言-动作端到端控制'),
(32, 4, 31,   'RES_SLAM',     'SLAM 与自主导航',    1.30, 1, '视觉激光建图与路径规划'),
(33, 4, NULL, 'RES_HTAP',     '云原生数据库内核',   1.40, 1, 'HTAP 事务与分析融合架构'),
(34, 4, NULL, 'RES_TEE',      '机密计算与系统安全', 1.30, 1, '可信执行环境与分布式安全'),
(35, 4, NULL, 'RES_3DGS',     '三维视觉与3DGS',     1.45, 1, '神经辐射场、高斯泼溅与世界模型'),
(36, 4, NULL, 'RES_GNN',      '图神经网络与组合优化',1.40, 1, '图表示学习与离散优化求解');

-- 14. student_tag (Mix of APPROVED system/endorsed tags + PENDING self-declared tags for review workflow!)
INSERT INTO `student_tag` (`student_tag_id`, `student_id`, `tag_id`, `source_type`, `proficiency`, `confidence_weight`, `evidence_text`, `review_status`, `reviewed_by`, `reviewed_at`) VALUES
-- Student 1 (林知行): strong LLM + CUDA + PyTorch + HPC + pending Agent tag
(1,  1, 5,  'SYSTEM_AUTO',     5, 1.10, '机器学习与统计学习理论 97.5分', 'APPROVED', 1, '2025-07-10 10:00:00'),
(2,  1, 10, 'MENTOR_ENDORSED', 5, 1.15, '主导 FlashSparseKV PyTorch 推理库开发', 'APPROVED', 3, '2025-07-12 14:20:00'),
(3,  1, 12, 'MENTOR_ENDORSED', 4, 1.15, '手写 INT4 KV-Cache CUDA/Triton Kernel', 'APPROVED', 3, '2025-07-12 14:22:00'),
(4,  1, 24, 'SYSTEM_AUTO',     5, 1.10, 'ASC 世界超算竞赛一等奖队长', 'APPROVED', 1, '2025-07-10 10:05:00'),
(5,  1, 27, 'MENTOR_ENDORSED', 5, 1.15, 'NeurIPS Workshop 论文第一作者', 'APPROVED', 3, '2025-09-20 16:00:00'),
(6,  1, 11, 'SELF_DECLARED',   4, 1.00, 'C++ 高性能推理后端项目', 'APPROVED', 1, '2025-09-22 11:00:00'),
(7,  1, 28, 'SELF_DECLARED',   4, 1.00, '完成开源多智能体 RAG 论文检索原型，附 GitHub 仓库与评测报告', 'PENDING', NULL, NULL),
-- Student 2 (吴承宇): RISC-V + SystemVerilog + FPGA + CICC
(8,  2, 2,  'SYSTEM_AUTO',     5, 1.10, '计算机体系结构 97分', 'APPROVED', 1, '2025-07-10 10:00:00'),
(9,  2, 6,  'SYSTEM_AUTO',     5, 1.10, '数字集成电路实验 96.5分', 'APPROVED', 1, '2025-07-10 10:00:00'),
(10, 2, 14, 'MENTOR_ENDORSED', 5, 1.15, 'OpenRVV-Mat RTL 核心设计者', 'APPROVED', 4, '2025-07-15 09:30:00'),
(11, 2, 15, 'MENTOR_ENDORSED', 4, 1.10, 'Xilinx Alveo FPGA 板上验证通过', 'APPROVED', 4, '2025-07-15 09:32:00'),
(12, 2, 22, 'SYSTEM_AUTO',     5, 1.10, '集创赛全国一等奖队长', 'APPROVED', 1, '2025-07-10 10:10:00'),
(13, 2, 29, 'MENTOR_ENDORSED', 5, 1.15, '开源 RISC-V 向量扩展课题核心成员', 'APPROVED', 4, '2025-09-18 15:00:00'),
(14, 2, 30, 'SELF_DECLARED',   3, 1.00, '阅读存内计算论文 10 篇并完成行为级 Python 仿真脚本', 'PENDING', NULL, NULL),
-- Student 3 (张语桐): Robotics + ROS2 + SLAM + VLA + MuJoCo
(15, 3, 7,  'SYSTEM_AUTO',     5, 1.10, '机器人运动学与SLAM实践 96分', 'APPROVED', 1, '2025-07-10 10:00:00'),
(16, 3, 16, 'MENTOR_ENDORSED', 5, 1.15, '主导真机 ROS2 视觉导航部署', 'APPROVED', 5, '2025-07-16 11:00:00'),
(17, 3, 20, 'MENTOR_ENDORSED', 4, 1.10, 'MuJoCo 灵巧手策略仿真迁移', 'APPROVED', 5, '2025-07-16 11:05:00'),
(18, 3, 23, 'SYSTEM_AUTO',     4, 1.10, 'RoboMaster 全国一等奖核心成员', 'APPROVED', 1, '2025-07-10 10:12:00'),
(19, 3, 31, 'MENTOR_ENDORSED', 4, 1.15, 'ICRA 在投 VLA 抓取论文共同一作', 'APPROVED', 5, '2025-09-25 14:00:00'),
(20, 3, 32, 'SELF_DECLARED',   4, 1.00, '开源激光-视觉融合 SLAM 实测代码', 'APPROVED', 5, '2025-09-25 14:05:00'),
(21, 3, 10, 'SELF_DECLARED',   4, 1.00, '使用 PyTorch 复现 Diffusion Policy 并在仿真环境达到 89% 成功率', 'PENDING', NULL, NULL),
-- Student 4 (陈子墨): OS + DB + C++ + Raft + HTAP
(22, 4, 3,  'SYSTEM_AUTO',     5, 1.10, '操作系统内核实验 95分', 'APPROVED', 1, '2025-07-10 10:00:00'),
(23, 4, 4,  'SYSTEM_AUTO',     5, 1.10, '数据库系统原理 94.5分', 'APPROVED', 1, '2025-07-10 10:00:00'),
(24, 4, 11, 'MENTOR_ENDORSED', 5, 1.15, 'C++20 实现 MiniHTAP 存储引擎', 'APPROVED', 6, '2025-07-18 16:00:00'),
(25, 4, 17, 'MENTOR_ENDORSED', 4, 1.15, '完整实现 Raft 日志复制与快照压缩', 'APPROVED', 6, '2025-07-18 16:05:00'),
(26, 4, 19, 'SYSTEM_AUTO',     4, 1.05, 'MySQL 索引与执行计划专项实验优秀', 'APPROVED', 1, '2025-07-10 10:15:00'),
(27, 4, 33, 'MENTOR_ENDORSED', 4, 1.15, '云原生 HTAP 课题系统负责人', 'APPROVED', 6, '2025-09-20 10:00:00'),
(28, 4, 13, 'SELF_DECLARED',   3, 1.00, '使用 Rust 重写微型 LSM-Tree KV 存储引擎', 'PENDING', NULL, NULL),
-- Student 5 (何沐阳): 3DGS + PyTorch + C++ + Vision
(29, 5, 5,  'SYSTEM_AUTO',     4, 1.05, '机器学习 94分', 'APPROVED', 1, '2025-07-10 10:00:00'),
(30, 5, 10, 'MENTOR_ENDORSED', 5, 1.15, 'PyTorch 三维重建训练框架', 'APPROVED', 7, '2025-07-20 15:00:00'),
(31, 5, 12, 'SELF_DECLARED',   3, 1.00, '改写 3DGS 光栅化 CUDA 核函数', 'APPROVED', 7, '2025-09-28 10:00:00'),
(32, 5, 35, 'MENTOR_ENDORSED', 5, 1.15, 'Compact4DGS 论文核心作者', 'APPROVED', 7, '2025-09-28 10:05:00'),
(33, 5, 26, 'SYSTEM_AUTO',     4, 1.05, '美赛一等奖核心成员', 'APPROVED', 1, '2025-07-10 10:15:00'),
-- Student 6 (徐清妍): Algo + ICPC + Opt + GNN + PyTorch
(34, 6, 1,  'SYSTEM_AUTO',     5, 1.15, '高等数据结构与算法 99分', 'APPROVED', 1, '2025-07-10 10:00:00'),
(35, 6, 8,  'SYSTEM_AUTO',     5, 1.15, '最优化方法 98分', 'APPROVED', 1, '2025-07-10 10:00:00'),
(36, 6, 21, 'SYSTEM_AUTO',     5, 1.15, 'ACM-ICPC 区域赛金牌队长', 'APPROVED', 1, '2025-07-10 10:20:00'),
(37, 6, 26, 'SYSTEM_AUTO',     5, 1.10, '美赛一等奖队长', 'APPROVED', 1, '2025-07-10 10:22:00'),
(38, 6, 36, 'MENTOR_ENDORSED', 5, 1.15, 'ICML 在投图神经网络组合优化一作', 'APPROVED', 8, '2025-09-21 17:00:00'),
(39, 6, 10, 'SELF_DECLARED',   4, 1.05, 'PyG/PyTorch 实现等变图注意力网络', 'APPROVED', 8, '2025-09-21 17:05:00'),
-- Students 7-12
(40, 7,  2,  'SYSTEM_AUTO',     4, 1.05, '体系结构 91分', 'APPROVED', 1, '2025-09-10 09:00:00'),
(41, 7,  14, 'SELF_DECLARED',   3, 1.00, '完成五级流水线 RISC-V CPU 课程项目', 'APPROVED', 4, '2025-09-15 09:00:00'),
(42, 7,  15, 'SELF_DECLARED',   3, 1.00, '在 Artix-7 FPGA 开发板点亮处理器核心', 'PENDING', NULL, NULL),
(43, 8,  7,  'SYSTEM_AUTO',     4, 1.05, '机器人运动学与SLAM 93.5分', 'APPROVED', 1, '2025-09-10 09:00:00'),
(44, 8,  16, 'SELF_DECLARED',   4, 1.00, '校队 ROS2 视觉感知节点开发', 'APPROVED', 5, '2025-09-16 11:00:00'),
(45, 8,  23, 'SYSTEM_AUTO',     3, 1.05, 'RoboMaster 二等奖', 'APPROVED', 1, '2025-09-10 09:10:00'),
(46, 9,  3,  'SYSTEM_AUTO',     4, 1.05, '操作系统内核 92分', 'APPROVED', 1, '2025-09-10 09:00:00'),
(47, 9,  18, 'MENTOR_ENDORSED', 4, 1.10, '全国信息安全竞赛一等奖核心成员', 'APPROVED', 6, '2025-09-18 14:00:00'),
(48, 9,  25, 'SYSTEM_AUTO',     4, 1.10, 'CISCN 全国一等奖', 'APPROVED', 1, '2025-09-10 09:12:00'),
(49, 9,  34, 'SELF_DECLARED',   3, 1.00, '复现 Intel SGX 机密计算推理容器原型', 'PENDING', NULL, NULL),
(50, 10, 5,  'SYSTEM_AUTO',     4, 1.05, '机器学习 90分', 'APPROVED', 1, '2025-09-10 09:00:00'),
(51, 10, 9,  'SELF_DECLARED',   4, 1.05, 'Python FastAPI 与评测框架开发', 'APPROVED', 1, '2025-09-14 10:00:00'),
(52, 10, 10, 'SELF_DECLARED',   3, 1.00, '大模型微调与评测脚本', 'APPROVED', 3, '2025-09-18 16:00:00'),
(53, 10, 28, 'MENTOR_ENDORSED', 4, 1.10, '参与多智能体文献检索课题', 'APPROVED', 3, '2025-09-25 16:00:00'),
(54, 11, 6,  'SYSTEM_AUTO',     4, 1.05, '数字集成电路实验 93分', 'APPROVED', 1, '2025-09-10 09:00:00'),
(55, 11, 14, 'SELF_DECLARED',   4, 1.05, '集创赛二等奖 RTL 模块开发', 'APPROVED', 4, '2025-09-19 10:00:00'),
(56, 11, 30, 'MENTOR_ENDORSED', 4, 1.10, '存内计算调度专利共同发明人', 'APPROVED', 4, '2025-09-26 10:00:00'),
(57, 12, 4,  'SYSTEM_AUTO',     4, 1.05, '数据库系统原理 93分', 'APPROVED', 1, '2025-09-10 09:00:00'),
(58, 12, 19, 'SELF_DECLARED',   4, 1.05, '系统能力大赛 DB 赛道二等奖', 'APPROVED', 6, '2025-09-20 11:00:00'),
(59, 12, 11, 'SELF_DECLARED',   4, 1.00, 'C++ 存储引擎与索引模块开发', 'APPROVED', 6, '2025-09-20 11:05:00'),
(60, 12, 17, 'SELF_DECLARED',   3, 1.00, '完成分布式共识 Raft 实验并开源测试集', 'PENDING', NULL, NULL);

-- 15. tag_review_log (historical review trail)
INSERT INTO `tag_review_log` (`student_tag_id`, `reviewer_user_id`, `decision`, `adjusted_proficiency`, `review_comment`, `reviewed_at`) VALUES
(2,  3, 'APPROVED', 5, '实测 CUDA/PyTorch 代码质量极高，予以 5 级精通认证。', '2025-07-12 14:20:00'),
(10, 4, 'APPROVED', 5, 'RISC-V RTL 代码结构规范、覆盖率达标，认证通过。', '2025-07-15 09:30:00'),
(16, 5, 'APPROVED', 5, '真机 ROS2 导航部署稳定，予以认证。', '2025-07-16 11:00:00'),
(24, 6, 'APPROVED', 5, 'MiniHTAP 工程完成度高，C++ 系统编程能力突出。', '2025-07-18 16:00:00'),
(32, 7, 'APPROVED', 5, '论文实验扎实，3DGS 方向高度匹配。', '2025-09-28 10:05:00'),
(38, 8, 'APPROVED', 5, '图神经网络与组合优化理论推导清晰，通过认证。', '2025-09-21 17:00:00');

-- 18. target_tag_req (Requirements for all 6 Mentors, 8 Projects, and 8 Competitions)
INSERT INTO `target_tag_req` (`target_type`, `target_id`, `tag_id`, `required_proficiency`, `importance_weight`, `is_mandatory`) VALUES
-- Mentors (1-6)
('MENTOR', 1, 27, 4, 2.00, 1), ('MENTOR', 1, 10, 4, 1.60, 1), ('MENTOR', 1, 12, 3, 1.50, 0), ('MENTOR', 1, 28, 3, 1.30, 0), ('MENTOR', 1, 5,  4, 1.20, 0),
('MENTOR', 2, 29, 4, 2.00, 1), ('MENTOR', 2, 14, 4, 1.80, 1), ('MENTOR', 2, 15, 3, 1.40, 0), ('MENTOR', 2, 2,  4, 1.30, 0), ('MENTOR', 2, 30, 3, 1.20, 0),
('MENTOR', 3, 31, 4, 2.00, 1), ('MENTOR', 3, 16, 4, 1.60, 1), ('MENTOR', 3, 20, 3, 1.40, 0), ('MENTOR', 3, 32, 3, 1.30, 0), ('MENTOR', 3, 10, 3, 1.20, 0),
('MENTOR', 4, 33, 4, 1.80, 1), ('MENTOR', 4, 17, 4, 1.60, 1), ('MENTOR', 4, 11, 4, 1.40, 0), ('MENTOR', 4, 18, 3, 1.30, 0), ('MENTOR', 4, 34, 3, 1.20, 0),
('MENTOR', 5, 35, 4, 2.00, 1), ('MENTOR', 5, 10, 4, 1.60, 1), ('MENTOR', 5, 12, 3, 1.40, 0), ('MENTOR', 5, 5,  4, 1.20, 0),
('MENTOR', 6, 36, 4, 2.00, 1), ('MENTOR', 6, 1,  4, 1.60, 1), ('MENTOR', 6, 8,  4, 1.50, 1), ('MENTOR', 6, 21, 4, 1.40, 0), ('MENTOR', 6, 10, 3, 1.10, 0),
-- Projects (1-8)
('PROJECT', 1, 27, 4, 2.00, 1), ('PROJECT', 1, 12, 4, 1.90, 1), ('PROJECT', 1, 10, 4, 1.50, 1), ('PROJECT', 1, 11, 3, 1.20, 0),
('PROJECT', 2, 28, 4, 2.00, 1), ('PROJECT', 2, 9,  4, 1.50, 1), ('PROJECT', 2, 10, 3, 1.40, 0), ('PROJECT', 2, 27, 3, 1.30, 0),
('PROJECT', 3, 29, 4, 2.00, 1), ('PROJECT', 3, 14, 4, 1.90, 1), ('PROJECT', 3, 15, 4, 1.50, 1), ('PROJECT', 3, 2,  4, 1.20, 0),
('PROJECT', 4, 30, 4, 2.00, 1), ('PROJECT', 4, 6,  4, 1.60, 1), ('PROJECT', 4, 14, 3, 1.50, 0), ('PROJECT', 4, 22, 3, 1.10, 0),
('PROJECT', 5, 31, 4, 2.00, 1), ('PROJECT', 5, 16, 4, 1.70, 1), ('PROJECT', 5, 20, 4, 1.60, 1), ('PROJECT', 5, 10, 3, 1.20, 0),
('PROJECT', 6, 33, 4, 2.00, 1), ('PROJECT', 6, 17, 4, 1.80, 1), ('PROJECT', 6, 11, 4, 1.50, 1), ('PROJECT', 6, 4,  4, 1.40, 0), ('PROJECT', 6, 19, 3, 1.20, 0),
('PROJECT', 7, 35, 4, 2.00, 1), ('PROJECT', 7, 10, 4, 1.60, 1), ('PROJECT', 7, 12, 3, 1.50, 0), ('PROJECT', 7, 5,  4, 1.20, 0),
('PROJECT', 8, 36, 4, 2.00, 1), ('PROJECT', 8, 8,  4, 1.70, 1), ('PROJECT', 8, 1,  4, 1.60, 1), ('PROJECT', 8, 10, 3, 1.20, 0),
-- Competitions (1-8)
('COMPETITION', 1, 21, 4, 2.00, 1), ('COMPETITION', 1, 1,  4, 1.80, 1), ('COMPETITION', 1, 11, 4, 1.40, 0), ('COMPETITION', 1, 8,  3, 1.20, 0),
('COMPETITION', 2, 22, 4, 1.90, 1), ('COMPETITION', 2, 14, 4, 1.80, 1), ('COMPETITION', 2, 15, 3, 1.50, 0), ('COMPETITION', 2, 6,  4, 1.30, 0),
('COMPETITION', 3, 23, 4, 1.90, 1), ('COMPETITION', 3, 16, 4, 1.70, 1), ('COMPETITION', 3, 7,  4, 1.50, 0), ('COMPETITION', 3, 32, 3, 1.30, 0),
('COMPETITION', 4, 24, 4, 2.00, 1), ('COMPETITION', 4, 12, 4, 1.80, 1), ('COMPETITION', 4, 11, 4, 1.40, 0), ('COMPETITION', 4, 27, 3, 1.30, 0),
('COMPETITION', 5, 25, 4, 2.00, 1), ('COMPETITION', 5, 18, 4, 1.80, 1), ('COMPETITION', 5, 34, 3, 1.50, 0), ('COMPETITION', 5, 3,  4, 1.20, 0),
('COMPETITION', 6, 28, 4, 1.90, 1), ('COMPETITION', 6, 27, 4, 1.80, 1), ('COMPETITION', 6, 10, 4, 1.50, 0), ('COMPETITION', 6, 9,  4, 1.20, 0),
('COMPETITION', 7, 26, 4, 1.80, 1), ('COMPETITION', 7, 8,  4, 1.80, 1), ('COMPETITION', 7, 1,  3, 1.30, 0), ('COMPETITION', 7, 5,  3, 1.20, 0),
('COMPETITION', 8, 3,  4, 1.80, 1), ('COMPETITION', 8, 4,  4, 1.80, 1), ('COMPETITION', 8, 11, 4, 1.60, 0), ('COMPETITION', 8, 17, 3, 1.40, 0);

-- 19. rec_scoring_rule (3 active rules, tunable in Admin UI)
INSERT INTO `rec_scoring_rule` (`rule_id`, `rule_code`, `target_type`, `rule_name`, `w_tag_match`, `w_academic_fit`, `w_research_comp`, `w_feedback_pref`, `is_active`, `updated_by`) VALUES
(1, 'RULE_MENTOR_V1', 'MENTOR',      '导师双向匹配综合评分模型 v1', 0.450, 0.250, 0.200, 0.100, 1, 1),
(2, 'RULE_PROJ_V1',   'PROJECT',     '科研课题精准推荐评分模型 v1', 0.500, 0.200, 0.200, 0.100, 1, 1),
(3, 'RULE_COMP_V1',   'COMPETITION', '学科竞赛适配度评分模型 v1',   0.450, 0.150, 0.300, 0.100, 1, 1);

-- 22. privacy_auth_policy (demonstrating fine-grained privacy controls!)
-- Note: stu_lin (student 1) hides GPA & Contact from ALL_MENTORS, but grants full access to mentor_chen (mentor 1)!
INSERT INTO `privacy_auth_policy` (`student_id`, `audience_type`, `specific_mentor_id`, `allow_gpa_grades`, `allow_skill_tags`, `allow_competition`, `allow_research`, `allow_contact`, `valid_from`, `valid_until`, `is_active`) VALUES
(1,  'ALL_MENTORS',     NULL, 0, 1, 1, 1, 0, '2025-09-01 00:00:00', '2027-09-01 00:00:00', 1),
(1,  'SPECIFIC_MENTOR', 1,    1, 1, 1, 1, 1, '2025-09-01 00:00:00', '2027-09-01 00:00:00', 1),
(1,  'PEERS',           NULL, 0, 1, 1, 0, 0, '2025-09-01 00:00:00', '2027-09-01 00:00:00', 1),
(2,  'ALL_MENTORS',     NULL, 1, 1, 1, 1, 0, '2025-09-01 00:00:00', '2027-09-01 00:00:00', 1),
(2,  'SPECIFIC_MENTOR', 2,    1, 1, 1, 1, 1, '2025-09-01 00:00:00', '2027-09-01 00:00:00', 1),
(3,  'MATCHED_MENTORS', NULL, 1, 1, 1, 1, 1, '2025-09-01 00:00:00', '2027-09-01 00:00:00', 1),
(3,  'ALL_MENTORS',     NULL, 0, 1, 1, 1, 0, '2025-09-01 00:00:00', '2027-09-01 00:00:00', 1),
(4,  'ALL_MENTORS',     NULL, 1, 1, 1, 1, 0, '2025-09-01 00:00:00', '2027-09-01 00:00:00', 1),
(5,  'ALL_MENTORS',     NULL, 1, 1, 1, 1, 1, '2025-09-01 00:00:00', '2027-09-01 00:00:00', 1),
(6,  'ALL_MENTORS',     NULL, 1, 1, 1, 1, 0, '2025-09-01 00:00:00', '2027-09-01 00:00:00', 1),
(7,  'ALL_MENTORS',     NULL, 1, 1, 1, 1, 0, '2025-09-01 00:00:00', '2027-09-01 00:00:00', 1),
(8,  'ALL_MENTORS',     NULL, 0, 1, 1, 1, 0, '2025-09-01 00:00:00', '2027-09-01 00:00:00', 1),
(9,  'ALL_MENTORS',     NULL, 0, 1, 1, 0, 0, '2025-09-01 00:00:00', '2027-09-01 00:00:00', 1),
(10, 'ALL_MENTORS',     NULL, 1, 1, 1, 1, 1, '2025-09-01 00:00:00', '2027-09-01 00:00:00', 1),
(11, 'ALL_MENTORS',     NULL, 1, 1, 1, 1, 0, '2025-09-01 00:00:00', '2027-09-01 00:00:00', 1),
(12, 'ALL_MENTORS',     NULL, 1, 1, 1, 1, 0, '2025-09-01 00:00:00', '2027-09-01 00:00:00', 1);

-- 16. Materialize initial physical wide table via stored procedure!
CALL `sp_refresh_student_profile_wide`(NULL);

-- 17. Seed historical longitudinal snapshots (Term 1 & Term 2) to enable multi-term radar delta charts!
INSERT INTO `student_profile_snapshot` (`student_id`, `term_id`, `snapshot_label`, `gpa`, `total_credits`, `competition_count`, `research_project_count`, `approved_tag_count`, `academic_radar_score`, `skill_radar_score`, `competition_radar_score`, `research_radar_score`, `overall_index_score`, `tags_snapshot_json`, `created_by`, `snapshot_time`) VALUES
(1, 1, '2024秋期末快照', 3.72, 8.0,  0, 0, 2, 86.90, 42.00, 18.00, 22.00, 45.67, JSON_ARRAY(JSON_OBJECT('tag_name','机器学习理论','category','COURSE','proficiency',4), JSON_OBJECT('tag_name','C++ 高性能编程','category','SKILL','proficiency',3)), 1, '2025-01-12 18:00:00'),
(1, 2, '2025春期末快照', 3.88, 15.0, 1, 1, 5, 93.30, 82.50, 67.80, 78.00, 81.68, JSON_ARRAY(JSON_OBJECT('tag_name','机器学习理论','category','COURSE','proficiency',5), JSON_OBJECT('tag_name','PyTorch 深度学习','category','SKILL','proficiency',5), JSON_OBJECT('tag_name','CUDA / Triton 算子','category','SKILL','proficiency',4), JSON_OBJECT('tag_name','超算并行优化竞赛','category','COMPETITION','proficiency',5), JSON_OBJECT('tag_name','大语言模型与推理加速','category','RESEARCH','proficiency',4)), 1, '2025-07-02 18:00:00'),
(2, 1, '2024秋期末快照', 3.75, 8.0,  0, 0, 2, 87.58, 45.00, 15.00, 20.00, 45.52, JSON_ARRAY(JSON_OBJECT('tag_name','计算机体系结构','category','COURSE','proficiency',4), JSON_OBJECT('tag_name','SystemVerilog / RTL','category','SKILL','proficiency',3)), 1, '2025-01-12 18:00:00'),
(2, 2, '2025春期末快照', 3.85, 15.5, 1, 1, 5, 92.83, 80.00, 66.50, 74.00, 79.65, JSON_ARRAY(JSON_OBJECT('tag_name','计算机体系结构','category','COURSE','proficiency',5), JSON_OBJECT('tag_name','SystemVerilog / RTL','category','SKILL','proficiency',5), JSON_OBJECT('tag_name','FPGA 原型验证','category','SKILL','proficiency',4), JSON_OBJECT('tag_name','集创赛芯片实战','category','COMPETITION','proficiency',5), JSON_OBJECT('tag_name','RISC-V 体系结构','category','RESEARCH','proficiency',4)), 1, '2025-07-02 18:00:00'),
(3, 1, '2024秋期末快照', 3.68, 8.0,  0, 0, 2, 86.00, 48.00, 20.00, 24.00, 47.80, JSON_ARRAY(JSON_OBJECT('tag_name','机器人学与控制','category','COURSE','proficiency',4), JSON_OBJECT('tag_name','ROS2 机器人框架','category','SKILL','proficiency',3)), 1, '2025-01-12 18:00:00'),
(3, 2, '2025春期末快照', 3.79, 14.5, 1, 1, 5, 91.08, 78.50, 65.20, 72.50, 78.11, JSON_ARRAY(JSON_OBJECT('tag_name','机器人学与控制','category','COURSE','proficiency',5), JSON_OBJECT('tag_name','ROS2 机器人框架','category','SKILL','proficiency',5), JSON_OBJECT('tag_name','MuJoCo / Isaac 仿真','category','SKILL','proficiency',4), JSON_OBJECT('tag_name','机器人对抗与电控','category','COMPETITION','proficiency',4), JSON_OBJECT('tag_name','具身智能与VLA控制','category','RESEARCH','proficiency',4)), 1, '2025-07-02 18:00:00'),
(4, 2, '2025春期末快照', 3.76, 15.0, 1, 1, 5, 90.60, 79.00, 66.50, 73.00, 78.48, JSON_ARRAY(JSON_OBJECT('tag_name','操作系统内核','category','COURSE','proficiency',5), JSON_OBJECT('tag_name','数据库系统内核','category','COURSE','proficiency',5), JSON_OBJECT('tag_name','C++ 高性能编程','category','SKILL','proficiency',5), JSON_OBJECT('tag_name','分布式存储与Raft','category','SKILL','proficiency',4)), 1, '2025-07-02 18:00:00'),
(6, 2, '2025春期末快照', 3.96, 13.0, 2, 1, 5, 94.30, 81.00, 92.00, 84.00, 87.94, JSON_ARRAY(JSON_OBJECT('tag_name','算法与数据结构','category','COURSE','proficiency',5), JSON_OBJECT('tag_name','ACM-ICPC 算法竞技','category','COMPETITION','proficiency',5), JSON_OBJECT('tag_name','图神经网络与组合优化','category','RESEARCH','proficiency',5)), 1, '2025-07-02 18:00:00');

-- Create current-term snapshot for all 12 students via stored procedure!
CALL `sp_create_profile_snapshot`(3, NULL, '2025秋期中快照', 1);

-- 20. Generate ranked explainable recommendations for all students & all 3 target types!
CALL `sp_compute_recommendations`(NULL, 'ALL');

-- 21. Seed realistic rec_feedback_log (triggers automatically update rec_result click_count/latest_action!)
INSERT INTO `rec_feedback_log` (`rec_id`, `student_id`, `target_type`, `target_id`, `action_type`, `rating_value`, `dwell_seconds`, `feedback_note`, `created_at`) VALUES
(NULL, 1, 'MENTOR',      1, 'IMPRESSION', NULL, NULL, NULL,                                  '2025-11-01 09:00:00'),
(NULL, 1, 'MENTOR',      1, 'CLICK',      NULL, 145,  '查看陈志强教授 FSLM 课题组主页',       '2025-11-01 09:01:00'),
(NULL, 1, 'MENTOR',      1, 'BOOKMARK',   NULL, 210,  '高度匹配 LLM 推理方向，加入首选清单',  '2025-11-01 09:04:00'),
(NULL, 1, 'MENTOR',      1, 'RATE',       5,    NULL, '推荐解释非常精准，算子技能完美契合',   '2025-11-01 09:05:00'),
(NULL, 1, 'PROJECT',     1, 'IMPRESSION', NULL, NULL, NULL,                                  '2025-11-01 09:10:00'),
(NULL, 1, 'PROJECT',     1, 'CLICK',      NULL, 180,  '阅读 KV-Cache 压缩课题详情',          '2025-11-01 09:11:00'),
(NULL, 1, 'PROJECT',     1, 'APPLY',      NULL, 320,  '已提交意向申请与简历链接',             '2025-11-01 09:16:00'),
(NULL, 1, 'COMPETITION', 4, 'IMPRESSION', NULL, NULL, NULL,                                  '2025-11-02 10:00:00'),
(NULL, 1, 'COMPETITION', 4, 'CLICK',      NULL, 95,   '查看 ASC 超算竞赛时间线',              '2025-11-02 10:01:00'),
(NULL, 1, 'COMPETITION', 6, 'IMPRESSION', NULL, NULL, NULL,                                  '2025-11-02 10:05:00'),
(NULL, 1, 'COMPETITION', 6, 'BOOKMARK',   NULL, 120,  '打算组队参加 IEEE LLM Agent 挑战赛',  '2025-11-02 10:07:00'),
(NULL, 2, 'MENTOR',      2, 'IMPRESSION', NULL, NULL, NULL,                                  '2025-11-02 14:00:00'),
(NULL, 2, 'MENTOR',      2, 'CLICK',      NULL, 130,  '查看王海涛教授芯片实验室',             '2025-11-02 14:02:00'),
(NULL, 2, 'MENTOR',      2, 'APPLY',      NULL, 240,  '申请加入 RVV 向量处理器组',            '2025-11-02 14:06:00'),
(NULL, 2, 'PROJECT',     3, 'IMPRESSION', NULL, NULL, NULL,                                  '2025-11-02 14:10:00'),
(NULL, 2, 'PROJECT',     3, 'CLICK',      NULL, 110,  '查看 RVV 1.0 FPGA 原型课题',           '2025-11-02 14:12:00'),
(NULL, 2, 'PROJECT',     3, 'RATE',       5,    NULL, '非常贴合我的 RTL 与 FPGA 背景',       '2025-11-02 14:15:00'),
(NULL, 3, 'MENTOR',      3, 'IMPRESSION', NULL, NULL, NULL,                                  '2025-11-03 10:00:00'),
(NULL, 3, 'MENTOR',      3, 'CLICK',      NULL, 160,  '查看赵晓琳副教授具身智能实验室',       '2025-11-03 10:02:00'),
(NULL, 3, 'PROJECT',     5, 'IMPRESSION', NULL, NULL, NULL,                                  '2025-11-03 10:10:00'),
(NULL, 3, 'PROJECT',     5, 'BOOKMARK',   NULL, 150,  '收藏 VLA 桌面操作课题',                '2025-11-03 10:12:00'),
(NULL, 4, 'PROJECT',     6, 'IMPRESSION', NULL, NULL, NULL,                                  '2025-11-04 15:00:00'),
(NULL, 4, 'PROJECT',     6, 'CLICK',      NULL, 200,  '浏览云原生 HTAP 课题',                 '2025-11-04 15:03:00'),
(NULL, 4, 'PROJECT',     6, 'APPLY',      NULL, 260,  '申请继续深化存储与优化器子课题',       '2025-11-04 15:08:00'),
(NULL, 5, 'MENTOR',      5, 'IMPRESSION', NULL, NULL, NULL,                                  '2025-11-05 11:00:00'),
(NULL, 5, 'MENTOR',      5, 'CLICK',      NULL, 135,  '查看周雨晴助理教授 3DVM 组',           '2025-11-05 11:02:00'),
(NULL, 5, 'PROJECT',     7, 'RATE',       5,    NULL, '4D-GS 课题与我的视觉背景高度一致',     '2025-11-05 11:05:00'),
(NULL, 6, 'COMPETITION', 1, 'IMPRESSION', NULL, NULL, NULL,                                  '2025-11-06 09:00:00'),
(NULL, 6, 'COMPETITION', 1, 'CLICK',      NULL, 90,   '确认 ICPC 新赛季报名节点',             '2025-11-06 09:02:00'),
(NULL, 6, 'PROJECT',     8, 'BOOKMARK',   NULL, 140,  '收藏 GNN 组合优化课题',                '2025-11-06 09:05:00'),
(NULL, 1, 'MENTOR',      2, 'IMPRESSION', NULL, NULL, NULL,                                  '2025-11-06 16:00:00'),
(NULL, 1, 'MENTOR',      2, 'DISMISS',    NULL, 18,   '方向偏硬件芯片，暂不考虑',             '2025-11-06 16:01:00');

-- Recompute recommendations once after initial feedback logs so feedback_pref_score reflects interactions!
CALL `sp_compute_recommendations`(NULL, 'ALL');

-- 23. Seed initial profile_access_log entries
INSERT INTO `profile_access_log` (`student_id`, `viewer_user_id`, `viewer_role`, `accessed_modules`, `denied_modules`, `policy_id`, `access_result`, `accessed_at`) VALUES
(1, 3, 'MENTOR', 'BASIC,GPA_GRADES,SKILL_TAGS,COMPETITION,RESEARCH,CONTACT', '',                   2, 'FULL_GRANTED',     '2025-11-05 14:20:00'),
(1, 4, 'MENTOR', 'BASIC,SKILL_TAGS,COMPETITION,RESEARCH',                    'GPA_GRADES,CONTACT', 1, 'PARTIAL_REDACTED', '2025-11-06 10:15:00'),
(2, 4, 'MENTOR', 'BASIC,GPA_GRADES,SKILL_TAGS,COMPETITION,RESEARCH,CONTACT', '',                   5, 'FULL_GRANTED',     '2025-11-06 11:30:00'),
(3, 5, 'MENTOR', 'BASIC,GPA_GRADES,SKILL_TAGS,COMPETITION,RESEARCH,CONTACT', '',                   6, 'FULL_GRANTED',     '2025-11-07 09:45:00'),
(1, 1, 'ADMIN',  'BASIC,GPA_GRADES,SKILL_TAGS,COMPETITION,RESEARCH,CONTACT', '',                NULL, 'FULL_GRANTED',     '2025-11-08 08:30:00');
