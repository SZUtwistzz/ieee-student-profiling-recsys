import type { RecommendationItem, ReviewStatus, TargetType } from '../types';

export const KINDS: TargetType[] = ['PROJECT', 'MENTOR', 'COMPETITION'];
export const KIND: Record<TargetType, { name: string; short: string; unit: string }> = {
  PROJECT: { name: '科研课题', short: '课题', unit: '个课题' },
  MENTOR: { name: '科研导师', short: '导师', unit: '位导师' },
  COMPETITION: { name: '学科竞赛', short: '竞赛', unit: '项竞赛' },
};

export const PROJECT_TYPE: Record<string, string> = {
  NSFC: '国家自然科学基金',
  KEY_LAB: '重点实验室课题',
  ENTERPRISE: '校企联合课题',
  UNDERGRAD_INNOVATION: '本科科研创新',
};
export const COMPETITION_LEVEL: Record<string, string> = {
  INTERNATIONAL: '国际级',
  NATIONAL: '国家级',
  PROVINCIAL: '省级',
  UNIVERSITY: '校级',
};
export const AWARD: Record<string, string> = {
  SPECIAL: '特等奖',
  FIRST: '一等奖',
  SECOND: '二等奖',
  THIRD: '三等奖',
  PARTICIPATION: '参与奖',
};

export const TAG_STATUS: Record<ReviewStatus, { label: string; mark: string }> = {
  APPROVED: { label: '已通过', mark: '' },
  PENDING: { label: '审核中', mark: 'waiting' },
  REVISION_REQUIRED: { label: '需补充', mark: 'part' },
  REJECTED: { label: '未通过', mark: 'off' },
};
/** A tag sent back for more evidence is in the same answer, but it waits for the student and not for a reviewer. */
export const needsReview = (tag: { review_status: ReviewStatus }) => tag.review_status === 'PENDING';

const ENUM = { ...PROJECT_TYPE, ...COMPETITION_LEVEL };
/** v_rec_explainable_detail joins the parts with dots, such as "NSFC · 导师:陈志强 · 难度5星". Say them as a sentence. */
export function subtitle(rec: Pick<RecommendationItem, 'target_subtitle'>): string {
  return rec.target_subtitle
    .split(' · ')
    .map((part) =>
      (ENUM[part] ?? part)
        .replace(/^导师[:：]/, '导师')
        .replace(/^主办[:：](.*)$/, '$1主办')
        .replace(/^难度(\d)星$/, '难度 $1 星')
    )
    .join('，');
}
