import React, { useState, useRef, useCallback } from 'react';
import { useMutation } from '@tanstack/react-query';
import { Progress, message, Button, Modal, Tag } from 'antd';
import { FileExcelOutlined, FileTextOutlined } from '@ant-design/icons';
import Storage from 'lib/utils/helpers/Storage';
import ENDPOINTS from 'lib/Services/endpoints';
import Api from 'lib/Services';
import { IPayloadResult, TAny } from "../../../lib/typings";
import { devLog } from 'lib/utils/helpers/logger';

interface StreamingUploadProps {
  file: File;
  filename: string;
  onSuccess: (result: string) => void;
  onError: (error: Error) => void;
  onCancel: () => void;
  onProgress?: (progress: { percent: number }) => void;
}

const StreamingUpload = ({
  file,
  filename,
  onSuccess,
  onError,
  onCancel,
  onProgress
}:StreamingUploadProps) => {
  const [processingProgress, setProcessingProgress] = useState(0);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [uploadedBytes, setUploadedBytes] = useState(0);
  const [currentPhase, setCurrentPhase] = useState<'processing' | 'uploading' | 'complete'>('processing');
  const [, setProcessingStatus] = useState('Initializing...');
  const [successCount, setSuccessCount] = useState(0);
  const [failedCount, setFailedCount] = useState(0);

  const abortControllerRef = useRef<AbortController | null>(null);
  const completedChunksRef = useRef<number>(0);

  const uploadMutation = useMutation({
    mutationFn: (v: { url: string; body: FormData | Blob; config?: TAny }) => Api.post(v.url, v.body, v.config),
  });

  // Function to create pure CSV chunks with header in each chunk
  const createCSVChunks = async (file: File, chunkSize: number = 5 * 1024 * 1024) => {
    // First, read the file to get the header
    const fileText = await file.text();
    const lines = fileText.split('\n');
    const header = lines[0]; // First line is the header
    
    // Remove header from the data lines
    const dataLines = lines.slice(1);
    
    const chunks: string[] = [];
    let currentChunk = header + '\n'; // Start each chunk with header
    let currentSize = header.length + 1; // Header size + newline
    
    for (const line of dataLines) {
      const lineSize = line.length + 1; // Line + newline
      
      // If adding this line would exceed chunk size, save current chunk and start new one
      if (currentSize + lineSize > chunkSize && currentChunk !== header + '\n') {
        chunks.push(currentChunk);
        currentChunk = header + '\n'; // Start new chunk with header
        currentSize = header.length + 1;
      }
      
      currentChunk += line + '\n';
      currentSize += lineSize;
    }
    
    // Add the last chunk if it has data
    if (currentChunk !== header + '\n') {
      chunks.push(currentChunk);
    }
    
    // Convert string chunks to Blobs
    const blobChunks: Blob[] = chunks.map(chunk => new Blob([chunk], { type: 'text/csv' }));
    
    return blobChunks;
  };

  // Define upload functions first to avoid hoisting issues
  const uploadChunks = async (chunks: any[][]) => {
    // Check if navigator is selected
    const navType = Storage.getNavType();
    const treeId = Storage.getSelectedTreeItemId(navType);
    devLog('🔍 [Excel Chunked Upload Debug] Tree ID:', treeId);
    devLog('🔍 [Excel Chunked Upload Debug] Filename:', filename);
    devLog('🔍 [Excel Chunked Upload Debug] Total chunks:', chunks.length);
    
    if (!treeId) {
      message.error('Please select a navigator in settings before uploading files');
      onError(new Error('No navigator selected'));
      return;
    }

    setCurrentPhase('uploading');
    setUploadProgress(0);
    setSuccessCount(0);
    setFailedCount(0);

    const totalChunks = chunks.length;
    let completedChunks = 0;

    for (let i = 0; i < chunks.length; i++) {
      try {
        const chunk = chunks[i];
        const chunkIndex = i + 1;

        setProcessingStatus(`Uploading chunk ${chunkIndex}/${totalChunks} (${chunk[0]?.data?.length || chunk.length} rows)...`);

        // Always compress the data array with compact format
        const compactData = chunk[0]?.data?.map(row => ({
          b: row.branch_values, // short for branch_values
          d: row.data?.map(d => [d.date, d.value]) // short for data, array format
        })) || chunk;

        // Create FormData with tree_id and file fields (server expects FormData)
        const formData = new FormData();
        formData.append('tree_id', treeId.toString());
        
        // Convert chunk data to JSON string and create a blob
        const chunkJson = JSON.stringify(compactData);
        const chunkBlob = new Blob([chunkJson], { type: 'application/json' });
        formData.append('file', chunkBlob, `chunk_${chunkIndex}.json`);
        
        devLog('🔍 [Excel Chunked Upload Debug] Chunk', chunkIndex, 'FormData contents:');
        devLog('🔍 [Excel Chunked Upload Debug] - tree_id:', treeId.toString());
        devLog('🔍 [Excel Chunked Upload Debug] - file size:', chunkJson.length);
        devLog('🔍 [Excel Chunked Upload Debug] - file type:', 'application/json');

        const config = {
          headers: { Authorization: `Bearer ${Storage.getAccessToken()}` },
          signal: abortControllerRef.current?.signal,
          onUploadProgress: (event: TAny) => {
            const chunkProgress = Math.floor((event.loaded / event.total) * 100);
            const overallProgress = Math.floor(((completedChunks * 100) + chunkProgress) / totalChunks);
            setUploadProgress(overallProgress);
          },
        };

        // Use UPLOAD_STREAMING endpoint (same as CSV)
        const uploadUrl = `${ENDPOINTS.UPLOAD_STREAMING}?type=${filename.toLowerCase()}`;
        devLog('🔍 [Excel Chunked Upload Debug] Upload URL:', uploadUrl);

        const response = await uploadMutation.mutateAsync({ url: uploadUrl, body: formData, config });
        
        devLog('🔍 [Excel Chunked Upload Debug] Chunk', chunkIndex, 'Response received:', {
          hasError: !!response.error,
          status: response.status,
          error: response.error,
          data: response.data
        });

        // Check if the response indicates success
        if (response.error || response.status >= 400) {
          const errorMessage = response.error ? 
            (typeof response.error === 'string' ? response.error : JSON.stringify(response.error)) : 
            `Upload failed with status: ${response.status}`;
          console.error('❌ [Excel Chunked Upload Debug] Chunk upload failed:', errorMessage);
          console.error('❌ [Excel Chunked Upload Debug] Full response:', response);
          setFailedCount(prev => prev + 1);
          // Stop the upload process on failure
          setProcessingStatus(`Upload failed: ${errorMessage}`);
          message.error(`Chunk ${chunkIndex} failed: ${errorMessage}`);
          return; // Exit the function to stop further uploads
        }

        // Only increment success count if the API call succeeds
        completedChunks++;
        setSuccessCount(completedChunks);
        const progress = Math.floor((completedChunks * 100) / totalChunks);
        setUploadProgress(progress);
        
        // Update main progress indicator
        if (onProgress) {
          onProgress({ percent: progress });
        }

      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          message.info('Upload cancelled');
          return;
        }
        console.error('❌ Chunk upload error:', error);
        setFailedCount(prev => prev + 1);
        // Don't increment completedChunks or successCount on failure
        throw error;
      }
    }

    setCurrentPhase('complete');
    setProcessingStatus('Upload complete!');
    message.success('File uploaded successfully!');
    onSuccess('Ok');
  };

  // Function to upload pure CSV chunks
  const uploadCSVChunks = async (file: File) => {
    // Check if navigator is selected
    const navType = Storage.getNavType();
    const treeId = Storage.getSelectedTreeItemId(navType);
    devLog('🔍 [CSV Upload Debug] Tree ID:', treeId);
    devLog('🔍 [CSV Upload Debug] Filename:', filename);
    devLog('🔍 [CSV Upload Debug] File size:', file.size);
    
    if (!treeId) {
      message.error('Please select a navigator in settings before uploading files');
      onError(new Error('No navigator selected'));
      return;
    }

    setCurrentPhase('uploading');
    setUploadProgress(0);
    setUploadedBytes(0);
    setSuccessCount(0);
    setFailedCount(0);

    // Create CSV chunks
    const csvChunks = await createCSVChunks(file);
    const totalChunks = csvChunks.length;
    completedChunksRef.current = 0; // Reset completed chunks counter
    let localFailedCount = 0; // Track failed chunks locally

    for (let i = 0; i < csvChunks.length; i++) {
      try {
        const chunk = csvChunks[i];
        const chunkIndex = i + 1;

        setProcessingStatus(`Uploading CSV chunk ${chunkIndex}/${totalChunks}...`);

        const config = {
          headers: { Authorization: `Bearer ${Storage.getAccessToken()}` },
          signal: abortControllerRef.current?.signal,
          onUploadProgress: (event: TAny) => {
            if (event.total && event.loaded) {
              // Calculate chunk progress (0-100% for current chunk)
              const chunkProgress = (event.loaded / event.total) * 100;
              
              // Calculate overall progress: completed chunks + current chunk progress
              // For 4 chunks: chunk 1 (0-100%) = 0-25%, chunk 2 (0-100%) = 25-50%, etc.
              // Use chunkIndex - 1 because we're currently uploading chunkIndex
              const completedChunksProgress = (chunkIndex - 1) * (100 / totalChunks);
              const currentChunkProgress = (chunkProgress / totalChunks);
              const overallProgress = Math.floor(completedChunksProgress + currentChunkProgress);
              
              // Calculate uploaded bytes for this chunk
              const chunkUploadedBytes = (event.loaded / event.total) * chunk.size;
              const totalUploadedBytes = ((chunkIndex - 1) * chunk.size) + chunkUploadedBytes;
              
              // Update progress and uploaded bytes
              setUploadProgress(overallProgress);
              setUploadedBytes(totalUploadedBytes);
              
              // Update main progress indicator
              if (onProgress) {
                onProgress({ percent: overallProgress });
              }
            }
          },
        };

        // Convert chunk to CSV string
        const csvString = await chunk.text();
        
        // Create FormData payload with proper file blob
        const formData = new FormData();
        formData.append('tree_id', treeId.toString());
        formData.append('file'   , new Blob([csvString], { type: 'text/csv' }), `chunk_${chunkIndex}.csv`);
        
        devLog('🔍 [CSV Upload Debug] Chunk', chunkIndex, 'FormData contents:');
        devLog('🔍 [CSV Upload Debug] - tree_id:', treeId.toString());
        devLog('🔍 [CSV Upload Debug] - file size:', csvString.length);
        devLog('🔍 [CSV Upload Debug] - file type:', 'text/csv');
        
        const uploadUrl = `${ENDPOINTS.UPLOAD_STREAMING}?type=${filename.toLowerCase()}`;
        devLog('🔍 [CSV Upload Debug] Upload URL:', uploadUrl);
        
        const response = await Api.post(
          uploadUrl,
          formData,
          config,
        );

        console.log('🔍 [CSV Upload Debug] Chunk', chunkIndex, 'Response received:', {
          hasError: !!response.error,
          status: response.status,
          error: response.error,
          data: response.data
        });

        // Check if the response indicates success
        if (response.error || response.status >= 400) {
          const errorMessage = response.error ? 
            (typeof response.error === 'string' ? response.error : JSON.stringify(response.error)) : 
            `Upload failed with status: ${response.status}`;
          console.error('❌ [CSV Upload Debug] CSV chunk upload failed:', errorMessage);
          console.error('❌ [CSV Upload Debug] Full response:', response);
          localFailedCount++;
          setFailedCount(prev => prev + 1);
          setProcessingStatus(`Chunk ${chunkIndex} failed, continuing with remaining chunks...`);
          message.warning(`CSV chunk ${chunkIndex} failed: ${errorMessage}`);
          // Continue with next chunk instead of stopping
          continue;
        }

        completedChunksRef.current++;
        setSuccessCount(completedChunksRef.current);
        
        // Don't update progress here - let the onUploadProgress callback handle it
        // The progress will naturally reach 100% for this chunk and then move to next chunk
        
        // Keep a small delay before starting next chunk
        await new Promise(resolve => setTimeout(resolve, 500));

      } catch (error) {
        if (error instanceof Error && error.name === 'AbortError') {
          message.info('Upload cancelled');
          return;
        }
        console.error('❌ CSV chunk upload error:', error);
        localFailedCount++;
        setFailedCount(prev => prev + 1);
        throw error;
      }
    }

    setCurrentPhase('complete');
    
    // Show final summary using local variables (not state variables)
    if (localFailedCount > 0) {
      const successRate = Math.round((completedChunksRef.current / totalChunks) * 100);
      setProcessingStatus(`Upload completed with ${completedChunksRef.current}/${totalChunks} chunks successful (${successRate}% success rate)`);
      message.warning(`Upload completed: ${completedChunksRef.current} successful, ${localFailedCount} failed chunks`);
    } else {
      setProcessingStatus('Upload complete! All chunks uploaded successfully.');
      message.success('File uploaded successfully!');
    }
    
    // Set final progress to 100%
    setUploadProgress(100);
    
    // Update main progress to 100%
    if (onProgress) {
      onProgress({ percent: 100 });
    }
    
    onSuccess('Ok');
  };

  const uploadPayload = async (payload: any[]) => {
    // Check if navigator is selected
    const navType = Storage.getNavType();
    const treeId = Storage.getSelectedTreeItemId(navType);
    devLog('🔍 [Excel Upload Debug] Tree ID:', treeId);
    devLog('🔍 [Excel Upload Debug] Filename:', filename);
    devLog('🔍 [Excel Upload Debug] Payload length:', payload.length);
    devLog('🔍 [Excel Upload Debug] Payload sample:', payload.slice(0, 2));
    
    if (!treeId) {
      message.error('Please select a navigator in settings before uploading files');
      onError(new Error('No navigator selected'));
      return;
    }

    setCurrentPhase('uploading');
    setUploadProgress(0);
    setSuccessCount(0);
    setFailedCount(0);

    try {
      setProcessingStatus('Uploading to server...');

      // Create FormData with tree_id and file fields (server expects FormData)
      const formData = new FormData();
      formData.append('tree_id', treeId.toString());
      
      // Convert payload to JSON string and create a blob
      const payloadJson = JSON.stringify(payload);
      const payloadBlob = new Blob([payloadJson], { type: 'application/json' });
      formData.append('file', payloadBlob, `${filename}.json`);
      
      devLog('🔍 [Excel Upload Debug] FormData contents:');
      devLog('🔍 [Excel Upload Debug] - tree_id:', treeId.toString());
      devLog('🔍 [Excel Upload Debug] - file size:', payloadJson.length);
      devLog('🔍 [Excel Upload Debug] - file type:', 'application/json');

      const config = {
        headers: { Authorization: `Bearer ${Storage.getAccessToken()}` },
        signal: abortControllerRef.current?.signal,
        onUploadProgress: (event: TAny) => {
          const percent = Math.floor((event.loaded / event.total) * 100);
          setUploadProgress(percent);
          
          // Update main progress indicator
          if (onProgress) {
            onProgress({ percent });
          }
        },
      };

      // Use UPLOAD_STREAMING endpoint (same as CSV)
      const uploadUrl = `${ENDPOINTS.UPLOAD_STREAMING}?type=${filename.toLowerCase()}`;
      devLog('🔍 [Excel Upload Debug] Upload URL:', uploadUrl);
      devLog('🔍 [Excel Upload Debug] Request config:', {
        headers: config.headers,
        hasSignal: !!config.signal
      });

      const response = await uploadMutation.mutateAsync({ url: uploadUrl, body: formData, config });
      
      devLog('🔍 [Excel Upload Debug] Response received:', {
        hasError: !!response.error,
        status: response.status,
        error: response.error,
        data: response.data
      });

      // Check if the response indicates success
      if (response.error || response.status >= 400) {
        const errorMessage = response.error ? 
          (typeof response.error === 'string' ? response.error : JSON.stringify(response.error)) : 
          `Upload failed with status: ${response.status}`;
        console.error('❌ [Excel Upload Debug] Upload failed:', errorMessage);
        console.error('❌ [Excel Upload Debug] Full response:', response);
        setFailedCount(1);
        setProcessingStatus(`Upload failed: ${errorMessage}`);
        message.error(`Upload failed: ${errorMessage}`);
        onError(new Error(errorMessage));
        return; // Exit the function
      }

      setCurrentPhase('complete');
      setProcessingStatus('Upload complete!');
      setSuccessCount(1);
      message.success('File uploaded successfully!');
      onSuccess('Ok');

    } catch (error) {
      if (error instanceof Error && error.name === 'AbortError') {
        message.info('Upload cancelled');
        return;
      }
      console.error('❌ Upload error:', error);
      setFailedCount(1);
      throw error;
    }
  };

  // Define processing functions
  const handleProcessingComplete = useCallback((result: IPayloadResult) => {
    setProcessingProgress(100);
    setProcessingStatus('Processing complete!');
    
    devLog('🔍 [File Processing Debug] Processing complete for:', file.name);
    devLog('🔍 [File Processing Debug] Result:', {
      isChunked: result.isChunked,
      hasChunks: result.isChunked ? !!result.chunks : false,
      hasData: !result.isChunked ? !!result.data : false,
      chunksLength: result.isChunked ? result.chunks?.length : undefined,
      dataLength: !result.isChunked ? result.data?.length : undefined
    });

    // For CSV files, use pure CSV upload (no JSON conversion)
    if (file.name.toLowerCase().endsWith('.csv')) {
      devLog('🔍 [File Processing Debug] Using CSV upload method');
      uploadCSVChunks(file);
      return;
    }

    // For Excel files, use the existing JSON approach
    devLog('🔍 [File Processing Debug] Using Excel upload method');
    if (result.isChunked && result.chunks) {
      devLog('🔍 [File Processing Debug] Uploading chunks directly');
      // Upload chunks directly
      uploadChunks(result.chunks);
    } else if (!result.isChunked && result.data) {
      devLog('🔍 [File Processing Debug] Uploading single payload directly');
      // Upload single payload directly
      uploadPayload(result.data);
    } else {
      console.error('❌ [File Processing Debug] No valid data to upload:', result);
      onError(new Error('No valid data to upload'));
    }
  }, [file.name]);

  const handleProcessingError = (error: string) => {
    setProcessingStatus('Processing failed');
    message.error(`File processing failed: ${error}`);
    onError(new Error(error));
  };

  // Fallback synchronous processing
  const processFileSynchronously = async () => {
    try {
      // For CSV files, skip JSON processing and go directly to upload
      if (file.name.toLowerCase().endsWith('.csv')) {
        setProcessingStatus('Preparing CSV chunks for upload...');
        setProcessingProgress(100);
        uploadCSVChunks(file);
        return;
      }
      
      setProcessingStatus('Processing file (synchronous mode)...');

      // Import the streaming parser dynamically
      const { getStreamingPayload, shouldUseStreaming } = await import('lib/utils/helpers/streamingFileParser');
      const { getPayload } = await import('lib/utils/helpers/excelFileParser');

      let result: IPayloadResult;

      if (shouldUseStreaming(file)) {
        result = await getStreamingPayload(file, file.name, filename, {
          chunkSize: 1024 * 1024, // 1MB chunks for reading
          maxRowsPerChunk: 1000,
          uploadChunkSize: 5 * 1024 * 1024, // 5MB chunks for upload
          onProgress: (progress) => {
            setProcessingProgress(progress);
          }
        });
      } else {
        result = await getPayload(file, file.name, filename);
      }

      handleProcessingComplete(result);

    } catch (error) {
      const errorMessage = error instanceof Error ? error.message : String(error);
      console.error('❌ Synchronous processing error:', errorMessage);
      handleProcessingError(errorMessage);
    }
  };

  const handleCancel = () => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
    }
    onCancel();
  };

  // Start processing when component mounts
  React.useEffect(() => {
    abortControllerRef.current = new AbortController();
    // Use synchronous processing for all files to avoid Turbopack issues
    processFileSynchronously();

    return () => {
      if (abortControllerRef.current) {
        abortControllerRef.current.abort();
      }
    };
  }, [file.name, filename]);

  const getFileIcon = () => {
    if (file.name.endsWith('.csv')) {
      return <FileTextOutlined style={{ fontSize: 24, color: '#1890ff' }} />;
    }
    return <FileExcelOutlined style={{ fontSize: 24, color: '#52c41a' }} />;
  };

  const getModalTitle = () => {
    if (currentPhase === 'processing') {
      return `Processing ${file.name}`;
    } else if (currentPhase === 'uploading') {
      return `Uploading ${file.name}`;
    }
    return `Complete ${file.name}`;
  };

  return (
    <Modal
      title={
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {getFileIcon()}
          <span>{getModalTitle()}</span>
        </div>
      }
      open={true}
      onCancel={handleCancel}
      footer={[
        <Button key="cancel" onClick={handleCancel}>
          Cancel
        </Button>
      ]}
      width={500}
      closable={true}
      maskClosable={false}
    >
      <div style={{ marginBottom: 16 }}>
        <div style={{ marginBottom: 8, fontSize: 14, fontWeight: 500 }}>
          {currentPhase === 'processing' ? 'Processing...' : 
           currentPhase === 'uploading' ? 'Uploading' : 
           currentPhase === 'complete' ? 'Upload Complete' : 'Uploading...'}
        </div>
        <div style={{ marginBottom: 16, fontSize: 12, color: '#666' }}>
          {(uploadedBytes / 1024 / 1024).toFixed(1)}MB / {(file.size / 1024 / 1024).toFixed(1)}MB
        </div>
        
        <Progress
          percent={currentPhase === 'processing' ? processingProgress : uploadProgress}
          status={currentPhase === 'complete' ? 'success' : 'active'}
          strokeColor={currentPhase === 'processing' ? '#1890ff' : '#52c41a'}
        />
      </div>

      {/* Status Info - Only show during upload */}
      {currentPhase === 'uploading' && (
        <div style={{ marginTop: 16 }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
            <div style={{ display: 'flex', gap: 16 }}>
              {successCount > 0 && (
                <Tag color="success">
                  Success: {successCount}
                </Tag>
              )}
              {failedCount > 0 && (
                <Tag color="error">
                  Failed: {failedCount}
                </Tag>
              )}
            </div>
          </div>
        </div>
      )}
    </Modal>
  );
};

export default StreamingUpload;