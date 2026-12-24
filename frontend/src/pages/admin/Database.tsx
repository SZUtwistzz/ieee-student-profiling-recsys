import { useEffect, type ReactNode } from 'react';
import { Bones, BoneRows, Button, Code, cx, Failed, Problem, Say, Section, Title, useAction } from '../../components/ui';
import { agrees, trustTitle } from '../../lib/board';
import { f2, minute } from '../../lib/format';
import { PATH } from '../../lib/paths';
import { load, useApi } from '../../lib/store';
import type { Observatory } from '../../types';

const PAGE = '数据库观测台';
const COUNTS = [
  ['tables', '表'],
  ['views', '视图'],
  ['secondary_indexes', '二级索引'],
  ['triggers', '触发器'],
  ['procedures', '存储过程'],
  ['functions', '函数'],
] as const;

export function Database() {
  const { data, error, retry } = useApi<Observatory>(PATH.observatory);
  const again = useAction(() => load(PATH.observatory));
  // A link that ends in #check opens this page before there is anything to scroll to.
  const ready = Boolean(data);
  useEffect(() => {
    if (ready && location.hash) document.getElementById(location.hash.slice(1))?.scrollIntoView();
  }, [ready]);

  return (
    <div className="mx-auto max-w-[1080px]">
      <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-4">
        <div>
          <Title page={PAGE} />
          <p className="mt-2 text-ink-2">表、视图和触发器读自 information_schema，执行计划由 MySQL 当场给出。</p>
        </div>
        <Button busy={again.busy} onClick={() => void again.run()}>
          {again.busy ? '正在读取' : '重新读取'}
        </Button>
      </div>
      {!data ? (
        <div className="mt-8">
          {error ? (
            <Failed what="数据库的信息" why={error} retry={retry} />
          ) : (
            <Bones>
              <BoneRows rows={9} height={56} />
            </Bones>
          )}
        </div>
      ) : (
        <>
          {error && (
            <div className="mt-4">
              <Problem>没有重新读到，{error}。现在看到的是上一次的结果。</Problem>
            </div>
          )}
          <dl className="mt-8 grid grid-cols-3 gap-y-5 md:grid-cols-6">
            {COUNTS.map(([key, label]) => (
              <div key={key} className="border-l border-line-2 pl-4">
                <dt className="text-13 text-ink-2">{label}</dt>
                <dd className="font-serif text-40">{data.counts[key]}</dd>
              </div>
            ))}
          </dl>
          <Check rows={data.wide_vs_realtime} />
          <Plans plans={data.explain_plans} />
          <Objects data={data} />
          <Tables tables={data.tables} />
        </>
      )}
    </div>
  );
}

/** The stored wide table against the view that computes the same numbers from the base tables. */
function Check({ rows }: { rows: Observatory['wide_vs_realtime'] }) {
  return (
    <Section
      id="check"
      title={<Say>{trustTitle(rows)}</Say>}
      source="画像宽表是 student_profile_wide，由存储过程写入。实时视图是 v_student_profile_realtime，每次查询都从成绩和标签表重新计算。"
    >
      <table className="table table-cards">
        <thead>
          <tr>
            <th>学生</th>
            <th className="n">宽表 GPA</th>
            <th className="n">视图 GPA</th>
            <th className="n">宽表标签</th>
            <th className="n">视图标签</th>
            <th className="n">版本</th>
            <th>刷新时间</th>
            <th>核对</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => {
            const same = agrees(r);
            return (
              <tr key={r.student_id} className={cx(!same && 'bg-linen')}>
                <th scope="row" data-title="wide">
                  {r.full_name}
                </th>
                <td className="n" data-label="宽表 GPA">
                  {f2(r.wide_gpa)}
                </td>
                <td className="n" data-label="视图 GPA">
                  {f2(r.realtime_gpa)}
                </td>
                <td className="n" data-label="宽表标签">
                  {r.wide_approved_tags}
                </td>
                <td className="n" data-label="视图标签">
                  {r.realtime_approved_tags}
                </td>
                <td className="n" data-label="版本">
                  {r.version_no}
                </td>
                <td className="whitespace-nowrap text-ink-2 max-md:col-span-2" data-label="刷新时间">
                  {minute(r.last_refreshed_at)}
                </td>
                <td className="text-13" data-label="核对">
                  <span className="marked">
                    <i className={cx('bead', !same && 'waiting')} />
                    {same ? '一致' : '不一致'}
                  </span>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </Section>
  );
}

type Plan = Observatory['explain_plans'][number]['rows'][number];
/** Reads one line of EXPLAIN aloud. */
function plainly({ key, rows, Extra }: Plan): string {
  const extra = Extra ?? '';
  return [
    key ? '用到索引' : '没有用到索引',
    `估计读 ${rows} 行`,
    /Using filesort/.test(extra) ? '要额外排序' : '不用额外排序',
    /Using index(?! condition)/.test(extra) && '只读索引就够，不回表',
    /Using temporary/.test(extra) && '要建临时表',
  ]
    .filter(Boolean)
    .join('，');
}
function Plans({ plans }: { plans: Observatory['explain_plans'] }) {
  const all = plans.flatMap((p) => p.rows);
  const indexed = all.filter((r) => r.key).length;
  return (
    <Section
      title={indexed === all.length ? `${plans.length} 条查询都用到了索引` : `${plans.length} 条查询里，${all.length - indexed} 处没有用到索引`}
      source="来自 /api/observatory/summary，后端每次请求都执行 EXPLAIN。估计行数由优化器给出，不是实际读取的行数。"
    >
      <div className="space-y-6">
        {plans.map((plan) => (
          <div key={plan.query_name}>
            <h3 className="text-body">{plan.query_name.replace(/\s*\(.*\)$/, '')}</h3>
            {plan.rows.map((r) => (
              <p key={r.table} className="text-13 text-ink-2">
                {plainly(r)}
              </p>
            ))}
            <table className="table table-stack mt-1 [&_td]:font-mono [&_td]:!text-12">
              <thead>
                <tr>
                  <th className="md:w-[24%]">table</th>
                  <th className="md:w-[10%]">type</th>
                  <th className="md:w-[30%]">key</th>
                  <th className="n md:w-[8%]">rows</th>
                  <th>Extra</th>
                </tr>
              </thead>
              <tbody>
                {plan.rows.map((r) => (
                  <tr key={r.table}>
                    <td data-label="table">{r.table}</td>
                    <td data-label="type">{r.type}</td>
                    <td data-label="key">{r.key ?? '无'}</td>
                    <td className="n" data-label="rows">
                      {r.rows}
                    </td>
                    <td data-label="Extra">{r.Extra ?? '无'}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ))}
      </div>
    </Section>
  );
}

const EVENT: Record<string, string> = { INSERT: '新增', UPDATE: '更新', DELETE: '删除' };
function Objects({ data }: { data: Observatory }) {
  return (
    <Section title="触发器、存储例程、索引和视图" source="来自 /api/observatory/summary（information_schema）。">
      <div className="grid gap-x-14 gap-y-8 md:grid-cols-2">
        <Names
          title="触发器"
          items={data.triggers.map((t) => [t.trigger_name, `${t.table_name} ${EVENT[t.event_type] ?? t.event_type}一行${t.timing === 'AFTER' ? '之后' : '之前'}`])}
        />
        <Names
          title="存储过程和函数"
          items={data.routines.map((r) => [r.routine_name, r.routine_type === 'FUNCTION' ? `函数，返回 ${r.return_type}` : '存储过程'])}
        />
        <Names title="二级索引" items={data.indexes.map((x) => [x.index_name, `${x.table_name}（${x.columns}）`])} />
        <Names title="视图" items={data.views.map((v) => [v.view_name, v.is_updatable === 'YES' ? '可以更新' : '只读'])} />
      </div>
    </Section>
  );
}
const Names = ({ title, items }: { title: string; items: [string, ReactNode][] }) => (
  <div>
    <h3 className="border-b border-line-2 pb-1 text-body">
      {title} {items.length} 个
    </h3>
    <ul>
      {items.map(([name, note]) => (
        <li key={name} className="border-b border-line py-2">
          <Code>{name}</Code>
          <span className="block break-words text-13 text-ink-2">{note}</span>
        </li>
      ))}
    </ul>
  </div>
);

function Tables({ tables }: { tables: Observatory['tables'] }) {
  // The comments carry the number of the table in the design document: "7. 学生课程成绩表".
  const list = tables
    .map((t) => ({ ...t, no: parseInt(t.table_comment, 10) || Infinity, about: t.table_comment.replace(/^\d+\.\s*/, '') }))
    .sort((a, b) => a.no - b.no);
  const engines = [...new Set(tables.map((t) => t.engine))];
  return (
    <Section
      title={engines.length === 1 ? `${tables.length} 张表，全部使用 ${engines[0]}` : `${tables.length} 张表`}
      source="说明是建表时写的注释，顺序和注释里的编号一致。行数是 InnoDB 的估计值，和实际可能差几行。"
    >
      <ul className="gap-x-14 border-t border-line-2 md:columns-2">
        {list.map((t) => (
          <li key={t.table_name} className="flex break-inside-avoid items-baseline justify-between gap-4 border-b border-line py-2">
            <span className="min-w-0">
              {t.about}
              <span className="block">
                <Code>{t.table_name}</Code>
              </span>
            </span>
            <span className="shrink-0 text-13 text-ink-2">约 {t.approx_rows} 行</span>
          </li>
        ))}
      </ul>
    </Section>
  );
}
