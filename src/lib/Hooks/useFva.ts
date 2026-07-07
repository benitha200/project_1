import { Key, useCallback, useEffect, useState } from "react";
import { useMutation } from "@tanstack/react-query";
import { useRecoilState, useRecoilValue, useSetRecoilState } from "recoil";
import {
    FvaTableData,
    HorizonRangeDataState,
    HorizonRangeState,
    LagSelectionState,
    FvaDataState,
    selectedKeysState,
    TreeDataState,
    ErrorsState,
    SelectedNode
} from "lib/bloc/atoms";
import {
    getColumnRanges,
    getFvaRow,
    getFvaRowMetrics,
    toApiDateYYYYMMDD,
} from "lib/utils/helpers";
import ENDPOINTS from "lib/Services/endpoints";
import Api from "lib/Services";
import { NavType, RowType, TAny } from "lib/typings";
import Storage from "lib/utils/helpers/Storage";
import { getSelectorLines } from "lib/utils/helpers/elementizers";

const useFva = () => {
    const setErrorState = useSetRecoilState(ErrorsState);
    const [fvaData, setFvaData] = useRecoilState(FvaTableData);

    const horizonRange = useRecoilValue(HorizonRangeDataState);
    const [, setHorizon] = useRecoilState(HorizonRangeState);
    const [{ loading, hasLoaded, data }, setFva] = useRecoilState(FvaDataState);

    const { treeData } = useRecoilValue(TreeDataState);

    const [{ fvaKeys: selectedKey }, setSelectedKeys] = useRecoilState(selectedKeysState);
    const [, setSelectedNode] = useRecoilState(SelectedNode);

    const lagSelection = useRecoilValue(LagSelectionState);

    const [lag, setLag] = useState('');

    type FetchFvaVars = { selector?: TAny; url?: string; horizon?: string[]; nodeInfo?: TAny };

    const fvaMutation = useMutation({
        mutationFn: async (v: FetchFvaVars = {}) => {
            const selector = v.selector ?? getSelectorLines(selectedKey, treeData);
            const url = v.url ?? ENDPOINTS.FETCH_FVA;
            const horizon = v.horizon ?? horizonRange;
            const isLeafNode = v.nodeInfo?.node?.type === '_ITEM_ID_' || typeof selector === 'string';
            const payload: TAny = {
                is_item_id: isLeafNode,
                start_date: toApiDateYYYYMMDD(horizon[0], 'start'),
                end_date: toApiDateYYYYMMDD(horizon[1], 'end'),
                lag_number: lagSelection,
                user_granularity: Storage.getGranularity(),
                nav_type: NavType.DEMAND,
            };
            if (isLeafNode) payload.item_id = selector;
            else payload.selector = selector;

            const { data: responseData, message, status, error } = await Api.post(url, payload);
            if (status === 400) {
                if (error?.end_date?.includes?.('must come after start date')) throw { code: 'DATE_VALIDATION' as const };
                throw { code: 'BAD_REQUEST' as const, message: message || 'Please check your input and try again.' };
            }
            if (status === 404 || status === 500) throw { code: 'SERVER_ERROR' as const, message };
            if (!responseData) throw { code: 'NOT_SUCCESS' as const, message };
            return { responseData, horizon } as { responseData: TAny; horizon: string[] };
        },
        onMutate: () => setFva((prev) => ({ ...prev, loading: true })),
        onSuccess: ({ responseData, horizon }) => {
            const columnsRange = getColumnRanges(horizon[0], horizon[1]);
            const {
                sales_orders,
                statistical_forecast,
                planner_forecast,
                sales_rep_forecast,
                statistical_mape,
                planner_mape,
                sales_rep_mape,
                fva_sales_rep_mape,
                fva_planner_mape,
            } = responseData;
            setLag(columnsRange[0]);
            setFva((prev) => ({ ...prev, responseData }));
            setHorizon(columnsRange);
            setFvaData((prevData) => ({
                ...prevData,
                actualRow: getFvaRow('actual highlight', 'Actual', sales_orders),
                statForecastRow: getFvaRow('statistical_forecast', 'Stat', statistical_forecast),
                plannerForecastRow: getFvaRow('planner_forecast', 'Planner', planner_forecast),
                salesRepForecastRow: getFvaRow('sales_rep_forecast', 'Sales', sales_rep_forecast),
                statMapeRow: getFvaRowMetrics('statistical_mape', 'Stat MAPE', statistical_mape),
                plannerMapeRow: getFvaRowMetrics('planner_mape', 'Planner MAPE', planner_mape),
                salesRepMapeRow: getFvaRowMetrics('sales_rep_mape', 'Sales MAPE', sales_rep_mape),
                salesRepFvaRow: getFvaRowMetrics('fva_sales_rep_mape', 'Fva Planner', fva_sales_rep_mape),
                plannerFvaRow: getFvaRowMetrics('fva_planner_mape', 'Fva Sales', fva_planner_mape),
                dataLoaded: true,
            }));
        },
        onError: (err: TAny) => {
            if (err?.code === 'DATE_VALIDATION') {
                setFva((prev) => ({ ...prev, loading: false, hasLoaded: false }));
                return;
            }
            if (err?.code === 'BAD_REQUEST') {
                setErrorState((e) => ({ ...e, data: { error: 'Invalid request', message: err?.message }, isServerDown: true }));
                setFva((prev) => ({ ...prev, loading: false, hasLoaded: false }));
                return;
            }
            if (err?.code === 'SERVER_ERROR') {
                setErrorState((e) => ({ ...e, data: { error: 'An error occurred', message: err?.message }, isServerDown: true }));
                setFva((prev) => ({ ...prev, loading: false, hasLoaded: false }));
                return;
            }
            setFva((prev) => ({ ...prev, loading: false, hasLoaded: false }));
        },
    });

    const fetchData = useCallback((opts: FetchFvaVars = {}) => { fvaMutation.mutate(opts); }, [fvaMutation]);

    useEffect(() => {
        let isMounted = true
        if (isMounted) {
            if (!hasLoaded && horizonRange.length && treeData?.length) {
                if (Storage.getTreeSelection(NavType.DEMAND) !== null && Storage.getSelectedTreeKey(NavType.DEMAND) !== null) {
                    fetchData({ selector: Storage.getTreeSelection(NavType.DEMAND) })
                } else {
                    fetchData({})
                }
            }
        }
        return () => {
            isMounted = false
        }
    }, [
        horizonRange.length,
        hasLoaded,
        treeData,
    ]);

    const onSelect = (keys: Key[], info: TAny) => {
        setSelectedKeys((prev) => ({ ...prev, fvaKeys: info.node.key }))
        setSelectedNode((prev) => ({ ...prev, fvaNode: info.node }))

        const selector = getSelectorLines(info.node.key, treeData, true)

        if (selector) {
            Storage.setTreeSelection(JSON.stringify(selector), NavType.DEMAND)
            Storage.setSelectedTreeKey(JSON.stringify(keys), NavType.DEMAND)

            // Pass node info to fetchData so it can check if it's a leaf node
            fetchData({ selector, nodeInfo: info })
        }
    }

    useEffect(() => {
        if (fvaData.dataLoaded) {
            const data = [] as RowType[];
            if (fvaData.actualRow) {
                data.push(fvaData.actualRow);
            }

            if (fvaData.statForecastRow) {
                data.push(fvaData.statForecastRow);
            }

            if (fvaData.plannerForecastRow) {
                data.push(fvaData.plannerForecastRow);
            }

            if (fvaData.salesRepForecastRow) {
                data.push(fvaData.salesRepForecastRow);
            }

            if (fvaData.statMapeRow) {
                data.push(fvaData.statMapeRow);
            }

            if (fvaData.plannerMapeRow) {
                data.push(fvaData.plannerMapeRow);
            }

            if (fvaData.salesRepMapeRow) {
                data.push(fvaData.salesRepMapeRow);
            }

            if (fvaData.salesRepFvaRow) {
                data.push(fvaData.salesRepFvaRow);
            }

            if (fvaData.plannerFvaRow) {
                data.push(fvaData.plannerFvaRow);
            }

            setFva((preValue) => {
                return {
                    ...preValue,
                    data,
                    loading: false,
                    hasLoaded: true,
                };
            });
        }
    }, [fvaData, setFva, lag, lagSelection]);

    const handleLagSelection = () => {
        if (horizonRange.length && treeData.length) {
            if (Storage.getTreeSelection(NavType.DEMAND) !== null && Storage.getSelectedTreeKey(NavType.DEMAND) !== null) {
                fetchData({ selector: Storage.getTreeSelection(NavType.DEMAND) })
            } else {
                fetchData({})
            }
        }
    }

    const onChange = (horizon: string[]) => {
        if (horizonRange.length && treeData.length) {
            fetchData({ horizon })
        }
    }

    const onGranularityChange = (mode: string) => {
        if (mode === 'Manual') {
            fetchData({ url: ENDPOINTS.FETCH_FVA })
        }
    };

    return {
        loading,
        hasLoaded,
        data,
        horizonRange,
        onSelect,
        onChange,
        onGranularityChange,
        handleLagSelection,
    };
};

export default useFva; 