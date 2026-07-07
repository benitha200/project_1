import React from 'react';
import { Modal, Button } from 'antd';
import { HiOutlineLogout } from 'react-icons/hi';
import { ExclamationCircleOutlined } from '@ant-design/icons';

interface LogoutConfirmationProps {
  visible: boolean;
  onCancel: () => void;
  onConfirm: () => void;
  loading: boolean;
  error?: string;
}

const LogoutConfirmation: React.FC<LogoutConfirmationProps> = ({
  visible,
  onCancel,
  onConfirm,
  loading,
  error
}) => {
  return (
    <Modal
      title={null}
      open={visible}
      onCancel={onCancel}
      footer={null}
      width={420}
      centered
      maskClosable={!loading}
      closable={!loading}
      className="logout-confirmation-modal"
      styles={{
        content: {
          borderRadius: '16px',
          padding: 0,
        },
        body: {
          padding: '32px',
        },
      }}
    >
      <div className="flex flex-col">
        {/* Title */}
        <h3 className="text-xl font-semibold text-gray-900 dark:text-gray-100 text-center mb-3">
          Confirm Logout
        </h3>

        {/* Message */}
        <p className="text-gray-600 dark:text-gray-400 text-center mb-6 leading-relaxed">
          Are you sure you want to logout? You will be redirected to the login page.
        </p>

        {/* Error Message */}
        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-lg p-4 mb-6">
            <p className="text-red-700 dark:text-red-400 text-sm flex items-center">
              <ExclamationCircleOutlined className="mr-2" />
              {error}
            </p>
          </div>
        )}

        {/* Action Buttons */}
        <div className="flex items-center gap-3 mt-2">
          <Button
            key="cancel"
            onClick={onCancel}
            disabled={loading}
            className="flex-1 h-11 rounded-lg font-medium border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 hover:border-gray-400 dark:hover:border-gray-500"
          >
            Cancel
          </Button>
          <Button
            key="logout"
            type="primary"
            danger
            icon={<HiOutlineLogout className="text-lg" />}
            onClick={onConfirm}
            loading={loading}
            className="flex-1 h-11 rounded-lg font-medium shadow-sm hover:shadow-md transition-shadow"
          >
            {loading ? 'Logging out...' : 'Logout'}
          </Button>
        </div>
      </div>
    </Modal>
  );
};

export default LogoutConfirmation;
