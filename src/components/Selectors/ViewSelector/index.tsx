'use client'

import { Radio, Tooltip } from 'antd';
import { ScheduleOutlined, DashboardOutlined } from '@ant-design/icons';
import { useMemo } from 'react';

type Props = {
  value: 'mps' | 'idr';
  onChange: (value: 'mps' | 'idr') => void;
};

const ViewSelector = ({ value, onChange }: Props) => {
  const options = useMemo(() => [
    {
      label: (
        <Tooltip title="Master Production Schedule">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <ScheduleOutlined />
            <span>MPS</span>
          </div>
        </Tooltip>
      ),
      value: 'mps',
    },
    {
      label: (
        <Tooltip title="Inventory Dashboard Report">
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <DashboardOutlined />
            <span>IDR</span>
          </div>
        </Tooltip>
      ),
      value: 'idr',
    },
  ], []);

  return (
    <Radio.Group
        options={options}
        onChange={(e) => onChange(e.target.value)}
        value={value}
        optionType="button"
        buttonStyle="outline"
        size="small"
        className="rounded-radio-group"
      />
  );
};

export default ViewSelector;


