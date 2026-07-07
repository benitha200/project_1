import React from 'react';
import { render, screen, waitFor } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
import { useRouter } from 'next/router';
import TreeNavigator from 'components/TreeNavigator';
import { TreeDataState } from 'lib/bloc/atoms';
import Storage from 'lib/utils/helpers/Storage';
import paths from 'lib/routes/paths';

const mockFetch = jest.fn();
let lastTreeProps: any = null;

jest.mock('next/router', () => ({
  useRouter: jest.fn(),
}));

jest.mock('lib/Hooks/useTreeData', () => ({
  __esModule: true,
  default: () => [mockFetch],
}));

jest.mock('lib/utils/helpers/Storage', () => {
  const storage = {
    getSelectedTreeKey: jest.fn(),
    setSelectedTreeKey: jest.fn(),
    getExpandedTreeKey: jest.fn(),
    setExpandedTreeKey: jest.fn(),
    getNavType: jest.fn(() => 'demand'),
    getSelectedTreeItemBranches: jest.fn(),
    getTreeSelection: jest.fn(),
    getGranularity: jest.fn(() => 'd'),
    getGranularityMode: jest.fn(() => 'Auto'),
    getAccessToken: jest.fn(() => null),
    getTheme: jest.fn(() => 'light'),
  };

  return {
    __esModule: true,
    default: storage,
  };
});

jest.mock('antd', () => {
  const actual = jest.requireActual('antd');
  const Tree = jest.fn((props) => {
    lastTreeProps = props;
    return <div data-testid="tree-mock" />;
  });
  return { ...actual, Tree };
});

const sampleTreeData = [
  {
    key: 'all-products',
    type: 'all-products',
    name: 'All',
    title: <div>All</div>,
    children: [
      {
        key: 'product-node',
        type: 'product.brand',
        name: 'Brand A',
        title: <div>Brand A</div>,
        parent: null,
        children: [
          {
            key: 'location-node',
            type: 'location.country',
            name: 'USA',
            title: <div>USA</div>,
            parent: {
              key: 'product-node',
              type: 'product.brand',
              name: 'Brand A',
              entityType: 'product',
            },
          },
        ],
      },
    ],
  },
];

const renderWithState = (stateOverrides = {}, props = {}) => {
  const defaultState = {
    treeData: sampleTreeData,
    treeDataResponse: [],
    loading: false,
    hasLoaded: true,
  };

  return render(
    // @ts-ignore
    <RecoilRoot initializeState={({ set }) => set(TreeDataState, { ...defaultState, ...stateOverrides })}>
      <TreeNavigator {...props} />
    </RecoilRoot>
  );
};

const getMockedStorage = () => Storage as jest.Mocked<typeof Storage>;
const useRouterMock = useRouter as jest.Mock;
const getTreeMock = () => (require('antd') as { Tree: jest.Mock }).Tree;

beforeEach(() => {
  jest.clearAllMocks();
  lastTreeProps = null;
  useRouterMock.mockReturnValue({ pathname: '/' });
  getMockedStorage().getSelectedTreeKey.mockReturnValue(null);
  getMockedStorage().getExpandedTreeKey.mockReturnValue(null);
});

describe('TreeNavigator', () => {
  it('renders when tree data has not been loaded (fetch is handled by parent)', async () => {
    renderWithState({ treeData: [], hasLoaded: false, loading: true });

    await waitFor(() => {
      // TreeNavigator shows shimmer when loading; fetch is triggered by parent (e.g. Sidebar)
      expect(screen.queryByTestId('tree-mock')).not.toBeInTheDocument();
    });
  });

  it('does not fetch tree data when already loaded', async () => {
    renderWithState({ hasLoaded: true });

    await waitFor(() => {
      expect(mockFetch).not.toHaveBeenCalled();
    });
  });

  it('renders the demand planning badge on the demand route', () => {
    useRouterMock.mockReturnValue({ pathname: paths.DEMAND_PLANNING });

    renderWithState();

    expect(screen.getByText('Demand Planning')).toBeDefined();
  });

  it('passes stored selected and expanded keys to the Tree component', async () => {
    getMockedStorage().getSelectedTreeKey.mockReturnValue(['location-node']);
    getMockedStorage().getExpandedTreeKey.mockReturnValue(['product-node']);

    renderWithState();

    await waitFor(() => {
      expect(getTreeMock()).toHaveBeenCalled();
      expect(lastTreeProps?.selectedKeys).toEqual(['location-node']);
      expect(lastTreeProps?.expandedKeys).toEqual(['product-node']);
    });
  });

  it('uses empty keys when there are no stored keys', async () => {
    renderWithState();

    await waitFor(() => {
      expect(getTreeMock()).toHaveBeenCalled();
      expect(lastTreeProps?.selectedKeys).toEqual([]);
      expect(lastTreeProps?.expandedKeys).toEqual([]);
    });
  });

  it('stores expanded keys and forwards expand events', () => {
    const onExpand = jest.fn();
    renderWithState({}, { onExpand });

    lastTreeProps?.onExpand?.(['a', 'b'], { expanded: true });

    expect(getMockedStorage().setExpandedTreeKey).toHaveBeenCalledWith(JSON.stringify(['a', 'b']), 'demand');
    expect(onExpand).toHaveBeenCalledWith(['a', 'b'], { expanded: true });
  });

  it('forwards select events to the provided handler', () => {
    const onSelect = jest.fn();
    renderWithState({}, { onSelect });

    lastTreeProps?.onSelect?.(['x'], { node: 'info' });

    expect(onSelect).toHaveBeenCalledWith(['x'], { node: 'info' });
  });

  it('shows the shimmer when loading is true', () => {
    renderWithState({ loading: true });

    // @ts-ignore
    expect(screen.queryByTestId('tree-mock')).not.toBeInTheDocument();
  });
});

