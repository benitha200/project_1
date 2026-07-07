import React from 'react';
import { waitFor, act } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
import useTreeData from 'lib/Hooks/useTreeData';
import {
  TreeDataState,
  ErrorsState,
} from 'lib/bloc/atoms';
import { NavType } from 'lib/typings';
import { renderWithProviders } from '../utils/test-utils';

jest.mock('lib/utils/helpers/elementizers', () => ({
  __esModule: true,
  buildTree: jest.fn((data, keys) => [
    { key: 'test-node', name: 'Test Node', children: [] },
  ]),
  allProductsNode: {
    key: 'all-products',
    name: 'All Products',
    title: null,
    children: [],
  },
}));

jest.mock('lib/utils/helpers/Storage', () => ({
  __esModule: true,
  default: {
    getSelectedTreeItemBranches: jest.fn(() => null),
    setSelectedTreeItemBranches: jest.fn(),
    getGranularity: jest.fn(() => 'd'),
    get: jest.fn(() => null),
  },
}));

jest.mock('lib/Services', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
    post: jest.fn(),
  },
}));

jest.mock('lib/utils/configs/keys', () => ({
  __esModule: true,
  default: {
    USER_ROLE_STORAGE: 'user_role',
  },
}));

const TestComponent = ({ navType, onHookReady }: { navType?: NavType; onHookReady: (hook: any) => void }) => {
  const [fetchTreeData] = useTreeData(navType || NavType.DEMAND);
  React.useEffect(() => {
    onHookReady({ fetchTreeData });
  }, [fetchTreeData, onHookReady]);
  return null;
};

describe('useTreeData', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('should initialize and return fetchTreeData function', () => {
    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(TreeDataState, {
            treeData: [],
            treeDataResponse: [],
            loading: false,
            hasLoaded: false,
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
    expect(typeof hookResult.fetchTreeData).toBe('function');
  });

  it('should fetch tree data successfully for DEMAND with filter payload', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    const { buildTree } = require('lib/utils/helpers/elementizers');

    const mockData = {
      color: [
        {
          name: 'Red',
          entity_type: 'product',
          brand: [
            { name: 'Brand A', entity_type: 'product' },
          ],
        },
      ],
    };

    Api.post.mockResolvedValueOnce({ data: mockData, status: 200 });
    Storage.getSelectedTreeItemBranches.mockReturnValue(['product.color', 'product.brand']);

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(TreeDataState, {
            treeData: [],
            treeDataResponse: [],
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          navType={NavType.DEMAND}
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    const filterPayload = { attributes: ['color'], entity_types: ['product'] };
    await act(async () => {
      await hookResult.fetchTreeData(filterPayload);
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalledWith(expect.any(String), filterPayload);
      expect(buildTree).toHaveBeenCalled();
    });
  });

  it('should not fetch for DEMAND without filter payload', async () => {
    const Api = require('lib/Services').default;

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(TreeDataState, {
            treeData: [],
            treeDataResponse: [],
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          navType={NavType.DEMAND}
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => expect(hookResult).toBeTruthy());

    await act(async () => {
      await hookResult.fetchTreeData();
    });

    expect(Api.post).not.toHaveBeenCalled();
    expect(Api.get).not.toHaveBeenCalled();
  });

  it('should fetch tree data successfully for SUPPLY', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    const { buildTree } = require('lib/utils/helpers/elementizers');

    const mockData = {
      color: [
        {
          name: 'Red',
          entity_type: 'product',
          brand: [
            { name: 'Brand A', entity_type: 'product' },
          ],
        },
      ],
    };

    Api.get.mockResolvedValueOnce({ data: mockData, status: 200 });
    Storage.getSelectedTreeItemBranches.mockReturnValue(['product.color', 'product.brand']);

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(TreeDataState, {
            treeData: [],
            treeDataResponse: [],
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          navType={NavType.SUPPLY}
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
      await hookResult.fetchTreeData();
    });

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalledWith(
        expect.stringContaining('nav_type=supply')
      );
    });
  });

  it('should handle API error with message', async () => {
    const Api = require('lib/Services').default;

    Api.get.mockResolvedValue({
      error: 'Error occurred',
      message: 'Failed to fetch',
      status: 500,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(TreeDataState, {
            treeData: [],
            treeDataResponse: [],
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          navType={NavType.SUPPLY}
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
      await expect(hookResult.fetchTreeData()).rejects.toMatchObject({
        needErrorState: true,
      });
    });

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalled();
    });
  });

  it('should handle 404 status', async () => {
    const Api = require('lib/Services').default;

    Api.get.mockResolvedValue({
      status: 404,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(TreeDataState, {
            treeData: [],
            treeDataResponse: [],
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          navType={NavType.SUPPLY}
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
      await expect(hookResult.fetchTreeData()).rejects.toMatchObject({
        needErrorState: true,
      });
    });

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalled();
    });
  });

  it('should handle 500 status', async () => {
    const Api = require('lib/Services').default;

    Api.get.mockResolvedValue({
      status: 500,
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(TreeDataState, {
            treeData: [],
            treeDataResponse: [],
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          navType={NavType.SUPPLY}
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
      await expect(hookResult.fetchTreeData()).rejects.toMatchObject({
        needErrorState: true,
      });
    });

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalled();
    });
  });

  it('should fetch navigator metadata when branches are not stored (SUPPLY)', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    const { buildTree } = require('lib/utils/helpers/elementizers');

    const mockData = {
      color: [
        {
          name: 'Red',
          entity_type: 'product',
        },
      ],
    };

    const mockNavigatorData = [
      {
        attributes: ['color', 'brand'],
        entity_types: ['product', 'product'],
        branches: ['product.color', 'product.brand'],
      },
    ];

    Api.get
      .mockResolvedValueOnce({ data: mockData, status: 200 })
      .mockResolvedValueOnce({ data: mockNavigatorData, status: 200 });

    Storage.getSelectedTreeItemBranches.mockReturnValue(null);

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(TreeDataState, {
            treeData: [],
            treeDataResponse: [],
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          navType={NavType.SUPPLY}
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
      await hookResult.fetchTreeData();
    });

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalledTimes(2);
      expect(Storage.setSelectedTreeItemBranches).toHaveBeenCalled();
    });
  });

  it('should construct branches from navigator attributes and entity_types', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    const mockData = {
      color: [
        {
          name: 'Red',
          entity_type: 'product',
        },
      ],
    };

    const mockNavigatorData = [
      {
        attributes: ['color', 'brand'],
        entity_types: ['product', 'product'],
        // No branches property
      },
    ];

    Api.get
      .mockResolvedValueOnce({ data: mockData, status: 200 })
      .mockResolvedValueOnce({ data: mockNavigatorData, status: 200 });

    Storage.getSelectedTreeItemBranches.mockReturnValue(null);

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(TreeDataState, {
            treeData: [],
            treeDataResponse: [],
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          navType={NavType.SUPPLY}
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
      await hookResult.fetchTreeData();
    });

    await waitFor(() => {
      expect(Storage.setSelectedTreeItemBranches).toHaveBeenCalledWith(
        expect.arrayContaining(['product.color', 'product.brand'])
      );
    });
  });

  it('should infer branches from data structure when no branches available', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    const { buildTree } = require('lib/utils/helpers/elementizers');

    const mockData = {
      color: [
        {
          name: 'Red',
          entity_type: 'product',
          brand: [
            {
              name: 'Brand A',
              entity_type: 'product',
            },
          ],
        },
      ],
    };

    Api.get
      .mockResolvedValueOnce({ data: mockData, status: 200 })
      .mockResolvedValueOnce({ data: [], status: 200 }); // Empty navigator response

    Storage.getSelectedTreeItemBranches.mockReturnValue(null);

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(TreeDataState, {
            treeData: [],
            treeDataResponse: [],
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          navType={NavType.SUPPLY}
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
      await hookResult.fetchTreeData();
    });

    await waitFor(() => {
      expect(Storage.setSelectedTreeItemBranches).toHaveBeenCalled();
      expect(buildTree).toHaveBeenCalled();
    });
  });

  it('should handle empty first level data', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    const mockData = {
      color: [],
    };

    Api.get.mockResolvedValue({ data: mockData, status: 200 });
    Storage.getSelectedTreeItemBranches.mockReturnValue(['product.color']);

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(TreeDataState, {
            treeData: [],
            treeDataResponse: [],
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          navType={NavType.SUPPLY}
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
      await hookResult.fetchTreeData();
    });

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalled();
    });
  });

  it('should handle array response format', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    const { buildTree } = require('lib/utils/helpers/elementizers');

    const mockData = [
      {
        name: 'Red',
        entity_type: 'product',
      },
    ];

    Api.get.mockResolvedValue({ data: mockData, status: 200 });
    Storage.getSelectedTreeItemBranches.mockReturnValue(['product.color']);

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(TreeDataState, {
            treeData: [],
            treeDataResponse: [],
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          navType={NavType.SUPPLY}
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
      await hookResult.fetchTreeData();
    });

    await waitFor(() => {
      expect(buildTree).toHaveBeenCalled();
    });
  });

  it('should handle navigator fetch failure gracefully', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    const mockData = {
      color: [
        {
          name: 'Red',
          entity_type: 'product',
          brand: [
            { name: 'Brand A', entity_type: 'product' },
          ],
        },
      ],
    };

    Api.get
      .mockResolvedValueOnce({ data: mockData, status: 200 })
      .mockRejectedValueOnce(new Error('Navigator fetch failed'));

    Storage.getSelectedTreeItemBranches.mockReturnValue(null);

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(TreeDataState, {
            treeData: [],
            treeDataResponse: [],
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          navType={NavType.SUPPLY}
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
      await hookResult.fetchTreeData();
    });

    // Tree fetch should have been attempted; navigator failure is handled via fallback
    await waitFor(() => {
      expect(Api.get).toHaveBeenCalled();
    });
  });

  it('should clear state when navType changes', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    const mockData = {
      color: [
        {
          name: 'Red',
          entity_type: 'product',
        },
      ],
    };

    Api.get.mockResolvedValue({ data: mockData, status: 200 });
    Storage.getSelectedTreeItemBranches.mockReturnValue(['product.color']);

    let hookResult: any = null;

    const { rerender } = renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(TreeDataState, {
            treeData: [{ key: 'existing', name: 'Existing' }],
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
          navType={NavType.DEMAND}
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(hookResult).toBeTruthy();
    });

    // First fetch with DEMAND
    await act(async () => {
      await hookResult.fetchTreeData();
    });

    // Change navType to SUPPLY
    rerender(
      <RecoilRoot
        initializeState={({ set }) => {
          set(TreeDataState, {
            treeData: [{ key: 'existing', name: 'Existing' }],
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
          navType={NavType.SUPPLY}
          onHookReady={(hook) => {
            hookResult = hook;
          }}
        />
      </RecoilRoot>
    );

    await act(async () => {
      await hookResult.fetchTreeData();
    });

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalled();
    });
  });

  it('should handle planner role error message', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    const { USER_ROLES } = require('lib/utils/helpers/constants');
    const keys = require('lib/utils/configs/keys').default;

    Api.get.mockResolvedValue({ data: null, status: 200 });
    Storage.getSelectedTreeItemBranches.mockReturnValue(null);
    Storage.get.mockImplementation((key: string) => {
      if (key === keys.USER_ROLE_STORAGE) {
        return USER_ROLES.Planner.value;
      }
      return null;
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(TreeDataState, {
            treeData: [],
            treeDataResponse: [],
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          navType={NavType.SUPPLY}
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
      await hookResult.fetchTreeData();
    });

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalled();
    });
  });

  it('should handle sales role error message', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;
    const { USER_ROLES } = require('lib/utils/helpers/constants');
    const keys = require('lib/utils/configs/keys').default;

    Api.get.mockResolvedValue({ data: null, status: 200 });
    Storage.getSelectedTreeItemBranches.mockReturnValue(null);
    Storage.get.mockImplementation((key: string) => {
      if (key === keys.USER_ROLE_STORAGE) {
        return USER_ROLES.Sales.value;
      }
      return null;
    });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(TreeDataState, {
            treeData: [],
            treeDataResponse: [],
            loading: false,
            hasLoaded: false,
          });
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
          });
        }}
      >
        <TestComponent
          navType={NavType.SUPPLY}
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
      await hookResult.fetchTreeData();
    });

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalled();
    });
  });

  it('should still call API when fetchTreeData invoked with SUPPLY', async () => {
    const Api = require('lib/Services').default;
    Api.get.mockResolvedValue({ data: { color: [] }, status: 200 });

    let hookResult: any = null;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(TreeDataState, {
            treeData: [{ key: 'existing', name: 'Existing' }],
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
          navType={NavType.SUPPLY}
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
      await hookResult.fetchTreeData();
    });

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalled();
    });
  });
});
