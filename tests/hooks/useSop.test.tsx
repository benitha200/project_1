import React from 'react';
import { waitFor, act } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
import moment from 'moment';
import useSop from 'lib/Hooks/useSop';
import {
  SopState,
  selectedKeysState,
  SelectedNode,
  TreeDataState,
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
    getNavType: jest.fn(() => 'demand'),
    getTreeSelection: jest.fn(() => null),
    getSelectedTreeKey: jest.fn(() => null),
    setTreeSelection: jest.fn(),
    setSelectedTreeKey: jest.fn(),
  },
}));

jest.mock('lib/Services', () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
  },
}));

jest.mock('lib/utils/helpers', () => {
  const actual = jest.requireActual('lib/utils/helpers');
  return {
    ...actual,
    aggregateQuarters: jest.fn((data, year, label) => ({
      key: label,
      field: label,
      [year]: data,
    })),
    getDaysBetweenDates: jest.fn((start, end) => {
      const dates = [];
      const current = moment(start);
      const endMoment = moment(end);
      while (current.isSameOrBefore(endMoment)) {
        dates.push(current.format('YYYY-MM-DD'));
        current.add(1, 'day');
      }
      return dates;
    }),
    sortByDateAfter: jest.fn((data) => data),
    sumArrayObjectsValues: jest.fn((values) => {
      const result: any = {};
      values.forEach((val: any) => {
        Object.keys(val).forEach((key) => {
          if (key !== 'key' && key !== 'field') {
            result[key] = (result[key] || 0) + (val[key] || 0);
          }
        });
      });
      return result;
    }),
  };
});

const TestComponent = ({ onHookReady }: { onHookReady: (hook: any) => void }) => {
  const hook = useSop();
  React.useEffect(() => {
    onHookReady(hook);
  }, [hook, onHookReady]);
  return null;
};

describe('useSop', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should initialize with default values', () => {
    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SopState, {
            hasLoaded: false,
            fiscalData: [],
            currentYear: moment().format('YYYY-MM-DD'),
            projectionData: [],
            graphSop: { datasets: [] },
          });
          set(selectedKeysState, { sopKeys: null });
          set(SelectedNode, { sopNode: { key: 'test', name: 'Test' } });
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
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
    expect(hookResult.hasLoaded).toBe(false);
    expect(hookResult.loading).toBe(false);
    expect(hookResult.fiscalData).toEqual([]);
    expect(hookResult.graphSop).toEqual({ datasets: [] });
  });

  it('should fetch SOPs data successfully', async () => {
    const Api = require('lib/Services').default;
    const mockData = {
      forecast: {
        current: {
          Id: { '2024-01-01': 100, '2024-01-02': 200 },
        },
        last: {
          Id: { '2024-01-01': 50, '2024-01-02': 150 },
        },
      },
      sales_orders: { '2024-01-01': 80, '2024-01-02': 180 },
      budget: { '2024-01-01': 90, '2024-01-02': 190 },
    };

    Api.post.mockResolvedValue({ data: mockData });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SopState, {
            hasLoaded: false,
            fiscalData: [],
            currentYear: '2024-01-15',
            projectionData: [],
            graphSop: { datasets: [] },
          });
          set(selectedKeysState, { sopKeys: 'test-key' });
          set(SelectedNode, { sopNode: { key: 'test', name: 'Test' } });
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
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
      await hookResult.fetchSops();
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          selector: expect.anything(),
          nav_type: 'demand',
          user_granularity: expect.any(String),
          date: expect.any(String),
        })
      );
      expect(hookResult.hasLoaded).toBe(true);
    });
  });

  it('should handle empty data response', async () => {
    const Api = require('lib/Services').default;
    Api.post.mockResolvedValue({ data: null });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SopState, {
            hasLoaded: false,
            fiscalData: [],
            currentYear: moment().format('YYYY-MM-DD'),
            projectionData: [],
            graphSop: { datasets: [] },
          });
          set(selectedKeysState, { sopKeys: 'test-key' });
          set(SelectedNode, { sopNode: { key: 'test', name: 'Test' } });
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test' }],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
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
      await hookResult.fetchSops();
    });

    await waitFor(() => {
      expect(hookResult.hasLoaded).toBe(true);
    });
  });

  it('should handle onSelect callback', async () => {
    const Api = require('lib/Services').default;
    Api.post.mockResolvedValue({ data: { forecast: {}, sales_orders: {}, budget: {} } });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SopState, {
            hasLoaded: false,
            fiscalData: [],
            currentYear: moment().format('YYYY-MM-DD'),
            projectionData: [],
            graphSop: { datasets: [] },
          });
          set(selectedKeysState, { sopKeys: null });
          set(SelectedNode, { sopNode: { key: 'test', name: 'Test' } });
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test', children: [] }],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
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

    // Mock proper forecast structure
    Api.post.mockResolvedValue({
      data: {
        forecast: {
          current: {
            Id: { '2024-01-01': 100 },
          },
          last: {
            Id: { '2024-01-01': 50 },
          },
        },
        sales_orders: { '2024-01-01': 80 },
        budget: { '2024-01-01': 90 },
      },
    });

    await act(async () => {
      await hookResult.onSelect(['new-key'], mockInfo);
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          selector: expect.anything(),
          nav_type: 'demand',
        })
      );
    });
  });

  it('should handle onSelect with leaf node', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    const { getSelectorLines } = require('lib/utils/helpers/elementizers');

    // Mock leaf node selector (numeric item ID)
    getSelectorLines.mockReturnValue(99999);

    Api.post.mockResolvedValue({
      data: {
        forecast: {
          current: {
            Id: { '2024-01-01': 100 },
          },
          last: {
            Id: { '2024-01-01': 50 },
          },
        },
        sales_orders: { '2024-01-01': 80 },
        budget: { '2024-01-01': 90 },
      },
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(SopState, {
            hasLoaded: false,
            fiscalData: [],
            currentYear: moment().format('YYYY-MM-DD'),
            projectionData: [],
            graphSop: { datasets: [] },
          });
          set(selectedKeysState, { sopKeys: null });
          set(SelectedNode, { sopNode: { key: 'test', name: 'Test' } });
          set(TreeDataState, {
            treeData: [{ key: 'test', name: 'Test', children: [] }],
            treeDataResponse: [],
            loading: false,
            hasLoaded: true,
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
      await hookResult.onSelect(['item-99999'], {
        node: { key: 'item-99999', name: 99999, type: '_ITEM_ID_' },
      });
    });

    await waitFor(() => {
      expect(getSelectorLines).toHaveBeenCalledWith('item-99999', expect.any(Array), true);
      expect(Storage.setTreeSelection).toHaveBeenCalled();
      expect(Storage.setSelectedTreeKey).toHaveBeenCalled();
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          item_id: 99999,
          is_item_id: true,
          nav_type: 'demand',
        })
      );
    });
  });
});

