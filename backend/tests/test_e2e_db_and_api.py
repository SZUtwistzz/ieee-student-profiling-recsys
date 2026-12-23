from fastapi.testclient import TestClient
import pytest

from app.main import app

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
