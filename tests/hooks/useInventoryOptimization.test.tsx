import React from 'react';
import { waitFor, act } from '@testing-library/react';
import { useInventoryOptimization } from 'lib/Hooks/useInventoryOptimization';
import Api from 'lib/Services';
import SUPPLY_ENDPOINTS from 'lib/Services/endpoints.supply';
import { renderWithProviders } from '../utils/test-utils';

jest.mock('lib/Services', () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
  },
}));

const TestComponent = ({
  itemIds,
  onHookReady,
}: {
  itemIds: string[];
  onHookReady: (hook: ReturnType<typeof useInventoryOptimization>) => void;
}) => {
  const hook = useInventoryOptimization(itemIds);
  React.useEffect(() => {
    onHookReady(hook);
  }, [hook, onHookReady]);
  return null;
};

describe('useInventoryOptimization', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should return default values when itemIds is empty', async () => {
    let hookResult: ReturnType<typeof useInventoryOptimization> | null = null;

    renderWithProviders(
      <TestComponent
        itemIds={[]}
        onHookReady={(h) => {
          hookResult = h;
        }}
      />
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    expect(hookResult?.items).toEqual([]);
    expect(typeof hookResult?.isLoading).toBe('boolean');
    expect(typeof hookResult?.isFetching).toBe('boolean');
    expect(typeof hookResult?.refetch).toBe('function');
  });

  it('should fetch and transform data when itemIds provided', async () => {
    const Api = require('lib/Services').default;
    const mockResults = [
      {
        supply_planning_item_id: 'item-1',
        buckets: [
          {
            actual: {
              cycle_stock: 100,
              safety_stock: 50,
              pipeline_stock: 20,
              event_stock: 10,
            },
            theoretical: {
              cycle_stock: 80,
              safety_stock: 40,
              pipeline_stock: 15,
              event_stock: 5,
            },
          },
        ],
      },
    ];

    Api.post.mockResolvedValue({
      data: { results: mockResults },
      error: null,
    });

    let hookResult: ReturnType<typeof useInventoryOptimization> | null = null;

    renderWithProviders(
      <TestComponent
        itemIds={['item-1']}
        onHookReady={(h) => {
          hookResult = h;
        }}
      />
    );

    await waitFor(
      () => {
        expect(hookResult?.items?.length).toBeGreaterThan(0);
      },
      { timeout: 3000 }
    );

    expect(Api.post).toHaveBeenCalledWith(SUPPLY_ENDPOINTS.IOP, {
      item_ids: ['item-1'],
      current_date: true,
    });

    const firstItem = hookResult?.items?.[0];
    expect(firstItem?.tableData).toBeDefined();
    expect(Array.isArray(firstItem?.tableData)).toBe(true);
    expect(firstItem?.tableData?.some((r) => r.key === 'total')).toBe(true);
    expect(firstItem?.chartData).toBeTruthy();
    expect(firstItem?.chartData?.actualInventory).toBeDefined();
    expect(firstItem?.chartData?.rightSizeInventory).toBeDefined();
    expect(firstItem?.chartData?.saving).toBeDefined();
  });

  it('should handle empty results', async () => {
    const Api = require('lib/Services').default;
    Api.post.mockResolvedValue({ data: { results: [] }, error: null });

    let hookResult: ReturnType<typeof useInventoryOptimization> | null = null;

    renderWithProviders(
      <TestComponent
        itemIds={['item-1']}
        onHookReady={(h) => {
          hookResult = h;
        }}
      />
    );

    await waitFor(
      () => {
        expect(hookResult?.items).toEqual([]);
      },
      { timeout: 3000 }
    );
  });

  it('should call refetch', async () => {
    const Api = require('lib/Services').default;
    Api.post.mockResolvedValue({ data: { results: [] }, error: null });

    let hookResult: ReturnType<typeof useInventoryOptimization> | null = null;

    renderWithProviders(
      <TestComponent
        itemIds={['item-1']}
        onHookReady={(h) => {
          hookResult = h;
        }}
      />
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      await hookResult?.refetch?.();
    });

    expect(Api.post).toHaveBeenCalled();
  });
});
