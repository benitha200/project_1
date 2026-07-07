import moment from "moment";
import { IPayloadResult } from "lib/typings";
import { DAILY_DATE_FORMAT } from "./constants";
import Storage from "./Storage";
import { ValidationError, generateDateValueMap, getGranularity } from "./index";

// Configuration for streaming
const CHUNK_SIZE = 1024 * 1024; // 1MB chunks for reading
const MAX_ROWS_PER_CHUNK = 1000; // Process 1000 rows at a time
const MAX_FILE_SIZE_FOR_MEMORY = 5 * 1024 * 1024; // 5MB - start chunking for files larger than 5MB
const UPLOAD_CHUNK_SIZE = 5 * 1024 * 1024; // 5MB chunks for upload

interface StreamingConfig {
  chunkSize: number;
  maxRowsPerChunk: number;
  uploadChunkSize?: number; // Size of each upload chunk in bytes
  onProgress?: (progress: number) => void;
  onChunkProcessed?: (chunkIndex: number, totalChunks: number) => void;
}

// Helper function to safely convert values to numbers
const safeNumberConversion = (value: unknown): number => {
  if (typeof value === 'number') {
    return Math.trunc(value);
  }
  if (typeof value === 'string') {
    const cleanedValue = value.trim().replace(/[,\s]/g, '');
    const num = parseFloat(cleanedValue);
    return isNaN(num) ? 0 : Math.trunc(num);
  }
  return 0;
};

// Helper function to convert Excel serial numbers to dates
const excelNumberToDate = (value: unknown) => {
  const isDate = value instanceof Date && !Number.isNaN(value);
  if (isDate) {
    return moment(value).format(DAILY_DATE_FORMAT);
  }
  if (typeof value === 'number') {
    return moment(new Date(Date.UTC(0, 0, value - 1))).format(DAILY_DATE_FORMAT);
  }
  return value;
};

// Helper function to get tree branches name
const getTreeBranchesName = (row: any[], headerRow: string[], dateColumnsStart: number, isForecast = false) => {
  const branches = {};
  const start = isForecast ? 1 : 0;
  
  // Only process columns up to dateColumnsStart (exclude date columns)
  for (let i = 0; i < dateColumnsStart; i += 1) {
    const headerCell = String(headerRow[i]);
    if (headerCell.toLowerCase() !== 'item' && headerCell.toLowerCase() !== 'description') {
      branches[headerCell] = String(row[i + start] ?? 'N/A');
    }
  }

  // Add Description if it exists (before item)
  const descriptionColIndex = headerRow.findIndex(cell => String(cell).toLowerCase() === 'description');
  if (descriptionColIndex !== -1 && descriptionColIndex < dateColumnsStart) {
    branches['Description'] = String(row[descriptionColIndex + start] ?? 'N/A');
  }

  // Add item to branch_values
  const itemColIndex = headerRow.findIndex(cell => String(cell).toLowerCase() === 'item');
  if (itemColIndex !== -1 && itemColIndex < dateColumnsStart) {
    branches['item'] = String(row[itemColIndex + start] ?? 'N/A');
  }

  return { branches };
};

// CSV Streaming Parser
class CSVStreamingParser {
  private buffer = '';
  private rows: string[][] = [];
  private headerRow: string[] = [];
  private itemColIndex = -1;
  private dateColumnsStart = 0;
  private datesRow: string[] = [];
  private keys: string[] = [];
  private isForecast = false;
  private processedRows = 0;
  private totalRows = 0;

  constructor(
    private file: File,
    private config: StreamingConfig,
    private type: string
  ) {
    this.keys = Array.from(Storage.getSelectedTreeItemBranches());
    this.isForecast = type === 'forecast';
  }

  private async estimateTotalRows(): Promise<number> {
    const sampleSize = Math.min(this.file.size, 1024 * 1024); // 1MB sample
    const sample = await this.file.slice(0, sampleSize).text();
    const lines = sample.split('\n').length;
    return Math.ceil((this.file.size / sampleSize) * lines);
  }

  private parseCSVChunk(text: string): string[][] {
    const lines = text.split('\n');
    const rows: string[][] = [];

    for (const line of lines) {
      if (line.trim()) {
        // Simple CSV parsing - split by comma, handle quoted values
        const row: string[] = [];
        let current = '';
        let inQuotes = false;
        
        for (let i = 0; i < line.length; i++) {
          const char = line[i];
          if (char === '"') {
            inQuotes = !inQuotes;
          } else if (char === ',' && !inQuotes) {
            row.push(current.trim());
            current = '';
          } else {
            current += char;
          }
        }
        row.push(current.trim());
        rows.push(row);
      }
    }

    return rows;
  }

  private async processHeader(rows: string[][]): Promise<boolean> {
    const startIndex = rows.findIndex((row: string[]) => {
      return row.some(cell => String(cell).toLowerCase() === "item");
    });

    if (startIndex === -1) {
      throw new ValidationError("Could not find 'Item' column in the file");
    }

    this.headerRow = rows[startIndex];
    this.itemColIndex = this.headerRow.findIndex(cell => String(cell).toLowerCase() === "item");
    
    // Find Description column if it exists
    const descriptionColIndex = this.headerRow.findIndex(cell => 
      String(cell).toLowerCase() === "description"
    );
    
    // Find where date columns start (after item and description)
    let dateStartIndex = this.itemColIndex + 1;
    if (descriptionColIndex !== -1 && descriptionColIndex > this.itemColIndex) {
      dateStartIndex = descriptionColIndex + 1;
    }
    
    this.dateColumnsStart = dateStartIndex;
    this.datesRow = this.headerRow.slice(this.dateColumnsStart).map(String);

    // Remove header rows from processing
    rows.splice(0, startIndex + 1);
    return true;
  }

  private processRowChunk(rows: string[][]): any[] {
    return rows.map((row, index) => {
      let data: { date: string, value: number }[] = [];
      const dataWeekMonth: { date: string, value: number }[] = [];

      switch (Storage.getGranularity()) {
        case "d":
          data = row
            .slice(this.dateColumnsStart)
            .map((value, colIndex) => ({
              date: this.datesRow[colIndex] as string,
              value: safeNumberConversion(value),
            }))
            .filter((d) => d.date);
          break;
        case "w":
        case "m":
          row
            .slice(this.dateColumnsStart)
            .forEach((value, colIndex) => {
              const d = generateDateValueMap({
                date: this.datesRow[colIndex] as string,
                value: safeNumberConversion(value),
              });
              dataWeekMonth.push(...(d as { date: string, value: number }[]));
            });
          break;
        default:
          data = row
            .slice(this.dateColumnsStart)
            .map((value, colIndex) => ({
              date: this.datesRow[colIndex] as string,
              value: safeNumberConversion(value),
            }))
            .filter((d) => d.date);
      }

      if (this.isForecast) {
        const madeOn = row[0];
        if (!madeOn || !moment(madeOn, DAILY_DATE_FORMAT, true).isValid()) {
          throw new ValidationError(`The 'Forecast ${getGranularity()}' is required and must be a valid date in YYYY-MM-DD format on row ${this.processedRows + index + 1}`);
        }

        const { branches } = getTreeBranchesName(row, this.headerRow, this.dateColumnsStart, true);
        return {
          made_on: moment(madeOn, DAILY_DATE_FORMAT).format(DAILY_DATE_FORMAT),
          branch_values: branches,
          data: getGranularity() === 'date' ? data : dataWeekMonth,
        };
      }

      const { branches } = getTreeBranchesName(row, this.headerRow, this.dateColumnsStart);
      return {
        branch_values: branches,
        data: getGranularity() === 'date' ? data : dataWeekMonth,
      };
    });
  }

  async parse(): Promise<IPayloadResult> {
    this.totalRows = await this.estimateTotalRows();
    const allProcessedData: any[] = [];
    let offset = 0;
    let headerProcessed = false;

    while (offset < this.file.size) {
      const end = Math.min(offset + this.config.chunkSize, this.file.size);
      const chunk = this.file.slice(offset, end);
      const text = await chunk.text();

      // Add to buffer and process complete lines
      this.buffer += text;
      const lines = this.buffer.split('\n');
      
      // Keep the last line in buffer (might be incomplete)
      this.buffer = lines.pop() || '';

      // Process complete lines
      const completeLines = lines.join('\n');
      if (completeLines) {
        const rows = this.parseCSVChunk(completeLines);
        
        if (!headerProcessed) {
          await this.processHeader(rows);
          headerProcessed = true;
        }

        // Process rows in smaller chunks to avoid memory issues
        for (let i = 0; i < rows.length; i += this.config.maxRowsPerChunk) {
          const rowChunk = rows.slice(i, i + this.config.maxRowsPerChunk);
          const processedChunk = this.processRowChunk(rowChunk);
          
          if (processedChunk.length > 0) {
            allProcessedData.push(...processedChunk);
            this.processedRows += rowChunk.length;
            
            // Update progress
            if (this.config.onProgress) {
              const progress = Math.min((this.processedRows / this.totalRows) * 100, 95);
              this.config.onProgress(progress);
            }
          }
        }
      }

      offset = end;
    }

    // Process any remaining data in buffer
    if (this.buffer.trim()) {
      const rows = this.parseCSVChunk(this.buffer);
      if (rows.length > 0) {
        const processedChunk = this.processRowChunk(rows);
        if (processedChunk.length > 0) {
          allProcessedData.push(...processedChunk);
        }
      }
    }

    // Create upload chunks with headers
    const uploadChunks = this.createUploadChunks(allProcessedData);

    if (uploadChunks.length > 1) {
      //@ts-ignore
      return {
        isChunked: true,
        chunks: uploadChunks
      };
    } else {
      return {
        isChunked: false,
        data: uploadChunks[0] || []
      };
    }
  }

  private createUploadChunks(allData: any[]): any[][] {
    const uploadChunkSize = this.config.uploadChunkSize || UPLOAD_CHUNK_SIZE;
    const chunks: any[][] = [];
    let currentChunk: any[] = [];
    let currentChunkSize = 0;

    // Add header information to each chunk
    const headerInfo = {
      granularity: Storage.getGranularity(),
      treeBranches: Array.from(Storage.getSelectedTreeItemBranches()),
      isForecast: this.isForecast,
      dateFormat: DAILY_DATE_FORMAT
    };

    for (const row of allData) {
      const rowSize = JSON.stringify(row).length;
      
      // If adding this row would exceed chunk size, start a new chunk
      if (currentChunkSize + rowSize > uploadChunkSize && currentChunk.length > 0) {
        // Add header to current chunk
        const chunkWithHeader = {
          header: headerInfo,
          data: currentChunk
        };
        chunks.push([chunkWithHeader]);
        
        // Start new chunk
        currentChunk = [row];
        currentChunkSize = rowSize;
      } else {
        // Add to current chunk
        currentChunk.push(row);
        currentChunkSize += rowSize;
      }
    }

    // Add the last chunk if it has data
    if (currentChunk.length > 0) {
      const chunkWithHeader = {
        header: headerInfo,
        data: currentChunk
      };
      chunks.push([chunkWithHeader]);
    }

    return chunks;
  }
}

// Excel Streaming Parser (using XLSX library with streaming)
class ExcelStreamingParser {
  private keys: string[] = [];
  private isForecast = false;

  constructor(
    private file: File,
    private config: StreamingConfig,
    private type: string
  ) {
    this.keys = Array.from(Storage.getSelectedTreeItemBranches());
    this.isForecast = type === 'forecast';
  }

  async parse(): Promise<IPayloadResult> {
    // For Excel files, we'll use a different approach since XLSX doesn't support true streaming
    // We'll use the existing readXlsxFile but with better memory management
    const { default: readXlsxFile } = await import('read-excel-file');
    
    return new Promise((resolve, reject) => {
      readXlsxFile(this.file, {
        sheet: 1
      }).then((rows: any[]) => {
        try {
          // Update progress periodically
          if (this.config.onProgress) {
            const progress = Math.min((rows.length / 10000) * 100, 95); // Estimate 10k rows
            this.config.onProgress(progress);
          }
          
          const result = this.processExcelRows(rows);
          resolve(result);
        } catch (error) {
          reject(error);
        }
      }).catch(reject);
    });
  }

  private processExcelRows(rows: any[]): IPayloadResult {
    const startIndex = rows.findIndex((row: any[]) => {
      return row.some(cell => String(cell).toLowerCase() === "item");
    });

    if (startIndex === -1) {
      throw new ValidationError("Could not find 'Item' column in the file");
    }

    const headerRow = rows[startIndex];
    const itemColIndex = headerRow.findIndex(cell => String(cell).toLowerCase() === "item");
    const dateColumnsStart = itemColIndex + 1;
    const datesRow = headerRow.slice(dateColumnsStart).map(excelNumberToDate);

    // Remove header rows
    rows.splice(0, startIndex + 1);

    const allProcessedData = rows.map((row, index) => {
      let data: { date: string, value: number }[] = [];
      const dataWeekMonth: { date: string, value: number }[] = [];

      switch (Storage.getGranularity()) {
        case "d":
          data = row
            .slice(dateColumnsStart)
            .map((value, colIndex) => ({
              date: datesRow[colIndex] as string,
              value: safeNumberConversion(value),
            }))
            .filter((d) => d.date);
          break;
        case "w":
        case "m":
          row
            .slice(dateColumnsStart)
            .forEach((value, colIndex) => {
              const d = generateDateValueMap({
                date: datesRow[colIndex] as string,
                value: safeNumberConversion(value),
              });
              dataWeekMonth.push(...(d as { date: string, value: number }[]));
            });
          break;
        default:
          data = row
            .slice(dateColumnsStart)
            .map((value, colIndex) => ({
              date: datesRow[colIndex] as string,
              value: safeNumberConversion(value),
            }))
            .filter((d) => d.date);
      }

      if (this.isForecast) {
        const madeOn = row[0];
        if (!madeOn || !moment(madeOn, DAILY_DATE_FORMAT, true).isValid()) {
          throw new ValidationError(`The 'Forecast ${getGranularity()}' is required and must be a valid date in YYYY-MM-DD format on row ${index + 1}`);
        }

        const { branches } = getTreeBranchesName(row, headerRow, dateColumnsStart, true);
        return {
          made_on: moment(madeOn, DAILY_DATE_FORMAT).format(DAILY_DATE_FORMAT),
          branch_values: branches,
          data: getGranularity() === 'date' ? data : dataWeekMonth,
        };
      }

      const { branches } = getTreeBranchesName(row, headerRow, dateColumnsStart);
      return {
        branch_values: branches,
        data: getGranularity() === 'date' ? data : dataWeekMonth,
      };
    });

    // Create upload chunks with headers
    const uploadChunks = this.createUploadChunks(allProcessedData);

    if (uploadChunks.length > 1) {
      //@ts-ignore
      return {
        isChunked: true,
        chunks: uploadChunks
      };
    } else {
      return {
        isChunked: false,
        data: uploadChunks[0] || []
      };
    }
  }

  private createUploadChunks(allData: any[]): any[][] {
    const uploadChunkSize = this.config.uploadChunkSize || UPLOAD_CHUNK_SIZE;
    const chunks: any[][] = [];
    let currentChunk: any[] = [];
    let currentChunkSize = 0;

    // Add header information to each chunk
    const headerInfo = {
      granularity: Storage.getGranularity(),
      treeBranches: Array.from(Storage.getSelectedTreeItemBranches()),
      isForecast: this.isForecast,
      dateFormat: DAILY_DATE_FORMAT
    };

    for (const row of allData) {
      const rowSize = JSON.stringify(row).length;
      
      // If adding this row would exceed chunk size, start a new chunk
      if (currentChunkSize + rowSize > uploadChunkSize && currentChunk.length > 0) {
        // Add header to current chunk
        const chunkWithHeader = {
          header: headerInfo,
          data: currentChunk
        };
        chunks.push([chunkWithHeader]);
        
        // Start new chunk
        currentChunk = [row];
        currentChunkSize = rowSize;
      } else {
        // Add to current chunk
        currentChunk.push(row);
        currentChunkSize += rowSize;
      }
    }

    // Add the last chunk if it has data
    if (currentChunk.length > 0) {
      const chunkWithHeader = {
        header: headerInfo,
        data: currentChunk
      };
      chunks.push([chunkWithHeader]);
    }

    return chunks;
  }
}

// Main streaming parser function
export const getStreamingPayload = async (
  file: File, 
  name: string, 
  type: string,
  config: StreamingConfig = {
    chunkSize: CHUNK_SIZE,
    maxRowsPerChunk: MAX_ROWS_PER_CHUNK,
    uploadChunkSize: UPLOAD_CHUNK_SIZE
  }
): Promise<IPayloadResult> => {
  try {
    // Choose parser based on file type
    if (file.name.endsWith('.csv')) {
      const parser = new CSVStreamingParser(file, config, type);
      return await parser.parse();
    } else {
      const parser = new ExcelStreamingParser(file, config, type);
      return await parser.parse();
    }
  } catch (error) {
    console.error('Streaming parser error:', error);
    throw error;
  }
};

// Utility function to check if file should use streaming
export const shouldUseStreaming = (file: File): boolean => {
  return file.size > MAX_FILE_SIZE_FOR_MEMORY;
};
