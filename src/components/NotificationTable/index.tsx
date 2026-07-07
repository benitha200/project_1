import { Input, Table, Tag } from "antd";
import React, { useEffect, useMemo, useState } from "react";
import moment from "moment";
import { INotification, INotificationStatus, INotificationType } from "lib/typings";
import { DAILY_DISPLAY_FORMAT } from "lib/utils/helpers/constants";
const { Search } = Input;

type Props = {
  loading?: boolean;
  data?: INotification[];
}

const NotificationTable = ({ loading = false, data = [] }: Props) => {

  const [dataSource, setDataSource] = useState(data);

  const getColor = (status: INotificationStatus) => {
    let color: string
    switch (status) {
      case 'CU':
        color = 'blue'
        break
      case 'PR':
        color = 'brown'
        break;
      case 'PA':
        color = 'green'
        break

      default: color = 'blue'
    }

    return color
  }

  const getTitle = (status: INotificationStatus) => {
    let title: string
    switch (status) {
      case 'CU':
        title = 'Current'
        break
      case 'PR':
        title = 'Processing'
        break;
      case 'PA':
        title = 'Success'
        break

      default: title = 'blue'
    }

    return title
  }

  const getType = (types: INotificationType) => {
    let type: string
    switch (types) {
      case 'FO':
        type = 'Forecast'
        break
      case 'AC':
        type = 'Actual'
        break;
      case 'BU':
        type = 'Budget'
        break

      default: type = 'AC'
    }

    return type
  }

  const columns = useMemo(
    () => [
      {
        title: 'ID',
        dataIndex: 'id',
        onHeaderCell: () => ({ className: 'bg-transparent' }),
      },
      {
        title: 'NAME',
        dataIndex: 'file_name',
        onHeaderCell: () => ({ className: 'bg-transparent' }),
      },
      {
        title: 'TYPE',
        dataIndex: 'upload_type',
        onHeaderCell: () => ({ className: 'bg-transparent' }),
        render: (type) => (
          <Tag key={type}>
            {getType(type)}
          </Tag>
        ),
      },
      {
        title: 'STATUS',
        dataIndex: 'status',
        onHeaderCell: () => ({ className: 'bg-transparent' }),
        render: (status) => (
          <Tag color={getColor(status)} key={status}>
            {getTitle(status)}
          </Tag>
        ),
      },
      {
        title: 'DATE',
        dataIndex: 'created_at',
        onHeaderCell: () => ({ className: 'bg-transparent' }),
        render: (created_at) => (<span>{moment(created_at).format(DAILY_DISPLAY_FORMAT)}</span>)
      },
    ],
    [loading, dataSource],
  );

  const onSearch = (query: string) => {
    if (query) {
      const filtered = data!.filter((datum) => {
        const fileName = `${datum.file_name}`;

        return fileName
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
          placeholder="Search for a user by first name or last name"
          onSearch={onSearch}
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
}

export default NotificationTable