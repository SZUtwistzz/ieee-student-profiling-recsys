from fastapi import APIRouter, Depends, HTTPException

from app.auth import get_current_user, require_roles
from app.db import call_proc, execute, fetch_all, fetch_one
from app.routers.profile_router import module_permissions, redact_score_evidence, redact_wide_profile
from app.schemas import CreateTagCatalogRequest, StudentTagDeclareRequest, TagReviewRequest

router = APIRouter(prefix="/api/tags", tags=["Tag Taxonomy & Review Workflow"])


@router.get("/catalog")
def get_tag_catalog(_: dict = Depends(get_current_user)):
    categories = fetch_all("SELECT * FROM tag_category ORDER BY category_id ASC")
    tags = fetch_all(
        """
        SELECT t.*, tc.category_code, tc.category_name, pt.tag_name AS parent_tag_name
        FROM tag t
        JOIN tag_category tc ON tc.category_id = t.category_id
        LEFT JOIN tag pt     ON pt.tag_id = t.parent_tag_id
        WHERE t.is_active = 1
        ORDER BY t.category_id ASC, COALESCE(t.parent_tag_id, 0) ASC, t.tag_id ASC
        """
    )
    return {"categories": categories, "tags": tags}


@router.post("/catalog")
def create_tag(body: CreateTagCatalogRequest, _: dict = Depends(require_roles("ADMIN"))):
    tag_id = execute(
        """
        INSERT INTO tag (category_id, parent_tag_id, tag_code, tag_name, base_weight, description)
        VALUES (%s, %s, %s, %s, %s, %s)
        """,
        (
            body.category_id,
            body.parent_tag_id,
            body.tag_code.strip().upper(),
            body.tag_name.strip(),
            body.base_weight,
            body.description,
        ),
    )
    return {"status": "created", "tag": fetch_one("SELECT * FROM tag WHERE tag_id = %s", (tag_id,))}


@router.get("/student/{student_id}")
def list_student_tags(student_id: int, user: dict = Depends(get_current_user)):
    if user["role"] == "STUDENT" and int(user["student_id"]) != student_id:
        raise HTTPException(status_code=403, detail="只能查看本人的标签记录")
    tags = fetch_all(
        """
        SELECT st.*, tg.tag_code, tg.tag_name, tc.category_code, tc.category_name,
               ru.display_name AS reviewer_name
        FROM student_tag st
        JOIN tag tg          ON tg.tag_id = st.tag_id
        JOIN tag_category tc ON tc.category_id = tg.category_id
        LEFT JOIN sys_user ru ON ru.user_id = st.reviewed_by
        WHERE st.student_id = %s
        ORDER BY FIELD(st.review_status, 'PENDING', 'REVISION_REQUIRED', 'APPROVED', 'REJECTED'), st.updated_at DESC
        """,
        (student_id,),
    )
    if not module_permissions(student_id, user["user_id"])["GPA_GRADES"]:
        redact_score_evidence(tags)
    return {"tags": tags}


@router.post("/student")
def declare_student_tag(body: StudentTagDeclareRequest, user: dict = Depends(require_roles("STUDENT"))):
    student_id = int(user["student_id"])
    existing = fetch_one(
        "SELECT student_tag_id, review_status FROM student_tag WHERE student_id = %s AND tag_id = %s",
        (student_id, body.tag_id),
    )
    if existing:
        execute(
            """
            UPDATE student_tag
            SET proficiency = %s, evidence_text = %s, evidence_url = %s,
                source_type = 'SELF_DECLARED', review_status = 'PENDING'
            WHERE student_tag_id = %s
            """,
            (body.proficiency, body.evidence_text, body.evidence_url, existing["student_tag_id"]),
        )
        student_tag_id = existing["student_tag_id"]
    else:
        student_tag_id = execute(
            """
            INSERT INTO student_tag
              (student_id, tag_id, source_type, proficiency, confidence_weight, evidence_text, evidence_url, review_status)
            VALUES (%s, %s, 'SELF_DECLARED', %s, 1.00, %s, %s, 'PENDING')
            """,
            (student_id, body.tag_id, body.proficiency, body.evidence_text, body.evidence_url),
        )

    # Keep pending count reflected in wide table dirty state
    execute(
        """
        UPDATE student_profile_wide
        SET pending_tag_count = (
          SELECT COUNT(*) FROM student_tag WHERE student_id = %s AND review_status = 'PENDING'
        ), is_dirty = 1
        WHERE student_id = %s
        """,
        (student_id, student_id),
    )

    row = fetch_one("SELECT * FROM student_tag WHERE student_tag_id = %s", (student_tag_id,))
    return {"status": "submitted", "student_tag": row}


@router.get("/reviews/pending")
def list_pending_reviews(_: dict = Depends(require_roles("ADMIN", "MENTOR"))):
    pending = fetch_all(
        """
        SELECT st.student_tag_id, st.student_id, s.student_no, s.full_name AS student_name, s.major_track,
               st.tag_id, tg.tag_code, tg.tag_name, tc.category_code, tc.category_name,
               st.source_type, st.proficiency, st.evidence_text, st.evidence_url, st.review_status, st.created_at
        FROM student_tag st
        JOIN student s       ON s.student_id = st.student_id
        JOIN tag tg          ON tg.tag_id = st.tag_id
        JOIN tag_category tc ON tc.category_id = tg.category_id
        WHERE st.review_status IN ('PENDING', 'REVISION_REQUIRED')
        ORDER BY st.created_at ASC
        """
    )
    history = fetch_all(
        """
        SELECT trl.review_log_id, trl.student_tag_id, s.full_name AS student_name, tg.tag_name,
               tc.category_name, u.display_name AS reviewer_name, u.role AS reviewer_role,
               trl.decision, trl.adjusted_proficiency, trl.review_comment, trl.reviewed_at
        FROM tag_review_log trl
        JOIN student_tag st  ON st.student_tag_id = trl.student_tag_id
        JOIN student s       ON s.student_id = st.student_id
        JOIN tag tg          ON tg.tag_id = st.tag_id
        JOIN tag_category tc ON tc.category_id = tg.category_id
        JOIN sys_user u      ON u.user_id = trl.reviewer_user_id
        ORDER BY trl.reviewed_at DESC
        LIMIT 30
        """
    )
    return {"pending": pending, "history": history}


@router.post("/reviews")
def submit_tag_review(body: TagReviewRequest, user: dict = Depends(require_roles("ADMIN", "MENTOR"))):
    st = fetch_one(
        "SELECT student_tag_id, student_id, review_status FROM student_tag WHERE student_tag_id = %s",
        (body.student_tag_id,),
    )
    if not st:
        raise HTTPException(status_code=404, detail="待审核标签不存在")
    # Only what the queue above lists: reopening an approved course tag would show its score to every mentor there
    if st["review_status"] not in ("PENDING", "REVISION_REQUIRED"):
        raise HTTPException(status_code=409, detail="这个标签已经审核过了")

    # Inserting into tag_review_log fires trigger `trg_tag_review_after_insert`
    review_log_id = execute(
        """
        INSERT INTO tag_review_log (student_tag_id, reviewer_user_id, decision, adjusted_proficiency, review_comment)
        VALUES (%s, %s, %s, %s, %s)
        """,
        (body.student_tag_id, user["user_id"], body.decision, body.adjusted_proficiency, body.review_comment),
    )

    after_trigger_wide = fetch_one(
        "SELECT student_id, approved_tag_count, pending_tag_count, is_dirty, version_no FROM student_profile_wide WHERE student_id = %s",
        (st["student_id"],),
    )

    refreshed_wide = None
    if body.auto_refresh_wide:
        call_proc("sp_refresh_student_profile_wide", (st["student_id"],))
        call_proc("sp_compute_recommendations", (st["student_id"], "ALL"))
        refreshed_wide = fetch_one(
            "SELECT student_id, approved_tag_count, pending_tag_count, is_dirty, version_no, overall_index_score FROM student_profile_wide WHERE student_id = %s",
            (st["student_id"],),
        )

    perms = module_permissions(st["student_id"], user["user_id"])
    for wide in (after_trigger_wide, refreshed_wide):
        if wide:
            redact_wide_profile(wide, perms)

    updated_tag = fetch_one("SELECT * FROM student_tag WHERE student_tag_id = %s", (body.student_tag_id,))
    return {
        "status": "reviewed",
        "review_log_id": review_log_id,
        "updated_tag": updated_tag,
        "after_trigger_wide": after_trigger_wide,
        "refreshed_wide": refreshed_wide,
    }
