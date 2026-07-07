'use client'

import { useState } from "react";
import { useRecoilState, useRecoilValue } from 'recoil';
import { Button, Radio, RadioChangeEvent, Select, Space } from "antd";
import { saveAs } from 'file-saver';
import * as XLSX from 'xlsx';
import { DownloadOutlined } from "@ant-design/icons";
import {
    ForecastAnalyticsType,
    ForecastSelectionType,
    FvaDataState,
    HistoryLengthState,
    HorizonRangeDataState,
    HorizonRangeState,
    LagSelectionState,
    AnalyticsDataState,
} from "lib/bloc/atoms";
import { LAG_SELECTION, PREVIOUS_HISTORY } from "lib/utils/helpers/constants";
import { payloadExcel, transformData } from "lib/utils/helpers/excelFileParser";

import { IResponseAccuracyData, IResponseWaterfallData, NavType, TForecastTableType } from "lib/typings";
import Storage from "lib/utils/helpers/Storage";
import FvaTable from "components/pages/fva/Table";
import ReusableSelect from "components/Menu/Select";
import AnalyticsTable from '../Table';
import DropdownArrow from "../../../drawables/DropdownArrow";

const FORECAST_SELECTION_TYPES = [
    { label: 'Barbados Forecast', value: 'statistical_forecast' },
    { label: 'External Forecast', value: 'external_forecast' }
];

const FORECAST_ANALYTICS_TYPES = [
    { label: 'Forecast Accuracy Evol.', value: 'over_items' },
    { label: 'Forecast Waterfall', value: 'over_history' },
    { label: 'Forecast Value Added', value: 'forecast_value_added' }
]

type Props = {
    loading: boolean,
    granularity: string,
    data: IResponseAccuracyData | IResponseWaterfallData | undefined;
};

const ForecastAnalytics = ({ loading, granularity, data }: Props) => {
    const [analytics, setAnalytics] = useRecoilState(AnalyticsDataState)
    const [fva, setFva] = useRecoilState(FvaDataState);
    const [historyLength, setHistoryLength] = useRecoilState(HistoryLengthState);

    const [forecastType, setForecastType] = useRecoilState(
        ForecastAnalyticsType,
    )

    const [forecastSelectionType, setForecastSelectionType] = useRecoilState(
        ForecastSelectionType,
    )

    const horizonRange = useRecoilValue(HorizonRangeDataState);
    const [exporting, setExporting] = useState(false)
    const [lagSelection, setLagSelection] = useRecoilState(LagSelectionState)
    const horizon = useRecoilValue(HorizonRangeState);

    const onAccuracyExport = () => {
        try {
            const refinedData = transformData(analytics.data);
            setExporting(true);

            const wsData = horizon.map((date) => ({
                Date: date,
                Actual: payloadExcel(refinedData, "Actual", date),
                Forecast: payloadExcel(refinedData, "Forecasts", date),
                Lead: data?.leads[date] || '-',
                MAE: payloadExcel(refinedData, "MAE", date),
                BIAS: payloadExcel(refinedData, "BIAS", date),
                RMSE: payloadExcel(refinedData, "RMSE", date),
                MAPE: payloadExcel(refinedData, "MAPE", date),
                wMAPE: payloadExcel(refinedData, "wMAPE", date),
            }));

            const ws = XLSX.utils.json_to_sheet(wsData);
            const wb = XLSX.utils.book_new();

            const treeSelection = Storage.getTreeSelection(NavType.DEMAND)
            let rowIndex = 2;

            for (const key in treeSelection) {
                if (Object.prototype.hasOwnProperty.call(treeSelection, key)) {
                    XLSX.utils.sheet_add_aoa(ws, [[`${key.toUpperCase()}:`]], { origin: `L${rowIndex}` });
                    XLSX.utils.sheet_add_aoa(ws, [[treeSelection[key]]], { origin: `M${rowIndex}` });
                    rowIndex += 1;
                }
            }

            XLSX.utils.sheet_add_aoa(ws, [["LAG:"]], { origin: `L${rowIndex}` });
            XLSX.utils.sheet_add_aoa(ws, [[lagSelection]], { origin: `M${rowIndex}` });
            rowIndex += 1;

            XLSX.utils.sheet_add_aoa(ws, [["FROM:"]], { origin: `L${rowIndex}` });
            XLSX.utils.sheet_add_aoa(ws, [[horizonRange[0]]], { origin: `M${rowIndex}` });
            rowIndex += 1;

            XLSX.utils.sheet_add_aoa(ws, [["TO:"]], { origin: `L${rowIndex}` });
            XLSX.utils.sheet_add_aoa(ws, [[horizonRange[1]]], { origin: `M${rowIndex}` });
            rowIndex += 1;

            XLSX.utils.sheet_add_aoa(ws, [["TYPE:"]], { origin: `L${rowIndex}` });
            XLSX.utils.sheet_add_aoa(ws, [[forecastSelectionType]], { origin: `M${rowIndex}` });

            XLSX.utils.book_append_sheet(wb, ws, `${forecastSelectionType}`);

            const payload = XLSX.write(wb, { bookType: "xlsx", type: "array", cellStyles: true });
            setExporting(false);
            saveAs(
                new Blob([payload], { type: "application/octet-stream" }),
                `Forecast-Accuracy-From-${horizonRange[0]}-To-${horizonRange[1]}.xlsx`
            );
        } catch (e) {
            setExporting(false);
            console.error(e);
        }
    };

    function transformObject(originalData) {
        const children = originalData["[object Object]"]?.children || [];

        return children.map((child) => {
            const { analyticTitle, ...rest } = child;
            const transformed: { [date: string]: number } = {};

            for (const key in rest) {
                if (typeof rest[key] === 'number') {
                    transformed[key] = rest[key] as number;
                }
            }

            return analyticTitle ? { [String(analyticTitle)]: transformed } : {};
        });
    }

    const onWaterfallExport = () => {
        setExporting(true);
        try {
            const refinedData = transformData(analytics.data);

            let forecastHistoryChildren: Record<string, Record<string, number>>[] = [];
            if (analytics.data) {
                const forecastHistoryObj = analytics.data.find(
                    d => d.key === "forecastHistory bg-gray" || d.analyticTitle === "Previous Forecasts"
                );
                if (forecastHistoryObj && Array.isArray(forecastHistoryObj.children)) {
                    forecastHistoryChildren = forecastHistoryObj.children.map(child => {
                        const { analyticTitle, ...rest } = child;
                        const values: Record<string, number> = {};
                        Object.entries(rest).forEach(([k, v]) => {
                            if (typeof v === "number") values[k] = v;
                        });
                        return analyticTitle ? { [String(analyticTitle)]: values } : {};
                    }).filter(obj => Object.keys(obj).length > 0);
                }
            }
            const forecastHistoryData = Object.assign({}, ...forecastHistoryChildren);

            const transformed = transformObject(refinedData);
            const transformedData = Object.assign({}, ...transformed);

            const refinedDataWithoutObjects = Object.fromEntries(
                Object.entries(refinedData).filter(([key]) => !transformedData[key])
            );

            const finalRefinedData = { ...refinedDataWithoutObjects, ...forecastHistoryData, ...transformedData };

            const wsData = horizon.map((date) => ({
                Date: date,
                ...Object.fromEntries(
                    Object.entries(finalRefinedData).map(([title, values]) => {
                        if (values && typeof values === 'object') {
                            if (date in values) {
                                const v = values[date];
                                if (v && typeof v === 'object' && 'value' in v) {
                                    return [title, v.value];
                                }
                                return [title, v ?? "-"];
                            }
                            return [title, "-"];
                        }
                        return [title, "-"];
                    })
                ),
                Lead: data?.leads?.[date] ?? "-",
            }));

            const wsDataSheet = XLSX.utils.json_to_sheet(wsData);

            const wsDetails = XLSX.utils.aoa_to_sheet([]);
            const treeSelection = Storage.getTreeSelection(NavType.DEMAND);
            let rowIndex = 2;

            for (const key in treeSelection) {
                if (Object.prototype.hasOwnProperty.call(treeSelection, key)) {
                    XLSX.utils.sheet_add_aoa(wsDetails, [[`${key.toUpperCase()}:`]], { origin: `A${rowIndex}` });
                    XLSX.utils.sheet_add_aoa(wsDetails, [[treeSelection[key]]], { origin: `B${rowIndex}` });
                    rowIndex += 1;
                }
            }

            XLSX.utils.sheet_add_aoa(wsDetails, [["LAG:"]], { origin: `A${rowIndex}` });
            XLSX.utils.sheet_add_aoa(wsDetails, [[lagSelection]], { origin: `B${rowIndex}` });
            rowIndex += 1;

            XLSX.utils.sheet_add_aoa(wsDetails, [["FROM:"]], { origin: `A${rowIndex}` });
            XLSX.utils.sheet_add_aoa(wsDetails, [[horizonRange[0]]], { origin: `B${rowIndex}` });
            rowIndex += 1;

            XLSX.utils.sheet_add_aoa(wsDetails, [["TO:"]], { origin: `A${rowIndex}` });
            XLSX.utils.sheet_add_aoa(wsDetails, [[horizonRange[1]]], { origin: `B${rowIndex}` });
            rowIndex += 1;

            XLSX.utils.sheet_add_aoa(wsDetails, [["TYPE:"]], { origin: `A${rowIndex}` });
            XLSX.utils.sheet_add_aoa(wsDetails, [[forecastSelectionType]], { origin: `B${rowIndex}` });

            const wb = XLSX.utils.book_new();
            XLSX.utils.book_append_sheet(wb, wsDataSheet, "data");
            XLSX.utils.book_append_sheet(wb, wsDetails, "details");

            const payload = XLSX.write(wb, { bookType: "xlsx", type: "array", cellStyles: true });
            saveAs(
                new Blob([payload], { type: "application/octet-stream" }),
                `Forecast-Waterfall-From-${horizonRange[0]}-To-${horizonRange[1]}.xlsx`
            );
        } catch (e) {
            console.error(e);
        } finally {
            setExporting(false);
        }
    };

    const onFvaExport = () => {
        if (!fva.data) return;

        try {
            setExporting(true)

            const refinedData = transformData(fva.data);

            const wsData = horizon.map((date) => ({
                Date: date,
                Actual: payloadExcel(refinedData, "Actual", date),
                Stat: payloadExcel(refinedData, "Stat", date),
                Planner: payloadExcel(refinedData, "Planner", date),
                Sales: payloadExcel(refinedData, "Sales", date),
                'Stat MAPE': payloadExcel(refinedData, "Stat MAPE", date),
                'Fva Planner': payloadExcel(refinedData, "Fva Planner", date),
                'Fva Sales': payloadExcel(refinedData, "Fva Sales", date),
            }));

            const ws = XLSX.utils.json_to_sheet(wsData);
            const wb = XLSX.utils.book_new();

            const treeSelection = Storage.getTreeSelection(NavType.DEMAND)
            let rowIndex = 2;

            for (const key in treeSelection) {
                if (Object.prototype.hasOwnProperty.call(treeSelection, key)) {
                    XLSX.utils.sheet_add_aoa(ws, [[`${key.toUpperCase()}:`]], { origin: `L${rowIndex}` });
                    XLSX.utils.sheet_add_aoa(ws, [[treeSelection[key]]], { origin: `M${rowIndex}` });
                    rowIndex += 1;
                }
            }

            XLSX.utils.sheet_add_aoa(ws, [["LAG:"]], { origin: `L${rowIndex}` });
            XLSX.utils.sheet_add_aoa(ws, [[lagSelection]], { origin: `M${rowIndex}` });
            rowIndex += 1;

            XLSX.utils.sheet_add_aoa(ws, [["FROM:"]], { origin: `L${rowIndex}` });
            XLSX.utils.sheet_add_aoa(ws, [[horizonRange[0]]], { origin: `M${rowIndex}` });
            rowIndex += 1;

            XLSX.utils.sheet_add_aoa(ws, [["TO:"]], { origin: `L${rowIndex}` });
            XLSX.utils.sheet_add_aoa(ws, [[horizonRange[1]]], { origin: `M${rowIndex}` });
            rowIndex += 1;

            XLSX.utils.book_append_sheet(wb, ws, 'FVA');

            const payload = XLSX.write(wb, { bookType: "xlsx", type: "array", cellStyles: true });
            saveAs(
                new Blob([payload], { type: "application/octet-stream" }),
                `Forecast-Value-Added-From-${horizonRange[0]}-To-${horizonRange[1]}.xlsx`
            );
        } catch (e) {
            console.error(e)
        } finally {
            setExporting(false)
        }
    };

    const handleLagSelection = (value: number) => {
        setLagSelection(value)
        if (forecastType === 'forecast_value_added') {
            setFva((val) => {
                return ({ ...val, hasLoaded: false })
            });
        } else {
            setAnalytics((val) => {
                return ({ ...val, hasLoaded: false })
            });
        }
    }

    const handleForecastSelection = ({ target: { value } }: RadioChangeEvent) => {
        setForecastSelectionType(value)
        setAnalytics((val) => {
            return ({ ...val, hasLoaded: false })
        });
    };

    const handleForecastAnalyticsTypeSelection = (value: TForecastTableType) => {
        setForecastType(value)
        setAnalytics((val) => {
            return ({ ...val, hasLoaded: false })
        });
        setFva((val) => {
            return ({ ...val, hasLoaded: false })
        });
    }

    const handleHistoryLengthChange = (value: number) => {
        setHistoryLength(value);
    };

    return (
        <div className="card border border-gray-300 shadow-sm dark:shadow-none rounded-md px-4 py-2 my-3">
            <div className="px-2 mb-2 flex flex-row items-center justify-between">
                <div className="flex flex-row items-center">
                    <div className="flex flex-row items-center gap-1">
                        {/* {forecastType !== "over_history" && ( */}
                            <div className="flex flex-row items-center">
                                <Space>
                                    <span className="font" style={{ whiteSpace: "nowrap", fontWeight: 800 }}>
                                        Lag selection
                                    </span>
                                    <Select
                                        suffixIcon={<DropdownArrow />}
                                        value={lagSelection}
                                        onChange={handleLagSelection}
                                        size="small"
                                        options={LAG_SELECTION.map(size => ({ label: size, value: size }))}
                                    />
                                </Space>
                            </div>
                        {/* )} */}
                        {(forecastType === "over_history" && forecastSelectionType === "external_forecast") && (
                            <div className="flex flex-row items-center">
                                <Space>
                                    <span style={{ whiteSpace: "nowrap", fontWeight: 800 }}>
                                        History Length
                                    </span>
                                    <Select
                                        suffixIcon={<DropdownArrow />}
                                        value={historyLength}
                                        onChange={handleHistoryLengthChange}
                                        options={PREVIOUS_HISTORY.map(len => ({ label: len, value: len }))}
                                    />
                                </Space>
                            </div>
                        )}
                        {forecastType !== 'forecast_value_added' && (
                            <Radio.Group
                                className='rounded-sm text-gray select-35 bg-[#04abd3]'
                                options={FORECAST_SELECTION_TYPES}
                                onChange={handleForecastSelection}
                                value={forecastSelectionType}
                                optionType="button"
                                size="small"
                            />
                        )}
                    </div>
                </div>
                <div className="flex flex-row items-center">
                    <div className="flex flex-row items-center gap-1">
                        <ReusableSelect
                            size="small"
                            suffixIcon={<DropdownArrow />}
                            options={FORECAST_ANALYTICS_TYPES}
                            value={forecastType}
                            onChange={handleForecastAnalyticsTypeSelection}
                        />
                        <Button
                                onClick={forecastType === 'forecast_value_added' ? onFvaExport : (forecastType === 'over_history' ? onWaterfallExport : onAccuracyExport)}
                                loading={exporting}
                                color="primary"
                                variant="outlined"
                                size="small"
                                icon={<DownloadOutlined />}
                            >
                                Excel
                            </Button>
                    </div>
                </div>
            </div>
            {forecastType === 'forecast_value_added' ? (
                <FvaTable
                    granularity={granularity}
                    data={fva.data}
                    loading={loading}
                />
            ) : (
                <AnalyticsTable
                    granularity={granularity}
                    loading={loading}
                    data={analytics.data}
                />
            )}

        </div>
    );
};

export default ForecastAnalytics; 