import { Compass, Eye, Tags as TagsIcon, UserRound } from 'lucide-react';
import { Shell, type RoleProps } from '../components/Shell';
import { Privacy } from './student/Privacy';
import { Profile } from './student/Profile';
import { Recommendations } from './student/Recommendations';
import { Tags } from './student/Tags';

export default function StudentDashboard(props: RoleProps) {
  return (
    <Shell
      {...props}
      pages={[
        { path: '/profile', label: '个人画像', icon: UserRound, view: <Profile id={props.user.student_id!} /> },
        { path: '/recommendations', label: '科研推荐', icon: Compass, view: <Recommendations /> },
        { path: '/tags', label: '标签管理', icon: TagsIcon, view: <Tags /> },
        { path: '/privacy', label: '隐私与访问', icon: Eye, view: <Privacy /> },
      ]}
    />
  );
}
