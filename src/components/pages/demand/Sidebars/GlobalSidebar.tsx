'use client'

import React, { useState, useCallback, useMemo, memo, useEffect, useRef } from 'react';
import { useRecoilValue } from 'recoil';
import { Empty, Modal } from 'antd';
import TreeNavigator from 'components/TreeNavigator';
import { NavType } from 'lib/typings';
import { NavAttributeFilter } from 'lib/Hooks/useNavAttributes';
import useTreeData from 'lib/Hooks/useTreeData';
import { TreeDataState } from 'lib/bloc/atoms';
import Storage from 'lib/utils/helpers/Storage';
import NavigatorAttributeFilter from './NavigatorAttributeFilter';

type Props = {
  onSelect?: (keys: any[], info: any) => void;
  navType?: NavType;
  onFiltersApplied?: () => void;
};

const GlobalSidebar = ({ onSelect, navType = NavType.DEMAND, onFiltersApplied }: Props) => {
  const [fetchTreeData] = useTreeData(navType);
  const [loading, setLoading] = useState(false);
  const { treeData, loading: treeLoading, hasLoaded } = useRecoilValue(TreeDataState);

  // Initialize hasFilters state - check storage only on client side to prevent hydration errors
  const [hasFilters, setHasFilters] = useState(false);

  // Track if we've already attempted to auto-apply filters (prevents infinite loop)
  const hasAutoAppliedRef = useRef(false);

  // Sync filter state from storage on client side (for cases where storage changes externally)
  useEffect(() => {
    const storedSelected = Storage.getFilterSelectedAttributes(navType);
    const filtersApplied = Storage.getFiltersAppliedFlag(navType);
    if (storedSelected && storedSelected.size > 0) {
      setHasFilters(true);
    } else if (filtersApplied) {
      // Filters were applied but are now empty (all without filter case)
      setHasFilters(true);
    }
  }, []);

  // Memoize to prevent unnecessary re-renders
  const treeDataLength = useMemo(() => treeData?.length || 0, [treeData?.length]);

  // Keep tree visible if filters are applied or when loading (matches SupplySidebar behavior)
  // This ensures the tree shows even before data is fetched, allowing users to see the navigator
  const shouldShowTree = useMemo(() => hasFilters || treeLoading, [hasFilters, treeLoading]);

  // Stop local loading when tree data loading is complete
  useEffect(() => {
    if (!treeLoading && hasLoaded) {
      setLoading(false);
    }
  }, [treeLoading, hasLoaded]);

  const handleFilterSubmit = useCallback(async (payload: NavAttributeFilter, skipConfirmation = false) => {
    // Prevent auto-apply effect from running handleFilterSubmit again when loading goes false
    hasAutoAppliedRef.current = true;

    // If no filters, confirm before loading everything (unless skipping confirmation for auto-apply)
    const isEmptyPayload = !payload || Object.keys(payload).length === 0;
    if (isEmptyPayload && !skipConfirmation) {
      const confirmed = await new Promise<boolean>((resolve) => {
        Modal.confirm({
          title: 'Load all data?',
          content: 'No filters selected. Loading all data may be heavy and could crash the app. Do you want to continue?',
          okText: 'Continue',
          cancelText: 'Cancel',
          onOk: () => resolve(true),
          onCancel: () => resolve(false),
        });
      });
      if (!confirmed) return;
    }

    // Mark that filters have been applied (even if empty payload for "all without filter")
    Storage.setFiltersAppliedFlag(true, navType);

    setLoading(true);
    setHasFilters(true);
    onFiltersApplied?.();
    try {
      await fetchTreeData({
        nav_type: navType,
        filter_data: payload || {},
      } as any);
    } catch (error) {
      console.error('Failed to fetch filtered tree data:', error);
    } finally {
      setLoading(false);
    }
  }, [fetchTreeData, onFiltersApplied]);

  // Helper function to build payload from stored filters
  const buildPayloadFromStorage = useCallback((): NavAttributeFilter | null => {
    const storedSelected = Storage.getFilterSelectedAttributes(navType);
    const storedValues = Storage.getFilterValues(navType);

    if (!storedSelected || storedSelected.size === 0) {
      return null;
    }

    // Check if any filter has a value
    const hasValues = Array.from(storedSelected).some(key => {
      const value = storedValues[key];
      return value && value.trim().length > 0;
    });

    if (!hasValues) {
      return null;
    }

    // Build payload from stored filters
    const payload: NavAttributeFilter = {};
    const entityMap: { [key: string]: string } = {};

    storedSelected.forEach((key: string) => {
      const [entity] = key.split('.');
      if (entity && !entityMap[entity]) {
        entityMap[entity] = entity;
      }
    });

    const parseMulti = (raw: string): (string | number)[] =>
      raw.split(/[,;]/).map((s) => s.trim()).filter(Boolean).map((s) => {
        const n = Number(s);
        return !isNaN(n) && s === String(n) ? n : s;
      });

    Object.keys(entityMap).forEach((entity) => {
      const entityKey = entity.toLowerCase();
      const entityPayload: { [key: string]: (string | number)[] } = {};

      storedSelected.forEach((key: string) => {
        const [keyEntity, attribute] = key.split('.');
        if (keyEntity === entity && attribute) {
          const value = storedValues[key];
          if (value && value.trim()) {
            entityPayload[attribute] = parseMulti(value);
          }
        }
      });

      if (Object.keys(entityPayload).length > 0) {
        payload[entityKey] = entityPayload;
      }
    });

    return Object.keys(payload).length > 0 ? payload : null;
  }, []);

  // Auto-apply filters from storage on mount if they exist
  // This ensures we fetch demand tree data when navigating between modules (analytics, demand planning, sop)
  useEffect(() => {
    // Only run once on mount if we haven't already tried to auto-apply
    if (hasAutoAppliedRef.current) {
      return;
    }

    const filtersApplied = Storage.getFiltersAppliedFlag(navType);
    const storedSelected = Storage.getFilterSelectedAttributes(navType);

    // Check if we have stored filters with values
    const payload = buildPayloadFromStorage();

    // If filters were applied but payload is null and no selected attributes, it means "all without filter" was applied
    const shouldApplyEmptyPayload = filtersApplied && !payload && (!storedSelected || storedSelected.size === 0);

    if (payload && !loading) {
      // Mark that we've attempted auto-apply to prevent infinite loop
      hasAutoAppliedRef.current = true;

      // Auto-apply the filters
      handleFilterSubmit(payload, true); // Skip confirmation for auto-apply
    } else if (shouldApplyEmptyPayload && !loading) {
      // Auto-apply empty payload for "all without filter" case
      hasAutoAppliedRef.current = true;
      handleFilterSubmit({}, true); // Skip confirmation for auto-apply
    }
    // Only run on mount - use refs to access latest values without adding to deps
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Also check when loading becomes false (in case component mounted during a loading state)
  useEffect(() => {
    if (hasAutoAppliedRef.current || loading) {
      return;
    }

    const filtersApplied = Storage.getFiltersAppliedFlag(navType);
    const storedSelected = Storage.getFilterSelectedAttributes(navType);
    const payload = buildPayloadFromStorage();

    // If filters were applied but payload is null and no selected attributes, it means "all without filter" was applied
    const shouldApplyEmptyPayload = filtersApplied && !payload && (!storedSelected || storedSelected.size === 0);

    if (payload) {
      hasAutoAppliedRef.current = true;
      handleFilterSubmit(payload, true); // Skip confirmation for auto-apply
    } else if (shouldApplyEmptyPayload) {
      hasAutoAppliedRef.current = true;
      handleFilterSubmit({}, true); // Skip confirmation for auto-apply
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  // Memoize onSelect to prevent TreeNavigator from re-rendering unnecessarily
  const memoizedOnSelect = useCallback((keys: any[], info: any) => {
    onSelect?.(keys, info);
  }, [onSelect]);

  return (
    <div className="flex flex-col h-full">
      {/* Navigator Attribute Filter */}
      <div className="border-b border-gray-300 flex-shrink-0 p-3 bg-gray-50">
        <NavigatorAttributeFilter
          navType={navType}
          onSubmit={handleFilterSubmit}
          loading={loading}
        />
      </div>
      {/* Tree Navigator below filters */}
      {shouldShowTree && (
        <div className="flex-1 overflow-hidden">
          {treeLoading ? (
            <TreeNavigator navType={navType} onSelect={memoizedOnSelect} />
          ) : hasLoaded && treeDataLength === 0 ? (
            <div className="flex items-center justify-center h-full p-4">
              <Empty
                description={
                  <div style={{ textAlign: 'center' }}>
                    <div style={{ color: '#8c8c8c', fontSize: '14px', marginBottom: '8px' }}>
                      No data found
                    </div>
                    <div style={{ color: '#bfbfbf', fontSize: '12px' }}>
                      No items match the selected filters
                    </div>
                  </div>
                }
              />
            </div>
          ) : (
            <TreeNavigator navType={navType} onSelect={memoizedOnSelect} />
          )}
        </div>
      )}
    </div>
  )
};

export default memo(GlobalSidebar);