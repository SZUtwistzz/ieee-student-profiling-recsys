export type UserRole = 'ADMIN' | 'STUDENT' | 'MENTOR';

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
  overall_index_score: number;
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
  target_type: 'MENTOR' | 'PROJECT' | 'COMPETITION';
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
  target_type: 'MENTOR' | 'PROJECT' | 'COMPETITION';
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
}
