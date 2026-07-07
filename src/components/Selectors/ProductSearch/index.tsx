'use client'

import { useEffect, useRef, useState, useMemo } from 'react';
import { Select } from 'antd';
import { SearchOutlined } from '@ant-design/icons';

type ProductGroup = {
  label: string;
  options: Array<{ label: string; value: number }>;
};

type Props = {
  value: number[];
  onChange: (value: number[]) => void;
  options: ProductGroup[];
  loading?: boolean;
  placeholder?: string;
};

const ProductSearch = ({ value, onChange, options, loading = false, placeholder = 'Product 1, Product 2, Pr...' }: Props) => {
  const inputRef = useRef<any>(null);
  const [searchValue, setSearchValue] = useState<string>('');

  useEffect(() => {
    const focusProduct = () => inputRef.current?.focus?.();
    window.addEventListener('focus-product-select', focusProduct);
    return () => window.removeEventListener('focus-product-select', focusProduct);
  }, []);

  const allProducts: Array<{ label: string; value: number }> = [];
  options.forEach((group) => {
    if (group.options) allProducts.push(...group.options);
  });

  // Filter options based on search value
  const filteredOptions = useMemo(() => {
    if (!searchValue || !searchValue.trim()) {
      return options;
    }

    const searchLower = searchValue.toLowerCase().trim();
    
    return options
      .map((group) => {
        // Filter products within each group
        const filteredProducts = group.options.filter((product) => {
          const productLabel = String(product.label ?? '').toLowerCase();
          const productValue = String(product.value ?? '');
          return productLabel.includes(searchLower) || productValue.includes(searchValue);
        });

        // Only include the group if it has matching products
        if (filteredProducts.length > 0) {
          return {
            ...group,
            options: filteredProducts,
          };
        }
        return null;
      })
      .filter((group): group is ProductGroup => group !== null);
  }, [options, searchValue]);

  const handlePaste = (e: React.ClipboardEvent<HTMLDivElement>) => {
    e.preventDefault();
    const pastedText = e.clipboardData.getData('text');
    const items = pastedText
      .split(/[,;\n]/)
      .map((item) => item.trim())
      .filter((item) => item.length > 0);

    const matchedValues: number[] = [];
    items.forEach((item) => {
      const match = allProducts.find(
        (opt) => opt.label.toLowerCase() === item.toLowerCase() || String(opt.value) === item
      );
      if (match && !value.includes(match.value)) matchedValues.push(match.value);
    });

    if (matchedValues.length > 0) {
      onChange([...(value || []), ...matchedValues]);
    }
  };

  return (
    <div onPaste={handlePaste}>
      <Select
        mode="multiple"
        size="small"
        value={value as any}
        options={filteredOptions as any}
        placeholder={placeholder}
        style={{ width: '100%' }}
        suffixIcon={<SearchOutlined />}
        onChange={onChange as any}
        onSearch={setSearchValue}
        loading={loading}
        showSearch
        filterOption={false}
        ref={inputRef}
        tokenSeparators={[',', '\n', ';']}
      />
    </div>
  );
};

export default ProductSearch;