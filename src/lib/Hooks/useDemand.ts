'use client'

import { useMutation } from "@tanstack/react-query";
import { message } from 'antd';
import moment from 'moment';
import { Key, useCallback, useEffect, useRef, useState } from "react";
import { useRecoilState, useRecoilValue, useSetRecoilState } from "recoil";
import {
  DemandPlanningState,
  ErrorsState,
  HorizonRangeDataState,
  HorizonRangeState,
  selectedKeysState,
  SelectedNode,
  TreeDataState
} from "lib/bloc/atoms";
import Api from 'lib/Services';
import ENDPOINTS from 'lib/Services/endpoints';
import {
  IChartLine,
  IConsensus,
  ICycle,
  IDemandResponse,
  IModel,
  NavType,
  TPredictionModel,
  TAny,
} from "lib/typings";
import { isRole } from 'lib/utils/configs';
import {
  getGranularityDateFormatDisplay,
  getPreviousDay,
  getSelectedNodeByKeys,
  isEmpty,
  sortByDateAfter,
  toAdjPayload,
  toPayload,
  getColumnRanges,
  getDefaultHorizonRange,
  toApiDateYYYYMMDD,
} from "lib/utils/helpers";
import {
  DAILY_DISPLAY_FORMAT,
  USER_ROLES
} from "lib/utils/helpers/constants";
import {
  getAdjustmentDataByGranularity,
  getDataByGranularity,
} from "lib/utils/helpers/granularityData";
import { debounce } from "../utils/helpers/debounce";
import { findNodeByKey, getSelectorLines } from "../utils/helpers/elementizers";
import Storage from "../utils/helpers/Storage";

const useDemand = () => {
  const setErrorState = useSetRecoilState(ErrorsState);
  const [
    {
      loading,
      hasLoaded,
      data,
    },
    setDemandPlanning,
  ] = useRecoilState(DemandPlanningState);
  
  // Horizon range (start/end dates) and derived column keys
  const [horizonRange, setHorizonRange] = useRecoilState(HorizonRangeDataState);
  const [, setHorizon] = useRecoilState(HorizonRangeState);

  const { treeData, treeDataResponse } = useRecoilValue(TreeDataState);

  const [{ planningKeys: selectedKey }, setSelectedKeys] = useRecoilState(selectedKeysState);
  const [{ planningNode: selectedNode }, setSelectedNode] = useRecoilState(SelectedNode);

  const [saving, setSaving] = useState(false);

  const hasFetchedData = useRef(false);
  const getPlanningForecastRef = useRef<((opts: PlanningFetchVars) => void) | null>(null);

  type PlanningFetchVars = {
    url?: string;
    selector?: TAny;
    isAllSalesNode?: boolean;
    loading?: boolean;
    nodeInfo?: TAny;
    item_id?: string;
  };

  const isSales = isRole();
  const isPlanner = isRole(USER_ROLES.Planner.value);

  const getGraphData = (actual = {}, forecast = {}): IChartLine => {
    // Transform both series to the current granularity
    const transformedForecast = getDataByGranularity(forecast);
    const transformedActual = getDataByGranularity(actual);

    return {
      datasets: [
        {
          label: 'Actual',
          data: sortByDateAfter(transformedActual),
          borderColor: '#219ebc',
          backgroundColor: '#219ebc',
        },
        {
          label: 'Forecast',
          data: sortByDateAfter(transformedForecast),
          borderColor: '#ffb703',
          backgroundColor: '#ffb703',
        },
      ],
    };
  };

  // Update onRefreshData to build columns directly from all dates in the API response
  const onRefreshData = (
    actual,
    externalForecast,
    model: IModel,
    adjustments,
    consensus: IConsensus,
    models: IModel[],
    cycle?: ICycle,
    isAllSalesNode?: boolean,
    bestModel?: TPredictionModel,
  ) => {
    const { actualAdjts, plannerAdjts, salesAdjts } = adjustments;

    const plannerConsensus = consensus.plannerConsensus?.find(
      (cons) => cons.name === model.name,
    );
    const salesConsensus = consensus.salesConsensus?.find(
      (cons) => cons.name === model.name,
    );

    // Consensus Demand always reflects `sales_consensus` for the active model when present.
    // `planner_consensus` tracks planner-adjusted series and would mirror the planner row; the API
    // keeps statistical consensus in `sales_consensus` (see e.g. CrostonSBA vs planner_adj).
    const consensusData =
      salesConsensus?.forecast ?? plannerConsensus?.forecast;

    if (isAllSalesNode === undefined) {
      isAllSalesNode = getSelectedNodeByKeys('all-products');
    }

    // Build data series by current granularity once so we can both
    // populate rows and derive the complete set of date columns.
    const granularActual = getDataByGranularity(actual);
    const granularActualAdj = getAdjustmentDataByGranularity(actualAdjts);
    const granularSalesAdj = getAdjustmentDataByGranularity(salesAdjts);
    const granularPlannerAdj = getAdjustmentDataByGranularity(plannerAdjts);
    const granularConsensus = getDataByGranularity(consensusData);
    const granularExternal = getDataByGranularity(externalForecast);

    let rowData = [
      {
        key: 'actualSales',
        row_title: 'Actual sales',
        ...granularActual,
      },
      {
        key: 'adjustment',
        row_title: 'Actual Sales adjustments',
        editable: isPlanner && !isAllSalesNode,
        ...granularActualAdj,
      },
      {
        key: 'statisticalForecast',
        row_title: 'Statistical forecast',
        ...getDataByGranularity(model?.forecast),
      },
      {
        key: 'salesAdjts',
        row_title: 'Forecast adjustments (Sales Rep)',
        editable: isSales && !isAllSalesNode,
        ...granularSalesAdj,
      },
      {
        key: 'plannerAdjts',
        row_title: 'Forecast adjustments (Planner)',
        editable: isPlanner && !isAllSalesNode,
        ...granularPlannerAdj,
      },
      {
        key: 'consensus',
        row_title: 'Consensus Demand',
        ...granularConsensus,
      },
      {
        key: 'externalForecast',
        row_title: 'External Forecast',
        ...granularExternal,
      },
    ];

    if (isSales) {
      rowData = rowData.filter((row) => row.key !== 'plannerAdjts' && row.key !== 'adjustment');
    }

    // Build column keys by granularity. For daily we derive them directly from
    // all available API dates; for weekly/monthly we align with Analytics by
    // using the same date-range based column generation.
    const granularity = Storage.getGranularity();
    let columnsRange: string[] = [];

    if (granularity === 'd') {
      const allDateKeys = new Set<string>();

      const addKeys = (obj: Record<string, unknown> | undefined | null) => {
        if (!obj || typeof obj !== 'object') return;
        Object.keys(obj).forEach((k) => allDateKeys.add(k));
      };

      addKeys(actual as Record<string, unknown>);
      addKeys(model?.forecast as Record<string, unknown>);
      addKeys(consensusData as Record<string, unknown>);
      addKeys(externalForecast as Record<string, unknown>);
      addKeys(actualAdjts as Record<string, unknown>);
      addKeys(salesAdjts as Record<string, unknown>);
      addKeys(plannerAdjts as Record<string, unknown>);
      if (models?.length) {
        models.forEach((m) => addKeys(m?.forecast as Record<string, unknown>));
      }

      const sortFormat = DAILY_DISPLAY_FORMAT;
      columnsRange = Array.from(allDateKeys).sort((a, b) =>
        moment(a, sortFormat).diff(moment(b, sortFormat)),
      );

      if (columnsRange.length > 0) {
        const startApi = toApiDateYYYYMMDD(columnsRange[0], 'start');
        const endApi = toApiDateYYYYMMDD(columnsRange[columnsRange.length - 1], 'end');
        setHorizonRange([startApi, endApi]);
      } else if (!horizonRange.length) {
        setHorizonRange(getDefaultHorizonRange());
      }
    } else {
      // For weekly/monthly, derive columns from API-derived granular data.
      // This avoids falling back to default horizon on page reload.
      const orderedGranularKeys = new Set<string>();
      const addGranularKeys = (obj: Record<string, unknown> | undefined | null) => {
        if (!obj || typeof obj !== 'object') return;
        Object.keys(obj).forEach((k) => orderedGranularKeys.add(k));
      };

      addGranularKeys(granularActual as Record<string, unknown>);
      addGranularKeys(granularActualAdj as Record<string, unknown>);
      addGranularKeys(granularSalesAdj as Record<string, unknown>);
      addGranularKeys(granularPlannerAdj as Record<string, unknown>);
      addGranularKeys(granularConsensus as Record<string, unknown>);
      addGranularKeys(granularExternal as Record<string, unknown>);

      columnsRange = Array.from(orderedGranularKeys);

      // Safety fallback when no granular keys are present.
      if (!columnsRange.length) {
        const [start, end] =
          horizonRange.length === 2
            ? horizonRange
            : getDefaultHorizonRange();
        columnsRange = getColumnRanges(start, end);
      }
    }

    // Store the column keys for consumers that rely on HorizonRangeState
    setHorizon(columnsRange);
    
    const columns = columnsRange.map((key) => ({
      title: key,
      dataIndex: key,
      key: `header_${key}`,
      editable: true,
      onHeaderCell: (record: TAny) => ({
        className: moment(record.dataIndex, getGranularityDateFormatDisplay()).isSame(moment().format(getGranularityDateFormatDisplay())) ? 'currentDay' : '',
      }),
    }));

    const graphData = getGraphData(actual, consensusData || {});

    setDemandPlanning((state) => ({
      ...state,
      loading: false,
      hasLoaded: true,
      data: {
        actual,
        rowData,
        columns,
        accuracy: model?.accuracy,
        adjustments,
        consensus,
        cycle,
        best_model: bestModel,
        model,
        models,
        graphData,
      },
    }));
  };

  const removeZeroValues = (data: Record<string, { value: number; message: string }>) => {
    if (!data) return

    // eslint-disable-next-line consistent-return
    return Object.fromEntries(
      Object.entries(data).filter(([, entry]) => entry.value !== 0)
    );
  };

  const planningForecastMutation = useMutation({
    mutationFn: async (v: PlanningFetchVars = {}) => {
      const selector = v.selector ?? v.item_id ?? getSelectorLines(selectedKey, treeData);
      const isLeafNode = v.nodeInfo?.node?.type === '_ITEM_ID_' || typeof selector === 'string';
      let itemId = selector;
      if (isLeafNode && (itemId == null || itemId === '') && v.nodeInfo?.node?.name) itemId = String(v.nodeInfo.node.name);

      const payload: TAny = {
        is_item_id: isLeafNode,
        user_granularity: Storage.getGranularity(),
        nav_type: NavType.DEMAND,
      };
      if (isLeafNode && itemId != null && itemId !== '') payload.item_id = itemId;
      else if (!isLeafNode && selector != null) {
        const normalizedSelector = Object.fromEntries(
          Object.entries(selector as TAny).map(([key, value]) => {
            const lowerKey = key.charAt(0).toLowerCase() + key.slice(1);
            return [lowerKey, value];
          })
        );
        payload.selector = normalizedSelector;
      }

      const { data, message: msg, status, error } = await Api.post(
        v.url ?? ENDPOINTS.PLANNING_FORECAST,
        payload,
      );
      if (status === 400 && error?.end_date?.includes?.('must come after start date')) throw { code: 'DATE_VALIDATION' };
      if (status === 400) throw { code: 'BAD_REQUEST', message: msg || 'Please check your input and try again.' };
      if (status === 404 || status === 500) throw { code: 'SERVER_ERROR', message: msg };
      if (status === 409) throw { code: 'CONFLICT', message: msg };
      if (msg !== 'success') throw { code: 'NOT_SUCCESS', message: msg };

      return {
        data,
        isAllSalesNode: v.isAllSalesNode ?? getSelectedNodeByKeys('all-products'),
      } as {
        data: IDemandResponse;
        isAllSalesNode?: boolean;
      };
    },
    onMutate: (v) => { setDemandPlanning((s) => ({ ...s, loading: v?.loading !== false })); },
    onSuccess: ({ data: res, isAllSalesNode }) => {
      setDemandPlanning((prev) => ({ ...prev, loading: false }));
      const { sales_orders_adj, planner_adj, sales_adj } = res;
      const adjActual = removeZeroValues((sales_orders_adj || {}) as unknown as Record<string, { value: number; message: string }>);
      const adjPlanner = removeZeroValues((planner_adj || {}) as unknown as Record<string, { value: number; message: string }>);
      const adjSales = removeZeroValues((sales_adj || {}) as unknown as Record<string, { value: number; message: string }>);
      const { sales_orders, external_forecast, best_model: bestModel, models, cycle, sales_consensus: salesConsensus, planner_consensus: plannerConsensus } = res;
      const model = models?.find((m) => m.name === bestModel);
      onRefreshData(
        sales_orders,
        external_forecast,
        model as IModel,
        { actualAdjts: adjActual, plannerAdjts: adjPlanner, salesAdjts: adjSales },
        { plannerConsensus, salesConsensus },
        models,
        cycle,
        isAllSalesNode,
        bestModel,
      );
    },
    // onError: (err: TAny) => {
    //   console.error('🟢[Demand] Error:', err);
    //   if (err?.code === 'DATE_VALIDATION' || err?.code === 'NOT_SUCCESS') {
    //     setDemandPlanning((prev) => ({ ...prev, loading: false, hasLoaded: false }));
    //     return;
    //   }
    //   if (err?.code === 'BAD_REQUEST') {
    //     setErrorState((e) => ({ ...e, data: { error: 'Invalid request', message: err?.message }, isServerDown: true }));
    //     setDemandPlanning((prev) => ({ ...prev, loading: false, hasLoaded: false }));
    //     return;
    //   }
    //   if (err?.code === 'SERVER_ERROR') {
    //     setErrorState((e) => ({ ...e, data: { error: 'An error occurred', message: err?.message }, isServerDown: true }));
    //     setDemandPlanning((prev) => ({ ...prev, loading: false, hasLoaded: false }));
    //     return;
    //   }
    //   if (err?.code === 'NOT_SUCCESS') {
    //     setErrorState((e) => ({ ...e, data: { error: 'Invalid request', message: err?.message }, isServerDown: true }));
    //     setDemandPlanning((prev) => ({ ...prev, loading: false, hasLoaded: false }));
    //     return;
    //   }
    //   if (err?.code === 'CONFLICT') {
    //     setErrorState(e => ({
    //       ...e,
    //       data: {
    //         error: 'No active planning cycle',
    //         message: err?.message, // "No active planning cycle found for 2025-12-23"
    //         action: 'Please check the planning cycle date',
    //       },
    //       isServerDown: true,   // or `isRetry: true` depending on how you want the dialog
    //       isRetry: false,
    //     }));
    //     setDemandPlanning(prev => ({ ...prev, loading: false, hasLoaded: false }));
    //     return;
    //   }
    //   setDemandPlanning((prev) => ({ ...prev, loading: false, hasLoaded: false }));
    // },
    onError: (err: TAny) => {
      // 1) Date validation
      if (err?.code === 'DATE_VALIDATION') {
        message.error(err?.message || 'End date must come after start date.');
        setDemandPlanning((prev) => ({ ...prev, loading: false, hasLoaded: false }));
        return;
      }
    
      // 2) Bad request
      if (err?.code === 'BAD_REQUEST') {
        message.error(err?.message || 'Invalid request. Please check your input and try again.');
        setDemandPlanning((prev) => ({ ...prev, loading: false, hasLoaded: false }));
        return;
      }
    
      // 3) Server error
      if (err?.code === 'SERVER_ERROR') {
        message.error(err?.message || 'An error occurred while loading demand planning.');
        setDemandPlanning((prev) => ({ ...prev, loading: false, hasLoaded: false }));
        return;
      }
    
      // 4) Conflict (409) – your “No active planning cycle” case
      if (err?.code === 'CONFLICT') {
        message.error(err?.message || 'No active planning cycle found for the selected date.');
        setDemandPlanning((prev) => ({ ...prev, loading: false, hasLoaded: false }));
        return;
      }
    
      // 5) Generic NOT_SUCCESS or anything else
      if (err?.code === 'NOT_SUCCESS') {
        message.error(err?.message || 'Demand planning request failed. Please try again.');
        setDemandPlanning((prev) => ({ ...prev, loading: false, hasLoaded: false }));
        return;
      }
    
      // Fallback
      message.error('Unexpected error while loading demand planning.');
      setDemandPlanning((prev) => ({ ...prev, loading: false, hasLoaded: false }));
    },
  });

  const getPlanningForecast = useCallback((opts: PlanningFetchVars = {}) => { planningForecastMutation.mutate(opts); }, [planningForecastMutation]);

  useEffect(() => { getPlanningForecastRef.current = getPlanningForecast; }, [getPlanningForecast]);

  // Add initial data loading effect similar to analytics
  useEffect(() => {
    // Only fetch after a user selection exists
    if (!treeData?.length) {
      return;
    }

    // Require a stored selection before auto-fetching
    const storedSelector = Storage.getTreeSelection(NavType.DEMAND);
    const selectedTreeKey = Storage.getSelectedTreeKey(NavType.DEMAND);
    
    if (storedSelector === null || storedSelector === undefined || !selectedTreeKey) {
      return;
    }

    // Make sure ref is set before calling
    if (!getPlanningForecastRef.current) {
      return;
    }

    const shouldFetch = !hasLoaded && !loading && !hasFetchedData.current;

    if (shouldFetch) {
      // Storage.getTreeSelection already parses the JSON, so storedSelector is already the parsed value
      // storedSelector can be either a string (leaf node - _ITEM_ID_) or an object (non-leaf node)
      // _ITEM_ID_ nodes now return string IDs like "L_SPARE+P_203759"
      let selector = storedSelector;
      
      // Get node info from selectedTreeKey to properly detect leaf nodes
      let nodeInfo: TAny | null = null;
      if (selectedTreeKey && treeData) {
        try {
          const keys = JSON.parse(selectedTreeKey);
          const nodeKey = Array.isArray(keys) ? keys[keys.length - 1] : keys;
          const node = findNodeByKey(nodeKey, treeData);
          if (node) {
            nodeInfo = { node };
            // If selector is null/undefined but we have a leaf node, use the node's name as item_id
            if ((selector == null || selector === '') && node.type === '_ITEM_ID_' && node.name) {
              selector = String(node.name);
            }
          }
        } catch (error) {
          // If parsing fails, try to use selectedTreeKey directly
          const node = findNodeByKey(selectedTreeKey, treeData);
          if (node) {
            nodeInfo = { node };
            // If selector is null/undefined but we have a leaf node, use the node's name as item_id
            if ((selector == null || selector === '') && node.type === '_ITEM_ID_' && node.name) {
              selector = String(node.name);
            }
          }
        }
      }
      
      hasFetchedData.current = true;
      getPlanningForecastRef.current({ selector, nodeInfo });
    }
  }, [treeData, hasLoaded, loading, getPlanningForecast]);

  const onSelect = debounce(async (keys: Key[], info: TAny) => {
    setSelectedKeys((prev) => ({ ...prev, planningKeys: info.node.key }))
    setSelectedNode((prev) => ({ ...prev, planningNode: info.node }));

    // Check if it's a leaf node (_ITEM_ID_) - check node type directly if available, otherwise check selector type
    // This is more reliable than checking the return type of getSelectorLines
    const selector = getSelectorLines(info.node.key, treeData, true)
    
    const isLeafNode = info?.node?.type === '_ITEM_ID_' || typeof selector === 'string';

    if (selector) {
      Storage.setTreeSelection(JSON.stringify(selector), NavType.DEMAND)
      Storage.setSelectedTreeKey(JSON.stringify(keys), NavType.DEMAND)

      // For demand navigator: if it's a leaf node (_ITEM_ID_), use 'item' instead of 'selector'
      // _ITEM_ID_ nodes now have string IDs like "L_SPARE+P_203759"
      const payload: any = {
        is_item_id: isLeafNode,
        isAllSalesNode: info?.node?.type === 'all-products',
        nav_type: NavType.DEMAND,
      };
      
      // Use 'item_id' for leaf nodes, 'selector' for non-leaf nodes
      if (isLeafNode) {
        payload.item_id = selector; // selector is already a string for leaf nodes
      } else {
        payload.selector = selector; // selector is an object for non-leaf nodes
      }


      getPlanningForecast({ ...payload, nodeInfo: info });
    }
  }, 300);

  /**
   * Resolves the same selector/item id used for PLANNING_FORECAST GET/POST.
   * `getSelectorLines(selectedKey)` alone can be null after reload or when
   * Recoil keys lag Storage; forecast fetch uses explicit selector + fallbacks.
   */
  const resolveDemandForecastSelector = useCallback((): TAny => {
    const navKey = selectedKey || selectedNode?.key;

    const tryKey = (key?: string) => {
      if (!key || !treeData?.length) return null;
      let r = getSelectorLines(key, treeData);
      if (r != null && r !== '') return r;
      r = getSelectorLines(key, treeData, true);
      if (r != null && r !== '') return r;
      return null;
    };

    let resolved = tryKey(navKey);
    if (resolved != null && resolved !== '') return resolved;

    const stored = Storage.getTreeSelection(NavType.DEMAND);
    if (stored != null) {
      if (typeof stored === 'object' && !Array.isArray(stored)) {
        return stored;
      }
      if (typeof stored === 'string' && stored !== '') {
        return stored;
      }
    }

    try {
      const selectedTreeKey = Storage.getSelectedTreeKey(NavType.DEMAND);
      if (selectedTreeKey && treeData?.length) {
        const parseKeys = JSON.parse(selectedTreeKey);
        const nodeKey = Array.isArray(parseKeys) ? parseKeys[parseKeys.length - 1] : parseKeys;
        const node = findNodeByKey(nodeKey, treeData);
        if (node?.type === '_ITEM_ID_' && node.name) {
          return String(node.name);
        }
        resolved = tryKey(nodeKey);
        if (resolved != null && resolved !== '') return resolved;
      }
    } catch {
      /* ignore */
    }

    return null;
  }, [selectedKey, selectedNode, treeData]);

  type UpdateForecastVars = {
    adjustments: TAny;
    loading?: boolean;
    shouldNotify?: boolean;
    nodeInfo?: TAny;
    successMessage?: string;
  };

  const updateForecastMutation = useMutation({
    mutationFn: async (v: UpdateForecastVars) => {
      let selector = resolveDemandForecastSelector();
      const isLeafNode =
        v.nodeInfo?.node?.type === '_ITEM_ID_' ||
        selectedNode?.type === '_ITEM_ID_' ||
        typeof selector === 'string';
      if (
        isLeafNode &&
        (selector == null || selector === '') &&
        selectedNode?.type === '_ITEM_ID_' &&
        selectedNode?.name
      ) {
        selector = String(selectedNode.name);
      }
      if (
        isLeafNode &&
        (selector == null || selector === '') &&
        v.nodeInfo?.node?.name
      ) {
        selector = String(v.nodeInfo.node.name);
      }
      const payload: TAny = {
        is_item_id: isLeafNode,
        ...(data?.cycle != null && { cycle: data.cycle }),
        stats_model: data.model?.name,
        stats_error: data.model?.RMSE,
        stats_accuracy: data.model?.accuracy,
        statistical: toPayload(data.model?.forecast as TAny),
        actual_adj: (isEmpty(v.adjustments.adjustment) && toAdjPayload(v.adjustments.adjustment)) || undefined,
        sales_adj: (isEmpty(v.adjustments.salesAdjts) && toAdjPayload(v.adjustments.salesAdjts)) || undefined,
        planner_adj: (isEmpty(v.adjustments.plannerAdjts) && toAdjPayload(v.adjustments.plannerAdjts)) || undefined,
        user_granularity: Storage.getGranularity(),
        nav_type: NavType.DEMAND,
      };
      if (isLeafNode) {
        payload.item_id = selector;
      } else if (selector != null) {
        // Normalize selector keys to lowercase, same as planning forecast query
        const normalizedSelector = Object.fromEntries(
          Object.entries(selector as TAny).map(([key, value]) => {
            const lowerKey = key.charAt(0).toLowerCase() + key.slice(1);
            return [lowerKey, value];
          }),
        );
        payload.selector = normalizedSelector;
      }

      const { message: responseMsg, error, status } = await Api.put(ENDPOINTS.PLANNING_FORECAST, payload);
      if (error) throw { code: 'UPDATE_FAILED', responseMsg, statsModel: error?.stats_model };
      if (status === 400 || status === 404 || status === 500) throw { code: 'UPDATE_SERVER_ERROR', responseMsg };
      if (!responseMsg) throw { code: 'UPDATE_FAILED', responseMsg: 'No response' };
      return responseMsg;
    },
    onMutate: (v) => { setDemandPlanning((val) => ({ ...val, loading: v.loading !== false })); },
    onSuccess: async (_msg, v) => {
      const selector = resolveDemandForecastSelector();
      const nodeInfoRefetch = v.nodeInfo ?? (selectedNode ? { node: selectedNode } : undefined);
      await planningForecastMutation.mutateAsync({
        selector,
        isAllSalesNode: selectedNode?.type === 'all-products',
        loading: false,
        nodeInfo: nodeInfoRefetch,
      });
      if (v.shouldNotify) {
        message.success(v.successMessage ?? 'Forecast was updated successfully');
      }
      setDemandPlanning((val) => ({ ...val, loading: false }));
    },
    onError: (err: TAny, v) => {
      setDemandPlanning((prev) => ({ ...prev, loading: false }));
    
      if (v.shouldNotify) {
        // Special case: no model/forecast → cannot adjust
        if (err?.code === 'UPDATE_FAILED' && err?.statsModel) {
          message.error(
            'You cannot make adjustments because no forecast/model exists for this item.'
          );
          return;
        }
    
        // Default message for other update failures
        const detail = err?.responseMsg || 'Unknown error';
        message.error(`Failed to update: ${detail}`);
      }
    
      if (err?.code === 'UPDATE_SERVER_ERROR') {
        setErrorState((e) => ({
          ...e,
          data: { error: 'An error occurred', message: err?.responseMsg },
          isServerDown: true,
        }));
      }
    },
  });

  const onUpdateForecast = async (
    adjustments: TAny,
    loading = true,
    shouldNotify = true,
    nodeInfo?: TAny,
    successMessage?: string,
  ) => {
    try {
      await updateForecastMutation.mutateAsync({
        adjustments,
        loading,
        shouldNotify,
        nodeInfo,
        successMessage,
      });
      return true;
    } catch {
      return false;
    }
  };

  const onSave = async (
    adjustments: TAny,
    nodeInfo: TAny,
    saveOpts?: { successMessage?: string },
  ) => {
    setSaving(true);
    const success = await onUpdateForecast(
      adjustments,
      false,
      true,
      nodeInfo,
      saveOpts?.successMessage,
    );
    setSaving(false);
    return success;
  };

  
  const onHorizonChange = debounce((_horizon: string[]) => {
    if (horizonRange.length && treeData.length) {
      hasFetchedData.current = false;
      getPlanningForecast({});
    }
  }, 500);

  const previousCycleMutation = useMutation({
    mutationFn: async () => {
      const selector = resolveDemandForecastSelector();
      const isLeafNode = selectedNode?.type === '_ITEM_ID_' || typeof selector === 'string';
      const payload: TAny = { is_item_id: isLeafNode };
      if (isLeafNode) payload.item_id = selector;
      else payload.selector = selector;

      const { data: res, error, message: msg, status } = await Api.post(ENDPOINTS.PREVIOUS_CYCLE, payload);
      if (error) throw { code: 'PREV_CYCLE_FAILED', message: msg };
      if (status === 400 || status === 404 || status === 500) throw { code: 'PREV_CYCLE_SERVER', message: msg };
      if (!res) throw { code: 'PREV_CYCLE_FAILED', message: 'No data' };
      return res as TAny;
    },
    onMutate: () => { setDemandPlanning((val) => ({ ...val, loading: true })); },
    onSuccess: (res) => {
      const prevAdjData = Object.keys(res).reduce((item: TAny, curr) => {
        item[curr] = Object.keys(res[curr]).reduce((obj: TAny, key) => {
          obj[key] = { ...res[curr][key], prevCycle: getPreviousDay() };
          return obj;
        }, {});
        return item;
      }, {});
      const rowData = data.rowData?.map((row) => {
        if (row.key === 'adjustment') return { ...prevAdjData.sales_orders_adj, ...row };
        if (row.key === 'salesAdjts') return { ...prevAdjData.sales_adj, ...row };
        if (row.key === 'plannerAdjts') return { ...prevAdjData.planner_adj, ...row };
        return row;
      });
      setDemandPlanning((val) => ({ ...val, data: { ...val.data, rowData }, loading: false }));
      message.success('Adjustments from previous cycle were successfully imported');
    },
    onError: (err: TAny) => {
      setDemandPlanning((val) => ({ ...val, loading: false }));
      message.error('Failed to import adjustments from previous cycle');
      if (err?.code === 'PREV_CYCLE_SERVER') setErrorState((e) => ({ ...e, data: { error: 'An error occurred', message: err?.message }, isServerDown: true }));
    },
  });

  const onPreviousCycle = () => { previousCycleMutation.mutate(); };

  // Function to reset fetch state - call this when page mounts to force refresh
  const resetFetchState = useCallback(() => {
    hasFetchedData.current = false;
    setDemandPlanning((prev) => ({ ...prev, hasLoaded: false }));
  }, [setDemandPlanning]);

  return {
    saving,
    loading,
    hasLoaded,
    data,
    selectedKey,
    selectedNode,
    treeDataResponse,
    horizonRange,
    setDemandPlanning,
    getPlanningForecast,
    onRefreshData,
    onSelect,
    onSave,
    onUpdateForecast,
    onHorizonChange,
    onPreviousCycle,
    resetFetchState,
  };
};

export default useDemand;