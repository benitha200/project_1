'use client'

import { Empty } from "antd";
import dayjs from "dayjs";
import { useRecoilValue, useSetRecoilState } from "recoil";
import { useState, useEffect } from "react";
import { TreeDataState, GranularitySelectionType } from "lib/bloc/atoms";
import ForecastHorizon from "components/Selectors/ForecastHorizon";
import Scaffold from "components/Scaffold";
import SubHeader from "components/Subheader";
import GranularitySelector from "components/GranularitySelector";
import ForecastAnalytics from "components/pages/analytics/Forecast";
import useAnalytics from "lib/Hooks/useAnalytics";
import Storage from "lib/utils/helpers/Storage";
import GlobalSidebar from "components/pages/demand/Sidebars/GlobalSidebar";
import { NavType } from "lib/typings";
import EmptyState from "components/EmptyState";

const AnalyticsPage = () => {
    const { treeData } = useRecoilValue(TreeDataState);
    const granularity = useRecoilValue(GranularitySelectionType);
    const setGranularity = useSetRecoilState(GranularitySelectionType);
    const {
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
    } = useAnalytics();

    const [hasFiltersApplied, setHasFiltersApplied] = useState(false);
    const [hasNodeSelected, setHasNodeSelected] = useState(false);
    const [mounted, setMounted] = useState(false);

    useEffect(() => setMounted(true), []);

    // Align recoil granularity with cookie on analytics mount (same pattern as other pages).
    useEffect(() => {
        if (!mounted) return;
        const stored = Storage.getGranularity();
        if (stored && stored !== granularity) {
            setGranularity(stored);
        }
    }, [mounted, granularity, setGranularity]);

    // Sync hasFiltersApplied from storage on mount. Fetch is done only by DemandSidebar
    // (on Apply Filters or auto-apply) to avoid duplicate /core/fetch/nav calls.
    useEffect(() => {
        const storedSelected = Storage.getFilterSelectedAttributes(NavType.DEMAND);
        if (storedSelected && storedSelected.size > 0) {
            setHasFiltersApplied(true);
        }
    }, []);

    // Set hasNodeSelected when there's a stored selection and either:
    // 1. Tree data has loaded (indicating filters were applied)
    // 2. Analytics data has loaded (indicating data was fetched)
    useEffect(() => {
        const storedTreeKey = Storage.getSelectedTreeKey(NavType.DEMAND);
        const storedSelector = Storage.getTreeSelection(NavType.DEMAND);

        // If we have a stored selection
        if ((storedTreeKey && storedTreeKey.length > 0) || storedSelector) {
            // Set hasNodeSelected if tree data exists (filters applied) or data has loaded
            if (treeData && treeData.length > 0) {
                setHasNodeSelected(true);
            } else if (hasLoaded && !loading) {
                // Data has been loaded, so we have a valid selection
                setHasNodeSelected(true);
            }
        }
    }, [treeData, hasLoaded, loading]);

    // Reset fetch state when component mounts to force data refresh on page visit
    useEffect(() => {
        resetFetchState();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // Only run once on mount

    // Filters are now handled in DemandSidebar via NavigatorAttributeFilter

    if (!mounted) return null;

    const getTitle = () => {
        switch (forecastType) {
            case 'forecast_value_added': return 'FORECAST VALUE ADDED'
            case 'over_history': return 'WATERFALL REPORT'
            case 'over_items': return 'FORECAST ACCURACY EVOLUTION'
            default: return 'FORECAST ACCURACY EVOLUTION'
        }
    }

    const renderContent = () => {
        if (!hasFiltersApplied) {
            return (
                <div className="flex-1 flex items-center justify-center" style={{ minHeight: '60vh' }}>
                    <Empty
                        description={
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ color: '#8c8c8c', fontSize: '14px', marginBottom: '8px' }}>
                                    No filter is provided yet
                                </div>
                                <div style={{ color: '#bfbfbf', fontSize: '12px' }}>
                                    Select attributes from the left to add filter values
                                </div>
                            </div>
                        }
                    />
                </div>
            );
        }

        if (!hasNodeSelected) {
            return (
                <div className="flex-1 flex items-center justify-center" style={{ minHeight: '60vh' }}>
                    <Empty
                        description={
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ color: '#8c8c8c', fontSize: '14px', marginBottom: '8px' }}>
                                    Select a node to view analytics
                                </div>
                                <div style={{ color: '#bfbfbf', fontSize: '12px' }}>
                                    Expand the tree and pick an item
                                </div>
                            </div>
                        }
                    />
                </div>
            );
        }

        if (hasLoaded && treeData?.length === 0) {
            return (
                <div className="flex-1 flex items-center justify-center" style={{ minHeight: '60vh' }}>
                    <Empty
                        description={
                            <div style={{ textAlign: 'center' }}>
                                <div style={{ color: '#8c8c8c', fontSize: '14px', marginBottom: '8px' }}>
                                    No items correspond to the filter
                                </div>
                                <div style={{ color: '#bfbfbf', fontSize: '12px' }}>
                                    Try adjusting your filter criteria
                                </div>
                            </div>
                        }
                    />
                </div>
            );
        }

        return (
            <div className="flex-1">
                {(loading && !hasLoaded) ? (
                    <EmptyState
                        className="flex-1 flex items-center justify-center"
                        isLoading
                        description="Loading analytics data..."
                    />
                ) : (
                    <ForecastAnalytics
                        loading={forecastType === 'forecast_value_added' ? fvaLoading : loading}
                        granularity={granularity}
                        data={forecastType === 'forecast_value_added' ? undefined : responseBody}
                    />
                )}
            </div>
        );
    };

    return (
        <Scaffold
            navType={NavType.DEMAND}
            onSelect={(keys, info) => {
                setHasNodeSelected(true);
                onSelect?.(keys, info);
            }}
            sideBar={
                <GlobalSidebar
                    onSelect={(keys, info) => {
                        setHasNodeSelected(true);
                        onSelect?.(keys, info);
                    }}
                    onFiltersApplied={() => setHasFiltersApplied(true)}
                />
            }
            subHeader={
                <SubHeader title={getTitle()}>
                    <div className="flex flex-col items-start">
                        <span className="text-xs" style={{ marginBottom: 4 }}>Granularity</span>
                        <GranularitySelector onChange={onGranularityChange} />
                    </div>
                    <ForecastHorizon
                        title='Date range'
                        value={
                            horizonRange?.length === 2
                                ? [dayjs(horizonRange[0]), dayjs(horizonRange[1])]
                                : null
                        }
                        onChange={onChange}
                    />
                </SubHeader>
            }
        >
            {renderContent()}
        </Scaffold>
    );
};

export default AnalyticsPage;