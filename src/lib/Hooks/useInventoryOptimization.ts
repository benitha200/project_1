'use client'

import { useMemo } from 'react';
import { useQuery } from '@tanstack/react-query';
import Api from 'lib/Services';
import SUPPLY_ENDPOINTS from 'lib/Services/endpoints.supply';
import {
  IInventoryOptimizationResponse,
  IInventoryOptimizationTableRow,
  IInventoryOptimizationChartData,
  IInventoryOptimizationBucket,
} from 'lib/typings';

const STOCK_TYPES = [
  { key: 'cycle' , label: 'Cycle' },
  { key: 'safety', label: 'Safety' },
  { key: 'pipe'  , label: 'Pipe' },
  { key: 'event' , label: 'Event' },
] as const;

type StockTypeKey = (typeof STOCK_TYPES)[number]['key'];

const EMPTY_RESPONSE: IInventoryOptimizationResponse = {
  count: 0,
  next: null,
  previous: null,
  results: [],
};

const fetchInventoryOptimization = async (
  itemIds: string[]
): Promise<IInventoryOptimizationResponse> => {
  const payload = {
    item_ids: itemIds?.length ? itemIds : [],
    current_date: true,
  };
  const { data, error } = await Api.post(SUPPLY_ENDPOINTS.IOP, payload);
  if (error) throw error;
  if (data?.results?.length) return data;
  return { ...EMPTY_RESPONSE, ...data } as IInventoryOptimizationResponse;
};

export interface IInventoryOptimizationItem {
  supplyPlanningItemId: string;
  tableData: IInventoryOptimizationTableRow[];
  chartData: IInventoryOptimizationChartData | null;
}

const transformResultToTableAndChart = (
  buckets: IInventoryOptimizationBucket[]
): { tableData: IInventoryOptimizationTableRow[]; chartData: IInventoryOptimizationChartData | null } => {
  const agg: Record<StockTypeKey, { actual: number; theoretical: number }> = {
    cycle: { actual: 0, theoretical: 0 },
    safety: { actual: 0, theoretical: 0 },
    pipe: { actual: 0, theoretical: 0 },
    event: { actual: 0, theoretical: 0 },
  };

  for (const bucket of buckets || []) {
    const a = bucket.actual || {};
    const t = bucket.theoretical || {};
    agg.cycle.actual += a.cycle_stock ?? 0;
    agg.cycle.theoretical += t.cycle_stock ?? 0;
    agg.safety.actual += a.safety_stock ?? 0;
    agg.safety.theoretical += t.safety_stock ?? 0;
    agg.pipe.actual += a.pipeline_stock ?? 0;
    agg.pipe.theoretical += t.pipeline_stock ?? 0;
    agg.event.actual += a.event_stock ?? 0;
    agg.event.theoretical += t.event_stock ?? 0;
  }

  const totalActual =
    agg.cycle.actual + agg.safety.actual + agg.pipe.actual + agg.event.actual;
  const totalTheoretical =
    agg.cycle.theoretical + agg.safety.theoretical + agg.pipe.theoretical + agg.event.theoretical;

  const tableData: IInventoryOptimizationTableRow[] = [
    ...STOCK_TYPES.map(({ key, label }) => {
      const v = agg[key];
      const savings = v.actual - v.theoretical;
      return {
        key,
        row_title: label,
        actuals: Math.round(v.actual * 100) / 100,
        rightsized: Math.round(v.theoretical * 100) / 100,
        savings: Math.round(savings * 100) / 100,
        remainingPotential: Math.round(savings * 100) / 100,
      };
    }),
    {
      key: 'total',
      row_title: 'Total',
      className: 'io-total-row',
      actuals: Math.round(totalActual * 100) / 100,
      rightsized: Math.round(totalTheoretical * 100) / 100,
      savings: Math.round((totalActual - totalTheoretical) * 100) / 100,
      remainingPotential: Math.round((totalActual - totalTheoretical) * 100) / 100,
    },
  ];

  const chartData: IInventoryOptimizationChartData = {
    actualInventory: totalActual,
    rightSizeInventory: totalTheoretical,
    saving: totalActual - totalTheoretical,
  };

  return { tableData, chartData };
};

const transformToItems = (
  response: IInventoryOptimizationResponse | null
): IInventoryOptimizationItem[] => {
  if (!response?.results?.length) return [];
  return response.results.map((result) => {
    const { tableData, chartData } = transformResultToTableAndChart(result.buckets || []);
    return {
      supplyPlanningItemId: result.supply_planning_item_id,
      tableData,
      chartData,
    };
  });
};

export const useInventoryOptimization = (itemIds: string[]) => {
  const enabled = Boolean(itemIds?.length);

  const query = useQuery({
    queryKey: ['inventory-optimization', itemIds],
    queryFn: () => fetchInventoryOptimization(itemIds),
    enabled,
    staleTime: 60 * 1000,
  });

  const items = useMemo(
    () => transformToItems(query.data ?? null),
    [query.data]
  );

  return {
    items,
    isLoading: query.isLoading,
    isFetching: query.isFetching,
    error: query.error,
    refetch: query.refetch,
  };
};

export default useInventoryOptimization;
