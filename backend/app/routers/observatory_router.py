from fastapi import APIRouter, Depends

from app.auth import require_roles
from app.config import settings
from app.db import fetch_all

router = APIRouter(prefix="/api/observatory", tags=["Database Observatory (Defense Tool)"])


@router.get("/summary")
def database_observatory(_: dict = Depends(require_roles("ADMIN"))):
    db = settings.db_name

    tables = fetch_all(
        """
        SELECT TABLE_NAME AS table_name, ENGINE AS engine, TABLE_ROWS AS approx_rows,
               TABLE_COMMENT AS table_comment
        FROM information_schema.TABLES
        WHERE TABLE_SCHEMA = %s AND TABLE_TYPE = 'BASE TABLE'
        ORDER BY TABLE_NAME
        """,
        (db,),
    )

    views = fetch_all(
        """
        SELECT TABLE_NAME AS view_name, IS_UPDATABLE AS is_updatable
        FROM information_schema.VIEWS
        WHERE TABLE_SCHEMA = %s
        ORDER BY TABLE_NAME
        """,
        (db,),
    )

    indexes = fetch_all(
        """
        SELECT TABLE_NAME AS table_name, INDEX_NAME AS index_name,
               GROUP_CONCAT(COLUMN_NAME ORDER BY SEQ_IN_INDEX SEPARATOR ', ') AS columns
        FROM information_schema.STATISTICS
        WHERE TABLE_SCHEMA = %s AND INDEX_NAME LIKE 'idx_%%'
        GROUP BY TABLE_NAME, INDEX_NAME
        ORDER BY TABLE_NAME, INDEX_NAME
        """,
        (db,),
    )

    triggers = fetch_all(
        """
        SELECT TRIGGER_NAME AS trigger_name, ACTION_TIMING AS timing,
               EVENT_MANIPULATION AS event_type, EVENT_OBJECT_TABLE AS table_name
        FROM information_schema.TRIGGERS
        WHERE TRIGGER_SCHEMA = %s
        ORDER BY TRIGGER_NAME
        """,
        (db,),
    )

    routines = fetch_all(
        """
        SELECT ROUTINE_NAME AS routine_name, ROUTINE_TYPE AS routine_type, DTD_IDENTIFIER AS return_type
        FROM information_schema.ROUTINES
        WHERE ROUTINE_SCHEMA = %s
        ORDER BY ROUTINE_TYPE, ROUTINE_NAME
        """,
        (db,),
    )

    # Live comparison: realtime SQL view vs materialized physical wide table
    wide_vs_realtime = fetch_all(
        """
        SELECT
          w.student_id, w.student_no, w.full_name,
          w.gpa AS wide_gpa, v.realtime_gpa,
          w.approved_tag_count AS wide_approved_tags, v.realtime_approved_tags,
          w.overall_index_score, w.is_dirty, w.version_no, w.last_refreshed_at
        FROM student_profile_wide w
        JOIN v_student_profile_realtime v ON v.student_id = w.student_id
        ORDER BY w.overall_index_score DESC
        """
    )

    # Live EXPLAIN outputs verifying non-PK/FK secondary indexes
    explain_rec = fetch_all(
        """
        EXPLAIN SELECT rec_id, target_id, total_score, rank_no
        FROM rec_result
        WHERE student_id = 1 AND target_type = 'PROJECT' AND is_dismissed = 0
        ORDER BY total_score DESC
        """
    )
    explain_feedback = fetch_all(
        """
        EXPLAIN SELECT target_type, action_type, COUNT(*)
        FROM rec_feedback_log
        WHERE target_type = 'MENTOR' AND action_type = 'CLICK' AND created_at >= '2025-01-01'
        GROUP BY target_type, action_type
        """
    )
    explain_wide = fetch_all(
        """
        EXPLAIN SELECT student_id, full_name, gpa, research_score
        FROM student_profile_wide
        WHERE major_track = '人工智能与机器学习'
        ORDER BY gpa DESC
        """
    )

    return {
        "counts": {
            "tables": len(tables),
            "views": len(views),
            "secondary_indexes": len(indexes),
            "triggers": len(triggers),
            "procedures": sum(1 for r in routines if r["routine_type"] == "PROCEDURE"),
            "functions": sum(1 for r in routines if r["routine_type"] == "FUNCTION"),
        },
        "tables": tables,
        "views": views,
        "indexes": indexes,
        "triggers": triggers,
        "routines": routines,
        "wide_vs_realtime": wide_vs_realtime,
        "explain_plans": [
            {"query_name": "推荐 Top-N 无 filesort 索引验证 (idx_rec_student_type_score)", "rows": explain_rec},
            {"query_name": "反馈漏斗覆盖索引验证 (idx_feedback_analytics)", "rows": explain_feedback},
            {"query_name": "宽表方向排行联合索引验证 (idx_profile_wide_rank)", "rows": explain_wide},
        ],
    }
