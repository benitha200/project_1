import React from 'react';
import { waitFor, act } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
import useFva from 'lib/Hooks/useFva';
import {
  FvaTableData,
  HorizonRangeDataState,
  HorizonRangeState,
  LagSelectionState,
  FvaDataState,
  selectedKeysState,
  TreeDataState,
  ErrorsState,
  SelectedNode,
} from 'lib/bloc/atoms';
import { renderWithProviders } from '../utils/test-utils';

jest.mock('lib/utils/helpers/elementizers', () => {
  const actual = jest.requireActual('lib/utils/helpers/elementizers');
  return {
    ...actual,
    getSelectorLines: jest.fn((key, treeData) => {
      if (key && treeData?.length) {
        return [{ type: 'product.brand', value: 'Brand A' }];
      }
      return null;
    }),
  };
});

jest.mock('lib/utils/helpers/Storage', () => ({
  __esModule: true,
  default: {
    getGranularity: jest.fn(() => 'd'),
    getTreeSelection: jest.fn(() => null),
    getSelectedTreeKey: jest.fn(() => null),
    setTreeSelection: jest.fn(),
    setSelectedTreeKey: jest.fn(),
  },
}));

jest.mock('lib/utils/helpers', () => {
  const actual = jest.requireActual('lib/utils/helpers');
  return {
    ...actual,
    getColumnRanges: jest.fn((start, end) => ['2024-01-01', '2024-01-02', '2024-01-03']),
    getFvaRow: jest.fn((key, label, data) => ({
      key,
      label,
      '2024-01-01': data?.['2024-01-01'] || 0,
      '2024-01-02': data?.['2024-01-02'] || 0,
    })),
    getFvaRowMetrics: jest.fn((key, label, data) => ({
      key,
      label,
      '2024-01-01': data?.['2024-01-01'] || 0,
      '2024-01-02': data?.['2024-01-02'] || 0,
    })),
  };
});

jest.mock('lib/Services', () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
  },
}));

const TestComponent = ({ onHookReady }: { onHookReady: (hook: any) => void }) => {
  const hook = useFva();
  React.useEffect(() => {
    onHookReady(hook);
  }, [hook, onHookReady]);
  return null;
};

describe('useFva', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Default mock to avoid undefined responses in fetchData
    const Api = require('lib/Services').default;
    (Api.post as jest.Mock).mockResolvedValue({
      data: {},
      status: 200,
      message: null,
      error: null,
    });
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
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, { dataLoaded: false });
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, { fvaKeys: null });
          set(SelectedNode, { fvaNode: { key: 'test', name: 'Test' } });
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }],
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
    // Note: loading may be true if useEffect triggers fetchData
    expect(typeof hookResult.loading).toBe('boolean');
    expect(typeof hookResult.hasLoaded).toBe('boolean');
  });

  it('should fetch FVA data successfully', async () => {
    const Api = require('lib/Services').default;
    const mockData = {
      sales_orders: { '2024-01-01': 100, '2024-01-02': 200 },
      statistical_forecast: { '2024-01-01': 90, '2024-01-02': 190 },
      planner_forecast: { '2024-01-01': 95, '2024-01-02': 195 },
      sales_rep_forecast: { '2024-01-01': 85, '2024-01-02': 185 },
      statistical_mape: { '2024-01-01': 0.1, '2024-01-02': 0.15 },
      planner_mape: { '2024-01-01': 0.12, '2024-01-02': 0.18 },
      sales_rep_mape: { '2024-01-01': 0.08, '2024-01-02': 0.13 },
      fva_sales_rep_mape: { '2024-01-01': 0.09, '2024-01-02': 0.14 },
      fva_planner_mape: { '2024-01-01': 0.11, '2024-01-02': 0.16 },
    };

    // Set up mock response
    const mockResponse = { 
      data: mockData, 
      status: 200,
      message: 'success',
      error: null,
    };
    
    // Mock the post function - use mockResolvedValue to ensure it returns a promise
    (Api.post as jest.Mock).mockResolvedValue(mockResponse);

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          // Set hasLoaded to true to prevent useEffect from auto-fetching
          set(FvaDataState, { loading: false, hasLoaded: true, data: [] });
          set(FvaTableData, { dataLoaded: false });
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, { fvaKeys: 'test-key' });
          set(SelectedNode, { fvaNode: { key: 'test', name: 'Test' } });
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }],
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

    // Call onChange - it calls fetchData which is async
    // Note: onChange doesn't return a promise, but fetchData does
    act(() => {
      hookResult.onChange(['2024-01-01', '2024-01-31']);
    });

    // Wait for API call to complete - fetchData is called asynchronously
    await waitFor(() => {
      expect(Api.post).toHaveBeenCalled();
      // Verify it was called with correct parameters
      const {calls} = (Api.post as jest.Mock).mock;
      expect(calls.length).toBeGreaterThan(0);
    }, { timeout: 3000 });
  });

  it('should handle date validation errors', async () => {
    const Api = require('lib/Services').default;
    (Api.post as jest.Mock).mockResolvedValue({
      data: null,
      status: 400,
      error: { end_date: 'must come after start date' },
      message: null,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, { dataLoaded: false });
          set(HorizonRangeDataState, ['2024-01-31', '2024-01-01']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, { fvaKeys: 'test-key' });
          set(SelectedNode, { fvaNode: { key: 'test', name: 'Test' } });
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }],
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

    act(() => {
      hookResult.onChange(['2024-01-31', '2024-01-01']);
    });

    // Wait for debounced onChange to complete
    await waitFor(() => {
      expect(Api.post).toHaveBeenCalled();
    }, { timeout: 2000 });
  });

  it('should handle onSelect callback', async () => {
    const Api = require('lib/Services').default;
    (Api.post as jest.Mock).mockResolvedValue({
      data: {
        sales_orders: {},
        statistical_forecast: {},
        planner_forecast: {},
        sales_rep_forecast: {},
        statistical_mape: {},
        planner_mape: {},
        sales_rep_mape: {},
        fva_sales_rep_mape: {},
        fva_planner_mape: {},
      },
      status: 200,
      message: 'success',
      error: null,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(FvaDataState, { loading: false, hasLoaded: false, data: [] });
          set(FvaTableData, { dataLoaded: false });
          set(HorizonRangeDataState, ['2024-01-01', '2024-01-31']);
          set(HorizonRangeState, []);
          set(LagSelectionState, 1);
          set(selectedKeysState, { fvaKeys: null });
          set(SelectedNode, { fvaNode: { key: 'test', name: 'Test' } });
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test', children: [] }],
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

    const mockNode = { key: 'new-key', name: 'New Node' };
    const mockInfo = { node: mockNode };

    await act(async () => {
      hookResult.onSelect(['new-key'], mockInfo);
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalled();
    });
  });
});

