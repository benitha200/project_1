import moment from "moment";
import readXlsxFile, { Row } from "read-excel-file";
import readCsvFile from 'papaparse';
import { TAny, IPayloadResult, IChunkedPayloadResult, IRegularPayloadResult } from "lib/typings";
import { ValidationError, generateDateValueMap, getGranularity } from "./index";

import { DAILY_DATE_FORMAT } from "./constants";
import Storage from "./Storage";

const excelNumberToDate = (value: unknown) => {
  const isDate = value instanceof Date && !Number.isNaN(value);
  if (isDate) {
    return moment(value).format(DAILY_DATE_FORMAT);
  }
  if (typeof value === 'number') {
    return moment(new Date(Date.UTC(0, 0, value - 1))).format(
      DAILY_DATE_FORMAT,
    );
  }
  return value;
};

// Helper function to safely convert values to numbers
const safeNumberConversion = (value: unknown): number => {
  if (typeof value === 'number') {
    return Math.trunc(value);
  }
  if (typeof value === 'string') {
    // Remove any whitespace and common formatting
    const cleanedValue = value.trim().replace(/[,\s]/g, '');
    const num = parseFloat(cleanedValue);
    return isNaN(num) ? 0 : Math.trunc(num);
  }
  return 0;
};

const getTreeBranchesName = (row: Row, keys: string[], isForecast = false) => {
  const branches = {}
  const start = isForecast ? 1 : 0

  const branchValues = keys.filter(item => item.toLowerCase() !== 'item');

  for (let i = 0; i < branchValues.length; i += 1) {
    branches[keys[i]] = String(row[i + start] ?? 'N/A');
  }

  return { branches }
}

export const payloadExcel = (obj: TAny, key: string, date: string) => obj?.[key]?.[date]?.value ?? obj?.[key]?.[date] ?? "-";

export const transformData = (groupedData: TAny[]) => {
  return groupedData.reduce((acc, item) => {
    if (item.analyticTitle) {
      acc[item.analyticTitle] = Object.fromEntries(
        Object.entries(item).filter(([key]) => key !== "key" && key !== "analyticTitle" && key !== "className")
      );
    }
    return acc;
  }, {} as Record<string, Record<string, TAny>>);
};

// Helper function to check if a date is within a date range (reserved for future use)
const _isDateInRange = (date: string, startDate: string, endDate: string): boolean => {
  const momentDate = moment(date, DAILY_DATE_FORMAT);
  const start = moment(startDate, DAILY_DATE_FORMAT);
  const end = moment(endDate, DAILY_DATE_FORMAT);
  return momentDate.isBetween(start, end, 'day', '[]'); // inclusive
};

// Helper function to create chunks of dates
const createDateChunks = (dates: string[], chunkSizeMonths: number = 2): string[][] => {
  if (dates.length === 0) return [];
  
  const sortedDates = [...dates].sort();
  const firstDate = moment(sortedDates[0], DAILY_DATE_FORMAT);
  const lastDate = moment(sortedDates[sortedDates.length - 1], DAILY_DATE_FORMAT);
  
  // Calculate total months difference
  const totalMonths = lastDate.diff(firstDate, 'months') + 1;
  
  // If less than 5 months, return as single chunk
  if (totalMonths <= 5) {
    return [dates];
  }
  
  const chunks: string[][] = [];
  let currentChunk: string[] = [];
  let currentStartDate = firstDate.clone();
  
  dates.forEach(date => {
    const momentDate = moment(date, DAILY_DATE_FORMAT);
    const monthsDiff = momentDate.diff(currentStartDate, 'months');
    
    if (monthsDiff >= chunkSizeMonths) {
      if (currentChunk.length > 0) {
        chunks.push(currentChunk);
        currentChunk = [];
      }
      currentStartDate = momentDate.clone().startOf('month');
    }
    
    currentChunk.push(date);
  });
  
  // Add the last chunk if it has data
  if (currentChunk.length > 0) {
    chunks.push(currentChunk);
  }
  
  return chunks;
};

// Helper function to filter data by date range (reserved for future use)
const _filterDataByDateRange = (data: { date: string, value: number }[], dateRange: string[]): { date: string, value: number }[] => {
  const dateSet = new Set(dateRange);
  return data.filter(item => dateSet.has(item.date));
};

// Helper function to create chunked payload
const createChunkedPayload = (
  rows: any[],
  datesRow: string[],
  keys: string[],
  isForecast: boolean,
  dateColumnsStart: number,
  name: string,
  chunkSizeMonths: number = 2
): { payloads: any[], chunks: string[][] } => {
  const dateChunks = createDateChunks(datesRow, chunkSizeMonths);
  
  const payloads = dateChunks.map((dateChunk, chunkIndex) => {
    return rows.map((row, index) => {
      let data: { date: string, value: number }[] = [];
      const dataWeekMonth: { date: string, value: number }[] = [];

      // Create date-to-value mapping for the current row
      const dateValueMap = new Map<string, number>();
      row.slice(dateColumnsStart).forEach((value: any, colIndex: number) => {
        const date = datesRow[colIndex];
        if (date) {
          dateValueMap.set(date, safeNumberConversion(value));
        }
      });

      // Filter data based on current chunk dates
      const chunkData = dateChunk.map(date => ({
        date,
        value: dateValueMap.get(date) || 0
      }));

      switch (Storage.getGranularity()) {
        case "d":
          data = chunkData.filter((d) => d.date);
          break;
        case "w":
        case "m":
          chunkData.forEach(({ date, value }) => {
            const d = generateDateValueMap({ date, value });
            // @ts-ignore
            dataWeekMonth.push(...(d as { date: string, value: number }[]));
          });
          break;
        default:
          data = chunkData.filter((d) => d.date);
      }

      if (isForecast) {
        const madeOn = row[0];
        if (!madeOn || !moment(madeOn, DAILY_DATE_FORMAT, true).isValid()) {
          throw new ValidationError(`The 'Forecast ${getGranularity()}' is required and must be a valid date in YYYY-MM-DD format on row ${index + 1}`);
        }

        const { branches } = getTreeBranchesName(rows[index], keys, true);
        return {
          made_on: moment(madeOn, DAILY_DATE_FORMAT).format(DAILY_DATE_FORMAT),
          branch_values: branches,
          item: String(row[keys.length] ?? 'N/A'),
          data: getGranularity() === 'date' ? data : dataWeekMonth,
          file_name: `${name}_chunk_${chunkIndex + 1}`,
          chunk_info: {
            chunk_index: chunkIndex + 1,
            total_chunks: dateChunks.length,
            date_range: {
              start: dateChunk[0],
              end: dateChunk[dateChunk.length - 1]
            }
          }
        };
      }

      const { branches } = getTreeBranchesName(rows[index], keys);
      return {
        branch_values: branches,
        item: String(row[keys.length - 1] ?? 'N/A'),
        data: getGranularity() === 'date' ? data : dataWeekMonth,
        file_name: `${name}_chunk_${chunkIndex + 1}`,
        chunk_info: {
          chunk_index: chunkIndex + 1,
          total_chunks: dateChunks.length,
          date_range: {
            start: dateChunk[0],
            end: dateChunk[dateChunk.length - 1]
          }
        }
      };
    });
  });

  return { payloads, chunks: dateChunks };
};

export const getPayload = async (file: File, name: string, type: string): Promise<IPayloadResult> => {
  try {
    let rows;
    if (file.name.endsWith('.csv')) {
      // Parse CSV with better configuration for numeric values
      const text = await file.text();

      const parsed = readCsvFile.parse(text, {
        skipEmptyLines: true,
        dynamicTyping: false, // Always parse as string
      });

      rows = parsed.data;
    } else {
      // Parse Excel
      rows = await readXlsxFile(file);
    }

    const startIndex = rows.findIndex((row: Array<TAny>) => {
      return row.some(cell => String(cell).toLowerCase() === "item");
    });

    const headerRow = rows[startIndex];
    const itemColIndex = headerRow.findIndex(cell => String(cell).toLowerCase() === "item");

    const branches = Storage.getSelectedTreeItemBranches()
    const keys: string[] = Array.from(branches)

    const isForecast = type === 'forecast';
    const dateColumnsStart = itemColIndex + 1;

    let datesRow;
    if (file.name.endsWith('.csv')) {
      // Use header as-is for CSV, but force to string
      datesRow = headerRow.slice(dateColumnsStart).map(String);
    } else {
      // Convert Excel serial numbers to dates
      datesRow = headerRow.slice(dateColumnsStart).map(excelNumberToDate);
    }
    rows.splice(0, startIndex + 1);

    // Check if chunking is needed
    const sortedDates = [...datesRow].sort();
    const firstDate = moment(sortedDates[0], DAILY_DATE_FORMAT);
    const lastDate = moment(sortedDates[sortedDates.length - 1], DAILY_DATE_FORMAT);
    const totalMonths = lastDate.diff(firstDate, 'months') + 1;

    // If more than 12 months, use chunking
    if (totalMonths > 12) {
      const { payloads, chunks } = createChunkedPayload(
        rows, 
        datesRow, 
        keys, 
        isForecast, 
        dateColumnsStart, 
        name, 
        2 // 2 months per chunk
      );
      
      const chunkedResult: IChunkedPayloadResult = {
        isChunked: true,
        chunks: payloads,
        chunkInfo: {
          totalChunks: chunks.length,
          dateRanges: chunks.map(chunk => ({
            start: chunk[0],
            end: chunk[chunk.length - 1]
          }))
        }
      };
      return chunkedResult;
    }

    // Original logic for files with 12 months or less
    type IProps = { date: string, value: number }

    const result = rows.map((row, index) => {
      let data
      const dataWeekMonth: IProps[] = []

      switch (Storage.getGranularity()) {
        case "d":
          data = row
            .slice(dateColumnsStart)
            .map((value, index) => {
              return {
                date: datesRow[index] as string,
                value: safeNumberConversion(value),
              };
            })
            .filter((d) => d.date);
          break;
        case "w":
        case "m":
          row
            .slice(dateColumnsStart)
            // eslint-disable-next-line array-callback-return
            .map((value, index) => {
              const d = generateDateValueMap({
                date: datesRow[index] as string,
                value: safeNumberConversion(value),
              })
              // @ts-ignore
              dataWeekMonth.push(...(d as IProps[]))
            })
            // @ts-ignore
            .filter((d) => d?.date);
          break;
        default:
          data = row
            .slice(dateColumnsStart)
            .map((value, index) => {
              return {
                date: datesRow[index] as string,
                value: safeNumberConversion(value),
              };
            })
            .filter((d) => d.date);
      }

      if (isForecast) {
        const madeOn = row[0]
        if (!madeOn || !moment(madeOn, DAILY_DATE_FORMAT, true).isValid()) {
          throw new ValidationError(`The 'Forecast ${getGranularity()}' is required and must be a valid date in YYYY-MM-DD format on row ${index + 1}`)
        }

        const { branches } = getTreeBranchesName(rows[index], keys, true)
        return {
          made_on: moment(madeOn, DAILY_DATE_FORMAT).format(DAILY_DATE_FORMAT),
          branch_values: branches,
          item: String(row[keys.length] ?? 'N/A'),
          data: getGranularity() === 'date' ? data : dataWeekMonth,
          file_name: name,
        }
      }

      const { branches } = getTreeBranchesName(rows[index], keys)
      return {
        branch_values: branches,
        item: String(row[keys.length - 1] ?? 'N/A'),
        data: getGranularity() === 'date' ? data : dataWeekMonth,
        file_name: name,
      }
    });

    const regularResult: IRegularPayloadResult = {
      isChunked: false,
      data: result
    };
    return regularResult;
  } catch (error) {
    console.error(error)
    return Promise.reject(error)
  }
}