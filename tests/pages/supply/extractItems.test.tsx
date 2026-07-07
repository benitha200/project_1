import React from 'react';
import { render, screen, waitFor, act } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
import {
  buildTree,
  findNodeByKey,
} from 'lib/utils/helpers/elementizers';
import Storage from 'lib/utils/helpers/Storage';
import { NavType } from 'lib/typings';

// Mock Storage
jest.mock('lib/utils/helpers/Storage', () => {
  const storage = {
    getNavType: jest.fn(() => NavType.SUPPLY),
    getSelectedTreeItemBranches: jest.fn(),
    getTreeSelection: jest.fn(),
    setSelectedTreeItemBranches: jest.fn(),
    setTreeSelection: jest.fn(),
    setSelectedTreeKey: jest.fn(),
  };

  return {
    __esModule: true,
    default: storage,
  };
});

// Mock the extractItemsFromNode function by creating a test helper
// Since it's inside the component, we'll test it through integration tests
// and also create unit tests for the tree traversal logic

describe('Supply Navigator - Item Extraction', () => {
  const storageMock = Storage as jest.Mocked<typeof Storage>;

  beforeEach(() => {
    jest.clearAllMocks();
    storageMock.getNavType.mockReturnValue(NavType.SUPPLY);
    window.history.pushState({}, '', '/supply');
  });

  describe('buildTree with _ITEM_ID_ nodes', () => {
    it('should build tree with _ITEM_ID_ leaf nodes without entity_type', () => {
      const branches = ['region', 'country', '_ITEM_ID_'];
      const apiResponse = {
        region: [
          {
            name: 'North',
            entity_type: 'location',
            country: [
              {
                name: 'USA',
                entity_type: 'location',
                _ITEM_ID_: [
                  {
                    name: 'loc1-prod1',
                    empty_history: false,
                    // No entity_type for _ITEM_ID_ nodes
                  },
                  {
                    name: 'loc1-prod2',
                    empty_history: true,
                  },
                ],
              },
            ],
          },
        ],
      } as any;

      const lines = buildTree(apiResponse[branches[0]], branches);
      const regionNode = lines[0];
      const countryNode = regionNode.children?.[0] as any;
      const itemIdNodes = countryNode.children || [];

      expect(regionNode.entityType).toBe('location');
      expect(countryNode.entityType).toBe('location');
      
      // _ITEM_ID_ nodes should not have entityType
      itemIdNodes.forEach((itemNode: any) => {
        expect(itemNode.entityType).toBeNull();
        expect(itemNode.type).toBe('_ITEM_ID_');
      });

      expect(itemIdNodes.length).toBe(2);
      expect(itemIdNodes[0].name).toBe('loc1-prod1');
      expect(itemIdNodes[0].disabled).toBe(false);
      expect(itemIdNodes[1].name).toBe('loc1-prod2');
      expect(itemIdNodes[1].disabled).toBe(true); // empty_history = true
    });

    it('should handle _ITEM_ID_ nodes with empty_history property', () => {
      const branches = ['brand', '_ITEM_ID_'];
      const apiResponse = {
        brand: [
          {
            name: 'Brand A',
            entity_type: 'product',
            _ITEM_ID_: [
              {
                name: '123',
                empty_history: true,
              },
              {
                name: '456',
                empty_history: false,
              },
            ],
          },
        ],
      } as any;

      const lines = buildTree(apiResponse[branches[0]], branches);
      const brandNode = lines[0];
      const itemNodes = brandNode.children || [];

      expect(itemNodes.length).toBe(2);
      expect(itemNodes[0].disabled).toBe(true);
      expect(itemNodes[1].disabled).toBe(false);
      expect(itemNodes[0].entityType).toBeNull();
      expect(itemNodes[1].entityType).toBeNull();
    });

    it('should preserve item ID value in _ITEM_ID_ node name', () => {
      const branches = ['_ITEM_ID_'];
      const apiResponse = {
        _ITEM_ID_: [
          { name: 'loc1-prod1', empty_history: false },
          { name: 'loc2-prod1', empty_history: false },
          { name: '999', empty_history: false },
        ],
      } as any;

      const lines = buildTree(apiResponse[branches[0]], branches);

      expect(lines.length).toBe(3);
      expect(lines[0].name).toBe('loc1-prod1');
      expect(lines[1].name).toBe('loc2-prod1');
      expect(lines[2].name).toBe('999');
      lines.forEach((node: any) => {
        expect(node.type).toBe('_ITEM_ID_');
        expect(node.entityType).toBeNull();
      });
    });
  });

  describe('findNodeByKey', () => {
    it('should find node by key in simple tree', () => {
      const branches = ['region', '_ITEM_ID_'];
      const apiResponse = {
        region: [
          {
            name: 'North',
            entity_type: 'location',
            _ITEM_ID_: [
              { name: 'item1', empty_history: false },
            ],
          },
        ],
      } as any;

      const lines = buildTree(apiResponse[branches[0]], branches);
      const treeData = [{ key: 'root', children: lines }];

      const regionNode = findNodeByKey(lines[0].key, treeData as any);
      expect(regionNode).toBeTruthy();
      expect(regionNode?.name).toBe('North');

      const itemNode = findNodeByKey(lines[0].children?.[0]?.key || '', treeData as any);
      expect(itemNode).toBeTruthy();
      expect(itemNode?.name).toBe('item1');
      expect(itemNode?.type).toBe('_ITEM_ID_');
    });

    it('should return null when node not found', () => {
      const treeData = [{ key: 'root', children: [] }];
      const result = findNodeByKey('non-existent-key', treeData as any);
      expect(result).toBeNull();
    });

    it('should find node in nested tree structure', () => {
      const branches = ['region', 'country', '_ITEM_ID_'];
      const apiResponse = {
        region: [
          {
            name: 'North',
            entity_type: 'location',
            country: [
              {
                name: 'USA',
                entity_type: 'location',
                _ITEM_ID_: [
                  { name: 'item1', empty_history: false },
                  { name: 'item2', empty_history: false },
                ],
              },
            ],
          },
        ],
      } as any;

      const lines = buildTree(apiResponse[branches[0]], branches);
      const treeData = [{ key: 'root', children: lines }];

      const regionNode = lines[0];
      const countryNode = regionNode.children?.[0] as any;
      const itemNode1 = countryNode.children?.[0] as any;

      const found = findNodeByKey(itemNode1.key, treeData as any);
      expect(found).toBeTruthy();
      expect(found?.name).toBe('item1');
      expect(found?.type).toBe('_ITEM_ID_');
    });
  });

  describe('Item ID parsing and matching', () => {
    const mockItemsData = [
      {
        id: 'loc1',
        name: 'Location 1',
        products: [
          { id: 1, name: 'Product 1' },
          { id: 2, name: 'Product 2' },
        ],
      },
      {
        id: 'loc2',
        name: 'Location 2',
        products: [
          { id: 1, name: 'Product 1' },
          { id: 3, name: 'Product 3' },
        ],
      },
    ];

    // Helper function to simulate extractItemsFromNode logic
    const extractItemsFromItemIds = (
      itemIds: (string | number)[],
      itemsData: typeof mockItemsData
    ) => {
      const items: Array<{
        locationId: string | number;
        productId: number;
        locationName: string;
        productName: string;
      }> = [];

      itemIds.forEach((itemId) => {
        const itemIdStr = String(itemId);
        const parts = itemIdStr.split('-');

        if (parts.length >= 2) {
          // Format: "locationId-productId"
          const locationId = parts[0];
          const productId = parseInt(parts[1]);

          const locationData = itemsData.find((loc) => loc.id === locationId);
          if (locationData) {
            const productData = locationData.products.find(
              (prod) => prod.id === productId
            );
            if (productData) {
              items.push({
                locationId: locationData.id,
                productId: productData.id,
                locationName: locationData.name,
                productName: productData.name,
              });
            }
          }
        } else {
          // Try as numeric ID
          const numericId =
            typeof itemId === 'number' ? itemId : parseInt(itemIdStr);
          if (!isNaN(numericId)) {
            itemsData.forEach((location) => {
              location.products.forEach((product) => {
                if (location.id === String(numericId) || product.id === numericId) {
                  if (product.id === numericId) {
                    items.push({
                      locationId: location.id,
                      productId: product.id,
                      locationName: location.name,
                      productName: product.name,
                    });
                  }
                }
              });
            });
          }
        }
      });

      return items;
    };

    it('should parse item ID in "locationId-productId" format', () => {
      const itemIds = ['loc1-1', 'loc1-2', 'loc2-3'];
      const items = extractItemsFromItemIds(itemIds, mockItemsData);

      expect(items.length).toBe(3);
      expect(items[0]).toEqual({
        locationId: 'loc1',
        productId: 1,
        locationName: 'Location 1',
        productName: 'Product 1',
      });
      expect(items[1]).toEqual({
        locationId: 'loc1',
        productId: 2,
        locationName: 'Location 1',
        productName: 'Product 2',
      });
      expect(items[2]).toEqual({
        locationId: 'loc2',
        productId: 3,
        locationName: 'Location 2',
        productName: 'Product 3',
      });
    });

    it('should handle numeric product IDs', () => {
      const itemIds = [1, 2, 3];
      const items = extractItemsFromItemIds(itemIds, mockItemsData);

      // Should find all products with matching IDs across all locations
      expect(items.length).toBe(4); // Product 1 in loc1, Product 2 in loc1, Product 1 in loc2, Product 3 in loc2
      expect(items.some((item) => item.productId === 1 && item.locationId === 'loc1')).toBe(true);
      expect(items.some((item) => item.productId === 2 && item.locationId === 'loc1')).toBe(true);
      expect(items.some((item) => item.productId === 1 && item.locationId === 'loc2')).toBe(true);
      expect(items.some((item) => item.productId === 3 && item.locationId === 'loc2')).toBe(true);
    });

    it('should handle string numeric IDs', () => {
      const itemIds = ['1', '2'];
      const items = extractItemsFromItemIds(itemIds, mockItemsData);

      expect(items.length).toBeGreaterThan(0);
      items.forEach((item) => {
        expect([1, 2]).toContain(item.productId);
      });
    });

    it('should return empty array for non-matching item IDs', () => {
      const itemIds = ['loc999-999', 'nonexistent'];
      const items = extractItemsFromItemIds(itemIds, mockItemsData);

      expect(items.length).toBe(0);
    });

    it('should handle item IDs with multiple dashes', () => {
      const itemIds = ['loc-1-prod-1', 'loc-2-prod-2'];
      const items = extractItemsFromItemIds(itemIds, mockItemsData);

      // Should parse as "loc" and "1-prod-1" (first dash is separator)
      expect(items.length).toBe(0); // Won't match because of format
    });

    it('should handle empty itemsData array', () => {
      const itemIds = ['loc1-1'];
      const items = extractItemsFromItemIds(itemIds, []);

      expect(items.length).toBe(0);
    });

    it('should handle empty itemIds array', () => {
      const items = extractItemsFromItemIds([], mockItemsData);

      expect(items.length).toBe(0);
    });
  });

  describe('Tree traversal for _ITEM_ID_ nodes', () => {
    // Helper to simulate tree traversal
    const traverseAndCollectItemIds = (node: any): (string | number)[] => {
      const itemIds: (string | number)[] = [];

      const traverse = (currentNode: any) => {
        if (currentNode.type === '_ITEM_ID_' && currentNode.name !== undefined && currentNode.name !== null) {
          itemIds.push(currentNode.name);
        }

        if (currentNode.children && currentNode.children.length > 0) {
          currentNode.children.forEach((child: any) => {
            traverse(child);
          });
        }
      };

      traverse(node);
      return itemIds;
    };

    it('should collect item IDs from leaf _ITEM_ID_ nodes', () => {
      const branches = ['region', '_ITEM_ID_'];
      const apiResponse = {
        region: [
          {
            name: 'North',
            entity_type: 'location',
            _ITEM_ID_: [
              { name: 'loc1-1', empty_history: false },
              { name: 'loc1-2', empty_history: false },
            ],
          },
        ],
      } as any;

      const lines = buildTree(apiResponse[branches[0]], branches);
      const regionNode = lines[0];

      const itemIds = traverseAndCollectItemIds(regionNode);
      expect(itemIds).toEqual(['loc1-1', 'loc1-2']);
    });

    it('should collect item IDs from nested tree structure', () => {
      const branches = ['region', 'country', '_ITEM_ID_'];
      const apiResponse = {
        region: [
          {
            name: 'North',
            entity_type: 'location',
            country: [
              {
                name: 'USA',
                entity_type: 'location',
                _ITEM_ID_: [
                  { name: 'loc1-1', empty_history: false },
                ],
              },
              {
                name: 'Canada',
                entity_type: 'location',
                _ITEM_ID_: [
                  { name: 'loc2-1', empty_history: false },
                  { name: 'loc2-2', empty_history: false },
                ],
              },
            ],
          },
        ],
      } as any;

      const lines = buildTree(apiResponse[branches[0]], branches);
      const regionNode = lines[0];

      const itemIds = traverseAndCollectItemIds(regionNode);
      expect(itemIds).toEqual(['loc1-1', 'loc2-1', 'loc2-2']);
    });

    it('should ignore non-_ITEM_ID_ nodes', () => {
      const branches = ['region', 'country'];
      const apiResponse = {
        region: [
          {
            name: 'North',
            entity_type: 'location',
            country: [
              { name: 'USA', entity_type: 'location' },
            ],
          },
        ],
      } as any;

      const lines = buildTree(apiResponse[branches[0]], branches);
      const regionNode = lines[0];

      const itemIds = traverseAndCollectItemIds(regionNode);
      expect(itemIds).toEqual([]);
    });

    it('should handle nodes with null or undefined name', () => {
      const branches = ['region', '_ITEM_ID_'];
      const apiResponse = {
        region: [
          {
            name: 'North',
            entity_type: 'location',
            _ITEM_ID_: [
              { name: 'loc1-1', empty_history: false },
              { name: null, empty_history: false },
              { name: undefined, empty_history: false },
            ],
          },
        ],
      } as any;

      const lines = buildTree(apiResponse[branches[0]], branches);
      const regionNode = lines[0];

      const itemIds = traverseAndCollectItemIds(regionNode);
      // Should only collect valid item IDs
      expect(itemIds).toContain('loc1-1');
      expect(itemIds.length).toBe(1);
    });

    it('should handle mixed node types in tree', () => {
      const branches = ['region', 'country', '_ITEM_ID_'];
      const apiResponse = {
        region: [
          {
            name: 'North',
            entity_type: 'location',
            country: [
              {
                name: 'USA',
                entity_type: 'location',
                _ITEM_ID_: [
                  { name: 'loc1-1', empty_history: false },
                ],
              },
            ],
          },
        ],
      } as any;

      const lines = buildTree(apiResponse[branches[0]], branches);
      const regionNode = lines[0];

      const itemIds = traverseAndCollectItemIds(regionNode);
      expect(itemIds).toEqual(['loc1-1']);
    });
  });

  describe('Edge cases and error handling', () => {
    it('should handle tree with no children', () => {
      const branches = ['region'];
      const apiResponse = {
        region: [
          {
            name: 'North',
            entity_type: 'location',
          },
        ],
      } as any;

      const lines = buildTree(apiResponse[branches[0]], branches);
      expect(lines.length).toBe(1);
      expect(lines[0].children).toBeUndefined();
    });

    it('should handle empty array in API response', () => {
      const branches = ['region', '_ITEM_ID_'];
      const apiResponse = {
        region: [],
      } as any;

      const lines = buildTree(apiResponse[branches[0]], branches);
      expect(lines.length).toBe(0);
    });

    it('should handle _ITEM_ID_ nodes at root level', () => {
      const branches = ['_ITEM_ID_'];
      const apiResponse = {
        _ITEM_ID_: [
          { name: 'item1', empty_history: false },
          { name: 'item2', empty_history: false },
        ],
      } as any;

      const lines = buildTree(apiResponse[branches[0]], branches);
      expect(lines.length).toBe(2);
      lines.forEach((node: any) => {
        expect(node.type).toBe('_ITEM_ID_');
        expect(node.entityType).toBeNull();
      });
    });

    it('should handle very deep nested structures', () => {
      const branches = ['level1', 'level2', 'level3', 'level4', '_ITEM_ID_'];
      const apiResponse = {
        level1: [
          {
            name: 'L1',
            entity_type: 'location',
            level2: [
              {
                name: 'L2',
                entity_type: 'location',
                level3: [
                  {
                    name: 'L3',
                    entity_type: 'location',
                    level4: [
                      {
                        name: 'L4',
                        entity_type: 'location',
                        _ITEM_ID_: [
                          { name: 'deep-item', empty_history: false },
                        ],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      } as any;

      const lines = buildTree(apiResponse[branches[0]], branches);
      const deepNode = lines[0].children?.[0].children?.[0].children?.[0].children?.[0] as any;

      expect(deepNode).toBeTruthy();
      expect(deepNode.type).toBe('_ITEM_ID_');
      expect(deepNode.name).toBe('deep-item');
      expect(deepNode.entityType).toBeNull();
    });
  });
});

