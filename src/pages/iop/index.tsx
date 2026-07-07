'use client'

import { useEffect, useState, useCallback, useRef, useMemo } from "react";
import { useRecoilValue } from "recoil";
import { useRouter } from 'next/router';
import useIdr from 'lib/Hooks/useIdr';
import Scaffold from 'components/Scaffold';
import { GranularitySelectionType, TreeDataState } from "lib/bloc/atoms";
import Storage from "lib/utils/helpers/Storage";
import { findNodeByKey } from "lib/utils/helpers/elementizers";
import IdrGrid from "components/pages/supply/IdrGrid";
import ColorLegend from "components/ColorLegend";
import GranularitySelector from "components/GranularitySelector";
import SupplySidebar from "components/pages/supply/Sidebars/SupplySidebar";
import EmptyState from "components/EmptyState";
import SubHeader from "components/Subheader";
import { NavType } from "lib/typings";
import InventoryOptimization from "components/pages/idr/InventoryOptimization";
import IopTabSelector from "components/IopTabSelector";
import paths from "lib/routes/paths";
import { devLog } from "lib/utils/helpers/logger";

const InventoryOptimisationPage = () => {
    const router = useRouter();
    const {
        loading,
        coverageReportData,
        horizon,
        fetchCoverageReport,
    } = useIdr();

    const granularity = useRecoilValue(GranularitySelectionType);
    const { treeData, navType: treeNavType, allKeys } = useRecoilValue(TreeDataState);
    const allKeysSet = useMemo(() => new Set(allKeys || []), [allKeys]);

    const [mounted, setMounted] = useState(false);
    const [tab, setTab] = useState<string>('d');

    const [selectedItemIds, setSelectedItemIds] = useState<string[]>([]);
    const [selectedNodeKeys, setSelectedNodeKeys] = useState<React.Key[]>([]);
    const hasRestoredSupplySelectionRef = useRef(false);
    const skipNextNodeRecomputeRef = useRef(false);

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
        if (!info?.node?.key) return;
        const clickedNode = findNodeByKey(info.node.key, treeData);
        if (!clickedNode) return;
        const isLeafNode = clickedNode.type === '_ITEM_ID_' && clickedNode.name != null;
        const itemIds = extractItemsFromNode(info.node.key, treeData);
        if (itemIds.length > 0) {
            setSelectedItemIds((prev) => {
                const newItemIds = [...prev];
                if (isLeafNode) {
                    const itemId = itemIds[0];
                    const index = newItemIds.indexOf(itemId);
                    if (index === -1) newItemIds.push(itemId);
                    else newItemIds.splice(index, 1);
                } else {
                    const allChildrenSelected = itemIds.every((id) => newItemIds.includes(id));
                    if (allChildrenSelected) {
                        itemIds.forEach((itemId) => {
                            const i = newItemIds.indexOf(itemId);
                            if (i !== -1) newItemIds.splice(i, 1);
                        });
                    } else {
                        itemIds.forEach((itemId) => {
                            if (!newItemIds.includes(itemId)) newItemIds.push(itemId);
                        });
                    }
                }
                return newItemIds;
            });
        }
    }, [treeData, extractItemsFromNode]);

    // Restore tree selection from storage when returning to supply module (same as demand flow)
    useEffect(() => {
        if (hasRestoredSupplySelectionRef.current || !treeData?.length) return;
        if (treeNavType !== NavType.SUPPLY) return;
        const stored = Storage.getSelectedTreeKey(NavType.SUPPLY);
        if (!stored || !Array.isArray(stored) || stored.length === 0) return;
        const findNodeInTree = (nodes: any[], key: React.Key): boolean => {
            for (const node of nodes) {
                if (node.key === key) return true;
                if (node.children && findNodeInTree(node.children, key)) return true;
            }
            return false;
        };
        // Prefer O(1) key lookup via allKeys (from tree build) instead of a full tree walk per stored key.
        const validKeys =
            allKeysSet.size > 0
                ? stored.filter((key: React.Key) => allKeysSet.has(key))
                : stored.filter((key: React.Key) => findNodeInTree(treeData, key));
        if (validKeys.length === 0) return;
        hasRestoredSupplySelectionRef.current = true;
        // Keep restored keys as-is; avoid immediate expensive reverse recompute.
        skipNextNodeRecomputeRef.current = true;
        setSelectedNodeKeys(validKeys);
        const order: string[] = [];
        const seen = new Set<string>();
        validKeys.forEach((key: React.Key) => {
            const ids = findNodeByKey(String(key), treeData) ? extractItemsFromNode(String(key), treeData) : [];
            ids.forEach((id) => {
                if (!seen.has(id)) {
                    seen.add(id);
                    order.push(id);
                }
            });
        });
        setSelectedItemIds(order);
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
                            const allChildrenSelected = childItemIds.every((id) => selectedItemIdSet.has(id));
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

    useEffect(() => setMounted(true), []);

    useEffect(() => {
        if (tab !== 'd' || selectedItemIds.length === 0) return;
        fetchCoverageReport(selectedItemIds);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [granularity, selectedItemIds, tab, horizon]);

    if (!mounted) return null;

    return (
        <Scaffold
            navType={NavType.SUPPLY}
            onSelect={handleTreeSelect}
            sideBar={<SupplySidebar onSelect={handleTreeSelect} selectedKeys={selectedNodeKeys} />}
            subHeader={
                <SubHeader
                    title="INVENTORY OPTIMISATION"
                    actionsClassName="flex flex-row items-center gap-1"
                    style={{ paddingTop: 8 }}
                >
                    <IopTabSelector value={tab} onChange={setTab} />
                    {tab !== 'io' && (
                        <GranularitySelector onChange={() => {}} />
                    )}
                </SubHeader>
            }
        >
            {tab === 'd' && (
                <div className="flex-1">
                    {loading ? (
                        <EmptyState
                            className="p-8"
                            isLoading
                            description="Loading coverage report..."
                        />
                    ) : coverageReportData ? (
                        <div className="flex flex-col">
                            <IdrGrid
                                data={coverageReportData}
                                selectedLocationId={undefined}
                                selectedProductIds={undefined}
                                itemsData={[]}
                                onRowClick={(productId, locationId) => {
                                    devLog('🧭 [IDR] Navigating from row click', {
                                        productId,
                                        locationId,
                                    });
                                    router.push({
                                        pathname: paths.MASTER_PLANNING,
                                        query: {
                                            productId,
                                            ...(locationId && { locationId }),
                                        },
                                    });
                                }}
                            />
                            <div className="flex-shrink-0 mt-4">
                                <ColorLegend />
                            </div>
                        </div>
                    ) : (
                        <EmptyState
                            className="p-4"
                            title="Nothing to show yet"
                            description="Select items from the navigator to view the Inventory Dashboard Report (IDR)."
                        />
                    )}
                </div>
            )}
            {tab === 'io' && (
                <InventoryOptimization
                    selectedItemIds={selectedItemIds}
                    horizon={horizon}
                />
            )}
        </Scaffold>
    );
};

export default InventoryOptimisationPage;
