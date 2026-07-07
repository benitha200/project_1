'use client'

import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Spin, Table, Alert, message } from "antd";
import { IAdjustments, ISupplyPlanningData, ISupplyPlanningRow } from 'lib/typings';
import {
  EditableCell,
  EditableRow,
} from 'components/EditableRow';
import { isRole } from 'lib/utils/configs';
import { USER_ROLES } from 'lib/utils/helpers/constants';
import { generateMockSupplyPlanningData } from 'lib/utils/helpers/supplyPlanningDataGenerator';
import Storage from 'lib/utils/helpers/Storage';
import SupplyTableShimmer from '../SupplyTableShimmer';

type Props = {
  data?: ISupplyPlanningData;
  loading?: boolean;
  saving?: boolean;
  isPastCycle?: boolean;
  onSave?: (adjustments: IAdjustments) => void;
  onPreviousCycle?: () => void;
};

const SupplyPlanningTable = ({
  data,
  loading = false,
  saving = false,
  isPastCycle = false,
  onSave = () => null,
  onPreviousCycle: _onPreviousCycle = () => null,
}: Props) => {
  const [dataSource, setDataSource] = useState<ISupplyPlanningRow[]>([]);
  const [editingCell, setEditingCell] = useState<{ key: string, dataIndex: string } | null>(null);
  const tableRef = useRef<HTMLDivElement>(null);

  const _disabled = isPastCycle || loading || saving;
  const _isAdmin = isRole(USER_ROLES.Admin.value);

  const defaultPeriods = React.useMemo(() => Array.from({ length: 9 }, (_, i) => `d${i + 1}`), []);

  const derivePeriodsFromRows = React.useCallback((rows: Partial<ISupplyPlanningRow>[] = []) => {
    const periodList: string[] = [];
    const excludedKeys = new Set(['key', 'row_title', 'rowTitle', 'initial', 'className', 'editable', 'alert']);
    rows.forEach((row) => {
      if (!row) return;
      Object.keys(row).forEach((key) => {
        if (excludedKeys.has(key)) return;
        if (!periodList.includes(key)) {
          periodList.push(key);
        }
      });
    });
    return periodList;
  }, []);

  const periodKeys = React.useMemo(() => {
    const fromDataSource = derivePeriodsFromRows(dataSource);
    if (fromDataSource.length) return fromDataSource;

    if (data) {
      const candidateRows = [
        data.demand?.forecast,
        data.demand?.salesOrders,
        data.demand?.totalDemand,
        data.receipts?.plannedReceipts,
        data.receipts?.confirmedReceipts,
        data.receipts?.totalReceipts,
        data.inventory?.projectedInventory,
        data.inventory?.daysCoverage,
      ].filter(Boolean) as Partial<ISupplyPlanningRow>[];

      const fromData = derivePeriodsFromRows(candidateRows);
      if (fromData.length) return fromData;
    }

    return defaultPeriods;
  }, [data, dataSource, defaultPeriods, derivePeriodsFromRows]);

  // Create columns structure
  const columns = React.useMemo(() => ([
    {
      title: 'Planning Metrics',
      dataIndex: 'row_title',
      key: 'row_title',
      width: 200,
      fixed: 'left' as const,
      className: 'font-medium',
      render: (text: string) => <span>{text}</span>,
    },
    {
      title: 'Initial',
      dataIndex: 'initial',
      key: 'initial',
      width: 100,
      fixed: 'left' as const,
      className: 'text-center',
    },
    ...periodKeys.map((periodKey) => ({
      title: periodKey.toUpperCase(),
      dataIndex: periodKey,
      key: periodKey,
      width: 50,
      className: 'text-center',
    })),
  ]), [periodKeys]);

  const isEditing = (record: ISupplyPlanningRow, dataIndex: string) =>
    editingCell && editingCell.key === record.key && editingCell.dataIndex === dataIndex;

  const edit = (record: ISupplyPlanningRow, dataIndex: string) => {
    if (record.editable) {
      setEditingCell({ key: record.key, dataIndex });
    }
  };

  const _cancel = () => {
    setEditingCell(null);
  };

  type LotConstraint = {
    type: 'none' | 'coverage';
    periodsToCover?: number;
    sourceLabel?: string;
  };

  const convertCoverageToPeriods = (value: number, unit: 'd' | 'w' | 'm', granularity: string) => {
    switch (granularity) {
      case 'd':
        if (unit === 'd') return value;
        if (unit === 'w') return value * 7;
        if (unit === 'm') return value * 30;
        return value;
      case 'w':
        if (unit === 'w') return value;
        if (unit === 'm') return value * 4;
        if (unit === 'd') return Math.ceil(value / 7);
        return value;
      case 'm':
        if (unit === 'm') return value;
        if (unit === 'w') return Math.ceil(value / 4);
        if (unit === 'd') return Math.ceil(value / 30);
        return value;
      default:
        return value;
    }
  };

  const resolveLotConstraint = (parameters: any): LotConstraint => {
    if (!parameters) {
      return { type: 'none' };
    }

    const rawGranularity = Storage.getGranularity?.() as string | undefined;
    const normalizedGranularity: 'd' | 'w' | 'm' = rawGranularity === 'w'
      ? 'w'
      : rawGranularity === 'm'
        ? 'm'
        : 'd';
    const lotSizeKey = parameters.lot_size_procedure?.toLowerCase?.() || '';

    if (lotSizeKey.includes('period')) {
      const coverage = parameters.lot_size_period || {};
      const unit: 'd' | 'w' | 'm' | undefined =
        (coverage[normalizedGranularity] !== undefined ? normalizedGranularity : undefined) ||
        (coverage.d !== undefined ? 'd' : undefined) ||
        (coverage.w !== undefined ? 'w' : undefined) ||
        (coverage.m !== undefined ? 'm' : undefined);

      if (unit) {
        const rawValue = coverage[unit] ?? coverage[normalizedGranularity];
        if (typeof rawValue === 'number' && !isNaN(rawValue) && rawValue > 0) {
          const periodsToCover = convertCoverageToPeriods(rawValue, unit, normalizedGranularity);
          return {
            type: 'coverage',
            periodsToCover,
            sourceLabel: `${rawValue}${unit.toUpperCase()}`,
          };
        }
      }
    }

    if (parameters.lotsize) {
      const match = parameters.lotsize.match(/^(\d+)([DWM])$/i);
      if (match) {
        const quantity = parseInt(match[1], 10);
        const unit = match[2].toLowerCase() as 'd' | 'w' | 'm';
        const periodsToCover = convertCoverageToPeriods(quantity, unit, normalizedGranularity);
        return {
          type: 'coverage',
          periodsToCover,
          sourceLabel: parameters.lotsize,
        };
      }
    }

    return { type: 'none' };
  };

  // Validation functions based on planning parameters
  const validatePlannedReceipts = (value: number, period: string, _record: ISupplyPlanningRow) => {
    const parameters = data?.parameters || { moq: 50, rounding: 5, lotsize: '2D', planningTimeFence: 3 };
    
    const periods = periodKeys;
    const lotConstraint = resolveLotConstraint(parameters);

    if (!periods.includes(period)) {
      return null; // Period not found, skip validation
    }
    
    const currentIndex = periods.indexOf(period);
    
    // MOQ validation: Must be >= MOQ
    if (value < parameters.moq) {
      return `Value must be at least ${parameters.moq} (MOQ)`;
    }
    
    // Rounding validation: Must be divisible by rounding
    if (value % parameters.rounding !== 0) {
      return `Value must be divisible by ${parameters.rounding}`;
    }

    if (lotConstraint.type === 'coverage' && lotConstraint.periodsToCover && currentIndex !== -1) {
      const periodsToCover = Math.max(0, lotConstraint.periodsToCover);
      if (periodsToCover > 0) {
        const remainingPeriods = periods.length - currentIndex - 1;
        const periodsToCheck = Math.min(periodsToCover, remainingPeriods);

        if (periodsToCheck > 0) {
          let totalNextDemand = 0;
          const demandBreakdown: number[] = [];
          const totalDemandRow = dataSource.find(row => row.key === 'totalDemand');

          for (let i = 1; i <= periodsToCheck; i++) {
            const nextPeriod = periods[currentIndex + i];
            if (nextPeriod) {
              const nextDemand = totalDemandRow?.[nextPeriod] || 0;
              totalNextDemand += nextDemand;
              demandBreakdown.push(nextDemand);
            }
          }

          if (totalNextDemand > 0 && value < totalNextDemand) {
            const breakdownText = demandBreakdown.join(' + ');
            return `Value must cover next ${periodsToCheck} period(s) (${breakdownText} = ${totalNextDemand})`;
          }
        }
      }
    }
    
    return null; // No validation error
  };

  const handleSave = useCallback(async (row) => {
    const newData = [...dataSource];
    const index = newData.findIndex((item) => row.key === item.key);
    const item = newData[index];

    // Validate if this is a Planned Receipts edit
    if (item.key === 'plannedReceipts') {
      const { key: _key } = row;
      delete row.key;
      const dataIndex = Object.keys(row)[0];
      const value = row[dataIndex];
      
      if (value !== undefined && value !== null && value !== '') {
        const validationError = validatePlannedReceipts(Number(value), dataIndex, item);
        if (validationError) {
          // Show validation error and don't save
          message.error(validationError);
          return;
        }
      }
    }

    newData.splice(index, 1, {
      ...item,
      ...row,
    });

    const { key } = row;
    delete row.key;
    const adjustments = { [key]: { ...row } };
    const success = typeof onSave === 'function' ? await onSave(adjustments as any) : true;

    if (!success) {
      // Clear the cell value if save failed
      const dataIndex = Object.keys(adjustments[key])[0];
      newData[index][dataIndex] = undefined;
      setDataSource(newData);
    } else {
      setDataSource(newData);
      setEditingCell(null);
    }
  }, [dataSource, onSave, data?.parameters]);

  // Calculate total demand (max of forecast vs sales orders)
  const calculateTotalDemand = (periods: string[], forecast: ISupplyPlanningRow, salesOrders: ISupplyPlanningRow) => {
    const totalDemand: ISupplyPlanningRow = {
      key: 'totalDemand',
      row_title: 'Total demand',
      initial: 0,
    };

    periods.forEach(period => {
      const forecastValue = forecast[period] || 0;
      const salesValue = salesOrders[period] || 0;
      totalDemand[period] = Math.max(forecastValue, salesValue);
    });

    return totalDemand;
  };

  // Calculate total receipts (sum of planned and confirmed)
  const calculateTotalReceipts = (periods: string[], planned: ISupplyPlanningRow, confirmed: ISupplyPlanningRow) => {
    const totalReceipts: ISupplyPlanningRow = {
      key: 'totalReceipts',
      row_title: 'Total Receipts',
      initial: 0,
      className: 'bg-orange-100',
    };

    periods.forEach(period => {
      const plannedValue = planned[period] || 0;
      const confirmedValue = confirmed[period] || 0;
      totalReceipts[period] = plannedValue + confirmedValue;
    });

    return totalReceipts;
  };

  // Calculate projected inventory
  const calculateProjectedInventory = (
    periods: string[],
    initialInventory: number,
    totalDemand: ISupplyPlanningRow,
    totalReceipts: ISupplyPlanningRow
  ) => {
    const projectedInventory: ISupplyPlanningRow = {
      key: 'projectedInventory',
      row_title: 'Projected Inventory',
      initial: initialInventory,
      className: 'bg-blue-600 text-white',
    };

    let currentInventory = initialInventory;
    periods.forEach(period => {
      const demand = totalDemand[period] || 0;
      const receipts = totalReceipts[period] || 0;
      currentInventory = currentInventory + receipts - demand;
      projectedInventory[period] = currentInventory;
    });

    return projectedInventory;
  };

  // Calculate days coverage
  const calculateDaysCoverage = (
    periods: string[],
    projectedInventory: ISupplyPlanningRow,
    totalDemand: ISupplyPlanningRow
  ) => {
    const daysCoverage: ISupplyPlanningRow = {
      key: 'daysCoverage',
      row_title: 'Days Coverage',
      initial: 0,
    };

    periods.forEach((period, _index) => {
      const inventory = projectedInventory[period] || 0;
      const currentDemand = totalDemand[period] || 0;
      
      if (currentDemand > 0) {
        daysCoverage[period] = Math.floor(inventory / currentDemand);
      } else {
        daysCoverage[period] = 0;
      }
    });

    return daysCoverage;
  };

  // Check for coverage alerts
  const checkCoverageAlerts = (periods: string[], daysCoverage: ISupplyPlanningRow) => {
    const alerts: string[] = [];
    
    periods.forEach(period => {
      const coverage = daysCoverage[period] || 0;
      if (coverage < 7) { // Less than a week of coverage
        alerts.push(`Below coverage in ${period.toUpperCase()}`);
      }
    });

    return alerts;
  };

  useEffect(() => {
    if (data) {
      const rows: ISupplyPlanningRow[] = [];

      // Demand section
      rows.push(data.demand.forecast);
      
      // Sales Orders
      const salesOrdersRow = {
        ...data.demand.salesOrders,
        key: 'salesOrders',
      };
      rows.push(salesOrdersRow);
      
      const totalDemand = calculateTotalDemand(periodKeys, data.demand.forecast, data.demand.salesOrders);
      rows.push(totalDemand);

      // Receipts section
      const plannedReceiptsRow = {
        ...data.receipts.plannedReceipts,
        key: 'plannedReceipts',
        className: 'bg-gray-100',
        editable: true,
      };
      rows.push(plannedReceiptsRow);
      
      const confirmedReceiptsRow = {
        ...data.receipts.confirmedReceipts,
        key: 'confirmedReceipts',
        className: 'bg-blue-100',
      };
      rows.push(confirmedReceiptsRow);
      
      const totalReceipts = calculateTotalReceipts(periodKeys, data.receipts.plannedReceipts, data.receipts.confirmedReceipts);
      rows.push(totalReceipts);

      // Inventory section
      const projectedInventory = calculateProjectedInventory(
        periodKeys,
        data.initialInventory,
        totalDemand,
        totalReceipts
      );
      rows.push(projectedInventory);

      const daysCoverage = calculateDaysCoverage(periodKeys, projectedInventory, totalDemand);
      rows.push(daysCoverage);

      // Check for coverage alerts
      const coverageAlerts = checkCoverageAlerts(periodKeys, daysCoverage);
      if (coverageAlerts.length > 0) {
        // Add alert to the days coverage row
        daysCoverage.alert = coverageAlerts.join(', ');
      }

      setDataSource(rows);
    } else {
      // If no data provided, use mock data
      const mockData = generateMockSupplyPlanningData();
      const rows: ISupplyPlanningRow[] = [];

      // Demand section
      rows.push(mockData.demand.forecast);
      
      // Sales Orders
      const salesOrdersRow = {
        ...mockData.demand.salesOrders,
        key: 'salesOrders',
      };
      rows.push(salesOrdersRow);
      
      const totalDemand = calculateTotalDemand(periodKeys, mockData.demand.forecast, mockData.demand.salesOrders);
      rows.push(totalDemand);

      // Receipts section
      const plannedReceiptsRow = {
        ...mockData.receipts.plannedReceipts,
        key: 'plannedReceipts',
        className: 'bg-gray-100',
        editable: true,
      };
      rows.push(plannedReceiptsRow);
      
      const confirmedReceiptsRow = {
        ...mockData.receipts.confirmedReceipts,
        key: 'confirmedReceipts',
        className: 'bg-blue-100',
      };
      rows.push(confirmedReceiptsRow);
      
      const totalReceipts = calculateTotalReceipts(periodKeys, mockData.receipts.plannedReceipts, mockData.receipts.confirmedReceipts);
      rows.push(totalReceipts);

      // Inventory section
      const projectedInventory = calculateProjectedInventory(
        periodKeys,
        mockData.initialInventory,
        totalDemand,
        totalReceipts
      );
      rows.push(projectedInventory);

      const daysCoverage = calculateDaysCoverage(periodKeys, projectedInventory, totalDemand);
      rows.push(daysCoverage);

      // Check for coverage alerts
      const coverageAlerts = checkCoverageAlerts(periodKeys, daysCoverage);
      if (coverageAlerts.length > 0) {
        // Add alert to the days coverage row
        daysCoverage.alert = coverageAlerts.join(', ');
      }

      setDataSource(rows);
    }
  }, [data]);

  const cols = columns.map((col) => {
    if (col.dataIndex !== 'row_title') {
      return {
        ...col,
        onCell: (record: ISupplyPlanningRow) => ({
          record,
          editable: record?.editable,
          dataIndex: col.dataIndex,
          title: col.title,
          requireMessage: 'Adjustment',
          className: `supply-editable-row min-h-[2rem] py-0 ${record.className || ''}`,
          handleSave,
          loading,
          editing: isEditing(record, col.dataIndex),
          onClick: record.editable ? () => edit(record, col.dataIndex) : undefined,
          // Add validation props for Planned Receipts
          validationRules: record.key === 'plannedReceipts' ? [
            {
              validator: (_, value) => {
                if (value !== undefined && value !== null && value !== '') {
                  const error = validatePlannedReceipts(Number(value), col.dataIndex, record);
                  if (error) {
                    return Promise.reject(new Error(error));
                  }
                }
                return Promise.resolve();
              }
            }
          ] : undefined,
        }),
      };
    }
    return {
      ...col,
      onCell: (record: ISupplyPlanningRow) => ({
        record,
        className: `extend-padding font-medium ${record.className || ''}`,
      }),
    };
  });

  const components = useRef({
    body: { cell: EditableCell, row: EditableRow },
  });

  const lotConstraint = resolveLotConstraint(data?.parameters);

  const lotSizeDescription = React.useMemo(() => {
    if (!lotConstraint || lotConstraint.type === 'none') {
      return 'Lot-for-lot (no additional coverage requirement)';
    }

    if (lotConstraint.type === 'coverage' && lotConstraint.periodsToCover) {
      const label = lotConstraint.sourceLabel ? ` (${lotConstraint.sourceLabel})` : '';
      const periodsText = lotConstraint.periodsToCover === 1 ? '1 period' : `${lotConstraint.periodsToCover} periods`;
      return `Must cover current + ${periodsText}${label}`;
    }

    return 'Lot sizing parameters configured';
  }, [lotConstraint]);

  // Show shimmer loading when data is being fetched
  if (loading) {
    return <SupplyTableShimmer rows={8} columns={12} />;
  }

  return (
    <div className="supply-planning-table">
      {/* {!isAdmin && (
        <div className="flex justify-end mb-2">
          <Button
            color="primary"
            variant="solid"
            icon={<BiImport />}
            disabled={disabled}
            onClick={onPreviousCycle}
          >
            Previous cycle
          </Button>
        </div>
      )} */}

      <Table
        // @ts-ignore
        ref={tableRef}
        columns={cols as any}
        components={components.current}
        dataSource={dataSource}
        pagination={false}
        // Enable vertical virtualization to render only visible rows,
        // while keeping horizontal scrolling based on content width.
        scroll={{ x: 'max-content'  }}
        virtual
        onRow={(record) => ({
          className: record.className || '',
        })}
        className="supply-planning-table"
      />

      {/* Planning Parameters */}
      <div className="mt-4 p-4 bg-gray-50 rounded-md">
        <h4 className="font-medium mb-2">Planning Parameters</h4>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-sm">
          <div className="space-y-2">
            <div><strong>MOQ = {data?.parameters?.moq || 50}</strong> - Minimum Order Quantity (Planned Receipts must be ≥ {data?.parameters?.moq || 50})</div>
            <div><strong>Rounding = {data?.parameters?.rounding || 5}</strong> - Planned Receipts must be divisible by {data?.parameters?.rounding || 5}</div>
          </div>
          <div className="space-y-2">
            <div><strong>Lot sizing:</strong> {lotSizeDescription}</div>
            <div><strong>Planning Time Fence = {data?.parameters?.planningTimeFence || 3}</strong> - Planning horizon in periods</div>
          </div>
        </div>
      </div>

      {/* Coverage Alerts */}
      {dataSource.some(row => row.alert) && (
        <Alert
          message="Coverage Alert"
          description={dataSource.find(row => row.alert)?.alert || "Some periods show below coverage levels"}
          type="warning"
          showIcon
          className="mt-2"
        />
      )}

      <div className="flex justify-between my-2 px-3">
        <p className="text-xs text-gray-500">
          Press ESC to dismiss the adjustment input box
        </p>
        {saving && (
          <div className="flex flex-row items-center">
            <Spin spinning={saving} size="small" />
            <span className="ml-2 text-primary-500">Saving adjustments...</span>
          </div>
        )}
      </div>
    </div>
  );
};

export default SupplyPlanningTable;
