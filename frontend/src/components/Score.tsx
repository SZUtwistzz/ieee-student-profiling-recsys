import { f1, f2, pct } from '../lib/format';
import { breakDown } from '../lib/scoring';
import { cx } from './ui';

export interface Line {
  label: string;
  score: number;
  weight: number;
}

/** What a total is made of, on a line from 0 to 100. The numbers stand beside it. */
export const Stack = ({ parts, abilities }: { parts: number[]; abilities?: boolean }) => (
  <span className={cx('stack', abilities && 'abilities')} aria-hidden>
    {parts.map((part, i) => (
      <i key={i} hidden={!part} style={{ width: `${part}%` }} />
    ))}
  </span>
);

/** One score and its place on a line from 0 to 100, or the reason why there is none. */
export const Rod = ({ value, none = '未开放', keyed }: { value: number | null; none?: string; keyed?: boolean }) =>
  value === null ? (
    <span className="whitespace-nowrap text-13 text-ink-3">{none}</span>
  ) : (
    <span className="block">
      <span className="block text-13">{f1(value)}</span>
      <span className="rod">
        <i className={cx('bead', keyed && 'key')} style={{ left: `${value}%` }} />
      </span>
    </span>
  );

/** Names the colors of the bar and gives the weights. */
export const StackKey = ({ lines }: { lines: Omit<Line, 'score'>[] }) => (
  <ul className="parts flex flex-wrap gap-x-4 gap-y-1 text-13 text-ink-2">
    {lines.map((l) => (
      <li key={l.label} className="inline-flex items-center gap-1.5 whitespace-nowrap">
        <i className="part" />
        {l.label} {pct(l.weight)}
      </li>
    ))}
  </ul>
);

/** Score × weight, line by line, and the total they add up to. */
export function ScoreLines({ lines, total, abilities }: { lines: Line[]; total: string; abilities?: boolean }) {
  const sum = breakDown(lines);
  return (
    <table className="table">
      <thead className="sr-only">
        <tr>
          <th>项目</th>
          <th>得分乘以权重</th>
          <th>贡献</th>
        </tr>
      </thead>
      <tbody className={cx('parts', abilities && 'abilities')}>
        {lines.map((l, i) => (
          <tr key={l.label}>
            <th scope="row">
              <span className="inline-flex items-center gap-2 whitespace-nowrap">
                <i className="part" />
                {l.label}
              </span>
            </th>
            <td className="n text-ink-2">
              {f2(l.score)} × {pct(l.weight)}
            </td>
            <td className="n">{f2(sum.parts[i])}</td>
          </tr>
        ))}
      </tbody>
      <tfoot>
        <tr className="font-medium">
          <th scope="row" className="!border-b-0 !font-medium">
            {total}
          </th>
          <td className="!border-b-0" />
          <td className="n !border-b-0">{f2(sum.total)}</td>
        </tr>
      </tfoot>
    </table>
  );
}
