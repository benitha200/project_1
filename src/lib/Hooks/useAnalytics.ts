import { Key, useCallback, useEffect, useState, useRef } from "react";
import { useRecoilState, useRecoilValue, useSetRecoilState } from "recoil";
import { useMutation } from "@tanstack/react-query";
import moment from "moment";
import {
    ErrorsState,
    ForecastAnalyticsType,
    ForecastSelectionType,
    FvaDataState,
    FvaTableData,
    HistoryLengthState,
    HorizonRangeDataState,
    HorizonRangeState,
    LagSelectionState,
    AnalyticsDataState,
    AnalyticsTableData,
    selectedKeysState,
    SelectedNode,
    TreeDataState
} from "lib/bloc/atoms";
import {
    getActualRow,
    getColumnRanges,
    getForecastRow,
    getFvaRow,
    getGranularityDay,
    getHistoryRows,
    getLeadRows,
    getMadeOnDays,
    getMetricRows,
    toApiDateYYYYMMDD,
} from "lib/utils/helpers";
import ENDPOINTS from "lib/Services/endpoints";
import Api from "lib/Services";
import { IResponseAccuracyData, IResponseWaterfallData, NavType, RowType, TAny } from "lib/typings";
import Storage from "lib/utils/helpers/Storage";
import { groupByMonth, groupByWeek } from "lib/utils/WeekDataConverter";
import { getSelectorLines } from "lib/utils/helpers/elementizers";
import { debounce } from "lib/utils/helpers/debounce";

const useAnalytics = () => {
    const [analyticsTableData, setAnalyticsTableData] = useRecoilState(AnalyticsTableData);
    const [fvaTableData, setFvaTableData] = useRecoilState(FvaTableData);

    const { treeData } = useRecoilValue(TreeDataState);
    const setErrorState = useSetRecoilState(ErrorsState);
    const horizonRange = useRecoilValue(HorizonRangeDataState);
    const [, setHorizon] = useRecoilState(HorizonRangeState);

    const [{ hasLoaded }, setAnalytics] = useRecoilState(AnalyticsDataState);
    const [{ hasLoaded: fvaHasLoaded }, setFva] = useRecoilState(FvaDataState);

    const [{ analyticsKeys: selectedKey, fvaKeys: selectedFvaKey }, setSelectedKeys] = useRecoilState(selectedKeysState);
    const [, setSelectedNode] = useRecoilState(SelectedNode);

    const forecastSelection = useRecoilValue(ForecastSelectionType);
    const forecastType = useRecoilValue(ForecastAnalyticsType);
    const lagSelection = useRecoilValue(LagSelectionState);

    const [lag, setLag] = useState('');
    const [responseBody, setResponseBody] = useState<IResponseAccuracyData | IResponseWaterfallData>();
    const historyLength = useRecoilValue(HistoryLengthState);
    
    type FetchVars = { selector?: TAny; horizon?: string[]; nodeInfo?: TAny; url?: string };

    const normalizeSelectorKeys = (selector: TAny) => {
        if (!selector || typeof selector !== 'object' || Array.isArray(selector)) return selector;
        return Object.fromEntries(
            Object.entries(selector).map(([key, value]) => {
                const lowerKey = key.charAt(0).toLowerCase() + key.slice(1);
                return [lowerKey, value];
            })
        );
    };

    const analyticsMutation = useMutation({
        mutationFn: async (v: FetchVars = {}) => {
            const selector = v.selector ?? getSelectorLines(selectedKey, treeData);
            const horizon = v.horizon ?? horizonRange;
            const isLeafNode = v.nodeInfo?.node?.type === '_ITEM_ID_' || typeof selector === 'string';
            if (!selector && !isLeafNode) throw { code: 'NO_SELECTOR' };
            if (!horizon?.length || horizon.length < 2) throw { code: 'NO_HORIZON' };
            const normalizedSelector = !isLeafNode ? normalizeSelectorKeys(selector) : selector;
            const granularity = Storage.getGranularity();
            const payload: TAny = {
                is_item_id: isLeafNode,
                start_date: toApiDateYYYYMMDD(horizon[0], 'start'),
                end_date: toApiDateYYYYMMDD(horizon[1], 'end'),
                report: forecastType,
                lag_number: lagSelection,
                forecast_type: forecastSelection,
                user_granularity: granularity,
                nav_type: NavType.DEMAND,
            };
            if (isLeafNode) payload.item_id = selector;
            else payload.selector = normalizedSelector;
            const { data, status, message, error } = await Api.post(v.url ?? ENDPOINTS.FETCH_ANALYTICS, payload);
            if (status === 400 && error?.end_date?.includes?.('must come after start date')) throw { code: 'DATE_VALIDATION' };
            if (status === 400) {
                console.error('[useAnalytics] 400 Bad Request:', { error, message, payload });
                throw new Error(message || error?.message || 'Invalid request');
            }
            if (status === 404 || status === 500 || message === 'Please try again') throw new Error(message || 'An error occurred');
            if (error != null || (status && Number(status) >= 400)) throw new Error(message || 'Request failed');
            return { data, horizon } as { data: IResponseAccuracyData | IResponseWaterfallData; horizon: string[] };
        },
        onMutate: () => setAnalytics((prev) => ({ ...prev, loading: true })),
        onSuccess: ({ data: responseData, horizon }) => {
            const columnsRange = getColumnRanges(horizon[0], horizon[1]);
            const { sales_orders, forecast, metrics, leads } = responseData as IResponseAccuracyData | IResponseWaterfallData;
            setResponseBody(responseData);
            setHorizon(columnsRange);
            setLag(columnsRange[0]);
            const madeOnStartDay = moment(horizon[0]).subtract(lagSelection, getGranularityDay());
            const madeOnEndDay = moment(horizon[1]).subtract(lagSelection, getGranularityDay());
            const madeOnDays = getMadeOnDays(madeOnStartDay, madeOnEndDay);
            setAnalytics((prev) => ({ ...prev, loading: false }));
            setAnalyticsTableData((prevData) => ({
                ...prevData,
                actualRow: getActualRow(sales_orders),
                forecastRows: getForecastRow(forecast, columnsRange, madeOnDays),
                historyRows: getHistoryRows(forecast),
                leadRow: getLeadRows(leads),
                metricRows: getLeadRows(leads) ? getMetricRows(forecastType, horizon[0], lagSelection, metrics, columnsRange) : undefined,
                dataLoaded: true,
                forecastEvol: forecast,
            }));
        },
        onError: (err: TAny) => {
            if (err?.code === 'NO_SELECTOR' || err?.code === 'DATE_VALIDATION') {
                // Validation errors should not trigger the automatic refetch loop
                setAnalytics((prev) => ({ ...prev, loading: false, hasLoaded: true }));
                return;
            }

            const errorMessage = err?.message || '';
            const _errorText = typeof err?.error === 'string' ? err.error : '';

            setErrorState((e) => ({
                ...e,
                data: { error: 'An error occurred', message: errorMessage || 'Failed to fetch analytics data. Please try again.' },
                isServerDown: true,
            }));

            // Always mark as loaded after an error so the initial-load effect
            // does not immediately refetch in a loop. Manual retries can use
            // resetFetchState to flip hasLoaded back to false.
            setAnalytics((prev) => ({ 
                ...prev, 
                loading: false, 
                hasLoaded: true,
            }));
        },
    });

    const fvaMutation = useMutation({
        mutationFn: async (v: FetchVars = {}) => {
            const selector = v.selector ?? getSelectorLines(selectedFvaKey, treeData);
            const horizon = v.horizon ?? horizonRange;
            const isLeafNode = v.nodeInfo?.node?.type === '_ITEM_ID_' || typeof selector === 'string';
            if (!selector && !isLeafNode) throw { code: 'NO_SELECTOR' };
            if (!horizon?.length || horizon.length < 2) throw { code: 'NO_HORIZON' };
            const normalizedSelector = !isLeafNode ? normalizeSelectorKeys(selector) : selector;
            const granularity = Storage.getGranularity();
            const payload: TAny = {
                is_item_id: isLeafNode,
                start_date: toApiDateYYYYMMDD(horizon[0], 'start'),
                end_date: toApiDateYYYYMMDD(horizon[1], 'end'),
                lag_number: lagSelection,
                user_granularity: granularity,
                nav_type: NavType.DEMAND,
            };
            if (isLeafNode) payload.item_id = selector;
            else payload.selector = normalizedSelector;
            const { data, status, message, error } = await Api.post(v.url ?? ENDPOINTS.FETCH_FVA, payload);
            if (status === 404 || status === 500) throw new Error(message || 'An error occurred');
            if (error != null || (status && Number(status) >= 400)) throw new Error(message || 'Request failed');
            return { data, horizon } as { data: TAny; horizon: string[] };
        },
        onMutate: () => setFva((prev) => ({ ...prev, loading: true })),
        onSuccess: ({ data: responseData, horizon }) => {
            const columnsRange = getColumnRanges(horizon[0], horizon[1]);
            const { sales_orders, statistical_forecast, planner_forecast, sales_rep_forecast } = responseData;
            setLag(columnsRange[0]);
            setHorizon(columnsRange);
            setFva((prev) => ({ ...prev, loading: false, responseData }));
            setFvaTableData((prevData) => ({
                ...prevData,
                actualRow: getFvaRow('actual highlight', 'Actual', sales_orders),
                statForecastRow: getFvaRow('statistical_forecast', 'Stat', statistical_forecast),
                plannerForecastRow: getFvaRow('planner_forecast', 'Planner', planner_forecast),
                salesRepForecastRow: getFvaRow('sales_rep_forecast', 'Sales', sales_rep_forecast),
                // statMapeRow: getFvaRowMetrics('statistical_mape', 'Stat MAPE', statistical_mape),
                // plannerMapeRow: getFvaRowMetrics('planner_mape', 'Planner MAPE', planner_mape),
                // salesRepMapeRow: getFvaRowMetrics('sales_rep_mape', 'Sales MAPE', sales_rep_mape),
                // salesRepFvaRow: getFvaRowMetrics('fva_sales_rep_mape', 'Fva Planner', fva_sales_rep_mape),
                // plannerFvaRow: getFvaRowMetrics('fva_planner_mape', 'Fva Sales', fva_planner_mape),
                dataLoaded: true,
            }));
        },
        onError: (err: TAny) => {
            if (err?.code === 'NO_SELECTOR' || err?.code === 'NO_HORIZON') {
                // Validation errors should not trigger the automatic refetch loop
                setFva((prev) => ({ ...prev, loading: false, hasLoaded: true }));
                return;
            }

            const errorMessage = err?.message || '';
            const _errorText = typeof err?.error === 'string' ? err.error : '';

            setErrorState((e) => ({
                ...e,
                data: { error: 'An error occurred', message: errorMessage },
                isServerDown: true,
            }));

            // As with analytics, mark as loaded after an error to avoid an
            // automatic retry loop driven by the initial-load effect. Manual
            // retries can explicitly reset hasLoaded via resetFetchState.
            setFva((prev) => ({ 
                ...prev, 
                loading: false,
                hasLoaded: true,
            }));
        },
    });

    const loading = analyticsMutation.isPending;
    const fvaLoading = fvaMutation.isPending;

    const fetchData = useCallback((opts: FetchVars = {}) => { analyticsMutation.mutate(opts); }, [analyticsMutation]);
    const fetchFvaData = useCallback((opts: FetchVars = {}) => { fvaMutation.mutate(opts); }, [fvaMutation]);

    const getStoredSelector = useCallback((): TAny | undefined => {
        const stored = Storage.getTreeSelection(NavType.DEMAND);
        if (stored == null) return undefined;
        if (typeof stored === 'string') {
            try { return JSON.parse(stored); } catch { return stored; }
        }
        return stored;
    }, []);

    const fetchDataRef = useRef(fetchData);
    const fetchFvaDataRef = useRef(fetchFvaData);
    useEffect(() => { fetchDataRef.current = fetchData; }, [fetchData]);
    useEffect(() => { fetchFvaDataRef.current = fetchFvaData; }, [fetchFvaData]);

    useEffect(() => {
        if (!horizonRange.length || !treeData?.length) return;

        const storedSelector = Storage.getTreeSelection(NavType.DEMAND);
        if (storedSelector == null) return;

        const isFva = forecastType === 'forecast_value_added';
        const shouldFetch = isFva ? !fvaHasLoaded && !fvaLoading : !hasLoaded && !loading;

        if (shouldFetch) {
            let selector: TAny = storedSelector;
            if (typeof storedSelector === 'string') {
                try { selector = JSON.parse(storedSelector); } catch { selector = storedSelector; }
            }
            if (isFva) fetchFvaDataRef.current({ selector });
            else fetchDataRef.current({ selector });
        }
    }, [horizonRange.length, treeData, forecastType, hasLoaded, loading, fvaHasLoaded, fvaLoading]);

    useEffect(() => {
        if (forecastType === 'forecast_value_added') {
            if (fvaTableData.dataLoaded) {
                const data = [] as RowType[];
                if (fvaTableData.actualRow) {
                    data.push(fvaTableData.actualRow);
                }

                if (fvaTableData.statForecastRow) {
                    data.push(fvaTableData.statForecastRow);
                }

                if (fvaTableData.plannerForecastRow) {
                    data.push(fvaTableData.plannerForecastRow);
                }

                if (fvaTableData.salesRepForecastRow) {
                    data.push(fvaTableData.salesRepForecastRow);
                }

                if (fvaTableData.statMapeRow) {
                    data.push(fvaTableData.statMapeRow);
                }

                if (fvaTableData.salesRepFvaRow) {
                    data.push(fvaTableData.salesRepFvaRow);
                }

                if (fvaTableData.plannerFvaRow) {
                    data.push(fvaTableData.plannerFvaRow);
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
        } else {
            if (analyticsTableData.dataLoaded && historyLength) {
                const historyRows = {
                    key: 'forecastHistory bg-gray',
                    analyticTitle: 'Previous Forecasts',
                    children: analyticsTableData.historyRows?.slice(0, historyLength),
                };

                const data = [] as RowType[];

                data.push(analyticsTableData.actualRow);

                if (forecastType === 'over_history' && analyticsTableData.historyRows.length) {
                    data.push(historyRows);
                }

                let dataRow: TAny;
                let valueRow: TAny;

                if (forecastType === 'over_history') {
                    data.push(...analyticsTableData.forecastRows);
                } else {
                    switch (Storage.getGranularity()) {
                        case "d":
                            data.push({
                                key: 'forecast highlight', analyticTitle: 'Forecasts', ...Object.fromEntries(
                                    Object.entries(analyticsTableData.forecastEvol || {}).map(([key, value]) => [key, Number(value)])
                                )
                            });
                            break;
                        case "w":
                            dataRow = groupByWeek(analyticsTableData.forecastEvol || {})
                            valueRow = dataRow.reduce((acc: TAny, item: TAny) => {
                                const key = Object.keys(item)[0];
                                acc[key] = item[key];
                                return acc;
                            }, {});

                            data.push({ key: 'forecast highlight', analyticTitle: 'Forecasts', ...valueRow });
                            break;
                        case "m":
                            dataRow = groupByMonth({ data: analyticsTableData.forecastEvol || {} })
                            valueRow = dataRow.reduce((acc: TAny, item: TAny) => {
                                const key = Object.keys(item)[0];
                                acc[key] = item[key];
                                return acc;
                            }, {});

                            data.push({ key: 'forecast highlight', analyticTitle: 'Forecasts', ...valueRow });
                            break;
                        default: data.push({
                            key: 'forecast highlight', analyticTitle: 'Forecasts', ...Object.fromEntries(
                                Object.entries(analyticsTableData.forecastEvol || {}).map(([key, value]) => [key, Number(value)])
                            )
                        });
                    }
                }

                data.push({ key: 'empty' });

                if (forecastType === 'over_items') {
                    data.push({
                        key: 'currentMetricDay',
                        analyticTitle: `Metrics for lag ${lagSelection}`,
                        className: 'text-gray text-xs',
                    });
                }

                // Metrics (MAE, BIAS, RMSE, MAPE, wMAPE) removed for Forecast Waterfall only
                // if (analyticsTableData.leadRow && forecastType === 'over_history') {
                //     data.push({
                //         key: 'currentMetricDay',
                //         analyticTitle: `Metrics for ${lag || ''}`,
                //         className: 'text-gray text-xs',
                //     });
                // }
                // if (analyticsTableData.leadRow && forecastType === 'over_history') {
                //     data.push(analyticsTableData.leadRow);
                // }

                if (analyticsTableData.metricRows && forecastType !== 'over_history') {
                    data.push(...analyticsTableData.metricRows);
                }

                setAnalytics((preValue) => {
                    return {
                        ...preValue,
                        data,
                        loading: false,
                        hasLoaded: true,
                        historyLoaded: true,
                    };
                });
            }
        }
    }, [
        analyticsTableData, 
        historyLength, 
        forecastType, 
        setAnalytics, 
        lag, 
        lagSelection, 
        fvaTableData, 
        setFva
    ]);



    const onSelect = debounce((keys: Key[], info: TAny) => {
        if (forecastType === 'forecast_value_added') {
            setSelectedKeys((prev) => ({ ...prev, fvaKeys: info.node.key }))
        } else {
            setSelectedKeys((prev) => ({ ...prev, analyticsKeys: info.node.key }))
        }

        setSelectedNode((prev) => ({ ...prev, analyticsNode: info.node }))

        const selector = getSelectorLines(info.node.key, treeData, true)

        if (selector) {
            Storage.setTreeSelection(JSON.stringify(selector), NavType.DEMAND)
            Storage.setSelectedTreeKey(JSON.stringify(keys), NavType.DEMAND)

            // Pass node info to fetch functions so they can check if it's a leaf node
            if (forecastType === 'forecast_value_added') {
                fetchFvaData({ selector, nodeInfo: info })
            } else {
                fetchData({ selector, nodeInfo: info })
            }
        }
    }, 300); // Debounce for 300ms

    const onChange = debounce((horizon: string[]) => {
        if (horizonRange.length && treeData.length) {
            // If the current recoil tree key isn't set (e.g. after refresh),
            // fall back to the stored selector so horizon changes still refetch.
            const selector = getStoredSelector();
            if (forecastType === 'forecast_value_added') fetchFvaData({ horizon, selector });
            else fetchData({ horizon, selector });
        }
    }, 500);

    const onGranularityChange = debounce((mode: string) => {
        if (mode === 'Manual') {
            // Same selector fallback as horizon changes.
            const selector = getStoredSelector();
            if (forecastType === 'forecast_value_added') fetchFvaData({ url: ENDPOINTS.FETCH_FVA, selector });
            else fetchData({ url: ENDPOINTS.FETCH_ANALYTICS, selector });
        }
    }, 300);

    const resetFetchState = useCallback(() => {
        setAnalytics((prev) => ({ ...prev, hasLoaded: false }));
        setFva((prev) => ({ ...prev, hasLoaded: false }));
    }, [setAnalytics, setFva]);

    return {
        loading,
        fvaLoading,
        hasLoaded,
        forecastType,
        horizonRange,
        responseBody,
        onSelect,
        onChange,
        onGranularityChange,
        resetFetchState,
    };
};

export default useAnalytics; 