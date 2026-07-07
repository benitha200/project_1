import React from 'react';
import { Row } from 'antd';

import { ITree, NavType, TAny } from 'lib/typings';
import SwitcherIcon from 'components/SwitcherIcon';
import Storage from "./Storage";

export const buildTree = (
  data,
  keys: string[],
  level = 0,
  parentKey = 'all-products',
  parentName: string | null = null,
  parentType: string | null = null,
  parentEntityType: string | null = null,
  disabled = false,
  colors = [
    "#01459a",
    "#176ab3",
    "#2d8fcc",
    "#44b5e6",
    "#6fd3ee",
    "#90e0ef",
    "#B0EAF4FF",
    "#C5F0F7FF",
    "#DEF4F8FF",
    "#DEF2F6FF",
  ]
): ITree[] => {
  // Ensure we only attempt to map over arrays
  if (!Array.isArray(data)) return [];
  if (level >= keys.length) return [];

  const currentKey = keys[level];
  const nextKey = keys[level + 1];

  return data.map((node, index): ITree => {
    // Use _VALUE_ if available (new format), fall back to name (backward compatibility)
    const nodeName = node._VALUE_ ?? node.name;
    
    const currentNodeKey = `${parentKey ? `${parentKey}-` : ''}${currentKey}-${nodeName}-${index}`;
    const color = (node.empty_history || disabled) ? "#bdbdbd" : colors[level % colors.length];
    
    // For Supply Navigator: _ITEM_ID_ nodes don't have entity_type field in API response (Planning items don't have entity types)
    // The API response for _ITEM_ID_ nodes only contains _VALUE_/name and empty_history, no entity_type field
    // For Demand Navigator: use entity_type from API response if available, or inherit from parent
    const isItemIdNode = currentKey === '_ITEM_ID_';
    // Always set entityType to null for _ITEM_ID_ nodes, regardless of what's in the API response
    const entityType = isItemIdNode ? null : (node.entity_type || parentEntityType || null);
    
    // Attribute name is now purely the branch key coming from the navigator config.
    // This makes the hierarchy fully driven by the selected navigator's attributes.
    const attributeName = currentKey;

    const children = buildTree(
      node[nextKey],
      keys,
      level + 1,
      currentNodeKey,
      nodeName,
      currentKey,
      entityType,
      disabled,
      colors
    );

    return {
      switcherIcon: <SwitcherIcon color={color} />,
      key: currentNodeKey,
      type: currentKey,
      entityType: entityType, // Store entity_type for use in selector building
      attributeName: attributeName, // Store attribute name
      title: nodeName,
      name: nodeName,
      disabled: node.empty_history,
      parent: parentKey
        ? { key: parentKey, type: parentType || '', name: parentName || '', entityType: parentEntityType }
        : undefined,
      children: children.length ? children : undefined,
    };
  });
};

export const findNodeByKey = (key: string, lines?: TAny) => {
  if (!lines) return null;
  
  for (const line of Object.values(lines)) {
    // @ts-ignore
    if (line.key === key) {
      return line;
    }
    // @ts-ignore
    if (line.children) {
      // @ts-ignore
      const found = findNodeByKey(key, line.children);
      if (found) return found;
    }
  }

  return null;
};

const capitalize = (value?: string | null) =>
  value ? value.charAt(0).toUpperCase() + value.slice(1) : '';

const getNodePath = (treeDataKey: string[], node: TAny, lines: TAny) => {
  const path: Record<string, Record<string, string>> = {};
  // Check if we're on supply / master planning page by checking the route
  const isSupplyPage = typeof window !== 'undefined' && (window.location.pathname?.includes('/supply') || window.location.pathname?.includes('/master-planning'));
  // For supply page, always use supply logic; otherwise use demand
  const isSupply = isSupplyPage;

  // Filter out structural branches to get only the actual entity-attribute branches
  const validBranches = treeDataKey?.filter(branch => 
    branch !== 'all-products' && branch !== '_ITEM_ID_'
  ) || [];

  // Build a mapping from branch index to entity-attribute pair
  const branchIndexMap: Array<{ entity: string; attribute: string }> = [];
  validBranches.forEach((branch) => {
    const parts = branch.split('.');
    if (parts.length > 1) {
      const entityRaw = parts[0];
      const entity = capitalize(entityRaw);
      const attribute = parts.slice(1).join('.');
      branchIndexMap.push({ entity, attribute });
    }
  });

  // Collect all nodes from selected node up to root (excluding _ITEM_ID_ and all-products)
  // Store them in order from leaf to root
  const nodePath: Array<{ node: TAny; attributeName: string }> = [];
  let current = node;
  
  while (current) {
    const { type, attributeName } = current;
    
    // Skip _ITEM_ID_ nodes - they are leaf nodes and should not be included
    if (type === '_ITEM_ID_') {
      current = current.parent ? findNodeByKey(current.parent.key, lines) : null;
      continue;
    }
    
    // Skip all-products root node
    if (type === 'all-products') {
      break;
    }
    
    if (attributeName) {
      nodePath.push({ node: current, attributeName });
    }
    
    current = current.parent ? findNodeByKey(current.parent.key, lines) : null;
  }

  // Map each node in the path to its corresponding branch by position
  // The path goes from leaf to root, so we reverse it to match branch order (root to leaf)
  // CRITICAL: Map by position only - don't check attribute names since same attribute can appear at multiple levels
  const reversedPath = nodePath.reverse();
  
  reversedPath.forEach(({ node: pathNode, attributeName: _attributeName }, index) => {
    // Map this node's position to the corresponding branch index
    // The tree structure matches the branch order, so position = branch index
    if (index < branchIndexMap.length) {
      const { entity, attribute: expectedAttribute } = branchIndexMap[index];
      
      // For supply, only include Product and Location
      if (isSupply && entity !== 'Product' && entity !== 'Location') {
        return;
      }
      
      // Map by position - trust that tree structure matches branch order
      // Use the expected attribute from branch config, not the node's attributeName
      // This ensures correct mapping even when same attribute appears at multiple levels
      if (pathNode.name) {
        if (!path[entity]) path[entity] = {};
        path[entity][expectedAttribute] = pathNode.name;
      }
    }
  });

  // Ensure all branches exist in the path (set to null if missing) based on the navigator branches.
  // This ensures the selector structure matches the navigator config exactly
  validBranches.forEach((branch) => {
    const parts = branch.split('.');
    let entity: string | null = null;
    let attribute: string;
    
    if (parts.length > 1) {
      const entityRaw = parts[0];
      entity = capitalize(entityRaw);
      attribute = parts.slice(1).join('.');
    } else {
      attribute = branch;
    }

    // For supply, only include Product and Location as a business rule
    if (isSupply && entity && entity !== 'Product' && entity !== 'Location') {
      return;
    }

    // If we have entity information, ensure it exists in path (set to null if missing)
    if (entity) {
      if (!path[entity]) {
        path[entity] = {};
      }
      // Only set to null if not already set (don't overwrite actual values)
      if (path[entity][attribute] === undefined) {
        path[entity][attribute] = null as unknown as string;
      }
    }
  });

  return path;
};

const _getExpandedKeys = (node: TAny, path: string[] = []): string[] => {
  if (!node?.children || node.children.length === 0) {
    return path;
  }

  const currentPath = [...path, node.key];
  return _getExpandedKeys(node.children[0], currentPath);
};

const _getLastChildKey = (node: TAny): string | null => {
  if (!node?.children || node.children.length === 0) {
    return node?.key || null;
  }
  return _getLastChildKey(node.children[0]);
};

export const getDefaultKeys = (treeData: TAny[]) => {
  if (!treeData || treeData.length === 0) {
    return { defaultSelected: [], defaultExpanded: [] };
  }

  // Only expand the first level (direct children of root "All" node)
  // Don't expand recursively - keep everything else collapsed
  const rootNode = treeData[0];
  const firstLevelChildren = rootNode?.children || [];
  const defaultExpanded = firstLevelChildren.map((child: TAny) => child.key).filter(Boolean);

  // No default selection - start with empty selection
  return {
    defaultSelected: [],
    defaultExpanded,
  };
};

export const handleTreeSelection = (
  treeDataKey: string[],
  key: string,
  lines: TAny
) => {
  if (!treeDataKey) {
    return null;
  }

  let node: TAny

  if (key) {
    node = findNodeByKey(key, lines);
  } else {
    const { defaultSelected } = getDefaultKeys(lines)
    node = findNodeByKey(defaultSelected[0], lines);
  }

  if (!node) {
    return null;
  }

  const path = getNodePath(treeDataKey, node, lines);
  return path;
};


export const getSelectorLines = (keys?: string, lines?: TAny, onSelect = false) => {
  // Check if we're on supply / master planning page
  const isSupplyPage = typeof window !== 'undefined' && (window.location.pathname?.includes('/supply') || window.location.pathname?.includes('/master-planning'));
  const isSupply = isSupplyPage;
  
  // Find the selected node to check if it's an _ITEM_ID_ node
  // This check MUST happen first, before any other logic
  const selectedNode = keys ? findNodeByKey(keys, lines) : null;
  
  // For demand navigator: if selected node is _ITEM_ID_ (last/leaf node), return just the item ID
  // This must return early to prevent falling through to handleTreeSelection
  if (!isSupply && selectedNode && selectedNode.type === '_ITEM_ID_') {
    // _ITEM_ID_ nodes now have string values like "L_SPARE+P_203759"
    // Return the string item ID directly - this is a leaf node
    return String(selectedNode.name);
  }
  
  const treeDataKey = Storage.getSelectedTreeItemBranches();
  
  // If branches are null, try to get them from the tree data structure as fallback
  if (!treeDataKey && lines) {
    // Try to infer branches from the tree structure
    // Reconstruct full branches (entity.attribute) from tree nodes when possible
    const firstNode = lines?.[0]?.children?.[0];
    if (firstNode) {
      const inferredBranches: string[] = [];
      let currentNode = firstNode;
      while (currentNode && currentNode.attributeName) {
        // Try to reconstruct full branch format (entity.attribute) if entityType is available
        if (currentNode.entityType && currentNode.attributeName) {
          const entity = currentNode.entityType.toLowerCase();
          const branch = `${entity}.${currentNode.attributeName}`;
          inferredBranches.push(branch);
        } else if (currentNode.attributeName) {
          // Fallback: use just attribute name (loses entity info, may cause issues with duplicate attributes)
          inferredBranches.push(currentNode.attributeName);
        }
        currentNode = currentNode.children?.[0];
      }
      if (inferredBranches.length > 0) {
        // Cache inferred branches to storage so subsequent clicks have them
        Storage.setSelectedTreeItemBranches(inferredBranches);
        // Use inferred branches temporarily
        const selection = handleTreeSelection(inferredBranches, keys!, lines!);
        return selection;
      }
    }
  }

  // Use navType-aware storage based on whether we're on supply page
  const navType = isSupply ? NavType.SUPPLY : NavType.DEMAND;
  const cachedSelection = Storage.getTreeSelection(navType);
  const isCachedNested =
    cachedSelection &&
    typeof cachedSelection === 'object' &&
    Object.values(cachedSelection).every((v) => typeof v === 'object' && v !== null);

  if (!onSelect && isCachedNested) {
    return cachedSelection;
  }

  const selection = handleTreeSelection(treeDataKey, keys!, lines!);
  
  if (selection) {
    // Remove 'all-products' from selection
    delete selection["all-products"];
    delete selection["All-products"];
    
    // For supply: remove 'item' and '_ITEM_ID_' (they're not part of selector)
    // For demand: remove 'item' and '_ITEM_ID_' from selector (only return ID if _ITEM_ID_ node is selected)
    delete selection["item"];
    delete selection["Item"];
    delete selection["_ITEM_ID_"];
  }

  return selection;
}

export const allProductsNode = {
  switcherIcon: () => <SwitcherIcon />,
  key: 'all-products',
  title: (
    <Row justify="space-between" align="middle">
      <div>All Sales</div>
    </Row>
  ),
  name: 'All Sales',
  selected: false,
  disabled: false,
  type: 'all-products'
} as TAny;