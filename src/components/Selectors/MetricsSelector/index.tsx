import React, { useState } from 'react';
import { Select } from 'antd';
import { HiArrowLeft, HiArrowRight } from 'react-icons/hi';
import ReusableSelect from 'components/Menu/Select';


const { Option } = Select;

interface Props {
  value?: string | number;
  onChange?: ((value: string | number) => void) | undefined;
}

const SELECT_OPTIONS = [
  { value: 1, text: 'Metric 1' },
  { value: 2, text: 'Metric 2' },
  { value: 3, text: 'Metric 3' },
  { value: 4, text: 'Metric 4' },
];

const MetricsSelector = ({ value = 1, onChange = () => null }: Props) => {
  const [optionValue, setOptionValue] = useState(value);
  const valueIndex = SELECT_OPTIONS.findIndex(
    (option) => option.value === optionValue,
  );

  return (
    <div className="ant-row ant-space-align-center ant-row-no-wrap text-white">
      <button
        type="button"
        disabled={valueIndex === 0}
        onClick={() => {
          if (valueIndex > 0) {
            const prevOption = SELECT_OPTIONS[valueIndex - 1];
            setOptionValue(prevOption.value);
            onChange?.(prevOption.value);
          }
        }}
        className="bg-branding-blue p-2 rounded-md-ly h-full flex-center border-0 pointer"
      >
        <HiArrowLeft />
      </button>
      <ReusableSelect
        value={optionValue}
        className="bg-branding-teal p-1 metrics-dropdown"
        popupClassName="dropdown"
        id="metrics-dropdown"
        style={{ backgroundColor: '#04abd3' }}
        onChange={onChange}
      >
        {SELECT_OPTIONS.map((option) => (
          <Option key={`option_${option.value}`} value={option.value}>
            {option.text}
          </Option>
        ))}
      </ReusableSelect>

      <button
        type="button"
        disabled={SELECT_OPTIONS.length - 1 === valueIndex}
        onClick={() => {
          if (valueIndex < SELECT_OPTIONS.length - 1) {
            const nextOption = SELECT_OPTIONS[valueIndex + 1];

            setOptionValue(nextOption.value);
            onChange?.(nextOption.value);
          }
        }}
        className="bg-branding-blue p-2 rounded-md-ry h-full flex-center border-0 pointer"
      >
        <HiArrowRight />
      </button>
    </div>
  );
};

export default MetricsSelector;
