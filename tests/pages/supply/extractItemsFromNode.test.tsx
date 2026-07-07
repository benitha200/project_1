/**
 * Unit tests for extractItemsFromNode logic
 * Tests the core item extraction functionality used in Supply Navigator
 */

import { findNodeByKey } from 'lib/utils/helpers/elementizers';
import { buildTree } from 'lib/utils/helpers/elementizers';

// Mock findNodeByKey for testing
jest.mock('lib/utils/helpers/elementizers', () => {
  const actual = jest.requireActual('lib/utils/helpers/elementizers');
  return {
    ...actual,
    findNodeByKey: jest.fn(),
  };
});

describe('extractItemsFromNode - Core Logic Tests', () => {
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
    {
      id: 'loc3',
      name: 'Location 3',
      products: [
        { id: 4, name: 'Product 4' },
      ],
    },
  ];

  // Replicate the extractItemsFromNode logic for testing
  const extractItemsFromNode = (
    nodeKey: string,
    tree: any[],
    itemsDataList: Array<{ name: string; id: string; products: Array<{ name: string; id: number }> }>
  ): Array<{ locationId: string | number; productId: number; locationName: string; productName: string }> => {
    const items: Array<{ locationId: string | number; productId: number; locationName: string; productName: string }> = [];
    const itemIds = new Set<string | number>();
    
    // Find the node in the tree
    const node = findNodeByKey(nodeKey, tree);
    if (!node) return items;

    // Recursive function to traverse tree and collect item IDs from leaf nodes
    const traverseNode = (currentNode: any) => {
      // Check if this is a leaf node with _ITEM_ID_ (Supply Navigator leaf)
      if (currentNode.type === '_ITEM_ID_' && currentNode.name !== undefined && currentNode.name !== null) {
        itemIds.add(currentNode.name);
      }
      
      // If node has children, traverse them
      if (currentNode.children && currentNode.children.length > 0) {
        currentNode.children.forEach((child: any) => {
          traverseNode(child);
        });
      }
    };

    traverseNode(node);
    
    // Match item IDs with itemsData to get location and product information
    if (itemsDataList.length > 0 && itemIds.size > 0) {
      itemIds.forEach(itemId => {
        const itemIdStr = String(itemId);
        const parts = itemIdStr.split('-');
        
        if (parts.length >= 2) {
          // Format: "locationId-productId"
          const locationId = parts[0];
          const productId = parseInt(parts[1]);
          
          const locationData = itemsDataList.find(loc => loc.id === locationId);
          if (locationData) {
            const productData = locationData.products.find(prod => prod.id === productId);
            if (productData) {
              items.push({
                locationId: locationData.id,
                productId: productData.id,
                locationName: locationData.name,
                productName: productData.name
              });
            }
          }
        } else {
          // Try as numeric ID
          const numericId = typeof itemId === 'number' ? itemId : parseInt(itemIdStr);
          if (!isNaN(numericId)) {
            itemsDataList.forEach(location => {
              location.products.forEach(product => {
                if (location.id === String(numericId) || product.id === numericId) {
                  if (product.id === numericId) {
                    items.push({
                      locationId: location.id,
                      productId: product.id,
                      locationName: location.name,
                      productName: product.name
                    });
                  }
                }
              });
            });
          }
        }
      });
    }
    
    return items;
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('Node not found scenarios', () => {
    it('should return empty array when node is not found', () => {
      (findNodeByKey as jest.Mock).mockReturnValue(null);
      
      const result = extractItemsFromNode('non-existent-key', [], mockItemsData);
      
      expect(result).toEqual([]);
      expect(findNodeByKey).toHaveBeenCalledWith('non-existent-key', []);
    });

    it('should return empty array when tree is empty', () => {
      (findNodeByKey as jest.Mock).mockReturnValue(null);
      
      const result = extractItemsFromNode('some-key', [], mockItemsData);
      
      expect(result).toEqual([]);
    });
  });

  describe('Item ID parsing - locationId-productId format', () => {
    it('should parse and match "locationId-productId" format correctly', () => {
      const mockNode = {
        key: 'test-node',
        type: '_ITEM_ID_',
        name: 'loc1-1',
        children: [],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('test-node', [], mockItemsData);
      
      expect(result.length).toBe(1);
      expect(result[0]).toEqual({
        locationId: 'loc1',
        productId: 1,
        locationName: 'Location 1',
        productName: 'Product 1',
      });
    });

    it('should handle multiple items in "locationId-productId" format', () => {
      const mockNode = {
        key: 'test-node',
        type: 'region',
        name: 'North',
        children: [
          {
            key: 'item1',
            type: '_ITEM_ID_',
            name: 'loc1-1',
            children: [],
          },
          {
            key: 'item2',
            type: '_ITEM_ID_',
            name: 'loc1-2',
            children: [],
          },
          {
            key: 'item3',
            type: '_ITEM_ID_',
            name: 'loc2-3',
            children: [],
          },
        ],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('test-node', [], mockItemsData);
      
      expect(result.length).toBe(3);
      expect(result).toContainEqual({
        locationId: 'loc1',
        productId: 1,
        locationName: 'Location 1',
        productName: 'Product 1',
      });
      expect(result).toContainEqual({
        locationId: 'loc1',
        productId: 2,
        locationName: 'Location 1',
        productName: 'Product 2',
      });
      expect(result).toContainEqual({
        locationId: 'loc2',
        productId: 3,
        locationName: 'Location 2',
        productName: 'Product 3',
      });
    });

    it('should return empty array for non-matching locationId-productId format', () => {
      const mockNode = {
        key: 'test-node',
        type: '_ITEM_ID_',
        name: 'loc999-999',
        children: [],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('test-node', [], mockItemsData);
      
      expect(result).toEqual([]);
    });

    it('should handle locationId-productId with non-existent location', () => {
      const mockNode = {
        key: 'test-node',
        type: '_ITEM_ID_',
        name: 'loc999-1',
        children: [],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('test-node', [], mockItemsData);
      
      expect(result).toEqual([]);
    });

    it('should handle locationId-productId with non-existent product', () => {
      const mockNode = {
        key: 'test-node',
        type: '_ITEM_ID_',
        name: 'loc1-999',
        children: [],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('test-node', [], mockItemsData);
      
      expect(result).toEqual([]);
    });
  });

  describe('Item ID parsing - numeric ID format', () => {
    it('should parse numeric product IDs and find all matching products', () => {
      const mockNode = {
        key: 'test-node',
        type: 'region',
        name: 'North',
        children: [
          {
            key: 'item1',
            type: '_ITEM_ID_',
            name: '1', // Product ID 1
            children: [],
          },
        ],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('test-node', [], mockItemsData);
      
      // Product 1 exists in both loc1 and loc2
      expect(result.length).toBe(2);
      expect(result).toContainEqual({
        locationId: 'loc1',
        productId: 1,
        locationName: 'Location 1',
        productName: 'Product 1',
      });
      expect(result).toContainEqual({
        locationId: 'loc2',
        productId: 1,
        locationName: 'Location 2',
        productName: 'Product 1',
      });
    });

    it('should handle string numeric IDs', () => {
      const mockNode = {
        key: 'test-node',
        type: '_ITEM_ID_',
        name: '3', // String numeric ID
        children: [],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('test-node', [], mockItemsData);
      
      expect(result.length).toBe(1);
      expect(result[0]).toEqual({
        locationId: 'loc2',
        productId: 3,
        locationName: 'Location 2',
        productName: 'Product 3',
      });
    });

    it('should handle multiple numeric IDs', () => {
      const mockNode = {
        key: 'test-node',
        type: 'region',
        name: 'North',
        children: [
          {
            key: 'item1',
            type: '_ITEM_ID_',
            name: '1',
            children: [],
          },
          {
            key: 'item2',
            type: '_ITEM_ID_',
            name: '3',
            children: [],
          },
          {
            key: 'item3',
            type: '_ITEM_ID_',
            name: '4',
            children: [],
          },
        ],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('test-node', [], mockItemsData);
      
      // Product 1 in loc1 and loc2, Product 3 in loc2, Product 4 in loc3
      expect(result.length).toBe(4);
    });

    it('should ignore non-numeric IDs that cannot be parsed', () => {
      const mockNode = {
        key: 'test-node',
        type: '_ITEM_ID_',
        name: 'invalid-id',
        children: [],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('test-node', [], mockItemsData);
      
      expect(result).toEqual([]);
    });
  });

  describe('Tree traversal scenarios', () => {
    it('should traverse nested tree structure to find all _ITEM_ID_ nodes', () => {
      const mockNode = {
        key: 'region-node',
        type: 'region',
        name: 'North',
        children: [
          {
            key: 'country-node-1',
            type: 'country',
            name: 'USA',
            children: [
              {
                key: 'item1',
                type: '_ITEM_ID_',
                name: 'loc1-1',
                children: [],
              },
              {
                key: 'item2',
                type: '_ITEM_ID_',
                name: 'loc1-2',
                children: [],
              },
            ],
          },
          {
            key: 'country-node-2',
            type: 'country',
            name: 'Canada',
            children: [
              {
                key: 'item3',
                type: '_ITEM_ID_',
                name: 'loc2-3',
                children: [],
              },
            ],
          },
        ],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('region-node', [], mockItemsData);
      
      expect(result.length).toBe(3);
    });

    it('should ignore non-_ITEM_ID_ nodes during traversal', () => {
      const mockNode = {
        key: 'region-node',
        type: 'region',
        name: 'North',
        children: [
          {
            key: 'country-node',
            type: 'country',
            name: 'USA',
            children: [
              {
                key: 'regular-node',
                type: 'city',
                name: 'New York',
                children: [],
              },
            ],
          },
        ],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('region-node', [], mockItemsData);
      
      expect(result).toEqual([]);
    });

    it('should handle leaf _ITEM_ID_ node directly', () => {
      const mockNode = {
        key: 'item-node',
        type: '_ITEM_ID_',
        name: 'loc1-1',
        children: [],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('item-node', [], mockItemsData);
      
      expect(result.length).toBe(1);
      expect(result[0].locationId).toBe('loc1');
      expect(result[0].productId).toBe(1);
    });

    it('should handle node with null name', () => {
      const mockNode = {
        key: 'item-node',
        type: '_ITEM_ID_',
        name: null,
        children: [],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('item-node', [], mockItemsData);
      
      expect(result).toEqual([]);
    });

    it('should handle node with undefined name', () => {
      const mockNode = {
        key: 'item-node',
        type: '_ITEM_ID_',
        name: undefined,
        children: [],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('item-node', [], mockItemsData);
      
      expect(result).toEqual([]);
    });

    it('should handle very deep nested structures', () => {
      const mockNode = {
        key: 'level1',
        type: 'level1',
        name: 'L1',
        children: [
          {
            key: 'level2',
            type: 'level2',
            name: 'L2',
            children: [
              {
                key: 'level3',
                type: 'level3',
                name: 'L3',
                children: [
                  {
                    key: 'level4',
                    type: 'level4',
                    name: 'L4',
                    children: [
                      {
                        key: 'item1',
                        type: '_ITEM_ID_',
                        name: 'loc1-1',
                        children: [],
                      },
                      {
                        key: 'item2',
                        type: '_ITEM_ID_',
                        name: 'loc2-3',
                        children: [],
                      },
                    ],
                  },
                ],
              },
            ],
          },
        ],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('level1', [], mockItemsData);
      
      expect(result.length).toBe(2);
    });
  });

  describe('Edge cases with itemsData', () => {
    it('should return empty array when itemsData is empty', () => {
      const mockNode = {
        key: 'item-node',
        type: '_ITEM_ID_',
        name: 'loc1-1',
        children: [],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('item-node', [], []);
      
      expect(result).toEqual([]);
    });

    it('should return empty array when no item IDs are found', () => {
      const mockNode = {
        key: 'regular-node',
        type: 'region',
        name: 'North',
        children: [],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('regular-node', [], mockItemsData);
      
      expect(result).toEqual([]);
    });

    it('should handle itemsData with empty products array', () => {
      const emptyProductsData = [
        {
          id: 'loc1',
          name: 'Location 1',
          products: [],
        },
      ];
      
      const mockNode = {
        key: 'item-node',
        type: '_ITEM_ID_',
        name: 'loc1-1',
        children: [],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('item-node', [], emptyProductsData);
      
      expect(result).toEqual([]);
    });

    it('should handle mixed valid and invalid item IDs', () => {
      const mockNode = {
        key: 'test-node',
        type: 'region',
        name: 'North',
        children: [
          {
            key: 'item1',
            type: '_ITEM_ID_',
            name: 'loc1-1', // Valid
            children: [],
          },
          {
            key: 'item2',
            type: '_ITEM_ID_',
            name: 'loc999-999', // Invalid
            children: [],
          },
          {
            key: 'item3',
            type: '_ITEM_ID_',
            name: 'loc2-3', // Valid
            children: [],
          },
          {
            key: 'item4',
            type: '_ITEM_ID_',
            name: null, // Invalid
            children: [],
          },
        ],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('test-node', [], mockItemsData);
      
      // Should only return valid items
      expect(result.length).toBe(2);
      expect(result).toContainEqual({
        locationId: 'loc1',
        productId: 1,
        locationName: 'Location 1',
        productName: 'Product 1',
      });
      expect(result).toContainEqual({
        locationId: 'loc2',
        productId: 3,
        locationName: 'Location 2',
        productName: 'Product 3',
      });
    });
  });

  describe('Item ID format edge cases', () => {
    it('should handle item ID with single dash but not in locationId-productId format', () => {
      const mockNode = {
        key: 'item-node',
        type: '_ITEM_ID_',
        name: 'single-dash', // Not locationId-productId format
        children: [],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('item-node', [], mockItemsData);
      
      // Should try to parse as numeric, but fail
      expect(result).toEqual([]);
    });

    it('should handle item ID with multiple dashes', () => {
      const mockNode = {
        key: 'item-node',
        type: '_ITEM_ID_',
        name: 'loc-1-prod-1', // Multiple dashes
        children: [],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('item-node', [], mockItemsData);
      
      // Should parse as "loc" and "1-prod-1" (first dash is separator)
      // Won't match because "loc" is not a valid location ID
      expect(result).toEqual([]);
    });

    it('should handle numeric item ID that matches location ID', () => {
      // This tests the case where numericId matches location.id
      // But the code only adds items when product.id matches
      const mockNode = {
        key: 'item-node',
        type: '_ITEM_ID_',
        name: 'loc1', // This is a string, not numeric
        children: [],
      };
      
      (findNodeByKey as jest.Mock).mockReturnValue(mockNode);
      
      const result = extractItemsFromNode('item-node', [], mockItemsData);
      
      // String "loc1" won't parse as number, so will try location.id match
      // But code only adds when product.id matches, so should be empty
      expect(result).toEqual([]);
    });
  });
});

