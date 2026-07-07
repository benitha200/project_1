import { useState } from "react";
import { useRecoilValue } from "recoil";
import { saveAs } from 'file-saver';
import * as XLSX from 'xlsx';
import { Button } from "antd";
import { FaFileExcel } from "react-icons/fa6";
import {
    HorizonRangeDataState,
    HorizonRangeState,
    LagSelectionState} from "lib/bloc/atoms";
import { payloadExcel, transformData } from "lib/utils/helpers/excelFileParser";
import Storage from "lib/utils/helpers/Storage";
import { NavType, RowType } from "lib/typings";
import FvaTable from "../Table";

type Props = {
    loading: boolean,
    granularity: string,
    data: RowType[] | undefined;
};

const ForecastFva = ({ loading, granularity, data }: Props) => {
    const horizonRange = useRecoilValue(HorizonRangeDataState);
    const [exporting, setExporting] = useState(false)
    const lagSelection = useRecoilValue(LagSelectionState)
    const horizon = useRecoilValue(HorizonRangeState);

    const onFvaExport = () => {
        if (!data) return;

        try {
            setExporting(true)

            const refinedData = transformData(data);

            const wsData = horizon.map((date) => ({
                Date: date,
                Actual: payloadExcel(refinedData, "Actual", date),
                Stat: payloadExcel(refinedData, "Stat", date),
                Planner: payloadExcel(refinedData, "Planner", date),
                Sales: payloadExcel(refinedData, "Sales", date),
                'Stat MAPE': payloadExcel(refinedData, "Stat MAPE", date),
                'Planner MAPE': payloadExcel(refinedData, "Planner MAPE", date),
                'Sales MAPE': payloadExcel(refinedData, "Sales MAPE", date),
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

    return (
        <div className="card shadow-sm dark:shadow-none rounded-md p-5 my-5">
            <div className="px-2 flex flex-row items-end justify-end">
                <Button
                    color="primary"
                    variant="outlined"
                    onClick={() => onFvaExport()}
                    loading={exporting}
                    icon={<FaFileExcel />}
                >
                    {exporting ? 'Exporting ...' : 'Export Excel'}
                </Button>
            </div>
            <div className="py-2">
                <FvaTable
                    granularity={granularity}
                    data={data}
                    loading={loading}
                />
            </div>
        </div>
    );
};

export default ForecastFva; 