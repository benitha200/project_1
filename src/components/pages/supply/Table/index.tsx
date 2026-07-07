'use client'

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useMemo,
} from 'react';

// Debug: set NEXT_PUBLIC_MPS_DEBUG_INITIAL_ONLY=true to hide date columns and show only row_title + INITIAL
const MPS_DEBUG_INITIAL_ONLY = process.env.NEXT_PUBLIC_MPS_DEBUG_INITIAL_ONLY === 'true';
import { Spin, Table } from "antd";
import { IAdjustments, TAny } from 'lib/typings';
import {
  EditableCell,
  EditableRow,
} from 'components/EditableRow';
import Storage from 'lib/utils/helpers/Storage';
import SupplyChainTableShimmer from '../SupplyChainTableShimmer';

type Props = {
  columns;
  data?: TAny[];
  loading?: boolean;
  saving?: boolean;
  isPastCycle?: boolean;
  onSave?: (adjustments: IAdjustments) => void;
  planningParameters?: {
    moq?: number;
    rounding?: number;
    lotsize?: string;
    planningTimeFence?: number;
    safety_stock?: number;
  };
};

const SupplyChainTable = ({
  columns = [],
  data = [],
  loading = false,
  saving = false,
  onSave = () => null,
  isPastCycle: _isPastCycle,
  planningParameters = {
    moq: 50,
    rounding: 5,
    lotsize: '2D',
    planningTimeFence: 3,
    safety_stock: 0
  },
}: Props) => {
  const [dataSource, setDataSource] = useState(data);
  const [editingCell, setEditingCell] = useState<{ key: string, dataIndex: string } | null>(null);
  const tableRef = useRef<HTMLDivElement | null>(null);
  const [loadingMoreColumns, setLoadingMoreColumns] = useState(false);
  const visibleColumnsCountRef = useRef<number>(0);
  const totalDateColumnsRef = useRef<number>(0);
  const loadingMoreColumnsRef = useRef<boolean>(false);

  const isEditing = (record: TAny, dataIndex: string) =>
    editingCell && editingCell.key === record.key && editingCell.dataIndex === dataIndex;

  const edit = (record: TAny, dataIndex: string) => {
    setEditingCell({ key: record.key, dataIndex });
  };

  const handleSave = useCallback(async (row) => {
    const newData = [...(dataSource || [])];
    const index = newData.findIndex((item) => row.key === item.key);
    const item = newData[index];

    newData.splice(index, 1, {
      ...item,
      ...row,
    });

    const { key } = row;
    delete row.key;
    const adjustments = { [key]: { ...row } };
    const success = typeof onSave === 'function' ? await onSave(adjustments as TAny) : true;

    if (!success) {
      // Clear the cell value if save failed
      const dataIndex = Object.keys(adjustments[key])[0];
      newData[index][dataIndex] = undefined;
      setDataSource(newData);
    } else {
      setDataSource(newData);
      setEditingCell(null);
    }
  }, [dataSource, onSave, planningParameters, columns]);

  useEffect(() => {
    setDataSource(data || []);

    // Defer scroll to prevent blocking
    setTimeout(() => {
      const element = document.querySelector('.currentDay');
      element?.scrollIntoView({ block: 'nearest', inline: 'center' });
    }, 100);
  }, [data, columns]);

  const granularity = Storage.getGranularity?.() ?? 'd';
  // Match demand planning: base widths + extra width while editing so the input is not clipped.
  const getCellWidth = (isFocused: boolean = false) => {
    const baseWidth = granularity === 'd' ? 55 : 70;
    return baseWidth + (isFocused ? 10 : 0);
  };

  // Horizontal windowing over date columns to avoid rendering the full horizon at once.
  const WINDOW_SIZE = 60;

  const dateColumns = useMemo(
    () =>
      (columns || []).filter(
        (col: any) =>
          col &&
          col.dataIndex &&
          col.dataIndex !== 'row_title' &&
          col.dataIndex !== 'initial' &&
          col.dataIndex !== 'key',
      ),
    [columns],
  );

  const baseColumns = useMemo(
    () =>
      (columns || []).filter(
        (col: any) =>
          !col ||
          !col.dataIndex ||
          col.dataIndex === 'row_title' ||
          col.dataIndex === 'initial' ||
          col.dataIndex === 'key',
      ),
    [columns],
  );

  const totalDateColumns = dateColumns.length;

  // Number of date columns currently rendered (prefix of the horizon),
  // similar to IDR's visibleColumnsCount behaviour.
  const [visibleColumnsCount, setVisibleColumnsCount] = useState<number>(() => {
    return Math.min(WINDOW_SIZE, totalDateColumns || WINDOW_SIZE);
  });

  // Reset visible column count when horizon or columns change.
  useEffect(() => {
    if (!totalDateColumns) {
      setVisibleColumnsCount(0);
      visibleColumnsCountRef.current = 0;
      totalDateColumnsRef.current = 0;
      return;
    }
    setVisibleColumnsCount((prev) => {
      const next = !prev ? Math.min(WINDOW_SIZE, totalDateColumns) : Math.min(prev, totalDateColumns);
      visibleColumnsCountRef.current = next;
      totalDateColumnsRef.current = totalDateColumns;
      return next;
    });
  }, [totalDateColumns]);

  useEffect(() => {
    visibleColumnsCountRef.current = visibleColumnsCount;
  }, [visibleColumnsCount]);

  useEffect(() => {
    totalDateColumnsRef.current = totalDateColumns;
  }, [totalDateColumns]);

  useEffect(() => {
    loadingMoreColumnsRef.current = loadingMoreColumns;
  }, [loadingMoreColumns]);

  const visibleDateColumns = useMemo(
    () => dateColumns.slice(0, visibleColumnsCount),
    [dateColumns, visibleColumnsCount],
  );

  const windowedColumns = useMemo(
    () => [...baseColumns, ...visibleDateColumns],
    [baseColumns, visibleDateColumns],
  );

  // Grow the visible columns count as the user scrolls right, similar to IDR.
  useEffect(() => {
    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let tableBody: HTMLElement | null = null;
    let cleanupFn: (() => void) | null = null;

    const setupScrollListener = () => {
      if (!tableRef.current) {
        timeoutId = setTimeout(setupScrollListener, 100);
        return;
      }

      tableBody = tableRef.current.querySelector(
        '.ant-table-body',
      ) as HTMLElement | null;

      if (!tableBody) {
        tableBody = tableRef.current.querySelector(
          '.ant-table-content',
        ) as HTMLElement | null;
      }

      if (!tableBody) {
        timeoutId = setTimeout(setupScrollListener, 100);
        return;
      }

      const handleScroll = () => {
        if (!tableBody) return;
        const totalCols = totalDateColumnsRef.current;
        const currentVisible = visibleColumnsCountRef.current;
        if (!totalCols || currentVisible >= totalCols) return;

        const { scrollLeft, scrollWidth, clientWidth } = tableBody;
        const distanceFromRight = scrollWidth - scrollLeft - clientWidth;
        const threshold = 200;

        if (
          distanceFromRight < threshold &&
          currentVisible < totalCols &&
          !loadingMoreColumnsRef.current
        ) {
          loadingMoreColumnsRef.current = true;
          setLoadingMoreColumns(true);

          const increment = WINDOW_SIZE;
          // Debounced grow to avoid blocking when multiple tables are scrolling
          if (timeoutId) {
            clearTimeout(timeoutId);
          }
          timeoutId = setTimeout(() => {
            setVisibleColumnsCount((prev) => {
              const next = Math.min(prev + increment, totalCols);
              visibleColumnsCountRef.current = next;
              return next;
            });
            loadingMoreColumnsRef.current = false;
            setLoadingMoreColumns(false);
          }, 200);
        }
      };

      tableBody.addEventListener('scroll', handleScroll, {
        passive: true,
      } as any);

      cleanupFn = () => {
        if (tableBody) {
          tableBody.removeEventListener('scroll', handleScroll);
        }
      };
    };

    setupScrollListener();

    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      if (cleanupFn) {
        cleanupFn();
      }
    };
  }, []);

  // Memoize columns to prevent re-computation on every render
  const cols = useMemo(() => {
    const effectiveColumns = MPS_DEBUG_INITIAL_ONLY
      ? columns.filter((col) => col.dataIndex === 'row_title' || col.dataIndex === 'initial')
      : windowedColumns;
    return effectiveColumns.map((col) => {
    // Check if this is a date column (not row_title, initial, or key)
    const isDateColumn = col.dataIndex !== 'row_title' && col.dataIndex !== 'initial' && col.dataIndex !== 'key';
    // Check if this is the initial column
    const isInitialColumn = col.dataIndex === 'initial';
    const isFocusedColumn = isDateColumn && editingCell?.dataIndex === col.dataIndex;
    const cellWidth = getCellWidth(isFocusedColumn);

    // Base header cell style for date columns and initial column
    const rotatedColumnHeaderStyle = (isDateColumn || isInitialColumn) ? {
      borderLeft: '1px solid #94a3b8',
      borderRight: 'none',
      borderTop: '1px solid #94a3b8',
      borderBottom: 'none',
      writingMode: 'vertical-rl' as const,
      textOrientation: 'mixed' as any,
      transform: 'rotate(180deg)',
      whiteSpace: 'nowrap',
      height: 'auto',
      ...(isDateColumn ? { width: `${cellWidth}px`, minWidth: `${cellWidth}px`, maxWidth: `${cellWidth}px` } : {}),
    } : {};
    
    if (col.editable) {
      return {
        ...col,
        ...(isDateColumn ? { width: cellWidth } : {}),
        className: [
          (isDateColumn || isInitialColumn) ? 'mps-date-column' : '',
          isDateColumn && isFocusedColumn ? 'supply-focused-column-cell' : '',
        ].filter(Boolean).join(' ').trim() || col.className,
        onHeaderCell: (isDateColumn || isInitialColumn) ? () => ({
          style: rotatedColumnHeaderStyle,
          className: [
            'mps-date-column-header',
            isDateColumn && isFocusedColumn ? 'supply-focused-column-header' : '',
          ].filter(Boolean).join(' '),
        }) : undefined,
        render: (value: any, record: TAny) => {
          const rowKey = record.key || record.row_title?.toLowerCase().replace(/\s+/g, '');
          
          // Handle days_coverage row - use inner wrapper for background to prevent overflow
          if (rowKey === 'days_coverage') {
            const numValue = typeof value === 'number' ? value : (typeof value === 'string' ? parseFloat(value) : null);
            const displayValue = typeof numValue === 'number' 
              ? (Number.isInteger(numValue) ? numValue.toString() : numValue.toFixed(2))
              : '—';
            const color = record._coverageColors?.[col.dataIndex];
            if (color) {
              return (
                <div
                  className="days-coverage-inner"
                  style={{
                    backgroundColor: color,
                    color: 'white',
                    padding: '4px 8px',
                    width: '100%',
                    minWidth: 0,
                    overflow: 'hidden',
                    boxSizing: 'border-box',
                    textAlign: 'center',
                  }}
                >
                  {displayValue}
                </div>
              );
            }
            return displayValue;
          }
          
          // Default render for editable columns
          const displayValue = typeof value === 'number'
            ? (Number.isInteger(value) ? value : Number(value).toFixed(2))
            : (value ?? '');
          return displayValue;
        },
        onCell: (record: TAny) => {
          const rowKey = record.key || record.row_title?.toLowerCase().replace(/\s+/g, '');
          const isDaysCoverage = rowKey === 'days_coverage';
          
          let cellStyle: React.CSSProperties | undefined;
          let cellClassName = `supply-editable-row min-h-[2rem] py-0 ${record.className || ''}`;
          
          if (isDaysCoverage && col.dataIndex !== 'row_title' && col.dataIndex !== 'key') {
            const hasColor = record._coverageColors?.[col.dataIndex];
            if (hasColor) {
              cellStyle = { padding: 0, overflow: 'hidden' };
              cellClassName = `supply-editable-row days-coverage-colored-cell ${record.className || ''}`;
            }
          }
          if (isDateColumn && !cellStyle) {
            cellStyle = {
              width: `${cellWidth}px`,
              minWidth: `${cellWidth}px`,
              maxWidth: `${cellWidth}px`,
              height: '35px',
              padding: '4px',
              boxSizing: 'border-box',
            };
          } else if (isDateColumn && cellStyle) {
            const coverageColorCell = isDaysCoverage && record._coverageColors?.[col.dataIndex];
            cellStyle = {
              ...cellStyle,
              width: `${cellWidth}px`,
              minWidth: `${cellWidth}px`,
              maxWidth: `${cellWidth}px`,
              boxSizing: 'border-box',
              ...(coverageColorCell ? {} : { height: '35px', padding: '4px' }),
            };
          }
          if (isDateColumn && isFocusedColumn) {
            cellClassName = `${cellClassName} supply-focused-column-cell`.trim();
          }

          return {
            record,
            editable: record?.editable,
            dataIndex: col.dataIndex,
            title: col.title,
            requireMessage: 'Adjustment',
            className: cellClassName,
            style: cellStyle,
            handleSave,
            loading,
            editing: isEditing(record, col.dataIndex),
            onClick: record.editable ? () => edit(record, col.dataIndex) : undefined,
          };
        },
      };
    }
    
    // Special handling for row_title column
    if (col.dataIndex === 'row_title') {
      return {
        ...col,
        render: (text: string) => <span>{text}</span>,
        onCell: (record: TAny) => ({
          record,
          className: `extend-padding font-medium ${record.className || ''}`,
        }),
      };
    }
    
    // Special handling for initial column
    if (col.dataIndex === 'initial') {
      return {
        ...col,
        // Give the INITIAL column a stable, explicit width so it
        // doesn't visually overlap with the first date column.
        // This only applies to this single column, not all date columns.
        width: col.width ?? 70,
        fixed: col.fixed ?? 'left',
        className: 'mps-date-column',
        onHeaderCell: () => ({
          style: rotatedColumnHeaderStyle,
          className: 'mps-date-column-header',
        }),
        render: (value: any, record: TAny) => {
          const initialValue = record.initial;
          const rowKey = record.key || record.row_title?.toLowerCase().replace(/\s+/g, '');
          
          if (rowKey === 'days_coverage') {
            let displayValue = '—';
            if (initialValue !== null && initialValue !== undefined) {
              const numValue = typeof initialValue === 'number' ? initialValue : parseFloat(String(initialValue));
              if (typeof numValue === 'number' && !isNaN(numValue)) {
                displayValue = Number.isInteger(numValue) ? numValue.toString() : numValue.toFixed(2);
              }
            }
            const color = (record as any)._initialCoverageColor;
            if (color) {
              return (
                <div
                  className="days-coverage-inner"
                  style={{
                    backgroundColor: color,
                    color: 'white',
                    padding: '4px 8px',
                    width: '100%',
                    minWidth: 0,
                    overflow: 'hidden',
                    boxSizing: 'border-box',
                    textAlign: 'center',
                  }}
                >
                  {displayValue}
                </div>
              );
            }
            return displayValue;
          }
          
          if (rowKey === 'projected_inventory') {
            if (initialValue === null || initialValue === undefined) {
              return null; // Empty cell if no initial value
            }
            return (
              <div style={{ textAlign: 'center' }}>
                {initialValue}
              </div>
            );
          }
          
          // For other rows, only show value if it exists (null/undefined = empty, not dash)
          // Most rows don't have initial values, so return null/empty
          if (initialValue === null || initialValue === undefined) {
            return null;
          }
          return initialValue;
        },
        onCell: (record: TAny) => {
          const rowKey = record.key || record.row_title?.toLowerCase().replace(/\s+/g, '');
          const isDaysCoverage = rowKey === 'days_coverage';
          
          // Get initial_coverage_color for days_coverage row
          let cellStyle: React.CSSProperties | undefined;
          let cellClassName = `extend-padding font-medium ${record.className || ''}`;
          
          if (isDaysCoverage && (record as any)._initialCoverageColor) {
            cellStyle = { padding: 0, overflow: 'hidden' };
            cellClassName = `font-medium days-coverage-colored-cell ${record.className || ''}`;
          }
          
          return {
          record,
            className: cellClassName,
            style: cellStyle,
          };
        },
      };
    }
    
    // Special handling for days_coverage row to add conditional cell colors
    if (col.dataIndex !== 'row_title' && col.dataIndex !== 'key') {
      return {
        ...col,
        ...(isDateColumn ? { width: cellWidth } : {}),
        className: [
          (isDateColumn || isInitialColumn) ? 'mps-date-column' : '',
          isDateColumn && isFocusedColumn ? 'supply-focused-column-cell' : '',
        ].filter(Boolean).join(' ').trim() || col.className,
        onHeaderCell: (isDateColumn || isInitialColumn) ? () => ({
          style: rotatedColumnHeaderStyle,
          className: [
            'mps-date-column-header',
            isDateColumn && isFocusedColumn ? 'supply-focused-column-header' : '',
          ].filter(Boolean).join(' '),
        }) : undefined,
        render: (value: any, record: TAny) => {
          const rowKey = record.key || record.row_title?.toLowerCase().replace(/\s+/g, '');
          
          if (rowKey === 'days_coverage') {
            const numValue = typeof value === 'number' ? value : (typeof value === 'string' ? parseFloat(value) : null);
            const displayValue = typeof numValue === 'number' 
              ? (Number.isInteger(numValue) ? numValue.toString() : numValue.toFixed(2))
              : '-';
            const color = record._coverageColors?.[col.dataIndex];
            if (color) {
              return (
                <div
                  className="days-coverage-inner"
                  style={{
                    backgroundColor: color,
                    color: 'white',
                    padding: '4px 8px',
                    width: '100%',
                    minWidth: 0,
                    overflow: 'hidden',
                    boxSizing: 'border-box',
                    textAlign: 'center',
                  }}
                >
                  {displayValue}
                </div>
              );
            }
            return displayValue;
          }
          
          return value;
        },
        onCell: (record: TAny) => {
          const rowKey = record.key || record.row_title?.toLowerCase().replace(/\s+/g, '');
          const isDaysCoverage = rowKey === 'days_coverage';
          
          let cellStyle: React.CSSProperties | undefined;
          let cellClassName = `extend-padding font-medium ${record.className || ''}`;
          
          if (isDaysCoverage && col.dataIndex !== 'row_title' && col.dataIndex !== 'key') {
            const hasColor = record._coverageColors?.[col.dataIndex];
            if (hasColor) {
              cellStyle = { padding: 0, overflow: 'hidden' };
              cellClassName = `font-medium days-coverage-colored-cell ${record.className || ''}`;
            }
          }
          if (isDateColumn && !cellStyle) {
            cellStyle = { width: `${cellWidth}px`, minWidth: `${cellWidth}px`, maxWidth: `${cellWidth}px`, padding: '4px', height: '35px', boxSizing: 'border-box' };
          } else if (isDateColumn && cellStyle) {
            cellStyle = { ...cellStyle, width: `${cellWidth}px`, minWidth: `${cellWidth}px`, maxWidth: `${cellWidth}px`, padding: '4px', height: '35px', boxSizing: 'border-box' };
          }
          
          return {
            record,
            className: cellClassName,
            style: cellStyle,
          };
        },
      };
    }
    
    return {
      ...col,
      className: [
        (isDateColumn || isInitialColumn) ? 'mps-date-column' : '',
        isDateColumn && isFocusedColumn ? 'supply-focused-column-cell' : '',
      ].filter(Boolean).join(' ').trim() || col.className,
      onHeaderCell: (isDateColumn || isInitialColumn) ? () => ({
        style: rotatedColumnHeaderStyle,
        className: [
          'mps-date-column-header',
          isDateColumn && isFocusedColumn ? 'supply-focused-column-header' : '',
        ].filter(Boolean).join(' '),
      }) : undefined,
      onCell: (record: TAny) => ({
        record,
        className: `${(isDateColumn || isInitialColumn) ? 'mps-date-column ' : ''}extend-padding font-medium ${record.className || ''}`,
        ...(isDateColumn ? { style: { width: `${cellWidth}px`, minWidth: `${cellWidth}px`, maxWidth: `${cellWidth}px`, padding: '4px', height: '35px', boxSizing: 'border-box' } } : {}),
      }),
    };
  });
  }, [windowedColumns, columns, dataSource, editingCell, loading, planningParameters, handleSave, granularity]);

  const components = useRef({
    body: { cell: EditableCell, row: EditableRow },
  });

  // Show shimmer loading when data is being fetched
  if (loading) {
    return <SupplyChainTableShimmer rows={11} columns={25} />;
  }

  return (
    <>
      <style>{`
        .supply-chain-table .ant-table-thead > tr > th.mps-date-column-header {
          border-left: 1px solid #94a3b8 !important;
          border-right: none !important;
          border-top: 1px solid #94a3b8 !important;
          border-bottom: none !important;
          writing-mode: vertical-rl !important;
          text-orientation: mixed !important;
          transform: rotate(180deg) !important;
          white-space: nowrap !important;
          height: auto !important;
          vertical-align: bottom !important;
        }
        .supply-chain-table .ant-table-thead > tr > th.mps-date-column-header::before {
          display: none !important;
        }
        .coverage-color-cell {
          padding: 2px 4px !important;
          margin: 0 !important;
          text-align: center !important;
          color: white !important;
        }
        /* Contain Days Coverage cells - inner wrapper holds color, cell clips overflow */
        .supply-chain-table .ant-table-tbody > tr > td.days-coverage-colored-cell {
          overflow: hidden !important;
          padding: 0 !important;
        }
        .supply-chain-table .days-coverage-inner {
          display: block;
          min-width: 0;
        }
        .supply-chain-table[data-granularity="d"] .ant-table-tbody > tr > td.mps-date-column:not(:nth-child(2)),
        .supply-chain-table[data-granularity="d"] .ant-table-thead > tr > th.mps-date-column-header:not(:nth-child(2)) {
          width: 55px !important;
          min-width: 55px !important;
          max-width: 55px !important;
        }
        .supply-chain-table[data-granularity="w"] .ant-table-tbody > tr > td.mps-date-column:not(:nth-child(2)),
        .supply-chain-table[data-granularity="w"] .ant-table-thead > tr > th.mps-date-column-header:not(:nth-child(2)),
        .supply-chain-table[data-granularity="m"] .ant-table-tbody > tr > td.mps-date-column:not(:nth-child(2)),
        .supply-chain-table[data-granularity="m"] .ant-table-thead > tr > th.mps-date-column-header:not(:nth-child(2)) {
          width: 70px !important;
          min-width: 70px !important;
          max-width: 70px !important;
        }
        /* Focused column while editing (same idea as demand planning) */
        .supply-chain-table[data-granularity="d"] .ant-table-tbody > tr > td.mps-date-column.supply-focused-column-cell:not(:nth-child(2)),
        .supply-chain-table[data-granularity="d"] .ant-table-thead > tr > th.mps-date-column-header.supply-focused-column-header:not(:nth-child(2)) {
          width: 65px !important;
          min-width: 65px !important;
          max-width: 65px !important;
        }
        .supply-chain-table[data-granularity="w"] .ant-table-tbody > tr > td.mps-date-column.supply-focused-column-cell:not(:nth-child(2)),
        .supply-chain-table[data-granularity="w"] .ant-table-thead > tr > th.mps-date-column-header.supply-focused-column-header:not(:nth-child(2)),
        .supply-chain-table[data-granularity="m"] .ant-table-tbody > tr > td.mps-date-column.supply-focused-column-cell:not(:nth-child(2)),
        .supply-chain-table[data-granularity="m"] .ant-table-thead > tr > th.mps-date-column-header.supply-focused-column-header:not(:nth-child(2)) {
          width: 80px !important;
          min-width: 80px !important;
          max-width: 80px !important;
        }
      `}</style>
      <div ref={tableRef}>
        <Table
          columns={cols as TAny}
          components={components.current}
          dataSource={dataSource}
          pagination={false}
          // Horizontal scroll based on content width. We intentionally
          // avoid AntD's virtual mode here because the table has a small
          // number of rows but complex rotated headers and styled cells.
          scroll={{ x: 'max-content' }}
          className="supply-chain-table"
          data-granularity={granularity}
          style={{
            border: '1px solid #d1d5db',
            borderRadius: '6px',
          }}
          onRow={(record) => {
            const _rowKey = record.key || record.row_title?.toLowerCase().replace(/\s+/g, '');
            const rowClassName = record.className || '';
            
            return {
              className: rowClassName.trim(),
              style: {},
            };
          }}
        />
      </div>
      <div className="flex justify-between items-center my-2 px-3 text-xs text-gray">
        <p>
          Press ESC to dismiss the adjustment input box
        </p>
        <div className="flex items-center gap-3">
          {totalDateColumns > 0 && !MPS_DEBUG_INITIAL_ONLY && (
            <div className="flex flex-col items-end leading-tight">
              {visibleColumnsCount < totalDateColumns && (
                loadingMoreColumns ? (
                  <span className="text-gray-500">
                    Loading more columns...
                  </span>
                ) : (
                  <span className="text-gray-500">
                    Scroll right to load more columns
                  </span>
                )
              )}
              <span className="text-gray-500">
                Showing {visibleColumnsCount} of {totalDateColumns} columns{" "}
                {totalDateColumns > 0 && (
                  <span>
                    ({Math.round((visibleColumnsCount / totalDateColumns) * 100)}%)
                  </span>
                )}
              </span>
            </div>
          )}
          {saving && (
            <div className="flex flex-row items-center">
              <Spin spinning={saving} size="small" />
              <span className="ml-2 text-primary-500">Saving adjustments...</span>
            </div>
          )}
        </div>
      </div>
    </>
  );
};

export default SupplyChainTable;