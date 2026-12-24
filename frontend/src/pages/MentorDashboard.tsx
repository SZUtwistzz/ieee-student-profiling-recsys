import { BookOpen, CheckSquare, Users } from 'lucide-react';
import { ReviewQueue } from '../components/ReviewQueue';
import { Shell, type RoleProps } from '../components/Shell';
import { needsReview } from '../lib/labels';
import { PATH } from '../lib/paths';
import { useApi } from '../lib/store';
import type { MentorOverview, PendingTag } from '../types';
import { Candidates } from './mentor/Candidates';
import { Projects } from './mentor/Projects';

export default function MentorDashboard(props: RoleProps) {
  const reviews = useApi<{ pending: PendingTag[] }>(PATH.reviews);
  return (
    <Shell
      {...props}
      pages={[
        { path: '/candidates', label: '候选学生', icon: Users, view: <Candidates /> },
        { path: '/projects', label: '科研课题', icon: BookOpen, view: <Projects /> },
        { path: '/reviews', label: '标签审核', icon: CheckSquare, waiting: reviews.data?.pending.filter(needsReview).length, view: <Reviews /> },
      ]}
    />
  );
}

function Reviews() {
  const { data } = useApi<MentorOverview>(PATH.mentor);
  return (
    <ReviewQueue
      about={(name) => {
        const need = data?.mentor_tags.find((t) => t.tag_name === name);
        const projects = data?.projects.filter((p) => p.required_tags_json.includes(name)).length ?? 0;
        const wants = [need && `你要求它达到 ${need.required_proficiency} 级`, projects && `你的 ${projects} 个课题要求它`].filter(Boolean);
        return wants.join('，') || undefined;
      }}
    />
  );
}
