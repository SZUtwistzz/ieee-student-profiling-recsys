from fastapi import APIRouter, Depends, HTTPException, status

from app.auth import create_access_token, get_current_user, verify_password
from app.db import execute, fetch_all, fetch_one
from app.schemas import LoginRequest

router = APIRouter(prefix="/api/auth", tags=["Authentication"])


@router.post("/login")
def login(body: LoginRequest):
    user = fetch_one(
        """
        SELECT
          u.user_id, u.username, u.password_hash, u.role, u.display_name, u.email, u.status,
          s.student_id, s.student_no, s.major_track,
          m.mentor_id, m.employee_no, m.lab_name,
          a.admin_id, a.staff_no, a.office_name
        FROM sys_user u
        LEFT JOIN student s        ON s.user_id = u.user_id
        LEFT JOIN teacher_mentor m ON m.user_id = u.user_id
        LEFT JOIN academic_admin a ON a.user_id = u.user_id
        WHERE u.username = %s
        """,
        (body.username.strip(),),
    )
    if not user or user["status"] != "ACTIVE" or not verify_password(body.password, user["password_hash"]):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="用户名或密码错误")

    execute("UPDATE sys_user SET last_login_at = NOW() WHERE user_id = %s", (user["user_id"],))
    token = create_access_token(user)
    user.pop("password_hash", None)
    return {"access_token": token, "token_type": "bearer", "user": user}


@router.get("/me")
def me(user: dict = Depends(get_current_user)):
    return {"user": user}


@router.get("/demo-accounts")
def demo_accounts():
    """Returns curated quick-login demo accounts across all 3 required roles."""
    rows = fetch_all(
        """
        SELECT u.username, u.role, u.display_name,
               COALESCE(s.major_track, m.lab_name, a.office_name) AS org_label
        FROM sys_user u
        LEFT JOIN student s        ON s.user_id = u.user_id
        LEFT JOIN teacher_mentor m ON m.user_id = u.user_id
        LEFT JOIN academic_admin a ON a.user_id = u.user_id
        WHERE u.username IN ('admin', 'stu_lin', 'stu_wu', 'stu_zhang', 'mentor_chen', 'mentor_wang')
        ORDER BY FIELD(u.role, 'STUDENT', 'MENTOR', 'ADMIN'), u.user_id
        """
    )
    return {"accounts": rows, "default_password_hint": "Ieee2026!"}
