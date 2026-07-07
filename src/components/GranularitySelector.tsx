'use client'

import { Radio } from 'antd';
import { useRecoilState } from 'recoil';
import { GranularitySelectionType } from 'lib/bloc/atoms';
import Storage from 'lib/utils/helpers/Storage';
import { useEffect } from 'react';

const GRANULARITY_OPTIONS = [
    { label: 'Daily', value: 'd' },
    { label: 'Weekly', value: 'w' },
    { label: 'Monthly', value: 'm' },
];

type GranularitySelectorProps = {
    onChange: (mode: string) => void;
};

const GranularitySelector = ({ onChange }: GranularitySelectorProps) => {
    const [granularitySelection, setGranularitySelection] = useRecoilState(GranularitySelectionType);

    useEffect(() => {
        // Ensure selector reflects stored granularity on initial load.
        const stored = Storage.getGranularity();
        if (stored && stored !== granularitySelection) {
            setGranularitySelection(stored);
        }
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, []);

    return (
        <Radio.Group
            options={GRANULARITY_OPTIONS}
            onChange={(e) => {
                Storage.setGranularityMode('Manual')
                Storage.setGranularity(e.target.value)
                setGranularitySelection(e.target.value);
                return onChange('Manual');
            }}
            value={granularitySelection}
            optionType="button"
            buttonStyle="outline"
            size="small"
            className="rounded-radio-group"
        />
    );
};

export default GranularitySelector; 