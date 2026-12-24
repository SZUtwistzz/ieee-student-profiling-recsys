import { useMemo } from 'react';
import { CheckSquare, Database as DatabaseIcon, Network, SlidersHorizontal } from 'lucide-react';
import { ReviewQueue } from '../components/ReviewQueue';
import { Shell, type RoleProps } from '../components/Shell';
import { needsReview } from '../lib/labels';
import { PATH } from '../lib/paths';
import { demandOf } from '../lib/scoring';
import { useApi, useApis } from '../lib/store';
import type { PendingTag, RecommendationItem, WideProfile } from '../types';
import { Board } from './admin/Board';
import { Database } from './admin/Database';
import { Weights } from './admin/Weights';

export default function AdminDashboard(props: RoleProps) {
  const reviews = useApi<{ pending: PendingTag[] }>(PATH.reviews);
  return (
    <Shell
      {...props}
      pages={[
        { path: '/board', label: '供需图谱', icon: Network, view: <Board /> },
        { path: '/reviews', label: '标签审核', icon: CheckSquare, waiting: reviews.data?.pending.filter(needsReview).length, view: <Reviews /> },
        { path: '/weights', label: '推荐配置', icon: SlidersHorizontal, view: <Weights /> },
        { path: '/database', label: '数据库观测台', icon: DatabaseIcon, view: <Database /> },
      ]}
    />
  );
}

function Reviews() {
  const wide = useApi<{ students: WideProfile[] }>(PATH.students);
  const students = wide.data?.students;
  const recs = useApis<{ recommendations: RecommendationItem[] }>((students ?? []).map((s) => PATH.recommendations(s.student_id)));
  const demand = useMemo(() => demandOf(recs.data?.flatMap((r) => r.recommendations) ?? []), [recs.data]);
  return (
    <ReviewQueue
      showIndex
      about={(name) => {
        if (!recs.data || !students) return;
        const have = students.filter((s) => s.approved_tags_json.some((t) => t.tag_name === name)).length;
        return `${demand.get(name) ?? 0} 个机会要求它，${have ? `${have} 名学生已经具备` : '还没有学生具备'}`;
      }}
    />
  );
}
