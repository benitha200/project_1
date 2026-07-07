'use client'

import {
  BarChart as RechartsBarChart,
  Bar,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  Legend,
  ResponsiveContainer,
  Cell,
  ReferenceLine,
} from 'recharts';
import { Empty } from 'antd';
import { IInventoryOptimizationChartData } from 'lib/typings';

type Props = {
  data: IInventoryOptimizationChartData | null;
  currencyMode?: 'usd';
};

const formatValue = (value: number, currencyMode?: 'usd') => {
  if (currencyMode === 'usd') {
    return Math.abs(value).toLocaleString(undefined, {
      style: 'currency',
      currency: 'USD',
      maximumFractionDigits: 0,
    });
  }
  return Math.abs(value).toLocaleString();
};

const InventoryOptimizationBarChart = ({ data, currencyMode }: Props) => {
  if (!data) {
    return <Empty description="Select items to view chart" className="py-8" />;
  }

  const saving = data.actualInventory - data.rightSizeInventory;
  // Dynamic max value: use actual inventory value plus 10% padding, minimum 100
  const maxVal = data.actualInventory;

  // Waterfall: Actual (grey) → Saving (blue, negative) → Right size (green)
  // pv = transparent base so bar "floats", uv = visible bar value
  const chartData = [
    { name: 'Actual', pv: 0, uv: data.actualInventory },
    { name: 'Saving', pv: data.actualInventory, uv: -saving },
    { name: 'Right size', pv: data.rightSizeInventory, uv: -data.rightSizeInventory },
  ];

  const customTooltip = ({ active, payload }: any) => {
    if (!active || !payload?.length) return null;
    const labels: Record<string, string> = {
      Actual: 'Actual Inventory',
      Saving: 'Saving',
      'Right size': 'Right size inventory',
    };
    const item = payload[0];
    const val = item.payload.uv;
    const label = labels[item.payload.name] ?? item.payload.name;
    return (
      <div className="bg-white dark:bg-gray-800 px-3 py-2 rounded border shadow text-sm">
        <div className="font-medium">{label}</div>
        <div className="text-gray-600 dark:text-gray-400">
          {formatValue(val, currencyMode)}
        </div>
      </div>
    );
  };

  return (
    <ResponsiveContainer width="100%" height={300}>
      <RechartsBarChart
        data={chartData}
        margin={{ top: 20, right: 30, left: 20, bottom: 5 }}
        barGap={8}
      >
        <CartesianGrid strokeDasharray="3 3" />
        <XAxis dataKey="name" />
        <YAxis
          domain={[0, maxVal]}
          label={
            currencyMode === 'usd'
              ? {
                  value: 'USD ($)',
                  angle: -90,
                  position: 'insideLeft',
                }
              : undefined
          }
        />
        <Tooltip content={customTooltip} />
        <Legend
          payload={[
            { value: 'Actual Inventory', type: 'square', color: '#9ca3af' },
            { value: 'Saving', type: 'square', color: '#3b82f6' },
            { value: 'Right size inventory', type: 'square', color: '#22c55e' },
          ]}
        />
        {/* Dotted reference lines at key levels */}
        <ReferenceLine y={data.actualInventory} stroke="#94a3b8" strokeDasharray="5 5" strokeWidth={1} />
        <ReferenceLine y={data.rightSizeInventory} stroke="#94a3b8" strokeDasharray="5 5" strokeWidth={1} />
        {/* Transparent base for floating effect */}
        <Bar dataKey="pv" stackId="a" fill="transparent" legendType="none" />
        <Bar dataKey="uv" stackId="a" legendType="none">
          {chartData.map((entry, index) => (
            <Cell
              key={index}
              fill={
                entry.name === 'Actual'
                  ? '#9ca3af'
                  : entry.name === 'Saving'
                    ? '#3b82f6'
                    : '#22c55e'
              }
            />
          ))}
        </Bar>
      </RechartsBarChart>
    </ResponsiveContainer>
  );
};

export default InventoryOptimizationBarChart;
