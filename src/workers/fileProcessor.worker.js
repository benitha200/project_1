// Simple Web Worker for file processing
// This worker handles large file processing to prevent UI freezing

// Worker context
const ctx = self;

// Simple CSV parser for streaming
function parseCSVChunk(text) {
  const lines = text.split('\n');
  const rows = [];

  for (const line of lines) {
    if (line.trim()) {
      // Simple CSV parsing - split by comma, handle quoted values
      const row = [];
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

// Helper function to safely convert values to numbers
function safeNumberConversion(value) {
  if (typeof value === 'number') {
    return Math.trunc(value);
  }
  if (typeof value === 'string') {
    const cleanedValue = value.trim().replace(/[,\s]/g, '');
    const num = parseFloat(cleanedValue);
    return isNaN(num) ? 0 : Math.trunc(num);
  }
  return 0;
}

// Process a chunk of rows
function processRowChunk(rows, dateColumnsStart, datesRow) {
  return rows.map((row, _index) => {
    const data = row
      .slice(dateColumnsStart)
      .map((value, colIndex) => ({
        date: datesRow[colIndex],
        value: safeNumberConversion(value),
      }))
      .filter(d => d.date);

    return {
      branch_values: {}, // Simplified for demo
      item: String(row[0] || 'N/A'),
      data: data,
    };
  });
}

// Process CSV file in chunks
async function processCSVFile(file, config) {
  const chunkSize = config.chunkSize || 1024 * 1024; // 1MB chunks
  const maxRowsPerChunk = config.maxRowsPerChunk || 1000;
  
  let buffer = '';
  let headerProcessed = false;
  let headerRow = [];
  let itemColIndex = -1;
  let dateColumnsStart = 0;
  let datesRow = [];
  let processedRows = 0;
  let totalRows = 0;
  const chunks = [];
  let chunkIndex = 0;

  // Estimate total rows
  const sampleSize = Math.min(file.size, 1024 * 1024);
  const sample = await file.slice(0, sampleSize).text();
  const lines = sample.split('\n').length;
  totalRows = Math.ceil((file.size / sampleSize) * lines);

  let offset = 0;

  while (offset < file.size) {
    const end = Math.min(offset + chunkSize, file.size);
    const chunk = file.slice(offset, end);
    const text = await chunk.text();

    // Add to buffer and process complete lines
    buffer += text;
    const lines = buffer.split('\n');
    
    // Keep the last line in buffer (might be incomplete)
    buffer = lines.pop() || '';

    // Process complete lines
    const completeLines = lines.join('\n');
    if (completeLines) {
      const rows = parseCSVChunk(completeLines);
      
      if (!headerProcessed) {
        // Find header row
        const startIndex = rows.findIndex(row => {
          return row.some(cell => String(cell).toLowerCase() === "item");
        });

        if (startIndex === -1) {
          throw new Error("Could not find 'Item' column in the file");
        }

        headerRow = rows[startIndex];
        itemColIndex = headerRow.findIndex(cell => String(cell).toLowerCase() === "item");
        dateColumnsStart = itemColIndex + 1;
        datesRow = headerRow.slice(dateColumnsStart).map(String);

        // Remove header rows from processing
        rows.splice(0, startIndex + 1);
        headerProcessed = true;
      }

      // Process rows in smaller chunks
      for (let i = 0; i < rows.length; i += maxRowsPerChunk) {
        const rowChunk = rows.slice(i, i + maxRowsPerChunk);
        const processedChunk = processRowChunk(rowChunk, dateColumnsStart, datesRow);
        
        if (processedChunk.length > 0) {
          chunks.push(processedChunk);
          chunkIndex++;
          
          processedRows += rowChunk.length;
          
          // Update progress
          if (config.onProgress) {
            const progress = Math.min((processedRows / totalRows) * 100, 95);
            ctx.postMessage({
              type: 'PROGRESS_UPDATE',
              payload: { progress }
            });
          }
          
          if (config.onChunkProcessed) {
            ctx.postMessage({
              type: 'CHUNK_PROCESSED',
              payload: { chunkIndex, totalChunks: Math.ceil(totalRows / maxRowsPerChunk) }
            });
          }
        }
      }
    }

    offset = end;
  }

  // Process any remaining data in buffer
  if (buffer.trim()) {
    const rows = parseCSVChunk(buffer);
    if (rows.length > 0) {
      const processedChunk = processRowChunk(rows, dateColumnsStart, datesRow);
      if (processedChunk.length > 0) {
        chunks.push(processedChunk);
      }
    }
  }

  // Combine all chunks
  const allData = chunks.flat();

  return {
    isChunked: false,
    data: allData
  };
}

// Handle messages from main thread
ctx.addEventListener('message', async (event) => {
  const { type, payload } = event.data;

  try {
    switch (type) {
      case 'PROCESS_FILE':
        const { file, name, fileType } = payload;
        
        // For now, we'll handle CSV files in the worker
        // Excel files will fall back to main thread processing
        if (file.name.endsWith('.csv')) {
          const result = await processCSVFile(file, {
            chunkSize: 1024 * 1024,
            maxRowsPerChunk: 1000,
            onProgress: (progress) => {
              ctx.postMessage({
                type: 'PROGRESS_UPDATE',
                payload: { progress }
              });
            },
            onChunkProcessed: (chunkIndex, totalChunks) => {
              ctx.postMessage({
                type: 'CHUNK_PROCESSED',
                payload: { chunkIndex, totalChunks }
              });
            }
          });
          
          ctx.postMessage({
            type: 'PROCESSING_COMPLETE',
            payload: { result }
          });
        } else {
          // For Excel files, signal to use main thread processing
          ctx.postMessage({
            type: 'USE_MAIN_THREAD',
            payload: { file, name, fileType }
          });
        }
        break;

      case 'CANCEL_PROCESSING':
        ctx.postMessage({
          type: 'PROCESSING_CANCELLED'
        });
        break;

      default:
        throw new Error(`Unknown message type: ${type}`);
    }
  } catch (error) {
    ctx.postMessage({
      type: 'PROCESSING_ERROR',
      payload: { error: error.message }
    });
  }
});
