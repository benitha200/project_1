'use client'

import React, { useMemo, useState, useEffect, useRef, startTransition, memo } from 'react';
import { Table, Spin } from 'antd';
import moment from 'moment';
import Storage from 'lib/utils/helpers/Storage';
import { getCoverageColor } from 'lib/utils/helpers/colors';
import { devLog } from 'lib/utils/helpers/logger';

type CoverageReportData = {
  time_axis: string[];
  items: Record<string, (number | string)[]>; // Item ID -> array of coverages
};

type Props = {
  data: CoverageReportData | null;
  selectedLocationId?: string | undefined; // Optional - not used in new structure but kept for backward compatibility
  selectedProductIds?: number[];
  itemsData: Array<{ name: string; id: string; products: Array<{ name: string; id: number }> }>;
  // Supports both numeric IDs (tests) and composite IDs (real navigator keys).
  onRowClick?: (productId: number | string, locationId?: string) => void;
};

// Color thresholds for coverage
// Green: coverage > 2
// Yellow: 0 < coverage <= 2
// Red: coverage <= 0 (including 0.0)
const HEALTHY_MIN_EXCLUSIVE = 2.0;
const CRITICAL_MAX = 0.0;

// Format date from ISO format to compact display format
const formatDateToCompact = (dateString: string): string => {
  const granularity = Storage.getGranularity();

  switch (granularity) {
    case 'd': {
      const date = new Date(dateString);
      if (Number.isNaN(date.getTime())) return dateString;
      const year = date.getFullYear().toString().slice(-2);
      const month = `${date.getMonth() + 1}`.padStart(2, '0');
      const day = `${date.getDate()}`.padStart(2, '0');
      return `${year}.${month}.${day}`;
    }
    case 'w': {
      const isoWeekMatch = dateString.match(/^(\d{4})-W(\d{1,2})$/);
      if (isoWeekMatch) {
        const [, fullYear, weekNumber] = isoWeekMatch;
        return `${fullYear.slice(-2)}-W${weekNumber.padStart(2, '0')}`;
      }
      if (dateString.includes('->')) {
        const weekStart = dateString.split('->')[0].trim();
        const weekMoment = moment(weekStart, ['YYYY-MM-DD', 'YYYY-MMM-DD', 'MMM-DD']);
        if (weekMoment.isValid()) {
          const year = weekMoment.format('YY');
          const week = weekMoment.isoWeek().toString().padStart(2, '0');
          return `${year}-W${week}`;
        }
      }
      const dateMoment = moment(dateString, ['YYYY-MM-DD', 'YYYY-MMM-DD']);
      if (dateMoment.isValid()) {
        const year = dateMoment.format('YY');
        const week = dateMoment.isoWeek().toString().padStart(2, '0');
        return `${year}-W${week}`;
      }
      return dateString;
    }
    case 'm': {
      const date = new Date(dateString);
      if (!Number.isNaN(date.getTime())) {
        const year = date.getFullYear().toString().slice(-2);
        const monthLabel = moment(date).format('MMM').toUpperCase();
        return `${year}.${monthLabel}`;
      }
      const parts = dateString.split('-');
      if (parts.length >= 2) {
        const year = parts[0].slice(-2);
        const monthPart = parts[1];
        const monthMoment = moment(monthPart, ['MM', 'MMM']);
        if (monthMoment.isValid()) {
          const monthLabel = monthMoment.format('MMM').toUpperCase();
          return `${year}.${monthLabel}`;
        }
        return `${year}.${monthPart}`;
      }
      return dateString;
    }
    default:
      return dateString;
  }
};

// Get initial visible columns count based on granularity
// We need enough columns to ensure the table is wider than the viewport to trigger scrolling
// Assuming ~24px per column, we need at least 50-60 columns to fill most viewports (1200-1500px)
const getInitialVisibleColumns = (granularity: string): number => {
  switch (granularity) {
    case 'd':
      return 60; // 60 days × 24px = 1440px (works well)
    case 'w':
      return 60; // 60 weeks × 24px = 1440px (ensures scrolling)
    case 'm':
      return 60; // 60 months × 24px = 1440px (ensures scrolling)
    default:
      return 60;
  }
};

// Get column increment per scroll based on granularity
const getColumnIncrement = (granularity: string): number => {
  switch (granularity) {
    case 'd':
      return 60; // 60 days (2 months) per scroll
    case 'w':
      return 30; // 30 weeks (6 months) per scroll
    case 'm':
      return 10; // 10 months per scroll
    default:
      return 60;
  }
};

const IdrGrid = ({ data, selectedLocationId, selectedProductIds, itemsData, onRowClick }: Props) => {
  // ALL HOOKS MUST BE CALLED FIRST - before any conditional returns
  const granularity = Storage.getGranularity();
  const [visibleColumnsCount, setVisibleColumnsCount] = useState<number>(() => getInitialVisibleColumns(granularity));
  const [loadingMoreColumns, setLoadingMoreColumns] = useState<boolean>(false);
  const tableContainerRef = useRef<HTMLDivElement | null>(null);

  // Reset visible columns count when data, filters, or granularity change
  useEffect(() => {
    const initialCount = getInitialVisibleColumns(Storage.getGranularity());
    setVisibleColumnsCount(initialCount);
  }, [data, selectedLocationId, selectedProductIds, granularity]);

  // Build product name map from itemsData - memoized
  // itemsData structure: [{ id: locationId, name: locationName, products: [{ id: productId, name: productName }] }]
  const productMap = useMemo(() => {
    const map = new Map<string, string>();
    itemsData.forEach((location) => {
      location.products.forEach((product) => {
        map.set(String(product.id), product.name);
      });
    });
    return map;
  }, [itemsData]);

  // Get all items from data.items - memoized
  // New structure: items: { "itemId": [coverages], ... }
  const itemsToShow = useMemo(() => {
    if (!data?.items) return [];

    // Get all item IDs from the response
    const allItemIds = Object.keys(data.items);

    // Filter by selectedProductIds if specified
    if (selectedProductIds && selectedProductIds.length > 0) {
      const selectedIdsSet = new Set(selectedProductIds.map(id => String(id)));
      return allItemIds.filter(itemId => selectedIdsSet.has(itemId));
    }

    return allItemIds;
  }, [data?.items, selectedProductIds]);

  // Build table data: each row is an item - memoized (all items, all columns)
  const allTableData = useMemo(() => {
    if (!data?.time_axis || !data?.items || itemsToShow.length === 0) return [];

    return itemsToShow.map((itemId) => {
      const coverages = data.items[itemId] || [];
      const row: any = {
        key: itemId,
        productName: productMap.get(itemId) || itemId,
      };

      // Add coverage values as columns (can be numbers or color strings)
      data.time_axis.forEach((timeBucket, index) => {
        const coverageValue = coverages[index];
        // Use undefined for missing values, let the render function handle it
        row[timeBucket] = coverageValue !== undefined && coverageValue !== null ? coverageValue : undefined;
      });

      return row;
    });
  }, [itemsToShow, productMap, data?.time_axis, data?.items]);

  // Get visible time columns - memoized
  const visibleTimeAxis = useMemo(() => {
    if (!data?.time_axis) return [];
    return data.time_axis.slice(0, visibleColumnsCount);
  }, [data?.time_axis, visibleColumnsCount]);

  // Horizontal scroll observer for loading more columns
  useEffect(() => {
    if (!tableContainerRef.current || !data?.time_axis || visibleColumnsCount >= data.time_axis.length || loadingMoreColumns) return;

    let timeoutId: NodeJS.Timeout | null = null;
    let tableBody: HTMLElement | null = null;
    let cleanupFn: (() => void) | null = null;

    // Wait for table body to be rendered
    const setupScrollListener = () => {
      const container = tableContainerRef.current;
      if (!container) return;

      // Try multiple selectors to find the scrollable element
      tableBody = container.querySelector('.ant-table-body') as HTMLElement;
      if (!tableBody) {
        tableBody = container.querySelector('.ant-table-content') as HTMLElement;
      }
      if (!tableBody) {
        // Retry after a short delay if table body is not yet available
        timeoutId = setTimeout(setupScrollListener, 100);
        return;
      }


      const handleScroll = () => {
        if (!tableBody || !data?.time_axis) return;

        // Check if user has scrolled near the right edge (within 200px)
        const {scrollLeft} = tableBody;
        const {scrollWidth} = tableBody;
        const {clientWidth} = tableBody;
        const distanceFromRight = scrollWidth - scrollLeft - clientWidth;


        if (distanceFromRight < 200 && !loadingMoreColumns && visibleColumnsCount < data.time_axis.length) {
          setLoadingMoreColumns(true);
          // Use startTransition to defer rendering
          startTransition(() => {
            setTimeout(() => {
              const granularity = Storage.getGranularity();
              const increment = getColumnIncrement(granularity);

              setVisibleColumnsCount(prev => {
                const next = Math.min(prev + increment, data.time_axis.length);
                return next;
              });
              setLoadingMoreColumns(false);
            }, 100); // Small delay to prevent overwhelming
          });
        }
      };

      tableBody.addEventListener('scroll', handleScroll, { passive: true });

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
  }, [visibleColumnsCount, data?.time_axis, loadingMoreColumns, allTableData.length]);

  // Build columns - memoized (only visible columns).
  // Must depend on handlers and selectedLocationId so cell clicks
  // always see the latest callbacks/values.
  const columns = useMemo(() => {
    if (!visibleTimeAxis || visibleTimeAxis.length === 0) return [];
    const columnWidth = 24;
    return [
      {
        title: 'PRODUCTS',
        dataIndex: 'productName',
        key: 'productName',
        fixed: 'left' as const,
        width: 280,
        render: (text: string) => (
          <div style={{
            fontWeight: 600,
            padding: '2px 8px',
            fontSize: '12px',
            color: 'var(--text-color)',
            height: '24px',
            display: 'flex',
            alignItems: 'center',
            lineHeight: '24px',
          }}>
            {text}
          </div>
        ),
        onHeaderCell: () => ({
          style: {
            backgroundColor: 'var(--table-header-bg)',
            fontWeight: 600,
            fontSize: '12px',
            padding: '8px',
            borderBottom: '1px solid var(--table-border-color)',
            color: 'var(--table-header-text)',
          }
        }),
      },
      ...visibleTimeAxis.map((timeBucket) => ({
        title: formatDateToCompact(timeBucket),
        dataIndex: timeBucket,
        key: timeBucket,
        width: columnWidth,
        align: 'center' as const,
        onHeaderCell: () => ({
          style: {
            backgroundColor: 'var(--table-header-bg)',
            fontWeight: 600,
            fontSize: '11px',
            padding: '0',
            borderTop: '1px solid var(--table-border-color)',
            borderBottom: 'none',
            borderRight: 'none',
            borderLeft: '1px solid var(--table-border-color)',
            height: 'auto',
            whiteSpace: 'nowrap',
            writingMode: 'vertical-rl' as const,
            textOrientation: 'mixed' as any,
            transform: 'rotate(180deg)',
            width: `${columnWidth}px`,
            minWidth: `${columnWidth}px`,
            maxWidth: `${columnWidth}px`,
            color: 'var(--table-header-text)',
          } as React.CSSProperties
        }),
        onCell: () => ({
          style: {
            padding: 0,
            fontSize: '11px',
            width: `${columnWidth}px`,
            minWidth: `${columnWidth}px`,
            maxWidth: `${columnWidth}px`,
          }
        }),
        render: (coverage: number | string | undefined, _record: any) => {
          // Check if coverage is already a color string (from API)
          const isColorString = typeof coverage === 'string' && coverage.startsWith('#');

          let color: string | undefined;

          if (isColorString) {
            // Use the color directly from API
            color = coverage;
          } else if (typeof coverage === 'number') {
            // Convert numeric coverage to color
            color = getCoverageColor(coverage, CRITICAL_MAX, HEALTHY_MIN_EXCLUSIVE);
          } else {
            // Fallback for undefined/null values
            color = undefined;
          }

          return (
            <div
              style={{
                backgroundColor: color || 'transparent',
                padding: 0,
                margin: 0,
                width: '100%',
                height: '24px',
                minWidth: '100%',
                minHeight: '24px',
                cursor: 'default',
                border: 'none',
                boxSizing: 'border-box',
                pointerEvents: 'auto',
              }}
            />
          );
        },
      })),
    ];
  }, [visibleTimeAxis]);

  // NOW we can do early returns after all hooks have been called
  if (!data || !data.items) {
    return null;
  }

  if (itemsToShow.length === 0) {
    return null;
  }

  return (
    <div className="w-full h-full flex flex-col border border-gray-200 dark:border-gray-700 rounded-sm" style={{ backgroundColor: 'var(--card-color)', height: '100%', overflow: 'hidden' }}>
      <div ref={tableContainerRef} style={{ flex: 1, height: '100%', minHeight: 0 }}>
        <Table
          className="idr-grid-table"
          columns={columns}
          dataSource={allTableData}
          pagination={false}
          // Horizontal scroll is handled via x: 'max-content'. We avoid
          // AntD's virtual mode here to prevent strict requirements on
          // scroll.y while keeping the layout simpler and warning-free.
          scroll={{ x: 'max-content'}}
          bordered={false}
          size="small"
          showHeader
          style={{
            borderRadius: '6px',
            height: '100%',
            flex: 1,
            display: 'flex',
            flexDirection: 'column',
          }}
          onRow={(record) => ({
            onClick: (_e: React.MouseEvent) => {
              if (onRowClick && record?.key) {
                const rawKey = record.key;
                let productId: number | string;

                // Keep the old behavior for numeric keys to satisfy tests.
                if (typeof rawKey === 'string') {
                  const asNumber = Number(rawKey);
                  productId =
                    !Number.isNaN(asNumber) && String(asNumber) === rawKey ? asNumber : rawKey;
                } else if (typeof rawKey === 'number') {
                  productId = rawKey;
                } else {
                  productId = String(rawKey);
                }
                devLog('🧭 [IDR] Row clicked', {
                  productId,
                  locationId: selectedLocationId,
                });
                onRowClick(productId, selectedLocationId);
              }
            },
            style: {
              cursor: onRowClick ? 'pointer' : 'default',
            },
          })}
        />
      </div>

      {/* Loading indicator at right when loading more columns */}
      {data?.time_axis && visibleColumnsCount < data.time_axis.length && (
        <div className="flex flex-row items-center justify-center py-2">
          {loadingMoreColumns ? (
            <div className="flex items-center gap-1 text-gray-600">
              <Spin size="small" />
              <span className="text-xs">Loading more columns...</span>
            </div>
          ) : (
            <div className="text-xs text-gray-500">
              Scroll right to load more columns
            </div>
          )}
          <div className="text-xs text-gray-400 ml-2">
            Showing {visibleColumnsCount} of {data.time_axis.length} columns ({Math.round((visibleColumnsCount / data.time_axis.length) * 100)}%)
          </div>
        </div>
      )}
    </div>
  );
};

// Memoize the component to prevent unnecessary re-renders
export default memo(IdrGrid, (prevProps, nextProps) => {
  // Custom comparison to prevent re-renders unless data actually changes
  return (
    prevProps.selectedLocationId === nextProps.selectedLocationId &&
    prevProps.selectedProductIds === nextProps.selectedProductIds &&
    prevProps.data === nextProps.data &&
    prevProps.itemsData === nextProps.itemsData &&
    prevProps.onRowClick === nextProps.onRowClick
  );
});