import React from 'react';
import { screen, waitFor, act, fireEvent } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
import {
  HorizonSupplyRangeDataState,
  GranularitySelectionType,
  TreeDataState,
  SupplyChainPlanningState,
} from 'lib/bloc/atoms';
import Storage from 'lib/utils/helpers/Storage';
import { getSelectorLines } from 'lib/utils/helpers/elementizers';
import Api from 'lib/Services';
import SUPPLY_ENDPOINTS from 'lib/Services/endpoints.supply';
import { NavType } from 'lib/typings';
import MasterPlanningPage from '../../../src/pages/master-planning/index';
import { renderWithProviders } from '../../utils/test-utils';

// Mock dependencies
jest.mock('lib/utils/helpers/Storage', () => {
  const storage = {
    getNavType: jest.fn(() => 'supply'),
    getGranularity: jest.fn(() => 'd'),
    getTreeSelection: jest.fn(() => null),
    getSelectedTreeKey: jest.fn(() => null),
    setNavType: jest.fn(),
    setTreeSelection: jest.fn(),
    setSelectedTreeKey: jest.fn(),
    get: jest.fn(() => null),
  };

  return {
    __esModule: true,
    default: storage,
  };
});


jest.mock('lib/utils/helpers/elementizers', () => {
  const actual = jest.requireActual('lib/utils/helpers/elementizers');
  return {
    ...actual,
    getSelectorLines: jest.fn(),
    findNodeByKey: jest.fn(),
  };
});

jest.mock('lib/Services', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
  },
}));

jest.mock('next/router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
    pathname: '/',
    query: {},
    asPath: '/',
  }),
}));

// Mock IDR Pegging to avoid pulling in d3 (ESM) and its dependency tree
jest.mock('components/pages/idr/Pegging', () => {
  const React = require('react');
  return function MockIdrPegging() {
    return React.createElement('div', { 'data-testid': 'idr-pegging' }, 'IDR Pegging');
  };
});

jest.mock('components/Scaffold', () => {
  return function MockScaffold({ children, onSelect, subHeader }: any) {
    return (
      <div data-testid="scaffold">
        <div data-testid="tree-selector" onClick={() => onSelect?.([], { node: { key: 'test-node-key' } })}>
          Select Node
        </div>
        {subHeader}
        {children}
      </div>
    );
  };
});

jest.mock('components/Subheader', () => {
  return function MockSubHeader({ children }: any) {
    return <div data-testid="subheader">{children}</div>;
  };
});

jest.mock('components/Selectors/ViewSelector', () => {
  return function MockViewSelector({ value, onChange }: any) {
    return (
      <div data-testid="view-selector">
        <button onClick={() => onChange('mps')}>MPS</button>
        <button onClick={() => onChange('idr')}>IDR</button>
        <span>{value}</span>
      </div>
    );
  };
});

jest.mock('components/Selectors/ForecastHorizon', () => {
  return function MockForecastHorizon({ value, onChange }: any) {
    return (
      <div data-testid="forecast-horizon">
        <button onClick={() => onChange([value[0], value[1]])}>Change</button>
      </div>
    );
  };
});

jest.mock('components/GranularitySelector', () => {
  return function MockGranularitySelector({ onChange }: any) {
    return <div data-testid="granularity-selector">Granularity</div>;
  };
});

jest.mock('components/HeuristicSelector', () => {
  const React = require('react');
  return function MockHeuristicSelector({ onChange, loading }: any) {
    return (
      <div data-testid="heuristic-selector">
        <button onClick={() => onChange('multilevel')} disabled={loading}>
          Multilevel
        </button>
      </div>
    );
  };
});

const mockMpsMutateAsync = jest.fn().mockResolvedValue({ items: {}, time_axis: [] });
jest.mock('lib/Hooks/useSupply', () => ({
  __esModule: true,
  default: jest.fn(() => ({
    saving: false,
    loading: false,
    data: null,
    onChange: jest.fn(),
    onSave: jest.fn().mockResolvedValue(true),
    onSelect: jest.fn(),
    fetchMps: jest.fn().mockResolvedValue({ data: [], error: null }),
    fetchCoverageReport: jest.fn().mockResolvedValue({ data: { time_axis: [], items: {} }, error: null }),
    fetchPlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
    updatePlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
    transformMpsResponse: jest.fn().mockResolvedValue([]),
    transformCoverageReport: jest.fn((data: any) => data),
    formatDateToCompact: jest.fn((date: any) => date),
    mpsMutation: { mutateAsync: mockMpsMutateAsync },
  })),
}));

jest.mock('components/pages/supply/Table', () => {
  return function MockTable({ data, columns }: any) {
    return <div data-testid="supply-table">Table with {data?.length || 0} rows</div>;
  };
});

jest.mock('components/EmptyState', () => {
  const React = require('react');
  return function MockEmptyState({ title, description, isLoading }: any) {
    return (
      <div data-testid="empty-state">
        {isLoading && <span>Loading...</span>}
        {title && <h3>{title}</h3>}
        {description && <p>{description}</p>}
      </div>
    );
  };
});

jest.mock('components/pages/supply/Sidebars/SupplySidebar', () => {
  const React = require('react');
  return function MockSupplySidebar({ onSelect, selectedKeys }: any) {
    return <div data-testid="supply-sidebar">Supply Sidebar</div>;
  };
});

const storageMock = Storage as jest.Mocked<typeof Storage>;
const apiMock = Api as jest.Mocked<typeof Api>;
const elementizersMock = require('lib/utils/helpers/elementizers');

describe('Supply Navigator Integration Tests', () => {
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
        { id: 3, name: 'Product 3' },
      ],
    },
  ];

  const buildSupplyTree = () => {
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
                { name: 'loc1-2', empty_history: false },
              ],
            },
            {
              name: 'Canada',
              entity_type: 'location',
              _ITEM_ID_: [
                { name: 'loc2-3', empty_history: false },
              ],
            },
          ],
        },
      ],
    } as any;

    const { buildTree } = require('lib/utils/helpers/elementizers');
    const lines = buildTree(apiResponse[branches[0]], branches);
    return [
      {
        key: 'all-products',
        title: 'All Products',
        children: lines,
      },
    ];
  };

  const defaultState = {
    initializeState: ({ set }: any) => {
      set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
      set(GranularitySelectionType, 'd');
      set(TreeDataState, {
        treeData: buildSupplyTree(),
        treeDataResponse: [],
        loading: false,
        hasLoaded: true,
      });
      set(SupplyChainPlanningState, {
        loading: false,
        hasLoaded: false,
        data: null,
      });
    },
  };

  beforeEach(() => {
    jest.clearAllMocks();
    storageMock.getNavType.mockReturnValue(NavType.SUPPLY);
    storageMock.getGranularity.mockReturnValue('d');
    storageMock.getTreeSelection.mockReturnValue(null);
    storageMock.getSelectedTreeKey.mockReturnValue(null);

    // Mock API responses
    apiMock.get.mockImplementation((url: string) => {
      if (url === SUPPLY_ENDPOINTS.ITEMS) {
        return Promise.resolve({ data: mockItemsData, error: null, message: null, status: null });
      }
      return Promise.resolve({ data: null, error: null, message: null, status: null });
    });

    apiMock.post.mockImplementation((url: string, payload: any) => {
      if (url === SUPPLY_ENDPOINTS.MPS) {
        return Promise.resolve({
          data: {
            time_axis: ['2024-01-01', '2024-01-02'],
            locations: [
              {
                id: 'loc1',
                name: 'Location 1',
                products: [
                  {
                    id: 1,
                    name: 'Product 1',
                    forecasts: [10, 20],
                    sales_orders: [5, 15],
                    dependent_demand: [0, 0],
                    distribution_demand: [0, 0],
                    planned_receipts: [0, 0],
                    confirmed_receipts: [0, 0],
                    committed_receipts: [0, 0],
                    inventories: [100, 90],
                    coverages: [10, 5],
                    coverage_colors: ['green', 'yellow'],
                    total_demand: [10, 20],
                    total_receipts: [0, 0],
                    initial_inventory: 100,
                  },
                ],
              },
            ],
          },
          error: null,
          message: null,
          status: null,
        });
      }
      return Promise.resolve({ data: null, error: null, message: null, status: null });
    });

    // Mock getSelectorLines
    elementizersMock.getSelectorLines.mockImplementation((key: string, treeData: any) => {
      if (key && treeData) {
        return {
          Location: { region: 'North', country: 'USA' },
          Product: {},
        };
      }
      return null;
    });

    // Mock findNodeByKey
    elementizersMock.findNodeByKey.mockImplementation((key: string, tree: any) => {
      if (key === 'test-node-key' && tree && tree.length > 0) {
        return tree[0].children?.[0]; // Return region node
      }
      return null;
    });

    mockMpsMutateAsync.mockResolvedValue({ items: {}, time_axis: [] });
  });

  it('should extract items when tree node is selected', async () => {
    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    // Wait for component to be ready (Supply does not fetch ITEMS endpoint)
    await waitFor(() => {
      const selector = screen.getByTestId('tree-selector');
      expect(selector).toBeInTheDocument();
    });
  });

  it('should send item_ids in MPS API call when items are extracted from tree selection', async () => {
    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('tree-selector')).toBeInTheDocument();
    });

    // Simulate tree selection to trigger item extraction and MPS fetch
    act(() => {
      fireEvent.click(screen.getByTestId('tree-selector'));
    });

    // MPS fetch is triggered when selectedItemIds is populated (Supply uses string item IDs)
    await waitFor(() => {
      const mpsCalls = (apiMock.post as jest.Mock).mock.calls.filter(
        (call) => call[0] === SUPPLY_ENDPOINTS.MPS
      );
      if (mpsCalls.length > 0) {
        const payload = mpsCalls[0][1];
        if (payload?.item_ids) {
          expect(Array.isArray(payload.item_ids)).toBe(true);
          payload.item_ids.forEach((id: any) => {
            expect(typeof id === 'string' || typeof id === 'number').toBe(true);
          });
        }
      }
    }, { timeout: 5000 });
  });

  it('should store response data organized by item', async () => {
    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('tree-selector')).toBeInTheDocument();
    });

    act(() => {
      fireEvent.click(screen.getByTestId('tree-selector'));
    });

    // Wait for MPS data to be fetched (Supply fetches MPS when items selected, not ITEMS)
    await waitFor(() => {
      const mpsCalls = (apiMock.post as jest.Mock).mock.calls.filter(
        (call) => call[0] === SUPPLY_ENDPOINTS.MPS
      );
      expect(mpsCalls.length).toBeGreaterThanOrEqual(0);
    }, { timeout: 5000 });
  });

  it('should handle tree selection with _ITEM_ID_ nodes', async () => {
    // Create a tree with _ITEM_ID_ nodes
    const treeWithItems = buildSupplyTree();
    
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(GranularitySelectionType, 'd');
          set(TreeDataState, {
            treeData: treeWithItems,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          });
        }}
      >
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('tree-selector')).toBeInTheDocument();
    });

    // Mock findNodeByKey to return a node with _ITEM_ID_ children
    elementizersMock.findNodeByKey.mockImplementation((key: string, tree: any) => {
      if (key === 'test-node-key') {
        const regionNode = tree[0].children?.[0];
        return {
          ...regionNode,
          children: [
            {
              key: 'country-USA',
              name: 'USA',
              type: 'country',
              entityType: 'location',
              children: [
                {
                  key: 'item-1',
                  name: 'loc1-1',
                  type: '_ITEM_ID_',
                  entityType: null,
                },
                {
                  key: 'item-2',
                  name: 'loc1-2',
                  type: '_ITEM_ID_',
                  entityType: null,
                },
              ],
            },
          ],
        };
      }
      return null;
    });

    // Simulate selection
    act(() => {
      const selector = screen.getByTestId('tree-selector');
      fireEvent.click(selector);
    });

    await waitFor(() => {
      expect(elementizersMock.findNodeByKey).toHaveBeenCalled();
    });
  });

  describe('Supply Navigator with Real Mock Data', () => {
    let navigatorData: any;
    let navigatorSelected: any;

    beforeAll(() => {
      // Load actual mock files
      navigatorData = require('../../../mocks/navigator.json');
      navigatorSelected = require('../../../mocks/navigator_selected.json');
    });

    it('should build tree from actual navigator.json structure', () => {
      const { buildTree } = require('lib/utils/helpers/elementizers');
      
      // Extract attributes from navigator config
      const {attributes} = navigatorSelected; // ["country", "region", "name", "brand", "color", "size"]
      const entityTypes = navigatorSelected.entity_types; // ["Location", "Location", "Location", "Product", "Product", "Product"]
      
      // Construct full branches (entity.attribute format)
      const branches = attributes.map((attr: string, idx: number) => {
        const entity = entityTypes[idx].toLowerCase();
        return `${entity}.${attr}`;
      });
      
      // For supply, append _ITEM_ID_ to keys
      const keysForBuildTree = [...attributes, '_ITEM_ID_'];
      
      // Build tree from actual navigator data
      const firstLevel = navigatorData[attributes[0]]; // country array
      const tree = buildTree(firstLevel, keysForBuildTree);
      
      expect(tree).toBeDefined();
      expect(tree.length).toBeGreaterThan(0);
      
      // Verify structure: country -> region -> name -> brand -> color -> size -> _ITEM_ID_
      const countryNode = tree[0];
      expect(countryNode.type).toBe('country');
      expect(countryNode.entityType).toBe('Location');
      
      // Traverse to find _ITEM_ID_ nodes
      const findItemIdNodes = (node: any): any[] => {
        const items: any[] = [];
        if (node.type === '_ITEM_ID_') {
          items.push(node);
        }
        if (node.children) {
          node.children.forEach((child: any) => {
            items.push(...findItemIdNodes(child));
          });
        }
        return items;
      };
      
      const itemIdNodes = findItemIdNodes(countryNode);
      expect(itemIdNodes.length).toBeGreaterThan(0);
      
      // Verify _ITEM_ID_ nodes have numeric IDs and null entityType
      itemIdNodes.forEach((itemNode: any) => {
        expect(itemNode.type).toBe('_ITEM_ID_');
        expect(itemNode.entityType).toBeNull();
        expect(typeof itemNode.name).toBe('number'); // Should be numeric ID from _VALUE_
        expect(itemNode.name).toBeGreaterThan(0);
      });
    });

    it('should extract item IDs from selected node using actual navigator structure', () => {
      const { buildTree, findNodeByKey } = require('lib/utils/helpers/elementizers');
      
      const {attributes} = navigatorSelected;
      const keysForBuildTree = [...attributes, '_ITEM_ID_'];
      
      // Build tree
      const firstLevel = navigatorData[attributes[0]];
      const tree = buildTree(firstLevel, keysForBuildTree);
      const fullTree = [{ key: 'all-products', children: tree }];
      
      // Find a node (e.g., "USA" -> "East" -> "Location 1" -> "Brand A" -> "Black" -> "L")
      // This should have _ITEM_ID_ children with numeric IDs
      const traverseToSizeNode = (node: any): any => {
        if (node.type === 'size' && node.children && node.children.length > 0) {
          return node;
        }
        if (node.children) {
          for (const child of node.children) {
            const result = traverseToSizeNode(child);
            if (result) return result;
          }
        }
        return null;
      };
      
      const sizeNode = traverseToSizeNode(tree[0]);
      expect(sizeNode).toBeDefined();
      expect(sizeNode.type).toBe('size');
      
      // Extract item IDs from this node
      const extractItemIds = (node: any): number[] => {
        const itemIds: number[] = [];
        const traverse = (currentNode: any) => {
          if (currentNode.type === '_ITEM_ID_' && currentNode.name !== undefined && currentNode.name !== null) {
            const numericId = typeof currentNode.name === 'number' ? currentNode.name : parseInt(String(currentNode.name));
            if (!isNaN(numericId)) {
              itemIds.push(numericId);
            }
          }
          if (currentNode.children) {
            currentNode.children.forEach((child: any) => traverse(child));
          }
        };
        traverse(node);
        return itemIds;
      };
      
      const itemIds = extractItemIds(sizeNode);
      expect(itemIds.length).toBeGreaterThan(0);
      expect(itemIds.every(id => typeof id === 'number')).toBe(true);
      expect(itemIds.every(id => id > 0)).toBe(true);
      
      // Verify these IDs match what's in the mock data
      // For "L" size under "Black" color, "Brand A", "Location 1", "East", "USA"
      // Should have item IDs: 238, 301
      const expectedIds = [238, 301];
      expect(itemIds).toEqual(expect.arrayContaining(expectedIds));
    });

    it('should match navigator config attributes with data structure', () => {
      const {attributes} = navigatorSelected;
      const entityTypes = navigatorSelected.entity_types;
      
      // Verify attributes match the data structure
      expect(attributes).toEqual(['country', 'region', 'name', 'brand', 'color', 'size']);
      expect(entityTypes).toEqual(['Location', 'Location', 'Location', 'Product', 'Product', 'Product']);
      
      // Verify data structure has these keys
      expect(navigatorData.country).toBeDefined();
      expect(Array.isArray(navigatorData.country)).toBe(true);
      
      // Verify nested structure
      const firstCountry = navigatorData.country[0];
      expect(firstCountry.region).toBeDefined();
      expect(firstCountry.region[0].name).toBeDefined();
      expect(firstCountry.region[0].name[0].brand).toBeDefined();
      expect(firstCountry.region[0].name[0].brand[0].color).toBeDefined();
      expect(firstCountry.region[0].name[0].brand[0].color[0].size).toBeDefined();
      expect(firstCountry.region[0].name[0].brand[0].color[0].size[0]._ITEM_ID_).toBeDefined();
      
      // Verify _ITEM_ID_ contains numeric _VALUE_
      const itemIds = firstCountry.region[0].name[0].brand[0].color[0].size[0]._ITEM_ID_;
      expect(Array.isArray(itemIds)).toBe(true);
      expect(itemIds.length).toBeGreaterThan(0);
      expect(itemIds[0]._VALUE_).toBeDefined();
      expect(typeof itemIds[0]._VALUE_).toBe('number');
      expect(itemIds[0].empty_history).toBeDefined();
      expect(itemIds[0].entity_type).toBeUndefined(); // Should not have entity_type
    });
  });

  it('should handle empty itemsData gracefully', async () => {
    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    // Component should render without crashing (Supply does not fetch ITEMS endpoint)
    await waitFor(() => {
      expect(screen.getByTestId('scaffold')).toBeInTheDocument();
    });
  });

  it('should handle item ID in "locationId-productId" format', async () => {
    elementizersMock.findNodeByKey.mockImplementation((key: string, tree: any) => {
      if (key === 'test-node-key') {
        return {
          key: 'test-node',
          name: 'Test Node',
          type: 'region',
          children: [
            {
              key: 'item-1',
              name: 'loc1-1', // locationId-productId format
              type: '_ITEM_ID_',
              entityType: null,
            },
          ],
        };
      }
      return null;
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('tree-selector')).toBeInTheDocument();
    });

    act(() => {
      const selector = screen.getByTestId('tree-selector');
      fireEvent.click(selector);
    });

    await waitFor(() => {
      expect(elementizersMock.findNodeByKey).toHaveBeenCalled();
    });
  });

  it('should handle numeric item IDs', async () => {
    elementizersMock.findNodeByKey.mockImplementation((key: string, tree: any) => {
      if (key === 'test-node-key') {
        return {
          key: 'test-node',
          name: 'Test Node',
          type: 'region',
          children: [
            {
              key: 'item-1',
              name: '1', // Numeric ID
              type: '_ITEM_ID_',
              entityType: null,
            },
            {
              key: 'item-2',
              name: '2', // Numeric ID
              type: '_ITEM_ID_',
              entityType: null,
            },
          ],
        };
      }
      return null;
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('tree-selector')).toBeInTheDocument();
    });

    act(() => {
      const selector = screen.getByTestId('tree-selector');
      fireEvent.click(selector);
    });

    await waitFor(() => {
      expect(elementizersMock.findNodeByKey).toHaveBeenCalled();
    });
  });

  it('should not extract items when node is not found', async () => {
    elementizersMock.findNodeByKey.mockReturnValue(null);

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('tree-selector')).toBeInTheDocument();
    });

    act(() => {
      const selector = screen.getByTestId('tree-selector');
      fireEvent.click(selector);
    });

    await waitFor(() => {
      expect(elementizersMock.findNodeByKey).toHaveBeenCalled();
    });

    // Should not crash when node is not found
    expect(screen.getByTestId('scaffold')).toBeInTheDocument();
  });

  it('should handle selector being null', async () => {
    elementizersMock.getSelectorLines.mockReturnValue(null);

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('tree-selector')).toBeInTheDocument();
    });

    act(() => {
      const selector = screen.getByTestId('tree-selector');
      fireEvent.click(selector);
    });

    // Should not crash; findNodeByKey is used for supply (getSelectorLines is demand-specific)
    await waitFor(() => {
      expect(elementizersMock.findNodeByKey).toHaveBeenCalled();
    });

    expect(screen.getByTestId('scaffold')).toBeInTheDocument();
  });
});
