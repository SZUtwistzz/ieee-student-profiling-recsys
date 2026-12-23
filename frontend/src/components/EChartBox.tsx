import { useEffect, useRef } from 'react';
import * as echarts from 'echarts';

export const EDITORIAL_PALETTE = ['#D97757', '#3D6B59', '#4A5568', '#9A6B2F', '#87867F'];

interface EChartBoxProps {
  option: echarts.EChartsCoreOption;
  height?: number;
  className?: string;
}

export function EChartBox({ option, height = 300, className = '' }: EChartBoxProps) {
  const containerRef = useRef<HTMLDivElement | null>(null);
  const chartRef = useRef<echarts.ECharts | null>(null);

  useEffect(() => {
    if (!containerRef.current) return;
    const chart = echarts.init(containerRef.current, undefined, { renderer: 'canvas' });
    chartRef.current = chart;

    const ro = new ResizeObserver(() => {
      chart.resize();
    });
    ro.observe(containerRef.current);

    return () => {
      ro.disconnect();
      chart.dispose();
      chartRef.current = null;
    };
  }, []);

  useEffect(() => {
    if (chartRef.current) {
      chartRef.current.setOption(
        {
          color: EDITORIAL_PALETTE,
          textStyle: {
            fontFamily: '"Inter", -apple-system, BlinkMacSystemFont, "PingFang SC", sans-serif',
            color: '#5E5D59',
          },
          ...option,
        },
        true
      );
    }
  }, [option]);

  return <div ref={containerRef} style={{ height }} className={`w-full ${className}`} />;
}
