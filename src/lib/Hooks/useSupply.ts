'use client'

import moment from 'moment';
import React, { Key, useState, useCallback } from "react";
import { useRecoilState, useRecoilValue, useSetRecoilState } from "recoil";
import { useMutation, useQueryClient } from '@tanstack/react-query';
import { message } from 'antd';
import {
  SupplyChainPlanningState as SupplyChainState,
  ErrorsState,
  selectedKeysState,
  HorizonSupplyRangeDataState,
  TreeDataState
} from "lib/bloc/atoms";
import Api from 'lib/Services';
import SUPPLY_ENDPOINTS from 'lib/Services/endpoints.supply';
import { queryFromApi } from 'lib/queryFetcher';
import {
  TAny,
  IMpsResponse,
  IItemsData,
  IMpsTableData,
  IMpsProduct,
  NavType,
} from "lib/typings";
import {
  toAdjPayload,
  getDayWeekMonthBetweenDates} from "lib/utils/helpers";
import {
  DAILY_DATE_FORMAT,
  DAILY_DISPLAY_FORMAT,
  MONTHLY_DATE_FORMAT,
  MONTHLY_DISPLAY_FORMAT,
  WEEKLY_DISPLAY_FORMAT
} from "lib/utils/helpers/constants";
import { getDataByGranularity } from "lib/utils/helpers/granularityData";
import SwitcherIcon from "components/SwitcherIcon";
import Storage from "../utils/helpers/Storage";
import { getSelectorLines } from "../utils/helpers/elementizers";
import { debounce } from "../utils/helpers/debounce";
import { devLog } from '../utils/helpers/logger';

// Utility: Yield control to browser to prevent UI freezing during heavy computations
const yieldToBrowser = () => new Promise(resolve => setTimeout(resolve, 0));

const MPS_DEBUG_LOG =
  typeof process !== "undefined" &&
  process.env &&
  process.env.NEXT_PUBLIC_MPS_DEBUG === "true";

const useSupply = () => {
  const queryClient = useQueryClient();
  const setErrorState = useSetRecoilState(ErrorsState);
  const [
    {
      loading,
      hasLoaded,
      data,
    },
    setSupplyChain,
  ] = useRecoilState(SupplyChainState);

  const [supplyHorizonRange, _setSupplyHorizonRange] = useRecoilState(HorizonSupplyRangeDataState);

  const { treeData, treeDataResponse } = useRecoilValue(TreeDataState);

  const [{ supplyChainKeys: selectedKey }, setSelectedKeys] = useRecoilState(selectedKeysState);

  const [saving, setSaving] = useState(false);

  // Legacy function for backward compatibility - simplified to match ISupplyChainPlanning interface
  // Note: Supply chain planning now uses MPS data structure via fetchMps/transformMpsResponse
  const onRefreshData = useCallback((
    rowData: Array<{
      key: string;
      row_title: string;
      editable?: boolean;
      className?: string;
      initial?: number | null;
      [dateKey: string]: string | boolean | number | null | undefined;
    }>,
    columns: Array<{
      key: string;
      title?: string;
      dataIndex: string;
      editable?: boolean;
      render?: (value: any, record: any) => any;
      onCell?: (record: any) => any;
      onHeaderCell?: (record: any) => any;
    }>,
    adjustments?: {
      planned_receipt?: Record<string, number | string | null | undefined>;
    },
    exelData?: IMpsProduct,
  ) => {
    setSupplyChain((state) => ({
      ...state,
      loading: false,
      hasLoaded: true,
      data: {
        columns,
        rowData,
        ...(adjustments && { adjustments }),
        ...(exelData && { exelData }),
      },
    }));
  }, [setSupplyChain]);

  const onSelect = useCallback(debounce(async (keys: Key[], info: TAny) => {
    setSelectedKeys((prev) => ({ ...prev, supplyChainKeys: info.node.key }))

    const selector = getSelectorLines(info.node.key, treeData, true)

    if (selector) {
      Storage.setTreeSelection(JSON.stringify(selector), NavType.SUPPLY)
      Storage.setSelectedTreeKey(JSON.stringify(keys), NavType.SUPPLY)
    }
  }, 300), [treeData, setSelectedKeys]); // Debounce for 300ms

  type UpdateAdjustmentsVars = {
    adjustments: { planned_receipt?: Record<string, number | string | null | undefined> };
    selector: any;
    loading?: boolean;
    shouldNotify?: boolean;
    itemIds?: string[];
  };

  const updateAdjustmentsMutation = useMutation({
    mutationFn: async (v: UpdateAdjustmentsVars) => {
      const payload: TAny = { nav_type: NavType.SUPPLY };
      if (v.adjustments.planned_receipt) payload.planned_receipts_adj = toAdjPayload(v.adjustments.planned_receipt as Record<string, number>);
      if (v.itemIds?.length) payload.item_ids = v.itemIds;
      else if (v.selector) payload.selector = v.selector;

      const { message: responseMsg, error, status } = await Api.put(SUPPLY_ENDPOINTS.ADJUSTMENTS, payload);
      if (error) throw { code: 'ADJ_FAILED', responseMsg, error };
      if (status === 400 || status === 404 || status === 500) throw { code: 'ADJ_SERVER', responseMsg };
      if (!responseMsg) throw { code: 'ADJ_FAILED', responseMsg: 'No response' };
      return responseMsg;
    },
    onMutate: (v) => { setSupplyChain((val) => ({ ...val, loading: v.loading !== false })); },
    onSuccess: (_msg, v) => {
      if (v.shouldNotify) message.success('Forecast was updated successfully');
      setSupplyChain((val) => ({ ...val, loading: false }));
    },
    onError: (err: TAny, v) => {
      setSupplyChain((prev) => ({ ...prev, loading: false }));
      if (v.shouldNotify) message.error(`Failed to update supply chain: ${err?.error?.message || err?.error?.error || err?.responseMsg || 'Unknown error'}`);
      if (err?.code === 'ADJ_SERVER') setErrorState((e) => ({ ...e, data: { error: 'An error occurred', message: err?.responseMsg }, isServerDown: true }));
    },
  });

  const onUpdateForecast = useCallback(async (
    adjustments: { planned_receipt?: Record<string, number | string | null | undefined> },
    selector: any,
    loading = true,
    shouldNotify = true,
    itemIds?: string[],
  ) => {
    try {
      await updateAdjustmentsMutation.mutateAsync({ adjustments, selector, loading, shouldNotify, itemIds });
      return true;
    } catch { return false; }
  }, [updateAdjustmentsMutation]);

  const onSave = useCallback(async (
    adjustments: {
      planned_receipt?: Record<string, number | string | null | undefined>;
    },
    itemIds: string[] | any, // Accept itemIds array or selector (for backward compatibility)
  ) => {
    setSaving(true);
    // For supply navigator, always use itemIds; selector is only for backward compatibility
    const isItemIdsArray = Array.isArray(itemIds) && itemIds.length > 0 && typeof itemIds[0] === 'string';
    const success = await onUpdateForecast(adjustments, isItemIdsArray ? null : itemIds, false, true, isItemIdsArray ? itemIds : undefined);
    setSaving(false);
    return success;
  }, [onUpdateForecast]);

  // Utility: compact date title per current granularity
  const formatDateToCompact = useCallback((dateString: string) => {
    const granularity = Storage.getGranularity();

    switch (granularity) {
      case 'd': {
        const date = new Date(dateString);
        const year = date.getFullYear().toString().slice(-2);
        const month = (date.getMonth() + 1).toString().padStart(2, '0');
        const day = date.getDate().toString().padStart(2, '0');
        return `${year}.${month}.${day}`;
      }
      case 'w': {
        // Handle already formatted ISO week strings like "2025-W46"
        const isoWeekMatch = dateString.match(/^(\d{4})-W(\d{1,2})$/);
        if (isoWeekMatch) {
          const [, fullYear, weekNumber] = isoWeekMatch;
          return `${fullYear.slice(-2)}-W${weekNumber.padStart(2, '0')}`;
        }
        // Format weekly dates as YY-Www (e.g., "25-W23")
        // Handle both legacy format "Apr-01->Apr-07" and ISO format "2025-11-11T00:00:00Z"
        let dateMoment;
        
        if (dateString.includes('->')) {
          // Parse the week start date from format like "Apr-01->Apr-07"
          const weekStart = dateString.split('->')[0].trim();
          // Try parsing as ISO format first, then MMM-DD format
          dateMoment = moment(weekStart, [DAILY_DATE_FORMAT, DAILY_DISPLAY_FORMAT, WEEKLY_DISPLAY_FORMAT]);
          
          // If MMM-DD format, we need to get the year from the horizon range
          if (!dateMoment.isValid() && weekStart.match(/^[A-Za-z]{3}-\d{2}$/)) {
            const horizonStart = supplyHorizonRange[0];
            if (horizonStart) {
              const horizonYear = moment(horizonStart, DAILY_DATE_FORMAT).year();
              dateMoment = moment(`${horizonYear}-${weekStart}`, DAILY_DISPLAY_FORMAT);
            } else {
              // Fallback to current year if horizon not available
              const currentYear = new Date().getFullYear();
              dateMoment = moment(`${currentYear}-${weekStart}`, DAILY_DISPLAY_FORMAT);
            }
          }
        } else {
          // Parse as ISO format or other standard formats
          dateMoment = moment(dateString, [DAILY_DATE_FORMAT, DAILY_DISPLAY_FORMAT, 'YYYY-MM-DDTHH:mm:ssZ', 'YYYY-MM-DDTHH:mm:ss.SSSZ']);
        }
        
        if (dateMoment.isValid()) {
          // Use the calendar year of the date (not ISO week year) to match IDR grid behavior
          // This ensures dates in 2026 show as "26", dates in 2027 show as "27", etc.
          const year = dateMoment.format('YY');
          const week = dateMoment.isoWeek().toString().padStart(2, '0');
          return `${year}-W${week}`;
        }
        return dateString;
      }
      case 'm': {
        // Parse the date string and format as YY.MMM (e.g., "25.DEC")
        const dateMoment = moment(dateString, [DAILY_DATE_FORMAT, MONTHLY_DATE_FORMAT, DAILY_DISPLAY_FORMAT, MONTHLY_DISPLAY_FORMAT]);
        if (dateMoment.isValid()) {
          const year = dateMoment.format('YY');
          const monthLabel = dateMoment.format('MMM').toUpperCase();
          return `${year}.${monthLabel}`;
        }
        // Fallback: try parsing as "YYYY-MM" format
        const monthlyParts = dateString.split('-');
        if (monthlyParts.length >= 2) {
          const monthlyYear = monthlyParts[0].slice(-2);
          const monthPart = monthlyParts[1];
          const monthMoment = moment(monthPart, ['MM', 'MMM']);
          if (monthMoment.isValid()) {
            const monthLabel = monthMoment.format('MMM').toUpperCase();
            return `${monthlyYear}.${monthLabel}`;
          }
          return `${monthlyYear}.${monthPart}`;
        }
        return dateString;
      }
      default:
        return dateString;
    }
  }, [supplyHorizonRange]);


  // Utility: Batch aggregate multiple data arrays by date (combine entries for the same date)
  // This is more efficient than calling aggregateByDate multiple times
  // Optimized to avoid nested loops and reduce object property access
  const batchAggregateByDate = (
    timeAxis: string[],
    dataArrays: { [key: string]: number[] }
  ): { aggregatedTimeAxis: string[]; aggregatedData: { [key: string]: number[] } } => {
    // Pre-allocate arrays for better performance
    const dateGroups = new Map<string, number[]>();
    const normalizedDateOrder: string[] = [];
    
    // Single pass to group indices by normalized date
    // Use substring instead of split for better performance
    const timeAxisLen = timeAxis.length;
    for (let i = 0; i < timeAxisLen; i++) {
      const dateStr = timeAxis[i];
      // Normalize date: "YYYY-MM-DD hh:mm:ss" or "YYYY-MM-DDTHH:mm:ssZ" -> "YYYY-MM-DD"
      // Fast substring extraction (first 10 chars are always "YYYY-MM-DD")
      const normalizedDate = dateStr.length >= 10 ? dateStr.substring(0, 10) : dateStr.split(' ')[0].split('T')[0];
      
      let indices = dateGroups.get(normalizedDate);
      if (!indices) {
        indices = [];
        dateGroups.set(normalizedDate, indices);
        normalizedDateOrder.push(normalizedDate);
      }
      indices.push(i);
    }

    // Pre-compute data array keys to avoid repeated Object.keys() calls
    const dataKeys = Object.keys(dataArrays);
    const numKeys = dataKeys.length;
    
    // Pre-allocate result arrays
    const aggregatedTimeAxis: string[] = [];
    const aggregatedData: { [key: string]: number[] } = {};
    for (let k = 0; k < numKeys; k++) {
      aggregatedData[dataKeys[k]] = [];
    }

    // Aggregate all data arrays in optimized nested loops
    const numDates = normalizedDateOrder.length;
    for (let d = 0; d < numDates; d++) {
      const normalizedDate = normalizedDateOrder[d];
      aggregatedTimeAxis.push(normalizedDate);
      const indices = dateGroups.get(normalizedDate)!;
      const numIndices = indices.length;
      
      // Aggregate all data arrays for this date
      for (let k = 0; k < numKeys; k++) {
        const key = dataKeys[k];
        const dataArray = dataArrays[key];
        let sum = 0;
        
        // Use for loop instead of reduce for better performance
        for (let i = 0; i < numIndices; i++) {
          const idx = indices[i];
          sum += dataArray[idx] || 0;
        }
        
        aggregatedData[key].push(sum);
      }
    }

    return { aggregatedTimeAxis, aggregatedData };
  };

  // Utility: Aggregate color arrays by date (take last value for each date, not sum)
  const aggregateColorsByDate = (
    timeAxis: string[],
    colorArray: (string | undefined)[]
  ): { aggregatedTimeAxis: string[]; aggregatedColors: (string | undefined)[] } => {
    const dateGroups = new Map<string, number[]>();
    const normalizedDateOrder: string[] = [];
    
    // Group indices by normalized date
    const timeAxisLen = timeAxis.length;
    for (let i = 0; i < timeAxisLen; i++) {
      const dateStr = timeAxis[i];
      const normalizedDate = dateStr.length >= 10 ? dateStr.substring(0, 10) : dateStr.split(' ')[0].split('T')[0];
      
      let indices = dateGroups.get(normalizedDate);
      if (!indices) {
        indices = [];
        dateGroups.set(normalizedDate, indices);
        normalizedDateOrder.push(normalizedDate);
      }
      indices.push(i);
    }

    // For each date, take the last color value
    const aggregatedTimeAxis: string[] = [];
    const aggregatedColors: (string | undefined)[] = [];
    
    for (const normalizedDate of normalizedDateOrder) {
      const indices = dateGroups.get(normalizedDate)!;
      aggregatedTimeAxis.push(normalizedDate);
      // Take the last index for this date (most recent time)
      const lastIndex = indices[indices.length - 1];
      aggregatedColors.push(colorArray[lastIndex]);
    }

    return { aggregatedTimeAxis, aggregatedColors };
  };


  // Utility: transform MPS API response into table structures used by SupplyChainTable
  // Supports progressive rendering via onTableReady callback
  const transformMpsResponse = useCallback(async (
    response: IMpsResponse,
    itemsData?: IItemsData[],
    onTableReady?: (table: IMpsTableData) => void
  ): Promise<IMpsTableData[]> => {
    const startTime = performance.now?.();
    if (!response || !response.items) {
      return [];
    }

    // Allow empty time_axis arrays - they're valid when we have initial inventory data
    // Check if time_axis exists and is an array (can be empty)
    if (response.time_axis !== undefined && !Array.isArray(response.time_axis)) {
      return [];
    }

    const { time_axis = [], items } = response;
    const tables: IMpsTableData[] = [];
    
    // Count total items to process for progress tracking
    const PRODUCTS_PER_CHUNK = 3; // Process 3 products at a time before yielding
    const TABLES_PER_BATCH = 3; // Send 3 tables per batch to onTableReady
    
    // Check if any item has initial column data defined (inventory or coverage)
    // This check is done once per transformation, not per item
    const hasInitialColumnData = Object.values(items).some(item => {
      const extendedItem = item as IMpsProduct & { initial_coverage_days?: number | null };
        return (
        (extendedItem.initial_inventory !== undefined && extendedItem.initial_inventory !== null) ||
        (extendedItem.initial_coverage_days !== undefined && extendedItem.initial_coverage_days !== null)
        );
    });

    // Pre-build lookup maps for efficient O(1) access instead of O(n) array.find()
    // Build a map of item ID to product/location info if itemsData is provided
    // Use string keys to support string item IDs like "L_SPARE+P_2660222"
    const itemInfoMap = new Map<string, { productName: string; locationName: string; productLocationId: string }>();
    
    if (itemsData) {
      itemsData.forEach(loc => {
        loc.products.forEach(prod => {
          // Convert numeric IDs to strings for consistent lookup
          const itemIdKey = String(prod.id);
          itemInfoMap.set(itemIdKey, {
            productName: prod.name,
            locationName: loc.name,
            productLocationId: typeof loc.id === 'string' ? loc.id : String(loc.id),
          });
        });
      });
    }

    // Process items in chunks to prevent UI freezing
    let itemCount = 0;
    const itemEntries = Object.entries(items);

    for (const [itemIdStr, item] of itemEntries) {
      // Yield control to browser every PRODUCTS_PER_CHUNK items to prevent UI freeze
      if (itemCount > 0 && itemCount % PRODUCTS_PER_CHUNK === 0) {
          await yieldToBrowser();
        }
      itemCount++;
      
      // Keep itemId as string to support string IDs like "L_SPARE+P_2660222"
      const itemId = itemIdStr;
      
      if (MPS_DEBUG_LOG) {
        // eslint-disable-next-line no-console
        console.log(`[useSupply] Processing item ${itemCount}:`, {
          itemId,
          hasForecasts: Array.isArray(item.forecasts),
          forecastsLength: item.forecasts?.length || 0,
          hasTimeAxis: time_axis.length > 0,
        });
      }
      
      // Get item info from itemsData if available, otherwise use fallbacks
      const itemInfo = itemInfoMap.get(itemId);
      const locationName = itemInfo?.locationName || itemId;
      const productName = itemInfo?.productName || itemId;
      const productLocationId = itemInfo?.productLocationId ?? itemId;

        // Get initial inventory / coverage from backend (default to 0 / null if not provided)
      const extendedItem = item as IMpsProduct & { initial_coverage_days?: number | null; initial_coverage_color?: string };
      
      // Check if this item has initial data
      const hasInitialData = (extendedItem.initial_inventory !== undefined && extendedItem.initial_inventory !== null) ||
        (extendedItem.initial_coverage_days !== undefined && extendedItem.initial_coverage_days !== null);
      
      // Skip items that have no data at all (no time_axis AND no initial data)
      if (time_axis.length === 0 && !hasInitialData) {
        if (MPS_DEBUG_LOG) {
          devLog(`[useSupply] Skipping item ${itemId}: no time_axis and no initial data`, {
            timeAxisLength: time_axis.length,
            hasInitialData,
            initialInventory: extendedItem.initial_inventory,
            initialCoverageDays: extendedItem.initial_coverage_days,
          });
        }
        continue;
      }
      
      const initialInventory = extendedItem.initial_inventory ?? 0;
      const initialCoverageDays = (extendedItem.initial_coverage_days !== undefined && extendedItem.initial_coverage_days !== null)
        ? Number(extendedItem.initial_coverage_days)
        : null;
  
      // Ensure all data arrays exist and are arrays (handle missing fields gracefully)
      const rawForecasts = Array.isArray(item.forecasts) ? item.forecasts : [];
      const rawSalesOrders = Array.isArray(item.sales_orders) ? item.sales_orders : [];
      const rawDependentDemand = Array.isArray(item.dependent_demand) ? item.dependent_demand : [];
      const rawDistributionDemand = Array.isArray(item.distribution_demand) ? item.distribution_demand : [];
      const rawPlannedReceipts = Array.isArray(item.planned_receipts) ? item.planned_receipts : [];
      const rawConfirmedReceipts = Array.isArray(item.confirmed_receipts) ? item.confirmed_receipts : [];
      const rawCommittedReceipts = Array.isArray(item.committed_receipts) ? item.committed_receipts : [];
      
      // These fields are provided by backend (may be missing in older API versions)
      const rawProjectedInventorySource = Array.isArray(item.inventories)
        ? item.inventories
        : null;
      const rawProjectedInventory = rawProjectedInventorySource ?? (rawForecasts.length > 0 ? Array(rawForecasts.length).fill(0) : []);
      const rawDaysCoverageSource = Array.isArray(item.coverages)
        ? item.coverages
        : null;
      const rawDaysCoverage = rawDaysCoverageSource ?? (rawForecasts.length > 0 ? Array(rawForecasts.length).fill(0) : []);
      // Extract coverage_colors from backend (take last value for each date, similar to coverages)
      const rawCoverageColorsSource = Array.isArray(item.coverage_colors)
        ? item.coverage_colors
        : null;
      const rawCoverageColors = rawCoverageColorsSource ?? (rawForecasts.length > 0 ? Array(rawForecasts.length).fill(undefined) : []);
      const rawTotalDemand = Array.isArray(item.total_demand) ? item.total_demand : (rawForecasts.length > 0 ? Array(rawForecasts.length).fill(0) : []);
      const rawTotalReceipts = Array.isArray(item.total_receipts) ? item.total_receipts : (rawForecasts.length > 0 ? Array(rawForecasts.length).fill(0) : []);
      
      if (MPS_DEBUG_LOG) {
        // eslint-disable-next-line no-console
        console.log(`[useSupply] Processing item ${itemId}:`, {
          timeAxisLength: time_axis.length,
          hasInitialData,
          forecastsLength: rawForecasts.length,
          productLocationId,
          locationName,
          productName,
        });
      }

        // Batch aggregate all data arrays by date in one pass (sum values for same date with different hours)
        // Dates come as "YYYY-MM-DD hh:mm:ss", we normalize to "YYYY-MM-DD" for aggregation
        // For very large time axes, this could still be slow, but we yield after each product
        const aggregatedResult = batchAggregateByDate(time_axis, {
          forecasts: rawForecasts,
          salesOrders: rawSalesOrders,
          dependentDemand: rawDependentDemand,
          distributionDemand: rawDistributionDemand,
          plannedReceipts: rawPlannedReceipts,
          confirmedReceipts: rawConfirmedReceipts,
          committedReceipts: rawCommittedReceipts,
          projected_inventory: rawProjectedInventory,
          days_coverage: rawDaysCoverage,
          total_demand: rawTotalDemand,
          total_receipts: rawTotalReceipts,
        });
        
        // Yield after aggregation for very large datasets
        if (time_axis.length > 500) {
          await yieldToBrowser();
        }

        // Get current granularity
        const granularity = Storage.getGranularity();
        
        // Use the aggregated time axis
        const {aggregatedTimeAxis} = aggregatedResult;
        
        // Extract aggregated data arrays
        const {forecasts} = aggregatedResult.aggregatedData;
        const {salesOrders} = aggregatedResult.aggregatedData;
        const {dependentDemand} = aggregatedResult.aggregatedData;
        const {distributionDemand} = aggregatedResult.aggregatedData;
        const {plannedReceipts} = aggregatedResult.aggregatedData;
        const {confirmedReceipts} = aggregatedResult.aggregatedData;
        const {committedReceipts} = aggregatedResult.aggregatedData;
        const projectedInventory = aggregatedResult.aggregatedData.projected_inventory;
        const daysCoverage = aggregatedResult.aggregatedData.days_coverage;
        const totalDemand = aggregatedResult.aggregatedData.total_demand;
        const totalReceipts = aggregatedResult.aggregatedData.total_receipts;

        // Aggregate coverage colors by date (take last value for each date)
        const aggregatedColorsResult = aggregateColorsByDate(time_axis, rawCoverageColors);
        const aggregatedCoverageColors = aggregatedColorsResult.aggregatedColors;

        // Convert daily data to granularity-based format (weekly/monthly if needed)
        // Build date-keyed objects from arrays for grouping
        // Note: groupByWeek expects dates in DAILY_DISPLAY_FORMAT (DAILY_DISPLAY_FORMAT), 
        // but aggregatedTimeAxis has dates in DAILY_DATE_FORMAT format, so we need to convert
        const buildDateObject = (dataArray: number[], timeAxis: string[]): Record<string, number> => {
          const obj: Record<string, number> = {};
          timeAxis.forEach((date, index) => {
            // Convert DAILY_DATE_FORMAT to DAILY_DISPLAY_FORMAT format for groupByWeek
            const dateMoment = moment(date, DAILY_DATE_FORMAT);
            if (dateMoment.isValid()) {
              const formattedDate = dateMoment.format(DAILY_DISPLAY_FORMAT);
              obj[formattedDate] = dataArray[index] || 0;
            } else {
              // Fallback: use date as-is if parsing fails
              obj[date] = dataArray[index] || 0;
            }
          });
          return obj;
        };

        // Group data by granularity if needed
        const groupDataByGranularity = (dataObj: Record<string, number>): Record<string, number> => {
          if (granularity === 'd') {
            // For daily, convert back to DAILY_DATE_FORMAT format
            const result: Record<string, number> = {};
            Object.entries(dataObj).forEach(([date, value]) => {
              const dateMoment = moment(date, DAILY_DISPLAY_FORMAT);
              if (dateMoment.isValid()) {
                result[dateMoment.format(DAILY_DATE_FORMAT)] = value;
              } else {
                result[date] = value;
              }
            });
            return result;
          }
          // For weekly/monthly, getDataByGranularity returns objects with keys like "Apr-01->Apr-07"
          return getDataByGranularity(dataObj) as Record<string, number>;
        };

        // Special grouping for projected_inventory and days_coverage
        // Uses the last day of the previous period instead of aggregating
        const groupDataByGranularityLastDay = (dataObj: Record<string, number>, timeAxis: string[]): Record<string, number> => {
          if (granularity === 'd') {
            // For daily, convert back to DAILY_DATE_FORMAT format
            const result: Record<string, number> = {};
            Object.entries(dataObj).forEach(([date, value]) => {
              const dateMoment = moment(date, DAILY_DISPLAY_FORMAT);
              if (dateMoment.isValid()) {
                result[dateMoment.format(DAILY_DATE_FORMAT)] = value;
              } else {
                result[date] = value;
              }
            });
            return result;
          }

          // Get the grouped keys for the time axis
          const startDate = timeAxis[0];
          const endDate = timeAxis[timeAxis.length - 1];
          if (!startDate || !endDate) {
            return {};
          }

          const groupedKeys = getDayWeekMonthBetweenDates(granularity, [startDate, endDate]);
          const result: Record<string, number> = {};

          groupedKeys.forEach((groupedKey) => {
            let lastDayOfPreviousPeriod: moment.Moment | null = null;

            if (granularity === 'w' && groupedKey.includes('->')) {
              // For weekly: "Apr-01->Apr-07" - get the last day of the previous week
              const [startPart] = groupedKey.split('->').map(s => s.trim());
              // Parse the week start date
              const weekStartMoment = moment(startPart, WEEKLY_DISPLAY_FORMAT);
              if (weekStartMoment.isValid()) {
                // Get the year from the time axis
                const firstDateMoment = moment(timeAxis[0], DAILY_DATE_FORMAT);
                if (firstDateMoment.isValid()) {
                  weekStartMoment.year(firstDateMoment.year());
                }
                // Find the actual week start in the time axis
                for (const dateStr of timeAxis) {
                  const dateMoment = moment(dateStr, DAILY_DATE_FORMAT);
                  if (dateMoment.isValid() && dateMoment.isoWeek() === weekStartMoment.isoWeek() && 
                      dateMoment.year() === weekStartMoment.year()) {
                    // Last day of previous week is one day before week start
                    lastDayOfPreviousPeriod = dateMoment.clone().subtract(1, 'day');
                    break;
                  }
                }
              }
            } else if (granularity === 'm') {
              // For monthly: get the last day of the previous month
              const monthMoment = moment(groupedKey, MONTHLY_DISPLAY_FORMAT);
              if (monthMoment.isValid()) {
                // Last day of previous month
                lastDayOfPreviousPeriod = monthMoment.clone().startOf('month').subtract(1, 'day');
              }
            }

            // Find the value for the last day of previous period
            if (lastDayOfPreviousPeriod && lastDayOfPreviousPeriod.isValid()) {
              const lastDayKey = lastDayOfPreviousPeriod.format(DAILY_DISPLAY_FORMAT);
              // Look for the value in dataObj (which uses DAILY_DISPLAY_FORMAT format)
              if (dataObj[lastDayKey] !== undefined) {
                result[groupedKey] = dataObj[lastDayKey];
              } else {
                // Try to find the closest date in the time axis
                let closestDate: string | null = null;
                let minDiff = Infinity;

                for (const dateStr of timeAxis) {
                  const dateMoment = moment(dateStr, DAILY_DATE_FORMAT);
                  if (dateMoment.isValid()) {
                    const diff = Math.abs(dateMoment.diff(lastDayOfPreviousPeriod, 'days'));
                    if (diff < minDiff && dateMoment.isSameOrBefore(lastDayOfPreviousPeriod)) {
                      minDiff = diff;
                      closestDate = dateMoment.format(DAILY_DISPLAY_FORMAT);
                    }
                  }
                }

                if (closestDate && dataObj[closestDate] !== undefined) {
                  result[groupedKey] = dataObj[closestDate];
                } else {
                  result[groupedKey] = 0;
                }
              }
            } else {
              result[groupedKey] = 0;
            }
          });

          return result;
        };

        // Convert arrays to objects, then group by granularity
        const forecastsObj = groupDataByGranularity(buildDateObject(forecasts, aggregatedTimeAxis));
        const salesOrdersObj = groupDataByGranularity(buildDateObject(salesOrders, aggregatedTimeAxis));
        const dependentDemandObj = groupDataByGranularity(buildDateObject(dependentDemand, aggregatedTimeAxis));
        const distributionDemandObj = groupDataByGranularity(buildDateObject(distributionDemand, aggregatedTimeAxis));
        const plannedReceiptsObj = groupDataByGranularity(buildDateObject(plannedReceipts, aggregatedTimeAxis));
        const confirmedReceiptsObj = groupDataByGranularity(buildDateObject(confirmedReceipts, aggregatedTimeAxis));
        const committedReceiptsObj = groupDataByGranularity(buildDateObject(committedReceipts, aggregatedTimeAxis));
        // Use special grouping for projected_inventory and days_coverage
        const projectedInventoryObj = groupDataByGranularityLastDay(buildDateObject(projectedInventory, aggregatedTimeAxis), aggregatedTimeAxis);
        const daysCoverageObj = groupDataByGranularityLastDay(buildDateObject(daysCoverage, aggregatedTimeAxis), aggregatedTimeAxis);
        const totalDemandObj = groupDataByGranularity(buildDateObject(totalDemand, aggregatedTimeAxis));
        const totalReceiptsObj = groupDataByGranularity(buildDateObject(totalReceipts, aggregatedTimeAxis));

        // Group coverage colors by granularity (using last day approach, similar to days_coverage)
        const buildColorObject = (colorArray: (string | undefined)[], timeAxis: string[]): Record<string, string | undefined> => {
          const obj: Record<string, string | undefined> = {};
          timeAxis.forEach((date, index) => {
            // For daily granularity, keep dates in DAILY_DATE_FORMAT to match periodKey format
            if (granularity === 'd') {
              obj[date] = colorArray[index];
            } else {
              // For weekly/monthly, convert to DAILY_DISPLAY_FORMAT for grouping
              const dateMoment = moment(date, DAILY_DATE_FORMAT);
              if (dateMoment.isValid()) {
                const formattedDate = dateMoment.format(DAILY_DISPLAY_FORMAT);
                obj[formattedDate] = colorArray[index];
              } else {
                obj[date] = colorArray[index];
              }
            }
          });
          return obj;
        };
        
        // Group colors by granularity (similar to groupDataByGranularityLastDay but for colors)
        // For weekly/monthly: use the color from the last day of the previous period
        const groupColorsByGranularityLastDay = (dataObj: Record<string, string | undefined>, timeAxis: string[]): Record<string, string | undefined> => {
          if (granularity === 'd') {
            // For daily, keys are already in DAILY_DATE_FORMAT, return as-is
            return dataObj;
          }

          // Get the grouped keys for the time axis
          const startDate = timeAxis[0];
          const endDate = timeAxis[timeAxis.length - 1];
          if (!startDate || !endDate) {
            return {};
          }

          const groupedKeys = getDayWeekMonthBetweenDates(granularity, [startDate, endDate]);
          const result: Record<string, string | undefined> = {};

          groupedKeys.forEach((groupedKey, index) => {
            let lastDayOfPreviousPeriod: moment.Moment | null = null;

            if (granularity === 'w' && groupedKey.includes('->')) {
              // For weekly: "Apr-01->Apr-07" - get the last day of the previous week
              const [startPart] = groupedKey.split('->').map(s => s.trim());
              // Parse the week start date
              const weekStartMoment = moment(startPart, WEEKLY_DISPLAY_FORMAT);
              if (weekStartMoment.isValid()) {
                // Get the year from the time axis
                const firstDateMoment = moment(timeAxis[0], DAILY_DATE_FORMAT);
                if (firstDateMoment.isValid()) {
                  weekStartMoment.year(firstDateMoment.year());
                }
                // Find the actual week start in the time axis
                for (const dateStr of timeAxis) {
                  const dateMoment = moment(dateStr, DAILY_DATE_FORMAT);
                  if (dateMoment.isValid() && dateMoment.isoWeek() === weekStartMoment.isoWeek() && 
                      dateMoment.year() === weekStartMoment.year()) {
                    // Last day of previous week is one day before week start
                    lastDayOfPreviousPeriod = dateMoment.clone().subtract(1, 'day');
                    break;
                  }
                }
              }
            } else if (granularity === 'm') {
              // For monthly: get the last day of the previous month
              const monthMoment = moment(groupedKey, MONTHLY_DISPLAY_FORMAT);
              if (monthMoment.isValid()) {
                // Last day of previous month
                lastDayOfPreviousPeriod = monthMoment.clone().startOf('month').subtract(1, 'day');
              }
            }

            // Find the color for the last day of previous period
            if (lastDayOfPreviousPeriod && lastDayOfPreviousPeriod.isValid()) {
              const lastDayKey = lastDayOfPreviousPeriod.format(DAILY_DISPLAY_FORMAT);
              
              // First, try direct lookup in dataObj
              if (dataObj[lastDayKey] !== undefined) {
                result[groupedKey] = dataObj[lastDayKey];
              } else {
                // Fallback: find the closest date on or before the last day of previous period
                let closestDate: string | null = null;
                let minDiff = Infinity;

                // Iterate through all dates in dataObj to find the closest one
                for (const dateKey in dataObj) {
                  const dateMoment = moment(dateKey, DAILY_DISPLAY_FORMAT);
                  if (dateMoment.isValid()) {
                    // Only consider dates on or before the last day of previous period
                    if (dateMoment.isSameOrBefore(lastDayOfPreviousPeriod)) {
                      const diff = Math.abs(dateMoment.diff(lastDayOfPreviousPeriod, 'days'));
                      if (diff < minDiff) {
                        minDiff = diff;
                        closestDate = dateKey;
                      }
                    }
                  }
                }

                // Use the closest date's color, or undefined if none found
                if (closestDate && dataObj[closestDate] !== undefined) {
                  result[groupedKey] = dataObj[closestDate];
                } else {
                  // Fallback: if we can't find a matching date, try to use the color from the same index
                  // This ensures we always have a color for each period
                  const dataObjKeys = Object.keys(dataObj);
                  if (index < dataObjKeys.length) {
                    result[groupedKey] = dataObj[dataObjKeys[index]];
                  } else {
                    result[groupedKey] = undefined;
                  }
                }
              }
            } else {
              // Fallback: if we can't determine the last day, try to use the color from the same index
              const dataObjKeys = Object.keys(dataObj);
              if (index < dataObjKeys.length) {
                result[groupedKey] = dataObj[dataObjKeys[index]];
              } else {
                result[groupedKey] = undefined;
              }
            }
          });

          return result;
        };
        
        const coverageColorsObj = groupColorsByGranularityLastDay(buildColorObject(aggregatedCoverageColors, aggregatedTimeAxis), aggregatedTimeAxis);

        // Get the time axis for the selected granularity
        // For weekly/monthly, we need to get the grouped keys (like "Apr-01->Apr-07") but also track the actual dates for formatting
        let timeAxisForGranularity: string[] = [];
        const dateToKeyMap: Map<string, string> = new Map(); // Maps actual dates to grouped keys for data lookup
        
        if (granularity === 'd') {
          timeAxisForGranularity = aggregatedTimeAxis;
        } else {
          // Get the grouped keys from getDayWeekMonthBetweenDates (for data lookup)
          const startDate = aggregatedTimeAxis[0];
          const endDate = aggregatedTimeAxis[aggregatedTimeAxis.length - 1];
          if (startDate && endDate) {
            const groupedKeys = getDayWeekMonthBetweenDates(granularity, [startDate, endDate]);
            
            // Build a map from grouped keys to actual dates for formatting
            // For each grouped key, find the corresponding actual date from aggregatedTimeAxis
            groupedKeys.forEach((groupedKey) => {
              if (granularity === 'w' && groupedKey.includes('->')) {
                // For weekly: "Apr-01->Apr-07" - find the first date in this week
                const [startPart] = groupedKey.split('->').map(s => s.trim());
                // Try to find a date that matches the start part
                for (const dateStr of aggregatedTimeAxis) {
                  const dateMoment = moment(dateStr, DAILY_DATE_FORMAT);
                  if (dateMoment.isValid()) {
                    const dateFormatted = dateMoment.format(WEEKLY_DISPLAY_FORMAT);
                    // Check if this date matches the week start
                    if (dateFormatted === startPart) {
                      dateToKeyMap.set(groupedKey, dateStr);
                      break;
                    }
                  }
                }
                // If no exact match, use ISO week calculation to find matching week
                if (!dateToKeyMap.has(groupedKey)) {
                  // Parse the grouped key to get week info
                  const startMoment = moment(startPart, WEEKLY_DISPLAY_FORMAT);
                  if (startMoment.isValid()) {
                    // Try to find a date in the same ISO week
                    for (const dateStr of aggregatedTimeAxis) {
                      const dateMoment = moment(dateStr, DAILY_DATE_FORMAT);
                      if (dateMoment.isValid()) {
                        // Check if same ISO week (handles year boundaries)
                        const dateFormatted = dateMoment.format(WEEKLY_DISPLAY_FORMAT);
                        if (dateFormatted === startPart || 
                            (dateMoment.isoWeek() === startMoment.isoWeek() && 
                             dateMoment.format('MMM') === startMoment.format('MMM'))) {
                          dateToKeyMap.set(groupedKey, dateStr);
                          break;
                        }
                      }
                    }
                  }
                }
              } else if (granularity === 'm') {
                // For monthly: groupedKey is in "YYYY-MMM" format (e.g., "2025-Dec", "2026-Jan")
                // Find the first date in aggregatedTimeAxis that matches this month
                const groupedKeyMoment = moment(groupedKey, MONTHLY_DISPLAY_FORMAT);
                if (groupedKeyMoment.isValid()) {
                  const targetYear = groupedKeyMoment.year();
                  const targetMonth = groupedKeyMoment.month(); // 0-11
                  
                  for (const dateStr of aggregatedTimeAxis) {
                    const dateMoment = moment(dateStr, DAILY_DATE_FORMAT);
                    if (dateMoment.isValid()) {
                      // Check if this date is in the target year and month
                      if (dateMoment.year() === targetYear && dateMoment.month() === targetMonth) {
                        dateToKeyMap.set(groupedKey, dateStr);
                        break;
                      }
                    }
                  }
                }
              }
            });
            
            timeAxisForGranularity = groupedKeys;
          }
        }

        // All data is provided by backend - grouped by granularity if needed
        const rowConfigs = [
          {
            key: 'forecast',
            row_title: 'Forecast',
            editable: false,
            className: 'bg-primary-dark text-black',
            dataObj: forecastsObj,
          },
          {
            key: 'sales_orders',
            row_title: 'Sales orders',
            editable: false,
            className: 'bg-primary-dark text-black',
            dataObj: salesOrdersObj,
          },
          {
            key: 'dependent_demand',
            row_title: 'Dependent Demand',
            editable: false,
            className: 'bg-primary-dark text-black',
            dataObj: dependentDemandObj,
          },
          {
            key: 'distribution_demand',
            row_title: 'Distribution Demand',
            editable: false,
            className: 'bg-primary-dark text-black',
            dataObj: distributionDemandObj,
          },
          {
            key: 'total_demand',
            row_title: 'Total Demand',
            editable: false,
            className: 'font-bold bg-primary-darker text-black',
            dataObj: totalDemandObj,
          },
          {
            key: 'planned_receipt',
            row_title: 'Planned Receipt',
            editable: true,
            className: 'bg-white text-black',
            dataObj: plannedReceiptsObj,
          },
          {
            key: 'confirmed_receipt',
            row_title: 'Confirmed Receipt',
            editable: false,
            className: 'bg-primary-dark text-black',
            dataObj: confirmedReceiptsObj,
          },
          {
            key: 'committed_receipts',
            row_title: 'Committed Receipts',
            editable: false,
            className: 'bg-primary-dark text-black',
            dataObj: committedReceiptsObj,
          },
          {
            key: 'total_receipts',
            row_title: 'Total Receipts',
            editable: false,
            className: 'font-bold bg-primary-darker text-black',
            dataObj: totalReceiptsObj,
          },
          {
            key: 'projected_inventory',
            row_title: 'Projected inventory',
            editable: false,
            className: 'bg-primary-dark text-black',
            dataObj: projectedInventoryObj,
          },
          {
            key: 'days_coverage',
            row_title: 'Days Coverage',
            editable: false,
            dataObj: daysCoverageObj,
            coverageColorsObj: coverageColorsObj,
          },
        ];

        // Build row data from granularity-grouped objects
        // Use for loop instead of map for better performance
        const rowData: Array<{
          key: string;
          row_title: string;
          editable?: boolean;
          className?: string;
          initial?: number | null;
          [dateKey: string]: string | boolean | number | null | undefined;
        }> = [];
        
        const configsLen = rowConfigs.length;
        const axisLen = timeAxisForGranularity.length;
        
        for (let c = 0; c < configsLen; c++) {
          const config = rowConfigs[c];
          const row: {
            key: string;
            row_title: string;
            editable?: boolean;
            className?: string;
            initial?: number | null;
            [dateKey: string]: string | boolean | number | null | undefined;
          } = {
            key: config.key,
            row_title: config.row_title,
            editable: config.editable,
          };

          if (config.className) {
            row.className = config.className;
          }

          // Use initial_inventory from backend for projected_inventory
          if (config.key === 'projected_inventory') {
            row.initial = initialInventory;
            if (MPS_DEBUG_LOG) {
              devLog(`[useSupply] Set initial for projected_inventory:`, initialInventory);
            }
          } else if (config.key === 'days_coverage') {
            // Use initial_coverage_days from backend (0 is valid when inventory is 0)
            row.initial = initialCoverageDays;
            if (extendedItem.initial_coverage_color) {
              (row as any)._initialCoverageColor = extendedItem.initial_coverage_color;
            }
          } else {
            row.initial = null;
          }

          // Fill row with granularity-grouped data
          // dataObj keys match timeAxisForGranularity (e.g., "Apr-01->Apr-07" for weekly)
          const {dataObj} = config;
          
          // Store coverage colors for days_coverage row
          if (config.key === 'days_coverage' && (config as any).coverageColorsObj) {
            const coverageColors = (config as any).coverageColorsObj as Record<string, string | undefined>;
            
            if (coverageColors && Object.keys(coverageColors).length > 0) {
              (row as any)._coverageColors = {} as Record<string, string | undefined>;
              const colorKeys = Object.keys(coverageColors);
              const colorValues = Object.values(coverageColors);
              
              for (let i = 0; i < axisLen; i++) {
                const periodKey = timeAxisForGranularity[i];
                // Try direct key lookup first
                let color = coverageColors[periodKey];
                
                // If direct lookup fails, try matching by index (for cases where keys don't match exactly)
                // This is especially important for weekly/monthly where key formats might differ
                if (!color && i < colorValues.length && colorValues[i]) {
                  color = colorValues[i];
                }
                
                // If still no color, try to find a matching key by normalizing dates (for daily)
                if (!color && granularity === 'd') {
                  const normalizedPeriodKey = periodKey.length >= 10 ? periodKey.substring(0, 10) : periodKey.split(' ')[0].split('T')[0];
                  const matchingKey = colorKeys.find(key => {
                    const normalizedKey = key.length >= 10 ? key.substring(0, 10) : key.split(' ')[0].split('T')[0];
                    return normalizedPeriodKey === normalizedKey;
                  });
                  if (matchingKey) {
                    color = coverageColors[matchingKey];
                  }
                }
                
                // For weekly/monthly, if still no color, try to match by iterating through colorKeys
                // This handles cases where the grouped key format might differ slightly
                if (!color && (granularity === 'w' || granularity === 'm')) {
                  // Try exact match first (already tried above)
                  // Then try partial match for weekly keys (e.g., "Apr-01->Apr-07" might match "Apr-01->Apr-07")
                  const matchingKey = colorKeys.find(key => {
                    // For weekly keys with "->", try matching the start part
                    if (granularity === 'w' && periodKey.includes('->') && key.includes('->')) {
                      const periodStart = periodKey.split('->')[0].trim();
                      const keyStart = key.split('->')[0].trim();
                      return periodStart === keyStart;
                    }
                    // For exact match
                    return key === periodKey;
                  });
                  if (matchingKey) {
                    color = coverageColors[matchingKey];
                  }
                }
                
                if (color) {
                  (row as any)._coverageColors[periodKey] = color;
                }
              }
            }
          }
          
          for (let i = 0; i < axisLen; i++) {
            const periodKey = timeAxisForGranularity[i];
            // For weekly, periodKey is like "Apr-01->Apr-07", which matches the key in dataObj
            row[periodKey] = dataObj[periodKey] ?? 0;
          }

          rowData.push(row);
        }

        // Build columns using granularity-based time axis
        // Format titles using formatDateToCompact for display
        const columns = [
          {
            key: 'row_title',
            dataIndex: 'row_title',
            fixed: 'left' as const,
            width: 150,
            title: '',
          },
          // Only include initial column if at least one product has initial data
          ...(hasInitialColumnData ? [{
            key: 'initial',
            title: 'INITIAL',
            dataIndex: 'initial',
            fixed: 'left' as const,
            width: 80,
          }] : []),
          ...timeAxisForGranularity.map((periodKey) => {
            // For weekly/monthly, use the actual date for formatting, but keep periodKey for data lookup
            const dateForFormatting = granularity === 'd' ? periodKey : (dateToKeyMap.get(periodKey) || periodKey);
            return {
            key: periodKey,
            title: formatDateToCompact(dateForFormatting), // Format title using actual date (e.g., "26-W01" for weekly)
            dataIndex: periodKey, // Keep original format for data lookup (e.g., "Apr-01->Apr-07" for weekly)
            editable: true,
            width: 80,
            render: (value: any) => {
              const displayValue = typeof value === 'number'
                ? (Number.isInteger(value) ? value : Number(value).toFixed(2))
                : (value ?? '');
              return displayValue;
            },
          };
          }),
        ];

        const table: IMpsTableData = {
          rowData,
          columns,
          productName,
          locationName,
          productLocationId,
        };
        
        tables.push(table);
        
        // Batch tables: send 3 at a time for progressive rendering
        if (onTableReady && tables.length % TABLES_PER_BATCH === 0) {
          const batchStart = tables.length - TABLES_PER_BATCH;
          const batchEnd = tables.length;
          const batch = tables.slice(batchStart, batchEnd);
          
          // Send batch of 3 tables
          batch.forEach((t) => onTableReady(t));
          // Use requestAnimationFrame to ensure UI update happens in next frame
          await new Promise(resolve => requestAnimationFrame(resolve));
      }
    }

    // Send remaining tables if any (incomplete last batch)
    if (onTableReady && tables.length % TABLES_PER_BATCH !== 0) {
      const batchStart = Math.floor(tables.length / TABLES_PER_BATCH) * TABLES_PER_BATCH;
      const remainingTables = tables.slice(batchStart);
      remainingTables.forEach((t) => onTableReady(t));
      await new Promise(resolve => requestAnimationFrame(resolve));
    }

    if (MPS_DEBUG_LOG && typeof performance !== 'undefined' && startTime != null) {
      // eslint-disable-next-line no-console
      console.log('[useSupply] transformMpsResponse completed in',
        Math.round(performance.now() - startTime),
        'ms for',
        tables.length,
        'tables',
      );
    }

    return tables;
  }, []);

  const mpsMutation = useMutation({
    mutationFn: async (v: { item_ids?: string[] }) => {
      const payload: TAny = { nav_type: NavType.SUPPLY };
      if (v.item_ids?.length) payload.item_ids = v.item_ids;
      const { data, error } = await Api.post(SUPPLY_ENDPOINTS.MPS, payload);
      if (error) throw error;
      return data;
    },
  });

  const fetchMps = useCallback(async (
    _selector: any,
    itemIds: string[] | undefined,
    itemsData?: Array<{ id: string; name: string; products: Array<{ id: number; name: string }> }>,
    onTableReady?: (table: IMpsTableData) => void
  ) => {
    try {
      const data = await mpsMutation.mutateAsync({ item_ids: itemIds });
      const tables = await transformMpsResponse(data as TAny, itemsData, onTableReady);
      return { data: tables, error: null } as any;
    } catch (e) {
      return { data: null, error: e } as any;
    }
  }, [transformMpsResponse, mpsMutation]);

  // Transform coverage report data by granularity (similar in spirit to transformMpsResponse, but simpler)
  // New structure: { time_axis: [...], items: { "itemId": [coverages], ... } }
  const transformCoverageReport = useCallback((response: any) => {
    if (!response || !response.time_axis || !response.items) {
      return response;
    }

    const granularity = Storage.getGranularity();

    // If daily, return as-is (API already filters by horizon)
    if (granularity === 'd') {
      return response;
    }

    // Convert each original time axis entry to a moment (trim to date only)
    const dateMoments: moment.Moment[] = response.time_axis.map((date: string) => {
      if (!date) return moment.invalid();
      // Handle ISO format: "2025-11-05T00:00:00Z" or "2025-11-05 00:00:00" or "2025-11-05"
      const normalized = date.split('T')[0].split(' ')[0];
      return moment(normalized, DAILY_DATE_FORMAT, true);
    });

    // Build mapping: original index -> key (week or month)
    const keyToIndicesMap = new Map<string, number[]>();

    dateMoments.forEach((dateMoment, index) => {
      if (!dateMoment.isValid()) {
        return;
      }

      let key: string;
      if (granularity === 'w') {
        const isoYear = dateMoment.isoWeekYear();
        const isoWeek = dateMoment.isoWeek();
        key = `${isoYear}-W${String(isoWeek).padStart(2, '0')}`;
      } else { // 'm'
        key = dateMoment.format(MONTHLY_DATE_FORMAT);
      }

      // Track which original indices belong to this key
      if (!keyToIndicesMap.has(key)) {
        keyToIndicesMap.set(key, []);
      }
      keyToIndicesMap.get(key)!.push(index);
    });

    // Build unique keys in chronological order
    const uniqueKeys: string[] = [];
    const keyIndexMap = new Map<string, number>();

    if (granularity === 'w') {
      // Sort weeks chronologically: extract year and week, sort by year then week
      const sortedKeys = Array.from(keyToIndicesMap.keys()).sort((a, b) => {
        const [yearA, weekA] = a.split('-W').map(Number);
        const [yearB, weekB] = b.split('-W').map(Number);
        if (yearA !== yearB) return yearA - yearB;
        return weekA - weekB;
      });
      sortedKeys.forEach((key, idx) => {
        uniqueKeys.push(key);
        keyIndexMap.set(key, idx);
      });
    } else { // 'm'
      // Sort months chronologically: YYYY-MM format sorts naturally
      const sortedKeys = Array.from(keyToIndicesMap.keys()).sort();
      sortedKeys.forEach((key, idx) => {
        uniqueKeys.push(key);
        keyIndexMap.set(key, idx);
      });
    }

    if (uniqueKeys.length === 0) {
      return response;
    }

    // Transform items: each item ID maps to an array of coverages
    const transformedItems: Record<string, (number | string)[]> = {};
    
    Object.entries(response.items).forEach(([itemId, coverages]: [string, any]) => {
      if (!Array.isArray(coverages)) {
        transformedItems[itemId] = coverages;
        return;
      }

        // Check if coverages are color strings (start with #) or numbers
      const isColorString = coverages.length > 0 && 
        typeof coverages[0] === 'string' && coverages[0].startsWith('#');
        
        if (isColorString) {
          // For color strings, take the last color for each period (similar to MPS coverage colors)
          const aggregatedColors = new Array(uniqueKeys.length).fill(undefined);
          
          uniqueKeys.forEach((key) => {
            const originalIndices = keyToIndicesMap.get(key) || [];
            const keyIndex = keyIndexMap.get(key)!;
            
            // Take the last color from the indices for this period
            if (originalIndices.length > 0) {
              const lastIndex = originalIndices[originalIndices.length - 1];
            aggregatedColors[keyIndex] = coverages[lastIndex] ?? undefined;
            }
          });
          
        transformedItems[itemId] = aggregatedColors;
        } else {
          // For numeric values, sum them (original behavior)
          const aggregatedValues = new Array(uniqueKeys.length).fill(0);

          uniqueKeys.forEach((key) => {
            const originalIndices = keyToIndicesMap.get(key) || [];
            const keyIndex = keyIndexMap.get(key)!;
            
            originalIndices.forEach((originalIndex) => {
            const value = coverages[originalIndex] ?? 0;
              aggregatedValues[keyIndex] += value;
            });
          });

        transformedItems[itemId] = aggregatedValues;
        }
    });

    return {
      ...response,
      time_axis: uniqueKeys,
      items: transformedItems,
    };
  }, []);

  const coverageReportMutation = useMutation({
    mutationFn: async (v: { itemIds: string[] }) => {
      const payload: TAny = {
        item_ids: v.itemIds?.length ? v.itemIds : [],
        nav_type: NavType.SUPPLY,
      };
      const { data, error } = await Api.post(SUPPLY_ENDPOINTS.COVERAGE_REPORT, payload);
      if (error) throw error;
      return data;
    },
  });

  const fetchCoverageReport = useCallback(async (itemIds: string[]) => {
    try {
      const data = await coverageReportMutation.mutateAsync({ itemIds });
      return { data, error: null } as any;
    } catch (e) {
      return { data: null, error: e } as any;
    }
  }, [coverageReportMutation]);

  const fetchPlanningParameters = useCallback(async (productLocationId: string) => {
    try {
      const data = await queryClient.fetchQuery({
        queryKey: ['supply', 'planning-parameters', productLocationId],
        queryFn: () => queryFromApi(Api.get(`${SUPPLY_ENDPOINTS.PARAMETERS}/${productLocationId}`)),
      });
      return { data, error: null } as any;
    } catch (e) {
      return { data: null, error: e } as any;
    }
  }, [queryClient]);

  const updateParametersMutation = useMutation({
    mutationFn: async (v: { productLocationId: string; patchParams: TAny }) => {
      const { data, error } = await Api.patch(`${SUPPLY_ENDPOINTS.PARAMETERS}/${v.productLocationId}/`, v.patchParams);
      if (error) throw error;
      return data;
    },
    onSuccess: (_, v) => {
      queryClient.invalidateQueries({ queryKey: ['supply', 'planning-parameters', v.productLocationId] });
    },
  });

  const updatePlanningParameters = useCallback(async (productLocationId: string, params: TAny, _granularity: string = 'd', _existingParams?: TAny) => {
    const patchParams = params ?? {};
    try {
      const data = await updateParametersMutation.mutateAsync({ productLocationId, patchParams });
      return { data, error: null } as any;
    } catch (e) {
      return { data: null, error: e } as any;
    }
  }, [updateParametersMutation]);

  const formatSidebarTreeData = useCallback((
    data: Array<{ name: string; id: string; products: Array<{ name: string; id: number }> }>,
  ) => {
    if (!Array.isArray(data) || data.length === 0) {
      return [] as Array<{ title: string; key: string; children?: any[] }>;
    }
    const colors = [
      "#01459a",
      "#176ab3",
      "#2d8fcc",
      "#44b5e6",
      "#6fd3ee",
      "#90e0ef"
    ];
    const locationChildren = data.map((location) => ({
      title: location.name,
      key: `location-${location.id}`,
      switcherIcon: () => React.createElement(SwitcherIcon, { color: colors[1 % colors.length] }),
      children: location.products.map((product) => ({
        title: product.name,
        key: `location-${location.id}-product-${product.id}`,
        switcherIcon: () => React.createElement(SwitcherIcon, { color: colors[2 % colors.length] }),
      })),
    }));
    return [
      {
        title: 'All locations',
        key: 'all-locations',
        switcherIcon: () => React.createElement(SwitcherIcon, { color: colors[0] }),
        children: locationChildren,
      },
    ];
  }, []);

  return {
    saving,
    loading,
    hasLoaded,
    data,
    selectedKey,
    treeDataResponse,
    supplyHorizonRange,
    setSupplyChain,
    onRefreshData,
    onSelect,
    onSave,
    onUpdateForecast,
    formatDateToCompact,
    transformMpsResponse,
    transformCoverageReport,
    fetchMps,
    fetchCoverageReport,
    fetchPlanningParameters,
    updatePlanningParameters,
    formatSidebarTreeData,
    mpsMutation,
  };
};

export default useSupply;
