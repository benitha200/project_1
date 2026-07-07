import React, { Key, useEffect, useMemo, useState } from "react";
import { Tree } from 'antd';
import { useRouter } from 'next/router';
import { useRecoilValue, useRecoilState } from "recoil";

import { TAny, NavType } from "lib/typings";
import { TreeDataState, TreeSelectedKeysState, TreeExpandedKeysState } from "lib/bloc/atoms";
import Storage from "../../lib/utils/helpers/Storage";
import paths from "../../lib/routes/paths";
import SidebarShimmer from "./sidebarShimmer";

/** Avoid expanding thousands of nodes at once when restoring from cookies (main-thread freeze). */
const MAX_EXPANDED_KEYS_FROM_STORAGE_SUPPLY = 500;
/** Avoid selecting thousands of nodes at once when restoring/rendering (main-thread freeze). */
const MAX_SELECTED_KEYS_FROM_STORAGE_SUPPLY = 500;

interface Props {
  onSelect?: (keys: Key[], info: TAny) => void;
  onExpand?: (keys: Key[], info: TAny) => void;
  navType?: NavType;
  selectedKeys?: Key[]; // Add this prop for controlled selection
}

const TreeNavigator = ({ onSelect = undefined, onExpand = undefined, navType = NavType.DEMAND, selectedKeys }: Props) => {
  const { treeData, loading, allKeys } = useRecoilValue(TreeDataState);
  const router = useRouter();
  
  // Use Recoil atoms for tree keys - shared across the app
  const [treeSelectedKeys, setTreeSelectedKeys] = useRecoilState(TreeSelectedKeysState);
  const [treeExpandedKeys, setTreeExpandedKeys] = useRecoilState(TreeExpandedKeysState);

  // Get keys for current navType
  const expandedKeys = treeExpandedKeys[navType] || [];
  const storedSelectedKeys = treeSelectedKeys[navType] || [];
  
  const [treeHeight, setTreeHeight] = useState<number | undefined>(undefined);

  // Compute a Set for fast membership checks when validating stored keys.
  const allKeysSet = useMemo(() => new Set<React.Key>(allKeys || []), [allKeys]);

  // Load keys from storage on client side only (prevents hydration error)
  useEffect(() => {
    // Only load if Recoil state is empty (initial state)
    if (expandedKeys.length === 0) {
      let stored = Storage.getExpandedTreeKey(navType);
      if (stored && stored.length > 0) {
        if (navType === NavType.SUPPLY && stored.length > MAX_EXPANDED_KEYS_FROM_STORAGE_SUPPLY) {
          stored = stored.slice(0, MAX_EXPANDED_KEYS_FROM_STORAGE_SUPPLY);
        }
        setTreeExpandedKeys((prev) => ({
          ...prev,
          [navType]: stored,
        }));
      }
    }
    
    if (storedSelectedKeys.length === 0 && selectedKeys === undefined) {
      let stored = Storage.getSelectedTreeKey(navType);
      if (stored && stored.length > 0) {
        if (navType === NavType.SUPPLY && stored.length > MAX_SELECTED_KEYS_FROM_STORAGE_SUPPLY) {
          stored = stored.slice(0, MAX_SELECTED_KEYS_FROM_STORAGE_SUPPLY);
        }
        setTreeSelectedKeys((prev) => ({
          ...prev,
          [navType]: stored,
        }));
      }
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [navType]); // Only run when navType changes, not on every render

  // Derive a reasonable tree height for virtualized rendering.
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const viewportHeight = window.innerHeight || 800;
    const headerOffset = 180; // Approximate space for top bar + subheader
    const computed = Math.max(300, viewportHeight - headerOffset);
    setTreeHeight(computed);
  }, []);

  // Validate and update expanded keys when treeData loads
  useEffect(() => {
    if (treeData && treeData.length > 0 && expandedKeys.length > 0 && allKeysSet.size > 0) {
      // Filter stored keys to only include keys that exist in current treeData
      const validKeys = expandedKeys.filter((key: Key) => {
        return allKeysSet.has(key);
      });
      
      if (validKeys.length !== expandedKeys.length) {
        setTreeExpandedKeys((prev) => ({
          ...prev,
          [navType]: validKeys,
        }));
        Storage.setExpandedTreeKey(JSON.stringify(validKeys), navType);
      }
    }
  }, [navType, treeData, expandedKeys, setTreeExpandedKeys]);

  // Validate and update selected keys when treeData loads
  useEffect(() => {
    if (selectedKeys === undefined && treeData && treeData.length > 0 && storedSelectedKeys.length > 0 && allKeysSet.size > 0) {
      // Filter stored keys to only include keys that exist in current treeData
      const validKeys = storedSelectedKeys.filter((key: Key) => {
        return allKeysSet.has(key);
      });
      
      if (validKeys.length !== storedSelectedKeys.length) {
        setTreeSelectedKeys((prev) => ({
          ...prev,
          [navType]: validKeys,
        }));
        Storage.setSelectedTreeKey(JSON.stringify(validKeys), navType);
      }
    }
  }, [selectedKeys, navType, treeData, storedSelectedKeys, setTreeSelectedKeys]);

  // Use selectedKeys from props if provided, otherwise use Recoil state
  const finalSelected = useMemo(() => {
    const candidate = selectedKeys !== undefined ? selectedKeys : storedSelectedKeys;
    if (navType === NavType.SUPPLY && candidate.length > MAX_SELECTED_KEYS_FROM_STORAGE_SUPPLY) {
      return candidate.slice(0, MAX_SELECTED_KEYS_FROM_STORAGE_SUPPLY);
    }
    return candidate;
  }, [selectedKeys, storedSelectedKeys, navType]);

  const onSelectTree = (keys: Key[], info: TAny) => {
    const safeKeys =
      navType === NavType.SUPPLY && keys.length > MAX_SELECTED_KEYS_FROM_STORAGE_SUPPLY
        ? keys.slice(0, MAX_SELECTED_KEYS_FROM_STORAGE_SUPPLY)
        : keys;

    // Update Recoil state
    setTreeSelectedKeys((prev) => ({
      ...prev,
      [navType]: safeKeys,
    }));
    // Save to storage
    Storage.setSelectedTreeKey(JSON.stringify(safeKeys), navType);
    onSelect?.(safeKeys, info);
  };
  
  const onExpandTree = (keys: Key[], info: TAny) => {
    // Update Recoil state
    setTreeExpandedKeys((prev) => ({
      ...prev,
      [navType]: keys,
    }));
    // Save to storage
    Storage.setExpandedTreeKey(JSON.stringify(keys), navType);
    onExpand?.(keys, info);
  };

  // useEffect(() => {
  //   // Always fetch when navType changes, regardless of hasLoaded
  //   if (previousNavTypeRef.current !== null && previousNavTypeRef.current !== navType) {
  //     // Force fetch when navType changes
  //     fetchTreeData();
  //   } else if (!hasLoaded) {
  //     fetchTreeData();
  //   }
    
  //   previousNavTypeRef.current = navType;
  // }, [hasLoaded, navType, fetchTreeData]);

  return (
    <div className="py-4 px-1">
      {(router.pathname === paths.DEMAND_PLANNING) && (
        <div className="flex flex-row items-center">
          <div style={{ width: '10px', height: '10px', borderRadius: '10px', backgroundColor: 'green' }} />
          <div style={{ marginLeft: '0.5rem' }}>Demand Planning</div>
        </div>
      )}
      {loading ? (
        <SidebarShimmer />
      ) : (
        <Tree
          multiple={navType === NavType.SUPPLY}
          showLine
          blockNode
          virtual
          height={treeHeight}
          itemHeight={24}
          treeData={treeData}
          selectedKeys={finalSelected} // Controlled selection
          expandedKeys={expandedKeys} // Controlled expansion
          onSelect={onSelectTree}
          onExpand={onExpandTree}
          className="hover:bg-none"
        />
      )}
    </div>
  );
};

export default TreeNavigator;
