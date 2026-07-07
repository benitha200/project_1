import { Modal } from 'antd';
import React from 'react';
import { RiCloseCircleFill } from 'react-icons/ri';


interface IModalWrapper {
  title?: React.ReactNode;
  open?: boolean;
  centered?: boolean;
  closable?: boolean;
  destroyOnHidden?: boolean;
  onDelete?: (e: React.MouseEvent<HTMLElement, MouseEvent>) => void;
  footer?: React.ReactNode;
  className?: string;
  width?: number;
  height?: number;
  children: React.ReactNode | React.ReactNode[];
  style?: React.CSSProperties;
}

const ModalWrapper = ({
  title = null,
  open = false,
  centered = true,
  onDelete: onCancel = () => null,
  footer = null,
  className = '',
  closable = true,
  destroyOnHidden = false,
  children,
  width = 310,
  height = undefined,
  style: customStyle = {},
}: IModalWrapper) => {
  const style = {
    '--modal-width': width ? `${width}px` : undefined,
    '--modal-height': height ? `${height}px` : undefined,
    ...customStyle,
  } as React.CSSProperties;

  return (
    <Modal
      title={title}
      open={open}
      centered={centered}
      onCancel={onCancel}
      footer={footer}
      className={`modal-wrapper ${className}`}
      closeIcon={<RiCloseCircleFill size="24px" />}
      closable={closable}
      style={style}
      destroyOnHidden={destroyOnHidden}
    >
      {children}
    </Modal>
  );
};

export default ModalWrapper;
