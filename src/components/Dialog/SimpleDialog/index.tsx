import React from "react";
import ModalWrapper from "../../ModalWrapper";

interface IProps {
  visible?: boolean,
  title?: string | undefined,
  width?: number,
  children: React.ReactNode | React.ReactNode[];
  onCancel?: () => void;
}

const SimpleDialog = ({
  visible = false,
  title = '',
  width = 310,
  children,
  onCancel = () => null
}: IProps) => {
  return <ModalWrapper
    width={width}
    open={visible}
    onDelete={onCancel}
  >
    <h3>{title}</h3>
    {children}
  </ModalWrapper>
}

export default SimpleDialog