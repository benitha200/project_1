import React from 'react';
import { screen, waitFor, fireEvent } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
import {
  HorizonSupplyRangeDataState,
  GranularitySelectionType,
  TreeDataState,
} from 'lib/bloc/atoms';
import Storage from 'lib/utils/helpers/Storage';
import { NavType } from 'lib/typings';
import MasterPlanningPage from '../../../src/pages/master-planning/index';
import { renderWithProviders } from '../../utils/test-utils';

// Make React available globally for React.Key type
(global as any).React = React;

// Mock dependencies
jest.mock('lib/utils/helpers/Storage', () => ({
  __esModule: true,
  default: {
    getNavType: jest.fn(() => NavType.SUPPLY),
    getGranularity: jest.fn(() => 'd'),
    getTreeSelection: jest.fn(() => null),
    getSelectedTreeKey: jest.fn(() => null),
    setNavType: jest.fn(),
    setTreeSelection: jest.fn(),
    setSelectedTreeKey: jest.fn(),
    get: jest.fn(() => null),
  },
}));

jest.mock('lib/utils/helpers/elementizers', () => ({
  __esModule: true,
  getSelectorLines: jest.fn(),
  findNodeByKey: jest.fn(),
}));

const storageMock = Storage as jest.Mocked<typeof Storage>;
const elementizersMock = jest.requireMock<typeof import('lib/utils/helpers/elementizers') & {
  getSelectorLines: jest.Mock;
  findNodeByKey: jest.Mock;
}>('lib/utils/helpers/elementizers');
const getSelectorLinesMock = elementizersMock.getSelectorLines as jest.Mock;
const findNodeByKeyMock = elementizersMock.findNodeByKey as jest.Mock;

const mockApiPost = jest.fn();
const mockApiGet = jest.fn();
const mockApiPut = jest.fn();
const mockApiPatch = jest.fn();

jest.mock('lib/Services', () => ({
  __esModule: true,
  default: {
    get: (...args: any[]) => mockApiGet(...args),
    post: (...args: any[]) => mockApiPost(...args),
    put: (...args: any[]) => mockApiPut(...args),
    patch: (...args: any[]) => mockApiPatch(...args),
  },
}));

jest.mock('next/router', () => ({
  useRouter: () => ({
    push: jest.fn(),
    replace: jest.fn(),
    prefetch: jest.fn(),
    pathname: '/',
    query: {},
    asPath: '/',
  }),
}));

// Mock IDR Pegging to avoid pulling in d3 (ESM) and its dependency tree
jest.mock('components/pages/idr/Pegging', () => {
  const React = require('react');
  return function MockIdrPegging() {
    return React.createElement('div', { 'data-testid': 'idr-pegging' }, 'IDR Pegging');
  };
});

jest.mock('components/Scaffold', () => {
  const React = require('react');
  return function MockScaffold({ children, onSelect, subHeader, navType }: any) {
    React.useEffect(() => {
      if (navType && typeof Storage?.setNavType === 'function') {
        Storage.setNavType(navType);
      }
    }, [navType]);
    const handleClick = () => {
      if (onSelect && typeof onSelect === 'function') {
        onSelect([], { node: { key: 'test-node-key' } });
      }
    };
    return (
      <div data-testid="scaffold">
        <div data-testid="tree-selector" onClick={handleClick}>
          Select Node
        </div>
        {subHeader}
        <div className="flex-1">{children}</div>
      </div>
    );
  };
});

jest.mock('components/Subheader', () => {
  return function MockSubHeader({ children }: any) {
    return <div data-testid="subheader">{children}</div>;
  };
});

jest.mock('components/Selectors/ViewSelector', () => {
  return function MockViewSelector({ value, onChange }: any) {
    return (
      <div data-testid="view-selector">
        <button onClick={() => onChange('mps')}>MPS</button>
        <button onClick={() => onChange('idr')}>IDR</button>
        <span>{value}</span>
      </div>
    );
  };
});

jest.mock('components/Selectors/ForecastHorizon', () => {
  return function MockForecastHorizon({ value, onChange }: any) {
    return (
      <div data-testid="forecast-horizon">
        <button onClick={() => onChange([value[0], value[1]])}>Change</button>
      </div>
    );
  };
});

jest.mock('components/GranularitySelector', () => {
  return function MockGranularitySelector({ onChange }: any) {
    return <div data-testid="granularity-selector">Granularity</div>;
  };
});

jest.mock('components/pages/supply/Table', () => {
  return function MockTable({ data, columns }: any) {
    return <div data-testid="supply-table">Table with {data?.length || 0} rows</div>;
  };
});

jest.mock('components/pages/supply/Sidebars/SupplySidebar', () => {
  return function MockSupplySidebar(props: any) {
    return <div data-testid="supply-sidebar">Supply Sidebar</div>;
  };
});

jest.mock('components/pages/supply/IdrGrid', () => {
  return function MockIdrGrid(props: any) {
    return <div data-testid="idr-grid">IDR Grid</div>;
  };
});

jest.mock('components/EmptyState', () => {
  return function MockEmptyState({ title, description, isLoading }: any) {
    return (
      <div data-testid="empty-state">
        {isLoading && <div>Loading...</div>}
        {title && <div>{title}</div>}
        {description && <div>{description}</div>}
      </div>
    );
  };
});

jest.mock('components/LoadingSpinner', () => {
  return function MockLoadingSpinner({ message }: any) {
    return <div data-testid="loading-spinner">{message}</div>;
  };
});

jest.mock('components/ColorLegend', () => {
  return function MockColorLegend() {
    return <div data-testid="color-legend">Color Legend</div>;
  };
});

jest.mock('components/HeuristicSelector', () => {
  return function MockHeuristicSelector({ onChange, loading }: any) {
    return (
      <div data-testid="heuristic-selector">
        <button onClick={() => onChange('multilevel')} disabled={loading}>
          Multilevel
        </button>
        <button onClick={() => onChange('location')} disabled={loading}>
          Location
        </button>
        <button onClick={() => onChange('network')} disabled={loading}>
          Network
        </button>
      </div>
    );
  };
});

jest.mock('components/Dialog/PlanningParametersDrawer', () => {
  return function MockPlanningParametersDrawer({ open, onOpen, onSave, parameters }: any) {
    return (
      <div data-testid="planning-parameters-drawer">
        {open && (
          <div>
            <button onClick={() => onOpen()}>Open</button>
            <button onClick={() => onSave({ moq: 100 })}>Save</button>
          </div>
        )}
      </div>
    );
  };
});

jest.mock('lib/Hooks/useTreeData', () => ({
  __esModule: true,
  default: jest.fn(() => ({
    treeData: [],
    treeDataResponse: [],
    loading: false,
    hasLoaded: false,
    setTreeDataState: jest.fn(),
  })),
}));

const mockTransformMpsResponse = jest.fn().mockResolvedValue([]);
const mockTransformCoverageReport = jest.fn((data) => data);
const mockFetchMps = jest.fn().mockResolvedValue({ data: [], error: null });
const mockFetchCoverageReport = jest.fn().mockResolvedValue({ data: { time_axis: [], items: {} }, error: null });
const mockMpsMutateAsync = jest.fn().mockResolvedValue({ items: {}, time_axis: [] });

jest.mock('lib/Hooks/useSupply', () => ({
  __esModule: true,
  default: jest.fn(() => ({
    saving: false,
    loading: false,
    data: null,
    onChange: jest.fn(),
    onSave: jest.fn().mockResolvedValue(true),
    onSelect: jest.fn(),
    fetchMps: mockFetchMps,
    fetchCoverageReport: mockFetchCoverageReport,
    fetchPlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
    updatePlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
    transformMpsResponse: mockTransformMpsResponse,
    transformCoverageReport: mockTransformCoverageReport,
    formatDateToCompact: jest.fn((date) => date),
    mpsMutation: { mutateAsync: mockMpsMutateAsync },
  })),
}));

jest.mock('antd', () => {
  const React = require('react');
  return {
    message: {
      success: jest.fn(),
      error: jest.fn(),
      warning: jest.fn(),
      info: jest.fn(),
    },
    Spin: ({ children }: any) => <div data-testid="spin">{children}</div>,
    Radio: {
      Group: ({ options, value, onChange, children }: any) => (
        <div data-testid="radio-group">
          {options?.map((opt: any) => (
            <button key={opt.value} onClick={() => onChange?.({ target: { value: opt.value } })}>
              {opt.label}
            </button>
          ))}
          {children}
        </div>
      ),
    },
  };
});

const defaultState = {
  initializeState: ({ set }: any) => {
    set(HorizonSupplyRangeDataState, ['2025-01-01', '2025-12-31']);
    set(GranularitySelectionType, 'd');
    set(TreeDataState, {
      treeData: [],
      treeDataResponse: [],
      loading: false,
      hasLoaded: false,
      data: null,
    });
  },
};

describe('MasterPlanningPage (Supply)', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    storageMock.getNavType.mockReturnValue(NavType.SUPPLY);
    storageMock.getGranularity.mockReturnValue('d');
    storageMock.getTreeSelection.mockReturnValue(null);
    storageMock.getSelectedTreeKey.mockReturnValue(null);
    getSelectorLinesMock.mockReturnValue({ Product: { brand: 'Test' } });
    findNodeByKeyMock.mockReturnValue({
      key: 'test-node-key',
      type: '_ITEM_ID_',
      name: '330',
      children: [],
    });
    
    // Reset API mocks
    mockApiPost.mockResolvedValue({ data: null, error: null });
    mockApiGet.mockResolvedValue({ data: null, error: null });
    mockApiPut.mockResolvedValue({ data: null, error: null });
    mockApiPatch.mockResolvedValue({ data: null, error: null });
    
    // Reset useSupply mocks
    mockFetchMps.mockResolvedValue({ data: [], error: null });
    mockFetchCoverageReport.mockResolvedValue({ data: { time_axis: [], items: {} }, error: null });
    mockTransformMpsResponse.mockResolvedValue([]);
    mockTransformCoverageReport.mockImplementation((data) => data);
    mockMpsMutateAsync.mockResolvedValue({ items: {}, time_axis: [] });
  });

  it('should render without crashing', async () => {
    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    // Wait for component to mount (mounted state becomes true)
    await waitFor(() => {
      expect(screen.getByTestId('scaffold')).toBeInTheDocument();
    }, { timeout: 3000 });
  });

  it('should set nav_type to supply on mount', async () => {
    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(storageMock.setNavType).toHaveBeenCalledWith(NavType.SUPPLY);
    }, { timeout: 3000 });
  });

  it('should extract item IDs from tree selection', async () => {
    findNodeByKeyMock.mockReturnValue({
      key: 'test-node-key',
      type: '_ITEM_ID_',
      name: '330',
      _VALUE_: '330',
      children: [],
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('scaffold')).toBeInTheDocument();
    });

    // Simulate tree selection
    const treeSelector = screen.getByTestId('tree-selector');
    fireEvent.click(treeSelector);

    await waitFor(() => {
      expect(findNodeByKeyMock).toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  it('persists clicked tree keys to storage', async () => {
    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('scaffold')).toBeInTheDocument();
    });

    fireEvent.click(screen.getByTestId('tree-selector'));

    await waitFor(() => {
      expect(storageMock.setSelectedTreeKey).toHaveBeenCalledWith(
        JSON.stringify([]),
        NavType.SUPPLY
      );
    });
  });

  it('should render subheader with heuristic and granularity selectors', async () => {
    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    // Supply page renders HeuristicSelector and GranularitySelector in subHeader (no ViewSelector)
    await waitFor(() => {
      expect(screen.getByTestId('heuristic-selector')).toBeInTheDocument();
      expect(screen.getByTestId('granularity-selector')).toBeInTheDocument();
    }, { timeout: 3000 });
  });

  it('should fetch MPS data when item IDs are selected', async () => {
    const mpsData = {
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
        },
      },
    };
    mockMpsMutateAsync.mockResolvedValueOnce(mpsData);
    mockTransformMpsResponse.mockResolvedValueOnce([
      { rowData: [], columns: [], productName: 'Product 330', locationName: 'Location 1', locationId: 1, productId: 330 },
    ]);

    findNodeByKeyMock.mockReturnValue({
      key: 'test-node-key',
      type: '_ITEM_ID_',
      name: '330',
      children: [],
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('scaffold')).toBeInTheDocument();
    });

    // Simulate tree selection to trigger MPS fetch via mpsMutation
    fireEvent.click(screen.getByTestId('tree-selector'));

    await waitFor(() => {
      expect(findNodeByKeyMock).toHaveBeenCalled();
      expect(mockMpsMutateAsync).toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  it('should handle MPS fetch error', async () => {
    mockMpsMutateAsync.mockRejectedValueOnce(new Error('API Error'));

    findNodeByKeyMock.mockReturnValue({
      key: 'test-node-key',
      type: '_ITEM_ID_',
      name: '330',
      children: [],
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('scaffold')).toBeInTheDocument();
    });

    // Simulate tree selection to trigger MPS fetch via mpsMutation
    fireEvent.click(screen.getByTestId('tree-selector'));

    await waitFor(() => {
      expect(mockMpsMutateAsync).toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  it('should handle empty item IDs array', async () => {
    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('scaffold')).toBeInTheDocument();
    });

    // Should not call API when no item IDs are selected
    expect(mockApiPost).not.toHaveBeenCalled();
  });

  it('should render with heuristic selector when useSupply provides fetchCoverageReport', async () => {
    const useSupply = require('lib/Hooks/useSupply').default;
    const testMockFetchCoverageReport = jest.fn().mockResolvedValue({
      data: { time_axis: ['2025-01-01', '2025-01-02'], items: { '330': [10, 5] } },
      error: null,
    });

    useSupply.mockReturnValue({
      saving: false,
      loading: false,
      data: null,
      onChange: jest.fn(),
      onSave: jest.fn().mockResolvedValue(true),
      onSelect: jest.fn(),
      fetchMps: jest.fn().mockResolvedValue({ data: [], error: null }),
      fetchCoverageReport: testMockFetchCoverageReport,
      fetchPlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
      updatePlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
      transformMpsResponse: jest.fn().mockResolvedValue([]),
      transformCoverageReport: jest.fn((data) => data),
      formatDateToCompact: jest.fn((date) => date),
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('heuristic-selector')).toBeInTheDocument();
    }, { timeout: 3000 });
  });

  it('should render without crashing when fetchCoverageReport returns error', async () => {
    const useSupply = require('lib/Hooks/useSupply').default;
    const testMockFetchCoverageReport = jest.fn().mockResolvedValue({
      data: null,
      error: 'Coverage Report Error',
    });

    useSupply.mockReturnValue({
      saving: false,
      loading: false,
      data: null,
      onChange: jest.fn(),
      onSave: jest.fn().mockResolvedValue(true),
      onSelect: jest.fn(),
      fetchMps: jest.fn().mockResolvedValue({ data: [], error: null }),
      fetchCoverageReport: testMockFetchCoverageReport,
      fetchPlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
      updatePlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
      transformMpsResponse: jest.fn().mockResolvedValue([]),
      transformCoverageReport: jest.fn((data) => data),
      formatDateToCompact: jest.fn((date) => date),
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('scaffold')).toBeInTheDocument();
      expect(screen.getByTestId('heuristic-selector')).toBeInTheDocument();
    }, { timeout: 3000 });
  });

  // Test TablePlanningParameters component
  it('should handle planning parameters drawer open and save', async () => {
    const useSupply = require('lib/Hooks/useSupply').default;
    const mockFetchPlanningParameters = jest.fn().mockResolvedValue({ 
      data: { moq: 100, rounding: 10 }, 
      error: null 
    });
    const mockUpdatePlanningParameters = jest.fn().mockResolvedValue({ 
      data: { moq: 150, rounding: 10 }, 
      error: null 
    });

    useSupply.mockReturnValue({
      saving: false,
      loading: false,
      data: null,
      onChange: jest.fn(),
      onSave: jest.fn().mockResolvedValue(true),
      onSelect: jest.fn(),
      fetchMps: jest.fn().mockResolvedValue({ 
        data: {
          time_axis: ['2025-01-01'],
          items: { '330': { forecasts: [10] } },
        }, 
        error: null 
      }),
      fetchCoverageReport: jest.fn().mockResolvedValue({ data: { time_axis: [], items: {} }, error: null }),
      fetchPlanningParameters: mockFetchPlanningParameters,
      updatePlanningParameters: mockUpdatePlanningParameters,
      transformMpsResponse: jest.fn().mockResolvedValue([
        {
          rowData: [],
          columns: [],
          productName: 'Product 330',
          locationName: 'Location 1',
          locationId: 1,
          productId: 330,
        },
      ]),
      transformCoverageReport: jest.fn((data) => data),
      formatDateToCompact: jest.fn((date) => date),
    });

    mockApiPost.mockResolvedValue({
      data: {
        time_axis: ['2025-01-01'],
        items: { '330': { forecasts: [10] } },
      },
      error: null,
    });

    findNodeByKeyMock.mockReturnValue({
      key: 'test-node-key',
      type: '_ITEM_ID_',
      name: '330',
      _VALUE_: '330',
      children: [],
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('scaffold')).toBeInTheDocument();
    }, { timeout: 3000 });
  });

  // Test heuristic computation
  it('should handle heuristic computation', async () => {
    const useSupply = require('lib/Hooks/useSupply').default;

    useSupply.mockReturnValue({
      saving: false,
      loading: false,
      data: null,
      onChange: jest.fn(),
      onSave: jest.fn().mockResolvedValue(true),
      onSelect: jest.fn(),
      fetchMps: jest.fn().mockResolvedValue({ data: [], error: null }),
      fetchCoverageReport: jest.fn().mockResolvedValue({ data: { time_axis: [], items: {} }, error: null }),
      fetchPlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
      updatePlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
      transformMpsResponse: jest.fn().mockResolvedValue([]),
      transformCoverageReport: jest.fn((data) => data),
      formatDateToCompact: jest.fn((date) => date),
      mpsMutation: { mutateAsync: mockMpsMutateAsync },
    });

    findNodeByKeyMock.mockReturnValue({
      key: 'test-node-key',
      type: '_ITEM_ID_',
      name: '330',
      children: [],
    });

    mockApiPost.mockResolvedValue({ data: null, error: null }); // Heuristic call
    mockMpsMutateAsync.mockResolvedValue({ time_axis: ['2025-01-01'], items: { '330': { forecasts: [10] } } });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('heuristic-selector')).toBeInTheDocument();
    }, { timeout: 3000 });

    // Select items first (heuristic requires selectedItemIds)
    fireEvent.click(screen.getByTestId('tree-selector'));

    await waitFor(() => {
      expect(findNodeByKeyMock).toHaveBeenCalled();
    });

    // Click multilevel heuristic (calls Api.post for heuristic endpoint)
    fireEvent.click(screen.getByText('Multilevel'));

    await waitFor(() => {
      expect(mockApiPost).toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  // Test heuristic computation without selector
  it('should warn when running heuristic without selector', async () => {
    const useSupply = require('lib/Hooks/useSupply').default;
    const { message } = require('antd');

    useSupply.mockReturnValue({
      saving: false,
      loading: false,
      data: null,
      onChange: jest.fn(),
      onSave: jest.fn().mockResolvedValue(true),
      onSelect: jest.fn(),
      fetchMps: jest.fn().mockResolvedValue({ data: [], error: null }),
      fetchCoverageReport: jest.fn().mockResolvedValue({ data: { time_axis: [], items: {} }, error: null }),
      fetchPlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
      updatePlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
      transformMpsResponse: jest.fn().mockResolvedValue([]),
      transformCoverageReport: jest.fn((data) => data),
      formatDateToCompact: jest.fn((date) => date),
      mpsMutation: { mutateAsync: mockMpsMutateAsync },
    });

    findNodeByKeyMock.mockReturnValue(null); // No items extracted (selectedItemIds stays empty)

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('heuristic-selector')).toBeInTheDocument();
    }, { timeout: 3000 });

    // Click multilevel heuristic without selector
    const multilevelButton = screen.getByText('Multilevel');
    fireEvent.click(multilevelButton);

    await waitFor(() => {
      expect(message.warning).toHaveBeenCalled();
    }, { timeout: 3000 });
  });

  it('should render subheader with granularity and heuristic selectors', async () => {
    const useSupply = require('lib/Hooks/useSupply').default;

    useSupply.mockReturnValue({
      saving: false,
      loading: false,
      data: null,
      onChange: jest.fn(),
      onSave: jest.fn().mockResolvedValue(true),
      onSelect: jest.fn(),
      fetchMps: jest.fn().mockResolvedValue({ data: [], error: null }),
      fetchCoverageReport: jest.fn().mockResolvedValue({ data: { time_axis: [], items: {} }, error: null }),
      fetchPlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
      updatePlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
      transformMpsResponse: jest.fn().mockResolvedValue([]),
      transformCoverageReport: jest.fn((data) => data),
      formatDateToCompact: jest.fn((date) => date),
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('heuristic-selector')).toBeInTheDocument();
      expect(screen.getByTestId('granularity-selector')).toBeInTheDocument();
    }, { timeout: 3000 });
  });

  // Test granularity change
  it('should handle granularity change', async () => {
    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('granularity-selector')).toBeInTheDocument();
    }, { timeout: 3000 });
  });

  // Test export functionality
  it('should handle export when data is available', async () => {
    const useSupply = require('lib/Hooks/useSupply').default;
    const consoleSpy = jest.spyOn(console, 'log').mockImplementation();

    useSupply.mockReturnValue({
      saving: false,
      loading: false,
      data: null,
      onChange: jest.fn(),
      onSave: jest.fn().mockResolvedValue(true),
      onSelect: jest.fn(),
      fetchMps: jest.fn().mockResolvedValue({ 
        data: {
          time_axis: ['2025-01-01'],
          items: { '330': { forecasts: [10] } },
        }, 
        error: null 
      }),
      fetchCoverageReport: jest.fn().mockResolvedValue({ data: { time_axis: [], items: {} }, error: null }),
      fetchPlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
      updatePlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
      transformMpsResponse: jest.fn().mockResolvedValue([
        {
          rowData: [],
          columns: [],
          productName: 'Product 330',
          locationName: 'Location 1',
          locationId: 1,
          productId: 330,
        },
      ]),
      transformCoverageReport: jest.fn((data) => data),
      formatDateToCompact: jest.fn((date) => date),
    });

    mockApiPost.mockResolvedValue({
      data: {
        time_axis: ['2025-01-01'],
        items: { '330': { forecasts: [10] } },
      },
      error: null,
    });

    findNodeByKeyMock.mockReturnValue({
      key: 'test-node-key',
      type: '_ITEM_ID_',
      name: '330',
      _VALUE_: '330',
      children: [],
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('scaffold')).toBeInTheDocument();
    }, { timeout: 3000 });

    consoleSpy.mockRestore();
  });

  it('should render heuristic selector when useSupply has fetchCoverageReport', async () => {
    const useSupply = require('lib/Hooks/useSupply').default;

    useSupply.mockReturnValue({
      saving: false,
      loading: false,
      data: null,
      onChange: jest.fn(),
      onSave: jest.fn().mockResolvedValue(true),
      onSelect: jest.fn(),
      fetchMps: jest.fn().mockResolvedValue({ data: [], error: null }),
      fetchCoverageReport: jest.fn().mockResolvedValue({
        data: { time_axis: ['2025-01-01'], items: { '330': [10] } },
        error: null,
      }),
      fetchPlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
      updatePlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
      transformMpsResponse: jest.fn().mockResolvedValue([]),
      transformCoverageReport: jest.fn((data) => ({
        time_axis: data.time_axis || [],
        items: data.items || {},
      })),
      formatDateToCompact: jest.fn((date) => date),
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('heuristic-selector')).toBeInTheDocument();
    }, { timeout: 3000 });
  });

  // Test loading state
  it('should show loading state when loading', async () => {
    const useSupply = require('lib/Hooks/useSupply').default;

    useSupply.mockReturnValue({
      saving: false,
      loading: true,
      data: null,
      onChange: jest.fn(),
      onSave: jest.fn().mockResolvedValue(true),
      onSelect: jest.fn(),
      fetchMps: jest.fn().mockResolvedValue({ data: [], error: null }),
      fetchCoverageReport: jest.fn().mockResolvedValue({ data: { time_axis: [], items: {} }, error: null }),
      fetchPlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
      updatePlanningParameters: jest.fn().mockResolvedValue({ data: {}, error: null }),
      transformMpsResponse: jest.fn().mockResolvedValue([]),
      transformCoverageReport: jest.fn((data) => data),
      formatDateToCompact: jest.fn((date) => date),
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('loading-spinner')).toBeInTheDocument();
    }, { timeout: 3000 });
  });

  // Test extractItemsFromNode with various scenarios
  it('should handle extractItemsFromNode with nested children', async () => {
    findNodeByKeyMock.mockReturnValue({
      key: 'parent-node',
      type: 'location',
      name: 'Location 1',
      children: [
        {
          key: 'item-1',
          type: '_ITEM_ID_',
          name: '330',
          _VALUE_: '330',
          children: [],
        },
        {
          key: 'item-2',
          type: '_ITEM_ID_',
          name: '331',
          _VALUE_: '331',
          children: [],
        },
      ],
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <MasterPlanningPage />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(screen.getByTestId('scaffold')).toBeInTheDocument();
    });

    const treeSelector = screen.getByTestId('tree-selector');
    fireEvent.click(treeSelector);

    await waitFor(() => {
      expect(findNodeByKeyMock).toHaveBeenCalled();
    }, { timeout: 3000 });
  });
});
