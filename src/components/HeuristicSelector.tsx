'use client'

import React, { useRef, useEffect } from 'react';
import { Radio } from 'antd';
import { useMemo, useState } from 'react';
import { EnvironmentOutlined, ShareAltOutlined, AppstoreOutlined, LoadingOutlined } from '@ant-design/icons';

const rawOptions = [
    { label: 'Location', value: 'location', icon: <EnvironmentOutlined /> },
    { label: 'Network', value: 'network', icon: <ShareAltOutlined /> },
    { label: 'Multilevel', value: 'multilevel', icon: <AppstoreOutlined /> },
];

type HeuristicSelectorProps = {
    onChange: (mode: string) => void;
    loading?: boolean;
};

const HeuristicSelector = ({ onChange, loading = false }: HeuristicSelectorProps) => {
    const [heuristicSelection, setHeuristicSelection] = useState('location');
    const radioGroupRef = useRef<HTMLDivElement>(null);

    const handleChange = (value: string) => {
        setHeuristicSelection(value);
        onChange(value);
    };

    const HEURISTIC_OPTIONS = useMemo(() => rawOptions.map(opt => ({
        label: (
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
                {loading && heuristicSelection === opt.value ? <LoadingOutlined spin /> : opt.icon}
                <span>{opt.label}</span>
            </div>
        ),
        value: opt.value,
    })), [loading, heuristicSelection]);

    // Add click handlers to allow clicking the same selected button
    useEffect(() => {
        const radioGroup = radioGroupRef.current;
        if (!radioGroup) return;

        const handleClick = (e: MouseEvent) => {
            const target = e.target as HTMLElement;
            const radioButton = target.closest('.ant-radio-button-wrapper');
            if (radioButton && !loading) {
                const radioInput = radioButton.querySelector('input[type="radio"]') as HTMLInputElement;
                if (radioInput && radioInput.value === heuristicSelection) {
                    // If clicking on the already selected button, trigger onChange
                    e.preventDefault();
                    e.stopPropagation();
                    handleChange(radioInput.value);
                }
            }
        };

        radioGroup.addEventListener('click', handleClick, true); // Use capture phase
        return () => {
            radioGroup.removeEventListener('click', handleClick, true);
        };
    }, [heuristicSelection, loading, onChange]);

    return (
        <div ref={radioGroupRef}>
            <Radio.Group
                options={HEURISTIC_OPTIONS}
                onChange={(e) => handleChange(e.target.value)}
                value={heuristicSelection}
                optionType="button"
                buttonStyle="outline"
                size="small"
                className="rounded-radio-group"
                disabled={loading}
            />
        </div>
    );
};

export default HeuristicSelector;
