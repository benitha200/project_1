import { Select } from 'antd';
import React from 'react';

interface ReusableSelectProps {
    [key: string]: any;
}

const ReusableSelect = ({ ...props }: ReusableSelectProps) => {
    return (
        <Select {...props} />
    );
};

export default ReusableSelect;