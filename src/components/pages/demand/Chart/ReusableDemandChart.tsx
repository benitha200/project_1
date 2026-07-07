import React, { useState, useMemo, useEffect } from 'react';
import {
    Bar,
    BarChart,
    Brush,
    CartesianGrid,
    Legend,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis
} from 'recharts';
import moment from 'moment';
import { IChartLine } from 'lib/typings';
import { truncate } from "lib/utils/helpers";
import { DAILY_DISPLAY_FORMAT } from 'lib/utils/helpers/constants';

interface Props {
    columns: string[];
    graphData: IChartLine;
    height?: number | string;
}

interface DataProps {
    name: string;
    Actual: number | null;
    Forecast: number | null;
}

const DEFAULT_VISIBLE_RANGE = 21; // Show ~3 weeks of data by default
const MIN_BRUSH_RANGE = 5; // Minimum bars to show when zoomed in

const ReusableDemandChart = ({ columns, graphData, height = 300 }: Props) => {
    const chartData: DataProps[] = useMemo(
        () =>
            columns.map((column) => {
                const dataPoint: DataProps = {
                    name: column,
                    Actual: null,
                    Forecast: null,
                };

                graphData.datasets.forEach((dataset) => {
                    const value = dataset.data[column] ?? null;
                    const formatted =
                        typeof value === 'number'
                            ? Number.isInteger(value)
                                ? value
                                : truncate(value).toFixed(2)
                            : value;
                    switch (dataset.label) {
                        case 'Actual':
                            dataPoint.Actual = formatted;
                            break;
                        case 'Forecast':
                            dataPoint.Forecast = formatted;
                            break;
                    }
                });
                return dataPoint;
            }),
        [columns, graphData.datasets],
    );

    const dataLength = chartData.length;
    const needsBrush = dataLength > DEFAULT_VISIBLE_RANGE;
    const defaultEndIndex = Math.min(DEFAULT_VISIBLE_RANGE - 1, dataLength - 1);

    const [brushRange, setBrushRange] = useState({
        startIndex: 0,
        endIndex: defaultEndIndex >= 0 ? defaultEndIndex : Math.max(0, dataLength - 1)
    });

    // Reset brush range when data changes so that the visible window is centered
    // around today's date (or the closest available date).
    useEffect(() => {
        if (dataLength === 0) return;

        const today = moment().startOf('day');
        let bestIndex = 0;
        let bestDiff = Number.POSITIVE_INFINITY;

        chartData.forEach((d, idx) => {
            const label = d.name;
            if (!label) return;

            let base = label;
            // For weekly ranges like "2024-Sep-02->2024-Sep-06" use the start date
            if (typeof base === 'string' && base.includes('->')) {
                base = base.split('->')[0].trim();
            }

            const m = moment(base, DAILY_DISPLAY_FORMAT, true);
            if (!m.isValid()) return;

            const diff = Math.abs(m.startOf('day').diff(today, 'days'));
            if (diff < bestDiff) {
                bestDiff = diff;
                bestIndex = idx;
            }
        });

        const windowSize = Math.min(DEFAULT_VISIBLE_RANGE, dataLength);
        let startIndex = Math.max(0, bestIndex - Math.floor(windowSize / 2));
        if (startIndex + windowSize > dataLength) {
            startIndex = Math.max(0, dataLength - windowSize);
        }
        const endIndex = Math.min(dataLength - 1, startIndex + windowSize - 1);

        setBrushRange({ startIndex, endIndex });
    }, [dataLength, chartData]);

    const handleBrushChange = (newIndex: { startIndex?: number; endIndex?: number }) => {
        if (newIndex.startIndex === undefined || newIndex.endIndex === undefined) return;
        const start = Math.max(0, newIndex.startIndex);
        const end = Math.min(dataLength - 1, newIndex.endIndex);
        const rangeSize = end - start + 1;
        if (rangeSize < MIN_BRUSH_RANGE) return;
        setBrushRange({ startIndex: start, endIndex: end });
    };

    const { startIndex, endIndex } = brushRange;

    // Dynamic Y-axis max based purely on the currently visible data with some padding
    const visibleData = chartData.slice(startIndex, endIndex + 1);

    const maxValue = visibleData.reduce((max, d) => {
        const candidates = [d.Actual, d.Forecast].filter(
            (v): v is number => typeof v === 'number',
        );
        const localMax = candidates.length ? Math.max(...candidates) : 0;
        return Math.max(max, localMax);
    }, 0);

    const yMax = maxValue > 0 ? Math.ceil(maxValue * 1.1) : 0;

    return (
        <ResponsiveContainer height={height} className='w-full mt-3'>
            <BarChart
                data={chartData}
                barGap={8}
                barCategoryGap="12%"
                margin={{ top: 5, right: 30, left: 20, bottom: needsBrush ? 60 : 5 }}
            >
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis domain={[0, yMax]} />
                <Tooltip cursor={{ fill: 'rgba(0,0,0,0.05)' }} />
                <Legend />
                <Bar dataKey="Actual" fill="#219ebc" name="Actual" />
                <Bar dataKey="Forecast" fill="#ffb703" name="Forecast" />
                {needsBrush && (
                    <Brush
                        dataKey="name"
                        height={20}
                        stroke="#1890ff"
                        startIndex={startIndex}
                        endIndex={endIndex}
                        onChange={handleBrushChange}
                        tickFormatter={(value) => {
                            if (typeof value !== 'string') return value;

                            // Weekly ranges like "2024-Sep-02->2024-Sep-06"
                            if (value.includes('->')) {
                                const [rawStart, rawEnd] = value.split('->');

                                const parseLabel = (part: string) => {
                                    // Expect pieces like ["2024","Sep","02"] or similar
                                    const tokens = part.split('-');
                                    if (tokens.length >= 3) {
                                        const month = tokens[tokens.length - 2];
                                        const day = tokens[tokens.length - 1];
                                        return `${month}-${day}`;
                                    }
                                    return part;
                                };

                                const startLabel = parseLabel(rawStart);
                                const endLabel = parseLabel(rawEnd);
                                return `${startLabel} -> ${endLabel}`;
                            }

                            // Daily/monthly like "2024-Sep-06" -> "Sep-06"
                            const tokens = value.split('-');
                            if (tokens.length >= 3) {
                                const month = tokens[tokens.length - 2];
                                const day = tokens[tokens.length - 1];
                                return `${month}-${day}`;
                            }

                            return value;
                        }}
                    />
                )}
            </BarChart>
        </ResponsiveContainer>
    )
};

export default ReusableDemandChart; 