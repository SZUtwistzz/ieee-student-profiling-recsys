export type UserRole = 'ADMIN' | 'STUDENT' | 'MENTOR';
export type TargetType = 'MENTOR' | 'PROJECT' | 'COMPETITION';
export type ReviewStatus = 'APPROVED' | 'PENDING' | 'REVISION_REQUIRED' | 'REJECTED';
export type Decision = Exclude<ReviewStatus, 'PENDING'>;

export interface AuthUser {
  user_id: number;
  username: string;
  role: UserRole;
  display_name: string;
  email: string;
  student_id?: number | null;
  student_no?: string | null;
  major_track?: string | null;
  mentor_id?: number | null;
  employee_no?: string | null;
  lab_name?: string | null;
  admin_id?: number | null;
  staff_no?: string | null;
  office_name?: string | null;
}

export interface DemoAccount {
  username: string;
  role: UserRole;
  display_name: string;
  org_label: string;
}

export interface WideProfile {
  student_id: number;
  student_no: string;
  full_name: string;
  grade_year: number;
  major_track: string;
  gpa: number | null;
  total_credits: number | null;
  course_count: number | null;
  competition_count: number | null;
  competition_award_score: number | null;
  research_project_count: number | null;
  research_output_count: number | null;
  research_score: number | null;
  approved_tag_count: number | null;
  pending_tag_count: number | null;
  academic_radar_score: number | null;
  skill_radar_score: number | null;
  competition_radar_score: number | null;
  research_radar_score: number | null;
  /** null when a mentor may not see one of the four scores it is made of. */
  overall_index_score: number | null;
  approved_tags_json: Array<{
    tag_id?: number;
    tag_name: string;
    category: string;
    proficiency: number;
  }>;
  is_dirty: number;
  version_no: number;
  last_refreshed_at: string;
}

/** A row of the student list. What a mentor may not see is null there. */
export type ListedStudent = WideProfile & {
  can_view_gpa: number;
  can_view_tags: number;
  can_view_comp: number;
  can_view_research: number;
};

export interface ProfileSnapshot {
  snapshot_id: number;
  student_id: number;
  term_id: number;
  term_code: string;
  term_name: string;
  snapshot_label: string;
  gpa: number;
  total_credits: number;
  competition_count: number;
  research_project_count: number;
  approved_tag_count: number;
  academic_radar_score: number;
  skill_radar_score: number;
  competition_radar_score: number;
  research_radar_score: number;
  overall_index_score: number;
  tags_snapshot_json: Array<{ tag_name: string; category: string; proficiency: number }>;
  snapshot_time: string;
}

export interface RecommendationItem {
  rec_id: number;
  student_id: number;
  student_no: string;
  student_name: string;
  target_type: TargetType;
  target_id: number;
  target_name: string;
  target_subtitle: string;
  target_min_gpa: number;
  rule_code: string;
  rule_name: string;
  tag_match_score: number;
  academic_fit_score: number;
  research_comp_score: number;
  feedback_pref_score: number;
  total_score: number;
  rank_no: number;
  matched_tags_json: string[];
  missing_tags_json: string[];
  explanation_text: string;
  click_count: number;
  latest_action: string;
  is_dismissed: number;
  generated_at: string;
}

export interface ScoringRule {
  rule_id: number;
  rule_code: string;
  target_type: TargetType;
  rule_name: string;
  w_tag_match: number;
  w_academic_fit: number;
  w_research_comp: number;
  w_feedback_pref: number;
  is_active: number;
  updated_at: string;
}

export interface TagCatalogItem {
  tag_id: number;
  category_id: number;
  category_code: 'COURSE' | 'SKILL' | 'COMPETITION' | 'RESEARCH';
  category_name: string;
  parent_tag_id: number | null;
  parent_tag_name: string | null;
  tag_code: string;
  tag_name: string;
  base_weight: number;
  description: string | null;
}

export interface PrivacyPolicy {
  policy_id: number;
  student_id: number;
  audience_type: 'ALL_MENTORS' | 'MATCHED_MENTORS' | 'SPECIFIC_MENTOR' | 'PEERS';
  specific_mentor_id: number | null;
  specific_mentor_name?: string | null;
  allow_gpa_grades: number;
  allow_skill_tags: number;
  allow_competition: number;
  allow_research: number;
  allow_contact: number;
  valid_from: string;
  valid_until: string;
  is_active: number;
  updated_at: string;
}

export interface Term {
  term_id: number;
  term_code: string;
  term_name: string;
  is_current: number;
}

export interface Grade {
  grade_id: number;
  term_code: string;
  course_code: string;
  course_name: string;
  credits: number;
  numeric_score: number;
  grade_point: number;
}

export interface CompetitionRecord {
  comp_rec_id: number;
  comp_name: string;
  comp_level: string;
  award_tier: string;
  award_date: string;
}

export interface ResearchRecord {
  res_rec_id: number;
  project_title: string;
  mentor_name: string;
  output_title: string | null;
  joined_at: string;
}

export interface StudentTag {
  student_tag_id: number;
  tag_id: number;
  tag_name: string;
  category_code: TagCatalogItem['category_code'];
  category_name: string;
  proficiency: number;
  evidence_text: string | null;
  evidence_url: string | null;
  review_status: ReviewStatus;
  reviewed_at: string | null;
}

export interface FullProfile {
  student: {
    student_id: number;
    student_no: string;
    full_name: string;
    grade_year: number;
    class_name: string;
    major_track: string;
    phone: string;
    email: string;
    bio: string | null;
  };
  wide_profile: WideProfile | null;
  privacy: {
    permissions: Record<string, boolean>;
    denied_modules: string[];
    access_result: 'FULL_GRANTED' | 'PARTIAL_REDACTED' | 'DENIED';
  };
  grades: Grade[];
  competitions: CompetitionRecord[];
  research: ResearchRecord[];
  tags: StudentTag[];
}

export interface MentorBrief {
  mentor_id: number;
  full_name: string;
  title: string;
  lab_name: string;
}

export interface AccessLog {
  access_log_id: number;
  student_id: number;
  student_name?: string;
  viewer_name: string;
  accessed_modules: string;
  denied_modules: string;
  access_result: 'FULL_GRANTED' | 'PARTIAL_REDACTED' | 'DENIED';
  accessed_at: string;
}

export interface PendingTag {
  student_tag_id: number;
  student_id: number;
  student_no: string;
  student_name: string;
  major_track: string;
  tag_id: number;
  tag_name: string;
  category_name: string;
  proficiency: number;
  evidence_text: string | null;
  evidence_url: string | null;
  review_status: 'PENDING' | 'REVISION_REQUIRED';
  created_at: string;
}

export interface ReviewLog {
  review_log_id: number;
  student_tag_id: number;
  student_name: string;
  tag_name: string;
  reviewer_name: string;
  decision: Decision;
  adjusted_proficiency: number | null;
  review_comment: string;
  reviewed_at: string;
}

export interface WideState {
  approved_tag_count: number;
  pending_tag_count: number;
  is_dirty: number;
  version_no: number;
  overall_index_score?: number;
}
export interface ReviewResult {
  review_log_id: number;
  updated_tag: { review_status: ReviewStatus; proficiency: number };
  after_trigger_wide: WideState;
  refreshed_wide: WideState | null;
}

export interface FunnelRow {
  target_type: TargetType;
  target_id: number;
  target_name: string;
  impression_cnt: number;
  click_cnt: number;
  bookmark_cnt: number;
  apply_cnt: number;
  dismiss_cnt: number;
  rating_cnt: number;
}
export interface Funnel {
  summary: { impressions: number | null; clicks: number | null; bookmarks: number | null; applies: number | null; dismisses: number | null };
  funnel: FunnelRow[];
}

export interface Observatory {
  counts: { tables: number; views: number; secondary_indexes: number; triggers: number; procedures: number; functions: number };
  tables: { table_name: string; engine: string; approx_rows: number; table_comment: string }[];
  views: { view_name: string; is_updatable: string }[];
  indexes: { table_name: string; index_name: string; columns: string }[];
  triggers: { trigger_name: string; timing: string; event_type: string; table_name: string }[];
  routines: { routine_name: string; routine_type: 'PROCEDURE' | 'FUNCTION'; return_type: string | null }[];
  wide_vs_realtime: {
    student_id: number;
    full_name: string;
    wide_gpa: number;
    realtime_gpa: number;
    wide_approved_tags: number;
    realtime_approved_tags: number;
    version_no: number;
    last_refreshed_at: string;
  }[];
  explain_plans: {
    query_name: string;
    rows: { table: string; type: string; key: string | null; rows: number; Extra: string | null }[];
  }[];
}

export interface Candidate {
  student_id: number;
  student_no: string;
  full_name: string;
  grade_year: number;
  major_track: string;
  tag_match_score: number;
  academic_fit_score: number;
  research_comp_score: number;
  total_score: number;
  matched_tags_json: string[];
  latest_action: string;
  visible_gpa: number | null;
}
export interface MentorProject {
  project_id: number;
  project_code: string;
  title: string;
  project_type: string;
  difficulty_level: number;
  min_gpa_req: number;
  max_students: number;
  current_students: number;
  status: string;
  summary: string;
  required_tags_json: string[];
}
export interface MentorOverview {
  mentor: {
    full_name: string;
    lab_name: string;
    research_direction: string;
    min_gpa_req: number;
    max_mentee_quota: number;
    current_mentee_count: number;
  };
  mentor_tags: { tag_id: number; tag_name: string; required_proficiency: number; is_mandatory: number }[];
  projects: MentorProject[];
  matched_candidates: Candidate[];
}
