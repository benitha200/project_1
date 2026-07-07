'use client'

import { useEffect, useState, useCallback } from "react";
import { Button, Layout, Result, Skeleton, Tooltip } from "antd";
import { useRecoilValue } from "recoil";
import Link from "next/link";
import dayjs from "dayjs";
import weekday from 'dayjs/plugin/weekday';
import localeData from 'dayjs/plugin/localeData';
import { DownloadOutlined } from "@ant-design/icons";
import { Popover } from "antd";
import { HiOutlineInformationCircle } from "react-icons/hi";
import useDemand from 'lib/Hooks/useDemand';
import { IModel, NavType, TAny, TPredictionModel } from "lib/typings";
import Scaffold from 'components/Scaffold';
import { payloadExcel } from "lib/utils/helpers/excelFileParser";
import ENDPOINTS from "lib/Services/endpoints";
import { TreeDataState } from "lib/bloc/atoms";
import { truncate, formatDateByGranularity } from "lib/utils/helpers";
import Storage from "lib/utils/helpers/Storage";
import DemandTable from "components/pages/demand/Table";
import Model from "components/pages/demand/Model";
import DemandChart from "components/pages/demand/Chart";
import GranularitySelector from "components/GranularitySelector";
import LoadingSpinner from "components/LoadingSpinner";
import SubHeader from "components/Subheader";
import paths from "lib/routes/paths";
import GlobalSidebar from "components/pages/demand/Sidebars/GlobalSidebar";
import EmptyState from "components/EmptyState";
import moment from "moment";

dayjs.extend(weekday);
dayjs.extend(localeData);

const DemandPlanning = () => {
    const {
        hasLoaded,
        saving,
        loading,
        horizonRange,
        data: planningData,
        getPlanningForecast,
        onSelect,
        onSave,
        onRefreshData,
        onPreviousCycle,
        selectedNode,
        resetFetchState,
    } = useDemand();

    const { treeData } = useRecoilValue(TreeDataState);

    const [mounted, setMounted] = useState(false);

    useEffect(() => {
        setMounted(true);
    }, []);

    // Reset fetch state when component mounts to force data refresh on page visit
    useEffect(() => {
        resetFetchState();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // Only run once on mount

    // Memoize onSelect to prevent sidebar from re-rendering unnecessarily
    const memoizedOnSelect = useCallback((keys: any[], info: any) => {
        onSelect(keys, info);
    }, [onSelect]);

    // Remove the manual useEffect for getPlanningForecast since it's now handled in the hook

    if (!mounted) {
        return null; // or a loading spinner
    }

    const horizon = planningData?.columns?.map((data) => (data.title)) || []

    const transformData = (groupedData: TAny[]) => {
        return groupedData.reduce((acc, item) => {
            if (item.row_title) {
                acc[item.row_title] = Object.fromEntries(
                    Object.entries(item).filter(([key]) => key !== "key" && key !== "row_title" && key !== "className")
                );
            }
            return acc;
        }, {} as Record<string, Record<string, TAny>>);
    };

    const onDemandExport = async () => {
        try {
            if (planningData && planningData?.rowData) {
                const [XLSX, { saveAs }] = await Promise.all([
                    import('xlsx'),
                    import('file-saver'),
                ]);

                const { utils, write } = XLSX;

                const refinedRowData = transformData(planningData?.rowData);
                const wsData = horizon!.map((date) => ({
                    Date: date,
                    Actual: payloadExcel(refinedRowData, "Actual sales", date),
                    ActualAdjts: payloadExcel(refinedRowData, "Actual Sales adjustments", date),
                    PlannerAdjts: payloadExcel(refinedRowData, "Forecast adjustments (Planner)", date),
                    SalesAdjts: payloadExcel(refinedRowData, "Forecast adjustments (Sales Rep)", date),
                    Forecast: payloadExcel(refinedRowData, "Statistical forecast", date),
                    Accuracy: payloadExcel(refinedRowData, "Accuracy", date),
                    ConsensusDemand: payloadExcel(refinedRowData, "Consensus Demand", date),
                })).filter(entry => Object.values(entry).every(value => value !== undefined));

                const ws = utils.json_to_sheet(wsData);
                const wb = utils.book_new();

                const treeSelectionStr = Storage.getTreeSelection();
                let rowIndex = 2;

                if (treeSelectionStr && typeof treeSelectionStr === 'string' && treeSelectionStr !== '[object Object]') {
                    try {
                        const treeSelection = JSON.parse(treeSelectionStr);
                        for (const key in treeSelection) {
                            if (Object.prototype.hasOwnProperty.call(treeSelection, key)) {
                                utils.sheet_add_aoa(ws, [[`${key.toUpperCase()}:`]], { origin: `L${rowIndex}` });
                                utils.sheet_add_aoa(ws, [[treeSelection[key]]], { origin: `M${rowIndex}` });
                                rowIndex += 1;
                            }
                        }
                    } catch (error) {
                        console.error('Error parsing tree selection for export:', error);
                    }
                }

                utils.sheet_add_aoa(ws, [["HORIZON RANGE:"]], { origin: `L${rowIndex}` });
                utils.sheet_add_aoa(ws, [[`${horizonRange[0]}  ${horizonRange[1]}`]], { origin: `M${rowIndex}` });
                rowIndex += 1;

                utils.sheet_add_aoa(ws, [["HORIZON CYCLE:"]], { origin: `L${rowIndex}` });
                utils.sheet_add_aoa(ws, [[Storage.getHorizon()]], { origin: `M${rowIndex}` });
                rowIndex += 1;

                utils.book_append_sheet(wb, ws, `Demand Planning`);

                const payload = write(wb, { bookType: 'xlsx', type: 'array' });
                saveAs(new Blob([payload], { type: "application/octet-stream" }), `Demand-Planning-Cycle-${horizonRange[0]} - ${horizonRange[1]}.xlsx`);
            }
        } catch (e) {
            console.error(e);
        }
    };

    const onPredictionChange = (predictionModel: TPredictionModel) => {
        const model = planningData.models?.find(
            (model) => predictionModel === model.name,
        );

        if (model) {
            onRefreshData(
                planningData.actual,
                planningData.externalForecast,
                model,
                planningData.adjustments,
                planningData.consensus,
                planningData.models as IModel[],
                planningData.cycle,
                undefined,
                planningData.best_model,
            );
        }
    };

    const onGranularityChange = (mode: string) => {
        if (mode === 'Manual') {
            getPlanningForecast({ url: ENDPOINTS.PLANNING_FORECAST })
        }
    };

    // Format date to YY.MMM.DD format for demand table (e.g., "25.Dec.05")
    const formatDateForDemand = (dateString: string, granularity: string) => {
        switch (granularity) {
            case 'd': // Daily: YYYY-MMM-DD -> YY.MMM.DD
                const date = new Date(dateString);
                if (!isNaN(date.getTime())) {
                    const year = date.getFullYear().toString().slice(-2);
                    const month = date.toLocaleDateString('en-US', { month: 'short' });
                    const day = date.getDate().toString().padStart(2, '0');
                    return `${year}.${month}.${day}`;
                }
                // Fallback to formatDateByGranularity if Date parsing fails
                return formatDateByGranularity(dateString, granularity);
            case 'w': // Weekly: use formatDateByGranularity
            case 'm': // Monthly: use formatDateByGranularity
            default:
                return formatDateByGranularity(dateString, granularity);
        }
    };

    const generateColumns = (granularity, columnDefs, handleSave, loading) => {
        const days = (columnDefs || [])
            .map((col) => col?.dataIndex)
            .filter((key) => typeof key === 'string');
        const baseColumns = [
            {
                key: 'row_title',
                dataIndex: 'row_title',
                fixed: 'left',
                width: 250,
                minWidth: 250,
                maxWidth: 250,
            },
        ];
        const newColumns = days.map((day: string) => {
            const formattedTitle = formatDateForDemand(day, granularity);
            return {
                key: day,
                title: formattedTitle,
                dataIndex: day,
                editable: true,
                onCell: (record) => ({
                    record,
                    editable: record?.editable,
                    dataIndex: day,
                    title: formattedTitle,
                    requireMessage: 'Adjustment',
                    className: 'demand-editable-row',
                    handleSave,
                    loading,
                }),
                render: (forecast, _record) => {
                    let displayValue = forecast;
                    if (forecast && typeof forecast === 'object' && 'value' in forecast) {
                        displayValue = forecast.value;
                    }
                    const formattedValue = typeof displayValue === 'number'
                        ? (Number.isInteger(displayValue) ? displayValue : truncate(displayValue).toFixed(2))
                        : (displayValue ?? '');
                    return (
                        <Tooltip title={formattedValue} placement="top">
                            <div
                                style={{
                                    whiteSpace: 'nowrap',
                                    display: 'flex',
                                    justifyContent: 'flex-end',
                                    alignItems: 'center',
                                    gap: 6,
                                    width: '100%',
                                    padding: 0,
                                    overflow: 'hidden',
                                    textOverflow: 'ellipsis',
                                }}
                            >
                                {forecast?.prevCycle && (
                                    <Popover
                                        content={
                                            <div className="pb-3">
                                                Imported from <b>{forecast.prevCycle}</b> cycle
                                            </div>
                                        }
                                    >
                                        <span className="flex items-center justify-center">
                                            <HiOutlineInformationCircle className="text-blue w-[18px] h-[18px]" />
                                        </span>
                                    </Popover>
                                )}
                                <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{formattedValue}</span>
                            </div>
                        </Tooltip>
                    );
                },
            };
        });

        // @ts-ignore
        return baseColumns.concat(newColumns);
    };

    const columns = generateColumns(
        Storage.getGranularity(),
        planningData?.columns || [],
        onSave,
        loading
    );

    return (
        <Scaffold
            navType={NavType.DEMAND}
            onSelect={memoizedOnSelect}
            sideBar={<GlobalSidebar onSelect={memoizedOnSelect} />}
            subHeader={
                <SubHeader
                    title="DEMAND PLANNING"
                    actionsClassName="flex flex-row items-center gap-1"
                >
                    <GranularitySelector onChange={onGranularityChange} />
                    <Button
                        color="primary"
                        variant="outlined"
                        size="small"
                        icon={<DownloadOutlined />}
                        onClick={() => onDemandExport()}>Excel</Button>
                </SubHeader>
            }
        >
            {loading && !planningData?.rowData?.length ? (
                <EmptyState
                    className="flex-1 flex items-center justify-center"
                    isLoading
                    description="Loading demand planning data..."
                />

            ) : (
                <div className="card border border-gray-300 shadow-sm dark:shadow-none rounded-md px-4 py-2 my-3">
                    <div className="py-2">
                        <DemandTable
                            columns={columns}
                            data={planningData!.rowData}
                            saving={saving}
                            loading={loading}
                            granularity={Storage.getGranularity()}
                            currentDate={moment().format('YYYY-MM-DD')}
                            onSave={onSave}
                            onPreviousCycle={onPreviousCycle}
                            nodeInfo={selectedNode ? { node: selectedNode } : undefined}
                        />
                    </div>

                    <div className="flex-1 ant-col w-full">
                        {(loading) ? (<Skeleton />) : (
                            <Model onPredictionChange={onPredictionChange} />
                        )}
                        {(loading) ? (<Skeleton />) : (
                            <DemandChart
                                columns={columns.map(col => col.key)}
                                graphData={planningData.graphData}
                                loading={loading}
                            />
                        )}
                    </div>
                </div>
            )}
        </Scaffold>
    );
};

export default DemandPlanning;