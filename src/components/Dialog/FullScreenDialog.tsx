import React from 'react';
import { Modal } from 'antd';

interface FullScreenDialogProps {
    open: boolean;
    onClose: () => void;
    title?: string;
    children: React.ReactNode;
    padding?: number | string;
    borderRadius?: number | string;
}

const FullScreenDialog = ({ open, onClose, title, children, padding = 24, borderRadius = 16 }: FullScreenDialogProps) => {
    return (
        <Modal
            open={open}
            onCancel={onClose}
            title={title}
            footer={null}
            className="fullscreen-dialog"
            centered
            // closeIcon={/* your custom icon or default */}
            width={{
                xs: '90%',
                sm: '80%',
                md: '70%',
                lg: '90%',
                xl: '90%',
                xxl: '90%',
            }}
            styles={
                {
                    body: {
                        height: 'calc(90vh - 100px)',
                        width: '100%',
                        paddingTop: typeof padding === 'number' ? padding - 10 : padding,
                        paddingRight: padding,
                        paddingBottom: padding,
                        borderRadius,
                        boxSizing: 'border-box',
                    }
                }
            }
        >
            {children}
        </Modal>
    );
};

export default FullScreenDialog; 