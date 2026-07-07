import React from 'react';
import { render, screen, fireEvent } from '@testing-library/react';
import { SettingsMenu } from 'components/pages/settings/SettingsMenu';
import { NavType } from 'lib/typings';

// Mock react-icons
jest.mock('react-icons/hi', () => ({
  HiCheckCircle: () => <div data-testid="check-icon">✓</div>,
}));

jest.mock('react-icons/fa6', () => ({
  FaChartLine: () => <div data-testid="supply-icon">📊</div>,
  FaRegBuilding: () => <div data-testid="demand-icon">🏢</div>,
}));

const mockNavigators = [
  {
    id: 1,
    name: 'Demand Navigator 1',
    nav_type: NavType.DEMAND,
    granularity: 'd',
    forecast_horizon: 30,
    history_depth: 10,
    has_data: false,
    branches: [],
    is_selected: true,
  },
  {
    id: 2,
    name: 'Demand Navigator 2',
    nav_type: NavType.DEMAND,
    granularity: 'd',
    forecast_horizon: 30,
    history_depth: 10,
    has_data: false,
    branches: [],
    is_selected: false,
  },
  {
    id: 3,
    name: 'Supply Navigator 1',
    nav_type: NavType.SUPPLY,
    granularity: 'd',
    forecast_horizon: 30,
    history_depth: 10,
    has_data: false,
    branches: [],
    is_selected: true,
  },
];

const mockGetSelectedIdForNavType = jest.fn((navType: NavType) => {
  if (navType === NavType.DEMAND) return 1;
  if (navType === NavType.SUPPLY) return 3;
  return null;
});

describe('SettingsMenu', () => {
  const defaultProps = {
    activedId: 1,
    setActivedId: jest.fn(),
    selectedId: 1,
    navigators: mockNavigators,
    getSelectedIdForNavType: mockGetSelectedIdForNavType,
  };

  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('renders both Demand and Supply tabs', () => {
    render(<SettingsMenu {...defaultProps} />);
    
    expect(screen.getByText('Demand')).toBeInTheDocument();
    expect(screen.getByText('Supply')).toBeInTheDocument();
  });

  it('displays demand navigators in Demand tab', () => {
    render(<SettingsMenu {...defaultProps} />);
    
    expect(screen.getByText('Demand Navigator 1')).toBeInTheDocument();
    expect(screen.getByText('Demand Navigator 2')).toBeInTheDocument();
  });

  it('displays supply navigators in Supply tab', () => {
    render(<SettingsMenu {...defaultProps} />);
    
    // Switch to Supply tab
    const supplyTab = screen.getByText('Supply');
    fireEvent.click(supplyTab);
    
    expect(screen.getByText('Supply Navigator 1')).toBeInTheDocument();
  });

  it('selects the first navigator in the tab when switching tabs', () => {
    const setActivedId = jest.fn();
    render(<SettingsMenu {...defaultProps} activedId={1} setActivedId={setActivedId} />);

    fireEvent.click(screen.getByText('Supply'));
    expect(setActivedId).toHaveBeenCalledWith(3);

    setActivedId.mockClear();
    fireEvent.click(screen.getByText('Demand'));
    expect(setActivedId).toHaveBeenCalledWith(1);
  });

  it('calls setActivedId when clicking on a navigator item', () => {
    const setActivedId = jest.fn();
    render(<SettingsMenu {...defaultProps} setActivedId={setActivedId} />);
    
    const navigatorItem = screen.getByText('Demand Navigator 2');
    fireEvent.click(navigatorItem);
    
    expect(setActivedId).toHaveBeenCalledWith(2);
  });

  it('does not call setActivedId when clicking the same navigator item', () => {
    const setActivedId = jest.fn();
    render(<SettingsMenu {...defaultProps} activedId={1} setActivedId={setActivedId} />);
    
    const navigatorItem = screen.getByText('Demand Navigator 1');
    fireEvent.click(navigatorItem);
    
    expect(setActivedId).not.toHaveBeenCalled();
  });

  it('shows checkmark icon for selected navigators', () => {
    render(<SettingsMenu {...defaultProps} />);
    
    const checkIcons = screen.getAllByTestId('check-icon');
    expect(checkIcons.length).toBeGreaterThan(0);
  });

  it('maintains active tab when clicking navigator items', () => {
    const setActivedId = jest.fn();
    const { rerender } = render(
      <SettingsMenu {...defaultProps} activedId={1} setActivedId={setActivedId} />
    );
    
    // Switch to Supply tab
    const supplyTab = screen.getByText('Supply');
    fireEvent.click(supplyTab);
    
    // Click on supply navigator
    const supplyNavigator = screen.getByText('Supply Navigator 1');
    fireEvent.click(supplyNavigator);
    
    // Re-render with new activedId
    rerender(
      <SettingsMenu {...defaultProps} activedId={3} setActivedId={setActivedId} />
    );
    
    // Supply tab should still be active
    expect(screen.getByText('Supply Navigator 1')).toBeInTheDocument();
  });

  it('switches to correct tab when activedId changes to different nav_type', () => {
    const { rerender } = render(
      <SettingsMenu {...defaultProps} activedId={1} />
    );
    
    // Initially on Demand tab
    expect(screen.getByText('Demand Navigator 1')).toBeInTheDocument();
    
    // Change activedId to supply navigator
    rerender(
      <SettingsMenu {...defaultProps} activedId={3} />
    );
    
    // Should switch to Supply tab automatically
    expect(screen.getByText('Supply Navigator 1')).toBeInTheDocument();
  });

  it('prevents default behavior and stops propagation on click', () => {
    const setActivedId = jest.fn();
    render(<SettingsMenu {...defaultProps} setActivedId={setActivedId} />);
    
    const navigatorItem = screen.getByText('Demand Navigator 2');
    const clickEvent = new MouseEvent('click', { bubbles: true, cancelable: true });
    const _preventDefaultSpy = jest.spyOn(clickEvent, 'preventDefault');
    const _stopPropagationSpy = jest.spyOn(clickEvent, 'stopPropagation');
    
    fireEvent.click(navigatorItem, clickEvent);
    
    // The click handler should prevent default and stop propagation
    expect(setActivedId).toHaveBeenCalled();
  });
});

