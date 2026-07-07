import React from 'react';
import { waitFor, act } from '@testing-library/react';
import useNavAttributes from 'lib/Hooks/useNavAttributes';
import { NavType } from 'lib/typings';
import { renderWithProviders } from '../utils/test-utils';

jest.mock('lib/utils/helpers/Storage', () => ({
  __esModule: true,
  default: {
    getFilterSelectedAttributes: jest.fn(() => new Set<string>()),
    getFilterValues: jest.fn(() => ({})),
    setFilterSelectedAttributes: jest.fn(),
    setFilterValues: jest.fn(),
    setFiltersAppliedFlag: jest.fn(),
  },
}));

jest.mock('lib/Services', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
  },
}));

const TestComponent = ({
  onHookReady,
  navType = NavType.DEMAND,
}: {
  onHookReady: (hook: ReturnType<typeof useNavAttributes>) => void;
  navType?: NavType;
}) => {
  const hook = useNavAttributes(navType);
  React.useEffect(() => {
    onHookReady(hook);
  }, [hook, onHookReady, navType]);
  return null;
};

describe('useNavAttributes', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    const Api = require('lib/Services').default;
    Api.get.mockResolvedValue({
      data: {
        Product: ['brand', 'category'],
        Location: ['region', 'city'],
      },
    });
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getFilterSelectedAttributes.mockReturnValue(new Set<string>());
    Storage.getFilterValues.mockReturnValue({});
  });

  it('should initialize with default values', async () => {
    let hookResult: ReturnType<typeof useNavAttributes> | null = null;

    renderWithProviders(
      <TestComponent
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
      expect(hookResult?.loading).toBeDefined();
      expect(hookResult?.attributes).toBeDefined();
      expect(hookResult?.selectedAttributes).toBeDefined();
      expect(hookResult?.filterValues).toBeDefined();
    });
  });

  it('should fetch attributes successfully', async () => {
    let hookResult: ReturnType<typeof useNavAttributes> | null = null;

    renderWithProviders(
      <TestComponent
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
      expect(hookResult?.attributes).toHaveProperty('Product');
      expect(hookResult?.attributes?.Product).toEqual(['brand', 'category']);
      expect(hookResult?.attributes?.Location).toEqual(['region', 'city']);
    });
  });

  it('should handle response with data wrapper', async () => {
    const Api = require('lib/Services').default;
    Api.get.mockResolvedValue({
      data: {
        data: {
          Product: ['attr1'],
        },
      },
    });

    let hookResult: ReturnType<typeof useNavAttributes> | null = null;

    renderWithProviders(
      <TestComponent
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(() => {
      expect(hookResult?.attributes).toEqual({ Product: ['attr1'] });
    });
  });

  it('should toggle attribute on', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;

    let hookResult: ReturnType<typeof useNavAttributes> | null = null;

    renderWithProviders(
      <TestComponent
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(() => {
      expect(hookResult?.attributes?.Product).toBeDefined();
    });

    await act(async () => {
      hookResult?.toggleAttribute('Product', 'brand');
    });

    await waitFor(() => {
      expect(hookResult?.selectedAttributes?.has('Product.brand')).toBe(true);
      expect(Storage.setFilterSelectedAttributes).toHaveBeenCalled();
      expect(Storage.setFilterValues).toHaveBeenCalled();
    });
  });

  it('should toggle attribute off when already selected', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getFilterSelectedAttributes.mockReturnValue(new Set(['Product.brand']));
    Storage.getFilterValues.mockReturnValue({ 'Product.brand': '' });

    let hookResult: ReturnType<typeof useNavAttributes> | null = null;

    renderWithProviders(
      <TestComponent
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(() => {
      expect(hookResult?.selectedAttributes?.has('Product.brand')).toBe(true);
    });

    await act(async () => {
      hookResult?.toggleAttribute('Product', 'brand');
    });

    await waitFor(() => {
      expect(hookResult?.selectedAttributes?.has('Product.brand')).toBe(false);
      expect(Storage.setFilterValues).toHaveBeenCalled();
    });
  });

  it('should set filter value', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;

    let hookResult: ReturnType<typeof useNavAttributes> | null = null;

    renderWithProviders(
      <TestComponent
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    await act(async () => {
      hookResult?.setFilterValue('Product', 'brand', 'Acme');
    });

    await waitFor(() => {
      expect(hookResult?.filterValues?.['Product.brand']).toBe('Acme');
      expect(Storage.setFilterValues).toHaveBeenCalled();
    });
  });

  it('should return null from buildFilterPayload when no attributes selected', async () => {
    let hookResult: ReturnType<typeof useNavAttributes> | null = null;

    renderWithProviders(
      <TestComponent
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    const payload = hookResult?.buildFilterPayload?.();
    expect(payload).toBeNull();
  });

  it('should build filter payload with selected attributes (values as arrays)', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getFilterSelectedAttributes.mockReturnValue(new Set(['Product.brand']));
    Storage.getFilterValues.mockReturnValue({ 'Product.brand': 'Acme' });

    let hookResult: ReturnType<typeof useNavAttributes> | null = null;

    renderWithProviders(
      <TestComponent
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(
      () => {
        expect(hookResult?.selectedAttributes?.has('Product.brand')).toBe(true);
        expect(hookResult?.filterValues?.['Product.brand']).toBe('Acme');
        const payload = hookResult?.buildFilterPayload?.();
        expect(payload).toEqual({ Product: { brand: ['Acme'] } });
      },
      { timeout: 3000 }
    );
  });

  it('should use lowercase entity keys for SUPPLY nav type (values as arrays)', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getFilterSelectedAttributes.mockReturnValue(new Set(['Location.region']));
    Storage.getFilterValues.mockReturnValue({ 'Location.region': 'North' });

    let hookResult: ReturnType<typeof useNavAttributes> | null = null;

    renderWithProviders(
      <TestComponent
        navType={NavType.SUPPLY}
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(
      () => {
        expect(hookResult?.selectedAttributes?.has('Location.region')).toBe(true);
        const payload = hookResult?.buildFilterPayload?.();
        expect(payload).toHaveProperty('location');
        expect(payload?.location).toEqual({ region: ['North'] });
      },
      { timeout: 3000 }
    );
  });

  it('should build filter payload with multi-value (semicolon/comma) as array', async () => {
    const Api = require('lib/Services').default;
    Api.get.mockResolvedValue({ data: { Location: ['id'] } });
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getFilterSelectedAttributes.mockReturnValue(new Set(['Location.id']));
    Storage.getFilterValues.mockReturnValue({ 'Location.id': 'loc1;loc2, loc3' });

    let hookResult: ReturnType<typeof useNavAttributes> | null = null;

    renderWithProviders(
      <TestComponent
        navType={NavType.SUPPLY}
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(() => {
      expect(hookResult?.attributes?.Location).toEqual(['id']);
      expect(hookResult?.selectedAttributes?.has('Location.id')).toBe(true);
    });

    const payload = hookResult?.buildFilterPayload?.();
    expect(payload?.location?.id).toEqual(['loc1', 'loc2', 'loc3']);
  });

  it('should convert numeric string values to numbers in payload (as array)', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getFilterSelectedAttributes.mockReturnValue(new Set(['Customer.id']));
    Storage.getFilterValues.mockReturnValue({ 'Customer.id': '123' });

    const Api = require('lib/Services').default;
    Api.get.mockResolvedValue({
      data: { Customer: ['id'] },
    });

    let hookResult: ReturnType<typeof useNavAttributes> | null = null;

    renderWithProviders(
      <TestComponent
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(() => {
      expect(hookResult?.attributes?.Customer).toEqual(['id']);
      expect(hookResult?.selectedAttributes?.has('Customer.id')).toBe(true);
    });

    const payload = hookResult?.buildFilterPayload?.();
    expect(payload?.Customer?.id).toEqual([123]);
  });

  it('should return null from buildFilterPayload when all values are empty', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getFilterSelectedAttributes.mockReturnValue(new Set(['Product.brand']));
    Storage.getFilterValues.mockReturnValue({ 'Product.brand': '' });

    let hookResult: ReturnType<typeof useNavAttributes> | null = null;

    renderWithProviders(
      <TestComponent
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(() => {
      expect(hookResult?.selectedAttributes?.has('Product.brand')).toBe(true);
    });

    const payload = hookResult?.buildFilterPayload?.();
    expect(payload).toBeNull();
  });

  it('should clear filters', async () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getFilterSelectedAttributes.mockReturnValue(new Set(['Product.brand']));
    Storage.getFilterValues.mockReturnValue({ 'Product.brand': 'x' });

    let hookResult: ReturnType<typeof useNavAttributes> | null = null;

    renderWithProviders(
      <TestComponent
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(() => {
      expect(hookResult?.selectedAttributes?.size).toBeGreaterThan(0);
    });

    await act(async () => {
      hookResult?.clearFilters();
    });

    await waitFor(() => {
      expect(hookResult?.selectedAttributes?.size).toBe(0);
      expect(hookResult?.filterValues).toEqual({});
      expect(Storage.setFilterSelectedAttributes).toHaveBeenCalledWith([], NavType.DEMAND);
      expect(Storage.setFilterValues).toHaveBeenCalledWith({}, NavType.DEMAND);
      expect(Storage.setFiltersAppliedFlag).toHaveBeenCalledWith(false, NavType.DEMAND);
    });
  });

  it('should handle API error', async () => {
    const Api = require('lib/Services').default;
    Api.get.mockRejectedValue(new Error('Network error'));

    let hookResult: ReturnType<typeof useNavAttributes> | null = null;

    renderWithProviders(
      <TestComponent
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(
      () => {
        expect(hookResult?.error).toBe('Network error');
      },
      { timeout: 3000 }
    );
  });

  it('should handle non-Error rejection', async () => {
    const Api = require('lib/Services').default;
    Api.get.mockRejectedValue('String error');

    let hookResult: ReturnType<typeof useNavAttributes> | null = null;

    renderWithProviders(
      <TestComponent
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(
      () => {
        expect(hookResult?.error).toBe('Failed to fetch navigation attributes');
      },
      { timeout: 3000 }
    );
  });

  it('should handle raw object response without data wrapper', async () => {
    const Api = require('lib/Services').default;
    Api.get.mockResolvedValue({
      Product: ['a', 'b'],
    });

    let hookResult: ReturnType<typeof useNavAttributes> | null = null;

    renderWithProviders(
      <TestComponent
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(() => {
      expect(hookResult?.attributes).toEqual({ Product: ['a', 'b'] });
    });
  });

  it('should handle invalid response (array)', async () => {
    const Api = require('lib/Services').default;
    Api.get.mockResolvedValue([]);

    let hookResult: ReturnType<typeof useNavAttributes> | null = null;

    renderWithProviders(
      <TestComponent
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(() => {
      expect(hookResult?.attributes).toEqual({});
    });
  });

  it('should call refetch', async () => {
    let hookResult: ReturnType<typeof useNavAttributes> | null = null;

    renderWithProviders(
      <TestComponent
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(() => {
      expect(hookResult?.refetch).toBeDefined();
    });

    await act(async () => {
      await hookResult?.refetch?.();
    });

    const Api = require('lib/Services').default;
    expect(Api.get).toHaveBeenCalled();
  });
});
