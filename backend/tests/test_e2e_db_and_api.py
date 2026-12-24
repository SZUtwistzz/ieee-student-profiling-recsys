from fastapi.testclient import TestClient
import pytest

from app.db import call_proc, execute, fetch_all, fetch_one
from app.main import app
from app.routers import profile_router

client = TestClient(app)


def login_headers(username: str, password: str = "Ieee2026!") -> dict[str, str]:
    resp = client.post("/api/auth/login", json={"username": username, "password": password})
    assert resp.status_code == 200, resp.text
    token = resp.json()["access_token"]
    return {"Authorization": f"Bearer {token}"}


def test_health_and_db_observatory_objects_and_explain():
    health = client.get("/api/health")
    assert health.status_code == 200
    assert health.json()["status"] == "healthy"
    assert "8.0" in health.json()["database"]["mysql_version"]

    admin_hdr = login_headers("admin")
    obs = client.get("/api/observatory/summary", headers=admin_hdr)
    assert obs.status_code == 200, obs.text
    data = obs.json()

    # Exact required object counts
    assert data["counts"]["tables"] == 23
    assert data["counts"]["views"] == 4
    assert data["counts"]["secondary_indexes"] == 6
    assert data["counts"]["triggers"] == 4
    assert data["counts"]["procedures"] == 3
    assert data["counts"]["functions"] == 2

    # Verify EXPLAIN hits our non-PK/FK secondary indexes
    keys_hit = [plan["rows"][0]["key"] for plan in data["explain_plans"]]
    assert "idx_rec_student_type_score" in keys_hit
    assert "idx_feedback_analytics" in keys_hit
    assert "idx_profile_wide_rank" in keys_hit


def test_three_roles_rbac_enforcement():
    stu_hdr = login_headers("stu_lin")
    mentor_hdr = login_headers("mentor_wang")
    admin_hdr = login_headers("admin")

    # Student cannot access Admin observatory or review queue
    assert client.get("/api/observatory/summary", headers=stu_hdr).status_code == 403
    assert client.get("/api/tags/reviews/pending", headers=stu_hdr).status_code == 403

    # Mentor cannot access Admin observatory or mutate scoring rules
    assert client.get("/api/observatory/summary", headers=mentor_hdr).status_code == 403
    assert (
        client.put(
            "/api/recommendations/rules/2",
            headers=mentor_hdr,
            json={
                "rule_name": "Unauthorized",
                "w_tag_match": 0.25,
                "w_academic_fit": 0.25,
                "w_research_comp": 0.25,
                "w_feedback_pref": 0.25,
            },
        ).status_code
        == 403
    )

    # Admin can access observatory
    assert client.get("/api/observatory/summary", headers=admin_hdr).status_code == 200


def test_tag_declare_review_trigger_wide_refresh_and_snapshot_loop():
    stu_hdr = login_headers("stu_lin")
    admin_hdr = login_headers("admin")

    # 1. Student self-declares tag 19 (MySQL & Query Tuning)
    decl = client.post(
        "/api/tags/student",
        headers=stu_hdr,
        json={
            "tag_id": 19,
            "proficiency": 4,
            "evidence_text": "完成 IEEE 数据库大作业 23 实体建模与 EXPLAIN 索引优化",
            "evidence_url": "https://github.com/linzhixing-ai/ieee-db-lab04",
        },
    )
    assert decl.status_code == 200, decl.text
    st_tag = decl.json()["student_tag"]
    assert st_tag["review_status"] == "PENDING"
    st_tag_id = st_tag["student_tag_id"]

    # 2. Admin approves WITHOUT auto_refresh_wide to isolate & prove trigger trg_tag_review_after_insert
    rev = client.post(
        "/api/tags/reviews",
        headers=admin_hdr,
        json={
            "student_tag_id": st_tag_id,
            "decision": "APPROVED",
            "adjusted_proficiency": 5,
            "review_comment": "数据库建模规范、索引实测扎实，核定 5 级通过。",
            "auto_refresh_wide": False,
        },
    )
    assert rev.status_code == 200, rev.text
    rev_data = rev.json()
    assert rev_data["updated_tag"]["review_status"] == "APPROVED"
    assert rev_data["updated_tag"]["proficiency"] == 5
    # Trigger marked physical wide table dirty!
    assert rev_data["after_trigger_wide"]["is_dirty"] == 1
    old_version = rev_data["after_trigger_wide"]["version_no"]

    # 3. Call stored procedure sp_refresh_student_profile_wide via API
    ref = client.post("/api/profiles/refresh", headers=admin_hdr, json={"student_id": 1})
    assert ref.status_code == 200, ref.text
    assert ref.json()["result"]["is_dirty"] == 0
    assert ref.json()["result"]["version_no"] == old_version + 1

    # 4. Create a new profile snapshot via sp_create_profile_snapshot and verify multi-term list
    snap = client.post(
        "/api/profiles/snapshots",
        headers=stu_hdr,
        json={"term_id": 3, "snapshot_label": "2025秋期末验收快照"},
    )
    assert snap.status_code == 200, snap.text

    snaps = client.get("/api/profiles/snapshots/1", headers=stu_hdr)
    assert snaps.status_code == 200
    labels = [s["snapshot_label"] for s in snaps.json()["snapshots"]]
    assert "2024秋期末快照" in labels
    assert "2025春期末快照" in labels
    assert "2025秋期末验收快照" in labels


def test_dynamic_scoring_weights_and_feedback_trigger_loop():
    admin_hdr = login_headers("admin")
    stu_hdr = login_headers("stu_lin")

    before = client.get("/api/recommendations/my?target_type=PROJECT", headers=stu_hdr).json()["recommendations"]
    proj_map_before = {r["target_id"]: r["total_score"] for r in before}
    assert len(proj_map_before) >= 6

    # 1. Admin changes PROJECT scoring rule weights heavily toward academic_fit
    upd = client.put(
        "/api/recommendations/rules/2",
        headers=admin_hdr,
        json={
            "rule_name": "科研课题精准推荐评分模型 v2 (高学业权重测试)",
            "w_tag_match": 0.15,
            "w_academic_fit": 0.65,
            "w_research_comp": 0.10,
            "w_feedback_pref": 0.10,
            "recompute_after_save": True,
        },
    )
    assert upd.status_code == 200, upd.text
    after = client.get("/api/recommendations/my?target_type=PROJECT", headers=stu_hdr).json()["recommendations"]
    proj_map_after = {r["target_id"]: r["total_score"] for r in after}
    assert proj_map_after != proj_map_before

    # Restore balanced v1 weights
    restore = client.put(
        "/api/recommendations/rules/2",
        headers=admin_hdr,
        json={
            "rule_name": "科研课题精准推荐评分模型 v1",
            "w_tag_match": 0.50,
            "w_academic_fit": 0.20,
            "w_research_comp": 0.20,
            "w_feedback_pref": 0.10,
            "recompute_after_save": True,
        },
    )
    assert restore.status_code == 200

    # 2. Student clicks then dismisses a project recommendation -> verify trigger trg_rec_feedback_after_insert
    target_proj_id = 4
    click_resp = client.post(
        "/api/recommendations/feedback",
        headers=stu_hdr,
        json={
            "target_type": "PROJECT",
            "target_id": target_proj_id,
            "action_type": "CLICK",
            "dwell_seconds": 42,
            "feedback_note": "查看课题详情",
        },
    )
    assert click_resp.status_code == 200, click_resp.text
    assert click_resp.json()["updated_recommendation"]["click_count"] >= 1
    assert click_resp.json()["updated_recommendation"]["latest_action"] == "CLICK"

    dismiss_resp = client.post(
        "/api/recommendations/feedback",
        headers=stu_hdr,
        json={
            "target_type": "PROJECT",
            "target_id": target_proj_id,
            "action_type": "DISMISS",
            "feedback_note": "偏芯片硬件方向，暂不感兴趣",
        },
    )
    assert dismiss_resp.status_code == 200, dismiss_resp.text
    updated_rec = dismiss_resp.json()["updated_recommendation"]
    assert updated_rec["is_dismissed"] == 1
    assert updated_rec["latest_action"] == "DISMISS"


def test_privacy_redaction_realtime_update_trigger_and_access_audit():
    stu_hdr = login_headers("stu_lin")
    mentor_wang_hdr = login_headers("mentor_wang")  # Only covered by ALL_MENTORS (GPA & Contact hidden)
    mentor_chen_hdr = login_headers("mentor_chen")  # Covered by SPECIFIC_MENTOR (Full access)

    # 1. mentor_wang views stu_lin -> GPA & Contact redacted + audit logged
    wang_view = client.get("/api/profiles/students/1", headers=mentor_wang_hdr)
    assert wang_view.status_code == 200, wang_view.text
    wv = wang_view.json()
    assert wv["privacy"]["access_result"] == "PARTIAL_REDACTED"
    assert wv["wide_profile"]["gpa"] is None
    assert wv["grades"] == []
    assert wv["student"]["phone"] == "已由隐私策略脱敏"
    assert "GPA_GRADES" in wv["privacy"]["denied_modules"]

    # 2. mentor_chen views stu_lin -> FULL_GRANTED
    chen_view = client.get("/api/profiles/students/1", headers=mentor_chen_hdr)
    assert chen_view.status_code == 200
    cv = chen_view.json()
    assert cv["privacy"]["access_result"] == "FULL_GRANTED"
    assert cv["wide_profile"]["gpa"] >= 3.8
    assert len(cv["grades"]) >= 5

    # 3. Student inspects access audit logs and sees both mentor visits
    logs = client.get("/api/privacy/access-logs", headers=stu_hdr).json()["access_logs"]
    viewers = [l["viewer_username"] for l in logs[:5]]
    assert "mentor_wang" in viewers
    assert "mentor_chen" in viewers

    # 4. Student updates ALL_MENTORS policy to allow GPA -> mentor_wang immediately sees GPA!
    policies = client.get("/api/privacy/policies", headers=stu_hdr).json()["policies"]
    all_mentors_pol = next(p for p in policies if p["audience_type"] == "ALL_MENTORS")

    # First verify invalid date range is rejected by trigger trg_privacy_policy_before_update!
    bad_upd = client.put(
        f"/api/privacy/policies/{all_mentors_pol['policy_id']}",
        headers=stu_hdr,
        json={
            "audience_type": "ALL_MENTORS",
            "specific_mentor_id": None,
            "allow_gpa_grades": True,
            "allow_skill_tags": True,
            "allow_competition": True,
            "allow_research": True,
            "allow_contact": False,
            "valid_from": "2027-09-01 00:00:00",
            "valid_until": "2025-09-01 00:00:00",
            "is_active": True,
        },
    )
    assert bad_upd.status_code == 400

    # Valid update granting GPA to ALL_MENTORS
    good_upd = client.put(
        f"/api/privacy/policies/{all_mentors_pol['policy_id']}",
        headers=stu_hdr,
        json={
            "audience_type": "ALL_MENTORS",
            "specific_mentor_id": None,
            "allow_gpa_grades": True,
            "allow_skill_tags": True,
            "allow_competition": True,
            "allow_research": True,
            "allow_contact": False,
            "valid_from": "2025-09-01 00:00:00",
            "valid_until": "2027-09-01 00:00:00",
            "is_active": True,
        },
    )
    assert good_upd.status_code == 200, good_upd.text

    wang_view_after = client.get("/api/profiles/students/1", headers=mentor_wang_hdr).json()
    assert wang_view_after["wide_profile"]["gpa"] is not None
    assert len(wang_view_after["grades"]) >= 5
    # Contact is still redacted
    assert wang_view_after["student"]["phone"] == "已由隐私策略脱敏"

    # Restore ALL_MENTORS allow_gpa_grades back to False for clean demo state
    client.put(
        f"/api/privacy/policies/{all_mentors_pol['policy_id']}",
        headers=stu_hdr,
        json={
            "audience_type": "ALL_MENTORS",
            "specific_mentor_id": None,
            "allow_gpa_grades": False,
            "allow_skill_tags": True,
            "allow_competition": True,
            "allow_research": True,
            "allow_contact": False,
            "valid_from": "2025-09-01 00:00:00",
            "valid_until": "2027-09-01 00:00:00",
            "is_active": True,
        },
    )


def test_mentor_publish_project_recomputes_recommendations():
    mentor_hdr = login_headers("mentor_chen")
    stu_hdr = login_headers("stu_lin")

    create_resp = client.post(
        "/api/mentor/projects",
        headers=mentor_hdr,
        json={
            "project_code": "RP-2026-E2E",
            "title": "端到端自动测试课题：高效多模态推理引擎",
            "project_type": "KEY_LAB",
            "difficulty_level": 4,
            "min_gpa_req": 3.50,
            "max_students": 3,
            "summary": "验证导师发布新课题与标签需求后，存储过程自动刷新全班推荐打分。",
            "tag_requirements": [
                {"tag_id": 27, "required_proficiency": 4, "importance_weight": 2.0, "is_mandatory": True},
                {"tag_id": 12, "required_proficiency": 4, "importance_weight": 1.8, "is_mandatory": False},
            ],
        },
    )
    assert create_resp.status_code == 200, create_resp.text
    new_pid = create_resp.json()["project"]["project_id"]

    recs = client.get("/api/recommendations/my?target_type=PROJECT", headers=stu_hdr).json()["recommendations"]
    matching = [r for r in recs if r["target_id"] == new_pid]
    assert len(matching) == 1
    assert matching[0]["tag_match_score"] == 100.0
    assert matching[0]["total_score"] >= 80.0


# Every wide-table field a viewer must not see when the module is denied.
WIDE_FIELDS_BY_MODULE = {
    "GPA_GRADES": ["gpa", "total_credits", "course_count", "academic_radar_score"],
    "SKILL_TAGS": ["approved_tag_count", "pending_tag_count", "skill_radar_score", "approved_tags_json"],
    "COMPETITION": ["competition_count", "competition_award_score", "competition_radar_score"],
    "RESEARCH": ["research_project_count", "research_output_count", "research_score", "research_radar_score"],
}
LIST_FLAG_BY_MODULE = {
    "GPA_GRADES": "can_view_gpa",
    "SKILL_TAGS": "can_view_tags",
    "COMPETITION": "can_view_comp",
    "RESEARCH": "can_view_research",
}


def assert_wide_redaction(wide: dict, denied: set[str]):
    for module, fields in WIDE_FIELDS_BY_MODULE.items():
        for field in fields:
            if module in denied:
                assert wide[field] in (None, []), f"{wide['full_name']}: {field} leaks {module}"
            else:
                assert wide[field] is not None, f"{wide['full_name']}: {field} should stay visible"
    # The composite index is a weighted sum of the four modules, so one denied module hides it too.
    if denied:
        assert wide["overall_index_score"] is None, f"{wide['full_name']}: overall_index_score leaks {denied}"
    else:
        assert wide["overall_index_score"] is not None


def test_mentor_list_and_detail_hide_same_fields_and_composite_score():
    wang_hdr = login_headers("mentor_wang")
    rows = client.get("/api/profiles/students", headers=wang_hdr).json()["students"]
    denied_by_student = {
        row["student_id"]: {m for m, flag in LIST_FLAG_BY_MODULE.items() if not row[flag]} for row in rows
    }
    # Seed policies: these four hide GPA from mentor_wang, student 9 also hides research.
    assert {sid: d for sid, d in denied_by_student.items() if d} == {
        1: {"GPA_GRADES"},
        3: {"GPA_GRADES"},
        8: {"GPA_GRADES"},
        9: {"GPA_GRADES", "RESEARCH"},
    }

    for row in rows:
        denied = denied_by_student[row["student_id"]]
        assert_wide_redaction(row, denied)
        detail = client.get(f"/api/profiles/students/{row['student_id']}", headers=wang_hdr).json()
        assert set(detail["privacy"]["denied_modules"]) - {"CONTACT"} == denied
        assert_wide_redaction(detail["wide_profile"], denied)


@pytest.mark.parametrize("denied_module", list(WIDE_FIELDS_BY_MODULE))
def test_denying_any_single_scoring_module_hides_composite_score(denied_module: str):
    stu_hdr = login_headers("stu_lin")
    wang_hdr = login_headers("mentor_wang")
    policies = client.get("/api/privacy/policies", headers=stu_hdr).json()["policies"]
    policy_id = next(p["policy_id"] for p in policies if p["audience_type"] == "ALL_MENTORS")

    def set_denied(module: str):
        resp = client.put(
            f"/api/privacy/policies/{policy_id}",
            headers=stu_hdr,
            json={
                "audience_type": "ALL_MENTORS",
                "specific_mentor_id": None,
                "allow_gpa_grades": module != "GPA_GRADES",
                "allow_skill_tags": module != "SKILL_TAGS",
                "allow_competition": module != "COMPETITION",
                "allow_research": module != "RESEARCH",
                "allow_contact": False,
                "valid_from": "2025-09-01 00:00:00",
                "valid_until": "2027-09-01 00:00:00",
                "is_active": True,
            },
        )
        assert resp.status_code == 200, resp.text

    set_denied(denied_module)
    try:
        rows = client.get("/api/profiles/students", headers=wang_hdr).json()["students"]
        assert_wide_redaction(next(r for r in rows if r["student_id"] == 1), {denied_module})
        detail = client.get("/api/profiles/students/1", headers=wang_hdr).json()
        assert_wide_redaction(detail["wide_profile"], {denied_module})
    finally:
        set_denied("GPA_GRADES")  # seed state


def test_student_list_order_does_not_reveal_ranking_to_mentors():
    mentor_rows = client.get("/api/profiles/students", headers=login_headers("mentor_wang")).json()["students"]
    student_nos = [r["student_no"] for r in mentor_rows]
    assert student_nos == sorted(student_nos)

    admin_rows = client.get("/api/profiles/students", headers=login_headers("admin")).json()["students"]
    rank_keys = [(r["overall_index_score"], r["gpa"]) for r in admin_rows]
    assert rank_keys == sorted(rank_keys, reverse=True)


def test_authorized_viewers_still_get_full_profile():
    for username in ("mentor_chen", "admin", "stu_lin"):
        detail = client.get("/api/profiles/students/1", headers=login_headers(username)).json()
        assert detail["privacy"]["denied_modules"] == []
        assert_wide_redaction(detail["wide_profile"], set())

    for username in ("mentor_chen", "admin"):
        rows = client.get("/api/profiles/students", headers=login_headers(username)).json()["students"]
        assert_wide_redaction(next(r for r in rows if r["student_id"] == 1), set())

    own = client.get("/api/profiles/me", headers=login_headers("stu_lin")).json()
    assert_wide_redaction(own["wide_profile"], set())


# Both endpoints hand student_tag.evidence_text to mentors.
EVIDENCE_PATHS = ["/api/profiles/students/{}", "/api/tags/student/{}"]


def tags_by_id(username: str, path: str) -> dict[int, dict]:
    resp = client.get(path, headers=login_headers(username))
    assert resp.status_code == 200, resp.text
    return {t["student_tag_id"]: t for t in resp.json()["tags"]}


@pytest.mark.parametrize("path", EVIDENCE_PATHS)
def test_mentor_without_grade_access_sees_no_course_score_in_tag_evidence(path: str):
    # Seed students who hide grades from mentor_wang: (evidence quoting a course score, evidence quoting an award)
    seed_evidence = {
        1: ("机器学习与统计学习理论 97.5分", "ASC 世界超算竞赛一等奖队长"),
        3: ("机器人运动学与SLAM实践 96分", "RoboMaster 全国一等奖核心成员"),
        8: ("机器人运动学与SLAM 93.5分", "RoboMaster 二等奖"),
        9: ("操作系统内核 92分", "CISCN 全国一等奖"),
    }
    for student_id, (score, award) in seed_evidence.items():
        full = tags_by_id("admin", path.format(student_id))
        assert {score, award} <= {t["evidence_text"] for t in full.values()}

        # Only the score text is blanked: tag name, proficiency, review status and all other evidence stay.
        expected = {i: {**t, "evidence_text": None} if t["evidence_text"] == score else t for i, t in full.items()}
        assert tags_by_id("mentor_wang", path.format(student_id)) == expected


def test_authorized_viewers_still_read_every_tag_evidence():
    rows = fetch_all("SELECT student_tag_id, evidence_text FROM student_tag WHERE student_id = 1")
    stored = {r["student_tag_id"]: r["evidence_text"] for r in rows}
    assert "机器学习与统计学习理论 97.5分" in stored.values()

    views = [(user, path.format(1)) for user in ("mentor_chen", "admin", "stu_lin") for path in EVIDENCE_PATHS]
    for username, path in [*views, ("stu_lin", "/api/profiles/me")]:
        seen = {i: t["evidence_text"] for i, t in tags_by_id(username, path).items()}
        assert seen == stored, f"{username} {path}"


def test_score_rule_catches_free_text_but_not_other_words_starting_with_fen():
    hidden = ["数据库系统原理 95 分，年级第一", "操作系统内核期末92分以上"]
    kept = ["完成 MIT 6.824 分布式系统全部实验", "CIFAR-10 分类模型复现", "用 MySQL 8.0 分析执行计划", "附 5 分钟演示视频", None]
    tags = [{"evidence_text": text} for text in hidden + kept]
    profile_router.redact_score_evidence(tags)
    assert [t["evidence_text"] for t in tags] == [None] * len(hidden) + kept


# Seed students who hide grades from mentor_wang.
GRADES_HIDDEN_FROM_WANG = (1, 3, 8, 9)


def recompute_everything():
    call_proc("sp_refresh_student_profile_wide", (None,))
    call_proc("sp_compute_recommendations", (None, "ALL"))


def recommendations(username: str, student_id: int) -> list[dict]:
    resp = client.get(f"/api/recommendations/student/{student_id}", headers=login_headers(username))
    assert resp.status_code == 200, resp.text
    return resp.json()["recommendations"]


def candidates(username: str) -> list[dict]:
    resp = client.get("/api/mentor/overview", headers=login_headers(username))
    assert resp.status_code == 200, resp.text
    return resp.json()["matched_candidates"]


def test_snapshots_hide_grades_from_mentors_without_access():
    path = "/api/profiles/snapshots/1"
    full = client.get(path, headers=login_headers("admin")).json()
    stored = fetch_all("SELECT snapshot_id, gpa FROM student_profile_snapshot WHERE student_id = 1")
    assert {s["snapshot_id"]: s["gpa"] for s in full["snapshots"]} == {r["snapshot_id"]: r["gpa"] for r in stored}

    blank = dict.fromkeys(["gpa", "total_credits", "academic_radar_score", "overall_index_score"])
    seen = client.get(path, headers=login_headers("mentor_wang")).json()
    assert seen == {"snapshots": [{**s, **blank} for s in full["snapshots"]], "redacted": True}

    assert full["redacted"] is False
    for username in ("mentor_chen", "stu_lin"):
        assert client.get(path, headers=login_headers(username)).json() == full


def settled(answer):
    """The answer without what any recompute may change: generated_at, and the order MySQL lists the tags in."""
    if isinstance(answer, dict):
        return {
            key: sorted(map(str, value)) if key == "tags" or key.endswith("_json") else settled(value)
            for key, value in answer.items()
            if key != "generated_at"
        }
    return [settled(item) for item in answer] if isinstance(answer, list) else answer


def test_rewriting_hidden_grades_changes_nothing_a_mentor_sees():
    """Scores, ranks and list order are all computed from the GPA, so any of them could give it away."""
    wang_hdr = login_headers("mentor_wang")
    per_student = ["/api/profiles/students/{}", "/api/tags/student/{}", "/api/recommendations/student/{}"]
    paths = ["/api/profiles/students", "/api/mentor/overview"]
    paths += [path.format(student_id) for path in per_student for student_id in GRADES_HIDDEN_FROM_WANG]

    def answers() -> dict:
        return {path: settled(client.get(path, headers=wang_hdr).json()) for path in paths}

    recompute_everything()
    before = answers()
    real_fit = [r["academic_fit_score"] for r in recommendations("admin", 3)]
    try:
        # Turn the best of these students into the worst. Only the wide table is touched, so a refresh restores it.
        execute(
            """
            UPDATE student_profile_wide
            SET gpa = 7 - gpa, total_credits = total_credits + 1, course_count = course_count + 1,
                academic_radar_score = 100 - academic_radar_score, overall_index_score = 100 - overall_index_score
            WHERE student_id IN %s
            """,
            (GRADES_HIDDEN_FROM_WANG,),
        )
        call_proc("sp_compute_recommendations", (None, "ALL"))
        assert [r["academic_fit_score"] for r in recommendations("admin", 3)] != real_fit
        after = answers()
    finally:
        recompute_everything()
    assert [path for path in paths if after[path] != before[path]] == []


def test_mentors_without_grade_access_get_the_total_of_a_student_at_the_threshold():
    seen = recommendations("mentor_wang", 3)
    totals = {(r["target_type"], r["target_id"]): r["total_score"] for r in seen}
    for rec in seen:
        assert rec["academic_fit_score"] is None and rec["explanation_text"] is None
    for target_type in ("MENTOR", "PROJECT", "COMPETITION"):
        group = [r for r in seen if r["target_type"] == target_type]
        assert group == sorted(group, key=lambda r: (r["is_dismissed"], -r["total_score"], r["target_id"]))
        assert [r["rank_no"] for r in group] == list(range(1, len(group) + 1))

    rows = candidates("mentor_wang")
    assert [r["total_score"] for r in rows] == sorted((r["total_score"] for r in rows), reverse=True)
    hidden = next(r for r in rows if r["student_id"] == 3)
    assert (hidden["academic_fit_score"], hidden["total_score"]) == (None, totals["MENTOR", 2])

    # Let the stored procedure score a GPA that exactly meets each threshold: its totals must be the same.
    try:
        for gpa in {r["target_min_gpa"] for r in seen}:
            execute("UPDATE student_profile_wide SET gpa = %s WHERE student_id = 3", (gpa,))
            call_proc("sp_compute_recommendations", (3, "ALL"))
            for rec in recommendations("admin", 3):
                if rec["target_min_gpa"] == gpa:
                    expected = pytest.approx(rec["total_score"], abs=0.011)
                    assert totals[rec["target_type"], rec["target_id"]] == expected, rec["target_name"]
    finally:
        recompute_everything()


def test_authorized_viewers_still_get_real_recommendation_scores():
    stored = fetch_all(
        """
        SELECT * FROM v_rec_explainable_detail WHERE student_id = 1
        ORDER BY target_type ASC, is_dismissed ASC, rank_no ASC
        """
    )
    assert recommendations("mentor_chen", 1) == recommendations("admin", 1) == stored
    own = client.get("/api/recommendations/my", headers=login_headers("stu_lin")).json()
    assert own["recommendations"] == stored

    for username, mentor_id in (("mentor_chen", 1), ("mentor_wang", 2)):
        real = {
            r["student_id"]: (r["academic_fit_score"], r["total_score"])
            for r in fetch_all("SELECT * FROM rec_result WHERE target_type = 'MENTOR' AND target_id = %s", (mentor_id,))
        }
        opened = [r for r in candidates(username) if r["can_view_gpa"]]
        assert opened
        for row in opened:
            assert (row["academic_fit_score"], row["total_score"]) == real[row["student_id"]]


def test_review_receipt_hides_composite_index_from_mentors_without_grade_access():
    tag = fetch_one("SELECT * FROM student_tag WHERE student_id = 1 AND review_status = 'PENDING' LIMIT 1")
    review_log_ids = []
    try:
        # Sending a tag back keeps it in the queue, so each viewer can review the same one.
        for username, sees_index in (("mentor_wang", False), ("mentor_chen", True), ("admin", True)):
            resp = client.post(
                "/api/tags/reviews",
                headers=login_headers(username),
                json={
                    "student_tag_id": tag["student_tag_id"],
                    "decision": "REVISION_REQUIRED",
                    "review_comment": "请补充评测报告链接",
                },
            )
            assert resp.status_code == 200, resp.text
            review_log_ids.append(resp.json()["review_log_id"])
            receipt = resp.json()["refreshed_wide"]
            assert (receipt["overall_index_score"] is not None) == sees_index, username
            assert receipt["approved_tag_count"] > 0
    finally:  # seed state
        execute("DELETE FROM tag_review_log WHERE review_log_id IN %s", (review_log_ids or [0],))
        execute(
            """
            UPDATE student_tag SET review_status = 'PENDING', reviewed_by = %(reviewed_by)s, reviewed_at = %(reviewed_at)s
            WHERE student_tag_id = %(student_tag_id)s
            """,
            tag,
        )
        recompute_everything()


def test_reviewed_tags_cannot_be_sent_back_into_the_queue():
    """The queue shows its evidence to every mentor, so an approved course tag there would reveal the score."""
    path = "/api/tags/student/{}"
    tag = next(t for t in tags_by_id("admin", path.format(1)).values() if "97.5分" in (t["evidence_text"] or ""))
    assert tag["review_status"] == "APPROVED"

    wang_hdr = login_headers("mentor_wang")
    resp = client.post(
        "/api/tags/reviews",
        headers=wang_hdr,
        json={"student_tag_id": tag["student_tag_id"], "decision": "REVISION_REQUIRED", "review_comment": "请补充佐证"},
    )
    assert resp.status_code == 409
    assert "97.5" not in resp.text
    queue = client.get("/api/tags/reviews/pending", headers=wang_hdr).json()["pending"]
    assert tag["student_tag_id"] not in [t["student_tag_id"] for t in queue]
    assert tags_by_id("admin", path.format(1))[tag["student_tag_id"]] == tag
