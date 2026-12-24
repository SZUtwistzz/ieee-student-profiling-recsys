import { useEffect } from 'react';
import { day, f1, f2, termName } from '../lib/format';
import { AWARD, COMPETITION_LEVEL, TAG_STATUS } from '../lib/labels';
import { PATH } from '../lib/paths';
import { MODULES, moduleNames } from '../lib/privacy';
import { ABILITIES } from '../lib/scoring';
import { refresh, useApi } from '../lib/store';
import type { FullProfile } from '../types';
import { Drawer } from './Dialog';
import { BoneRows, Bones, cx, Failed } from './ui';

/** One student's profile as this viewer may see it. Opening it writes a row to the access log, so it never loads ahead. */
export function ProfileDrawer({ id, name, onClose }: { id: number; name?: string; onClose: () => void }) {
  const { data, error, retry } = useApi<FullProfile>(PATH.student(id), false);
  useEffect(() => {
    if (data) void refresh(PATH.visits);
  }, [data]);
  const s = data?.student;
  return (
    <Drawer
      title={s?.full_name ?? name ?? '学生画像'}
      note={s && `${s.major_track}，${s.class_name}，学号 ${s.student_no}`}
      onClose={onClose}
      textOnly={!error}
      footer={<p className="text-13 text-ink-3">这次查看已经记入访问日志，{s?.full_name ?? '学生本人'}能看到是谁看的、看到了哪些内容。</p>}
    >
      {error && !data ? (
        <Failed what="画像" why={error} retry={retry} />
      ) : !data ? (
        <Bones>
          <BoneRows rows={9} height={48} />
        </Bones>
      ) : (
        <Profile data={data} />
      )}
    </Drawer>
  );
}

function Profile({ data }: { data: FullProfile }) {
  const { student, wide_profile: wide, privacy, tags, competitions, research, grades } = data;
  const may = (code: string) => privacy.permissions[code];
  const label = (code: string) => MODULES.find((m) => m.code === code)!.label;
  /** A part that the student did not open to this viewer says so instead of looking empty. */
  const part = (code: string, count: number, none: string, body: JSX.Element) => (
    <section className="mt-7">
      <h3 className="border-b border-line-2 pb-1 text-20">{label(code)}</h3>
      {!may(code) ? (
        <p className="py-3 text-ink-3">{student.full_name}没有对你开放这一项。</p>
      ) : count ? (
        body
      ) : (
        <p className="py-3 text-ink-3">{none}</p>
      )}
    </section>
  );

  return (
    <>
      <p className={cx('border-l-2 pl-3', privacy.denied_modules.length ? 'border-clay' : 'border-mark')}>
        {privacy.denied_modules.length
          ? `${moduleNames(privacy.denied_modules)}没有对你开放，其余内容完整。`
          : '你看到的是完整画像。'}
      </p>
      {student.bio && <p className="mt-4 text-ink-2">{student.bio}</p>}

      {wide && (
        <table className="table mt-5">
          <tbody>
            {ABILITIES.map(({ score, label: name }) => (
              <tr key={score}>
                <th scope="row" className="w-16">
                  {name}
                </th>
                <td>
                  <span className="rod">{wide[score] !== null && <i className="bead" style={{ left: `${wide[score]}%` }} />}</span>
                </td>
                <td className="n w-16">{wide[score] === null ? <span className="text-ink-3">未开放</span> : f1(wide[score]!)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}

      {part(
        'SKILL_TAGS',
        tags.length,
        '还没有申报标签。',
        <ul>
          {tags.map((t) => (
            <li key={t.student_tag_id} className="flex items-baseline justify-between gap-4 border-b border-line py-2">
              <span>
                {t.tag_name}
                {t.evidence_text && <span className="block text-13 text-ink-2">{t.evidence_text}</span>}
              </span>
              <span className="shrink-0 whitespace-nowrap text-13 text-ink-2">
                {TAG_STATUS[t.review_status].label}，熟练度 {t.proficiency}
              </span>
            </li>
          ))}
        </ul>
      )}
      {part(
        'RESEARCH',
        research.length,
        '还没有科研经历。',
        <ul>
          {research.map((r) => (
            <li key={r.res_rec_id} className="border-b border-line py-2">
              {r.project_title}
              <span className="block text-13 text-ink-2">
                {r.mentor_name}指导，{day(r.joined_at)} 加入{r.output_title && `，成果：${r.output_title}`}
              </span>
            </li>
          ))}
        </ul>
      )}
      {part(
        'COMPETITION',
        competitions.length,
        '还没有竞赛记录。',
        <ul>
          {competitions.map((c) => (
            <li key={c.comp_rec_id} className="border-b border-line py-2">
              {c.comp_name}
              <span className="block text-13 text-ink-2">
                {COMPETITION_LEVEL[c.comp_level] ?? c.comp_level}
                {AWARD[c.award_tier] ?? c.award_tier}，{day(c.award_date)}
              </span>
            </li>
          ))}
        </ul>
      )}
      {part(
        'GPA_GRADES',
        grades.length,
        '还没有成绩。',
        <>
          {wide?.gpa != null && (
            <p className="py-2">
              GPA {f2(wide.gpa)}，已修 {wide.total_credits} 学分
            </p>
          )}
          <table className="table">
            <thead>
              <tr>
                <th>课程</th>
                <th>学期</th>
                <th className="n">成绩</th>
              </tr>
            </thead>
            <tbody>
              {grades.map((g) => (
                <tr key={g.grade_id}>
                  <td>{g.course_name}</td>
                  <td className="whitespace-nowrap text-ink-2">{termName(g.term_code)}</td>
                  <td className="n">{g.numeric_score}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </>
      )}
      {part(
        'CONTACT',
        1,
        '',
        <p className="py-2">
          {student.phone}，{student.email}
        </p>
      )}
    </>
  );
}
