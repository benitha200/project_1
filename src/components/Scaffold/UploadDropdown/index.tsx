import { Progress, message } from "antd";
import type { MenuProps } from 'antd';
import React, { useState, useRef } from 'react';
import { useMutation } from '@tanstack/react-query';
import { HiOutlineUpload } from 'react-icons/hi';
import ENDPOINTS from 'lib/Services/endpoints';
import Api from 'lib/Services';

import DropdownArrow from 'components/drawables/DropdownArrow';
import Storage from 'lib/utils/helpers/Storage';
import { shouldUseStreaming } from 'lib/utils/helpers/streamingFileParser';
import ReusableDropdown from "components/Menu/Dropdown";
import { IFileStatus, TAny } from "../../../lib/typings";

import StreamingUpload from "./StreamingUpload";

const UploadDropdown = ({ showTitle = false }) => {
  const actualsInputRef = useRef<HTMLInputElement>(null);
  const forecastsInputRef = useRef<HTMLInputElement>(null);
  const budgetInputRef = useRef<HTMLInputElement>(null);

  const [fileStatus, setFileStatus] = useState<IFileStatus>({
    isUploading: false,
    percent: 0,
    status: 'normal',
  });
  const [chunkedUpload, setChunkedUpload] = useState<{
    isChunked: boolean;
    currentChunk: number;
    totalChunks: number;
    chunks: any[];
    chunkInfo: any;
  }>({
    isChunked: false,
    currentChunk: 0,
    totalChunks: 0,
    chunks: [],
    chunkInfo: null
  });
  const [streamingUpload, setStreamingUpload] = useState<{
    show: boolean;
    file: File | null;
    filename: string;
  }>({
    show: false,
    file: null,
    filename: ''
  });

  const ACCEPTED_FILE_TYPE = [
    'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    'text/csv',
    'application/csv',
    '.csv'
  ];

  const validateFile = (file: File) => {
    const isSupported =
      ACCEPTED_FILE_TYPE.includes(file.type as string) ||
      file.name.toLowerCase().endsWith('.csv');
    if (!isSupported) {
      message.error(
        `You can only upload Excel (.xlsx) or CSV (.csv) files!`
      );
      return false;
    }
    
    const fileSizeMB = (file.size as number) / 1024 / 1024;
    const isLt150M = fileSizeMB < 150; // Increased limit for streaming
    
    if (!isLt150M) {
      message.error('File must be smaller than 150MB!');
      return false;
    }
    
    // Inform user about processing method
    if (fileSizeMB > 5) {
      message.info(
        `Large file detected (${fileSizeMB.toFixed(1)}MB). Will use streaming processing for better performance.`
      );
    }
    
    return isSupported && isLt150M;
  };

  const handleFileSelect = (file: File, filename: string) => {
    if (!validateFile(file)) {
      return;
    }

    // Check if we should use streaming for this file
    if (shouldUseStreaming(file)) {
      // Use streaming upload for large files
      setStreamingUpload({
        show: true,
        file,
        filename
      });
      return;
    }

    // For smaller files, you could add regular upload logic here if needed
    message.info('File selected for upload. Streaming upload will be used for better performance.');
    setStreamingUpload({
      show: true,
      file,
      filename
    });
  };

  const uploadChunkMutation = useMutation({
    mutationFn: (v: { url: string; body: unknown; config?: TAny }) => Api.post(v.url, v.body, v.config),
  });

  const _uploadChunk = async (chunk: any[], chunkIndex: number, totalChunks: number, options: TAny) => {
    const { onSuccess, onError, onProgress, filename } = options;
    try {
      const config = {
        headers: { Authorization: `Bearer ${Storage.getAccessToken()}` },
        onUploadProgress: (event: TAny) => {
          const chunkProgress = Math.floor((event.loaded / event.total) * 100);
          const overallProgress = Math.floor(((chunkIndex - 1) * 100 + chunkProgress) / totalChunks);
          onProgress({ percent: overallProgress > 95 ? 95 : overallProgress });
        },
      };
      const res = await uploadChunkMutation.mutateAsync({
        url: `${ENDPOINTS.UPLOAD}${filename.toLowerCase()}/?type=actual`,
        body: chunk,
        config,
      });

      if (res.data) {
        // Update progress for this chunk
        const overallProgress = Math.floor((chunkIndex * 100) / totalChunks);
        onProgress({ percent: Math.min(overallProgress, 95) });
        
        // If this is the last chunk, complete the upload
        if (chunkIndex === totalChunks) {
          onProgress({ percent: 100 });
          onSuccess('Ok');
          setFileStatus((prev) => ({
            ...prev,
            isUploading: false,
          }));
          setChunkedUpload({
            isChunked: false,
            currentChunk: 0,
            totalChunks: 0,
            chunks: [],
            chunkInfo: null
          });
        } else {
          // Continue with next chunk
          setChunkedUpload(prev => ({
            ...prev,
            currentChunk: chunkIndex + 1
          }));
          
          // Upload next chunk after a small delay
          setTimeout(() => {
            _uploadChunk(chunkedUpload.chunks[chunkIndex], chunkIndex + 1, totalChunks, options);
          }, 500);
        }
        return;
      }
      
      if (res.error) {
        setFileStatus((prev) => ({
          ...prev,
          isUploading: false,
        }));
        onError(res);
      }
    } catch (error) {
      setFileStatus((prev) => ({
        ...prev,
        isUploading: false,
      }));
      console.error(`=== CATCH ERROR UPLOAD CHUNK ${chunkIndex} === ${error}`);
      onError(error);
    }
  };

  const items: MenuProps['items'] = [
    {
      key: 'upload',
      label: 'Upload',
      disabled: true,
    },
    {
      type: 'divider',
    },
    {
      key: 'actuals',
      label: (
        <div onClick={() => actualsInputRef.current?.click()}>
          Actuals
        </div>
      )
    },
    {
      type: 'divider'
    },
    {
      key: 'forecast',
      label: (
        <div onClick={() => forecastsInputRef.current?.click()}>
          Forecasts
        </div>
      )
    },
    {
      type: 'divider'
    },
    {
      key: 'budget',
      label: (
        <div onClick={() => budgetInputRef.current?.click()}>
          Budget
        </div>
      )
    }
  ]

  const getProgressText = () => {
    if (chunkedUpload.isChunked && chunkedUpload.currentChunk > 0) {
      return `Chunk ${chunkedUpload.currentChunk}/${chunkedUpload.totalChunks}`;
    }
    return '';
  };

  return (
    <>
      {/* Hidden file inputs */}
      <input
        ref={actualsInputRef}
        type="file"
        accept=".xlsx,.csv"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            handleFileSelect(file, 'actual');
          }
          // Reset the input so the same file can be selected again
          e.target.value = '';
        }}
      />
      <input
        ref={forecastsInputRef}
        type="file"
        accept=".xlsx,.csv"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            handleFileSelect(file, 'forecast');
          }
          // Reset the input so the same file can be selected again
          e.target.value = '';
        }}
      />
      <input
        ref={budgetInputRef}
        type="file"
        accept=".xlsx,.csv"
        style={{ display: 'none' }}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) {
            handleFileSelect(file, 'budget');
          }
          // Reset the input so the same file can be selected again
          e.target.value = '';
        }}
      />

      <ReusableDropdown key="upload" items={items} className="pointer p-2">
        <div key="upload" className="flex flex-row items-center align-center nowrap title hover:text-blue">
          {(!fileStatus.isUploading && (
            <HiOutlineUpload
              size={18}
              className="flex-shrink-0"
              style={{ marginRight: 4 }}
            />
          )) || (
              <div className="flex flex-col items-center">
                <Progress
                  type="circle"
                  percent={fileStatus.percent}
                  size={20}
                  status={fileStatus.status}
                  style={{ marginRight: 2 }}
                />
                {chunkedUpload.isChunked && (
                  <div className="text-xs text-gray-500 mt-1">
                    {getProgressText()}
                  </div>
                )}
              </div>
            )}
          <div className="ant-row ant-space-align-center ant-row-no-wrap ant-row-space-between w-full">
            {showTitle && <div className="px-1">Upload</div>}
            <DropdownArrow />
          </div>
        </div>
      </ReusableDropdown>

      {/* Streaming Upload Modal */}
      {streamingUpload.show && streamingUpload.file && (
        <StreamingUpload
          file={streamingUpload.file}
          filename={streamingUpload.filename}
          onSuccess={() => {
            setStreamingUpload({ show: false, file: null, filename: '' });
            // Don't show success message here - let StreamingUpload handle it
          }}
          onError={(error) => {
            setStreamingUpload({ show: false, file: null, filename: '' });
            message.error(`Upload failed: ${error.message}`);
          }}
          onCancel={() => {
            setStreamingUpload({ show: false, file: null, filename: '' });
          }}
          onProgress={(progress) => {
            setFileStatus(prev => ({
              ...prev,
              percent: progress.percent,
              status: progress.percent === 100 ? 'success' : 'active'
            }));
          }}
        />
      )}
    </>
  );
};

export default UploadDropdown;
