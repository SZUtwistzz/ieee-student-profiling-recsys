import { useEffect, useRef, useState } from 'react';
import type { EChartsCoreOption, EChartsType } from 'echarts/core';

/** ECharts takes color values, not CSS variables, so a chart reads its tokens from the page. */
export const token = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(`--${name}`).trim();

/** An ECharts drawing. The label says in words what it shows, and the exact numbers stand in a table on the same page. */
export function EChartBox({ option, label, height = 320 }: { option: EChartsCoreOption; label: string; height?: number }) {
  const box = useRef<HTMLDivElement>(null);
  const [chart, setChart] = useState<EChartsType>();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let made: EChartsType | undefined;
    let gone = false;
    import('../lib/echarts').then(
      ({ init }) => {
        if (gone) return;
        made = init(box.current!, undefined, { renderer: 'svg' });
        setChart(made);
      },
      () => setFailed(true)
    );
    const watch = new ResizeObserver(() => made?.resize());
    watch.observe(box.current!);
    return () => {
      gone = true;
      watch.disconnect();
      made?.dispose();
    };
  }, []);

  useEffect(() => {
    chart?.setOption(option, true);
  }, [chart, option]);

  if (failed) return <p className="py-6 text-ink-2">图没有加载出来，下面的表里有同样的数字。</p>;
  return (
    <div className="relative" style={{ height }}>
      {!chart && <div className="bone absolute inset-0" />}
      <div ref={box} role="img" aria-label={label} className="absolute inset-0" />
    </div>
  );
}
