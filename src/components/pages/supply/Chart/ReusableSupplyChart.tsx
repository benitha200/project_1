import React from 'react';
import {
    CartesianGrid,
    Legend,
    Line,
    LineChart,
    ResponsiveContainer,
    Tooltip,
    XAxis,
    YAxis
} from 'recharts';
import { IChartLine } from 'lib/typings';
import { truncate } from "lib/utils/helpers";

interface Props {
    columns: string[];
    graphData: IChartLine;
    height?: number | string;
}

interface DataProps {
    name: string;
    Actual: number | null;
    Model: number;
    Forecast: number;
}

const ReusableSupplyChart = ({ columns, graphData, height = 300 }: Props) => {
    const chartData: DataProps[] = columns.map(column => {
        const dataPoint: DataProps = {
            name: column,
            Actual: null,
            Model: 0,
            Forecast: 0
        };

        graphData.datasets.forEach(dataset => {
            const value = dataset.data[column] ?? (dataset.label === 'Actual' ? null : 0);
            const formatted = typeof value === 'number' ?
                (Number.isInteger(value) ? value : truncate(value).toFixed(2)) :
                value;
            switch (dataset.label) {
                case 'Actual':
                    dataPoint.Actual = formatted;
                    break;
                case 'Model':
                    dataPoint.Model = formatted;
                    break;
                case 'Forecast':
                    dataPoint.Forecast = formatted;
                    break;
            }
        });
        return dataPoint;
    });

    return (
        <ResponsiveContainer height={height} className='w-full mt-3'>
            <LineChart data={chartData}>
                <CartesianGrid strokeDasharray="3 3" />
                <XAxis dataKey="name" />
                <YAxis domain={[0, Math.max(1000, Math.max(...chartData.map(d => d.Actual ?? 0)))]} />
                <Tooltip cursor={{ stroke: 'gray', strokeWidth: 2 }} />
                <Legend />
                <Line type="monotone" dataKey="Actual" stroke="#219ebc" activeDot={{ r: 6 }} strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Model" stroke="#023047" activeDot={{ r: 6 }} strokeWidth={2} dot={false} />
                <Line type="monotone" dataKey="Forecast" stroke="#ffb703" activeDot={{ r: 6 }} strokeWidth={2} dot={false} />
            </LineChart>
        </ResponsiveContainer>
    )
};

export default ReusableSupplyChart;
