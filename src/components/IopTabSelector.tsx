'use client'

import { Radio, Tooltip } from 'antd';

const IOP_TAB_OPTIONS = [
    { label: 'IDR', value: 'd', tooltip: 'Inventory Dashboard Report' },
    { label: 'IO', value: 'io', tooltip: 'Inventory Optimisation' },
] as const;

type IopTabSelectorProps = {
    value?: string;
    onChange: (tab: string) => void;
};

const IopTabSelector = ({ value = 'd', onChange }: IopTabSelectorProps) => {
    return (
        <Radio.Group
            size="small"
            value={value}
            onChange={(e) => onChange(e.target.value)}
            optionType="button"
            buttonStyle="solid"
            className="rounded-radio-group"
        >
            {IOP_TAB_OPTIONS.map(({ label, value: optValue, tooltip }) => (
                <Tooltip key={optValue} title={tooltip}>
                    <Radio.Button value={optValue}>{label}</Radio.Button>
                </Tooltip>
            ))}
        </Radio.Group>
    );
};

export default IopTabSelector;
