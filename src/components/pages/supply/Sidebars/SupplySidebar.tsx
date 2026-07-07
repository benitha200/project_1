'use client'

import { useState, Key, useEffect, useCallback, useRef, useMemo } from 'react';
import { useRecoilValue } from 'recoil';
import { Empty } from 'antd';
import { Modal } from 'antd';
import NavigatorAttributeFilter from 'components/pages/demand/Sidebars/NavigatorAttributeFilter';
import TreeNavigator from 'components/TreeNavigator';
import { NavType } from 'lib/typings';
import { NavAttributeFilter } from 'lib/Hooks/useNavAttributes';
import useTreeData from 'lib/Hooks/useTreeData';
import { TreeDataState } from 'lib/bloc/atoms';
import Storage from 'lib/utils/helpers/Storage';

type Props = {
  onSelect?: (keys: any[], info: any) => void;
  onFiltersApplied?: () => void;
  selectedKeys?: Key[];
};

const SupplySidebar = ({ onSelect, onFiltersApplied, selectedKeys }: Props) => {
  const [fetchTreeData] = useTreeData(NavType.SUPPLY);
  const [loading, setLoading] = useState(false);
  // Initialize hasFilters state - check storage only on client side to prevent hydration errors
  const [hasFilters, setHasFilters] = useState(false);
  const { treeData, loading: treeLoading, hasLoaded } = useRecoilValue(TreeDataState);
  
  // Track if we've already attempted to auto-apply filters (prevents infinite loop)
  const hasAutoAppliedRef = useRef(false);

  // Sync filter state from storage on client (same idea as DemandSidebar).
  useEffect(() => {
    const storedSelected = Storage.getFilterSelectedAttributes(NavType.SUPPLY);
    const filtersApplied = Storage.getFiltersAppliedFlag(NavType.SUPPLY);
    if (storedSelected && storedSelected.size > 0) {
      setHasFilters(true);
    } else if (filtersApplied) {
      // Filters were applied but are now empty (all without filter case)
      setHasFilters(true);
    }
  }, []);

  // Memoize to prevent unnecessary re-renders
  const treeDataLength = useMemo(() => treeData?.length || 0, [treeData?.length]);

  // Same visibility rule as DemandSidebar: show tree region while filters are active or a fetch is in flight.
  const shouldShowTree = useMemo(() => hasFilters || treeLoading, [hasFilters, treeLoading]);

  // Match DemandSidebar: no extra tree-only auto-fetch. Stale expanded/selected keys are trimmed in
  // TreeNavigator / pages when tree data loads (same global flow as Demand; Supply adds multi-select + Product/Location in the filter UI only).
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
    Storage.setFiltersAppliedFlag(true, NavType.SUPPLY);

    // DemandSidebar does not clear tree cookies; Supply clears on explicit Apply (skipConfirmation false)
    // so IOP and other pages without onFiltersApplied do not keep stale keys after a new filter run.
    // Storage auto-apply uses skipConfirmation true and leaves keys for TreeNavigator to validate.
    if (!skipConfirmation) {
      Storage.setSelectedTreeKey(JSON.stringify([]), NavType.SUPPLY);
      Storage.setExpandedTreeKey(JSON.stringify([]), NavType.SUPPLY);
    }

    setLoading(true);
    setHasFilters(true);
    onFiltersApplied?.();
    try {
      await fetchTreeData({
        nav_type: NavType.SUPPLY,
        filter_data: payload || {},
      } as any);
    } catch (error) {
      console.error('Failed to fetch filtered tree data (supply):', error);
    } finally {
      setLoading(false);
    }
  }, [fetchTreeData, onFiltersApplied]);

  // Stop local loading when tree data loading is complete (same pattern as DemandSidebar)
  useEffect(() => {
    if (!treeLoading && hasLoaded) {
      setLoading(false);
    }
  }, [treeLoading, hasLoaded]);

  // Helper function to build payload from stored filters
  const buildPayloadFromStorage = useCallback((): NavAttributeFilter | null => {
    const storedSelected = Storage.getFilterSelectedAttributes(NavType.SUPPLY);
    const storedValues = Storage.getFilterValues(NavType.SUPPLY);
    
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
      const [entity, _attribute] = key.split('.');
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

  // Auto-apply filters from storage on mount (same logic as DemandSidebar): only when saved filter
  // payload or "apply without filters" flag exists — not when only tree keys / treeSelection cookies exist.
  useEffect(() => {
    if (hasAutoAppliedRef.current) {
      return;
    }

    const filtersApplied = Storage.getFiltersAppliedFlag(NavType.SUPPLY);
    const storedSelected = Storage.getFilterSelectedAttributes(NavType.SUPPLY);
    const payload = buildPayloadFromStorage();
    const shouldApplyEmptyPayload = filtersApplied && !payload && (!storedSelected || storedSelected.size === 0);

    if (payload && !loading) {
      hasAutoAppliedRef.current = true;
      handleFilterSubmit(payload, true);
    } else if (shouldApplyEmptyPayload && !loading) {
      hasAutoAppliedRef.current = true;
      handleFilterSubmit({}, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Same second-chance pass as DemandSidebar when `loading` was true on first mount.
  useEffect(() => {
    if (hasAutoAppliedRef.current || loading) {
      return;
    }

    const filtersApplied = Storage.getFiltersAppliedFlag(NavType.SUPPLY);
    const storedSelected = Storage.getFilterSelectedAttributes(NavType.SUPPLY);
    const payload = buildPayloadFromStorage();
    const shouldApplyEmptyPayload = filtersApplied && !payload && (!storedSelected || storedSelected.size === 0);

    if (payload) {
      hasAutoAppliedRef.current = true;
      handleFilterSubmit(payload, true);
    } else if (shouldApplyEmptyPayload) {
      hasAutoAppliedRef.current = true;
      handleFilterSubmit({}, true);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [loading]);

  return (
    <div className="flex flex-col h-full">
      <div className="border-b border-gray-300 flex-shrink-0 p-3 bg-gray-50">
        <NavigatorAttributeFilter
          navType={NavType.SUPPLY}
          onSubmit={handleFilterSubmit}
          loading={loading}
        />
      </div>
      {shouldShowTree && (
        <div className="flex-1 overflow-hidden">
          {treeLoading ? (
            <TreeNavigator navType={NavType.SUPPLY} onSelect={onSelect} onExpand={undefined} selectedKeys={selectedKeys} />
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
            <TreeNavigator navType={NavType.SUPPLY} onSelect={onSelect} onExpand={undefined} selectedKeys={selectedKeys} />
          )}
        </div>
      )}
    </div>
  );
};

export default SupplySidebar;


