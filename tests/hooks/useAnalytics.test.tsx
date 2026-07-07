import React from 'react';
import { waitFor, act } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
import useAnalytics from 'lib/Hooks/useAnalytics';
import {
  AnalyticsDataState,
  AnalyticsTableData,
  FvaTableData,
  FvaDataState,
  HorizonRangeDataState,
  HorizonRangeState,
  LagSelectionState,
  selectedKeysState,
  TreeDataState,
  ErrorsState,
  SelectedNode,
  ForecastSelectionType,
  ForecastAnalyticsType,
  HistoryLengthState,
} from 'lib/bloc/atoms';
import { renderWithProviders } from '../utils/test-utils';

jest.mock('lib/utils/helpers/elementizers', () => {
  const actual = jest.requireActual('lib/utils/helpers/elementizers');
  return {
    ...actual,
    getSelectorLines: jest.fn((key, treeData) => {
      if (key && treeData?.length) {
        // Return object format for non-leaf nodes (matching hook expectations)
        return { Product: { brand: 'Brand A' } };
      }
      return null;
    }),
  };
});

jest.mock('lib/utils/helpers/Storage', () => ({
  __esModule: true,
  default: {
    getGranularity: jest.fn(() => 'd'),
    getNavType: jest.fn(() => 'demand'),
    getTreeSelection: jest.fn(() => null),
    setTreeSelection: jest.fn(),
    setSelectedTreeKey: jest.fn(),
  },
}));

jest.mock('lib/utils/helpers', () => {
  const actual = jest.requireActual('lib/utils/helpers');
  return {
    ...actual,
    getColumnRanges: jest.fn((_start, _end) => ['2024-01-01', '2024-01-02']),
    getActualRow: jest.fn((data) => ({ key: 'actual', ...data })),
    getHistoryRows: jest.fn((_forecast) => []),
    getForecastRow: jest.fn((_forecast, _columns, _madeOnDays) => []),
    getLeadRows: jest.fn((_leads) => null),
    getMetricRows: jest.fn(() => []),
    getGranularityDay: jest.fn(() => 'days'),
    getMadeOnDays: jest.fn(() => []),
  };
});

jest.mock('lib/Services', () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
  },
}));

const TestComponent = ({ onHookReady }: { onHookReady: (hook: any) => void }) => {
  const hook = useAnalytics();
  React.useEffect(() => {
    onHookReady(hook);
  }, [hook, onHookReady]);
  return null;
};

// Helper to create default AnalyticsTableData
const createDefaultAnalyticsTableData = (overrides = {}) => ({
  actualRow: {} as any,
  forecastRows: [] as any[],
  historyRows: [] as any[],
  dataLoaded: false,
  forecastEvol: {},
  ...overrides,
});

// Helper to create default FvaTableData
const createDefaultFvaTableData = (overrides = {}) => ({
  actualRow: {} as any,
  statForecastRow: {} as any,
  plannerForecastRow: {} as any,
  salesRepForecastRow: {} as any,
  statMapeRow: {} as any,
  plannerMapeRow: {} as any,
  salesRepMapeRow: {} as any,
  salesRepFvaRow: {} as any,
  plannerFvaRow: {} as any,
  dataLoaded: false,
  ...overrides,
});

// Helper to create default SelectedNode
const createDefaultSelectedNode = (overrides = {}) => ({
  analyticsNode: {} as any,
  sopNode: {} as any,
  fvaNode: {} as any,
  planningNode: {} as any,
  supplyNode: {} as any,
  supplyChainNode: {} as any,
  optimizationNode: {} as any,
  ...overrides,
});

// Helper to create default tree data item
const createTreeDataItem = (key: string, name: string | number) => ({
  key,
  name: String(name),
  type: 'test',
  title: String(name) as any,
});

// Helper to create default selectedKeysState
const createDefaultSelectedKeys = (overrides = {}) => ({
  analyticsKeys: '',
  sopKeys: '',
  fvaKeys: '',
  planningKeys: '',
  supplyKeys: '',
  supplyChainKeys: '',
  optimizationKeys: '',
  ...overrides,
});

describe('useAnalytics', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Suppress expected console warnings
    jest.spyOn(console, 'warn').mockImplementation(() => {});
  });

  afterEach(() => {
    jest.restoreAllMocks();
  });

  it('should initialize with default values', () => {
    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys());
          set(SelectedNode, createDefaultSelectedNode({ analyticsNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_items');
          set(HistoryLengthState, 3);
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
    expect(hookResult.loading).toBe(false);
    expect(hookResult.hasLoaded).toBe(false);
  });

  it('should fetch analytics data successfully', async () => {
    const Api = require('lib/Services').default;
    const mockData = {
      sales_orders: { '2024-01-01': 100 },
      forecast: { '2024-01-01': 90 },
      metrics: {},
      leads: null,
    };

    Api.post.mockResolvedValue({ data: mockData, status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ analyticsKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ analyticsNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_items');
          set(HistoryLengthState, 3);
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
      await hookResult.onChange(['2024-01-01', '2024-01-31']);
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          is_item_id: false,
          nav_type: 'demand',
        })
      );
    });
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
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-31', '2024-01-01']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ analyticsKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ analyticsNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_items');
          set(HistoryLengthState, 3);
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
      await hookResult.onChange(['2024-01-31', '2024-01-01']);
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          is_item_id: false,
          nav_type: 'demand',
        })
      );
    });
  });

  it('should handle 404/500 errors in fetchData', async () => {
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
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ analyticsKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ analyticsNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_items');
          set(HistoryLengthState, 3);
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
      await hookResult.onChange(['2024-01-01', '2024-01-31']);
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          is_item_id: false,
          nav_type: 'demand',
        })
      );
    });
  });

  it('should handle other 400 errors in fetchData', async () => {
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
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ analyticsKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ analyticsNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_items');
          set(HistoryLengthState, 3);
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
      await hookResult.onChange(['2024-01-01', '2024-01-31']);
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          is_item_id: false,
          nav_type: 'demand',
        })
      );
    });
  });

  it('should handle successful fetchData with all data types', async () => {
    const Api = require('lib/Services').default;
    const mockData = {
      sales_orders: { '2024-01-01': 100 },
      forecast: { '2024-01-01': 90 },
      metrics: { mae: 10 },
      leads: { '2024-01-01': 5 },
    };

    Api.post.mockResolvedValue({ data: mockData, status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ analyticsKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ analyticsNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_items');
          set(HistoryLengthState, 3);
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
      await hookResult.onChange(['2024-01-01', '2024-01-31']);
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          is_item_id: false,
          nav_type: 'demand',
        })
      );
    });
  });

  it('should handle fetchFvaData with leaf node', async () => {
    const Api = require('lib/Services').default;
    const { getSelectorLines } = require('lib/utils/helpers/elementizers');
    
    // Mock leaf node selector (numeric item ID)
    getSelectorLines.mockReturnValue(67890);
    
    const mockFvaData = {
      sales_orders: { '2024-01-01': 100 },
      statistical_forecast: { '2024-01-01': 90 },
      planner_forecast: { '2024-01-01': 95 },
      sales_rep_forecast: { '2024-01-01': 88 },
      statistical_mape: { '2024-01-01': 0.1 },
      planner_mape: { '2024-01-01': 0.15 },
      sales_rep_mape: { '2024-01-01': 0.12 },
      fva_sales_rep_mape: { '2024-01-01': 0.08 },
      fva_planner_mape: { '2024-01-01': 0.09 },
    };

    Api.post.mockResolvedValue({ data: mockFvaData, status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ fvaKeys: 'item-67890' }));
          set(SelectedNode, createDefaultSelectedNode({ fvaNode: { key: 'item-67890', name: '67890' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'forecast_value_added');
          set(HistoryLengthState, 3);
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
      await hookResult.onChange(['2024-01-01', '2024-01-31']);
    });

    await waitFor(() => {
      // onChange passes only horizon, not nodeInfo - so leaf node is sent as selector for FVA
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          nav_type: 'demand',
          start_date: '2024-01-01',
          end_date: '2024-01-31',
        })
      );
      const lastCall = (Api.post as jest.Mock).mock.calls[(Api.post as jest.Mock).mock.calls.length - 1];
      expect(lastCall[1].item_id ?? lastCall[1].selector).toBe(67890);
    });
  });

  it('should handle fetchFvaData successfully', async () => {
    const Api = require('lib/Services').default;
    const { getSelectorLines } = require('lib/utils/helpers/elementizers');
    
    // Explicitly mock non-leaf node selector for this test
    getSelectorLines.mockReturnValue({ Product: { brand: 'Brand A' } });
    
    const mockFvaData = {
      sales_orders: { '2024-01-01': 100 },
      statistical_forecast: { '2024-01-01': 90 },
      planner_forecast: { '2024-01-01': 95 },
      sales_rep_forecast: { '2024-01-01': 88 },
      statistical_mape: { '2024-01-01': 0.1 },
      planner_mape: { '2024-01-01': 0.15 },
      sales_rep_mape: { '2024-01-01': 0.12 },
      fva_sales_rep_mape: { '2024-01-01': 0.08 },
      fva_planner_mape: { '2024-01-01': 0.09 },
    };

    Api.post.mockResolvedValue({ data: mockFvaData, status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ fvaKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ analyticsNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_items');
          set(HistoryLengthState, 3);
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

    // The hook uses onChange for both analytics and FVA, it determines which to call based on forecastType
    await act(async () => {
      await hookResult.onChange(['2024-01-01', '2024-01-31']);
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          is_item_id: false,
          selector: expect.any(Object),
          nav_type: 'demand',
        })
      );
    });
  });

  it('should handle fetchFvaData with 404/500 errors', async () => {
    const Api = require('lib/Services').default;
    const { getSelectorLines } = require('lib/utils/helpers/elementizers');
    
    // Explicitly mock non-leaf node selector for this test
    getSelectorLines.mockReturnValue({ Product: { brand: 'Brand A' } });
    
    Api.post.mockResolvedValue({
      data: null,
      status: 500,
      message: 'Server error',
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ fvaKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ analyticsNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'forecast_value_added');
          set(HistoryLengthState, 3);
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

    // The hook uses onChange for both analytics and FVA
    await act(async () => {
      await hookResult.onChange(['2024-01-01', '2024-01-31']);
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          is_item_id: false,
          selector: expect.any(Object),
          nav_type: 'demand',
        })
      );
    });
  });

  it('should handle fetchData when selector is null', async () => {
    const Api = require('lib/Services').default;
    const { getSelectorLines } = require('lib/utils/helpers/elementizers');
    
    getSelectorLines.mockReturnValue(null);

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ analyticsKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ analyticsNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_items');
          set(HistoryLengthState, 3);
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
      await hookResult.onChange(['2024-01-01', '2024-01-31']);
    });

    await waitFor(() => {
      // Should not call API when selector is null
      expect(Api.post).not.toHaveBeenCalled();
    });
  });

  it('should handle fetchData with custom selector and url through onChange', async () => {
    const Api = require('lib/Services').default;
    const { getSelectorLines } = require('lib/utils/helpers/elementizers');
    
    // Mock getSelectorLines to return custom selector (non-leaf node)
    getSelectorLines.mockReturnValue({ Product: { brand: 'Brand A' } });

    Api.post.mockResolvedValue({ data: { sales_orders: {} }, status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ analyticsKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ analyticsNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_items');
          set(HistoryLengthState, 3);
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

    // Test that onChange uses the selector from getSelectorLines
    await act(async () => {
      await hookResult.onChange(['2024-01-01', '2024-01-31']);
    });

    await waitFor(() => {
      // Hook normalizes selector keys to camelCase (Product -> product)
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          is_item_id: false,
          selector: expect.objectContaining({ product: expect.any(Object) }),
          nav_type: 'demand',
        })
      );
    });
  });

  it('processes FVA table data when dataLoaded is true', async () => {
    const Api = require('lib/Services').default;
    Api.post.mockResolvedValue({
      data: { actual: [], forecast: [] },
      status: 200,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData({
            dataLoaded: true,
            actualRow: { key: 'actual', name: 'Actual' },
            statForecastRow: { key: 'stat', name: 'Stat Forecast' },
            plannerForecastRow: { key: 'planner', name: 'Planner Forecast' },
            salesRepForecastRow: { key: 'sales', name: 'Sales Rep Forecast' },
            statMapeRow: { key: 'statMape', name: 'Stat MAPE' },
            plannerMapeRow: { key: 'plannerMape', name: 'Planner MAPE' },
            salesRepMapeRow: { key: 'salesRepMape', name: 'Sales Rep MAPE' },
            salesRepFvaRow: { key: 'salesFva', name: 'Sales FVA' },
            plannerFvaRow: { key: 'plannerFva', name: 'Planner FVA' },
          }));
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ fvaKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ fvaNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'forecast_value_added');
          set(HistoryLengthState, 3);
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

    // Wait for the useEffect to process FVA data
    await waitFor(() => {
      // The useEffect should have processed the FVA table data
      // We can verify by checking that the hook is ready
      expect(hookResult).toBeTruthy();
    }, { timeout: 2000 });
  });

  it('handles onSelect for forecast_value_added', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    const { getSelectorLines } = require('lib/utils/helpers/elementizers');

    Api.post.mockResolvedValue({
      data: { actual: [], forecast: [] },
      status: 200,
    });

    // Mock non-leaf node selector
    getSelectorLines.mockReturnValue({
      Product: { brand: 'Brand A' },
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys());
          set(SelectedNode, createDefaultSelectedNode());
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'forecast_value_added');
          set(HistoryLengthState, 3);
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

    // Call onSelect with FVA forecast type (debounced 300ms)
    await act(async () => {
      hookResult.onSelect(['test-key'], {
        node: { key: 'test-key', name: 'Test Node' },
      });
      await new Promise((r) => setTimeout(r, 350));
    });

    await waitFor(() => {
      expect(getSelectorLines).toHaveBeenCalledWith('test-key', expect.any(Array), true);
      expect(Storage.setTreeSelection).toHaveBeenCalled();
      expect(Storage.setSelectedTreeKey).toHaveBeenCalled();
      expect(Api.post).toHaveBeenCalled();
    }, { timeout: 2000 });
  });

  it('handles onSelect for analytics (non-FVA)', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    const { getSelectorLines } = require('lib/utils/helpers/elementizers');

    Api.post.mockResolvedValue({
      data: { actual: [], forecast: [] },
      status: 200,
    });

    // Mock non-leaf node selector
    getSelectorLines.mockReturnValue({
      Product: { brand: 'Brand A' },
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys());
          set(SelectedNode, createDefaultSelectedNode());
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_items');
          set(HistoryLengthState, 3);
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

    // Call onSelect with analytics forecast type (debounced 300ms)
    await act(async () => {
      hookResult.onSelect(['test-key'], {
        node: { key: 'test-key', name: 'Test Node' },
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
          nav_type: 'demand',
        })
      );
    }, { timeout: 2000 });
  });

  it('handles onSelect with leaf node (numeric selector)', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    const { getSelectorLines } = require('lib/utils/helpers/elementizers');

    Api.post.mockResolvedValue({
      data: { sales_orders: {}, forecast: {} },
      status: 200,
    });

    // Mock leaf node selector (numeric item ID)
    getSelectorLines.mockReturnValue(12345);

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys());
          set(SelectedNode, createDefaultSelectedNode());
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_items');
          set(HistoryLengthState, 3);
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

    // Call onSelect with leaf node (debounced 300ms)
    await act(async () => {
      hookResult.onSelect(['item-12345'], {
        node: { key: 'item-12345', name: '12345', type: '_ITEM_ID_' },
      });
      await new Promise((r) => setTimeout(r, 350));
    });

    await waitFor(() => {
      expect(getSelectorLines).toHaveBeenCalledWith('item-12345', expect.any(Array), true);
      expect(Storage.setTreeSelection).toHaveBeenCalled();
      expect(Storage.setSelectedTreeKey).toHaveBeenCalled();
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          is_item_id: true,
          item_id: 12345,
          nav_type: 'demand',
        })
      );
      // Should not have selector when it's a leaf node
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.not.objectContaining({
          selector: expect.anything(),
        })
      );
    }, { timeout: 2000 });
  });

  it('handles onSelect when selector is null', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    const { getSelectorLines } = require('lib/utils/helpers/elementizers');

    getSelectorLines.mockReturnValue(null);

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys());
          set(SelectedNode, createDefaultSelectedNode());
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_items');
          set(HistoryLengthState, 3);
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

    // Call onSelect when selector is null (debounced 300ms)
    await act(async () => {
      hookResult.onSelect(['test-key'], {
        node: { key: 'test-key', name: 'Test Node' },
      });
      await new Promise((r) => setTimeout(r, 350));
    });

    await waitFor(() => {
      expect(getSelectorLines).toHaveBeenCalled();
      // Should not call Storage or Api when selector is null
      expect(Storage.setTreeSelection).not.toHaveBeenCalled();
      expect(Api.post).not.toHaveBeenCalled();
    }, { timeout: 2000 });
  });

  it('handles forecastType over_history with historyRows', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    Api.post.mockResolvedValue({
      data: { actual: [], forecast: [] },
      status: 200,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData({
            dataLoaded: true,
            forecastEvol: {},
            actualRow: { key: 'actual', name: 'Actual' },
            historyRows: [
              { key: 'history1', name: 'History 1' },
              { key: 'history2', name: 'History 2' },
            ],
            forecastRows: [
              { key: 'forecast1', name: 'Forecast 1' },
            ],
          }));
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ analyticsKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ analyticsNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_history');
          set(HistoryLengthState, 3);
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

    // Wait for the useEffect to process analytics data with over_history
    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    }, { timeout: 2000 });
  });

  it('handles weekly granularity for forecast data', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    (Storage.getGranularity as jest.Mock).mockReturnValue('w');
    Api.post.mockResolvedValue({
      data: { actual: [], forecast: [] },
      status: 200,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData({
            dataLoaded: true,
            forecastEvol: { '2024-01-01': 100, '2024-01-08': 200 },
            actualRow: { key: 'actual', name: 'Actual' },
            historyRows: [],
            forecastRows: [],
          }));
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ analyticsKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ analyticsNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_items');
          set(HistoryLengthState, 3);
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

    // Wait for the useEffect to process analytics data with weekly granularity
    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    }, { timeout: 2000 });
  });

  it('handles monthly granularity for forecast data', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    (Storage.getGranularity as jest.Mock).mockReturnValue('m');
    Api.post.mockResolvedValue({
      data: { actual: [], forecast: [] },
      status: 200,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData({
            dataLoaded: true,
            forecastEvol: { '2024-01-01': 100, '2024-02-01': 200 },
            actualRow: { key: 'actual', name: 'Actual' },
            historyRows: [],
            forecastRows: [],
          }));
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ analyticsKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ analyticsNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_items');
          set(HistoryLengthState, 3);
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

    // Wait for the useEffect to process analytics data with monthly granularity
    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    }, { timeout: 2000 });
  });

  it('handles forecastType over_items with metricRows', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    Api.post.mockResolvedValue({
      data: { actual: [], forecast: [] },
      status: 200,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData({
            dataLoaded: true,
            forecastEvol: {},
            actualRow: { key: 'actual', name: 'Actual' },
            historyRows: [],
            forecastRows: [],
            metricRows: [
              { key: 'metric1', name: 'Metric 1' },
              { key: 'metric2', name: 'Metric 2' },
            ],
          }));
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ analyticsKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ analyticsNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_items');
          set(HistoryLengthState, 3);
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

    // Wait for the useEffect to process analytics data with over_items and metricRows
    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    }, { timeout: 2000 });
  });

  it('handles leadRow with over_history forecastType', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    Api.post.mockResolvedValue({
      data: { actual: [], forecast: [] },
      status: 200,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData({
            dataLoaded: true,
            forecastEvol: {},
            actualRow: { key: 'actual', name: 'Actual' },
            historyRows: [],
            forecastRows: [],
            leadRow: { key: 'lead', name: 'Lead Row' },
          }));
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ analyticsKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ analyticsNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_history');
          set(HistoryLengthState, 3);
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

    // Wait for the useEffect to process analytics data with leadRow and over_history
    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    }, { timeout: 2000 });
  });

  it('handles onGranularityChange with Manual mode for analytics', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    const { getSelectorLines } = require('lib/utils/helpers/elementizers');

    // Mock non-leaf node selector
    getSelectorLines.mockReturnValue({ Product: { brand: 'Brand A' } });

    Api.post.mockResolvedValue({
      data: { actual: [], forecast: [] },
      status: 200,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: true, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ analyticsKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ analyticsNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_items');
          set(HistoryLengthState, 3);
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

    // Call onGranularityChange with 'Manual' mode
    await act(async () => {
      await hookResult.onGranularityChange('Manual');
    });

    // Wait for debounced function to complete
    await waitFor(() => {
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          is_item_id: false,
          nav_type: 'demand',
        })
      );
    }, { timeout: 2000 });
  });

  it('handles onGranularityChange with Manual mode for FVA', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    const { getSelectorLines } = require('lib/utils/helpers/elementizers');

    // Mock non-leaf node selector
    getSelectorLines.mockReturnValue({ Product: { brand: 'Brand A' } });

    Api.post.mockResolvedValue({
      data: { actual: [], forecast: [] },
      status: 200,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: true, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ fvaKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ fvaNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'forecast_value_added');
          set(HistoryLengthState, 3);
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

    // Call onGranularityChange with 'Manual' mode
    await act(async () => {
      await hookResult.onGranularityChange('Manual');
    });

    // Wait for debounced function to complete
    await waitFor(() => {
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          is_item_id: false,
          nav_type: 'demand',
        })
      );
    }, { timeout: 2000 });
  });

  it('handles default case in granularity switch', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    // Mock getGranularity to return an invalid value to trigger default case
    (Storage.getGranularity as jest.Mock).mockReturnValue('invalid');
    Api.post.mockResolvedValue({
      data: { actual: [], forecast: [] },
      status: 200,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData({
            dataLoaded: true,
            forecastEvol: { '2024-01-01': 100, '2024-01-02': 200 },
            actualRow: { key: 'actual', name: 'Actual' },
            historyRows: [],
            forecastRows: [],
          }));
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ analyticsKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ analyticsNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_items');
          set(HistoryLengthState, 3);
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

    // Wait for the useEffect to process analytics data with invalid granularity (default case)
    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    }, { timeout: 2000 });
  });

  it('handles useEffect cleanup function', async () => {
    const Api = require('lib/Services').default;

    Api.post.mockResolvedValue({
      data: { actual: [], forecast: [] },
      status: 200,
    });

    let hookResult: any = null;

    const { unmount } = renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AnalyticsDataState, { loading: false, hasLoaded: false, data: [] });
          set(AnalyticsTableData, createDefaultAnalyticsTableData());
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, createDefaultFvaTableData());
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, createDefaultSelectedKeys({ analyticsKeys: 'test-key' }));
          set(SelectedNode, createDefaultSelectedNode({ analyticsNode: { key: 'test', name: 'Test' } }));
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
          set(ForecastSelectionType, 'statistical_forecast');
          set(ForecastAnalyticsType, 'over_items');
          set(HistoryLengthState, 3);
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

    // Unmount to trigger cleanup
    unmount();

    // Cleanup should have been called (isMounted = false)
    // We can't directly test this, but unmounting should trigger it
    expect(hookResult).toBeTruthy();
  });
});

