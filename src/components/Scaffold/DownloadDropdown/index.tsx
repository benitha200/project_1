import type { MenuProps } from 'antd';
import React from 'react';
import { HiOutlineDownload } from 'react-icons/hi';

import DropdownArrow from 'components/drawables/DropdownArrow';
import { downloadActualTemplate, downloadBudgetTemplate, downloadForecastTemplate } from "lib/utils/helpers";
import ReusableDropdown from "components/Menu/Dropdown";

const DownloadDropdown = () => {
  const items: MenuProps['items'] = [
    {
      key: 'templates',
      label: 'Templates',
      disabled: true,
    },
    { type: 'divider' },
    {
      key: 'download_actuals_template',
      label: (
        <div onClick={downloadActualTemplate} className="p-0 m-0 hover:text-blue">
          Actuals
        </div>
      ),
    },
    { type: 'divider' },
    {
      key: 'download_forecast_template',
      label: (
        <div onClick={downloadForecastTemplate} className="p-0 m-0 hover:text-blue">
          Forecasts
        </div>
      ),
    },
    { type: 'divider' },
    {
      key: 'download_budget_template',
      label: (
        <div onClick={downloadBudgetTemplate} className="p-0 m-0 hover:text-blue">
          Budgets
        </div>
      ),
    },
  ];

  return (
    <ReusableDropdown key="download" items={items}>
      <div key="download" className="flex flex-row items-center align-center nowrap title hover:text-blue">
        <HiOutlineDownload size={18} style={{ marginRight: 4 }} />
        <DropdownArrow />
      </div>
    </ReusableDropdown>
  );
};

export default DownloadDropdown;
