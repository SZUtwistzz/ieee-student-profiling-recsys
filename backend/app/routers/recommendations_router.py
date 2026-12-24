import time
from typing import Any

from fastapi import APIRouter, Depends, HTTPException, Query

from app.auth import get_current_user, require_roles
from app.db import call_proc, execute, fetch_all, fetch_one
from app.routers.profile_router import module_permissions
from app.schemas import FeedbackLogRequest, RecomputeRecRequest, ScoringRuleUpdateRequest

router = APIRouter(prefix="/api/recommendations", tags=["Recommendation Scoring & Feedback"])

# What sp_compute_recommendations gives a GPA that exactly meets the target's threshold
ACADEMIC_FIT_AT_THRESHOLD = {"MENTOR": 82, "PROJECT": 82, "COMPETITION": 84}


def redact_academic_fit(rec: dict[str, Any], rule: dict[str, Any]) -> None:
    """Take the GPA out of a recommendation's scores, in place, for viewers without GPA_GRADES access."""
    rec["academic_fit_score"] = None
    # The weights are public, so the real total would give the academic score back, and with it the GPA.
    # Counting everyone as just meeting the threshold leaves a total that says nothing about grades.
    rec["total_score"] = round(
        rule["w_tag_match"] * rec["tag_match_score"]
        + rule["w_academic_fit"] * ACADEMIC_FIT_AT_THRESHOLD[rule["target_type"]]
        + rule["w_research_comp"] * rec["research_comp_score"]
        + rule["w_feedback_pref"] * rec["feedback_pref_score"],
        2,
    )


@router.get("/my")
def my_recommendations(
    target_type: str | None = Query(default=None, pattern="^(MENTOR|PROJECT|COMPETITION)$"),
    user: dict = Depends(require_roles("STUDENT")),
):
    student_id = int(user["student_id"])
    return _fetch_student_recommendations(student_id, target_type)


@router.get("/student/{student_id}")
def student_recommendations(
    student_id: int,
    target_type: str | None = Query(default=None, pattern="^(MENTOR|PROJECT|COMPETITION)$"),
    user: dict = Depends(require_roles("ADMIN", "MENTOR")),
):
    result = _fetch_student_recommendations(student_id, target_type)
    if module_permissions(student_id, user["user_id"])["GPA_GRADES"]:
        return result

    recs = []
    for rule in result["active_rules"]:
        group = [rec for rec in result["recommendations"] if rec["target_type"] == rule["target_type"]]
        for rec in group:
            redact_academic_fit(rec, rule)
            rec["explanation_text"] = None  # quotes the GPA and the academic score
        # Ranked again: the stored ranks follow the real totals, and with a different threshold
        # for every target their order alone narrows the GPA down to a few hundredths.
        group.sort(key=lambda rec: (rec["is_dismissed"], -rec["total_score"], rec["target_id"]))
        for rank, rec in enumerate(group, start=1):
            rec["rank_no"] = rank
        recs += group
    return {**result, "recommendations": recs}


def _fetch_student_recommendations(student_id: int, target_type: str | None):
    if target_type:
        rows = fetch_all(
            """
            SELECT * FROM v_rec_explainable_detail
            WHERE student_id = %s AND target_type = %s
            ORDER BY is_dismissed ASC, rank_no ASC
            """,
            (student_id, target_type),
        )
    else:
        rows = fetch_all(
            """
            SELECT * FROM v_rec_explainable_detail
            WHERE student_id = %s
            ORDER BY target_type ASC, is_dismissed ASC, rank_no ASC
            """,
            (student_id,),
        )
    rules = fetch_all("SELECT * FROM rec_scoring_rule WHERE is_active = 1 ORDER BY target_type ASC")
    return {"recommendations": rows, "active_rules": rules}


@router.post("/recompute")
def recompute_recommendations(
    body: RecomputeRecRequest,
    user: dict = Depends(require_roles("ADMIN", "STUDENT")),
):
    target_student_id = int(user["student_id"]) if user["role"] == "STUDENT" else body.student_id
    t0 = time.perf_counter()
    call_proc("sp_compute_recommendations", (target_student_id, body.target_type))
    elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)
    return {
        "status": "ok",
        "procedure": "sp_compute_recommendations",
        "student_id": target_student_id,
        "target_type": body.target_type,
        "elapsed_ms": elapsed_ms,
    }


@router.post("/feedback")
def record_feedback(body: FeedbackLogRequest, user: dict = Depends(require_roles("STUDENT"))):
    student_id = int(user["student_id"])
    rec_id = body.rec_id
    if rec_id is None:
        rec = fetch_one(
            "SELECT rec_id FROM rec_result WHERE student_id = %s AND target_type = %s AND target_id = %s",
            (student_id, body.target_type, body.target_id),
        )
        rec_id = rec["rec_id"] if rec else None

    # Inserting into rec_feedback_log fires trigger `trg_rec_feedback_after_insert`
    feedback_id = execute(
        """
        INSERT INTO rec_feedback_log
          (rec_id, student_id, target_type, target_id, action_type, rating_value, dwell_seconds, feedback_note)
        VALUES (%s, %s, %s, %s, %s, %s, %s, %s)
        """,
        (
            rec_id,
            student_id,
            body.target_type,
            body.target_id,
            body.action_type,
            body.rating_value,
            body.dwell_seconds,
            body.feedback_note,
        ),
    )

    if body.action_type in ("DISMISS", "APPLY", "BOOKMARK", "RATE"):
        call_proc("sp_compute_recommendations", (student_id, body.target_type))

    updated_rec = fetch_one(
        """
        SELECT * FROM v_rec_explainable_detail
        WHERE student_id = %s AND target_type = %s AND target_id = %s
        """,
        (student_id, body.target_type, body.target_id),
    )
    return {"status": "logged", "feedback_id": feedback_id, "updated_recommendation": updated_rec}


@router.get("/rules")
def list_scoring_rules(_: dict = Depends(get_current_user)):
    return {"rules": fetch_all("SELECT * FROM rec_scoring_rule ORDER BY rule_id ASC")}


@router.put("/rules/{rule_id}")
def update_scoring_rule(
    rule_id: int,
    body: ScoringRuleUpdateRequest,
    user: dict = Depends(require_roles("ADMIN")),
):
    existing = fetch_one("SELECT rule_id, target_type FROM rec_scoring_rule WHERE rule_id = %s", (rule_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="打分规则不存在")

    execute(
        """
        UPDATE rec_scoring_rule
        SET rule_name = %s, w_tag_match = %s, w_academic_fit = %s,
            w_research_comp = %s, w_feedback_pref = %s, updated_by = %s
        WHERE rule_id = %s
        """,
        (
            body.rule_name,
            body.w_tag_match,
            body.w_academic_fit,
            body.w_research_comp,
            body.w_feedback_pref,
            user["user_id"],
            rule_id,
        ),
    )

    elapsed_ms = None
    if body.recompute_after_save:
        t0 = time.perf_counter()
        call_proc("sp_compute_recommendations", (None, existing["target_type"]))
        elapsed_ms = round((time.perf_counter() - t0) * 1000, 2)

    updated = fetch_one("SELECT * FROM rec_scoring_rule WHERE rule_id = %s", (rule_id,))
    return {"status": "updated", "rule": updated, "recompute_elapsed_ms": elapsed_ms}


@router.get("/funnel")
def get_feedback_funnel(_: dict = Depends(require_roles("ADMIN", "MENTOR"))):
    funnel = fetch_all("SELECT * FROM v_rec_funnel_analytics ORDER BY apply_cnt DESC, click_cnt DESC")
    recent_logs = fetch_all(
        """
        SELECT f.feedback_id, s.full_name AS student_name, f.target_type, f.target_id,
               f.action_type, f.rating_value, f.dwell_seconds, f.feedback_note, f.created_at
        FROM rec_feedback_log f
        JOIN student s ON s.student_id = f.student_id
        ORDER BY f.created_at DESC
        LIMIT 40
        """
    )
    summary = fetch_one(
        """
        SELECT
          COUNT(*) AS total_events,
          SUM(action_type = 'IMPRESSION') AS impressions,
          SUM(action_type = 'CLICK') AS clicks,
          SUM(action_type = 'BOOKMARK') AS bookmarks,
          SUM(action_type = 'APPLY') AS applies,
          SUM(action_type = 'DISMISS') AS dismisses,
          ROUND(AVG(rating_value), 2) AS avg_rating
        FROM rec_feedback_log
        """
    )
    return {"summary": summary, "funnel": funnel, "recent_logs": recent_logs}
