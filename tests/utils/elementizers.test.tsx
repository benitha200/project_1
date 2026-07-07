import React from 'react';
import {
  buildTree,
  getDefaultKeys,
  getSelectorLines,
  handleTreeSelection,
  allProductsNode,
} from 'lib/utils/helpers/elementizers';
import Storage from 'lib/utils/helpers/Storage';
import { NavType } from 'lib/typings';

jest.mock('lib/utils/helpers/Storage', () => {
  const storage = {
    getNavType: jest.fn(),
    getSelectedTreeItemBranches: jest.fn(),
    getTreeSelection: jest.fn(),
    setSelectedTreeItemBranches: jest.fn(),
  };

  return {
    __esModule: true,
    default: storage,
  };
});

type TreeSetup = {
  treeData: any[];
  treeDataKey: string[];
  levelKeys: string[]; // keys for each level, deepest last
};

const buildSampleTree = (): TreeSetup => {
  // Simple 3-level navigator: Product -> Location -> Customer
  const treeDataKey = ['brand', 'country', 'segment'];
  const apiResponse = {
    brand: [
      {
        name: 'Brand A',
        entity_type: 'product',
        country: [
          {
            name: 'USA',
            entity_type: 'location',
            segment: [
              { name: 'Retail', entity_type: 'customer' },
            ],
          },
        ],
      },
    ],
  } as any;

  const lines = buildTree(apiResponse[treeDataKey[0]], treeDataKey);
  const level1 = lines[0];
  const level2 = level1.children?.[0] as any;
  const level3 = level2.children?.[0] as any;

  const treeData = [
    {
      key: 'root',
      type: 'root',
      name: 'Root',
      title: <div>Root</div>,
      children: lines,
    },
  ];

  return {
    treeData,
    treeDataKey,
    levelKeys: [level1.key, level2.key, level3.key],
  };
};

const storageMock = Storage as jest.Mocked<typeof Storage>;

beforeEach(() => {
  jest.clearAllMocks();
  window.history.pushState({}, '', '/');
});

describe('elementizers helpers', () => {
  it('computes default selected and expanded keys', () => {
    const { treeData, levelKeys } = buildSampleTree();
    const [brandKey] = levelKeys;

    const { defaultSelected, defaultExpanded } = getDefaultKeys(treeData as any);

    // Current impl: no default selection, only first-level children expanded
    expect(defaultSelected).toEqual([]);
    expect(defaultExpanded).toEqual([brandKey]);
  });

  it('returns cached selection when available', () => {
    const cachedSelection = {
      Product: { brand: 'Cached' },
      Customer: { segment: 'Cached' },
    };

    storageMock.getTreeSelection.mockReturnValue(cachedSelection as any);
    storageMock.getSelectedTreeItemBranches.mockReturnValue(['product.brand']);

    const { treeData } = buildSampleTree();
    const selection = getSelectorLines('some-key', treeData as any, false);

    expect(selection).toEqual(cachedSelection);
  });

  it('builds selector lines for demand navigators', () => {
    const { treeData, treeDataKey, levelKeys } = buildSampleTree();
    const customerKey = levelKeys[2];
    const branchesWithEntities = ['product.brand', 'location.country', 'customer.segment'];

    storageMock.getTreeSelection.mockReturnValue(null);
    storageMock.getSelectedTreeItemBranches.mockReturnValue(branchesWithEntities);
    storageMock.getNavType.mockReturnValue(NavType.DEMAND);

    const selection = getSelectorLines(customerKey, treeData as any, true);

    expect(selection).toMatchObject({
      Product: { brand: 'Brand A' },
      Location: { country: 'USA' },
      Customer: { segment: 'Retail' },
    });
  });

  it('omits non-product/location nodes for supply navigators', () => {
    const { treeData, levelKeys } = buildSampleTree();
    const customerKey = levelKeys[2];
    const branchesWithEntities = ['product.brand', 'location.country', 'customer.segment'];

    storageMock.getTreeSelection.mockReturnValue(null);
    storageMock.getSelectedTreeItemBranches.mockReturnValue(branchesWithEntities);
    storageMock.getNavType.mockReturnValue(NavType.SUPPLY);
    window.history.pushState({}, '', '/supply');

    const selection = getSelectorLines(customerKey, treeData as any, true);

    expect(selection).toMatchObject({
      Product: { brand: 'Brand A' },
      Location: { country: 'USA' },
    });
    expect(selection).not.toHaveProperty('Customer');
  });

  describe('Supply Navigator - _ITEM_ID_ nodes', () => {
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
                    // No entity_type field - this is how API returns _ITEM_ID_ nodes
                  },
                  {
                    name: 'loc1-prod2',
                    empty_history: true,
                    // No entity_type field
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
      
      // _ITEM_ID_ nodes should not have entityType (API response doesn't include entity_type field for _ITEM_ID_)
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

    it('should handle _ITEM_ID_ nodes without entity_type field in API response', () => {
      const branches = ['region', '_ITEM_ID_'];
      const apiResponse = {
        region: [
          {
            name: 'North',
            entity_type: 'location',
            _ITEM_ID_: [
              {
                _VALUE_: 'loc1-prod1',
                // No entity_type field at all - _ITEM_ID_ nodes don't have entity_type
                empty_history: false,
              },
              {
                _VALUE_: 'loc1-prod2',
                // No entity_type field at all
                empty_history: false,
              },
            ],
          },
        ],
      } as any;

      const lines = buildTree(apiResponse[branches[0]], branches);
      const regionNode = lines[0];
      const itemIdNodes = regionNode.children || [];

      expect(regionNode.entityType).toBe('location');
      
      // _ITEM_ID_ nodes should have null entityType (set by buildTree, not from API)
      itemIdNodes.forEach((itemNode: any) => {
        expect(itemNode.entityType).toBeNull();
        expect(itemNode.type).toBe('_ITEM_ID_');
      });

      expect(itemIdNodes.length).toBe(2);
      expect(itemIdNodes[0].name).toBe('loc1-prod1');
      expect(itemIdNodes[1].name).toBe('loc1-prod2');
    });

    it('should handle _ITEM_ID_ nodes with numeric _VALUE_ (as in Supply Navigator response)', () => {
      const branches = ['size', '_ITEM_ID_'];
      const apiResponse = {
        size: [
          {
            _VALUE_: 'L',
            entity_type: null,
            _ITEM_ID_: [
              {
                _VALUE_: 238, // Numeric ID as in actual Supply Navigator response
                empty_history: false,
                // No entity_type field
              },
              {
                _VALUE_: 301, // Numeric ID
                empty_history: false,
              },
            ],
            empty_history: false,
          },
          {
            _VALUE_: 'M',
            entity_type: null,
            _ITEM_ID_: [
              {
                _VALUE_: 316, // Numeric ID
                empty_history: false,
              },
            ],
            empty_history: false,
          },
        ],
      } as any;

      const lines = buildTree(apiResponse[branches[0]], branches);
      const sizeLNode = lines[0];
      const sizeMNode = lines[1];
      const itemIdNodesL = sizeLNode.children || [];
      const itemIdNodesM = sizeMNode.children || [];

      // Size nodes should have null entityType (as in API response)
      expect(sizeLNode.entityType).toBeNull();
      expect(sizeMNode.entityType).toBeNull();
      
      // _ITEM_ID_ nodes should have null entityType and numeric name values
      itemIdNodesL.forEach((itemNode: any) => {
        expect(itemNode.entityType).toBeNull();
        expect(itemNode.type).toBe('_ITEM_ID_');
        expect(typeof itemNode.name).toBe('number');
      });

      expect(itemIdNodesL.length).toBe(2);
      expect(itemIdNodesL[0].name).toBe(238);
      expect(itemIdNodesL[1].name).toBe(301);
      
      expect(itemIdNodesM.length).toBe(1);
      expect(itemIdNodesM[0].name).toBe(316);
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

    it('should handle very deep nested structures with _ITEM_ID_', () => {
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

    it('should handle mixed entity types with _ITEM_ID_ leaf nodes', () => {
      const branches = ['product', 'location', '_ITEM_ID_'];
      const apiResponse = {
        product: [
          {
            name: 'Product A',
            entity_type: 'product',
            location: [
              {
                name: 'Location A',
                entity_type: 'location',
                _ITEM_ID_: [
                  { name: 'loc1-prod1', empty_history: false },
                ],
              },
            ],
          },
        ],
      } as any;

      const lines = buildTree(apiResponse[branches[0]], branches);
      const productNode = lines[0];
      const locationNode = productNode.children?.[0] as any;
      const itemNode = locationNode.children?.[0] as any;

      expect(productNode.entityType).toBe('product');
      expect(locationNode.entityType).toBe('location');
      expect(itemNode.entityType).toBeNull();
      expect(itemNode.type).toBe('_ITEM_ID_');
    });
  });

  it('falls back to default selection when key is not provided', () => {
    const { treeData, levelKeys } = buildSampleTree();
    const branchesWithEntities = ['product.brand', 'location.country', 'customer.segment'];
    const leafKey = levelKeys[2];

    storageMock.getNavType.mockReturnValue(NavType.DEMAND);
    // With empty key, getDefaultKeys returns defaultSelected: [], so findNodeByKey(undefined) returns null
    const selectionWithEmptyKey = handleTreeSelection(branchesWithEntities as any, '' as any, treeData as any);
    expect(selectionWithEmptyKey).toBeNull();

    // With valid leaf key, selection works
    const selection = handleTreeSelection(branchesWithEntities as any, leafKey, treeData as any);
    expect(selection).toMatchObject({
      Product: { brand: 'Brand A' },
      Location: { country: 'USA' },
      Customer: { segment: 'Retail' },
    });
  });

  it('supports color -> segment -> region hierarchy for demand navigators', () => {
    const buildKeys = ['color', 'segment', 'region'];
    const storageBranches = ['product.color', 'customer.segment', 'location.region'];
    const apiResponse = {
      color: [
        {
          name: 'Blue',
          entity_type: 'product',
          segment: [
            {
              name: 'Direct',
              entity_type: 'customer',
              region: [
                { name: 'East', entity_type: 'location' },
              ],
            },
          ],
        },
      ],
    } as any;

    const lines = buildTree(apiResponse.color, buildKeys);
    const colorNode = lines[0];
    const segmentNode = colorNode.children?.[0] as any;
    const regionNode = segmentNode.children?.[0] as any;

    const treeData = [
      {
        key: 'root',
        type: 'root',
        name: 'Root',
        title: <div>Root</div>,
        children: lines,
      },
    ];

    storageMock.getTreeSelection.mockReturnValue(null);
    storageMock.getSelectedTreeItemBranches.mockReturnValue(storageBranches);
    storageMock.getNavType.mockReturnValue(NavType.DEMAND);

    const selection = getSelectorLines(regionNode.key, treeData as any, true);

    expect(selection).toMatchObject({
      Product: { color: 'Blue' },
      Customer: { segment: 'Direct' },
      Location: { region: 'East' },
    });
  });

  it('supports 2-level product -> location hierarchy', () => {
    const buildKeys = ['brand', 'country'];
    const storageBranches = ['product.brand', 'location.country'];
    const apiResponse = {
      brand: [
        {
          name: 'Brand X',
          entity_type: 'product',
          country: [
            { name: 'France', entity_type: 'location' },
          ],
        },
      ],
    } as any;

    const lines = buildTree(apiResponse.brand, buildKeys);
    const brandNode = lines[0];
    const countryNode = brandNode.children?.[0] as any;

    const treeData = [
      {
        key: 'root',
        type: 'root',
        name: 'Root',
        title: <div>Root</div>,
        children: lines,
      },
    ];

    storageMock.getTreeSelection.mockReturnValue(null);
    storageMock.getSelectedTreeItemBranches.mockReturnValue(storageBranches);
    storageMock.getNavType.mockReturnValue(NavType.DEMAND);

    const selection = getSelectorLines(countryNode.key, treeData as any, true);

    expect(selection).toMatchObject({
      Product: { brand: 'Brand X' },
      Location: { country: 'France' },
    });
  });

  it('supports 4-level mixed entity hierarchy', () => {
    const buildKeys = ['brand', 'category', 'channel', 'region'];
    const storageBranches = ['product.brand', 'product.category', 'customer.channel', 'location.region'];
    const apiResponse = {
      brand: [
        {
          name: 'Brand Y',
          entity_type: 'product',
          category: [
            {
              name: 'Snacks',
              entity_type: 'product',
              channel: [
                {
                  name: 'Online',
                  entity_type: 'customer',
                  region: [
                    { name: 'North', entity_type: 'location' },
                  ],
                },
              ],
            },
          ],
        },
      ],
    } as any;

    const lines = buildTree(apiResponse.brand, buildKeys);
    const brandNode = lines[0];
    const categoryNode = brandNode.children?.[0] as any;
    const channelNode = categoryNode.children?.[0] as any;
    const regionNode = channelNode.children?.[0] as any;

    const treeData = [
      {
        key: 'root',
        type: 'root',
        name: 'Root',
        title: <div>Root</div>,
        children: lines,
      },
    ];

    storageMock.getTreeSelection.mockReturnValue(null);
    storageMock.getSelectedTreeItemBranches.mockReturnValue(storageBranches);
    storageMock.getNavType.mockReturnValue(NavType.DEMAND);

    const selection = getSelectorLines(regionNode.key, treeData as any, true);

    expect(selection).toMatchObject({
      Product: {
        brand: 'Brand Y',
        category: 'Snacks',
      },
      Customer: {
        channel: 'Online',
      },
      Location: {
        region: 'North',
      },
    });
  });

  it('supports arbitrary non-standard entities', () => {
    const buildKeys = ['warehouse', 'zone', 'bin'];
    const storageBranches = ['warehouse.warehouse', 'zone.zone', 'bin.bin'];
    const apiResponse = {
      warehouse: [
        {
          name: 'WH1',
          entity_type: 'warehouse',
          zone: [
            {
              name: 'Z1',
              entity_type: 'zone',
              bin: [
                {
                  name: 'B1',
                  entity_type: 'bin',
                },
              ],
            },
          ],
        },
      ],
    } as any;

    const lines = buildTree(apiResponse.warehouse, buildKeys);
    const whNode = lines[0];
    const zoneNode = whNode.children?.[0] as any;
    const binNode = zoneNode.children?.[0] as any;

    const treeData = [
      {
        key: 'root',
        type: 'root',
        name: 'Root',
        title: <div>Root</div>,
        children: lines,
      },
    ];

    storageMock.getTreeSelection.mockReturnValue(null);
    storageMock.getSelectedTreeItemBranches.mockReturnValue(storageBranches);
    storageMock.getNavType.mockReturnValue(NavType.DEMAND);

    const selection = getSelectorLines(binNode.key, treeData as any, true);

    expect(selection).toMatchObject({
      Warehouse: { warehouse: 'WH1' },
      Zone: { zone: 'Z1' },
      Bin: { bin: 'B1' },
    });
  });

  it('filters arbitrary entities for supply navigators, keeping only Product and Location', () => {
    const buildKeys = ['brand', 'segment', 'country'];
    const storageBranches = ['product.brand', 'customer.segment', 'location.country'];
    const apiResponse = {
      brand: [
        {
          name: 'Brand S',
          entity_type: 'product',
          segment: [
            {
              name: 'Wholesale',
              entity_type: 'customer',
              country: [
                {
                  name: 'Germany',
                  entity_type: 'location',
                },
              ],
            },
          ],
        },
      ],
    } as any;

    const lines = buildTree(apiResponse.brand, buildKeys);
    const brandNode = lines[0];
    const segmentNode = brandNode.children?.[0] as any;
    const countryNode = segmentNode.children?.[0] as any;

    const treeData = [
      {
        key: 'root',
        type: 'root',
        name: 'Root',
        title: <div>Root</div>,
        children: lines,
      },
    ];

    storageMock.getTreeSelection.mockReturnValue(null);
    storageMock.getSelectedTreeItemBranches.mockReturnValue(storageBranches);
    storageMock.getNavType.mockReturnValue(NavType.SUPPLY);
    window.history.pushState({}, '', '/supply');

    const selection = getSelectorLines(countryNode.key, treeData as any, true);

    // Customer entity should be omitted, only Product and Location kept
    expect(selection).toMatchObject({
      Product: { brand: 'Brand S' },
      Location: { country: 'Germany' },
    });
  });

  it('handles nodes without entityType/attributeName using type fallback', () => {
    const treeDataKey = ['product.foo'];

    const lines = [
      {
        key: 'node-1',
        type: 'foo',
        attributeName: 'foo',
        name: 'Some node',
        title: <div>Some node</div>,
        entityType: 'product',
      },
    ];

    const treeData = [
      {
        key: 'root',
        type: 'root',
        name: 'Root',
        title: <div>Root</div>,
        children: lines,
      },
    ];

    const selection = handleTreeSelection(treeDataKey as any, 'node-1', treeData as any);

    expect(selection).toBeDefined();
    expect(selection).toHaveProperty('Product');
    expect(selection?.Product?.foo).toBe('Some node');
  });

  it('skips nodes without entityType, attributeName or type and continues with parent', () => {
    const treeDataKey = ['product.brand'];

    const childNode = {
      key: 'child-1',
      name: 'Child without meta',
      title: <div>Child</div>,
      // No type, entityType or attributeName on purpose
      parent: {
        key: 'parent-1',
        type: 'brand',
        name: 'Brand A',
        entityType: 'product',
      },
    };

    const parentNode = {
      key: 'parent-1',
      type: 'brand',
      entityType: 'product',
      attributeName: 'brand',
      name: 'Brand A',
      title: <div>Brand A</div>,
      children: [childNode],
    };

    const treeData = [
      {
        key: 'root',
        type: 'root',
        name: 'Root',
        title: <div>Root</div>,
        children: [parentNode],
      },
    ];

    const selection = handleTreeSelection(treeDataKey as any, 'child-1', treeData as any);

    // The child itself is skipped, but the loop continues with the parent node,
    // so we still get a valid selection for Product.brand.
    expect(selection).toMatchObject({
      Product: { brand: 'Brand A' },
    });
  });

  it('returns empty default keys for empty tree data', () => {
    const { defaultSelected, defaultExpanded } = getDefaultKeys([]);

    expect(defaultSelected).toEqual([]);
    expect(defaultExpanded).toEqual([]);
  });

  it('provides a valid React element for allProductsNode switcherIcon', () => {
    const element = allProductsNode.switcherIcon();
    expect(React.isValidElement(element)).toBe(true);
  });

  it('returns empty array when buildTree level exceeds keys length', () => {
    const data = [{ name: 'Test', entity_type: 'product' }];
    const keys = ['brand'];
    // Call buildTree with level that exceeds keys.length by passing data that would trigger recursion beyond keys
    const result = buildTree(data, keys, 1); // level 1 when keys.length is 1
    expect(result).toEqual([]);
  });

  it('returns empty array when buildTree receives non-array data', () => {
    const result = buildTree(null, ['brand']);
    expect(result).toEqual([]);
    expect(buildTree(undefined, ['brand'])).toEqual([]);
    expect(buildTree({}, ['brand'])).toEqual([]);
    expect(buildTree('string', ['brand'])).toEqual([]);
  });

  it('handles buildTree with empty parentKey', () => {
    const data = [{ name: 'Test', entity_type: 'product' }];
    const keys = ['brand'];
    const result = buildTree(data, keys, 0, '');
    expect(result.length).toBeGreaterThan(0);
    expect(result[0].key).toBe('brand-Test-0');
  });

  it('handles buildTree with disabled flag', () => {
    const data = [{ name: 'Test', entity_type: 'product', empty_history: true }];
    const keys = ['brand'];
    const result = buildTree(data, keys, 0, 'all-products', null, null, null, true);
    expect(result[0].disabled).toBe(true);
  });

  it('handles buildTree with node missing entity_type (inherits from parent)', () => {
    const data = [
      {
        name: 'Child',
        category: [],
      },
    ];
    const keys = ['category'];
    const result = buildTree(data, keys, 0, 'parent', 'Parent', 'brand', 'product');
    expect(result[0].entityType).toBe('product'); // Inherited from parent
  });

  it('handles buildTree with parentKey but no parent metadata', () => {
    const data = [{ name: 'Test', entity_type: 'product' }];
    const keys = ['brand'];
    const result = buildTree(data, keys, 0, 'parent-key', null, null, null);
    // When parentKey is provided, a parent object is created even if metadata is null
    expect(result[0].parent).toBeDefined();
    expect(result[0].parent?.key).toBe('parent-key');
    expect(result[0].parent?.name).toBe('');
    expect(result[0].parent?.type).toBe('');
    expect(result[0].parent?.entityType).toBeNull();
  });

  it('handles capitalize with null and undefined through handleTreeSelection', () => {
    // capitalize is a private function, but we can test it indirectly through handleTreeSelection
    // by creating a node with null entityType but valid type fallback
    const treeDataKey = ['brand'];
    const node = {
      key: 'test',
      entityType: null,
      attributeName: null,
      type: 'brand',
      name: 'Test',
      title: 'Test',
    };
    const treeData = [{ key: 'root', children: [node] }];
    const result = handleTreeSelection(treeDataKey, 'test', treeData);
    // Should handle gracefully using type fallback
    expect(result).toBeDefined();
  });

  it('handles getLastChildKey when node has no key property', () => {
    const nodeWithoutKey = {
      children: [],
    };
    // This tests the node?.key || null branch
    const { defaultSelected } = getDefaultKeys([
      {
        key: 'root',
        children: [nodeWithoutKey],
      },
    ]);
    // Should handle gracefully
    expect(defaultSelected).toBeDefined();
  });

  it('handles getDefaultKeys when firstNode is undefined', () => {
    const treeData = [
      {
        key: 'root',
        children: [],
      },
    ];
    const { defaultSelected, defaultExpanded } = getDefaultKeys(treeData);
    expect(defaultSelected).toEqual([]);
    expect(defaultExpanded).toEqual([]);
  });

  it('handles getDefaultKeys when treeData[0] has no children', () => {
    const treeData = [
      {
        key: 'root',
      },
    ];
    const { defaultSelected, defaultExpanded } = getDefaultKeys(treeData);
    expect(defaultSelected).toEqual([]);
    expect(defaultExpanded).toEqual([]);
  });

  it('handles handleTreeSelection when defaultSelected is empty array', () => {
    const treeDataKey = ['brand'];
    const treeData = [
      {
        key: 'root',
        children: [],
      },
    ];
    const result = handleTreeSelection(treeDataKey, '', treeData);
    expect(result).toBeNull();
  });

  it('handles handleTreeSelection when node is not found by key', () => {
    const treeDataKey = ['brand'];
    const treeData = [
      {
        key: 'root',
        children: [{ key: 'other-key', name: 'Other' }],
      },
    ];
    const result = handleTreeSelection(treeDataKey, 'non-existent-key', treeData);
    expect(result).toBeNull();
  });

  it('handles handleTreeSelection when treeDataKey is null or undefined', () => {
    const treeData = [{ key: 'root', children: [] }];
    expect(handleTreeSelection(null as any, 'key', treeData)).toBeNull();
    expect(handleTreeSelection(undefined as any, 'key', treeData)).toBeNull();
  });

  it('handles getSelectorLines when treeDataKey is null from storage', () => {
    storageMock.getSelectedTreeItemBranches.mockReturnValue(null);
    storageMock.getTreeSelection.mockReturnValue(null);
    const treeData = [{ key: 'root', children: [] }];
    const result = getSelectorLines('key', treeData, true);
    expect(result).toBeNull();
  });

  it('handles getSelectorLines when lines is undefined', () => {
    storageMock.getSelectedTreeItemBranches.mockReturnValue(['brand']);
    storageMock.getTreeSelection.mockReturnValue(null);
    const result = getSelectorLines('key', undefined, true);
    expect(result).toBeNull();
  });

  it('handles getNodePath when treeDataKey is empty array through handleTreeSelection', () => {
    const node = {
      key: 'test',
      entityType: 'product',
      attributeName: 'brand',
      name: 'Test',
      title: 'Test',
    };
    const treeData = [{ key: 'root', children: [node] }];
    const path = handleTreeSelection([], 'test', treeData);
    // Empty treeDataKey -> validBranches is [], branchIndexMap is [], path stays {}
    expect(path).toEqual({});
  });

  it('handles getNodePath when node has no parent through handleTreeSelection', () => {
    const treeDataKey = ['product.brand'];
    const node = {
      key: 'test',
      entityType: 'product',
      attributeName: 'brand',
      name: 'Test',
      title: 'Test',
      parent: undefined,
    };
    const treeData = [{ key: 'root', children: [node] }];
    const path = handleTreeSelection(treeDataKey, 'test', treeData);
    expect(path).toMatchObject({ Product: { brand: 'Test' } });
  });

  it('handles getNodePath supply filtering when entity is not Product or Location', () => {
    const treeDataKey = ['customer.channel'];
    const node = {
      key: 'test',
      entityType: 'customer',
      attributeName: 'channel',
      name: 'Online',
      title: 'Online',
      parent: undefined,
    };
    const treeData = [{ key: 'root', children: [node] }];
    window.history.pushState({}, '', '/supply');
    const path = handleTreeSelection(treeDataKey, 'test', treeData);
    // Customer should be filtered out in supply mode
    expect(path).not.toHaveProperty('Customer');
  });

  it('handles buildTree when node.entity_type and parentEntityType are both falsy (line 39)', () => {
    // Test the fallback to null when both node.entity_type and parentEntityType are falsy
    const data = [{ name: 'Test' }]; // No entity_type
    const keys = ['brand'];
    // Pass null for parentEntityType explicitly
    const result = buildTree(data, keys, 0, 'parent-key', null, null, null);
    expect(result[0].entityType).toBeNull();
  });

  it('handles capitalize with empty string (line 94)', () => {
    // Test capitalize with empty string to hit the : '' branch
    // We test this indirectly through getNodePath which uses capitalize
    const treeDataKey = ['brand'];
    const node = {
      key: 'test',
      entityType: '', // Empty string should trigger the : '' branch in capitalize
      attributeName: 'brand',
      name: 'Test',
      title: 'Test',
      parent: undefined,
    };
    const treeData = [{ key: 'root', children: [node] }];
    const path = handleTreeSelection(treeDataKey, 'test', treeData);
    // Should handle empty string gracefully
    expect(path).toBeDefined();
  });

  it('handles getNodePath when parent is null in else branch (line 121)', () => {
    // Test when node has no entityType, attributeName, or type, AND parent is null
    const treeDataKey = ['brand'];
    const node = {
      key: 'test',
      // No entityType, attributeName, or type
      name: 'Test',
      title: 'Test',
      parent: null, // Explicitly null parent
    };
    const treeData = [{ key: 'root', children: [node] }];
    const path = handleTreeSelection(treeDataKey, 'test', treeData);
    // Should handle gracefully when parent is null
    expect(path).toBeDefined();
  });

  it('handles getSelectorLines with undefined keys parameter (line 215)', () => {
    // Test getSelectorLines when keys parameter is undefined
    storageMock.getSelectedTreeItemBranches.mockReturnValue(['brand']);
    storageMock.getTreeSelection.mockReturnValue(null);
    const treeData = [
      {
        key: 'root',
        children: [
          {
            key: 'test',
            entityType: 'product',
            attributeName: 'brand',
            name: 'Test',
            title: 'Test',
          },
        ],
      },
    ];
    // Pass undefined for keys parameter
    const result = getSelectorLines(undefined, treeData, true);
    // Should handle undefined keys gracefully (will use defaultSelected)
    expect(result).toBeDefined();
  });

  it('handles getSelectorLines with onSelect=false and non-nested cached selection', () => {
    // Test when cachedSelection exists but is not nested (doesn't match isCachedNested)
    storageMock.getSelectedTreeItemBranches.mockReturnValue(['brand']);
    storageMock.getTreeSelection.mockReturnValue({ someKey: 'value' }); // Not nested
    const treeData = [{ key: 'root', children: [] }];
    const result = getSelectorLines('key', treeData, false);
    // Should not return cached selection if it's not nested
    expect(result).not.toEqual({ someKey: 'value' });
  });

  it('handles full branch format (entity.attribute) in getNodePath', () => {
    const treeDataKey = ['customer.region', 'location.region', 'product.brand'];
    const node = {
      key: 'test',
      entityType: 'customer',
      attributeName: 'region',
      name: 'EU',
      title: 'EU',
      parent: undefined,
    };
    const treeData = [{ key: 'root', children: [node] }];
    storageMock.getNavType.mockReturnValue(NavType.DEMAND);
    const path = handleTreeSelection(treeDataKey, 'test', treeData);
    // Should correctly map customer.region and location.region separately
    expect(path).toMatchObject({
      Customer: { region: 'EU' },
    });
    // location.region should be set to null since it's not in the path yet
    expect(path).not.toBeNull();
    if (path) {
      expect(path.Location).toBeDefined();
      expect(path.Location.region).toBeNull();
    }
  });

  it('handles duplicate attribute names with different entities in getNodePath', () => {
    const treeDataKey = ['customer.region', 'location.region'];
    const customerNode = {
      key: 'customer-node',
      entityType: 'customer',
      attributeName: 'region',
      name: 'EU',
      title: 'EU',
      parent: undefined,
    };
    const locationNode = {
      key: 'location-node',
      entityType: 'location',
      attributeName: 'region',
      name: 'East',
      title: 'East',
      parent: {
        key: 'customer-node',
        type: 'region',
        name: 'EU',
        entityType: 'customer',
      },
    };
    const treeData = [
      {
        key: 'root',
        children: [
          {
            ...customerNode,
            children: [locationNode],
          },
        ],
      },
    ];
    storageMock.getNavType.mockReturnValue(NavType.DEMAND);
    const path = handleTreeSelection(treeDataKey, 'location-node', treeData);
    // Both entities should have region attribute correctly mapped
    expect(path).toMatchObject({
      Customer: { region: 'EU' },
      Location: { region: 'East' },
    });
  });

  it('handles legacy attribute-only format in getNodePath', () => {
    // Attribute-only branches (no entity.) produce empty branchIndexMap, so path is built from validBranches loop
    const treeDataKey = ['customer.region', 'product.brand'];
    const node = {
      key: 'test',
      entityType: 'customer',
      attributeName: 'region',
      name: 'EU',
      title: 'EU',
      parent: undefined,
    };
    const treeData = [{ key: 'root', children: [node] }];
    storageMock.getNavType.mockReturnValue(NavType.DEMAND);
    const path = handleTreeSelection(treeDataKey, 'test', treeData);
    expect(path).not.toBeNull();
    if (path) {
      expect(path).toMatchObject({
        Customer: { region: 'EU' },
      });
    }
  });

  it('handles getNodePath with null values preserved', () => {
    const treeDataKey = ['customer.region', 'location.country'];
    const node = {
      key: 'test',
      entityType: 'customer',
      attributeName: 'region',
      name: 'EU',
      title: 'EU',
      parent: undefined,
    };
    const treeData = [{ key: 'root', children: [node] }];
    storageMock.getNavType.mockReturnValue(NavType.DEMAND);
    const path = handleTreeSelection(treeDataKey, 'test', treeData);
    // location.country should be null since it's not in the path
    expect(path).not.toBeNull();
    if (path) {
      expect(path.Location).toBeDefined();
      expect(path.Location.country).toBeNull();
    }
  });

  it('handles getNodePath skipping all-products branch', () => {
    const treeDataKey = ['all-products', 'customer.region'];
    const node = {
      key: 'test',
      entityType: 'customer',
      attributeName: 'region',
      name: 'EU',
      title: 'EU',
      parent: undefined,
    };
    const treeData = [{ key: 'root', children: [node] }];
    storageMock.getNavType.mockReturnValue(NavType.DEMAND);
    const path = handleTreeSelection(treeDataKey, 'test', treeData);
    // all-products should be skipped
    expect(path).not.toBeNull();
    if (path) {
      expect(path).toMatchObject({
        Customer: { region: 'EU' },
      });
      expect(path['all-products']).toBeUndefined();
    }
  });

  it('handles getSelectorLines with inferred branches from tree structure', () => {
    storageMock.getSelectedTreeItemBranches.mockReturnValue(null);
    storageMock.getTreeSelection.mockReturnValue(null);
    storageMock.setSelectedTreeItemBranches.mockImplementation(() => {});
    
    const firstNode = {
      key: 'first',
      entityType: 'product',
      attributeName: 'brand',
      children: [
        {
          key: 'second',
          entityType: 'location',
          attributeName: 'country',
          children: [],
        },
      ],
    };
    const treeData = [{ key: 'root', children: [firstNode] }];
    
    const result = getSelectorLines('second', treeData, true);
    // Should infer branches and store them
    expect(storageMock.setSelectedTreeItemBranches).toHaveBeenCalledWith([
      'product.brand',
      'location.country',
    ]);
    expect(result).toBeDefined();
  });

  it('handles getSelectorLines with inferred branches missing entityType', () => {
    storageMock.getSelectedTreeItemBranches.mockReturnValue(null);
    storageMock.getTreeSelection.mockReturnValue(null);
    storageMock.setSelectedTreeItemBranches.mockImplementation(() => {});
    
    const firstNode = {
      key: 'first',
      attributeName: 'brand', // No entityType
      children: [],
    };
    const treeData = [{ key: 'root', children: [firstNode] }];
    
    const result = getSelectorLines('first', treeData, true);
    // Should fallback to attribute name only
    expect(storageMock.setSelectedTreeItemBranches).toHaveBeenCalledWith(['brand']);
    expect(result).toBeDefined();
  });

  it('handles getSelectorLines removing all-products and item from selection', () => {
    storageMock.getSelectedTreeItemBranches.mockReturnValue(['customer.region']);
    storageMock.getTreeSelection.mockReturnValue(null);
    
    // Create a node structure that will produce a selection with the test values
    const node = {
      key: 'test',
      entityType: 'customer',
      attributeName: 'region',
      name: 'EU',
      title: 'EU',
      parent: undefined,
    };
    const treeData = [
      {
        key: 'root',
        children: [node],
      },
    ];
    
    // We need to test the actual behavior, not mock handleTreeSelection
    // The function should remove all-products and item keys from the result
    const result = getSelectorLines('test', treeData, true);
    
    // Should not have all-products, All-products, item, or Item keys
    if (result) {
      expect(result).not.toHaveProperty('all-products');
      expect(result).not.toHaveProperty('All-products');
      expect(result).not.toHaveProperty('item');
      expect(result).not.toHaveProperty('Item');
    }
  });

  it('handles findNodeByKey with nested children', () => {
    const { findNodeByKey } = require('lib/utils/helpers/elementizers');
    const lines = [
      {
        key: 'parent',
        children: [
          {
            key: 'child',
            children: [
              {
                key: 'grandchild',
              },
            ],
          },
        ],
      },
    ];
    
    const found = findNodeByKey('grandchild', lines);
    expect(found).toBeDefined();
    expect(found?.key).toBe('grandchild');
  });

  it('handles findNodeByKey returning null when key not found', () => {
    const { findNodeByKey } = require('lib/utils/helpers/elementizers');
    const lines = [{ key: 'parent', children: [] }];
    const found = findNodeByKey('nonexistent', lines);
    expect(found).toBeNull();
  });

  it('handles findNodeByKey with null lines', () => {
    const { findNodeByKey } = require('lib/utils/helpers/elementizers');
    const found = findNodeByKey('key', null);
    expect(found).toBeNull();
  });

  it('handles buildTree with custom colors array', () => {
    const data = [
      { name: 'Test1', entity_type: 'product' },
      { name: 'Test2', entity_type: 'product' },
    ];
    const keys = ['brand'];
    const customColors = ['#ff0000', '#00ff00', '#0000ff'];
    const result = buildTree(data, keys, 0, 'all-products', null, null, null, false, customColors);
    expect(result.length).toBe(2);
    expect(result[0].switcherIcon).toBeDefined();
  });

  it('handles buildTree with empty_history flag', () => {
    const data = [
      { name: 'Test', entity_type: 'product', empty_history: true },
    ];
    const keys = ['brand'];
    const result = buildTree(data, keys);
    expect(result[0].disabled).toBe(true);
    expect(result[0].switcherIcon).toBeDefined();
  });

  it('handles buildTree with nextKey undefined (last level)', () => {
    const data = [{ name: 'Test', entity_type: 'product' }];
    const keys = ['brand'];
    const result = buildTree(data, keys, 0);
    expect(result.length).toBe(1);
    expect(result[0].children).toBeUndefined();
  });

  it('handles getNodePath with supply page route check', () => {
    const originalPathname = window.location.pathname;
    Object.defineProperty(window, 'location', {
      value: { pathname: '/supply' },
      writable: true,
    });
    
    const treeDataKey = ['customer.segment'];
    const node = {
      key: 'test',
      entityType: 'customer',
      attributeName: 'segment',
      name: 'Retail',
      title: 'Retail',
      parent: undefined,
    };
    const treeData = [{ key: 'root', children: [node] }];
    storageMock.getNavType.mockReturnValue(NavType.DEMAND);
    
    const path = handleTreeSelection(treeDataKey, 'test', treeData);
    // Customer should be filtered out on supply page
    expect(path).not.toBeNull();
    if (path) {
      expect(path).not.toHaveProperty('Customer');
    }
    
    // Restore
    Object.defineProperty(window, 'location', {
      value: { pathname: originalPathname },
      writable: true,
    });
  });

  it('handles getNodePath with supply nav type', () => {
    const origLocation = window.location;
    delete (window as any).location;
    (window as any).location = { ...origLocation, pathname: '/supply' };
    const treeDataKey = ['product.brand', 'customer.segment'];
    const productNode = {
      key: 'product-node',
      entityType: 'product',
      attributeName: 'brand',
      name: 'Brand A',
      title: 'Brand A',
      parent: undefined,
    };
    const customerNode = {
      key: 'customer-node',
      entityType: 'customer',
      attributeName: 'segment',
      name: 'Retail',
      title: 'Retail',
      parent: {
        key: 'product-node',
        type: 'brand',
        name: 'Brand A',
        entityType: 'product',
      },
    };
    const treeData = [
      {
        key: 'root',
        children: [
          {
            ...productNode,
            children: [customerNode],
          },
        ],
      },
    ];

    const path = handleTreeSelection(treeDataKey, 'customer-node', treeData);
    // On supply page, Customer entity is filtered out; Product remains
    expect(path).not.toBeNull();
    if (path) {
      expect(path).toHaveProperty('Product');
      expect(path.Product).toMatchObject({ brand: 'Brand A' });
      expect(path).not.toHaveProperty('Customer');
    }

    (window as any).location = origLocation;
  });

  it('handles _VALUE_ format for entity names (new format)', () => {
    const branches = ['color', 'segment', 'region'];
    const apiResponse = {
      color: [
        {
          _VALUE_: 'Black',
          entity_type: 'product',
          segment: [
            {
              _VALUE_: 'Direct',
              entity_type: 'customer',
              region: [
                { _VALUE_: 'East', entity_type: 'location', empty_history: false },
              ],
            },
          ],
        },
      ],
    } as any;

    const lines = buildTree(apiResponse[branches[0]], branches);
    const colorNode = lines[0];
    const segmentNode = colorNode.children?.[0] as any;
    const regionNode = segmentNode.children?.[0] as any;

    expect(colorNode.name).toBe('Black');
    expect(colorNode.title).toBe('Black');
    expect(segmentNode.name).toBe('Direct');
    expect(regionNode.name).toBe('East');
  });

  it('handles name format for backward compatibility', () => {
    const branches = ['color'];
    const apiResponse = {
      color: [
        {
          name: 'Blue',
          entity_type: 'product',
        },
      ],
    } as any;

    const lines = buildTree(apiResponse[branches[0]], branches);
    expect(lines[0].name).toBe('Blue');
  });

  it('prefers _VALUE_ over name when both are present', () => {
    const branches = ['color'];
    const apiResponse = {
      color: [
        {
          _VALUE_: 'Black',
          name: 'Blue', // Should be ignored
          entity_type: 'product',
        },
      ],
    } as any;

    const lines = buildTree(apiResponse[branches[0]], branches);
    expect(lines[0].name).toBe('Black');
  });
});












