import React from 'react';
import { waitFor, act } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
import moment from 'moment';
import useDemand from 'lib/Hooks/useDemand';
import {
  DemandPlanningState,
  selectedKeysState,
  SelectedNode,
  HorizonRangeDataState,
  TreeDataState,
  ErrorsState,
} from 'lib/bloc/atoms';
import { renderWithProviders } from '../utils/test-utils';

// Fully mock elementizers to avoid importing React components used in helpers
jest.mock('lib/utils/helpers/elementizers', () => ({
  __esModule: true,
  getSelectorLines: jest.fn((key, treeData, _isLeaf?: boolean) => {
    if (!key || !treeData?.length) return null;
    // Leaf nodes (item-12345 style) - hook checks typeof selector === 'string'
    const itemMatch = String(key).match(/^item-(\d+)$/);
    if (itemMatch) return itemMatch[1];
    return { Product: { brand: 'Brand A' } };
  }),
  findNodeByKey: jest.fn((key, treeData) => {
    if (!treeData?.length || !key) return null;
    const find = (nodes: any[]): any => {
      for (const node of nodes) {
        if (node?.key === key) return node;
        if (node?.children?.length) {
          const found = find(node.children);
          if (found) return found;
        }
      }
      return null;
    };
    return find(treeData);
  }),
}));

jest.mock('lib/utils/helpers/Storage', () => ({
  __esModule: true,
  default: {
    getGranularity: jest.fn(() => 'd'),
    getHistoryDepth: jest.fn(() => '10'),
    getForecastHorizon: jest.fn(() => '30'),
    getForecastBranch: jest.fn(() => undefined),
    getNavType: jest.fn(() => 'demand'),
    getTreeSelection: jest.fn(() => null),
    getSelectedTreeKey: jest.fn(() => null),
    setTreeSelection: jest.fn(),
    setSelectedTreeKey: jest.fn(),
  },
}));

jest.mock('lib/utils/configs', () => ({
  isRole: jest.fn(() => false),
}));

jest.mock('lib/utils/helpers', () => {
  const actual = jest.requireActual('lib/utils/helpers');
  return {
    ...actual,
    getColumnRanges: jest.fn((start, end) => ['2024-01-01', '2024-01-02']),
    getDataByGranularity: jest.fn((data) => data || {}),
    getAdjustmentDataByGranularity: jest.fn((data) => data || {}),
    calculateHorizonRangeFromResponse: jest.fn((actual, model, currentRange, models) => currentRange || ['2024-01-01', '2024-01-31']),
    formatDateByGranularity: jest.fn((date) => date),
    getGranularityDateFormat: jest.fn(() => 'YYYY-MM-DD'),
    getGranularityDateFormatDisplay: jest.fn(() => 'YYYY-MM-DD'),
    getGranularityDay: jest.fn(() => 'days'),
    getSelectedNodeByKeys: jest.fn(() => false),
    isEmpty: jest.fn((data) => !data || Object.keys(data).length === 0),
    toPayload: jest.fn((data) => data),
    toAdjPayload: jest.fn((data) => data),
    sortByDateAfter: jest.fn((data) => data),
  };
});

jest.mock('lib/utils/helpers/granularityData', () => ({
  getDataByGranularity: jest.fn((data) => data || {}),
  getAdjustmentDataByGranularity: jest.fn((data) => data || {}),
  calculateHorizonRangeFromResponse: jest.fn((actual, model, currentRange, models) => currentRange || ['2024-01-01', '2024-01-31']),
}));

jest.mock('lib/Services', () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
    put: jest.fn(),
  },
}));

jest.mock('antd', () => ({
  message: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

const TestComponent = ({ onHookReady }: { onHookReady: (hook: any) => void }) => {
  const hook = useDemand();
  React.useEffect(() => {
    onHookReady(hook);
  }, [hook, onHookReady]);
  return null;
};

// Helper to create default SelectedNode
const createDefaultSelectedNode = (overrides = {}) => ({
  analyticsNode: {} as any,
  sopNode: {} as any,
  fvaNode: {} as any,
  planningNode: {} as any,
  supplyNode: {} as any,
  supplyChainNode: {} as any,
  ...overrides,
});

// Helper to create default selectedKeysState
const createDefaultSelectedKeys = (overrides = {}) => ({
  analyticsKeys: '',
  sopKeys: '',
  fvaKeys: '',
  planningKeys: '',
  supplyKeys: '',
  supplyChainKeys: '',
  ...overrides,
});

// Helper to create default tree data item
const createTreeDataItem = (key: string, name: string | number) => ({
  key,
  name: String(name),
  type: 'test',
  title: String(name) as any,
});

// Helper to create default DemandPlanningState data
const createDefaultDemandPlanningData = () => ({
  columns: [],
  rowData: [],
  adjustments: {
    actualAdjts: {},
    plannerAdjts: {},
    salesAdjts: {},
  },
  consensus: {
    salesConsensus: [],
    plannerConsensus: [],
  },
  graphData: {
    datasets: [],
  },
  exelData: {
    actual: {},
    forecast: {},
  },
});

// Helper to create default DemandPlanningState
const createDefaultDemandPlanningState = (overrides = {}) => ({
  loading: false,
  hasLoaded: false,
  horizon: 30,
  horizonRange: ['2024-01-01', '2024-01-31'],
  performance: 'Machine',
  data: createDefaultDemandPlanningData(),
  ...overrides,
});

describe('useDemand', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Suppress expected console warnings
    jest.spyOn(console, 'warn').mockImplementation(() => {});
    jest.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should initialize with default values', () => {
    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState());
          set(selectedKeysState, createDefaultSelectedKeys());
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    expect(hookResult).toBeTruthy();
    // Note: loading may be true if useEffect triggers getPlanningForecast
    expect(typeof hookResult.loading).toBe('boolean');
    expect(typeof hookResult.hasLoaded).toBe('boolean');
  });

  it('should fetch planning forecast successfully', async () => {
    const Api = require('lib/Services').default;
    const mockData = {
      sales_orders: { '2024-01-01': 100 },
      external_forecast: {},
      best_model: 'HWM',
      models: [
        {
          name: 'HWM',
          forecast: { '2024-01-01': 90 },
          accuracy: 0.95,
          RMSE: 10,
        },
      ],
      cycle: { id: 1 },
      sales_consensus: [],
      planner_consensus: [],
      sales_orders_adj: {},
      planner_adj: {},
      sales_adj: {},
    };

    Api.post.mockResolvedValue({ data: mockData, message: 'success', status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState());
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      await hookResult.getPlanningForecast({});
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          is_item_id: false,
          nav_type: 'demand',
        })
      );
    }, { timeout: 3000 });
  });

  it('should handle date validation errors', async () => {
    const Api = require('lib/Services').default;
    Api.post.mockResolvedValue({
      data: null,
      status: 400,
      error: { end_date: 'must come after start date' },
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState());
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test' } }));
          set(HorizonRangeDataState, ['2024-01-31', '2024-01-01']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      await hookResult.getPlanningForecast({});
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          is_item_id: false,
          nav_type: 'demand',
        })
      );
    }, { timeout: 3000 });
  });

  it('should handle leaf node (numeric selector) in getPlanningForecast', async () => {
    const Api = require('lib/Services').default;
    const { getSelectorLines } = require('lib/utils/helpers/elementizers');
    
    // Hook checks typeof selector === 'string' for leaf; return string
    getSelectorLines.mockReturnValue('12345');
    
    const mockData = {
      sales_orders: { '2024-01-01': 100 },
      external_forecast: {},
      best_model: 'HWM',
      models: [
        {
          name: 'HWM',
          forecast: { '2024-01-01': 90 },
          accuracy: 0.95,
          RMSE: 10,
        },
      ],
      cycle: { id: 1 },
      sales_consensus: [],
      planner_consensus: [],
      sales_orders_adj: {},
      planner_adj: {},
      sales_adj: {},
    };

    Api.post.mockResolvedValue({ data: mockData, message: 'success', status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState());
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'item-12345' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'item-12345', name: '12345', type: '_ITEM_ID_' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      await hookResult.getPlanningForecast({});
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalled();
      const call = (Api.post as jest.Mock).mock.calls.find((c: any) => c[1]?.is_item_id);
      expect(call).toBeDefined();
      expect(call[1].item_id).toBe('12345');
      expect(call[1].selector).toBeUndefined();
    }, { timeout: 3000 });
  });

  it('should handle onSelect with leaf node', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    const { getSelectorLines } = require('lib/utils/helpers/elementizers');

    // Mock leaf node - onSelect passes nodeInfo so isLeafNode from nodeInfo
    getSelectorLines.mockReturnValue(54321);

    const mockData = {
      sales_orders: { '2024-01-01': 100 },
      external_forecast: {},
      best_model: 'HWM',
      models: [
        {
          name: 'HWM',
          forecast: { '2024-01-01': 90 },
          accuracy: 0.95,
          RMSE: 10,
        },
      ],
      cycle: { id: 1 },
      sales_consensus: [],
      planner_consensus: [],
      sales_orders_adj: {},
      planner_adj: {},
      sales_adj: {},
    };

    Api.post.mockResolvedValue({ data: mockData, message: 'success', status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState());
          set(selectedKeysState, createDefaultSelectedKeys());
          set(SelectedNode, createDefaultSelectedNode());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      hookResult.onSelect(['item-54321'], {
        node: { key: 'item-54321', name: '54321', type: '_ITEM_ID_' },
      });
      await new Promise((r) => setTimeout(r, 350));
    });

    await waitFor(() => {
      expect(getSelectorLines).toHaveBeenCalledWith('item-54321', expect.any(Array), true);
      expect(Storage.setTreeSelection).toHaveBeenCalled();
      expect(Storage.setSelectedTreeKey).toHaveBeenCalled();
      expect(Api.post).toHaveBeenCalled();
      const call = (Api.post as jest.Mock).mock.calls.find((c: any) => c[1]?.is_item_id);
      expect(call).toBeDefined();
      expect([54321, '54321']).toContain(call[1].item_id);
    }, { timeout: 3000 });
  });

  it('should handle getGraphData with isSales role', async () => {
    const Api = require('lib/Services').default;
    const { isRole } = require('lib/utils/configs');
    
    // Mock isSales to return true
    isRole.mockReturnValue(true);
    
    const mockData = {
      sales_orders: { '2024-01-01': 100 },
      external_forecast: {},
      best_model: 'HWM',
      models: [
        {
          name: 'HWM',
          forecast: { '2024-01-01': 90 },
          accuracy: 0.95,
          RMSE: 10,
        },
      ],
      cycle: { id: 1 },
      sales_consensus: [{ name: 'HWM', forecast: { '2024-01-01': 95 } }],
      planner_consensus: [],
      sales_orders_adj: {},
      planner_adj: {},
      sales_adj: {},
    };

    Api.post.mockResolvedValue({ data: mockData, message: 'success', status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState());
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      await hookResult.getPlanningForecast({});
    });

    await waitFor(() => {
      expect(hookResult.data).toBeTruthy();
      expect(hookResult.data.graphData).toBeTruthy();
      // When isSales is true, Model dataset should be filtered out
      expect(hookResult.data.graphData.datasets).toBeDefined();
      const modelDataset = hookResult.data.graphData.datasets.find((d: any) => d.label === 'Model');
      expect(modelDataset).toBeUndefined();
    }, { timeout: 3000 });
  });

  it('should handle onRefreshData with planner role and all-products node', async () => {
    const Api = require('lib/Services').default;
    const { isRole } = require('lib/utils/configs');
    const { getSelectedNodeByKeys } = require('lib/utils/helpers');
    const { USER_ROLES } = require('lib/utils/helpers/constants');
    
    // Mock planner role
    isRole.mockImplementation((role?: string) => {
      if (role === USER_ROLES.Planner.value) return true;
      return false;
    });
    
    getSelectedNodeByKeys.mockReturnValue(true); // isAllSalesNode = true
    
    const mockData = {
      sales_orders: { '2024-01-01': 100 },
      external_forecast: {},
      best_model: 'HWM',
      models: [
        {
          name: 'HWM',
          forecast: { '2024-01-01': 90 },
          accuracy: 0.95,
          RMSE: 10,
        },
      ],
      cycle: { id: 1 },
      sales_consensus: [],
      planner_consensus: [{ name: 'HWM', forecast: { '2024-01-01': 95 } }],
      sales_orders_adj: {},
      planner_adj: {},
      sales_adj: {},
    };

    Api.post.mockResolvedValue({ data: mockData, message: 'success', status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState());
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      await hookResult.getPlanningForecast({});
    });

    await waitFor(() => {
      expect(hookResult.data).toBeTruthy();
      expect(hookResult.data.rowData).toBeTruthy();
      // When isAllSalesNode is true, editable should be false
      const adjustmentRow = hookResult.data.rowData.find((r: any) => r.key === 'adjustment');
      expect(adjustmentRow).toBeDefined();
    }, { timeout: 3000 });
  });

  it('should handle removeZeroValues function', async () => {
    const Api = require('lib/Services').default;
    
    const mockData = {
      sales_orders: { '2024-01-01': 100 },
      external_forecast: {},
      best_model: 'HWM',
      models: [
        {
          name: 'HWM',
          forecast: { '2024-01-01': 90 },
          accuracy: 0.95,
          RMSE: 10,
        },
      ],
      cycle: { id: 1 },
      sales_consensus: [],
      planner_consensus: [],
      sales_orders_adj: {
        '2024-01-01': { value: 0, message: 'test' },
        '2024-01-02': { value: 5, message: 'test' },
      },
      planner_adj: {
        '2024-01-01': { value: 0, message: 'test' },
      },
      sales_adj: {},
    };

    Api.post.mockResolvedValue({ data: mockData, message: 'success', status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState());
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      await hookResult.getPlanningForecast({});
    });

    await waitFor(() => {
      expect(hookResult.data).toBeTruthy();
    }, { timeout: 3000 });
  });

  it('should handle 400 error (non-date validation) in getPlanningForecast', async () => {
    const Api = require('lib/Services').default;
    Api.post.mockResolvedValue({
      data: null,
      status: 400,
      error: { other_field: 'Some error' },
      message: 'Bad request',
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState());
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      await hookResult.getPlanningForecast({});
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  it('should handle 404/500 errors in getPlanningForecast', async () => {
    const Api = require('lib/Services').default;
    Api.post.mockResolvedValue({
      data: null,
      status: 404,
      message: 'Not found',
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState());
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      await hookResult.getPlanningForecast({});
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  it('should handle non-success message in getPlanningForecast', async () => {
    const Api = require('lib/Services').default;
    Api.post.mockResolvedValue({
      data: { sales_orders: {} },
      message: 'failure',
      status: 200,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState());
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      await hookResult.getPlanningForecast({});
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  it('should handle useEffect with treeSelection parsing', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    
    // Mock treeSelection as a string that needs parsing
    Storage.getTreeSelection.mockReturnValue(JSON.stringify({ Product: { brand: 'Brand A' } }));
    Storage.getSelectedTreeKey.mockReturnValue(JSON.stringify(['test-key']));
    
    const mockData = {
      sales_orders: { '2024-01-01': 100 },
      external_forecast: {},
      best_model: 'HWM',
      models: [
        {
          name: 'HWM',
          forecast: { '2024-01-01': 90 },
          accuracy: 0.95,
          RMSE: 10,
        },
      ],
      cycle: { id: 1 },
      sales_consensus: [],
      planner_consensus: [],
      sales_orders_adj: {},
      planner_adj: {},
      sales_adj: {},
    };

    Api.post.mockResolvedValue({ data: mockData, message: 'success', status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState());
          set(selectedKeysState, createDefaultSelectedKeys());
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  it('should handle useEffect with invalid treeSelection JSON', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    
    // Mock invalid JSON string
    Storage.getTreeSelection.mockReturnValue('invalid json');
    Storage.getSelectedTreeKey.mockReturnValue(JSON.stringify(['test-key']));
    
    const mockData = {
      sales_orders: { '2024-01-01': 100 },
      external_forecast: {},
      best_model: 'HWM',
      models: [
        {
          name: 'HWM',
          forecast: { '2024-01-01': 90 },
          accuracy: 0.95,
          RMSE: 10,
        },
      ],
      cycle: { id: 1 },
      sales_consensus: [],
      planner_consensus: [],
      sales_orders_adj: {},
      planner_adj: {},
      sales_adj: {},
    };

    Api.post.mockResolvedValue({ data: mockData, message: 'success', status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState());
          set(selectedKeysState, createDefaultSelectedKeys());
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  it('should handle onSelect with non-leaf node', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    const { getSelectorLines } = require('lib/utils/helpers/elementizers');

    // Mock non-leaf node selector
    getSelectorLines.mockReturnValue({ Product: { brand: 'Brand A' } });

    const mockData = {
      sales_orders: { '2024-01-01': 100 },
      external_forecast: {},
      best_model: 'HWM',
      models: [
        {
          name: 'HWM',
          forecast: { '2024-01-01': 90 },
          accuracy: 0.95,
          RMSE: 10,
        },
      ],
      cycle: { id: 1 },
      sales_consensus: [],
      planner_consensus: [],
      sales_orders_adj: {},
      planner_adj: {},
      sales_adj: {},
    };

    Api.post.mockResolvedValue({ data: mockData, message: 'success', status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState());
          set(selectedKeysState, createDefaultSelectedKeys());
          set(SelectedNode, createDefaultSelectedNode());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      hookResult.onSelect(['test-key'], {
        node: { key: 'test-key', name: 'Test Node', type: 'brand' },
      });
      await new Promise((r) => setTimeout(r, 350));
    });

    await waitFor(() => {
      expect(getSelectorLines).toHaveBeenCalledWith('test-key', expect.any(Array), true);
      expect(Storage.setTreeSelection).toHaveBeenCalled();
      expect(Storage.setSelectedTreeKey).toHaveBeenCalled();
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          is_item_id: false,
          selector: expect.any(Object),
          nav_type: 'demand',
        })
      );
    }, { timeout: 3000 });
  });

  it('should handle onUpdateForecast successfully', async () => {
    const Api = require('lib/Services').default;
    const { message } = require('antd');
    
    Api.put.mockResolvedValue({ message: 'success', status: 200 });
    Api.post.mockResolvedValue({
      data: {
        sales_orders: { '2024-01-01': 100 },
        external_forecast: {},
        best_model: 'HWM',
        models: [{ name: 'HWM', forecast: { '2024-01-01': 90 }, accuracy: 0.95, RMSE: 10, description: 'Holt Winters Multiplicative' }],
        cycle: { id: 1 },
        sales_consensus: [],
        planner_consensus: [],
        sales_orders_adj: {},
        planner_adj: {},
        sales_adj: {},
      },
      message: 'success',
      status: 200,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState({
            hasLoaded: true,
            data: {
              ...createDefaultDemandPlanningData(),
              model: { name: 'HWM', forecast: { '2024-01-01': 90 }, accuracy: 0.95, RMSE: 10, description: 'Holt Winters Multiplicative' },
              rowData: [],
            },
          }));
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test', type: 'brand' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      const result = await hookResult.onUpdateForecast({
        adjustment: {},
        salesAdjts: {},
        plannerAdjts: {},
      });
      expect(result).toBe(true);
    });

    await waitFor(() => {
      expect(Api.put).toHaveBeenCalled();
      expect(message.success).toHaveBeenCalledWith('Forecast was updated successfully');
    }, { timeout: 3000 });
  });

  it('should handle onUpdateForecast with error', async () => {
    const Api = require('lib/Services').default;
    const { message } = require('antd');
    
    Api.put.mockResolvedValue({
      error: { stats_model: 'Missing model' },
      message: 'Error message',
      status: 400,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState({
            hasLoaded: true,
            data: {
              ...createDefaultDemandPlanningData(),
              model: { name: 'HWM', forecast: { '2024-01-01': 90 }, accuracy: 0.95, RMSE: 10, description: 'Holt Winters Multiplicative' },
              rowData: [],
            },
          }));
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      const result = await hookResult.onUpdateForecast({
        adjustment: {},
        salesAdjts: {},
        plannerAdjts: {},
      });
      expect(result).toBe(false);
    });

    await waitFor(() => {
      expect(Api.put).toHaveBeenCalled();
      expect(message.error).toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  it('should handle onUpdateForecast with 400/404/500 status', async () => {
    const Api = require('lib/Services').default;
    
    Api.put.mockResolvedValue({
      message: 'Server error',
      status: 500,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState({
            hasLoaded: true,
            data: {
              ...createDefaultDemandPlanningData(),
              model: { name: 'HWM', forecast: { '2024-01-01': 90 }, accuracy: 0.95, RMSE: 10, description: 'Holt Winters Multiplicative' },
              rowData: [],
            },
          }));
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      const result = await hookResult.onUpdateForecast({
        adjustment: {},
        salesAdjts: {},
        plannerAdjts: {},
      });
      expect(result).toBe(false);
    });

    await waitFor(() => {
      expect(Api.put).toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  it('should handle onUpdateForecast with leaf node', async () => {
    const Api = require('lib/Services').default;
    const { getSelectorLines } = require('lib/utils/helpers/elementizers');
    const { message } = require('antd');
    
    getSelectorLines.mockReturnValue('99999');
    Api.put.mockResolvedValue({ message: 'success', status: 200 });
    Api.post.mockResolvedValue({
      data: {
        sales_orders: { '2024-01-01': 100 },
        external_forecast: {},
        best_model: 'HWM',
        models: [{ name: 'HWM', forecast: { '2024-01-01': 90 }, accuracy: 0.95, RMSE: 10, description: 'Holt Winters Multiplicative' }],
        cycle: { id: 1 },
        sales_consensus: [],
        planner_consensus: [],
        sales_orders_adj: {},
        planner_adj: {},
        sales_adj: {},
      },
      message: 'success',
      status: 200,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState({
            hasLoaded: true,
            data: {
              ...createDefaultDemandPlanningData(),
              model: { name: 'HWM', forecast: { '2024-01-01': 90 }, accuracy: 0.95, RMSE: 10, description: 'Holt Winters Multiplicative' },
              rowData: [],
            },
          }));
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'item-99999' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'item-99999', name: '99999', type: '_ITEM_ID_' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      const result = await hookResult.onUpdateForecast({
        adjustment: {},
        salesAdjts: {},
        plannerAdjts: {},
      });
      expect(result).toBe(true);
    });

    await waitFor(() => {
      const putCall = (Api.put as jest.Mock).mock.calls.find((c: any) => c[1]?.is_item_id);
      expect(putCall).toBeDefined();
      expect(putCall[1].item_id).toBe('99999');
    }, { timeout: 3000 });
  });

  it('should handle onSave function', async () => {
    const Api = require('lib/Services').default;
    const { message } = require('antd');
    
    Api.put.mockResolvedValue({ message: 'success', status: 200 });
    Api.post.mockResolvedValue({
      data: {
        sales_orders: { '2024-01-01': 100 },
        external_forecast: {},
        best_model: 'HWM',
        models: [{ name: 'HWM', forecast: { '2024-01-01': 90 }, accuracy: 0.95, RMSE: 10, description: 'Holt Winters Multiplicative' }],
        cycle: { id: 1 },
        sales_consensus: [],
        planner_consensus: [],
        sales_orders_adj: {},
        planner_adj: {},
        sales_adj: {},
      },
      message: 'success',
      status: 200,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState({
            hasLoaded: true,
            data: {
              ...createDefaultDemandPlanningData(),
              model: { name: 'HWM', forecast: { '2024-01-01': 90 }, accuracy: 0.95, RMSE: 10, description: 'Holt Winters Multiplicative' },
              rowData: [],
            },
          }));
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test', type: 'brand' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      const result = await hookResult.onSave({
        adjustment: {},
        salesAdjts: {},
        plannerAdjts: {},
      });
      expect(result).toBe(true);
      expect(hookResult.saving).toBe(false);
    });

    await waitFor(() => {
      expect(Api.put).toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  it('should handle onHorizonChange', async () => {
    const Api = require('lib/Services').default;
    
    Api.post.mockResolvedValue({
      data: {
        sales_orders: { '2024-01-01': 100 },
        external_forecast: {},
        best_model: 'HWM',
        models: [{ name: 'HWM', forecast: { '2024-01-01': 90 }, accuracy: 0.95, RMSE: 10, description: 'Holt Winters Multiplicative' }],
        cycle: { id: 1 },
        sales_consensus: [],
        planner_consensus: [],
        sales_orders_adj: {},
        planner_adj: {},
        sales_adj: {},
      },
      message: 'success',
      status: 200,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState({
            hasLoaded: true,
            data: {
              ...createDefaultDemandPlanningData(),
              model: { name: 'HWM', forecast: { '2024-01-01': 90 }, accuracy: 0.95, RMSE: 10, description: 'Holt Winters Multiplicative' },
              rowData: [],
            },
          }));
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    const newStart = moment().add(1, 'day').format('YYYY-MM-DD');
    const newEnd = moment().add(31, 'days').format('YYYY-MM-DD');
    await act(async () => {
      hookResult.onHorizonChange([newStart, newEnd]);
      await new Promise((r) => setTimeout(r, 600)); // debounce 500ms
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  it('should handle onPreviousCycle successfully', async () => {
    const Api = require('lib/Services').default;
    const { message } = require('antd');
    
    Api.post.mockResolvedValue({
      data: {
        sales_orders_adj: { '2024-01-01': { value: 10, message: 'test' } },
        sales_adj: { '2024-01-01': { value: 5, message: 'test' } },
        planner_adj: { '2024-01-01': { value: 8, message: 'test' } },
      },
      status: 200,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState({
            hasLoaded: true,
            data: {
              ...createDefaultDemandPlanningData(),
              model: { name: 'HWM', forecast: { '2024-01-01': 90 }, accuracy: 0.95, RMSE: 10, description: 'Holt Winters Multiplicative' },
              rowData: [
                { key: 'adjustment', row_title: 'Adjustment' },
                { key: 'salesAdjts', row_title: 'Sales Adjustments' },
                { key: 'plannerAdjts', row_title: 'Planner Adjustments' },
                { key: 'other', row_title: 'Other' },
              ],
            },
          }));
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      await hookResult.onPreviousCycle();
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalled();
      expect(message.success).toHaveBeenCalledWith('Adjustments from previous cycle were successfully imported');
    }, { timeout: 3000 });
  });

  it('should handle onPreviousCycle with error', async () => {
    const Api = require('lib/Services').default;
    const { message } = require('antd');
    
    Api.post.mockResolvedValue({
      error: 'Failed',
      status: 400,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState({
            hasLoaded: true,
            data: {
              ...createDefaultDemandPlanningData(),
              model: { name: 'HWM', forecast: { '2024-01-01': 90 }, accuracy: 0.95, RMSE: 10, description: 'Holt Winters Multiplicative' },
              rowData: [],
            },
          }));
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      await hookResult.onPreviousCycle();
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalled();
      expect(message.error).toHaveBeenCalledWith('Failed to import adjustments from previous cycle');
    }, { timeout: 3000 });
  });

  it('should handle onPreviousCycle with 400/404/500 status', async () => {
    const Api = require('lib/Services').default;
    
    Api.post.mockResolvedValue({
      message: 'Server error',
      status: 500,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState({
            hasLoaded: true,
            data: {
              ...createDefaultDemandPlanningData(),
              model: { name: 'HWM', forecast: { '2024-01-01': 90 }, accuracy: 0.95, RMSE: 10, description: 'Holt Winters Multiplicative' },
              rowData: [],
            },
          }));
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      await hookResult.onPreviousCycle();
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  it('should handle catch error in getPlanningForecast', async () => {
    const Api = require('lib/Services').default;
    
    Api.post.mockRejectedValue(new Error('Network error'));

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(DemandPlanningState, createDefaultDemandPlanningState());
          set(selectedKeysState, createDefaultSelectedKeys({ planningKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ planningNode: { key: 'test', name: 'Test' } }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [createTreeDataItem('test', 'Test')],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      await hookResult.getPlanningForecast({});
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalled();
    }, { timeout: 3000 });
  });
});

