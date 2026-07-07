import React, { useEffect, useRef, useState } from 'react';
import { DatePicker } from 'antd';
import * as XLSX from 'xlsx';
import { saveAs } from 'file-saver';
import dayjs from 'dayjs';
import Scaffold from 'components/Scaffold';
import SubHeader from 'components/Subheader';
import useSop from 'lib/Hooks/useSop';
import ExporButton from "components/ExporButton";
import ProjectsReportTable from 'components/pages/sop/ProjectionTable';
import SOPsGraph from 'components/pages/sop/Graph';
import FiscalTable from 'components/pages/sop/FiscalTable';
import GlobalSidebar from "components/pages/demand/Sidebars/GlobalSidebar";
import { NavType } from 'lib/typings';

const SOPPage = () => {
    const {
        hasLoaded: _hasLoaded,
        nodeTitle: regionName,
        loading,
        currentYear,
        graphSop,
        fiscalData,
        actualsMonthsForProjection,
        forecastMonthsForProjection,
        projectionData,
        fetchSops: _fetchSops,
        onSelect,
        setSopData,
        resetFetchState,
    } = useSop();

    const mainWrapperRef = useRef<HTMLDivElement>(null);
    const [exporting, setExporting] = useState(false);

    const formatFiscalYearCell = (value: unknown) => {
        if (!value) return '';
        if (typeof value === 'string' || typeof value === 'number') return value;
        if (typeof value === 'object') {
            return Object.entries(value as Record<string, unknown>)
                .map(([key, val]) => `${key}: ${val ?? ''}`)
                .join('\n');
        }
        return '';
    };

    const buildFiscalSheet = () => {
        if (!fiscalData?.length) return null;

        const header = [
            'Field',
            'CFY Q1',
            'CFY Q2',
            'CFY Q3',
            'CFY Q4',
            `FY ${dayjs(currentYear).format('YYYY')}`,
            'NFY Q1',
            'NFY Q2',
            'NFY Q3',
            'NFY Q4',
            `FY ${dayjs(currentYear).add(1, 'year').format('YYYY')}`,
        ];

        const rows = fiscalData.map((row) => ([
            row?.field ?? '',
            row?.cfyQ1 ?? '',
            row?.cfyQ2 ?? '',
            row?.cfyQ3 ?? '',
            row?.cfyQ4 ?? '',
            row?.cfyFY ?? '',
            row?.nfyQ1 ?? '',
            row?.nfyQ2 ?? '',
            row?.nfyQ3 ?? '',
            row?.nfyQ4 ?? '',
            row?.nfyFY ?? '',
        ]));

        const sheetData = [
            ['Region', regionName || 'N/A'],
            ['Year', dayjs(currentYear).format('YYYY')],
            [],
            header,
            ...rows,
        ];

        return XLSX.utils.aoa_to_sheet(sheetData);
    };

    const buildProjectionSheet = () => {
        if (!projectionData?.length) return null;

        const currentMonthKey = dayjs(currentYear).format('YYYY-MMM');
        const header = [
            'Field',
            ...actualsMonthsForProjection.map((month) => dayjs(month, 'YYYY-MMM').format('MMM-YY')),
            dayjs(currentYear).format('MMM-YY'),
            ...forecastMonthsForProjection.map((month) => dayjs(month, 'YYYY-MMM').format('MMM-YY')),
            'FY Summary',
        ];

        const rows = projectionData.map((row) => ([
            row?.field ?? '',
            ...actualsMonthsForProjection.map((month) => row?.[month] ?? ''),
            row?.[currentMonthKey] ?? '',
            ...forecastMonthsForProjection.map((month) => row?.[month] ?? ''),
            formatFiscalYearCell(row?.fiscalYear),
        ]));

        const sheetData = [
            ['Region', regionName || 'N/A'],
            ['Year', dayjs(currentYear).format('YYYY')],
            [],
            header,
            ...rows,
        ];

        return XLSX.utils.aoa_to_sheet(sheetData);
    };

    const handleExport = () => {
        if (loading || exporting) return;

        setExporting(true);
        try {
            const wb = XLSX.utils.book_new();

            const fiscalSheet = buildFiscalSheet();
            const projectionSheet = buildProjectionSheet();

            if (fiscalSheet) {
                XLSX.utils.book_append_sheet(wb, fiscalSheet, 'Fiscal');
            }

            if (projectionSheet) {
                XLSX.utils.book_append_sheet(wb, projectionSheet, 'Projection');
            }

            if (!fiscalSheet && !projectionSheet) {
                return;
            }

            const payload = XLSX.write(wb, { bookType: 'xlsx', type: 'array' });
            saveAs(
                new Blob([payload], { type: 'application/octet-stream' }),
                `SOP-${regionName || 'Region'}-${dayjs(currentYear).format('YYYY')}.xlsx`,
            );
        } catch (error) {
            console.error('Error exporting SOP data:', error);
        } finally {
            setExporting(false);
        }
    };

    // Reset fetch state when component mounts to force data refresh on page visit
    useEffect(() => {
        resetFetchState();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []); // Only run once on mount

    return (
        <Scaffold 
            navType={NavType.DEMAND}
            onSelect={onSelect}
            sideBar={<GlobalSidebar onSelect={onSelect} />}
            subHeader={
                <SubHeader 
                    title="S&OP"
                    actionsClassName="flex flex-row items-center gap-1"
                    style={{ marginTop: 4 }}
                >
                    <DatePicker
                        picker="year"
                        size="small"
                        style={{ minWidth: '100px' }}
                        value={dayjs(currentYear)}
                        allowClear={false}
                        onChange={(_, year) => {
                            const currentMonth = dayjs().format('MM');
                            setSopData((state) => ({
                                ...state,
                                hasLoaded: false,
                                currentYear: `${year}-${currentMonth}`,
                            }));
                        }}
                    />
                    <ExporButton
                        loading={exporting}
                        disabled={loading || (!fiscalData?.length && !projectionData?.length)}
                        onExport={handleExport}
                    />
                </SubHeader>
            }
        >
            <div
                ref={mainWrapperRef}
                className="card border border-gray-300 shadow-sm dark:shadow-none rounded-md px-4 py-2 my-3 overflow-x-hidden"
            >
                <div className="overflow-x-auto">
                    <FiscalTable
                        data={fiscalData}
                        region={regionName as string}
                        currentYear={currentYear}
                        loading={loading}
                    />
                </div>
                <div className="my-5 p-2 border rounded-md">
                    <SOPsGraph
                        data={graphSop}
                        region={regionName as string}
                    />
                </div>
                <ProjectsReportTable
                    data={projectionData}
                    region={regionName as string}
                    loading={loading}
                    currentYear={currentYear}
                    previousMonths={actualsMonthsForProjection}
                    nextMonths={forecastMonthsForProjection}
                />
            </div>
        </Scaffold>
    );
};

export default SOPPage;