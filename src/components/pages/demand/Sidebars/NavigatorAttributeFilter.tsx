'use client'

import React, { useState, useMemo, useEffect, useCallback, memo } from 'react';
import { CheckOutlined, SearchOutlined, DownOutlined } from '@ant-design/icons';
import { Select, Input, Button } from 'antd';
import { useRecoilValue } from 'recoil';
import useNavAttributes from 'lib/Hooks/useNavAttributes';
import { NavType } from 'lib/typings';
import { themeState } from 'lib/bloc/atoms';

type Props = {
  navType?: NavType;
  onSubmit?: (payload: any) => void;
  loading?: boolean;
  /** Default true. Set false for supply (temporary): filters are not saved to cookies. */
  persistFilterState?: boolean;
};

const NavigatorAttributeFilter = memo(({
  navType = NavType.DEMAND,
  onSubmit,
  loading = false,
  persistFilterState = true,
}: Props) => {
  const {
    attributes,
    loading: loadingAttributes,
    selectedAttributes,
    filterValues,
    toggleAttribute,
    setFilterValue,
    buildFilterPayload,
    refetch: fetchAttributes,
  } = useNavAttributes(navType, { persistToStorage: persistFilterState });

  const [dropdownOpen, setDropdownOpen] = useState(false);
  const hasSelectedAttributes = selectedAttributes.size > 0;
  const theme = useRecoilValue(themeState);
  const isDark = theme === 'dark';

  // Fetch attributes when dropdown opens (only once)
  useEffect(() => {
    if (dropdownOpen && Object.keys(attributes).length === 0) {
      fetchAttributes();
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [dropdownOpen]);

  const handleSubmit = useCallback(() => {
    const payload = buildFilterPayload();
    if (payload && onSubmit) {
      // Filters are already saved to storage via useNavAttributes hooks
      // (toggleAttribute and setFilterValue save automatically)
      onSubmit(payload);
      setDropdownOpen(false);
    }
  }, [buildFilterPayload, onSubmit]);

  // Group attributes by entity for display
  const groupedAttributes = useMemo(() => {
    const order = ['location', 'product', 'customer'];
    return Object.keys(attributes)
      .sort((a, b) => order.indexOf(a.toLowerCase()) - order.indexOf(b.toLowerCase()))
      .map((entity) => ({
        entity,
        entityLabel: entity.charAt(0).toUpperCase() + entity.slice(1),
        attributes: attributes[entity].map((attr) => ({
          name: attr,
          key: `${entity}.${attr}`,
          isSelected: selectedAttributes.has(`${entity}.${attr}`),
          value: filterValues[`${entity}.${attr}`] || '',
        })),
      }));
  }, [attributes, selectedAttributes, filterValues]);

  // Build display value for the select
  // Use selectedAttributes directly so it works even when attributes haven't loaded yet
  // Show "*" when no filters are selected (all selected state)
  const displayValue = useMemo(() => {
    if (selectedAttributes.size === 0) {
      // Return ["*"] to show "*" indicator when all filters are applied (no specific filters)
      return ['*'];
    }
    // Convert Set to array - this works even if attributes haven't loaded yet
    return Array.from(selectedAttributes);
  }, [selectedAttributes]);

  // Handle tag removal
  const handleTagRemove = useCallback((removedKey: string) => {
    // Don't allow removing "*" (all selected) indicator
    if (removedKey === '*') {
      return;
    }
    const [entity, attribute] = removedKey.split('.');
    if (selectedAttributes.has(removedKey)) {
      toggleAttribute(entity, attribute);
    }
  }, [selectedAttributes, toggleAttribute]);

  // Prevent Backspace/Delete from closing the dropdown when user is editing inside an input (Select listens on keydown)
  const handleDropdownKeyDownCapture = (e: React.KeyboardEvent) => {
    const target = e.target as HTMLElement;
    const isInput = target.tagName === 'INPUT' || target.tagName === 'TEXTAREA' || target.isContentEditable;
    if (isInput && (e.key === 'Backspace' || e.key === 'Delete')) {
      e.stopPropagation();
    }
  };

  // Custom dropdown overlay (menu arg provided by Select but not used for custom layout)
  const dropdownRender = () => (
    <div
      style={{ display: 'flex', flexDirection: 'column', maxWidth: 'min(600px, 95vw)', minWidth: 'min(350px, 90vw)', width: '100%' }}
      onKeyDownCapture={handleDropdownKeyDownCapture}
    >
      <div style={{ display: 'flex', width: '100%', minWidth: 0 }}>
        {/* Left side - Attribute selection */}
        <div
          style={{
            flex: '0 0 40%',
            minWidth: 0,
            borderRight: '1px solid var(--border-color)',
            overflowY: 'auto',
            padding: '10px',
            backgroundColor: isDark ? 'var(--card-color)' : '#fff',
          }}
        >
          <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
            {loadingAttributes ? (
              <div style={{ fontSize: '12px', color: isDark ? '#9ca3af' : '#8c8c8c' }}>Loading attributes...</div>
            ) : groupedAttributes.length === 0 ? (
              <div style={{ fontSize: '12px', color: isDark ? '#9ca3af' : '#8c8c8c' }}>No attributes available</div>
            ) : (
              groupedAttributes.map((group) => (
                <div key={group.entity} style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                  <div
                    style={{
                      fontSize: '11px',
                      fontWeight: 500,
                      color: isDark ? '#9ca3af' : '#8c8c8c',
                      textTransform: 'uppercase',
                      letterSpacing: '0.5px',
                    }}
                  >
                    {group.entityLabel}
                  </div>
                  {group.attributes.map((attr) => (
                    <div
                      key={attr.key}
                      onClick={() => toggleAttribute(group.entity, attr.name)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        padding: '4px 8px',
                        borderRadius: '4px',
                        cursor: 'pointer',
                        backgroundColor: attr.isSelected
                          ? isDark
                            ? 'rgba(24,144,255,0.16)'
                            : '#e6f7ff'
                          : isDark
                          ? 'transparent'
                          : '#fff',
                        border: attr.isSelected
                          ? isDark
                            ? '1px solid #1890ff'
                            : '1px solid #91d5ff'
                          : '1px solid transparent',
                        transition: 'all 0.2s',
                      }}
                      onMouseEnter={(e) => {
                        if (!attr.isSelected) {
                          e.currentTarget.style.backgroundColor = isDark ? '#1f2937' : '#fafafa';
                        }
                      }}
                      onMouseLeave={(e) => {
                        if (!attr.isSelected) {
                          e.currentTarget.style.backgroundColor = 'transparent';
                        }
                      }}
                    >
                      <span
                        style={{
                          fontSize: '13px',
                          color: isDark ? 'var(--text-color)' : '#262626',
                        }}
                      >
                        {attr.name}
                      </span>
                      {attr.isSelected && (
                        <CheckOutlined style={{ color: '#1890ff' }} />
                      )}
                    </div>
                  ))}
                </div>
              ))
            )}
          </div>
        </div>

        {/* Right side - Filter input fields */}
        <div
          style={{
            flex: '1 1 60%',
            minWidth: 0,
            overflowY: 'auto',
            overflowX: 'hidden',
            padding: '12px',
            backgroundColor: isDark ? 'var(--background-color)' : '#fafafa',
          }}
        >
          {!hasSelectedAttributes ? (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', height: '100%' }}>
              <div style={{ textAlign: 'center' }}>
                <div
                  style={{
                    color: isDark ? '#9ca3af' : '#bfbfbf',
                    fontSize: '13px',
                    marginBottom: '8px',
                  }}
                >
                  No filter is provided yet
                </div>
                <div
                  style={{
                    color: isDark ? '#6b7280' : '#d9d9d9',
                    fontSize: '11px',
                    marginBottom: '12px',
                  }}
                >
                  Select attributes from the left to add filter values
                </div>
                <Button
                  type="default"
                  size="small"
                  color="blue"
                  onClick={() => {
                    onSubmit?.({});
                    setDropdownOpen(false);
                  }}
                >
                  Apply without filters
                </Button>
              </div>
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '10px' }}>
              {groupedAttributes.map((group) => {
                const selectedAttrs = group.attributes.filter((attr) => attr.isSelected);
                if (selectedAttrs.length === 0) return null;

                return (
                  <div key={group.entity} style={{ display: 'flex', flexDirection: 'column', gap: '8px', minWidth: 0 }}>
                    <div
                      style={{
                        fontSize: '11px',
                        fontWeight: 500,
                        color: isDark ? '#9ca3af' : '#8c8c8c',
                        textTransform: 'uppercase',
                        letterSpacing: '0.5px',
                        overflowWrap: 'break-word',
                        wordBreak: 'break-word',
                      }}
                    >
                      {group.entityLabel}
                    </div>
                    {selectedAttrs.map((attr) => (
                      <div key={attr.key} style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                        <label
                          style={{
                            fontSize: '11px',
                            color: isDark ? '#d1d5db' : '#595959',
                            marginBottom: '4px',
                            display: 'block',
                          }}
                        >
                          {attr.name}
                        </label>
                        <Input
                          size="small"
                          placeholder={`Enter ${attr.name.toLowerCase()}... (e.g. item1;item2 or a,b,c)`}
                          value={attr.value}
                          onChange={(e) => setFilterValue(group.entity, attr.name, e.target.value)}
                          onKeyDown={(e) => {
                            // Prevent Backspace/Delete from bubbling so Ant Design Select doesn't close the dropdown
                            if (e.key === 'Backspace' || e.key === 'Delete') {
                              e.stopPropagation();
                            }
                          }}
                          prefix={<SearchOutlined style={{ color: isDark ? '#6b7280' : '#bfbfbf' }} />}
                          style={{ width: '100%', minWidth: 0, boxSizing: 'border-box' }}
                        />
                      </div>
                    ))}
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
      {/* Submit button */}
      {hasSelectedAttributes && (
        <div
          style={{
            borderTop: '1px solid var(--border-color)',
            padding: '12px',
            backgroundColor: isDark ? 'var(--card-color)' : '#fff',
            width: '100%',
            minWidth: 0,
          }}
        >
          <Button
            type="primary"
            icon={<CheckOutlined />}
            onClick={handleSubmit}
            loading={loading}
            block
            style={{ backgroundColor: '#1890ff', width: '100%' }}
          >
            Apply Filters
          </Button>
        </div>
      )}
    </div>
  );

  return (
    <div style={{ padding: '1px' }}>
      <div style={{ marginBottom: '8px' }}>
        <label
          style={{
            display: 'block',
            fontSize: '12px',
            fontWeight: 500,
            color: isDark ? '#9ca3af' : '#8c8c8c',
            marginBottom: '4px',
          }}
        >
          Navigator Attributes
        </label>
        <Select
          mode="multiple"
          open={dropdownOpen}
          onOpenChange={setDropdownOpen}
          value={displayValue}
          placeholder="Select attributes to filter"
          style={{ width: '100%', height: 'auto' }}
          popupRender={dropdownRender}
          // Ant Design sets pointer-events: none on the suffix so clicks hit the selector; with our
          // tags/layout that can make the chevron appear dead. Force a real toggle on the icon.
          suffixIcon={
            <span
              role="button"
              tabIndex={0}
              aria-label={dropdownOpen ? 'Close navigator attributes' : 'Open navigator attributes'}
              onMouseDown={(e) => {
                e.preventDefault();
                e.stopPropagation();
              }}
              onClick={(e) => {
                e.preventDefault();
                e.stopPropagation();
                setDropdownOpen((o) => !o);
              }}
              onKeyDown={(e) => {
                if (e.key === 'Enter' || e.key === ' ') {
                  e.preventDefault();
                  setDropdownOpen((o) => !o);
                }
              }}
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                cursor: 'pointer',
                pointerEvents: 'auto',
                color: 'inherit',
              }}
            >
              <DownOutlined />
            </span>
          }
          maxTagCount="responsive"
          onDeselect={(value) => {
            // Prevent deselection of "*" (all selected indicator)
            if (value === '*') {
              return;
            }
            handleTagRemove(value as string);
          }}
          tagRender={(props) => {
            const { label, value } = props;
            // Find the attribute name from the key
            const key = value as string;
            
            // Handle "*" indicator for "all selected" state (no filters)
            if (key === '*') {
              return (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '2px 8px',
                    margin: '2px',
                    backgroundColor: isDark ? 'rgba(24,144,255,0.18)' : '#e6f7ff',
                    border: isDark ? '1px solid #1890ff' : '1px solid #91d5ff',
                    borderRadius: '4px',
                    fontSize: '12px',
                    fontWeight: 500,
                    color: isDark ? '#0b1120' : '#1f2933',
                  }}
                  onClick={(e) => {
                    // Prevent removal of "*" indicator - it's read-only
                    e.stopPropagation();
                  }}
                >
                  * (All)
                </span>
              );
            }
            
            // Safety check - if key is undefined or doesn't contain '.', use label as fallback
            if (!key || typeof key !== 'string' || !key.includes('.')) {
              return (
                <span
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    padding: '2px 8px',
                    margin: '2px',
                    backgroundColor: isDark ? 'rgba(24,144,255,0.1)' : '#e6f7ff',
                    border: isDark ? '1px solid #1890ff' : '1px solid #91d5ff',
                    borderRadius: '4px',
                    fontSize: '12px',
                    color: isDark ? 'var(--text-color)' : 'inherit',
                  }}
                >
                  {label || String(value)}
                  <span
                    onClick={(e) => {
                      e.stopPropagation();
                      if (key) handleTagRemove(key);
                    }}
                    style={{
                      marginLeft: '4px',
                      cursor: 'pointer',
                      color: '#1890ff',
                    }}
                  >
                    ×
                  </span>
                </span>
              );
            }
            
            const [entity, attribute] = key.split('.');
            const entityLabel = entity ? entity.charAt(0).toUpperCase() + entity.slice(1) : '';
            const displayLabel = entityLabel && attribute ? `${entityLabel}.${attribute}` : (label || String(value));
            
            return (
              <span
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  padding: '2px 8px',
                  margin: '2px',
                  backgroundColor: isDark ? 'rgba(24,144,255,0.1)' : '#e6f7ff',
                  border: isDark ? '1px solid #1890ff' : '1px solid #91d5ff',
                  borderRadius: '4px',
                  fontSize: '12px',
                  color: isDark ? 'var(--text-color)' : 'inherit',
                }}
              >
                {displayLabel}
                <span
                  onClick={(e) => {
                    e.stopPropagation();
                    handleTagRemove(key);
                  }}
                  style={{
                    marginLeft: '4px',
                    cursor: 'pointer',
                    color: '#1890ff',
                  }}
                >
                  ×
                </span>
              </span>
            );
          }}
        />
      </div>
    </div>
  );
}, (prevProps, nextProps) => {
  // Only re-render if navType, loading, or onSubmit actually changes
  // This prevents unnecessary re-renders that could cause state loss
  return (
    prevProps.navType === nextProps.navType &&
    prevProps.loading === nextProps.loading &&
    prevProps.onSubmit === nextProps.onSubmit
  );
});

NavigatorAttributeFilter.displayName = 'NavigatorAttributeFilter';

export default NavigatorAttributeFilter;
