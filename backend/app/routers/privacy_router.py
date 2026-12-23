from fastapi import APIRouter, Depends, HTTPException, Query
import pymysql

from app.auth import get_current_user, require_roles
from app.db import execute, fetch_all, fetch_one
from app.schemas import PrivacyPolicyUpsertRequest

router = APIRouter(prefix="/api/privacy", tags=["Privacy Authorization & Access Audit"])


@router.get("/mentors")
def list_mentors_for_scope(_: dict = Depends(get_current_user)):
    return {
        "mentors": fetch_all(
            "SELECT mentor_id, full_name, title, department, lab_name FROM teacher_mentor ORDER BY mentor_id ASC"
        )
    }


@router.get("/policies")
def list_privacy_policies(
    student_id: int | None = Query(default=None),
    user: dict = Depends(require_roles("STUDENT", "ADMIN")),
):
    sid = int(user["student_id"]) if user["role"] == "STUDENT" else student_id
    if sid is None:
        policies = fetch_all(
            """
            SELECT p.*, s.student_no, s.full_name AS student_name, m.full_name AS specific_mentor_name
            FROM privacy_auth_policy p
            JOIN student s ON s.student_id = p.student_id
            LEFT JOIN teacher_mentor m ON m.mentor_id = p.specific_mentor_id
            ORDER BY p.student_id ASC, p.policy_id ASC
            """
        )
    else:
        policies = fetch_all(
            """
            SELECT p.*, m.full_name AS specific_mentor_name
            FROM privacy_auth_policy p
            LEFT JOIN teacher_mentor m ON m.mentor_id = p.specific_mentor_id
            WHERE p.student_id = %s
            ORDER BY FIELD(p.audience_type, 'SPECIFIC_MENTOR', 'MATCHED_MENTORS', 'ALL_MENTORS', 'PEERS'), p.policy_id ASC
            """,
            (sid,),
        )
    return {"policies": policies}


@router.post("/policies")
def create_privacy_policy(body: PrivacyPolicyUpsertRequest, user: dict = Depends(require_roles("STUDENT"))):
    student_id = int(user["student_id"])
    try:
        policy_id = execute(
            """
            INSERT INTO privacy_auth_policy
              (student_id, audience_type, specific_mentor_id,
               allow_gpa_grades, allow_skill_tags, allow_competition, allow_research, allow_contact,
               valid_from, valid_until, is_active)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                student_id,
                body.audience_type,
                body.specific_mentor_id,
                int(body.allow_gpa_grades),
                int(body.allow_skill_tags),
                int(body.allow_competition),
                int(body.allow_research),
                int(body.allow_contact),
                body.valid_from,
                body.valid_until,
                int(body.is_active),
            ),
        )
    except pymysql.MySQLError as exc:
        raise HTTPException(status_code=400, detail=f"隐私策略约束校验失败: {exc.args[1] if len(exc.args) > 1 else str(exc)}") from exc

    return {"status": "created", "policy": fetch_one("SELECT * FROM privacy_auth_policy WHERE policy_id = %s", (policy_id,))}


@router.put("/policies/{policy_id}")
def update_privacy_policy(
    policy_id: int,
    body: PrivacyPolicyUpsertRequest,
    user: dict = Depends(require_roles("STUDENT", "ADMIN")),
):
    existing = fetch_one("SELECT * FROM privacy_auth_policy WHERE policy_id = %s", (policy_id,))
    if not existing:
        raise HTTPException(status_code=404, detail="隐私策略不存在")
    if user["role"] == "STUDENT" and int(existing["student_id"]) != int(user["student_id"]):
        raise HTTPException(status_code=403, detail="无权修改他人隐私策略")

    try:
        execute(
            """
            UPDATE privacy_auth_policy
            SET audience_type = %s, specific_mentor_id = %s,
                allow_gpa_grades = %s, allow_skill_tags = %s, allow_competition = %s,
                allow_research = %s, allow_contact = %s,
                valid_from = %s, valid_until = %s, is_active = %s
            WHERE policy_id = %s
            """,
            (
                body.audience_type,
                body.specific_mentor_id,
                int(body.allow_gpa_grades),
                int(body.allow_skill_tags),
                int(body.allow_competition),
                int(body.allow_research),
                int(body.allow_contact),
                body.valid_from,
                body.valid_until,
                int(body.is_active),
                policy_id,
            ),
        )
    except pymysql.MySQLError as exc:
        raise HTTPException(status_code=400, detail=f"触发器/约束拦截: {exc.args[1] if len(exc.args) > 1 else str(exc)}") from exc

    return {"status": "updated", "policy": fetch_one("SELECT * FROM privacy_auth_policy WHERE policy_id = %s", (policy_id,))}


@router.get("/access-logs")
def list_access_logs(user: dict = Depends(require_roles("STUDENT", "ADMIN"))):
    if user["role"] == "STUDENT":
        logs = fetch_all(
            """
            SELECT pal.*, u.display_name AS viewer_name, u.username AS viewer_username
            FROM profile_access_log pal
            JOIN sys_user u ON u.user_id = pal.viewer_user_id
            WHERE pal.student_id = %s
            ORDER BY pal.accessed_at DESC
            LIMIT 50
            """,
            (user["student_id"],),
        )
    else:
        logs = fetch_all(
            """
            SELECT pal.*, s.full_name AS student_name, s.student_no,
                   u.display_name AS viewer_name, u.username AS viewer_username
            FROM profile_access_log pal
            JOIN student s  ON s.student_id = pal.student_id
            JOIN sys_user u ON u.user_id = pal.viewer_user_id
            ORDER BY pal.accessed_at DESC
            LIMIT 60
            """
        )
    return {"access_logs": logs}
