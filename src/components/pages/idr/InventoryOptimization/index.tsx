'use client'

import { memo, useCallback, useMemo, useState } from 'react';
import { Button, Tabs } from 'antd';
import { DownloadOutlined } from '@ant-design/icons';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import EmptyState from 'components/EmptyState';
import useInventoryOptimization, { IInventoryOptimizationItem } from 'lib/Hooks/useInventoryOptimization';
import { IInventoryOptimizationTableRow } from 'lib/typings';
import InventoryOptimizationTable from './Table';
import InventoryOptimizationBarChart from './BarChart';

type Props = {
  selectedItemIds: string[];
  horizon?: string[]; // Kept for export filename; API uses current_date
};

const toExportRows = (rows: IInventoryOptimizationTableRow[]) =>
  rows.map((r) => ({
    'Stock Type': r.row_title,
    Actuals: r.actuals,
    Rightsized: r.rightsized,
    Savings: r.savings,
    'Remaining Potential': r.remainingPotential,
  }));

const sheetName = (id: string) => id.slice(0, 31); // Excel sheet names max 31 chars

const OptimizationItemSection = memo(({ item }: { item: IInventoryOptimizationItem }) => (
  <div className="idr-optimization-section flex flex-col gap-4 w-full">
    <h3 className="text-sm font-semibold m-0">{item.supplyPlanningItemId}</h3>
    <div className="idr-optimization-content flex flex-col lg:flex-row gap-4 w-full">
      <div className="idr-optimization-table w-full lg:w-3/5">
        <InventoryOptimizationTable dataSource={item.tableData} loading={false} />
      </div>
      <div className="idr-optimization-chart w-full lg:w-2/5">
        <InventoryOptimizationBarChart data={item.chartData} />
      </div>
    </div>
  </div>
));
OptimizationItemSection.displayName = 'OptimizationItemSection';

const InventoryOptimization = ({ selectedItemIds, horizon }: Props) => {
  const {
    items,
    isLoading,
    isFetching,
    error,
  } = useInventoryOptimization(selectedItemIds);

  const handleExport = useCallback(() => {
    if (!items.length) return;
    const wb = XLSX.utils.book_new();

    // Summary sheet: array of all items with chart data (Actual, Right size, Saving)
    const summaryData = items.map((item) => {
      const totalRow = item.tableData.find((r) => r.key === 'total');
      return {
        'Supply Planning Item': item.supplyPlanningItemId,
        'Actual Inventory': item.chartData?.actualInventory ?? totalRow?.actuals ?? 0,
        'Right Size Inventory': item.chartData?.rightSizeInventory ?? totalRow?.rightsized ?? 0,
        Saving: item.chartData?.saving ?? totalRow?.savings ?? 0,
      };
    });
    const summaryWs = XLSX.utils.json_to_sheet(summaryData);
    XLSX.utils.book_append_sheet(wb, summaryWs, 'Summary');

    // Per-item sheets: chart summary (graph data) + table
    items.forEach((item) => {
      const ws = XLSX.utils.aoa_to_sheet([
        ...(item.chartData
          ? [
              ['Chart Summary', ''],
              ['Actual Inventory', item.chartData.actualInventory],
              ['Right size inventory', item.chartData.rightSizeInventory],
              ['Saving', item.chartData.saving],
              [],
            ]
          : []),
        ['Stock Type', 'Actuals', 'Rightsized', 'Savings', 'Remaining Potential'],
        ...toExportRows(item.tableData).map((r) => [r['Stock Type'], r.Actuals, r.Rightsized, r.Savings, r['Remaining Potential']]),
      ]);
      XLSX.utils.book_append_sheet(wb, ws, sheetName(item.supplyPlanningItemId));
    });

    const payload = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
    const dateSuffix = horizon?.length === 2 ? `${horizon[0]}-${horizon[1]}` : new Date().toISOString().slice(0, 10);
    const filename = `Inventory-Optimization-${dateSuffix}.xlsx`;
    saveAs(new Blob([payload], { type: 'application/octet-stream' }), filename);
  }, [items, horizon]);

  const [activeView, setActiveView] = useState<'individual' | 'grouped'>('individual');

  const hasSelection = selectedItemIds?.length > 0;

  const groupedTableAndChart = useMemo(() => {
    if (!items.length) {
      return {
        tableData: [] as IInventoryOptimizationTableRow[],
        chartData: null,
      };
    }

    // Aggregate each stock type row + total across all selected items
    const groupedByKey: Record<string, IInventoryOptimizationTableRow> = {};

    items.forEach((item) => {
      item.tableData.forEach((row) => {
        if (!groupedByKey[row.key]) {
          groupedByKey[row.key] = {
            ...row,
            actuals: 0,
            rightsized: 0,
            savings: 0,
            remainingPotential: 0,
          };
        }
        groupedByKey[row.key].actuals += row.actuals;
        groupedByKey[row.key].rightsized += row.rightsized;
        groupedByKey[row.key].savings += row.savings;
        groupedByKey[row.key].remainingPotential += row.remainingPotential;
      });
    });

    // Preserve original row order from first item (Cycle, Safety, Pipe, Event, Total)
    const firstTable = items[0]?.tableData ?? [];
    const aggregatedRows: IInventoryOptimizationTableRow[] = firstTable
      .map((row) => groupedByKey[row.key])
      .filter(Boolean);

    const chartData =
      items.reduce(
        (acc, item) => {
          if (!item.chartData) return acc;
          acc.actualInventory += item.chartData.actualInventory;
          acc.rightSizeInventory += item.chartData.rightSizeInventory;
          acc.saving += item.chartData.saving;
          return acc;
        },
        { actualInventory: 0, rightSizeInventory: 0, saving: 0 }
      ) || null;

    const hasChartValues = chartData && (chartData.actualInventory || chartData.rightSizeInventory || chartData.saving);

    return {
      tableData: aggregatedRows,
      chartData: hasChartValues ? chartData : null,
    };
  }, [items]);

  if (!hasSelection) {
    return (
      <EmptyState
        title="Nothing to show yet"
        description="Select items from the navigator to view the inventory optimization."
      />
    );
  }

  if (error) {
    return (
      <EmptyState
        title="Failed to load data"
        description={error instanceof Error ? error.message : 'The inventory optimization request failed. Please try again.'}
      />
    );
  }

  const totalItems = items.length;
  const hasData = totalItems > 0;

  return (
    <div
      className="flex-1 flex flex-col p-4 rounded-sm border"
      style={{
        backgroundColor: 'var(--card-color)',
        borderColor: 'var(--border-color)',
        color: 'var(--text-color)',
      }}
    >
      <div className="flex items-center justify-between mb-4">
        <div className="flex flex-col gap-1">
          <h2 className="text-lg font-semibold m-0">INVENTORY OPTIMIZATION</h2>
          <Tabs
            size="small"
            tabBarGutter={8}
            activeKey={activeView}
            onChange={(key) => setActiveView(key as 'individual' | 'grouped')}
            items={[
              { key: 'individual', label: 'Individual View' },
              { key: 'grouped', label: 'Grouped View' },
            ]}
          />
        </div>
        <Button
          type="primary"
          icon={<DownloadOutlined />}
          size="small"
          onClick={handleExport}
          disabled={!hasData || isLoading}
        >
          Excel
        </Button>
      </div>

      {activeView === 'grouped' && (
        <div className="flex flex-col gap-6 overflow-auto">
          {!hasSelection ? (
            <EmptyState
              title="Nothing to show yet"
              description="Please select items in the navigator to see aggregated data."
            />
          ) : isLoading || isFetching ? (
            <InventoryOptimizationTable dataSource={[]} loading />
          ) : hasData ? (
            <div className="idr-optimization-section flex flex-col gap-4 w-full">
              <div className="idr-optimization-content flex flex-col lg:flex-row gap-4 w-full">
                <div className="idr-optimization-table w-full lg:w-3/5">
                  <InventoryOptimizationTable
                    dataSource={groupedTableAndChart.tableData}
                    loading={false}
                  />
                </div>
                <div className="idr-optimization-chart w-full lg:w-2/5">
                  <InventoryOptimizationBarChart
                    data={groupedTableAndChart.chartData}
                    currencyMode="usd"
                  />
                </div>
              </div>
            </div>
          ) : (
            <EmptyState
              title="No data"
              description="No inventory optimization results for the selected items."
            />
          )}
        </div>
      )}

      {activeView === 'individual' && (
        <div className="flex flex-col gap-6 overflow-auto">
          {isLoading || isFetching ? (
            <InventoryOptimizationTable dataSource={[]} loading />
          ) : hasData ? (
            items.map((item) => (
              <OptimizationItemSection key={item.supplyPlanningItemId} item={item} />
            ))
          ) : (
            <EmptyState
              title="No data"
              description="No inventory optimization results for the selected items."
            />
          )}
        </div>
      )}
    </div>
  );
};

export default memo(InventoryOptimization, (prevProps, nextProps) => {
  return prevProps.selectedItemIds === nextProps.selectedItemIds;
});
