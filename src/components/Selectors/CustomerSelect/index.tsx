'use client'

import { useEffect, useRef, useMemo } from 'react';
import { Select } from 'antd';

type CustomerOption = { value: string; label: string };

type Props = {
  value: string | string[];
  onChange: (value: any) => void;
  options: CustomerOption[];
  multiple?: boolean;
  placeholder?: string;
};

const CustomerSelect = ({ value, onChange, options, multiple = true, placeholder = 'Customer 1, Customer 2' }: Props) => {
  const inputRef = useRef<any>(null);

  useEffect(() => {
    const focusCustomer = () => inputRef.current?.focus?.();
    window.addEventListener('focus-customer-select', focusCustomer);
    return () => window.removeEventListener('focus-customer-select', focusCustomer);
  }, []);

  // Filter values to only include those that exist in options to prevent showing IDs
  // This is critical: if a value doesn't match any option, Ant Design Select will display the raw value
  // Use useMemo to ensure this recalculates when options change
  const validValues = useMemo(() => {
    if (Array.isArray(value)) {
      return value.filter(val => {
        // Trim and normalize both values for comparison
        const normalizedVal = String(val).trim();
        const exists = options.some(opt => {
          const normalizedOptValue = String(opt.value).trim();
          return normalizedOptValue === normalizedVal;
        });
        if (!exists && options.length > 0) {
          // Only warn if options are loaded (to avoid noise during initial load)
          console.warn(`CustomerSelect: Value "${val}" not found in options. Available values:`, options.map(o => o.value));
        }
        return exists;
      });
    }
    if (value) {
      const normalizedVal = String(value).trim();
      const exists = options.some(opt => String(opt.value).trim() === normalizedVal);
      return exists ? value : undefined;
    }
    return undefined;
  }, [value, options]);

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData('text');
    const items = pastedText
      .split(/[,;\n]/)
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    const matchedValues: string[] = [];
    items.forEach((item) => {
      const match = options.find(
        (opt) => opt.label.toLowerCase() === item.toLowerCase() || String(opt.value).toLowerCase() === item.toLowerCase()
      );
      if (match) {
        matchedValues.push(match.value);
      }
    });

    if (matchedValues.length > 0) {
      if (multiple) {
        const current = Array.isArray(value) ? value : value ? [String(value)] : [];
        onChange([...current, ...matchedValues]);
      } else {
        onChange(matchedValues[0]);
      }
    }
  };

  return (
    <div onPaste={handlePaste}>
      <Select
        mode={multiple ? 'multiple' : undefined}
        size="small"
        placeholder={placeholder}
        value={validValues as any}
        onChange={onChange as any}
        options={options}
        style={{ width: '100%' }}
        ref={inputRef}
        tokenSeparators={[',', '\n', ';']}
        showSearch
        optionFilterProp="label"
        filterOption={(input, option) => String(option?.label ?? '').toLowerCase().includes(input.toLowerCase())}
        notFoundContent={options.length === 0 ? 'Loading customers...' : 'No customers found'}
      />
    </div>
  );
};

export default CustomerSelect;

