import React from "react";
import { Skeleton, Table } from "antd";

interface SupplyChainTableShimmerProps {
  rows?: number;
  columns?: number;
}

const SupplyChainTableShimmer: React.FC<SupplyChainTableShimmerProps> = ({ 
  rows: _rows = 11, 
  columns = 25 
}) => {
  // Create shimmer columns that match the supply chain table structure
  const shimmerColumns = [
    {
      title: 'Planning Metrics',
      dataIndex: 'row_title',
      key: 'row_title',
      width: 150,
      fixed: 'left' as const,
      render: () => (
        <Skeleton.Input 
          active 
          size="small" 
          style={{ width: '100%', height: 20 }} 
        />
      ),
    },
    {
      title: 'INITIAL',
      dataIndex: 'initial',
      key: 'initial',
      width: 80,
      fixed: 'left' as const,
      render: () => (
        <Skeleton.Input 
          active 
          size="small" 
          style={{ width: '50%', height: 20 }} 
        />
      ),
    },
    ...Array.from({ length: columns - 2 }, (_, i) => ({
      title: `25.APR`,
      dataIndex: `col_${i}`,
      key: `col_${i}`,
      width: 60,
      render: () => (
        <Skeleton.Input 
          active 
          size="small" 
          style={{ width: '60%', height: 20 }} 
        />
      ),
    })),
  ];

  // Create shimmer data rows that match the supply chain table structure
  const shimmerData = [
    { key: 'shimmer-forecast', row_title: '', initial: '' },
    { key: 'shimmer-sales-orders', row_title: '', initial: '' },
    { key: 'shimmer-distribution-demand', row_title: '', initial: '' },
    { key: 'shimmer-dependent-demand', row_title: '', initial: '' },
    { key: 'shimmer-total-demand', row_title: '', initial: '' },
    { key: 'shimmer-planned-receipt', row_title: '', initial: '' },
    { key: 'shimmer-confirmed-receipt', row_title: '', initial: '' },
    { key: 'shimmer-committed-orders', row_title: '', initial: '' },
    { key: 'shimmer-total-receipts', row_title: '', initial: '' },
    { key: 'shimmer-projected-inventory', row_title: '', initial: '' },
    { key: 'shimmer-days-coverage', row_title: '', initial: '' },
  ].map((row, _index) => ({
    ...row,
    ...Object.fromEntries(
      Array.from({ length: columns - 2 }, (_, j) => [`col_${j}`, ''])
    ),
  }));

  return (
    <div className="supply-chain-table-shimmer">
      {/* Header shimmer */}
      <div className="flex flex-row justify-start gap-1 mb-2">
        <Skeleton.Button 
          active 
          size="default" 
          style={{ width: 400, height: 32 }} 
        />
        <Skeleton.Button 
          active 
          size="default" 
          style={{ width: 200, height: 32 }} 
        />
      </div>

      {/* Table shimmer */}
      <Table
        columns={shimmerColumns}
        dataSource={shimmerData}
        pagination={false}
        scroll={{ x: 'max-content' }}
        className="supply-chain-table"
        showHeader={true}
        style={{
          border: '1px solid #d1d5db',
          borderRadius: '6px',
        }}
      />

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

export default SupplyChainTableShimmer;

