'use client'

import {
  CategoryScale,
  Chart as ChartJS,
  LineElement,
  LinearScale,
  PointElement,
  Title,
} from 'chart.js';

import React, { useState } from 'react';
import { Skeleton, Button } from 'antd';
import { FullscreenOutlined } from '@ant-design/icons';
import { IChartLine } from "lib/typings";
import ReusableDemandChart from './ReusableDemandChart';
import FullScreenDialog from '../../../Dialog/FullScreenDialog';

ChartJS.register(
  CategoryScale,
  LinearScale,
  PointElement,
  LineElement,
  Title,
);

export const options = {
  responsive: true,
  plugins: {
    legend: {
      position: 'top' as const,
    },
  },
};

interface DemandChartProps {
  columns: string[];
  graphData: IChartLine;
  loading?: boolean;
}

const DemandChart = ({ columns, graphData, loading = false }: DemandChartProps) => {
  const [fullscreen, setFullscreen] = useState(false);
  if (loading) {
    return <Skeleton />;
  }

  // Extract x-axis keys for the chart (skip row_title)
  const xAxisKeys = columns
    .filter(col => col !== 'row_title')
    .map(col => col);

  return (
    <div style={{ position: 'relative' }}>
      <Button
        icon={<FullscreenOutlined />}
        style={{ position: 'absolute', right: 0, top: 0, zIndex: 2 }}
        onClick={() => setFullscreen(true)}
        size="small"
      >
        Full Screen
      </Button>
      <ReusableDemandChart columns={xAxisKeys} graphData={graphData} height={300} />
      <FullScreenDialog
        open={fullscreen}
        onClose={() => setFullscreen(false)}
        title='Demand Planning Chart'
      >
        <ReusableDemandChart columns={xAxisKeys} graphData={graphData} height='100%' />
      </FullScreenDialog>
    </div>
  );
};

export default DemandChart;
