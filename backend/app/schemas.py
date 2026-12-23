from typing import Literal
from pydantic import BaseModel, Field, model_validator


class LoginRequest(BaseModel):
    username: str = Field(..., min_length=1, max_length=64)
    password: str = Field(..., min_length=1, max_length=128)


class RefreshWideRequest(BaseModel):
    student_id: int | None = None


class CreateSnapshotRequest(BaseModel):
    term_id: int
    student_id: int | None = None
    snapshot_label: str = Field(..., min_length=2, max_length=64)


class CreateTagCatalogRequest(BaseModel):
    category_id: int
    parent_tag_id: int | None = None
    tag_code: str = Field(..., min_length=2, max_length=64)
    tag_name: str = Field(..., min_length=1, max_length=64)
    base_weight: float = Field(1.0, gt=0.0, le=5.0)
    description: str | None = Field(default=None, max_length=255)


class StudentTagDeclareRequest(BaseModel):
    tag_id: int
    proficiency: int = Field(..., ge=1, le=5)
    evidence_text: str = Field(..., min_length=3, max_length=500)
    evidence_url: str | None = Field(default=None, max_length=255)


class TagReviewRequest(BaseModel):
    student_tag_id: int
    decision: Literal["APPROVED", "REJECTED", "REVISION_REQUIRED"]
    adjusted_proficiency: int | None = Field(default=None, ge=1, le=5)
    review_comment: str = Field(..., min_length=2, max_length=500)
    auto_refresh_wide: bool = True


class RecomputeRecRequest(BaseModel):
    student_id: int | None = None
    target_type: Literal["ALL", "MENTOR", "PROJECT", "COMPETITION"] = "ALL"


class FeedbackLogRequest(BaseModel):
    rec_id: int | None = None
    target_type: Literal["MENTOR", "PROJECT", "COMPETITION"]
    target_id: int
    action_type: Literal["IMPRESSION", "CLICK", "BOOKMARK", "APPLY", "DISMISS", "RATE"]
    rating_value: int | None = Field(default=None, ge=1, le=5)
    dwell_seconds: int | None = Field(default=None, ge=0, le=86400)
    feedback_note: str | None = Field(default=None, max_length=300)


class ScoringRuleUpdateRequest(BaseModel):
    rule_name: str = Field(..., min_length=2, max_length=64)
    w_tag_match: float = Field(..., ge=0.0, le=1.0)
    w_academic_fit: float = Field(..., ge=0.0, le=1.0)
    w_research_comp: float = Field(..., ge=0.0, le=1.0)
    w_feedback_pref: float = Field(..., ge=0.0, le=1.0)
    recompute_after_save: bool = True

    @model_validator(mode="after")
    def check_weights_sum(self) -> "ScoringRuleUpdateRequest":
        total = self.w_tag_match + self.w_academic_fit + self.w_research_comp + self.w_feedback_pref
        if abs(total - 1.0) >= 0.005:
            raise ValueError(f"Four scoring weights must sum to 1.000 (got {total:.3f})")
        return self


class PrivacyPolicyUpsertRequest(BaseModel):
    audience_type: Literal["ALL_MENTORS", "MATCHED_MENTORS", "SPECIFIC_MENTOR", "PEERS"]
    specific_mentor_id: int | None = None
    allow_gpa_grades: bool = False
    allow_skill_tags: bool = True
    allow_competition: bool = True
    allow_research: bool = True
    allow_contact: bool = False
    valid_from: str
    valid_until: str
    is_active: bool = True

    @model_validator(mode="after")
    def check_specific_mentor(self) -> "PrivacyPolicyUpsertRequest":
        if self.audience_type == "SPECIFIC_MENTOR" and not self.specific_mentor_id:
            raise ValueError("specific_mentor_id is required when audience_type is SPECIFIC_MENTOR")
        if self.audience_type != "SPECIFIC_MENTOR" and self.specific_mentor_id is not None:
            raise ValueError("specific_mentor_id must be null unless audience_type is SPECIFIC_MENTOR")
        return self


class ProjectTagReqItem(BaseModel):
    tag_id: int
    required_proficiency: int = Field(3, ge=1, le=5)
    importance_weight: float = Field(1.2, gt=0.0, le=5.0)
    is_mandatory: bool = False


class CreateResearchProjectRequest(BaseModel):
    project_code: str = Field(..., min_length=2, max_length=32)
    title: str = Field(..., min_length=3, max_length=160)
    project_type: Literal["NSFC", "KEY_LAB", "ENTERPRISE", "UNDERGRAD_INNOVATION"] = "KEY_LAB"
    difficulty_level: int = Field(4, ge=1, le=5)
    min_gpa_req: float = Field(3.40, ge=0.0, le=4.5)
    max_students: int = Field(3, ge=1, le=20)
    summary: str = Field(..., min_length=5, max_length=600)
    tag_requirements: list[ProjectTagReqItem] = Field(default_factory=list)
