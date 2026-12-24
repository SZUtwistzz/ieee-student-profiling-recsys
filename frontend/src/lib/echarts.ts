import { LineChart, RadarChart } from 'echarts/charts';
import { GridComponent, RadarComponent, TooltipComponent } from 'echarts/components';
import { init, use } from 'echarts/core';
import { LabelLayout } from 'echarts/features';
import { SVGRenderer } from 'echarts/renderers';

// Only what the two charts on the profile page need. This file is downloaded when the first chart appears.
use([LineChart, RadarChart, GridComponent, RadarComponent, TooltipComponent, LabelLayout, SVGRenderer]);
export { init };
