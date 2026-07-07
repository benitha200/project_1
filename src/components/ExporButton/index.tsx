import React from 'react';
import { Button } from 'antd';
import { HiOutlineDownload } from 'react-icons/hi';

type Props = {
  disabled?: boolean;
  loading?: boolean;
  onExport?: (() => void) | null;
};

const ExporButton = ({
  disabled = false,
  loading = false,
  onExport = null,
}: Props) => {
  return (
    <Button
      disabled={disabled}
      loading={loading}
      color="primary"
      size="small"
      variant="outlined"
      onClick={() => onExport?.()}
      icon={<HiOutlineDownload />}
    >
      <span>Export</span>
    </Button>
  );
};

export default ExporButton;
