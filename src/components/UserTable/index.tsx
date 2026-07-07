import React, { useEffect, useMemo, useState } from 'react';
import {
    Input,
    Avatar,
    Button,
    Popconfirm,
    Space,
    Table,
} from 'antd';
import { IUserTableData } from 'lib/typings';

const { Search } = Input;
type Props = {
    data: IUserTableData[];
    loading: boolean;
    performing?: boolean;
    onEdit?: (record: IUserTableData) => void;
    onDelete?: (record: IUserTableData) => void;
};

const UserTable = ({
    data,
    loading,
    performing,
    onEdit,
    onDelete,
}: Props) => {
    const [dataSource, setDataSource] = useState(data);

    const columns = useMemo(
        () => [
            {
                title: 'NAME',
                dataIndex: 'info',
                onHeaderCell: () => ({ className: 'bg-transparent' }),
                render: (details, record) => {
                    if (details && Object.keys(details).length) {
                        return (
                            <div
                                role="button"
                                tabIndex={0}
                                onKeyDown={() => null}
                                className="flex flex-row items-center"
                                onClick={() => onEdit?.(record)}
                            >
                                <Avatar
                                    src={details.avatarUrl}
                                    size="large"
                                    className="flex-shrink-0 border"
                                />
                                <div className="flex-1 ml-2">
                                    {details.firstName || details.lastName
                                        ? `${details.firstName} ${details.lastName}`
                                        : 'Member'}
                                </div>
                            </div>
                        );
                    }
                    return details;
                },
            },
            {
                title: 'ROLE',
                dataIndex: 'role',
                onHeaderCell: () => ({ className: 'bg-transparent' }),
            },
            {
                title: 'EMAIL',
                dataIndex: 'email',
                onHeaderCell: () => ({ className: 'bg-transparent' }),
            },
            {
                dataIndex: 'actions',
                width: 200,
                onHeaderCell: () => ({ className: 'bg-transparent' }),
                render: (_, record) => {
                    return (
                        <Space>
                            <Button
                                disabled={performing}
                                onClick={() => onEdit?.(record)}
                            >
                                Edit
                            </Button>
                            <Popconfirm
                                title={`Are you sure to delete this ${`${record.info?.firstName} ${record.info?.lastName}` ||
                                    'user'
                                    }?`}
                                onConfirm={() => onDelete?.(record)}
                                okText="Yes"
                                cancelText="No"
                                disabled={performing}
                            >
                                <Button
                                    danger
                                    disabled={performing}
                                >
                                    Delete
                                </Button>
                            </Popconfirm>
                        </Space>
                    );
                },
            },
        ],
        [performing, dataSource],
    );

    const onSearch = (query: string) => {
        if (query) {
            const filtered = data.filter((datum) => {
                const fullName = `${datum.info.firstName} ${datum.info.lastName}`;

                return fullName
                    .toLocaleLowerCase()
                    .includes(query.toLocaleLowerCase());
            });

            setDataSource(filtered);
            return;
        }
        setDataSource(data);
    };

    useEffect(() => {
        setDataSource(data);
    }, [data]);

    return (
        <div className='card w-full rounded-md p-4 flex flex-col'>
            <div className="mb-3 w-[200px] xs:w-full">
                <Search
                    allowClear
                    placeholder="Search for a file by file name"
                    onSearch={onSearch}
                    className="bg-white dark:bg-neutral-800 dark:text-gray-200"
                />
            </div>
            <Table
                loading={loading}
                columns={columns}
                dataSource={dataSource}
                scroll={{ x: '120px' }}
            />
        </div>
    );
};

UserTable.defaultProps = {
    performing: false,
    onEdit: () => null,
    onDelete: () => null,
};

export default UserTable;
