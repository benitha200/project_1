import React from "react";
import { Skeleton, Table } from "antd";

interface SupplyTableShimmerProps {
  rows?: number;
  columns?: number;
}

const SupplyTableShimmer: React.FC<SupplyTableShimmerProps> = ({ 
  rows = 8, 
  columns = 12 
}) => {
  // Create shimmer columns that match the supply table structure
  const shimmerColumns = [
    {
      title: 'Planning Metrics',
      dataIndex: 'row_title',
      key: 'row_title',
      width: 200,
      fixed: 'left' as const,
      render: () => (
        <Skeleton.Input 
          active 
          size="small" 
          style={{ width: '80%', height: 20 }} 
        />
      ),
    },
    {
      title: 'Initial',
      dataIndex: 'initial',
      key: 'initial',
      width: 100,
      fixed: 'left' as const,
      render: () => (
        <Skeleton.Input 
          active 
          size="small" 
          style={{ width: '60%', height: 20 }} 
        />
      ),
    },
    ...Array.from({ length: columns - 2 }, (_, i) => ({
      title: `D${i + 1}`,
      dataIndex: `d${i + 1}`,
      key: `d${i + 1}`,
      width: 100,
      render: () => (
        <Skeleton.Input 
          active 
          size="small" 
          style={{ width: '70%', height: 20 }} 
        />
      ),
    })),
  ];

  // Create shimmer data rows
  const shimmerData = Array.from({ length: rows }, (_, i) => ({
    key: `shimmer-row-${i}`,
    row_title: '',
    initial: '',
    ...Object.fromEntries(
      Array.from({ length: columns - 2 }, (_, j) => [`d${j + 1}`, ''])
    ),
  }));

  return (
    <div className="supply-planning-table-shimmer">
      {/* Header shimmer */}
      <div className="flex justify-end mb-2">
        <Skeleton.Button 
          active 
          size="default" 
          style={{ width: 140, height: 32 }} 
        />
      </div>

      {/* Table shimmer */}
      <Table
        columns={shimmerColumns}
        dataSource={shimmerData}
        pagination={false}
        scroll={{ x: 'max-content' }}
        className="supply-planning-table"
        showHeader={true}
      />

      {/* Planning Parameters shimmer */}
      <div className="mt-4 p-4 bg-gray-50 rounded-md">
        <Skeleton.Input 
          active 
          size="default" 
          style={{ width: 180, height: 24, marginBottom: 16 }} 
        />
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          <div className="space-y-2">
            <Skeleton.Input 
              active 
              size="small" 
              style={{ width: '100%', height: 16 }} 
            />
            <Skeleton.Input 
              active 
              size="small" 
              style={{ width: '90%', height: 16 }} 
            />
          </div>
          <div className="space-y-2">
            <Skeleton.Input 
              active 
              size="small" 
              style={{ width: '95%', height: 16 }} 
            />
            <Skeleton.Input 
              active 
              size="small" 
              style={{ width: '85%', height: 16 }} 
            />
          </div>
        </div>
      </div>

      {/* Footer shimmer */}
      <div className="flex justify-between my-2 px-3">
        <Skeleton.Input 
          active 
          size="small" 
          style={{ width: 200, height: 14 }} 
        />
      </div>
    </div>
  );
};

export default SupplyTableShimmer;

