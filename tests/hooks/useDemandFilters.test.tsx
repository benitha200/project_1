import React from 'react';
import { waitFor, act } from '@testing-library/react';
import useDemandFilters from 'lib/Hooks/useDemandFilters';
import { renderWithProviders } from '../utils/test-utils';

jest.mock('lib/Services', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
  },
}));

const TestComponent = ({ onHookReady }: { onHookReady: (hook: any) => void }) => {
  const hook = useDemandFilters();
  React.useEffect(() => {
    onHookReady(hook);
  }, [hook, onHookReady]);
  return null;
};

describe('useDemandFilters', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    const Api = require('lib/Services').default;
    Api.get.mockResolvedValue({ data: { products: [], locations: [], customers: [] } });
  });

  it('should initialize with default values', async () => {
    let hookResult: any = null;

    renderWithProviders(
      <TestComponent
        onHookReady={(hook) => {
          hookResult = hook;
        }}
      />
    );

    await waitFor(
      () => {
        expect(hookResult).toBeTruthy();
        expect(hookResult).toHaveProperty('productOptions');
        expect(hookResult).toHaveProperty('locationOptions');
        expect(hookResult).toHaveProperty('customerOptions');
        expect(hookResult).toHaveProperty('loading');
        expect(hookResult).toHaveProperty('error');
        expect(hookResult.loading).toBe(false);
        expect(hookResult.error).toBe(null);
        expect(hookResult.productOptions).toEqual([{ label: 'All Products', options: [] }]);
        expect(hookResult.locationOptions ?? []).toEqual([]);
        expect(hookResult.customerOptions ?? []).toEqual([]);
      },
      { timeout: 3000 }
    );
  });

  it('should fetch filter options successfully', async () => {
    const Api = require('lib/Services').default;
    const mockData = {
      products: [
        { id: 1, name: 'Product 1' },
        { id: 2, name: 'Product 2' },
      ],
      locations: [
        { id: 'loc1', name: 'Location 1' },
        { id: 'loc2', name: 'Location 2' },
      ],
      customers: [
        { id: 'cust1', name: 'Customer 1' },
        { id: 'cust2', name: 'Customer 2' },
      ],
    };

    Api.get.mockResolvedValue({ data: mockData });

    let hookResult: any = null;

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
      await hookResult.refetch();
    });

    await waitFor(() => {
      expect(hookResult.loading).toBe(false);
      expect(hookResult.error).toBe(null);
      expect(hookResult.productOptions).toHaveLength(1);
      expect(hookResult.productOptions[0].label).toBe('All Products');
      expect(hookResult.productOptions[0].options).toHaveLength(2);
      expect(hookResult.locationOptions).toHaveLength(2);
      expect(hookResult.customerOptions).toHaveLength(2);
    });
  });

  it('should group products by location when location is available', async () => {
    const Api = require('lib/Services').default;
    const mockData = {
      products: [
        { id: 1, name: 'Product 1', location: 'Location A' },
        { id: 2, name: 'Product 2', location: 'Location A' },
        { id: 3, name: 'Product 3', location: 'Location B' },
      ],
      locations: [],
      customers: [],
    };

    Api.get.mockResolvedValue({ data: mockData });

    let hookResult: any = null;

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
      await hookResult.refetch();
    });

    await waitFor(() => {
      expect(hookResult.productOptions).toHaveLength(2);
      const locationAGroup = hookResult.productOptions.find((g: any) => g.label === 'Location A');
      const locationBGroup = hookResult.productOptions.find((g: any) => g.label === 'Location B');
      expect(locationAGroup).toBeDefined();
      expect(locationAGroup.options).toHaveLength(2);
      expect(locationBGroup).toBeDefined();
      expect(locationBGroup.options).toHaveLength(1);
    });
  });

  it('should handle products without location', async () => {
    const Api = require('lib/Services').default;
    const mockData = {
      products: [
        { id: 1, name: 'Product 1' },
        { id: 2, name: 'Product 2' },
      ],
      locations: [],
      customers: [],
    };

    Api.get.mockResolvedValue({ data: mockData });

    let hookResult: any = null;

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
      await hookResult.refetch();
    });

    await waitFor(() => {
      expect(hookResult.productOptions).toHaveLength(1);
      expect(hookResult.productOptions[0].label).toBe('All Products');
    });
  });

  it('should handle products with missing names', async () => {
    const Api = require('lib/Services').default;
    const mockData = {
      products: [
        { id: 1 },
        { id: 2, name: 'Product 2' },
      ],
      locations: [],
      customers: [],
    };

    Api.get.mockResolvedValue({ data: mockData });

    let hookResult: any = null;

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
      await hookResult.refetch();
    });

    await waitFor(() => {
      expect(hookResult.productOptions[0].options[0].label).toBe('Product 1');
      expect(hookResult.productOptions[0].options[1].label).toBe('Product 2');
    });
  });

  it('should handle locations with missing names', async () => {
    const Api = require('lib/Services').default;
    const mockData = {
      products: [],
      locations: [
        { id: 'loc1' },
        { id: 'loc2', name: 'Location 2' },
      ],
      customers: [],
    };

    Api.get.mockResolvedValue({ data: mockData });

    let hookResult: any = null;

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
      await hookResult.refetch();
    });

    await waitFor(() => {
      expect(hookResult.locationOptions[0].label).toBe('Location loc1');
      expect(hookResult.locationOptions[1].label).toBe('Location 2');
    });
  });

  it('should handle customers with missing names', async () => {
    const Api = require('lib/Services').default;
    const mockData = {
      products: [],
      locations: [],
      customers: [
        { id: 'cust1' },
        { id: 'cust2', name: 'Customer 2' },
      ],
    };

    Api.get.mockResolvedValue({ data: mockData });

    let hookResult: any = null;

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
      await hookResult.refetch();
    });

    await waitFor(() => {
      expect(hookResult.customerOptions[0].label).toBe('Customer cust1');
      expect(hookResult.customerOptions[1].label).toBe('Customer 2');
    });
  });

  it('should handle API error', async () => {
    const Api = require('lib/Services').default;
    Api.get.mockResolvedValue({
      error: true,
      message: 'Failed to fetch',
    });

    let hookResult: any = null;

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
      await hookResult.refetch();
    });

    await waitFor(() => {
      expect(hookResult.loading).toBe(false);
      expect(hookResult.error).toBe('Failed to fetch');
    });
  });

  it('should handle API error without message', async () => {
    const Api = require('lib/Services').default;
    Api.get.mockResolvedValue({
      error: true,
    });

    let hookResult: any = null;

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
      await hookResult.refetch();
    });

    await waitFor(() => {
      expect(hookResult.loading).toBe(false);
      expect(hookResult.error).toBeTruthy();
      expect([ 'Request failed', 'Failed to fetch filter options' ]).toContain(hookResult.error);
    });
  });

  it('should handle catch error', async () => {
    const Api = require('lib/Services').default;
    Api.get.mockRejectedValue(new Error('Network error'));

    let hookResult: any = null;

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
      await hookResult.refetch();
    });

    await waitFor(() => {
      expect(hookResult.loading).toBe(false);
      expect(hookResult.error).toBe('Network error');
    });
  });

  it('should handle catch error without message', async () => {
    const Api = require('lib/Services').default;
    Api.get.mockRejectedValue({});

    let hookResult: any = null;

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
      await hookResult.refetch();
    });

    await waitFor(() => {
      expect(hookResult.loading).toBe(false);
      expect(hookResult.error).toBe('Failed to fetch filter options');
    });
  });

  it('should handle empty data response', async () => {
    const Api = require('lib/Services').default;
    Api.get.mockResolvedValue({ data: null });

    let hookResult: any = null;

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
      await hookResult.refetch();
    });

    await waitFor(() => {
      expect(hookResult.loading).toBe(false);
      expect(hookResult.productOptions).toEqual([]);
      expect(hookResult.locationOptions).toEqual([]);
      expect(hookResult.customerOptions).toEqual([]);
    });
  });

  it('should handle products with location "Other"', async () => {
    const Api = require('lib/Services').default;
    const mockData = {
      products: [
        { id: 1, name: 'Product 1', location: 'Other' }, // Location is "Other"
        { id: 2, name: 'Product 2', location: 'Other' },
      ],
      locations: [],
      customers: [],
    };

    Api.get.mockResolvedValue({ data: mockData });

    let hookResult: any = null;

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
      await hookResult.refetch();
    });

    await waitFor(() => {
      const otherGroup = hookResult.productOptions.find((g: any) => g.label === 'Other');
      expect(otherGroup).toBeDefined();
      expect(otherGroup.options).toHaveLength(2);
    });
  });

  it('should handle non-array products', async () => {
    const Api = require('lib/Services').default;
    const mockData = {
      products: 'not an array',
      locations: [],
      customers: [],
    };

    Api.get.mockResolvedValue({ data: mockData });

    let hookResult: any = null;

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
      await hookResult.refetch();
    });

    await waitFor(() => {
      expect(hookResult.productOptions).toEqual([]);
    });
  });

  it('should handle non-array locations', async () => {
    const Api = require('lib/Services').default;
    const mockData = {
      products: [],
      locations: 'not an array',
      customers: [],
    };

    Api.get.mockResolvedValue({ data: mockData });

    let hookResult: any = null;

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
      await hookResult.refetch();
    });

    await waitFor(() => {
      expect(hookResult.locationOptions).toEqual([]);
    });
  });

  it('should handle non-array customers', async () => {
    const Api = require('lib/Services').default;
    const mockData = {
      products: [],
      locations: [],
      customers: 'not an array',
    };

    Api.get.mockResolvedValue({ data: mockData });

    let hookResult: any = null;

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
      await hookResult.refetch();
    });

    await waitFor(() => {
      expect(hookResult.customerOptions).toEqual([]);
    });
  });
});

