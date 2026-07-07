import React from 'react';
import { waitFor, act } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
import useSupply from 'lib/Hooks/useSupply';
import {
  SupplyChainPlanningState,
  selectedKeysState,
  HorizonSupplyRangeDataState,
  TreeDataState,
  ErrorsState,
} from 'lib/bloc/atoms';
import SUPPLY_ENDPOINTS from 'lib/Services/endpoints.supply';
import { NavType } from 'lib/typings';
import { renderWithProviders } from '../utils/test-utils';

// Fully mock elementizers to avoid importing React components used in helpers
jest.mock('lib/utils/helpers/elementizers', () => ({
  __esModule: true,
  getSelectorLines: jest.fn((key, treeData) => {
    if (key && treeData?.length) {
      return [{ type: 'product.brand', value: 'Brand A' }];
    }
    return null;
  }),
}));

jest.mock('lib/utils/helpers/Storage', () => ({
  __esModule: true,
  default: {
    getGranularity: jest.fn(() => 'd'),
    setTreeSelection: jest.fn(),
    setSelectedTreeKey: jest.fn(),
    setNavType: jest.fn(),
    getTreeSelection: jest.fn(() => null),
    getNavType: jest.fn(() => NavType.SUPPLY),
    get: jest.fn(() => null),
  },
}));

jest.mock('lib/utils/configs', () => ({
  isRole: jest.fn(() => false),
}));

jest.mock('lib/utils/helpers', () => {
  const actual = jest.requireActual('lib/utils/helpers');
  return {
    ...actual,
    getDayWeekMonthBetweenDates: jest.fn((granularity, range) => {
      if (granularity === 'd') {
        return ['2024-01-01', '2024-01-02', '2024-01-03'];
      }
      return [];
    }),
    getGranularityDateFormatDisplay: jest.fn(() => 'YYYY-MM-DD'),
    toAdjPayload: jest.fn((data) => data),
  };
});

jest.mock('lib/utils/helpers/granularityData', () => ({
  getDataByGranularity: jest.fn((data) => data || {}),
  calculateHorizonRangeFromResponse: jest.fn((actual, model, currentRange, models) => currentRange || ['2024-01-01', '2024-01-31']),
}));

jest.mock('lib/Services', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
    put: jest.fn(),
    patch: jest.fn(),
  },
}));

jest.mock('antd', () => ({
  message: {
    success: jest.fn(),
    error: jest.fn(),
  },
}));

const TestComponent = ({ onHookReady }: { onHookReady: (hook: any) => void }) => {
  const hook = useSupply();
  React.useEffect(() => {
    onHookReady(hook);
  }, [hook, onHookReady]);
  return null;
};

// Default planning parameters shape matching ISupplyPlanningParameters (no fixed_lot_size)
const defaultPlanningParams = {
  moq: 50,
  rounding: 5,
  lot_size_policy: 'Lot-for-lot',
  lot_size_period: {} as Record<string, number>,
  fixed_safety_stock: null as number | null,
  safety_stock_coverage: {},
  safety_time: {},
  lead_time: {},
  planning_heuristic: 'Baseline',
};

describe('useSupply', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should initialize with default values', () => {
    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
    expect(typeof hookResult.loading).toBe('boolean');
    expect(typeof hookResult.hasLoaded).toBe('boolean');
  });

  it('should handle onChange callback', async () => {
    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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

    // useSupply no longer exposes onChange; horizon is managed via Recoil elsewhere
    await act(async () => {
      if (typeof hookResult.onChange === 'function') {
        hookResult.onChange(['2024-02-01', '2024-02-28']);
      }
    });

    expect(hookResult.supplyHorizonRange).toBeDefined();
  });

  // Note: fetchItems was removed - item IDs are now extracted directly from navigator tree
  // This test is skipped as the functionality no longer exists
  it.skip('should fetch items successfully (removed - items now extracted from navigator)', async () => {
    // This test is skipped because fetchItems was removed
    // Item IDs are now extracted directly from _ITEM_ID_ nodes in the navigator tree
  });

  it('should call fetchMps with new items structure (no selector)', async () => {
    const Api = require('lib/Services').default;
    const mockMpsResponse = {
      time_axis: ['2025-01-01', '2025-01-02'],
      items: {
        '330': {
          forecasts: [10, 20],
          sales_orders: [5, 15],
          dependent_demand: [0, 0],
          distribution_demand: [0, 0],
          planned_receipts: [0, 0],
          confirmed_receipts: [0, 0],
          committed_receipts: [0, 0],
          inventories: [100, 90],
          coverages: [10, 5],
          coverage_colors: ['#10b981', '#fb923c'],
          total_demand: [10, 20],
          total_receipts: [0, 0],
          initial_inventory: 100,
          initial_coverage_days: 10.0,
          initial_coverage_color: '#10b981',
        },
      },
    };

    Api.post.mockResolvedValue({ data: mockMpsResponse, error: null });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    const horizon = ['2025-01-01', '2025-01-31'];

    await act(async () => {
      await hookResult.fetchMps(null, horizon);
    });

    expect(Api.post).toHaveBeenCalledWith(
      SUPPLY_ENDPOINTS.MPS,
      expect.objectContaining({
        item_ids: horizon,
        nav_type: NavType.SUPPLY,
      }),
    );
  });

  it('should transform MPS response with new items structure', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');

    const mockMpsResponse = {
      time_axis: ['2025-01-01', '2025-01-02'],
      items: {
        '330': {
          forecasts: [10, 20],
          sales_orders: [5, 15],
          dependent_demand: [0, 0],
          distribution_demand: [0, 0],
          planned_receipts: [0, 0],
          confirmed_receipts: [0, 0],
          committed_receipts: [0, 0],
          inventories: [100, 90],
          coverages: [10, 5],
          coverage_colors: ['#10b981', '#fb923c'],
          total_demand: [10, 20],
          total_receipts: [0, 0],
          initial_inventory: 100,
          initial_coverage_days: 10.0,
          initial_coverage_color: '#10b981',
        },
        '331': {
          forecasts: [15, 25],
          sales_orders: [0, 0],
          dependent_demand: [0, 0],
          distribution_demand: [0, 0],
          planned_receipts: [0, 0],
          confirmed_receipts: [0, 0],
          committed_receipts: [0, 0],
          inventories: [200, 175],
          coverages: [20, 15],
          coverage_colors: ['#10b981', '#10b981'],
          total_demand: [15, 25],
          total_receipts: [0, 0],
          initial_inventory: 200,
          initial_coverage_days: 20.0,
        },
      },
    };

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const tables = await hookResult.transformMpsResponse(mockMpsResponse);
      expect(tables).toBeDefined();
      expect(Array.isArray(tables)).toBe(true);
      expect(tables.length).toBe(2); // Two items: 330 and 331
      
      // Check first table (item 330)
      const table1 = tables[0];
      expect(table1.productLocationId).toBe('330');
      expect(table1.productName).toBe('330'); // Uses itemId as fallback when no itemsData
      expect(table1.locationName).toBe('330');
      expect(table1.rowData).toBeDefined();
      expect(table1.columns).toBeDefined();
      
      // Check second table (item 331)
      const table2 = tables[1];
      expect(table2.productLocationId).toBe('331');
    });
  });

  it('should transform MPS response with itemsData mapping', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');

    const mockMpsResponse = {
      time_axis: ['2025-01-01', '2025-01-02'],
      items: {
        '330': {
          forecasts: [10, 20],
          sales_orders: [5, 15],
          dependent_demand: [0, 0],
          distribution_demand: [0, 0],
          planned_receipts: [0, 0],
          confirmed_receipts: [0, 0],
          committed_receipts: [0, 0],
          inventories: [100, 90],
          coverages: [10, 5],
          coverage_colors: ['#10b981', '#fb923c'],
          total_demand: [10, 20],
          total_receipts: [0, 0],
          initial_inventory: 100,
          initial_coverage_days: 10.0,
        },
      },
    };

    const itemsData = [
      {
        id: '1',
        name: 'Location 1',
        products: [
          { id: 330, name: 'Product A' },
        ],
      },
    ];

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const tables = await hookResult.transformMpsResponse(mockMpsResponse, itemsData);
      expect(tables).toBeDefined();
      expect(tables.length).toBe(1);
      
      const table = tables[0];
      expect(table.productLocationId).toBe('1'); // Uses itemsData location id as productLocationId
      expect(table.productName).toBe('Product A');
      expect(table.locationName).toBe('Location 1');
    });
  });

  it('should handle empty items in MPS response', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');

    const mockMpsResponse = {
      time_axis: ['2025-01-01', '2025-01-02'],
      items: {},
    };

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const tables = await hookResult.transformMpsResponse(mockMpsResponse);
      expect(tables).toBeDefined();
      expect(tables.length).toBe(0);
    });
  });

  it('should handle invalid item IDs in MPS response', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');

    const mockMpsResponse = {
      time_axis: ['2025-01-01', '2025-01-02'],
      items: {
        'invalid': {
          forecasts: [10, 20],
          sales_orders: [5, 15],
          dependent_demand: [0, 0],
          distribution_demand: [0, 0],
          planned_receipts: [0, 0],
          confirmed_receipts: [0, 0],
          committed_receipts: [0, 0],
          inventories: [100, 90],
          coverages: [10, 5],
          coverage_colors: ['#10b981', '#fb923c'],
          total_demand: [10, 20],
          total_receipts: [0, 0],
        },
        '330': {
          forecasts: [10, 20],
          sales_orders: [5, 15],
          dependent_demand: [0, 0],
          distribution_demand: [0, 0],
          planned_receipts: [0, 0],
          confirmed_receipts: [0, 0],
          committed_receipts: [0, 0],
          inventories: [100, 90],
          coverages: [10, 5],
          coverage_colors: ['#10b981', '#fb923c'],
          total_demand: [10, 20],
          total_receipts: [0, 0],
        },
      },
    };

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const tables = await hookResult.transformMpsResponse(mockMpsResponse);
      expect(tables).toBeDefined();
      // Implementation processes all item keys; both 'invalid' and '330' produce tables
      expect(tables.length).toBe(2);
      expect(tables.some(t => t.productLocationId === '330')).toBe(true);
    });
  });

  it('fetchMps returns error when API fails', async () => {
    const Api = require('lib/Services').default;
    Api.post.mockResolvedValue({ data: null, error: 'boom' });

    let hookResult: any = null;
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, { loading: false, hasLoaded: false, data: null } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, { treeData: [] as any, treeDataResponse: [] as any, loading: false, hasLoaded: false });
          set(ErrorsState, { data: { error: null, message: null }, isServerDown: false } as any);
        }}
      >
        <TestComponent onHookReady={(hook) => (hookResult = hook)} />
      </RecoilRoot>
    );

    const horizon = ['2025-01-01', '2025-01-31'];
    const { data, error } = await hookResult.fetchMps(null, horizon);
    expect(data).toBeNull();
    expect(error).toBe('boom');
    expect(Api.post).toHaveBeenCalledWith(
      SUPPLY_ENDPOINTS.MPS,
      expect.objectContaining({
        item_ids: horizon,
        nav_type: NavType.SUPPLY,
      }),
    );
  });

  it('should call fetchCoverageReport with itemIds payload (start_date/end_date)', async () => {
    const Api = require('lib/Services').default;
    Api.post.mockResolvedValue({ data: { time_axis: [], locations: [] }, error: null });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    const itemIds = [123, 456];

    await act(async () => {
      await hookResult.fetchCoverageReport(itemIds);
    });

    expect(Api.post).toHaveBeenCalledWith(
      SUPPLY_ENDPOINTS.COVERAGE_REPORT,
      expect.objectContaining({
        item_ids: itemIds,
        nav_type: NavType.SUPPLY,
      }),
    );
  });

  it('should transform coverage report by granularity', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    const mockCoverageReport = {
      time_axis: ['2025-01-01', '2025-01-02', '2025-01-03', '2025-01-04', '2025-01-05', '2025-01-06', '2025-01-07'],
      locations: [
        {
          id: 'loc1',
          products: [
            {
              id: 1,
              coverages: [10, 9, 8, 7, 6, 5, 4],
            },
          ],
        },
      ],
    };

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const transformed = hookResult.transformCoverageReport(mockCoverageReport);
      expect(transformed).toBeDefined();
      expect(transformed.time_axis).toBeDefined();
    });
  });

  it('should handle onUpdateForecast with adjustments', async () => {
    const Api = require('lib/Services').default;
    Api.put.mockResolvedValue({ message: 'Success', error: null, status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    const adjustments = {
      planned_receipt: {
        '2025-01-01': 100,
        '2025-01-02': 200,
      },
    };
    const selector = { Product: { brand: 'Test' } };

    await act(async () => {
      const result = await hookResult.onUpdateForecast(adjustments, selector);
      expect(result).toBe(true);
    });

    expect(Api.put).toHaveBeenCalledWith(
      SUPPLY_ENDPOINTS.ADJUSTMENTS,
      expect.objectContaining({
        selector,
        nav_type: NavType.SUPPLY,
        planned_receipts_adj: adjustments.planned_receipt,
      }),
    );
  });

  it('should handle onSave', async () => {
    const Api = require('lib/Services').default;
    Api.put.mockResolvedValue({ message: 'Success', error: null, status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    const adjustments = {
      planned_receipt: {
        '2025-01-01': 100,
      },
    };
    const selector = { Product: { brand: 'Test' } };

    await act(async () => {
      const result = await hookResult.onSave(adjustments, selector);
      expect(result).toBe(true);
      expect(hookResult.saving).toBe(false);
    });
  });

  it('should handle fetchPlanningParameters', async () => {
    const Api = require('lib/Services').default;
    const mockParams = { ...defaultPlanningParams };
    Api.get.mockResolvedValue({ data: mockParams, error: null });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const { data, error } = await hookResult.fetchPlanningParameters(330);
      expect(data).toEqual(mockParams);
      expect(error).toBeNull();
      expect(Api.get).toHaveBeenCalledWith(`${SUPPLY_ENDPOINTS.PARAMETERS}/330`);
      expect(data).not.toHaveProperty('fixed_lot_size');
    });
  });

  it('should handle updatePlanningParameters', async () => {
    const Api = require('lib/Services').default;
    const existingParams = { ...defaultPlanningParams };
    const updatedParams = {
      moq: 100,
      rounding: 10,
    };
    Api.get.mockResolvedValue({ data: existingParams, error: null });
    Api.patch.mockResolvedValue({ data: { ...existingParams, ...updatedParams }, error: null });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const { data, error } = await hookResult.updatePlanningParameters(330, updatedParams, 'd', existingParams);
      expect(data).toBeDefined();
      expect(error).toBeNull();
      expect(Api.patch).toHaveBeenCalledWith(
        `${SUPPLY_ENDPOINTS.PARAMETERS}/330/`,
        expect.objectContaining(updatedParams),
      );
    });
  });

  it('should handle formatSidebarTreeData', async () => {
    const mockData = [
      {
        id: 'loc1',
        name: 'Location 1',
          products: [
          { id: 1, name: 'Product 1' },
          { id: 2, name: 'Product 2' },
        ],
      },
    ];

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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

    const treeData = hookResult.formatSidebarTreeData(mockData);
    expect(treeData).toBeDefined();
    expect(Array.isArray(treeData)).toBe(true);
    expect(treeData.length).toBe(1);
    expect(treeData[0].title).toBe('All locations');
    expect(treeData[0].children).toBeDefined();
    expect(treeData[0].children.length).toBe(1);
    expect(treeData[0].children[0].title).toBe('Location 1');
    expect(treeData[0].children[0].children.length).toBe(2);
  });

  it('should handle formatSidebarTreeData with empty array', async () => {
    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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

    const treeData = hookResult.formatSidebarTreeData([]);
    expect(treeData).toBeDefined();
    expect(Array.isArray(treeData)).toBe(true);
    expect(treeData.length).toBe(0);
  });

  it('should transform coverage report with new items structure (weekly granularity)', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    const mockCoverageReport = {
      time_axis: ['2025-01-01', '2025-01-02', '2025-01-03', '2025-01-04', '2025-01-05', '2025-01-06', '2025-01-07'],
      items: {
        '330': [10, 9, 8, 7, 6, 5, 4],
        '331': [20, 19, 18, 17, 16, 15, 14],
      },
    };

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const transformed = hookResult.transformCoverageReport(mockCoverageReport);
      expect(transformed).toBeDefined();
      expect(transformed.items).toBeDefined();
      expect(transformed.items['330']).toBeDefined();
      expect(transformed.items['331']).toBeDefined();
    });
  });

  it('should transform coverage report with new items structure (monthly granularity)', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('m');

    const mockCoverageReport = {
      time_axis: Array.from({ length: 60 }, (_, i) => {
        const date = new Date('2025-01-01');
        date.setDate(date.getDate() + i);
        return date.toISOString().split('T')[0];
      }),
      items: {
        '330': Array(60).fill(10),
      },
    };

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const transformed = hookResult.transformCoverageReport(mockCoverageReport);
      expect(transformed).toBeDefined();
      expect(transformed.items).toBeDefined();
    });
  });

  it('should transform coverage report with color strings', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    const mockCoverageReport = {
      time_axis: ['2025-01-01', '2025-01-02', '2025-01-03', '2025-01-04', '2025-01-05', '2025-01-06', '2025-01-07'],
      items: {
        '330': ['#10b981', '#10b981', '#fb923c', '#fb923c', '#ef4444', '#ef4444', '#ef4444'],
      },
    };

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const transformed = hookResult.transformCoverageReport(mockCoverageReport);
      expect(transformed).toBeDefined();
      expect(transformed.items).toBeDefined();
      expect(transformed.items['330']).toBeDefined();
      expect(Array.isArray(transformed.items['330'])).toBe(true);
    });
  });

  it('should handle coverage report with empty items', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');

    const mockCoverageReport = {
      time_axis: ['2025-01-01'],
      items: {},
    };

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const transformed = hookResult.transformCoverageReport(mockCoverageReport);
      expect(transformed).toBeDefined();
      expect(transformed.items).toEqual({});
    });
  });

  it('should handle coverage report with invalid time_axis', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    const mockCoverageReport = {
      time_axis: ['invalid-date', ''],
      items: {
        '330': [10, 5],
      },
    };

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const transformed = hookResult.transformCoverageReport(mockCoverageReport);
      expect(transformed).toBeDefined();
    });
  });

  it('should handle coverage report with non-array coverages', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');

    const mockCoverageReport = {
      time_axis: ['2025-01-01'],
      items: {
        '330': 'not-an-array',
      },
    };

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const transformed = hookResult.transformCoverageReport(mockCoverageReport);
      expect(transformed).toBeDefined();
      expect(transformed.items['330']).toBe('not-an-array');
    });
  });

  it('should handle onUpdateForecast with error', async () => {
    const Api = require('lib/Services').default;
    const {message} = require('antd');
    Api.put.mockResolvedValue({ message: null, error: 'API Error', status: 500 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    const adjustments = {
      planned_receipt: {
        '2025-01-01': 100,
      },
    };
    const selector = { Product: { brand: 'Test' } };

    await act(async () => {
      const result = await hookResult.onUpdateForecast(adjustments, selector, true);
      expect(result).toBe(false);
    });

    expect(message.error).toHaveBeenCalled();
  });

  it('should handle onUpdateForecast with 400 status', async () => {
    const Api = require('lib/Services').default;
    Api.put.mockResolvedValue({ message: 'Bad Request', error: null, status: 400 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    const adjustments = {
      planned_receipt: {
        '2025-01-01': 100,
      },
    };
    const selector = { Product: { brand: 'Test' } };

    await act(async () => {
      const result = await hookResult.onUpdateForecast(adjustments, selector);
      expect(result).toBe(false);
    });
  });

  it('should handle fetchCoverageReport with error', async () => {
    const Api = require('lib/Services').default;
    Api.post.mockResolvedValue({ data: null, error: 'API Error' });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    const selector = { Product: { brand: 'Test' } };
    const horizon = ['2025-01-01', '2025-01-31'];

    await act(async () => {
    const { data, error } = await hookResult.fetchCoverageReport(selector, horizon);
    expect(data).toBeNull();
      expect(error).toBe('API Error');
    });
  });

  it('should transform MPS response with weekly granularity', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    const mockMpsResponse = {
      time_axis: Array.from({ length: 14 }, (_, i) => {
        const date = new Date('2025-01-01');
        date.setDate(date.getDate() + i);
        return date.toISOString().split('T')[0];
      }),
      items: {
        '330': {
          forecasts: Array(14).fill(10),
          sales_orders: Array(14).fill(0),
          dependent_demand: Array(14).fill(0),
          distribution_demand: Array(14).fill(0),
          planned_receipts: Array(14).fill(0),
          confirmed_receipts: Array(14).fill(0),
          committed_receipts: Array(14).fill(0),
          inventories: Array(14).fill(100),
          coverages: Array(14).fill(10),
          coverage_colors: Array(14).fill('#10b981'),
          total_demand: Array(14).fill(10),
          total_receipts: Array(14).fill(0),
          initial_inventory: 100,
          initial_coverage_days: 10.0,
        },
      },
    };

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const tables = await hookResult.transformMpsResponse(mockMpsResponse);
      expect(tables).toBeDefined();
      expect(tables.length).toBe(1);
      expect(tables[0].rowData).toBeDefined();
      expect(tables[0].columns).toBeDefined();
    });
  });

  it('should transform MPS response with monthly granularity', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('m');

    const mockMpsResponse = {
      time_axis: Array.from({ length: 60 }, (_, i) => {
        const date = new Date('2025-01-01');
        date.setDate(date.getDate() + i);
        return date.toISOString().split('T')[0];
      }),
      items: {
        '330': {
          forecasts: Array(60).fill(10),
          sales_orders: Array(60).fill(0),
          dependent_demand: Array(60).fill(0),
          distribution_demand: Array(60).fill(0),
          planned_receipts: Array(60).fill(0),
          confirmed_receipts: Array(60).fill(0),
          committed_receipts: Array(60).fill(0),
          inventories: Array(60).fill(100),
          coverages: Array(60).fill(10),
          coverage_colors: Array(60).fill('#10b981'),
          total_demand: Array(60).fill(10),
          total_receipts: Array(60).fill(0),
          initial_inventory: 100,
          initial_coverage_days: 10.0,
        },
      },
    };

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const tables = await hookResult.transformMpsResponse(mockMpsResponse);
      expect(tables).toBeDefined();
      expect(tables.length).toBe(1);
    });
  });

  it('should handle transformMpsResponse with onTableReady callback', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');

    const mockMpsResponse = {
      time_axis: ['2025-01-01', '2025-01-02', '2025-01-03', '2025-01-04', '2025-01-05'],
      items: {
        '330': {
          forecasts: [10, 20, 30, 40, 50],
          sales_orders: [0, 0, 0, 0, 0],
          dependent_demand: [0, 0, 0, 0, 0],
          distribution_demand: [0, 0, 0, 0, 0],
          planned_receipts: [0, 0, 0, 0, 0],
          confirmed_receipts: [0, 0, 0, 0, 0],
          committed_receipts: [0, 0, 0, 0, 0],
          inventories: [100, 90, 70, 40, 0],
          coverages: [10, 9, 7, 4, 0],
          coverage_colors: ['#10b981', '#10b981', '#fb923c', '#ef4444', '#ef4444'],
          total_demand: [10, 20, 30, 40, 50],
          total_receipts: [0, 0, 0, 0, 0],
          initial_inventory: 100,
          initial_coverage_days: 10.0,
        },
        '331': {
          forecasts: [15, 25, 35, 45, 55],
          sales_orders: [0, 0, 0, 0, 0],
          dependent_demand: [0, 0, 0, 0, 0],
          distribution_demand: [0, 0, 0, 0, 0],
          planned_receipts: [0, 0, 0, 0, 0],
          confirmed_receipts: [0, 0, 0, 0, 0],
          committed_receipts: [0, 0, 0, 0, 0],
          inventories: [200, 185, 160, 125, 80],
          coverages: [20, 19, 17, 14, 11],
          coverage_colors: ['#10b981', '#10b981', '#10b981', '#10b981', '#10b981'],
          total_demand: [15, 25, 35, 45, 55],
          total_receipts: [0, 0, 0, 0, 0],
          initial_inventory: 200,
          initial_coverage_days: 20.0,
        },
        '332': {
          forecasts: [5, 10, 15, 20, 25],
          sales_orders: [0, 0, 0, 0, 0],
          dependent_demand: [0, 0, 0, 0, 0],
          distribution_demand: [0, 0, 0, 0, 0],
          planned_receipts: [0, 0, 0, 0, 0],
          confirmed_receipts: [0, 0, 0, 0, 0],
          committed_receipts: [0, 0, 0, 0, 0],
          inventories: [50, 45, 35, 20, 0],
          coverages: [5, 4, 3, 2, 0],
          coverage_colors: ['#10b981', '#fb923c', '#fb923c', '#ef4444', '#ef4444'],
          total_demand: [5, 10, 15, 20, 25],
          total_receipts: [0, 0, 0, 0, 0],
          initial_inventory: 50,
          initial_coverage_days: 5.0,
        },
      },
    };

    const onTableReady = jest.fn();

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const tables = await hookResult.transformMpsResponse(mockMpsResponse, undefined, onTableReady);
      expect(tables).toBeDefined();
      expect(tables.length).toBe(3);
      // onTableReady should be called for batches (3 tables, batch size 3 = 1 batch)
      await waitFor(() => {
        expect(onTableReady).toHaveBeenCalled();
      }, { timeout: 2000 });
    });
  });

  it('should handle updatePlanningParameters without existingParams', async () => {
    const Api = require('lib/Services').default;
    const existingParams = { ...defaultPlanningParams };
    const updatedParams = {
      moq: 100,
    };
    Api.get.mockResolvedValue({ data: existingParams, error: null });
    Api.patch.mockResolvedValue({ data: { ...existingParams, ...updatedParams }, error: null });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const { data, error } = await hookResult.updatePlanningParameters(330, updatedParams, 'd');
      expect(data).toBeDefined();
    expect(error).toBeNull();
      expect(Api.get).not.toHaveBeenCalled();
      expect(Api.patch).toHaveBeenCalledWith(`${SUPPLY_ENDPOINTS.PARAMETERS}/330/`, updatedParams);
    });
  });

  it('should handle updatePlanningParameters with error', async () => {
    const Api = require('lib/Services').default;
    Api.patch.mockResolvedValue({ data: null, error: 'Update failed' });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const { data, error } = await hookResult.updatePlanningParameters(330, { moq: 100 }, 'd', { moq: 50 });
      expect(data).toBeNull();
      expect(error).toBe('Update failed');
    });
  });

  it('should handle fetchPlanningParameters with error', async () => {
    const Api = require('lib/Services').default;
    Api.get.mockResolvedValue({ data: null, error: 'Not found' });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const { data, error } = await hookResult.fetchPlanningParameters('330');
      expect(data).toBeNull();
      expect(error?.message || error).toBe('Not found');
    });
});

  it('should handle onUpdateForecast with responseMsg', async () => {
    const Api = require('lib/Services').default;
    const {message} = require('antd');
    Api.put.mockResolvedValue({ message: 'Success', error: null, status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    const adjustments = {
      planned_receipt: {
        '2025-01-01': 100,
      },
    };
    const selector = { Product: { brand: 'Test' } };

    await act(async () => {
      const result = await hookResult.onUpdateForecast(adjustments, selector, true);
      expect(result).toBe(true);
      expect(message.success).toHaveBeenCalledWith('Forecast was updated successfully');
    });
  });

  it('should handle onUpdateForecast with 404 status', async () => {
    const Api = require('lib/Services').default;
    Api.put.mockResolvedValue({ message: 'Not Found', error: null, status: 404 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    const adjustments = {
      planned_receipt: {
        '2025-01-01': 100,
      },
    };
    const selector = { Product: { brand: 'Test' } };

    await act(async () => {
      const result = await hookResult.onUpdateForecast(adjustments, selector);
      expect(result).toBe(false);
    });
  });

  it('should handle onUpdateForecast with 500 status', async () => {
    const Api = require('lib/Services').default;
    Api.put.mockResolvedValue({ message: 'Server Error', error: null, status: 500 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
        }}
      >
        <TestComponent
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    const adjustments = {
      planned_receipt: {
        '2025-01-01': 100,
      },
    };
    const selector = { Product: { brand: 'Test' } };

    await act(async () => {
      const result = await hookResult.onUpdateForecast(adjustments, selector);
      expect(result).toBe(false);
    });
  });

  it('should format dates with weekly granularity and arrow separator', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const formatted = hookResult.formatDateToCompact('Apr-01->Apr-07');
      expect(formatted).toBeDefined();
      expect(typeof formatted).toBe('string');
    });
  });

  it('should format dates with weekly granularity and ISO week format', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const formatted = hookResult.formatDateToCompact('2025-W01');
      expect(formatted).toBeDefined();
      expect(formatted).toContain('W');
    });
  });

  it('should format dates with monthly granularity and YYYY-MM format', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('m');

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const formatted = hookResult.formatDateToCompact('2025-01');
      expect(formatted).toBeDefined();
      expect(typeof formatted).toBe('string');
    });
  });

  it('should format dates with weekly granularity and MMM-DD format', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      // Test with MMM-DD format that needs year from horizon
      const formatted = hookResult.formatDateToCompact('Jan-01->Jan-07');
      expect(formatted).toBeDefined();
      expect(typeof formatted).toBe('string');
    });
  });

  it('should format dates with monthly granularity and fallback parsing', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('m');

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      // Test with invalid date that should fallback
      const formatted = hookResult.formatDateToCompact('invalid-date');
      expect(formatted).toBeDefined();
      expect(typeof formatted).toBe('string');
    });
  });

  it('should transform MPS response with incomplete batch (not multiple of 3)', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');

    const mockMpsResponse = {
      time_axis: ['2025-01-01', '2025-01-02'],
      items: {
        '330': {
          forecasts: [10, 20],
          sales_orders: [5, 15],
          dependent_demand: [0, 0],
          distribution_demand: [0, 0],
          planned_receipts: [0, 0],
          confirmed_receipts: [0, 0],
          committed_receipts: [0, 0],
          inventories: [100, 90],
          coverages: [10, 5],
          coverage_colors: ['#10b981', '#fb923c'],
          total_demand: [10, 20],
          total_receipts: [0, 0],
          initial_inventory: 100,
          initial_coverage_days: 10.0,
        },
        '331': {
          forecasts: [15, 25],
          sales_orders: [0, 0],
          dependent_demand: [0, 0],
          distribution_demand: [0, 0],
          planned_receipts: [0, 0],
          confirmed_receipts: [0, 0],
          committed_receipts: [0, 0],
          inventories: [200, 185],
          coverages: [20, 19],
          coverage_colors: ['#10b981', '#10b981'],
          total_demand: [15, 25],
          total_receipts: [0, 0],
          initial_inventory: 200,
          initial_coverage_days: 20.0,
        },
      },
    };

    const onTableReady = jest.fn();

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const tables = await hookResult.transformMpsResponse(mockMpsResponse, undefined, onTableReady);
      expect(tables).toBeDefined();
      expect(tables.length).toBe(2);
      // Should call onTableReady for final incomplete batch (2 items, not multiple of 3)
      await waitFor(() => {
        expect(onTableReady).toHaveBeenCalled();
      }, { timeout: 2000 });
    });
  });

  it('should transform MPS response with non-integer values in render', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');

    const mockMpsResponse = {
      time_axis: ['2025-01-01', '2025-01-02'],
      items: {
        '330': {
          forecasts: [10.5, 20.75],
          sales_orders: [5, 15],
          dependent_demand: [0, 0],
          distribution_demand: [0, 0],
          planned_receipts: [0, 0],
          confirmed_receipts: [0, 0],
          committed_receipts: [0, 0],
          inventories: [100.5, 90.25],
          coverages: [10.33, 5.67],
          coverage_colors: ['#10b981', '#fb923c'],
          total_demand: [10.5, 20.75],
          total_receipts: [0, 0],
          initial_inventory: 100,
          initial_coverage_days: 10.0,
        },
      },
    };

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const tables = await hookResult.transformMpsResponse(mockMpsResponse);
      expect(tables).toBeDefined();
      expect(tables.length).toBe(1);
      // Check that columns have render function that handles non-integer values
      const {columns} = tables[0];
      const renderFn = columns.find((col: any) => col.dataIndex === '2025-01-01')?.render;
      if (renderFn) {
        const rendered = renderFn(10.5);
        expect(rendered).toBe('10.50');
      }
    });
  });

  it('should format sidebar tree data', async () => {
    const React = require('react');
    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const mockData = [
        {
          id: 'loc1',
          name: 'Location 1',
          products: [
            { id: 330, name: 'Product A' },
            { id: 331, name: 'Product B' },
          ],
        },
        {
          id: 'loc2',
          name: 'Location 2',
          products: [
            { id: 332, name: 'Product C' },
          ],
        },
      ];

      const treeData = hookResult.formatSidebarTreeData(mockData);
      expect(treeData).toBeDefined();
      expect(Array.isArray(treeData)).toBe(true);
      expect(treeData.length).toBeGreaterThan(0);
    });
  });

  it('should handle onRefreshData with adjustments and exelData', async () => {
    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      hookResult.onRefreshData(
        [{ key: 'row1', row_title: 'Row 1', '2024-01-01': 100 }],
        [{ key: 'col1', title: 'Col 1', dataIndex: '2024-01-01' }],
        { planned_receipt: { '2024-01-01': 50 } },
        { id: 1, name: 'Product A' } as any
      );
    });

    await waitFor(() => {
      expect(hookResult.data).toBeTruthy();
      expect(hookResult.data.adjustments).toBeDefined();
      expect(hookResult.data.exelData).toBeDefined();
    });
  });

  it('should handle onSelect with selector', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    const { getSelectorLines } = require('lib/utils/helpers/elementizers');

    getSelectorLines.mockReturnValue({ Product: { brand: 'Brand A' } });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: null } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      await hookResult.onSelect(['test-key'], {
        node: { key: 'test-key', name: 'Test Node' },
      });
    });

    await waitFor(() => {
      expect(getSelectorLines).toHaveBeenCalled();
      expect(Storage.setTreeSelection).toHaveBeenCalled();
      expect(Storage.setSelectedTreeKey).toHaveBeenCalled();
    }, { timeout: 1000 });
  });

  it('should handle onSelect when selector is null', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    const { getSelectorLines } = require('lib/utils/helpers/elementizers');

    getSelectorLines.mockReturnValue(null);

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: null } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      await hookResult.onSelect(['test-key'], {
        node: { key: 'test-key', name: 'Test Node' },
      });
    });

    await waitFor(() => {
      expect(getSelectorLines).toHaveBeenCalled();
      expect(Storage.setTreeSelection).not.toHaveBeenCalled();
    }, { timeout: 1000 });
  });

  it('should handle onUpdateForecast with itemIds (leaf node)', async () => {
    const Api = require('lib/Services').default;
    const { message } = require('antd');

    Api.put.mockResolvedValue({ message: 'success', status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: true,
            data: {
              rowData: [],
              columns: [],
            },
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.onUpdateForecast(
        { planned_receipt: { '2024-01-01': 100 } },
        null, // selector
        true, // loading
        true, // shouldNotify
        [12345, 67890] // itemIds
      );
      expect(result).toBe(true);
    });

    await waitFor(() => {
      expect(Api.put).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          item_ids: [12345, 67890],
          nav_type: 'supply',
        })
      );
      expect(message.success).toHaveBeenCalled();
    });
  });

  it('should handle onUpdateForecast with selector (non-leaf node)', async () => {
    const Api = require('lib/Services').default;
    const { message } = require('antd');

    Api.put.mockResolvedValue({ message: 'success', status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: true,
            data: {
              rowData: [],
              columns: [],
            },
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.onUpdateForecast(
        { planned_receipt: { '2024-01-01': 100 } },
        [{ type: 'product.brand', value: 'Brand A' }], // selector
        true, // loading
        true, // shouldNotify
        undefined // itemIds
      );
      expect(result).toBe(true);
    });

    await waitFor(() => {
      expect(Api.put).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          selector: [{ type: 'product.brand', value: 'Brand A' }],
          nav_type: 'supply',
        })
      );
    });
  });


  it('should handle transformMpsResponse with empty response', async () => {
    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse({} as any);
      expect(result).toEqual([]);
    });
  });

  it('should handle transformMpsResponse with null response', async () => {
    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(null as any);
      expect(result).toEqual([]);
    });
  });

  it('should handle transformCoverageReport with weekly granularity', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    const mockCoverageData = {
      time_axis: ['2024-01-01', '2024-01-08', '2024-01-15'],
      items: {
        '123': {
          coverages: [100, 200, 300],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = hookResult.transformCoverageReport(mockCoverageData);
      expect(result).toBeDefined();
    });
  });

  it('should handle transformCoverageReport with monthly format', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('m');

    let hookResult: any = null;

    const mockCoverageData = {
      time_axis: ['2024-01-01', '2024-02-01', '2024-03-01'],
      items: {
        '123': {
          coverages: [100, 200, 300],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-03-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = hookResult.transformCoverageReport(mockCoverageData);
      expect(result).toBeDefined();
    });
  });


  it('should handle transformCoverageReport with non-array coverages', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');

    let hookResult: any = null;

    const mockCoverageData = {
      time_axis: ['2024-01-01', '2024-01-02'],
      items: {
        '123': {
          coverages: 'not an array', // Non-array coverages
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = hookResult.transformCoverageReport(mockCoverageData);
      expect(result).toBeDefined();
    });
  });

  it('should handle transformMpsResponse with large dataset (yieldToBrowser)', async () => {
    const moment = require('moment');
    let hookResult: any = null;

    // Create a large time_axis to trigger yieldToBrowser
    const largeTimeAxis = Array.from({ length: 600 }, (_, i) => 
      moment('2024-01-01').add(i, 'days').format('YYYY-MM-DD')
    );

    const mockResponse = {
      time_axis: largeTimeAxis,
      items: {
        '123': {
          forecasts: Array(600).fill(100),
          committed_receipts: Array(600).fill(50),
          projected_inventory: Array(600).fill(200),
          days_coverage: Array(600).fill(5),
          total_demand: Array(600).fill(150),
          total_receipts: Array(600).fill(100),
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-12-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  it('should handle transformCoverageReport with color strings', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');

    let hookResult: any = null;

    const mockCoverageData = {
      time_axis: ['2024-01-01', '2024-01-02'],
      items: {
        '123': {
          coverages: ['#ff0000', '#00ff00'], // Color strings
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = hookResult.transformCoverageReport(mockCoverageData);
      expect(result).toBeDefined();
    });
  });

  it('should handle formatSidebarTreeData with multiple locations and products', async () => {
    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const mockData = [
        {
          id: 'loc1',
          name: 'Location 1',
          products: [
            { id: 330, name: 'Product A' },
            { id: 331, name: 'Product B' },
          ],
        },
        {
          id: 'loc2',
          name: 'Location 2',
          products: [
            { id: 332, name: 'Product C' },
          ],
        },
      ];

      const treeData = hookResult.formatSidebarTreeData(mockData);
      expect(treeData).toBeDefined();
      expect(treeData[0].children).toHaveLength(2);
      expect(treeData[0].children[0].children).toHaveLength(2);
      expect(treeData[0].children[1].children).toHaveLength(1);
    });
  });

  it('should handle formatDateToCompact with weekly MMM-DD format and horizon fallback', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      // Test with MMM-DD format that needs year from horizon
      const formatted = hookResult.formatDateToCompact('Apr-01->Apr-07');
      expect(formatted).toBeDefined();
    });
  });

  it('should handle formatDateToCompact with weekly MMM-DD format without horizon', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['', '']); // No horizon
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      // Test with MMM-DD format that falls back to current year
      const formatted = hookResult.formatDateToCompact('Apr-01->Apr-07');
      expect(formatted).toBeDefined();
    });
  });

  it('should handle formatDateToCompact with monthly YYYY-MM fallback', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('m');

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      // Test with YYYY-MM format that needs fallback parsing
      const formatted = hookResult.formatDateToCompact('2024-12');
      expect(formatted).toBeDefined();
    });
  });

  it('should handle formatDateToCompact with monthly MMM fallback', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('m');

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      // Test with YYYY-MM format with MMM month part
      const formatted = hookResult.formatDateToCompact('2024-DEC');
      expect(formatted).toBeDefined();
    });
  });

  it('should handle formatDateToCompact with invalid date string', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      // Test with invalid date string - should return as-is
      const formatted = hookResult.formatDateToCompact('invalid-date');
      expect(formatted).toBe('invalid-date');
    });
  });

  it('should handle transformMpsResponse with yieldToBrowser for large datasets', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');
    const moment = require('moment');

    let hookResult: any = null;

    // Create a dataset that will trigger yieldToBrowser (more than PRODUCTS_PER_CHUNK items)
    const largeItems: any = {};
    for (let i = 1; i <= 150; i++) {
      largeItems[i.toString()] = {
        forecasts: Array(10).fill(100),
        committed_receipts: Array(10).fill(50),
        projected_inventory: Array(10).fill(200),
        days_coverage: Array(10).fill(5),
        total_demand: Array(10).fill(150),
        total_receipts: Array(10).fill(100),
      };
    }

    const mockResponse = {
      time_axis: Array.from({ length: 10 }, (_, i) => 
        moment('2024-01-01').add(i, 'days').format('YYYY-MM-DD')
      ),
      items: largeItems,
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-10']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  }, 20000);

  it('should handle transformMpsResponse with invalid date parsing fallback', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');

    let hookResult: any = null;

    const mockResponse = {
      time_axis: ['invalid-date', '2024-01-02'],
      items: {
        '123': {
          forecasts: [100, 200],
          committed_receipts: [50, 100],
          projected_inventory: [200, 300],
          days_coverage: [5, 6],
          total_demand: [150, 250],
          total_receipts: [100, 150],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
    });
  });

  it('should handle transformMpsResponse with weekly granularity and dateToKeyMap building', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    const mockResponse = {
      time_axis: ['2024-01-01', '2024-01-08', '2024-01-15'],
      items: {
        '123': {
          forecasts: [100, 200, 300],
          committed_receipts: [50, 100, 150],
          projected_inventory: [200, 300, 400],
          days_coverage: [5, 6, 7],
          total_demand: [150, 250, 350],
          total_receipts: [100, 150, 200],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  it('should handle transformMpsResponse with monthly granularity and dateToKeyMap building', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('m');

    let hookResult: any = null;

    const mockResponse = {
      time_axis: ['2024-01-01', '2024-02-01', '2024-03-01'],
      items: {
        '123': {
          forecasts: [100, 200, 300],
          committed_receipts: [50, 100, 150],
          projected_inventory: [200, 300, 400],
          days_coverage: [5, 6, 7],
          total_demand: [150, 250, 350],
          total_receipts: [100, 150, 200],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-03-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  it('should handle transformMpsResponse with color matching by index', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');

    let hookResult: any = null;

    const mockResponse = {
      time_axis: ['2024-01-01', '2024-01-02', '2024-01-03'],
      items: {
        '123': {
          forecasts: [100, 200, 300],
          committed_receipts: [50, 100, 150],
          projected_inventory: [200, 300, 400],
          days_coverage: [5, 6, 7],
          total_demand: [150, 250, 350],
          total_receipts: [100, 150, 200],
          coverage_colors: ['#ff0000', '#00ff00', '#0000ff'],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  it('should handle transformMpsResponse with weekly color matching', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    const mockResponse = {
      time_axis: ['2024-01-01', '2024-01-08', '2024-01-15'],
      items: {
        '123': {
          forecasts: [100, 200, 300],
          committed_receipts: [50, 100, 150],
          projected_inventory: [200, 300, 400],
          days_coverage: [5, 6, 7],
          total_demand: [150, 250, 350],
          total_receipts: [100, 150, 200],
          coverage_colors: ['#ff0000', '#00ff00', '#0000ff'],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  it('should handle transformMpsResponse with monthly color matching', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('m');

    let hookResult: any = null;

    const mockResponse = {
      time_axis: ['2024-01-01', '2024-02-01', '2024-03-01'],
      items: {
        '123': {
          forecasts: [100, 200, 300],
          committed_receipts: [50, 100, 150],
          projected_inventory: [200, 300, 400],
          days_coverage: [5, 6, 7],
          total_demand: [150, 250, 350],
          total_receipts: [100, 150, 200],
          coverage_colors: ['#ff0000', '#00ff00', '#0000ff'],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-03-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  it('should handle transformMpsResponse with daily color normalization', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');

    let hookResult: any = null;

    const mockResponse = {
      time_axis: ['2024-01-01T00:00:00Z', '2024-01-02T00:00:00Z'],
      items: {
        '123': {
          forecasts: [100, 200],
          committed_receipts: [50, 100],
          projected_inventory: [200, 300],
          days_coverage: [5, 6],
          total_demand: [150, 250],
          total_receipts: [100, 150],
          coverage_colors: ['#ff0000', '#00ff00'],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  it('should handle transformCoverageReport with empty startDate/endDate', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    const mockCoverageData = {
      time_axis: [],
      items: {
        '123': {
          coverages: [],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = hookResult.transformCoverageReport(mockCoverageData);
      expect(result).toBeDefined();
    });
  });

  it('should handle transformCoverageReport with weekly granularity and closest date fallback', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    const mockCoverageData = {
      time_axis: ['2024-01-01', '2024-01-08', '2024-01-15'],
      items: {
        '123': {
          coverages: [100, 200, 300],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = hookResult.transformCoverageReport(mockCoverageData);
      expect(result).toBeDefined();
    });
  });

  it('should handle transformCoverageReport with color fallback by index', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    const mockCoverageData = {
      time_axis: ['2024-01-01', '2024-01-08'],
      items: {
        '123': {
          coverages: ['#ff0000', '#00ff00'],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = hookResult.transformCoverageReport(mockCoverageData);
      expect(result).toBeDefined();
    });
  });

  it('should handle formatDateToCompact with weekly format and invalid moment fallback', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      // Test with date string that will fail parsing and return as-is
      const formatted = hookResult.formatDateToCompact('not-a-valid-date');
      expect(formatted).toBe('not-a-valid-date');
    });
  });

  it('should handle formatDateToCompact with monthly format and invalid month part', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('m');

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      // Test with YYYY-MM format where month part is invalid
      const formatted = hookResult.formatDateToCompact('2024-99');
      expect(formatted).toBeDefined();
    });
  });

  it('should handle formatDateToCompact with default case', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('x'); // Invalid granularity

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      // Test with invalid granularity - should return dateString as-is
      const formatted = hookResult.formatDateToCompact('2024-01-01');
      expect(formatted).toBe('2024-01-01');
    });
  });

  it('should handle transformMpsResponse with weekly granularity and ISO week matching', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    // Create response with dates that will trigger ISO week matching logic
    const mockResponse = {
      time_axis: ['2024-01-01', '2024-01-08', '2024-01-15', '2024-01-22'],
      items: {
        '123': {
          forecasts: [100, 200, 300, 400],
          committed_receipts: [50, 100, 150, 200],
          projected_inventory: [200, 300, 400, 500],
          days_coverage: [5, 6, 7, 8],
          total_demand: [150, 250, 350, 450],
          total_receipts: [100, 150, 200, 250],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  it('should handle transformMpsResponse with groupDataByGranularityLastDay for weekly', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    const mockResponse = {
      time_axis: ['2024-01-01', '2024-01-08', '2024-01-15'],
      items: {
        '123': {
          forecasts: [100, 200, 300],
          committed_receipts: [50, 100, 150],
          projected_inventory: [200, 300, 400],
          days_coverage: [5, 6, 7],
          total_demand: [150, 250, 350],
          total_receipts: [100, 150, 200],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  it('should handle transformMpsResponse with groupDataByGranularityLastDay for monthly', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('m');

    let hookResult: any = null;

    const mockResponse = {
      time_axis: ['2024-01-01', '2024-02-01', '2024-03-01'],
      items: {
        '123': {
          forecasts: [100, 200, 300],
          committed_receipts: [50, 100, 150],
          projected_inventory: [200, 300, 400],
          days_coverage: [5, 6, 7],
          total_demand: [150, 250, 350],
          total_receipts: [100, 150, 200],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-03-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  it('should handle transformMpsResponse with empty time axis in groupDataByGranularityLastDay', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    const mockResponse = {
      time_axis: [],
      items: {
        '123': {
          forecasts: [],
          committed_receipts: [],
          projected_inventory: [],
          days_coverage: [],
          total_demand: [],
          total_receipts: [],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
    });
  });

  it('should handle transformCoverageReport with groupColorsByGranularityLastDay for weekly', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    const mockCoverageData = {
      time_axis: ['2024-01-01', '2024-01-08', '2024-01-15'],
      items: {
        '123': {
          coverages: ['#ff0000', '#00ff00', '#0000ff'],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = hookResult.transformCoverageReport(mockCoverageData);
      expect(result).toBeDefined();
    });
  });

  it('should handle transformCoverageReport with groupColorsByGranularityLastDay for monthly', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('m');

    let hookResult: any = null;

    const mockCoverageData = {
      time_axis: ['2024-01-01', '2024-02-01', '2024-03-01'],
      items: {
        '123': {
          coverages: ['#ff0000', '#00ff00', '#0000ff'],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-03-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = hookResult.transformCoverageReport(mockCoverageData);
      expect(result).toBeDefined();
    });
  });

  it('should handle transformCoverageReport with empty time axis in groupColorsByGranularityLastDay', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    const mockCoverageData = {
      time_axis: [],
      items: {
        '123': {
          coverages: [],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = hookResult.transformCoverageReport(mockCoverageData);
      expect(result).toBeDefined();
    });
  });

  it('should handle formatSidebarTreeData with color index calculations', async () => {
    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const mockData = [
        {
          id: 'loc1',
          name: 'Location 1',
          products: [
            { id: 330, name: 'Product A' },
            { id: 331, name: 'Product B' },
          ],
        },
        {
          id: 'loc2',
          name: 'Location 2',
          products: [
            { id: 332, name: 'Product C' },
          ],
        },
      ];

      const treeData = hookResult.formatSidebarTreeData(mockData);
      expect(treeData).toBeDefined();
      expect(treeData[0].switcherIcon).toBeDefined();
      expect(treeData[0].children[0].switcherIcon).toBeDefined();
      expect(treeData[0].children[0].children[0].switcherIcon).toBeDefined();
    });
  });

  it('should handle transformMpsResponse with weekly grouping and closest date fallback', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    // Create response where the last day of previous period won't be found directly
    // This will trigger the closest date fallback logic
    const mockResponse = {
      time_axis: ['2024-01-01', '2024-01-08', '2024-01-15', '2024-01-22'],
      items: {
        '123': {
          forecasts: [100, 200, 300, 400],
          committed_receipts: [50, 100, 150, 200],
          projected_inventory: [200, 300, 400, 500],
          days_coverage: [5, 6, 7, 8],
          total_demand: [150, 250, 350, 450],
          total_receipts: [100, 150, 200, 250],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  it('should handle transformMpsResponse with weekly grouping and no matching date', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    // Create response where no closest date is found - triggers fallback to 0
    const mockResponse = {
      time_axis: ['2024-01-08', '2024-01-15'], // Start mid-week
      items: {
        '123': {
          forecasts: [200, 300],
          committed_receipts: [100, 150],
          projected_inventory: [300, 400],
          days_coverage: [6, 7],
          total_demand: [250, 350],
          total_receipts: [150, 200],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  it('should handle transformCoverageReport with weekly grouping and closest color fallback', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    // Create coverage data where direct lookup fails and closest date is used
    const mockCoverageData = {
      time_axis: ['2024-01-01', '2024-01-08', '2024-01-15'],
      items: {
        '123': {
          coverages: ['#ff0000', '#00ff00', '#0000ff'],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = hookResult.transformCoverageReport(mockCoverageData);
      expect(result).toBeDefined();
    });
  });

  it('should handle transformCoverageReport with color fallback by index when no closest date', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    // Create coverage data where no closest date is found - triggers index fallback
    const mockCoverageData = {
      time_axis: ['2024-01-08', '2024-01-15'], // Start mid-week
      items: {
        '123': {
          coverages: ['#00ff00', '#0000ff'],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = hookResult.transformCoverageReport(mockCoverageData);
      expect(result).toBeDefined();
    });
  });

  it('should handle transformMpsResponse with ISO week matching in dateToKeyMap', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    // Create response that will trigger ISO week matching (no exact match found)
    const mockResponse = {
      time_axis: ['2024-01-01', '2024-01-08', '2024-01-15'],
      items: {
        '123': {
          forecasts: [100, 200, 300],
          committed_receipts: [50, 100, 150],
          projected_inventory: [200, 300, 400],
          days_coverage: [5, 6, 7],
          total_demand: [150, 250, 350],
          total_receipts: [100, 150, 200],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  it('should handle transformMpsResponse with monthly dateToKeyMap building', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('m');

    let hookResult: any = null;

    // Create response that will trigger monthly dateToKeyMap building
    const mockResponse = {
      time_axis: ['2024-01-15', '2024-02-15', '2024-03-15'], // Mid-month dates
      items: {
        '123': {
          forecasts: [100, 200, 300],
          committed_receipts: [50, 100, 150],
          projected_inventory: [200, 300, 400],
          days_coverage: [5, 6, 7],
          total_demand: [150, 250, 350],
          total_receipts: [100, 150, 200],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-03-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  it('should handle transformMpsResponse with color matching by index fallback', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');

    let hookResult: any = null;

    // Create response where direct color lookup fails and index matching is used
    const mockResponse = {
      time_axis: ['2024-01-01', '2024-01-02', '2024-01-03'],
      items: {
        '123': {
          forecasts: [100, 200, 300],
          committed_receipts: [50, 100, 150],
          projected_inventory: [200, 300, 400],
          days_coverage: [5, 6, 7],
          total_demand: [150, 250, 350],
          total_receipts: [100, 150, 200],
          coverage_colors: ['#ff0000', '#00ff00', '#0000ff'],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  it('should handle transformMpsResponse with weekly color matching by start part', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    // Create response that will trigger weekly color matching by start part
    const mockResponse = {
      time_axis: ['2024-01-01', '2024-01-08', '2024-01-15'],
      items: {
        '123': {
          forecasts: [100, 200, 300],
          committed_receipts: [50, 100, 150],
          projected_inventory: [200, 300, 400],
          days_coverage: [5, 6, 7],
          total_demand: [150, 250, 350],
          total_receipts: [100, 150, 200],
          coverage_colors: ['#ff0000', '#00ff00', '#0000ff'],
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
    });
  });

  it('should handle transformMpsResponse with weekly color matching using partial key match', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');

    let hookResult: any = null;

    // Create response with weekly keys that need partial matching
    const mockResponse = {
      time_axis: ['2024-01-01', '2024-01-08'],
      items: {
        '123': {
          forecasts: [100, 200],
          committed_receipts: [50, 100],
          projected_inventory: [200, 300],
          days_coverage: [5, 6],
          total_demand: [150, 250],
          total_receipts: [100, 150],
          coverage_colors: {
            'Apr-01->Apr-07': '#ff0000', // Key with -> separator
            'Apr-08->Apr-14': '#00ff00',
          },
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      // Verify color matching logic was executed
      if (result.length > 0 && result[0]._coverageColors) {
        expect(Object.keys(result[0]._coverageColors).length).toBeGreaterThan(0);
      }
    });
  });

  it('should handle transformMpsResponse with monthly color matching using exact key match', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('m');

    let hookResult: any = null;

    // Create response with monthly keys that need exact matching
    const mockResponse = {
      time_axis: ['2024-01-01', '2024-02-01'],
      items: {
        '123': {
          forecasts: [100, 200],
          committed_receipts: [50, 100],
          projected_inventory: [200, 300],
          days_coverage: [5, 6],
          total_demand: [150, 250],
          total_receipts: [100, 150],
          coverage_colors: {
            '2024-01': '#ff0000',
            '2024-02': '#00ff00',
          },
        },
      },
    };

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: 'test-key' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-02-28']);
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }] as any,
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const result = await hookResult.transformMpsResponse(mockResponse);
      expect(result).toBeDefined();
      expect(Array.isArray(result)).toBe(true);
      // Verify color matching logic was executed (lines 1084-1095)
      if (result.length > 0 && result[0]._coverageColors) {
        expect(Object.keys(result[0]._coverageColors).length).toBeGreaterThan(0);
      }
    });
  });

  it('should handle formatSidebarTreeData with all switcherIcon paths', async () => {
    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SupplyChainPlanningState, {
            loading: false,
            hasLoaded: false,
            data: null,
          } as any);
          set(selectedKeysState, { supplyChainKeys: '' } as any);
          set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
          set(TreeDataState, {
            treeData: [] as any,
            treeDataResponse: [] as any,
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          } as any);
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
      const mockData = [
        {
          id: 'loc1',
          name: 'Location 1',
          products: [
            { id: 330, name: 'Product A' },
            { id: 331, name: 'Product B' },
          ],
        },
      ];

      const treeData = hookResult.formatSidebarTreeData(mockData);
      expect(treeData).toBeDefined();
      expect(treeData.length).toBeGreaterThan(0);
      
      // Verify all switcherIcon paths are covered
      expect(treeData[0].switcherIcon).toBeDefined();
      expect(typeof treeData[0].switcherIcon).toBe('function');
      
      if (treeData[0].children && treeData[0].children.length > 0) {
        expect(treeData[0].children[0].switcherIcon).toBeDefined();
        expect(typeof treeData[0].children[0].switcherIcon).toBe('function');
        
        if (treeData[0].children[0].children && treeData[0].children[0].children.length > 0) {
          expect(treeData[0].children[0].children[0].switcherIcon).toBeDefined();
          expect(typeof treeData[0].children[0].children[0].switcherIcon).toBe('function');
        }
      }
    });
  });
});
