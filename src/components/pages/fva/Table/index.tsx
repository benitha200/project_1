import React, { useEffect, useState } from 'react';
import { Table } from 'antd';
import { useRecoilValue } from 'recoil';
import {
    bgColor,
    getDayWeekMonthBetweenDates,
    isObject,
    truncate
} from 'lib/utils/helpers';
import { TAny } from "lib/typings";
import { HorizonRangeDataState } from 'lib/bloc/atoms';
import Storage from 'lib/utils/helpers/Storage';

interface Props {
    loading: boolean;
    data?: TAny[];
    granularity: string;
}

// Format date to compact display format (same as analytics table)
const formatDateToCompact = (dateString: string) => {
    const granularity = Storage.getGranularity();
    switch (granularity) {
        case 'd': // Daily: YYYY-MMM-DD -> YY.MMM.DD
            const date = new Date(dateString);
            const year = date.getFullYear().toString().slice(-2);
            const month = date.toLocaleDateString('en-US', { month: 'short' });
            const day = date.getDate().toString().padStart(2, '0');
            return `${year}.${month}.${day}`;
        case 'w': // Weekly: MMM-DD->MMM-DD -> MMM.DD->MMM.DD
            const weekParts = dateString.split('->');
            if (weekParts.length === 2) {
                const startParts = weekParts[0].split('-');
                const endParts = weekParts[1].split('-');
                return `${startParts[0]}.${startParts[1]}->${endParts[0]}.${endParts[1]}`;
            }
            return dateString;
        case 'm': // Monthly: YYYY-MMM -> YY.MMM
            const monthlyParts = dateString.split('-');
            const monthlyYear = monthlyParts[0].slice(-2);
            return `${monthlyYear}.${monthlyParts[1]}`;
        default:
            return dateString;
    }
};

const columns = [
    {
        title: 'Date',
        dataIndex: 'analyticTitle',
        render: (text: string, record: TAny) => {
            if (!text) return <div style={{ height: '20px' }} />;
            return record.key?.includes('forecastHistory') ? (
                <div className={`m-0 ${record?.className || ''}`}>{text}</div>
            ) : (
                <p className={`m-0 ${record?.className || ''}`} style={{ fontWeight: record.key?.includes('highlight') ? 'bold' : '' }}>
                    {text}
                </p>
            );
        },
        fixed: 'left',
        width: 190,
        className: 'bg-white dark:bg-gray-800 text-black dark:text-white',
    },
] as Array<Record<string, unknown>>;

const FvaTable = ({ loading, data, granularity }: Props) => {
    const range = useRecoilValue(HorizonRangeDataState);
    const [tableColumns, setTableColumns] = useState(columns);

    useEffect(() => {
        if (range.length) {
            const days = getDayWeekMonthBetweenDates(granularity!, range)
            setTableColumns(columns.concat(
                days.map((day) => {
                    return {
                        title: formatDateToCompact(day),
                        dataIndex: day,
                        align: 'left',
                        className: 'fva-date-column',
                        render: (value: any) => {
                            const isInf = (v: any) =>
                                v === Infinity || v === -Infinity ||
                                v === "Infinity" || v === "-Infinity" ||
                                v === "Inf" || v === "-Inf";

                            const formatNumber = (num: number) =>
                                Number.isFinite(num)
                                    ? (Number.isInteger(num) ? num.toString() : truncate(num).toFixed(2))
                                    : "Inf";

                            if (isInf(value)) return "Inf";
                            if (typeof value === 'number') return formatNumber(value);

                            // Handle percent strings
                            if (typeof value === 'string' && value.trim().endsWith('%')) {
                                const num = Number(value.trim().slice(0, -1));
                                if (!isNaN(num)) return formatNumber(num) + '%';
                            }

                            if (typeof value === 'string' && !isNaN(Number(value))) return formatNumber(Number(value));
                            if (isObject(value) && 'value' in value) {
                                const v = value.value;
                                if (isInf(v)) return "Inf";
                                if (typeof v === 'number') return formatNumber(v);
                                if (typeof v === 'string' && v.trim().endsWith('%')) {
                                    const num = Number(v.trim().slice(0, -1));
                                    if (!isNaN(num)) return formatNumber(num) + '%';
                                }
                                if (typeof v === 'string' && !isNaN(Number(v))) return formatNumber(Number(v));
                                return v;
                            }
                            if (value === 0) return '0';
                            return value;
                        },
                        onHeaderCell: () => ({
                            style: { 
                                width: '1%', 
                                whiteSpace: 'nowrap', 
                                padding: '2px', 
                                textAlign: 'left !important',
                                borderLeft: 'none',
                                borderRight: '1px solid var(--table-border-color)',
                                borderTop: '1px solid var(--table-border-color)',
                                borderBottom: '1px solid var(--table-border-color)',
                                writingMode: 'vertical-rl',
                                textOrientation: 'mixed',
                                transform: 'rotate(180deg)',
                                height: 'auto',
                                verticalAlign: 'bottom',
                                boxSizing: 'border-box',
                            },
                            className: 'fva-date-column-header',
                        }),
                        onCell: (record: TAny) => {
                            return { style: { backgroundColor: bgColor(record[day], record), whiteSpace: 'nowrap', width: '1%', padding: '6px 8px', textAlign: 'left !important', borderRight: '1px solid var(--table-border-color)', borderLeft: 'none', boxSizing: 'border-box' } };
                        },
                        width: 1,
                    };
                }),
            ),);
        }
    }, [range, granularity]);

    // Filter out empty rows (rows with key 'empty' or no analyticTitle)
    const filteredData = data?.filter((record: TAny) => {
        return record.key !== 'empty' && record.analyticTitle;
    }) || [];

    // Keep loading state if loading is true OR if data is not yet available (undefined)
    // This prevents showing "nothing to show" between loading completion and data arrival
    // Only show empty state if data is explicitly an empty array (not undefined)
    const isLoading = loading || data === undefined;

    return (
        <>
            <style>{`
                .analytics-table.fva-table table {
                    border-collapse: collapse !important;
                }
                .analytics-table.fva-table .ant-table-thead > tr > th.fva-date-column-header {
                    border-left: none !important;
                    border-right: 1px solid var(--table-border-color) !important;
                    border-top: 1px solid var(--table-border-color) !important;
                    border-bottom: 1px solid var(--table-border-color) !important;
                    writing-mode: vertical-rl !important;
                    text-orientation: mixed !important;
                    transform: rotate(180deg) !important;
                    white-space: nowrap !important;
                    height: auto !important;
                    vertical-align: bottom !important;
                    padding: 2px !important;
                    box-sizing: border-box !important;
                    z-index: 1 !important;
                }
                .analytics-table.fva-table .ant-table-thead > tr > th.fva-date-column-header::before {
                    display: none !important;
                }
                .analytics-table.fva-table .ant-table-tbody > tr > td:not(:first-child) {
                    border-right: 1px solid var(--table-border-color) !important;
                    border-left: none !important;
                    box-sizing: border-box !important;
                    z-index: 1 !important;
                }
                .analytics-table.fva-table .ant-table-tbody > tr > td:last-child {
                    border-right: none !important;
                }
                .analytics-table.fva-table .ant-table-thead > tr > th.fva-date-column-header:last-child {
                    border-right: none !important;
                }
                /* Ensure fixed left column stays on top when scrolling */
                .analytics-table.fva-table .ant-table-thead > tr > th.ant-table-cell-fix-left,
                .analytics-table.fva-table .ant-table-tbody > tr > td.ant-table-cell-fix-left {
                    z-index: 200 !important;
                    background-color: var(--table-header-bg) !important;
                    box-shadow: 6px 0 8px -6px rgba(0,0,0,0.15);
                }
                /* Add right border to fixed DATE column to separate from date columns */
                .analytics-table.fva-table .ant-table-thead > tr > th.ant-table-cell-fix-left:first-child,
                .analytics-table.fva-table .ant-table-tbody > tr > td.ant-table-cell-fix-left:first-child {
                    border-right: 1px solid var(--table-border-color) !important;
                }
                /* Add borders to fixed left column body cells */
                .analytics-table.fva-table .ant-table-tbody > tr > td.ant-table-cell-fix-left {
                    border-bottom: 1px solid var(--table-border-color) !important;
                }
            `}</style>
            <Table
                className="analytics-table fva-table"
                columns={tableColumns}
                dataSource={filteredData}
                pagination={false}
                // Enable vertical virtualization to render only visible rows,
                // while keeping horizontal scrolling based on content width.
                scroll={{ x: 'max-content' }}
                virtual
                tableLayout="auto"
                loading={isLoading}
            />
        </>
    );
};

export default FvaTable; 