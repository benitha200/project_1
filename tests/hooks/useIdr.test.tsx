import React from 'react';
import { waitFor, act } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
import useIdr from 'lib/Hooks/useIdr';
import {
  IdrState,
  HorizonSupplyRangeDataState,
  TreeDataState,
} from 'lib/bloc/atoms';
import Api from 'lib/Services';
import SUPPLY_ENDPOINTS from 'lib/Services/endpoints.supply';
import { renderWithProviders } from '../utils/test-utils';

jest.mock('lib/Hooks/useSupply', () => ({
  __esModule: true,
  default: () => ({
    transformCoverageReport: jest.fn((data: unknown) => data),
  }),
}));

jest.mock('lib/Services', () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
    get: jest.fn(),
  },
}));

const TestComponent = ({ onHookReady }: { onHookReady: (hook: ReturnType<typeof useIdr>) => void }) => {
  const hook = useIdr();
  React.useEffect(() => {
    onHookReady(hook);
  }, [hook, onHookReady]);
  return null;
};

describe('useIdr', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const defaultInitializeState = ({ set }: { set: (atom: unknown, value: unknown) => void }) => {
    set(IdrState, {
      loading: false,
      hasLoaded: false,
      coverageReportData: null,
      peggingData: null,
      peggingPagination: null,
    });
    set(HorizonSupplyRangeDataState, ['2024-01-01', '2024-01-31']);
    set(TreeDataState, { treeData: [], treeDataResponse: [], loading: false, hasLoaded: false });
  };

  it('should initialize with default values', () => {
    let hookResult: ReturnType<typeof useIdr> | null = null;

    renderWithProviders(
      <RecoilRoot initializeState={defaultInitializeState}>
        <TestComponent
          onHookReady={(h) => {
            hookResult = h;
          }}
        />
      </RecoilRoot>
    );

    expect(hookResult).toBeTruthy();
    expect(typeof hookResult?.loading).toBe('boolean');
    expect(hookResult?.hasLoaded).toBe(false);
    expect(hookResult?.coverageReportData).toBeNull();
    expect(hookResult?.peggingData).toBeNull();
    expect(Array.isArray(hookResult?.horizon)).toBe(true);
    expect(typeof hookResult?.onChange).toBe('function');
    expect(typeof hookResult?.fetchCoverageReport).toBe('function');
    expect(typeof hookResult?.fetchPeggingData).toBe('function');
    expect(typeof hookResult?.clearData).toBe('function');
  });

  it('should call onChange and update horizon', async () => {
    let hookResult: ReturnType<typeof useIdr> | null = null;

    renderWithProviders(
      <RecoilRoot initializeState={defaultInitializeState}>
        <TestComponent
          onHookReady={(h) => {
            hookResult = h;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => expect(hookResult).toBeTruthy());

    act(() => {
      hookResult?.onChange?.(['2024-02-01', '2024-02-28']);
    });

    await waitFor(() => {
      expect(hookResult?.horizon).toEqual(['2024-02-01', '2024-02-28']);
    });
  });

  it('should fetch coverage report successfully', async () => {
    const Api = require('lib/Services').default;
    const mockData = {
      time_axis: ['2024-01-01'],
      items: { 'item-1': [10, 20] },
    };
    Api.post.mockResolvedValue({ data: mockData, error: null });

    let hookResult: ReturnType<typeof useIdr> | null = null;

    renderWithProviders(
      <RecoilRoot initializeState={defaultInitializeState}>
        <TestComponent
          onHookReady={(h) => {
            hookResult = h;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => expect(hookResult).toBeTruthy());

    let result: { data: unknown; error: unknown } | null = null;
    await act(async () => {
      result = await hookResult?.fetchCoverageReport?.(['item-1']);
    });

    expect(result?.error).toBeNull();
    expect(result?.data).toBeTruthy();
    expect(Api.post).toHaveBeenCalledWith(
      SUPPLY_ENDPOINTS.COVERAGE_REPORT,
      expect.objectContaining({
        item_ids: ['item-1'],
        nav_type: 'supply',
      })
    );
  });

  it('should fetch pegging data successfully', async () => {
    const Api = require('lib/Services').default;
    const mockPage = {
      results: [{ id: 1, item_id: 'item-1' }],
      count: 1,
      next: null,
      previous: null,
    };
    Api.post.mockResolvedValue({ data: mockPage, error: null });

    let hookResult: ReturnType<typeof useIdr> | null = null;

    renderWithProviders(
      <RecoilRoot initializeState={defaultInitializeState}>
        <TestComponent
          onHookReady={(h) => {
            hookResult = h;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => expect(hookResult).toBeTruthy());

    let result: { data: unknown; error: unknown } | null = null;
    await act(async () => {
      result = await hookResult?.fetchPeggingData?.(['item-1']);
    });

    expect(result?.error).toBeNull();
    expect(result?.data).toEqual([{ id: 1, item_id: 'item-1' }]);
    expect(Api.post).toHaveBeenCalledWith(
      SUPPLY_ENDPOINTS.PEGGING,
      expect.objectContaining({
        item_ids: ['item-1'],
        start_date: '2024-01-01',
        end_date: '2024-01-31',
      })
    );
  });

  it('should return error when horizon not set for fetchPeggingData', async () => {
    let hookResult: ReturnType<typeof useIdr> | null = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          defaultInitializeState({ set });
          set(HorizonSupplyRangeDataState, []);
        }}
      >
        <TestComponent
          onHookReady={(h) => {
            hookResult = h;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => expect(hookResult).toBeTruthy());

    let result: { data: unknown; error: unknown } | null = null;
    await act(async () => {
      result = await hookResult?.fetchPeggingData?.(['item-1']);
    });

    expect(result?.data).toBeNull();
    expect(result?.error).toBe('Horizon not set');
  });

  it('should clear data on clearData', async () => {
    let hookResult: ReturnType<typeof useIdr> | null = null;

    renderWithProviders(
      <RecoilRoot initializeState={defaultInitializeState}>
        <TestComponent
          onHookReady={(h) => {
            hookResult = h;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => expect(hookResult).toBeTruthy());

    act(() => {
      hookResult?.clearData?.();
    });

    await waitFor(() => {
      expect(hookResult?.loading).toBe(false);
      expect(hookResult?.hasLoaded).toBe(false);
      expect(hookResult?.coverageReportData).toBeNull();
      expect(hookResult?.peggingData).toBeNull();
      expect(hookResult?.peggingPagination).toBeNull();
    });
  });

  it('should handle error when coverage report mutation fails', async () => {
    const Api = require('lib/Services').default;
    Api.post.mockRejectedValueOnce(new Error('API Error'));

    let hookResult: ReturnType<typeof useIdr> | null = null;

    renderWithProviders(
      <RecoilRoot initializeState={defaultInitializeState}>
        <TestComponent
          onHookReady={(h) => {
            hookResult = h;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => expect(hookResult).toBeTruthy());

    let result: { data: unknown; error: unknown } | null = null;
    await act(async () => {
      result = await hookResult?.fetchCoverageReport?.(['item-1']);
    });

    expect(result?.error).toBeTruthy();
    expect(result?.data).toBeNull();
  });

  it('should fetch coverage report when horizon not set (coverage report does not require horizon)', async () => {
    const Api = require('lib/Services').default;
    const mockData = {
      time_axis: ['2024-01-01'],
      items: { 'item-1': [10, 20] },
    };
    Api.post.mockResolvedValue({ data: mockData, error: null });

    let hookResult: ReturnType<typeof useIdr> | null = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          defaultInitializeState({ set });
          set(HorizonSupplyRangeDataState, []);
        }}
      >
        <TestComponent
          onHookReady={(h) => {
            hookResult = h;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => expect(hookResult).toBeTruthy());

    let result: { data: unknown; error: unknown } | null = null;
    await act(async () => {
      result = await hookResult?.fetchCoverageReport?.(['item-1']);
    });

    expect(result?.error).toBeNull();
    expect(result?.data).toBeTruthy();
  });

  it('should handle error when pegging API returns invalid format', async () => {
    const Api = require('lib/Services').default;
    Api.post.mockResolvedValueOnce({ data: { invalid: 'format' }, error: null });

    let hookResult: ReturnType<typeof useIdr> | null = null;

    renderWithProviders(
      <RecoilRoot initializeState={defaultInitializeState}>
        <TestComponent
          onHookReady={(h) => {
            hookResult = h;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => expect(hookResult).toBeTruthy());

    let result: { data: unknown; error: unknown } | null = null;
    await act(async () => {
      result = await hookResult?.fetchPeggingData?.(['item-1']);
    });

    expect(result?.data).toBeNull();
    expect(result?.error).toBeTruthy();
  });

  it('should handle error when pegging API throws', async () => {
    const Api = require('lib/Services').default;
    Api.post.mockRejectedValueOnce(new Error('Network error'));

    let hookResult: ReturnType<typeof useIdr> | null = null;

    renderWithProviders(
      <RecoilRoot initializeState={defaultInitializeState}>
        <TestComponent
          onHookReady={(h) => {
            hookResult = h;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => expect(hookResult).toBeTruthy());

    let result: { data: unknown; error: unknown } | null = null;
    await act(async () => {
      result = await hookResult?.fetchPeggingData?.(['item-1']);
    });

    expect(result?.data).toBeNull();
    expect(result?.error).toBeTruthy();
  });

  it('should fetch next pegging page successfully', async () => {
    const Api = require('lib/Services').default;
    const mockFirstPage = {
      results: [{ id: 1, item_id: 'item-1' }],
      count: 2,
      next: 'http://api.example.com/next',
      previous: null,
    };
    const mockNextPage = {
      results: [{ id: 2, item_id: 'item-2' }],
      count: 2,
      next: null,
      previous: 'http://api.example.com/prev',
    };
    Api.post.mockResolvedValueOnce({ data: mockFirstPage, error: null });
    Api.get.mockResolvedValueOnce({ data: mockNextPage, error: null });

    let hookResult: ReturnType<typeof useIdr> | null = null;

    renderWithProviders(
      <RecoilRoot initializeState={defaultInitializeState}>
        <TestComponent
          onHookReady={(h) => {
            hookResult = h;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => expect(hookResult).toBeTruthy());

    // First fetch initial data
    await act(async () => {
      await hookResult?.fetchPeggingData?.(['item-1']);
    });

    await waitFor(() => {
      expect(hookResult?.peggingPagination?.next).toBeTruthy();
    });

    // Then fetch next page
    let result: { data: unknown; error: unknown } | null = null;
    await act(async () => {
      result = await hookResult?.fetchNextPeggingPage?.();
    });

    expect(result?.error).toBeNull();
    expect(result?.data).toEqual([{ id: 2, item_id: 'item-2' }]);
    expect(Api.get).toHaveBeenCalledWith('http://api.example.com/next');
  });

  it('should return error when no next page available', async () => {
    const Api = require('lib/Services').default;
    const mockPage = {
      results: [{ id: 1, item_id: 'item-1' }],
      count: 1,
      next: null,
      previous: null,
    };
    Api.post.mockResolvedValueOnce({ data: mockPage, error: null });

    let hookResult: ReturnType<typeof useIdr> | null = null;

    renderWithProviders(
      <RecoilRoot initializeState={defaultInitializeState}>
        <TestComponent
          onHookReady={(h) => {
            hookResult = h;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => expect(hookResult).toBeTruthy());

    // Fetch initial data
    await act(async () => {
      await hookResult?.fetchPeggingData?.(['item-1']);
    });

    await waitFor(() => {
      expect(hookResult?.peggingPagination?.next).toBeNull();
    });

    // Try to fetch next page
    let result: { data: unknown; error: unknown } | null = null;
    await act(async () => {
      result = await hookResult?.fetchNextPeggingPage?.();
    });

    expect(result?.data).toBeNull();
    expect(result?.error).toBe('No next page available');
  });

  it('should handle error when fetching next page fails', async () => {
    const Api = require('lib/Services').default;
    const mockFirstPage = {
      results: [{ id: 1, item_id: 'item-1' }],
      count: 2,
      next: 'http://api.example.com/next',
      previous: null,
    };
    Api.post.mockResolvedValueOnce({ data: mockFirstPage, error: null });
    Api.get.mockRejectedValueOnce(new Error('Network error'));

    let hookResult: ReturnType<typeof useIdr> | null = null;

    renderWithProviders(
      <RecoilRoot initializeState={defaultInitializeState}>
        <TestComponent
          onHookReady={(h) => {
            hookResult = h;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => expect(hookResult).toBeTruthy());

    // Fetch initial data
    await act(async () => {
      await hookResult?.fetchPeggingData?.(['item-1']);
    });

    await waitFor(() => {
      expect(hookResult?.peggingPagination?.next).toBeTruthy();
    });

    // Try to fetch next page
    let result: { data: unknown; error: unknown } | null = null;
    await act(async () => {
      result = await hookResult?.fetchNextPeggingPage?.();
    });

    expect(result?.data).toBeNull();
    expect(result?.error).toBeTruthy();
  });

  it('should fetch previous pegging page successfully', async () => {
    const Api = require('lib/Services').default;
    const mockFirstPage = {
      results: [{ id: 2, item_id: 'item-2' }],
      count: 2,
      next: null,
      previous: 'http://api.example.com/prev',
    };
    const mockPrevPage = {
      results: [{ id: 1, item_id: 'item-1' }],
      count: 2,
      next: 'http://api.example.com/next',
      previous: null,
    };
    Api.post.mockResolvedValueOnce({ data: mockFirstPage, error: null });
    Api.get.mockResolvedValueOnce({ data: mockPrevPage, error: null });

    let hookResult: ReturnType<typeof useIdr> | null = null;

    renderWithProviders(
      <RecoilRoot initializeState={defaultInitializeState}>
        <TestComponent
          onHookReady={(h) => {
            hookResult = h;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => expect(hookResult).toBeTruthy());

    // First fetch initial data
    await act(async () => {
      await hookResult?.fetchPeggingData?.(['item-1']);
    });

    await waitFor(() => {
      expect(hookResult?.peggingPagination?.previous).toBeTruthy();
    });

    // Then fetch previous page
    let result: { data: unknown; error: unknown } | null = null;
    await act(async () => {
      result = await hookResult?.fetchPreviousPeggingPage?.();
    });

    expect(result?.error).toBeNull();
    expect(result?.data).toEqual([{ id: 1, item_id: 'item-1' }]);
    expect(Api.get).toHaveBeenCalledWith('http://api.example.com/prev');
  });

  it('should return error when no previous page available', async () => {
    const Api = require('lib/Services').default;
    const mockPage = {
      results: [{ id: 1, item_id: 'item-1' }],
      count: 1,
      next: null,
      previous: null,
    };
    Api.post.mockResolvedValueOnce({ data: mockPage, error: null });

    let hookResult: ReturnType<typeof useIdr> | null = null;

    renderWithProviders(
      <RecoilRoot initializeState={defaultInitializeState}>
        <TestComponent
          onHookReady={(h) => {
            hookResult = h;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => expect(hookResult).toBeTruthy());

    // Fetch initial data
    await act(async () => {
      await hookResult?.fetchPeggingData?.(['item-1']);
    });

    await waitFor(() => {
      expect(hookResult?.peggingPagination?.previous).toBeNull();
    });

    // Try to fetch previous page
    let result: { data: unknown; error: unknown } | null = null;
    await act(async () => {
      result = await hookResult?.fetchPreviousPeggingPage?.();
    });

    expect(result?.data).toBeNull();
    expect(result?.error).toBe('No previous page available');
  });

  it('should handle error when fetching previous page fails', async () => {
    const Api = require('lib/Services').default;
    const mockFirstPage = {
      results: [{ id: 2, item_id: 'item-2' }],
      count: 2,
      next: null,
      previous: 'http://api.example.com/prev',
    };
    Api.post.mockResolvedValueOnce({ data: mockFirstPage, error: null });
    Api.get.mockRejectedValueOnce(new Error('Network error'));

    let hookResult: ReturnType<typeof useIdr> | null = null;

    renderWithProviders(
      <RecoilRoot initializeState={defaultInitializeState}>
        <TestComponent
          onHookReady={(h) => {
            hookResult = h;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => expect(hookResult).toBeTruthy());

    // Fetch initial data
    await act(async () => {
      await hookResult?.fetchPeggingData?.(['item-1']);
    });

    await waitFor(() => {
      expect(hookResult?.peggingPagination?.previous).toBeTruthy();
    });

    // Try to fetch previous page
    let result: { data: unknown; error: unknown } | null = null;
    await act(async () => {
      result = await hookResult?.fetchPreviousPeggingPage?.();
    });

    expect(result?.data).toBeNull();
    expect(result?.error).toBeTruthy();
  });

  it('should handle onChange with invalid horizon range', async () => {
    let hookResult: ReturnType<typeof useIdr> | null = null;

    renderWithProviders(
      <RecoilRoot initializeState={defaultInitializeState}>
        <TestComponent
          onHookReady={(h) => {
            hookResult = h;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => expect(hookResult).toBeTruthy());

    const initialHorizon = hookResult?.horizon;

    act(() => {
      hookResult?.onChange?.([]); // Invalid - empty array
    });

    await waitFor(() => {
      // Horizon should not change
      expect(hookResult?.horizon).toEqual(initialHorizon);
    });

    act(() => {
      hookResult?.onChange?.(['2024-01-01']); // Invalid - only one date
    });

    await waitFor(() => {
      // Horizon should not change
      expect(hookResult?.horizon).toEqual(initialHorizon);
    });
  });

  it('should handle transformPeggingData with non-array input', async () => {
    const Api = require('lib/Services').default;
    const mockPage = {
      results: null, // Invalid - not an array
      count: 0,
      next: null,
      previous: null,
    };
    Api.post.mockResolvedValueOnce({ data: mockPage, error: null });

    let hookResult: ReturnType<typeof useIdr> | null = null;

    renderWithProviders(
      <RecoilRoot initializeState={defaultInitializeState}>
        <TestComponent
          onHookReady={(h) => {
            hookResult = h;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => expect(hookResult).toBeTruthy());

    let result: { data: unknown; error: unknown } | null = null;
    await act(async () => {
      result = await hookResult?.fetchPeggingData?.(['item-1']);
    });

    expect(result?.data).toBeNull();
    expect(result?.error).toBeTruthy();
  });
});
