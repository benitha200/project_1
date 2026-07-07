import { LoadingOutlined } from '@ant-design/icons';
import { Empty, Spin } from 'antd';
import type { ReactNode } from 'react';

type EmptyStateProps = {
    title?: ReactNode;
    description?: ReactNode;
    className?: string;
    /**
     * A custom node that replaces the default layout (title + description).
     * If provided, `title` and `description` are ignored.
     */
    content?: ReactNode;
    isLoading?: boolean;
    loadingIndicator?: ReactNode;
};

const EmptyState = ({
    title,
    description,
    className,
    content,
    isLoading = false,
    loadingIndicator: _loadingIndicator,
}: EmptyStateProps) => {
    const containerClassName = ['supply-empty-container', className].filter(Boolean).join(' ');

    if (isLoading) {
        return (
            <div className="supply-empty-container">
                <Spin
                    indicator={<LoadingOutlined spin />}
                    size="large"
                    style={{
                        width: 100,
                        height: 100,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        fontSize: 48,
                    }}
                />
                <div className="text-gray-600 dark:text-gray-300 text-center">
                    {title && <div className="mb-1 text-lg font-bold">{title}</div>}
                    {description && <div className="text-sm py-1">{description}</div>}
                </div>
            </div>
        );
    }

    const emptyDescription = content ?? (
        <div className="text-gray-600 dark:text-gray-300">
            {title && <div className="mb-1 text-lg font-bold">{title}</div>}
            {description && <div className="text-sm py-1">{description}</div>}
        </div>
    );

    return (
        <div className={containerClassName}>
            <Empty description={emptyDescription} />
        </div>
    );
};

export default EmptyState;

