import re
import time
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query

from app.auth import get_current_user, require_roles
from app.db import call_proc, execute, fetch_all, fetch_one
from app.schemas import CreateSnapshotRequest, RefreshWideRequest

router = APIRouter(prefix="/api/profiles", tags=["Student Profiles & Snapshots"])

# student_profile_wide columns hidden when the viewer lacks access to each scoring module
WIDE_FIELDS_BY_MODULE = {
    "GPA_GRADES": ("gpa", "total_credits", "course_count", "academic_radar_score"),
    "SKILL_TAGS": ("approved_tag_count", "pending_tag_count", "skill_radar_score", "approved_tags_json"),
    "COMPETITION": ("competition_count", "competition_award_score", "competition_radar_score"),
    "RESEARCH": ("research_project_count", "research_output_count", "research_score", "research_radar_score"),
}


def _redact_wide_profile(wide: dict[str, Any], perms: dict[str, bool]) -> None:
    """Blank, in place, every wide-table field the viewer is not authorized to see."""
    for module, fields in WIDE_FIELDS_BY_MODULE.items():
        if perms[module]:
            continue
        for field in fields:
            wide[field] = [] if field == "approved_tags_json" else None
        # overall_index_score is a fixed weighted sum of the four module scores, so a
        # single hidden module could be solved for from the three visible ones.
        wide["overall_index_score"] = None


# Auto-generated course tags quote the grade they came from ("机器学习 94分"), so that text is
# GPA_GRADES data too; the lookahead spares words like 分布, 分类, 分割, 分析 and 分钟.
COURSE_SCORE = re.compile(r"\d\s*分(?![布类割析钟])")


def redact_score_evidence(tags: list[dict[str, Any]]) -> None:
    """Blank, in place, tag evidence quoting a course score, for viewers without GPA_GRADES access."""
    for tag in tags:
        if COURSE_SCORE.search(tag["evidence_text"] or ""):
            tag["evidence_text"] = None


def _load_authorized_profile(student_id: int, viewer: dict[str, Any], record_audit: bool = True) -> dict[str, Any]:
    student = fetch_one(
        """
        SELECT s.*, u.email, u.username
        FROM student s
        JOIN sys_user u ON u.user_id = s.user_id
        WHERE s.student_id = %s
        """,
        (student_id,),
    )
    if not student:
        raise HTTPException(status_code=404, detail="学生不存在")

    wide = fetch_one("SELECT * FROM student_profile_wide WHERE student_id = %s", (student_id,))
    realtime = fetch_one("SELECT * FROM v_student_profile_realtime WHERE student_id = %s", (student_id,))

    # Database-level privacy authorization check via stored function fn_check_privacy_access
    perm_row = fetch_one(
        """
        SELECT
          fn_check_privacy_access(%s, %s, 'GPA_GRADES')  AS allow_gpa_grades,
          fn_check_privacy_access(%s, %s, 'SKILL_TAGS')  AS allow_skill_tags,
          fn_check_privacy_access(%s, %s, 'COMPETITION') AS allow_competition,
          fn_check_privacy_access(%s, %s, 'RESEARCH')    AS allow_research,
          fn_check_privacy_access(%s, %s, 'CONTACT')     AS allow_contact
        """,
        (
            student_id, viewer["user_id"],
            student_id, viewer["user_id"],
            student_id, viewer["user_id"],
            student_id, viewer["user_id"],
            student_id, viewer["user_id"],
        ),
    ) or {}

    perms = {
        "GPA_GRADES": bool(perm_row.get("allow_gpa_grades", 0)),
        "SKILL_TAGS": bool(perm_row.get("allow_skill_tags", 0)),
        "COMPETITION": bool(perm_row.get("allow_competition", 0)),
        "RESEARCH": bool(perm_row.get("allow_research", 0)),
        "CONTACT": bool(perm_row.get("allow_contact", 0)),
    }

    accessed_modules = ["BASIC"] + [m for m, ok in perms.items() if ok]
    denied_modules = [m for m, ok in perms.items() if not ok]
    if not denied_modules:
        access_result = "FULL_GRANTED"
    elif len(denied_modules) == len(perms):
        access_result = "DENIED"
    else:
        access_result = "PARTIAL_REDACTED"

    # Find matching policy_id if viewer is MENTOR/peer
    matched_policy_id = None
    if viewer["role"] == "MENTOR" and viewer.get("mentor_id"):
        pol = fetch_one(
            """
            SELECT policy_id
            FROM privacy_auth_policy
            WHERE student_id = %s AND is_active = 1
              AND valid_from <= NOW() AND valid_until >= NOW()
              AND (
                (audience_type = 'SPECIFIC_MENTOR' AND specific_mentor_id = %s)
                OR audience_type IN ('MATCHED_MENTORS', 'ALL_MENTORS')
              )
            ORDER BY FIELD(audience_type, 'SPECIFIC_MENTOR', 'MATCHED_MENTORS', 'ALL_MENTORS'), updated_at DESC
            LIMIT 1
            """,
            (student_id, viewer["mentor_id"]),
        )
        matched_policy_id = pol["policy_id"] if pol else None

    if record_audit and viewer["user_id"] != student["user_id"]:
        execute(
            """
            INSERT INTO profile_access_log
              (student_id, viewer_user_id, viewer_role, accessed_modules, denied_modules, policy_id, access_result)
            VALUES (%s, %s, %s, %s, %s, %s, %s)
            """,
            (
                student_id,
                viewer["user_id"],
                viewer["role"],
                ",".join(accessed_modules),
                ",".join(denied_modules),
                matched_policy_id,
                access_result,
            ),
        )

    # Apply field-level redaction according to DB function results
    if not perms["CONTACT"]:
        student["phone"] = "已由隐私策略脱敏"
        student["email"] = "已由隐私策略脱敏"

    if wide:
        _redact_wide_profile(wide, perms)

    grades = (
        fetch_all(
            """
            SELECT scg.grade_id, t.term_code, t.term_name, c.course_code, c.course_name,
                   c.course_type, c.credits, c.domain_area, scg.numeric_score, scg.grade_point
            FROM student_course_grade scg
            JOIN course c ON c.course_id = scg.course_id
            JOIN term t   ON t.term_id = scg.term_id
            WHERE scg.student_id = %s
            ORDER BY t.start_date DESC, scg.numeric_score DESC
            """,
            (student_id,),
        )
        if perms["GPA_GRADES"]
        else []
    )

    competitions = (
        fetch_all(
            """
            SELECT scr.comp_rec_id, co.comp_code, co.comp_name, co.comp_level,
                   scr.role_in_team, scr.award_tier, scr.award_score, scr.award_date, scr.certificate_no
            FROM student_competition_record scr
            JOIN competition co ON co.competition_id = scr.competition_id
            WHERE scr.student_id = %s
            ORDER BY scr.award_date DESC
            """,
            (student_id,),
        )
        if perms["COMPETITION"]
        else []
    )

    research = (
        fetch_all(
            """
            SELECT srr.res_rec_id, rp.project_code, rp.title AS project_title, tm.full_name AS mentor_name,
                   srr.contribution_role, srr.output_type, srr.output_title, srr.research_score, srr.joined_at
            FROM student_research_record srr
            JOIN research_project rp ON rp.project_id = srr.project_id
            JOIN teacher_mentor tm   ON tm.mentor_id = rp.mentor_id
            WHERE srr.student_id = %s
            ORDER BY srr.joined_at DESC
            """,
            (student_id,),
        )
        if perms["RESEARCH"]
        else []
    )

    tags = (
        fetch_all(
            """
            SELECT st.student_tag_id, st.tag_id, tg.tag_code, tg.tag_name,
                   tc.category_code, tc.category_name, st.source_type, st.proficiency,
                   st.evidence_text, st.evidence_url, st.review_status, st.reviewed_at
            FROM student_tag st
            JOIN tag tg          ON tg.tag_id = st.tag_id
            JOIN tag_category tc ON tc.category_id = tg.category_id
            WHERE st.student_id = %s
            ORDER BY FIELD(st.review_status, 'APPROVED', 'PENDING', 'REVISION_REQUIRED', 'REJECTED'), tc.category_id, st.proficiency DESC
            """,
            (student_id,),
        )
        if perms["SKILL_TAGS"]
        else []
    )
    if not perms["GPA_GRADES"]:
        redact_score_evidence(tags)

    return {
        "student": student,
        "wide_profile": wide,
        "realtime_view": realtime if (viewer["role"] == "ADMIN" or viewer["user_id"] == student["user_id"]) else None,
        "privacy": {
            "permissions": perms,
            "accessed_modules": accessed_modules,
            "denied_modules": denied_modules,
            "access_result": access_result,
            "matched_policy_id": matched_policy_id,
        },
        "grades": grades,
        "competitions": competitions,
        "research": research,
        "tags": tags,
    }


@router.get("/terms")
def list_terms(_: dict = Depends(get_current_user)):
    return {"terms": fetch_all("SELECT * FROM term ORDER BY start_date ASC")}


@router.get("/me")
def my_profile(user: dict = Depends(require_roles("STUDENT"))):
    return _load_authorized_profile(int(user["student_id"]), user, record_audit=False)


@router.get("/students")
def list_students(
    major_track: str | None = Query(default=None),
    min_gpa: float | None = Query(default=None, ge=0.0, le=4.5),
    user: dict = Depends(require_roles("ADMIN", "MENTOR")),
):
    conditions = ["1=1"]
    params: list[Any] = []
    if major_track:
        conditions.append("w.major_track = %s")
        params.append(major_track)
    if min_gpa is not None and user["role"] == "ADMIN":
        conditions.append("w.gpa >= %s")
        params.append(min_gpa)

    # Mentors get a neutral order: sorting by score would reveal the ranking of redacted students
    order_by = "w.student_no ASC" if user["role"] == "MENTOR" else "w.overall_index_score DESC, w.gpa DESC"

    rows = fetch_all(
        f"""
        SELECT
          w.*,
          fn_check_privacy_access(w.student_id, %s, 'GPA_GRADES')  AS can_view_gpa,
          fn_check_privacy_access(w.student_id, %s, 'SKILL_TAGS')  AS can_view_tags,
          fn_check_privacy_access(w.student_id, %s, 'COMPETITION') AS can_view_comp,
          fn_check_privacy_access(w.student_id, %s, 'RESEARCH')    AS can_view_research
        FROM student_profile_wide w
        WHERE {" AND ".join(conditions)}
        ORDER BY {order_by}
        """,
        tuple([user["user_id"]] * 4 + params),
    )

    for row in rows:
        _redact_wide_profile(
            row,
            {
                "GPA_GRADES": bool(row["can_view_gpa"]),
                "SKILL_TAGS": bool(row["can_view_tags"]),
                "COMPETITION": bool(row["can_view_comp"]),
                "RESEARCH": bool(row["can_view_research"]),
            },
        )

    return {"students": rows}


@router.get("/students/{student_id}")
def get_student_profile(student_id: int, user: dict = Depends(get_current_user)):
    return _load_authorized_profile(student_id, user, record_audit=True)


@router.post("/refresh")
def refresh_wide_table(
    body: RefreshWideRequest,
    user: dict = Depends(require_roles("ADMIN", "STUDENT")),
):
    target_student_id = int(user["student_id"]) if user["role"] == "STUDENT" else body.student_id
    t0 = time.perf_counter()
    call_proc("sp_refresh_student_profile_wide", (target_student_id,))
    elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)

    if target_student_id:
        wide = fetch_one("SELECT student_id, version_no, is_dirty, overall_index_score, last_refreshed_at FROM student_profile_wide WHERE student_id = %s", (target_student_id,))
    else:
        wide = fetch_one("SELECT COUNT(*) AS refreshed_count, MAX(version_no) AS max_version, MAX(last_refreshed_at) AS last_refreshed_at FROM student_profile_wide")
    return {"status": "ok", "procedure": "sp_refresh_student_profile_wide", "elapsed_ms": elapsed_ms, "result": wide}


@router.get("/snapshots/{student_id}")
def get_student_snapshots(student_id: int, user: dict = Depends(get_current_user)):
    if user["role"] == "STUDENT" and int(user["student_id"]) != student_id:
        raise HTTPException(status_code=403, detail="只能查看本人的画像快照")
    if user["role"] == "MENTOR":
        allowed = fetch_one("SELECT fn_check_privacy_access(%s, %s, 'RESEARCH') AS ok", (student_id, user["user_id"]))
        if not allowed or not allowed["ok"]:
            return {"snapshots": [], "redacted": True}

    rows = fetch_all(
        """
        SELECT sp.*, t.term_code, t.term_name
        FROM student_profile_snapshot sp
        JOIN term t ON t.term_id = sp.term_id
        WHERE sp.student_id = %s
        ORDER BY t.start_date ASC, sp.snapshot_time ASC
        """,
        (student_id,),
    )
    return {"snapshots": rows, "redacted": False}


@router.post("/snapshots")
def create_profile_snapshot(
    body: CreateSnapshotRequest,
    user: dict = Depends(require_roles("ADMIN", "STUDENT")),
):
    target_student_id = int(user["student_id"]) if user["role"] == "STUDENT" else body.student_id
    t0 = time.perf_counter()
    call_proc(
        "sp_create_profile_snapshot",
        (body.term_id, target_student_id, body.snapshot_label.strip(), int(user["user_id"])),
    )
    elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "status": "ok",
        "procedure": "sp_create_profile_snapshot",
        "elapsed_ms": elapsed_ms,
        "snapshot_label": body.snapshot_label.strip(),
    }
