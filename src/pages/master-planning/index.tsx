'use client'

import React, { useEffect, useState, useRef, useMemo, startTransition, memo, useCallback } from "react";
import dynamic from "next/dynamic";
import { useMutation } from '@tanstack/react-query';
import { useRecoilValue } from "recoil";
import { message, Spin, Radio } from 'antd';
import { useRouter } from "next/router";
import dayjs from 'dayjs';
import useSupply from 'lib/Hooks/useSupply';
import Scaffold from 'components/Scaffold';
import { HorizonSupplyRangeDataState, GranularitySelectionType, TreeDataState } from "lib/bloc/atoms";
import { getGranularityDateFormat } from "lib/utils/helpers";
import Storage from "lib/utils/helpers/Storage";
import { findNodeByKey } from "lib/utils/helpers/elementizers";
import SupplyChainTable from "components/pages/supply/Table";
import ColorLegend from "components/ColorLegend";
import GranularitySelector from "components/GranularitySelector";
import SupplySidebar from "components/pages/supply/Sidebars/SupplySidebar";
import HeuristicSelector from "components/HeuristicSelector";
import PlanningParametersDrawer from "components/Dialog/PlanningParametersDrawer";
import LoadingSpinner from "components/LoadingSpinner";
import Api from 'lib/Services';
import SUPPLY_ENDPOINTS from 'lib/Services/endpoints.supply';
import EmptyState from "components/EmptyState";
import SubHeader from "components/Subheader";
import { IMpsTableData, NavType } from "lib/typings";
import useIdr from "lib/Hooks/useIdr";
const DynamicIdrPegging = dynamic(
    () => import("components/pages/idr/Pegging"),
    {
        ssr: false,
        loading: () => (
            <EmptyState
                isLoading
                className="py-16"
                description="Loading Pegging view..."
            />
        ),
    },
);

interface TablePlanningParametersProps {
    productLocationId: string;
    fetchPlanningParameters: (productLocationId: string) => Promise<any>;
    updatePlanningParameters: (productLocationId: string, params: any, granularity: string, existingParams?: any) => Promise<any>;
    granularity: string;
    parameters: any;
    onParametersChange: (params: any) => void;
}
const TablePlanningParameters = ({ productLocationId, fetchPlanningParameters, updatePlanningParameters, granularity, parameters, onParametersChange }: TablePlanningParametersProps) => {
    const [_loadingParams, setLoadingParams] = useState(false);
    const [savingParams, setSavingParams] = useState(false);
    const [drawerOpen, setDrawerOpen] = useState(false);

    const handleOpenDrawer = async () => {
        setDrawerOpen(true);
        setLoadingParams(true);
        try {
            const { data, error } = await (fetchPlanningParameters as (productLocationId: string) => Promise<any>)(productLocationId);
            if (error) message.error('Failed to fetch planning parameters');
            else if (data) onParametersChange({ ...data });
        } catch {
            message.error('Failed to fetch planning parameters');
        } finally {
            setLoadingParams(false);
        }
    };

    const handleSave = async (newParameters: any): Promise<boolean> => {
        setSavingParams(true);
        try {
            const { data, error } = await (updatePlanningParameters as (productLocationId: string, params: any, granularity: string, existingParams?: any) => Promise<any>)(productLocationId, newParameters, granularity, parameters);
            if (error) {
                message.error(error?.message || error?.error || 'Failed to save planning parameters');
                return false;
            }
            if (data) onParametersChange({ ...data });
            message.success('Planning parameters saved successfully');
            return true;
        } catch (err: any) {
            message.error(err?.message || err?.error || 'Failed to save planning parameters');
            return false;
        } finally {
            setSavingParams(false);
        }
    };

    return (
        <PlanningParametersDrawer
            parameters={parameters}
            onSave={handleSave}
            loading={savingParams}
            granularity={granularity}
            open={drawerOpen}
            onOpenChange={setDrawerOpen}
            onOpen={handleOpenDrawer}
        />
    );
};

interface MemoizedTableWrapperProps {
    tableData: { rowData: any[]; columns: any[]; productName: string; locationName: string; productLocationId: string; };
    saving: boolean;
    isPastCycle: boolean;
    onSave: (adjustments: any) => void | Promise<any>;
    fetchPlanningParameters: (productLocationId: string) => Promise<any>;
    updatePlanningParameters: (productLocationId: string, params: any, granularity: string, existingParams?: any) => Promise<any>;
}
const MemoizedTableWrapper = memo(({ tableData, saving, isPastCycle, onSave, fetchPlanningParameters, updatePlanningParameters }: MemoizedTableWrapperProps) => {
    const [parameters, setParameters] = useState<any>({
        moq: 50,
        rounding: 5,
        lot_size_procedure: 'Lot-for-lot',
        planning_strategy: 'Make to stock',
        lot_size_period: {},
        forecast_consumption_direction: 'both',
        forecast_consumption_logic: { w: 2 },
        fixed_safety_stock: null,
        safety_stock_coverage: {},
        safety_time: {},
        lead_time: {},
        planning_heuristic: 'Baseline',
        alerts: { critical: 4, low: 8, good: 12 },
    });

    return (
        <div className="mb-6">
            <div className="flex items-center gap-1 mb-2">
                <h2 className="text-sm font-semibold m-0">{tableData.productLocationId}</h2>
                <TablePlanningParameters
                    productLocationId={tableData.productLocationId}
                    fetchPlanningParameters={fetchPlanningParameters as any}
                    updatePlanningParameters={updatePlanningParameters as any}
                    granularity={Storage.getGranularity()}
                    parameters={parameters}
                    onParametersChange={setParameters}
                />
            </div>
            <SupplyChainTable
                columns={tableData.columns || []}
                data={tableData.rowData || []}
                saving={saving}
                loading={false}
                isPastCycle={isPastCycle}
                onSave={onSave}
                planningParameters={parameters}
            />
        </div>
    );
}, (prevProps, nextProps) => (
    prevProps.saving === nextProps.saving &&
    prevProps.isPastCycle === nextProps.isPastCycle &&
    prevProps.tableData.productLocationId === nextProps.tableData.productLocationId &&
    prevProps.tableData.rowData === nextProps.tableData.rowData &&
    prevProps.tableData.columns === nextProps.tableData.columns
));

MemoizedTableWrapper.displayName = 'MemoizedTableWrapper';

const MasterPlanningPage = () => {
    const router = useRouter();
    const {
        saving,
        loading,
        data: planningData,
        onSave,
        fetchPlanningParameters,
        updatePlanningParameters,
        transformMpsResponse,
        mpsMutation,
    } = useSupply();

    const {
        fetchPeggingData,
        fetchNextPeggingPage,
        fetchPreviousPeggingPage,
        peggingPagination,
    } = useIdr();

    const heuristicMutation = useMutation({
        mutationFn: async (v: { endpoint: string; payload: { item_ids: string[] } }) => {
            const { error } = await Api.post(v.endpoint, v.payload);
            if (error) throw error;
        },
    });

    const horizon = useRecoilValue(HorizonSupplyRangeDataState);
    const granularity = useRecoilValue(GranularitySelectionType);
    const { treeData, navType: treeNavType, allKeys } = useRecoilValue(TreeDataState);
    const allKeysSet = useMemo(() => new Set(allKeys || []), [allKeys]);

    const [mounted, setMounted] = useState(false);
    const [masterPlanningTab, setMasterPlanningTab] = useState<'mps' | 'peg'>('mps');
    const [mpsData, setMpsData] = useState<Array<{ rowData: any[]; columns: any[]; productName: string; locationName: string; productLocationId: string }>>([]);
    const [visibleTablesCount, setVisibleTablesCount] = useState<number>(5);
    const [loadingMps, setLoadingMps] = useState<boolean>(false);
    const [loadingMoreTables, setLoadingMoreTables] = useState<boolean>(false);
    const [rawMpsResponse, setRawMpsResponse] = useState<any>(null);
    const [heuristicLoading, setHeuristicLoading] = useState(false);
    const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
    const [selectedItemIdsOrder, setSelectedItemIdsOrder] = useState<string[]>([]);
    const [_itemsResponseData, setItemsResponseData] = useState<Record<string, any>>({});
    const [selectedNodeKeys, setSelectedNodeKeys] = useState<React.Key[]>([]);
    const hasRestoredSupplySelectionRef = useRef(false);
    const hasAppliedQuerySelectionRef = useRef(false);
    const skipNextNodeRecomputeRef = useRef(false);

    const productIdFromQuery = (() => {
        const raw = router.query?.productId;
        if (Array.isArray(raw)) return raw[0];
        return raw;
    })();

    const extractItemsFromNode = useCallback((nodeKey: string, tree: any[]): string[] => {
        const rawItemIds = new Set<string>();
        const node = findNodeByKey(nodeKey, tree);
        if (!node) return [];
        if (node.type === '_ITEM_ID_' && node.name !== undefined && node.name !== null) {
            return [String(node.name)];
        }
        const traverseNode = (currentNode: any) => {
            if (currentNode.type === '_ITEM_ID_' && currentNode.name !== undefined && currentNode.name !== null) {
                rawItemIds.add(String(currentNode.name));
            }
            if (currentNode.children?.length) {
                currentNode.children.forEach((child: any) => traverseNode(child));
            }
        };
        traverseNode(node);
        return Array.from(rawItemIds);
    }, []);

    const handleTreeSelect = useCallback((keys: React.Key[], info: any) => {
        Storage.setSelectedTreeKey(JSON.stringify(keys), NavType.SUPPLY);
        // Keep UI selection responsive immediately from tree interaction.
        setSelectedNodeKeys(keys);
        skipNextNodeRecomputeRef.current = false;

        // User interaction: clear query params so the URL doesn't keep overriding selection.
        // This also makes reload pick the Storage selection instead of stale URL params.
        if (router.isReady) {
            const nextQuery: Record<string, any> = { ...router.query };
            delete nextQuery.productId;
            delete nextQuery.date;
            delete nextQuery.locationId;
            router.replace({ pathname: router.pathname, query: nextQuery }, undefined, { shallow: true });
        }

        hasAppliedQuerySelectionRef.current = true;

        if (!info?.node?.key) return;
        const clickedNode = findNodeByKey(info.node.key, treeData);
        if (!clickedNode) return;
        const isLeafNode = clickedNode.type === '_ITEM_ID_' && clickedNode.name !== undefined && clickedNode.name !== null;
        const itemIds = extractItemsFromNode(info.node.key, treeData);
        if (itemIds.length > 0) {
            setSelectedItemIds((prev) => {
                const newItemIds = [...prev];
                const newOrder = [...selectedItemIdsOrder];
                if (isLeafNode) {
                    const itemId = itemIds[0];
                    const index = newItemIds.indexOf(itemId);
                    if (index === -1) {
                        newItemIds.push(itemId);
                        newOrder.push(itemId);
                    } else {
                        newItemIds.splice(index, 1);
                        const orderIndex = newOrder.indexOf(itemId);
                        if (orderIndex !== -1) newOrder.splice(orderIndex, 1);
                    }
                } else {
                    const allChildrenSelected = itemIds.every(itemId => newItemIds.includes(itemId));
                    if (allChildrenSelected) {
                        itemIds.forEach((itemId) => {
                            const index = newItemIds.indexOf(itemId);
                            if (index !== -1) {
                                newItemIds.splice(index, 1);
                                const orderIndex = newOrder.indexOf(itemId);
                                if (orderIndex !== -1) newOrder.splice(orderIndex, 1);
                            }
                        });
                    } else {
                        itemIds.forEach((itemId) => {
                            if (!newItemIds.includes(itemId)) {
                                newItemIds.push(itemId);
                                newOrder.push(itemId);
                            }
                        });
                    }
                }
                setSelectedItemIdsOrder(newOrder);
                return newItemIds;
            });
        }
    }, [treeData, extractItemsFromNode, selectedItemIdsOrder]);

    // Query-based selection override:
    // master-planning?productId=PROD001_LOC-DC02
    // This is used when navigating from IDR grid so the navigator + MPS tables are always accurate.
    useEffect(() => {
        if (hasAppliedQuerySelectionRef.current) return;
        if (!router.isReady) return;
        if (!productIdFromQuery || typeof productIdFromQuery !== 'string') return;
        if (!treeData?.length) return;

        // Find leaf nodes where node.type is _ITEM_ID_ and node.name matches productId.
        const targetNodeKeys: React.Key[] = [];
        const targetItemIds = new Set<string>();
        const expandedAncestorKeys: React.Key[] = [];

        const walk = (nodes: any[], pathKeys: React.Key[]) => {
            nodes.forEach((node) => {
                const nextPath = [...pathKeys, node.key];
                if (node?.type === '_ITEM_ID_' && String(node?.name) === productIdFromQuery) {
                    targetNodeKeys.push(node.key);
                    targetItemIds.add(String(node?.name));
                    expandedAncestorKeys.push(...pathKeys);
                }
                if (node?.children?.length) {
                    walk(node.children, nextPath);
                }
            });
        };

        walk(treeData, []);

        if (targetNodeKeys.length === 0) return;

        // Prevent the storage restore effect from overwriting the query override.
        hasRestoredSupplySelectionRef.current = true;
        hasAppliedQuerySelectionRef.current = true;

        const resolvedItemIds = Array.from(targetItemIds);
        if (resolvedItemIds.length === 0) return;

        setSelectedItemIds(resolvedItemIds);
        setSelectedItemIdsOrder(resolvedItemIds);
        setSelectedNodeKeys(targetNodeKeys);

        // Persist the override selection so refresh keeps it stable.
        Storage.setSelectedTreeKey(JSON.stringify(targetNodeKeys), NavType.SUPPLY);

        // Expand ancestors so the leaf stays visible.
        const uniqueExpanded = Array.from(new Set(expandedAncestorKeys));
        if (uniqueExpanded.length > 0) {
            Storage.setExpandedTreeKey(JSON.stringify(uniqueExpanded), NavType.SUPPLY);
        }
    }, [router.isReady, productIdFromQuery, treeData]);

    // Restore tree selection from storage when returning to supply module (same as demand flow)
    useEffect(() => {
        if (hasRestoredSupplySelectionRef.current || !treeData?.length) return;
        // If navigated via URL, keep query override accurate.
        if (router.isReady && productIdFromQuery && typeof productIdFromQuery === 'string') return;
        // Only restore when the tree data actually belongs to supply;
        // right after switching modules the atom may still hold demand data.
        if (treeNavType !== NavType.SUPPLY) return;
        const stored = Storage.getSelectedTreeKey(NavType.SUPPLY);
        if (!stored || !Array.isArray(stored) || stored.length === 0) return;
        const findNode = (nodes: any[], key: React.Key): boolean => {
            for (const node of nodes) {
                if (node.key === key) return true;
                if (node.children && findNode(node.children, key)) return true;
            }
            return false;
        };
        const validKeys =
            allKeysSet.size > 0
                ? stored.filter((key: React.Key) => allKeysSet.has(key))
                : stored.filter((key: React.Key) => findNode(treeData, key));
        if (validKeys.length === 0) return;
        hasRestoredSupplySelectionRef.current = true;
        // Keep restored keys as-is; avoid immediate expensive reverse recompute.
        skipNextNodeRecomputeRef.current = true;
        setSelectedNodeKeys(validKeys);
        const itemIdsSet = new Set<string>();
        const order: string[] = [];
        validKeys.forEach((key: React.Key) => {
            const ids = findNodeByKey(key as string, treeData) ? extractItemsFromNode(String(key), treeData) : [];
            ids.forEach((id) => {
                if (!itemIdsSet.has(id)) {
                    itemIdsSet.add(id);
                    order.push(id);
                }
            });
        });
        setSelectedItemIds(order);
        setSelectedItemIdsOrder(order);
    }, [treeData, treeNavType, extractItemsFromNode, allKeysSet]);

    useEffect(() => {
        if (skipNextNodeRecomputeRef.current) {
            skipNextNodeRecomputeRef.current = false;
            return;
        }

        if (selectedItemIds.length > 0 && treeData.length > 0) {
            const allNodeKeys: React.Key[] = [];
            const selectedNodeKeySet = new Set<React.Key>();
            const selectedItemIdSet = new Set(selectedItemIds);
            const descendantItemCache = new Map<React.Key, string[]>();

            const getItemIdsFromNode = (node: any): string[] => {
                if (descendantItemCache.has(node.key)) {
                    return descendantItemCache.get(node.key)!;
                }

                const itemIds: string[] = [];
                const stack = [node];
                while (stack.length) {
                    const currentNode = stack.pop();
                    if (!currentNode) continue;

                    if (currentNode.type === '_ITEM_ID_' && currentNode.name != null) {
                        itemIds.push(String(currentNode.name));
                    }
                    if (currentNode.children?.length) {
                        for (let i = currentNode.children.length - 1; i >= 0; i -= 1) {
                            stack.push(currentNode.children[i]);
                        }
                    }
                }

                descendantItemCache.set(node.key, itemIds);
                return itemIds;
            };

            const traverseTree = (nodes: any[]) => {
                if (!nodes?.length) return;
                nodes.forEach((node) => {
                    if (node.type === '_ITEM_ID_' && node.name != null && selectedItemIdSet.has(String(node.name))) {
                        if (!selectedNodeKeySet.has(node.key)) {
                            selectedNodeKeySet.add(node.key);
                            allNodeKeys.push(node.key);
                        }
                    }
                    if (node.children?.length) {
                        const childItemIds = getItemIdsFromNode(node);
                        if (childItemIds.length > 0) {
                            const allChildrenSelected = childItemIds.every(itemId => selectedItemIdSet.has(itemId));
                            if (allChildrenSelected && !selectedNodeKeySet.has(node.key)) {
                                selectedNodeKeySet.add(node.key);
                                allNodeKeys.push(node.key);
                            }
                        }
                        traverseTree(node.children);
                    }
                });
            };
            if (treeData[0]?.children) traverseTree(treeData[0].children);
            setSelectedNodeKeys(allNodeKeys);
        } else if (selectedItemIds.length === 0) {
            setSelectedNodeKeys([]);
        }
    }, [treeData, selectedItemIds]);

    const runHeuristicComputation = async (mode: 'location' | 'network' | 'multilevel') => {
        setHeuristicLoading(true);
        try {
            if (selectedItemIds.length === 0) {
                message.warning(`Please select at least one item before switching to ${mode} heuristic`);
                return;
            }
            const payload = { item_ids: selectedItemIds };
            const endpoint = mode === 'location' ? SUPPLY_ENDPOINTS.LOCATION : mode === 'network' ? SUPPLY_ENDPOINTS.NETWORK : SUPPLY_ENDPOINTS.MULTILEVEL;
            await heuristicMutation.mutateAsync({ endpoint, payload });
            message.success(`${mode.charAt(0).toUpperCase() + mode.slice(1)} heuristic computation completed`);
            const rawMpsResponse = await mpsMutation.mutateAsync({ item_ids: selectedItemIds });
            if (rawMpsResponse) {
                setRawMpsResponse(rawMpsResponse);
                if (rawMpsResponse.items) {
                    const itemsDataMap: Record<string, any> = {};
                    Object.entries(rawMpsResponse.items).forEach(([itemId, itemData]: [string, any]) => {
                        itemsDataMap[itemId] = {
                            itemId, locationId: itemId, productId: itemId, locationName: itemId, productName: itemId,
                            data: {
                                forecasts: itemData.forecasts || [],
                                sales_orders: itemData.sales_orders || [],
                                dependent_demand: itemData.dependent_demand || [],
                                distribution_demand: itemData.distribution_demand || [],
                                planned_receipts: itemData.planned_receipts || [],
                                confirmed_receipts: itemData.confirmed_receipts || [],
                                committed_receipts: itemData.committed_receipts || [],
                                inventories: itemData.inventories || [],
                                coverages: itemData.coverages || [],
                                coverage_colors: itemData.coverage_colors || [],
                                total_demand: itemData.total_demand || [],
                                total_receipts: itemData.total_receipts || [],
                                initial_inventory: itemData.initial_inventory,
                                initial_coverage_days: itemData.initial_coverage_days,
                                initial_coverage_color: itemData.initial_coverage_color,
                            }
                        };
                    });
                    setItemsResponseData(itemsDataMap);
                }
                const tables = await transformMpsResponse(rawMpsResponse, undefined);
                setMpsData(tables || []);
            }
        } catch {
            message.error('An error occurred while running heuristic');
        } finally {
            setHeuristicLoading(false);
        }
    };

    const onHeuristicChange = async (mode: string) => {
        if (mode === 'multilevel') await runHeuristicComputation('multilevel');
        else if (mode === 'location') await runHeuristicComputation('multilevel');
        else if (mode === 'network') await runHeuristicComputation('multilevel');
    };

    useEffect(() => setMounted(true), []);

    const visibleTables = useMemo(() => {
        return mpsData.slice(0, visibleTablesCount).map((tableData) => (
            <MemoizedTableWrapper
                key={`table-${tableData.productLocationId}`}
                tableData={tableData}
                saving={saving}
                isPastCycle={dayjs(horizon[0]).isBefore(dayjs().format(getGranularityDateFormat()))}
                onSave={async (adjustments) => {
                    // Planned Receipt: backend submit not ready yet — keep local edit only (no PUT).
                    if (adjustments?.planned_receipt != null) {
                        return true;
                    }
                    return onSave(adjustments, selectedItemIds);
                }}
                fetchPlanningParameters={fetchPlanningParameters as any}
                updatePlanningParameters={updatePlanningParameters as any}
            />
        ));
    }, [mpsData, visibleTablesCount, saving, horizon, onSave, selectedItemIds, fetchPlanningParameters, updatePlanningParameters]);

    const loadMoreRef = useRef<HTMLDivElement | null>(null);
    useEffect(() => {
        if (!loadMoreRef.current || visibleTablesCount >= mpsData.length || loadingMoreTables) return;
        const observer = new IntersectionObserver(
            (entries) => {
                if (entries[0].isIntersecting && !loadingMoreTables && visibleTablesCount < mpsData.length) {
                    setLoadingMoreTables(true);
                    startTransition(() => {
                        setTimeout(() => {
                            setVisibleTablesCount(prev => Math.min(prev + 5, mpsData.length));
                            setLoadingMoreTables(false);
                        }, 500);
                    });
                }
            },
            { threshold: 0.1 }
        );
        observer.observe(loadMoreRef.current);
        return () => {
            if (loadMoreRef.current) observer.unobserve(loadMoreRef.current);
            observer.disconnect();
        };
    }, [visibleTablesCount, mpsData.length, loadingMoreTables]);

    const mpsRequestIdRef = useRef(0);
    useEffect(() => {
        // Only fetch MPS data when the MPS tab is active
        if (masterPlanningTab !== 'mps') return;
        if (selectedItemIds.length > 0) {
            const requestId = ++mpsRequestIdRef.current;
                const loadMps = async () => {
                const debugStart = typeof performance !== 'undefined' ? performance.now() : null;
                setLoadingMps(true);
                setMpsData([]);
                setVisibleTablesCount(5);
                setRawMpsResponse(null);
                const allTables: Array<IMpsTableData> = [];
                const onTableReady = (table: IMpsTableData) => {
                    allTables.push(table);
                    if (requestId === mpsRequestIdRef.current) startTransition(() => setMpsData([...allTables]));
                };
                let rawResponse: any;
                try {
                    const fetchStart = typeof performance !== 'undefined' ? performance.now() : null;
                    rawResponse = await mpsMutation.mutateAsync({ item_ids: selectedItemIds });
                    if (fetchStart != null && typeof performance !== 'undefined') {
                        // eslint-disable-next-line no-console
                        console.log(
                            '[MasterPlanning] MPS API duration:',
                            Math.round(performance.now() - fetchStart),
                            'ms',
                        );
                    }
                } catch (apiError: any) {
                    if (mpsRequestIdRef.current === requestId) {
                        const errMsg =
                            typeof apiError?.message === 'string'
                                ? apiError.message
                                : typeof apiError?.detail === 'string'
                                    ? apiError.detail
                                    : Array.isArray(apiError?.non_field_errors)
                                        ? apiError.non_field_errors.join(' ')
                                        : apiError?.error?.message ?? apiError?.response?.data?.message ?? apiError?.message ?? (typeof apiError === 'string' ? apiError : 'Unknown error');
                        message.error(`Failed to fetch MPS data: ${errMsg}`);
                        setMpsData([]);
                        setRawMpsResponse(null);
                        setItemsResponseData({});
                    }
                    setLoadingMps(false);
                    return;
                }
                if (requestId !== mpsRequestIdRef.current) return;
                setRawMpsResponse(rawResponse);
                if (rawResponse?.items) {
                    const itemsDataMap: Record<string, any> = {};
                    Object.entries(rawResponse.items).forEach(([itemId, itemData]: [string, any]) => {
                        itemsDataMap[itemId] = {
                            itemId, locationId: itemId, productId: itemId, locationName: itemId, productName: itemId,
                            data: {
                                forecasts: itemData.forecasts || [], sales_orders: itemData.sales_orders || [],
                                dependent_demand: itemData.dependent_demand || [], distribution_demand: itemData.distribution_demand || [],
                                planned_receipts: itemData.planned_receipts || [], confirmed_receipts: itemData.confirmed_receipts || [],
                                committed_receipts: itemData.committed_receipts || [], inventories: itemData.inventories || [],
                                coverages: itemData.coverages || [], coverage_colors: itemData.coverage_colors || [],
                                total_demand: itemData.total_demand || [], total_receipts: itemData.total_receipts || [],
                                initial_inventory: itemData.initial_inventory, initial_coverage_days: itemData.initial_coverage_days,
                                initial_coverage_color: itemData.initial_coverage_color,
                            }
                        };
                    });
                    setItemsResponseData(itemsDataMap);
                }
                const transformStart = typeof performance !== 'undefined' ? performance.now() : null;
                const tables = await transformMpsResponse(rawResponse, undefined, onTableReady);
                if (transformStart != null && typeof performance !== 'undefined') {
                    // eslint-disable-next-line no-console
                    console.log(
                        '[MasterPlanning] transformMpsResponse duration:',
                        Math.round(performance.now() - transformStart),
                        'ms for',
                        tables?.length ?? 0,
                        'tables',
                    );
                }
                if (requestId !== mpsRequestIdRef.current) return;
                setMpsData(tables || []);
                setLoadingMps(false);
                if (debugStart != null && typeof performance !== 'undefined') {
                    // eslint-disable-next-line no-console
                    console.log(
                        '[MasterPlanning] Total MPS load (API+transform+state) duration:',
                        Math.round(performance.now() - debugStart),
                        'ms',
                    );
                }
            };
            loadMps();
        } else {
            setMpsData([]);
            setVisibleTablesCount(5);
            setRawMpsResponse(null);
            setItemsResponseData({});
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [selectedItemIds, masterPlanningTab]);

    useEffect(() => {
        if (!rawMpsResponse) return;
        const reTransformData = async () => {
            setLoadingMps(true);
            setMpsData([]);
            setVisibleTablesCount(5);
            const allTables: Array<IMpsTableData> = [];
            const onTableReady = (table: IMpsTableData) => {
                allTables.push(table);
                startTransition(() => setMpsData([...allTables]));
            };
            const tables = await transformMpsResponse(rawMpsResponse, undefined, onTableReady);
            setMpsData(tables || []);
            setLoadingMps(false);
        };
        reTransformData();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [granularity, rawMpsResponse]);

    if (!mounted) return null;

    if (loading && !planningData?.rowData?.length) {
        return (
            <Scaffold
                navType={NavType.SUPPLY}
                onSelect={handleTreeSelect}
                sideBar={<SupplySidebar onSelect={handleTreeSelect} selectedKeys={selectedNodeKeys} />}
            >
                <LoadingSpinner message="Loading supply chain data..." />
            </Scaffold>
        );
    }

    return (
        <Scaffold
            navType={NavType.SUPPLY}
            onSelect={handleTreeSelect}
            sideBar={
                <SupplySidebar
                    onSelect={handleTreeSelect}
                    selectedKeys={selectedNodeKeys}
                    onFiltersApplied={() => {
                        // Filters define the tree scope; clear any prior table selection so stale grids don't remain visible.
                        setSelectedItemIds([]);
                        setSelectedItemIdsOrder([]);
                        setSelectedNodeKeys([]);
                        Storage.setSelectedTreeKey(JSON.stringify([]), NavType.SUPPLY);
                        Storage.setExpandedTreeKey(JSON.stringify([]), NavType.SUPPLY);

                        // Clear query params too: filters change the valid selection universe.
                        if (router.isReady) {
                            const nextQuery: Record<string, any> = { ...router.query };
                            delete nextQuery.productId;
                            delete nextQuery.date;
                            delete nextQuery.locationId;
                            router.replace({ pathname: router.pathname, query: nextQuery }, undefined, { shallow: true });
                        }
                        hasAppliedQuerySelectionRef.current = true;
                    }}
                />
            }
            subHeader={
                <SubHeader title="MASTER PLANNING" actionsClassName="flex flex-row items-center gap-1" style={{ paddingTop: 8 }}>
                    <Radio.Group
                        options={[{ label: 'MPS', value: 'mps' }, { label: 'Pegging', value: 'peg' }]}
                        value={masterPlanningTab}
                        onChange={(e) => setMasterPlanningTab(e.target.value)}
                        optionType="button"
                        buttonStyle="solid"
                        size="small"
                        className="rounded-radio-group"
                    />
                    {masterPlanningTab === 'mps' && (
                        <>
                            <HeuristicSelector onChange={onHeuristicChange} loading={heuristicLoading} />
                            <GranularitySelector onChange={() => {}} />
                        </>
                    )}
                </SubHeader>
            }
        >
            <div className="flex-1">
                {masterPlanningTab === 'peg' ? (
                    <DynamicIdrPegging
                        selectedItemIds={selectedItemIds}
                        horizon={horizon as unknown as string[]}
                        fetchPeggingData={fetchPeggingData}
                        fetchNextPeggingPage={fetchNextPeggingPage}
                        fetchPreviousPeggingPage={fetchPreviousPeggingPage}
                        peggingPagination={peggingPagination}
                    />
                ) : loadingMps && (!mpsData || mpsData.length === 0) ? (
                    <EmptyState isLoading className="py-16" description="Loading MPS data..." />
                ) : mpsData?.length > 0 ? (
                    <div className="space-y-4 mt-2">
                        {visibleTables}
                        {visibleTablesCount < mpsData.length && (
                            <div className="flex flex-col items-center justify-center py-8 border-t border-gray-200 bg-gray-50 rounded-lg">
                                {loadingMoreTables ? (
                                    <div className="flex items-center gap-2 text-gray-600">
                                        <Spin size="small" />
                                        <span>Loading more tables...</span>
                                    </div>
                                ) : (
                                    <div className="text-sm text-gray-500">Scroll to load more tables</div>
                                )}
                                <div className="text-xs text-gray-400 mt-2">
                                    Showing {visibleTablesCount} of {mpsData.length} tables ({Math.round((visibleTablesCount / mpsData.length) * 100)}%)
                                </div>
                            </div>
                        )}
                        {visibleTablesCount < mpsData.length && <div ref={loadMoreRef} className="h-1" />}
                        {visibleTablesCount >= mpsData.length && mpsData.length > 0 && <ColorLegend />}
                    </div>
                ) : (
                    <EmptyState title="Nothing to show yet" description="Use the navigator to select at least one location or product." />
                )}
            </div>
        </Scaffold>
    );
};

export default MasterPlanningPage;