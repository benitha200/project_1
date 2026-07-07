import React, { useEffect, useState } from 'react';
import { Table, Tooltip } from 'antd';

import { useRecoilValue } from 'recoil';
import { HorizonRangeDataState } from 'lib/bloc/atoms';
import {
    bgColor,
    getDayWeekMonthBetweenDates,
    isObject,
    truncate
} from "lib/utils/helpers";
import { TAny } from "lib/typings";

interface Props {
    loading: boolean;
    data?: TAny[];
    granularity: string;
}

// Format date to compact display format
const formatDateToCompact = (dateString: string, granularity: string) => {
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
        minWidth: 190,
        className: 'bg-white dark:bg-gray-800 text-black dark:text-white',
    },
] as Array<Record<string, unknown>>;

const AnalyticsTable = ({ loading, data, granularity }: Props) => {
    const range = useRecoilValue(HorizonRangeDataState);
    const [tableColumns, setTableColumns] = useState(columns);

    // 65px in daily, 70px in weekly/monthly
    const getCellWidth = () => (granularity === 'd' ? 67 : 70);

    useEffect(() => {
        if (range.length) {
            const cellWidth = getCellWidth();
            const days = getDayWeekMonthBetweenDates(granularity, range)
            setTableColumns(columns.concat(
                days.map((day) => {
                    return {
                        title: formatDateToCompact(day, granularity),
                        dataIndex: day,
                        align: 'left',
                        className: 'analytics-date-column',
                        render: (value: any) => {
                            const isInf = (v: any) =>
                                v === Infinity || v === -Infinity ||
                                v === "Infinity" || v === "-Infinity" ||
                                v === "Inf" || v === "-Inf";

                            const formatNumber = (num: number) =>
                                Number.isFinite(num)
                                    ? (Number.isInteger(num) ? num.toString() : truncate(num).toFixed(2))
                                    : "Inf";

                            let displayValue: string;
                            if (value === undefined || value === null) displayValue = '';
                            else if (isInf(value)) displayValue = "Inf";
                            else if (typeof value === 'number') displayValue = formatNumber(value);
                            else if (typeof value === 'string' && value.trim().endsWith('%')) {
                                const num = Number(value.trim().slice(0, -1));
                                if (!isNaN(num)) displayValue = formatNumber(num) + '%';
                                else displayValue = value;
                            }
                            else if (typeof value === 'string' && !isNaN(Number(value))) displayValue = formatNumber(Number(value));
                            else if (isObject(value) && 'value' in value) {
                                const v = value.value;
                                if (v === undefined || v === null) displayValue = '';
                                else if (isInf(v)) displayValue = "Inf";
                                else if (typeof v === 'number') displayValue = formatNumber(v);
                                else if (typeof v === 'string' && v.trim().endsWith('%')) {
                                    const num = Number(v.trim().slice(0, -1));
                                    if (!isNaN(num)) displayValue = formatNumber(num) + '%';
                                    else displayValue = String(v);
                                }
                                else if (typeof v === 'string' && !isNaN(Number(v))) displayValue = formatNumber(Number(v));
                                else displayValue = String(v);
                            }
                            else if (value === 0) displayValue = '0';
                            else displayValue = String(value || '');

                            return (
                                <Tooltip title={displayValue} placement="top">
                                    <div className="analytics-cell-content" style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', width: '100%' }}>
                                        {displayValue}
                                    </div>
                                </Tooltip>
                            );
                        },
                        onHeaderCell: () => ({
                            style: {
                                width: `${cellWidth}px`,
                                minWidth: `${cellWidth}px`,
                                maxWidth: `${cellWidth}px`,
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
                            className: 'analytics-date-column-header',
                        }),
                        onCell: (record: TAny) => ({
                            style: {
                                backgroundColor: bgColor(record[day], record),
                                whiteSpace: 'nowrap',
                                width: `${cellWidth}px`,
                                minWidth: `${cellWidth}px`,
                                maxWidth: `${cellWidth}px`,
                                height: '35px',
                                padding: '4px',
                                textAlign: 'left !important',
                                borderRight: '1px solid var(--table-border-color)',
                                borderLeft: 'none',
                                boxSizing: 'border-box',
                            },
                        }),
                        width: cellWidth,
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
                .analytics-table table {
                    border-collapse: collapse !important;
                }
                .analytics-table .ant-table-thead > tr > th.analytics-date-column-header {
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
                }
                .analytics-table .ant-table-thead > tr > th.analytics-date-column-header::before {
                    display: none !important;
                }
                .analytics-table .ant-table-tbody > tr > td:not(:first-child) {
                    border-right: 1px solid var(--table-border-color) !important;
                    border-left: none !important;
                    box-sizing: border-box !important;
                }
                .analytics-table .ant-table-tbody > tr > td.analytics-date-column {
                    height: 35px !important;
                    padding: 4px !important;
                    overflow: hidden !important;
                }
                .analytics-table[data-granularity="d"] .ant-table-tbody > tr > td.analytics-date-column {
                    width: 65px !important;
                    min-width: 65px !important;
                    max-width: 65px !important;
                }
                .analytics-table[data-granularity="w"] .ant-table-tbody > tr > td.analytics-date-column,
                .analytics-table[data-granularity="m"] .ant-table-tbody > tr > td.analytics-date-column {
                    width: 70px !important;
                    min-width: 70px !important;
                    max-width: 70px !important;
                }
                .analytics-table .ant-table-tbody > tr > td.analytics-date-column .analytics-cell-content {
                    overflow: hidden !important;
                    text-overflow: ellipsis !important;
                    white-space: nowrap !important;
                    width: 100% !important;
                }
                .analytics-table[data-granularity="d"] .ant-table-thead > tr > th.analytics-date-column-header {
                    width: 65px !important;
                    min-width: 65px !important;
                    max-width: 65px !important;
                }
                .analytics-table[data-granularity="w"] .ant-table-thead > tr > th.analytics-date-column-header,
                .analytics-table[data-granularity="m"] .ant-table-thead > tr > th.analytics-date-column-header {
                    width: 70px !important;
                    min-width: 70px !important;
                    max-width: 70px !important;
                }
                .analytics-table .ant-table-tbody > tr > td:last-child {
                    border-right: none !important;
                }
                .analytics-table .ant-table-thead > tr > th.analytics-date-column-header:last-child {
                    border-right: none !important;
                }
                /* Ensure fixed DATE column has proper width */
                .analytics-table .ant-table-thead > tr > th.ant-table-cell-fix-left:first-child,
                .analytics-table .ant-table-tbody > tr > td.ant-table-cell-fix-left:first-child {
                    min-width: 190px !important;
                    width: 190px !important;
                }
            `}</style>
            <style>{`
                .analytics-table table {
                    border-collapse: collapse !important;
                }
                .analytics-table .ant-table-thead > tr > th.mps-date-column-header {
                    border-left: 1px solid var(--table-border-color) !important;
                    border-right: none !important;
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
                    text-align: left !important;
                }
                .analytics-table[data-granularity="d"] .ant-table-thead > tr > th.mps-date-column-header {
                    width: 50px !important;
                    min-width: 50px !important;
                    max-width: 50px !important;
                }
                .analytics-table[data-granularity="w"] .ant-table-thead > tr > th.mps-date-column-header,
                .analytics-table[data-granularity="m"] .ant-table-thead > tr > th.mps-date-column-header {
                    width: 60px !important;
                    min-width: 60px !important;
                    max-width: 60px !important;
                }
                .analytics-table .ant-table-thead > tr > th.mps-date-column-header::before {
                    display: none !important;
                }
                .analytics-table .ant-table-tbody > tr > td:not(:first-child) {
                    border-right: 1px solid var(--table-border-color) !important;
                    border-left: none !important;
                    box-sizing: border-box !important;
                }
                .analytics-table .ant-table-tbody > tr > td.mps-date-column {
                    height: 35px !important;
                    padding: 4px !important;
                    overflow: hidden !important;
                    box-sizing: border-box !important;
                }
                .analytics-table[data-granularity="d"] .ant-table-tbody > tr > td.mps-date-column {
                    width: 50px !important;
                    min-width: 50px !important;
                    max-width: 50px !important;
                }
                .analytics-table[data-granularity="w"] .ant-table-tbody > tr > td.mps-date-column,
                .analytics-table[data-granularity="m"] .ant-table-tbody > tr > td.mps-date-column {
                    width: 60px !important;
                    min-width: 60px !important;
                    max-width: 60px !important;
                }
                .analytics-table .ant-table-tbody > tr > td.mps-date-column .analytics-cell-content {
                    overflow: hidden !important;
                    text-overflow: ellipsis !important;
                    white-space: nowrap !important;
                    width: 100% !important;
                }
                .analytics-table .ant-table-tbody > tr > td:last-child {
                    border-right: none !important;
                }
                .analytics-table .ant-table-thead > tr > th.mps-date-column-header:last-child {
                    border-right: none !important;
                }
                /* Ensure fixed DATE column has proper width */
                .analytics-table .ant-table-thead > tr > th.ant-table-cell-fix-left:first-child,
                .analytics-table .ant-table-tbody > tr > td.ant-table-cell-fix-left:first-child {
                    min-width: 190px !important;
                    width: 190px !important;
                }
            `}</style>
            <Table
                className="demand-table"
                columns={tableColumns}
                dataSource={filteredData}
                pagination={false}
                // Enable vertical virtualization to render only visible rows,
                // while keeping horizontal scrolling based on content width.
                scroll={{ x: 'max-content' }}
                virtual
                tableLayout="auto"
                loading={isLoading}
                data-granularity={granularity}
            />
        </>
    );
};

export default AnalyticsTable;
