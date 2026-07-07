'use client'

import { Table } from 'antd';
import { memo } from 'react';
import { IInventoryOptimizationTableRow } from 'lib/typings';

type Props = {
  dataSource: IInventoryOptimizationTableRow[];
  loading?: boolean;
};

const HeaderCell = ({ children }: { children: string }) => (
  <span className="text-xs font-medium">{children}</span>
);

const columns = [
  {
    title: <HeaderCell>Stock Type</HeaderCell>,
    dataIndex: 'row_title',
    key: 'row_title',
    width: 140,
    align: 'left' as const,
    onHeaderCell: () => ({ className: '!text-left' }),
    render: (val: string) => <span className="font-bold">{val}</span>,
  },
  {
    title: <HeaderCell>Actuals</HeaderCell>,
    dataIndex: 'actuals',
    key: 'actuals',
    width: 100,
    align: 'center' as const,
  },
  {
    title: <HeaderCell>Rightsized</HeaderCell>,
    dataIndex: 'rightsized',
    key: 'rightsized',
    width: 100,
    align: 'center' as const,
  },
  {
    title: <HeaderCell>Savings</HeaderCell>,
    dataIndex: 'savings',
    key: 'savings',
    width: 100,
    align: 'center' as const,
  },
  {
    title: <HeaderCell>Remaining Potential</HeaderCell>,
    dataIndex: 'remainingPotential',
    key: 'remainingPotential',
    width: 140,
    align: 'center' as const,
  },
];

const InventoryOptimizationTable = ({ dataSource, loading }: Props) => {
  return (
    <Table<IInventoryOptimizationTableRow>
      dataSource={dataSource}
      columns={columns}
      pagination={false}
      scroll={{ x: '100%' }}
      loading={loading}
      rowKey="key"
      rowClassName={(record) => record.className ?? ''}
      className="inventory-optimization-table"
    />
  );
};

export default memo(InventoryOptimizationTable, (prevProps, nextProps) => {
  return (
    prevProps.dataSource === nextProps.dataSource &&
    prevProps.loading === nextProps.loading
  );
});
