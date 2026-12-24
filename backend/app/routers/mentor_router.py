from fastapi import APIRouter, Depends, HTTPException

from app.auth import get_current_user, require_roles
from app.db import call_proc, execute, fetch_all, fetch_one
from app.routers.recommendations_router import redact_academic_fit
from app.schemas import CreateResearchProjectRequest

router = APIRouter(prefix="/api/mentor", tags=["Mentor Workspace & Targets"])


@router.get("/overview")
def mentor_overview(user: dict = Depends(require_roles("MENTOR"))):
    mentor_id = int(user["mentor_id"])
    mentor = fetch_one("SELECT * FROM teacher_mentor WHERE mentor_id = %s", (mentor_id,))
    mentor_tags = fetch_all(
        """
        SELECT ttr.req_id, ttr.tag_id, tg.tag_name, tc.category_code,
               ttr.required_proficiency, ttr.importance_weight, ttr.is_mandatory
        FROM target_tag_req ttr
        JOIN tag tg          ON tg.tag_id = ttr.tag_id
        JOIN tag_category tc ON tc.category_id = tg.category_id
        WHERE ttr.target_type = 'MENTOR' AND ttr.target_id = %s
        ORDER BY ttr.importance_weight DESC
        """,
        (mentor_id,),
    )
    projects = fetch_all(
        """
        SELECT rp.*,
          (
            SELECT COALESCE(JSON_ARRAYAGG(tg.tag_name), JSON_ARRAY())
            FROM target_tag_req ttr
            JOIN tag tg ON tg.tag_id = ttr.tag_id
            WHERE ttr.target_type = 'PROJECT' AND ttr.target_id = rp.project_id
          ) AS required_tags_json
        FROM research_project rp
        WHERE rp.mentor_id = %s
        ORDER BY rp.created_at DESC
        """,
        (mentor_id,),
    )
    candidates = fetch_all(
        """
        SELECT
          rr.student_id, s.student_no, s.full_name, s.grade_year, s.major_track,
          rr.tag_match_score, rr.academic_fit_score, rr.research_comp_score, rr.feedback_pref_score, rr.total_score,
          rr.matched_tags_json, rr.latest_action,
          fn_check_privacy_access(rr.student_id, %s, 'GPA_GRADES') AS can_view_gpa,
          CASE WHEN fn_check_privacy_access(rr.student_id, %s, 'GPA_GRADES') = 1 THEN w.gpa ELSE NULL END AS visible_gpa
        FROM rec_result rr
        JOIN student s              ON s.student_id = rr.student_id
        JOIN student_profile_wide w ON w.student_id = rr.student_id
        WHERE rr.target_type = 'MENTOR' AND rr.target_id = %s AND rr.is_dismissed = 0
        """,
        (user["user_id"], user["user_id"], mentor_id),
    )
    rule = fetch_one("SELECT * FROM rec_scoring_rule WHERE target_type = 'MENTOR' AND is_active = 1")
    for candidate in candidates:
        if not candidate["can_view_gpa"]:
            redact_academic_fit(candidate, rule)
        del candidate["feedback_pref_score"]
    # Sorted here and not in SQL: the stored total would place students who hide their grades by their GPA
    candidates.sort(key=lambda candidate: (-candidate["total_score"], candidate["student_no"]))
    return {
        "mentor": mentor,
        "mentor_tags": mentor_tags,
        "projects": projects,
        "matched_candidates": candidates[:10],
    }


@router.post("/projects")
def create_research_project(body: CreateResearchProjectRequest, user: dict = Depends(require_roles("MENTOR"))):
    mentor_id = int(user["mentor_id"])
    existing = fetch_one("SELECT project_id FROM research_project WHERE project_code = %s", (body.project_code.strip(),))
    if existing:
        raise HTTPException(status_code=409, detail="课题编号已存在")

    project_id = execute(
        """
        INSERT INTO research_project
          (project_code, title, mentor_id, project_type, difficulty_level, min_gpa_req, max_students, summary, status)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'RECRUITING')
        """,
        (
            body.project_code.strip(),
            body.title.strip(),
            mentor_id,
            body.project_type,
            body.difficulty_level,
            body.min_gpa_req,
            body.max_students,
            body.summary.strip(),
        ),
    )

    for item in body.tag_requirements:
        execute(
            """
            INSERT INTO target_tag_req (target_type, target_id, tag_id, required_proficiency, importance_weight, is_mandatory)
            VALUES ('PROJECT', %s, %s, %s, %s, %s)
            ON DUPLICATE KEY UPDATE
              required_proficiency = VALUES(required_proficiency),
              importance_weight = VALUES(importance_weight),
              is_mandatory = VALUES(is_mandatory)
            """,
            (project_id, item.tag_id, item.required_proficiency, item.importance_weight, int(item.is_mandatory)),
        )

    call_proc("sp_compute_recommendations", (None, "PROJECT"))
    return {"status": "created", "project": fetch_one("SELECT * FROM research_project WHERE project_id = %s", (project_id,))}


@router.get("/competitions")
def list_competitions(_: dict = Depends(get_current_user)):
    rows = fetch_all(
        """
        SELECT co.*,
          (
            SELECT COALESCE(JSON_ARRAYAGG(tg.tag_name), JSON_ARRAY())
            FROM target_tag_req ttr
            JOIN tag tg ON tg.tag_id = ttr.tag_id
            WHERE ttr.target_type = 'COMPETITION' AND ttr.target_id = co.competition_id
          ) AS required_tags_json
        FROM competition co
        ORDER BY co.registration_deadline ASC
        """
    )
    return {"competitions": rows}
