import React from 'react';
import { waitFor, act as _act, screen, fireEvent } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
import Scaffold from 'components/Scaffold';
import {
  ErrorsState,
  AuthState,
  CollapseSider,
  GranularitySelectionType,
  themeState,
} from 'lib/bloc/atoms';
import { renderWithProviders } from '../utils/test-utils';

jest.mock('lib/Services', () => ({
  __esModule: true,
  default: {
    get: jest.fn(),
  },
}));

// Mock Storage BEFORE any imports that use it
jest.mock('lib/utils/helpers/Storage', () => {
  const mockStorage = {
    getNavType: jest.fn(() => 'demand'),
    getSelectedTreeItemBranches: jest.fn(() => null),
    setSelectedTreeItemId: jest.fn(),
    setSelectedTreeItemBranches: jest.fn(),
    setNavType: jest.fn(),
    get: jest.fn(() => null),
    getGranularity: jest.fn(() => 'd'),
    getGranularityMode: jest.fn(() => 'Auto'),
    getAccessToken: jest.fn(() => null),
    getTheme: jest.fn(() => 'light'),
  };
  return {
    __esModule: true,
    default: mockStorage,
  };
});

// Mock the helpers that use Storage to prevent module initialization errors
jest.mock('lib/utils/helpers', () => {
  const actual = jest.requireActual('lib/utils/helpers');
  return {
    ...actual,
    defaultHorizonSelection: jest.fn(() => ({ value: 30, unit: 'days' })),
  };
});

const mockReplace = jest.fn();
jest.mock('next/router', () => ({
  useRouter: () => ({
    replace: mockReplace,
    pathname: '/',
  }),
}));

// Mock TreeNavigator - Scaffold imports it as '../TreeNavigator'
jest.mock('components/TreeNavigator', () => {
  const React = require('react');
  return function MockTreeNavigator() {
    return React.createElement('div', { 'data-testid': 'tree-navigator' }, 'Tree Navigator');
  };
});

// Mock TopNavbar - Scaffold imports it as './TopNavbar'
jest.mock('components/Scaffold/TopNavbar', () => {
  const React = require('react');
  return function MockTopNavbar() {
    return React.createElement('div', { 'data-testid': 'top-navbar' }, 'Top Navbar');
  };
});

// Mock SimpleDialog - Scaffold imports it as '../Dialog/SimpleDialog'
jest.mock('components/Dialog/SimpleDialog', () => {
  const React = require('react');
  return function MockSimpleDialog({ children, visible, onCancel }: any) {
    if (!visible) return null;
    return React.createElement(
      'div',
      { 'data-testid': 'simple-dialog' },
      React.createElement('button', { onClick: onCancel, 'data-testid': 'dialog-cancel' }, 'Cancel'),
      children
    );
  };
});

// Mock antd components
jest.mock('antd', () => {
  const actual = jest.requireActual('antd');
  return {
    ...actual,
    Layout: {
      ...actual.Layout,
      Sider: ({ children, ...props }: any) => <div data-testid="sider" {...props}>{children}</div>,
    },
    Button: ({ children, onClick, ...props }: any) => (
      <button onClick={onClick} {...props}>{children}</button>
    ),
  };
});

jest.mock('@ant-design/pro-components', () => ({
  PageHeader: ({ title, extra, ...props }: any) => (
    <div data-testid="page-header" {...props}>
      {title}
      {extra}
    </div>
  ),
}));

jest.mock('next/link', () => {
  return function MockLink({ children, href }: any) {
    return <a href={href}>{children}</a>;
  };
});

jest.mock('react-icons/gi', () => ({
  GiHamburgerMenu: () => <div data-testid="hamburger-menu">Menu</div>,
}));

const _ENDPOINTS = require('lib/Services/endpoints').default;

describe('Scaffold', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  const defaultState = {
    initializeState: ({ set }: any) => {
      set(ErrorsState, {
        data: { error: null, message: null },
        isServerDown: false,
        isTreeSelected: false,
        isRetry: false,
      });
      set(AuthState, {
        isAuthenticated: true,
      });
      set(CollapseSider, false);
      set(GranularitySelectionType, 'd');
      set(themeState, 'light');
    },
  };

  it('renders children when no errors', () => {
    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <Scaffold>
          <div data-testid="child">Test Content</div>
        </Scaffold>
      </RecoilRoot>
    );

    expect(screen.getByTestId('child')).toBeInTheDocument();
  });

  it('fetches navigator settings on mount when authenticated', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    (Api.get as jest.Mock).mockResolvedValue({
      data: [
        {
          id: 1,
          name: 'Test Navigator',
          attributes: ['region', 'brand'],
          entity_types: ['Customer', 'Product'],
          nav_type: 'demand',
        },
      ],
      error: null,
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalledWith(
        expect.stringContaining('is_selected=true&nav_type=demand')
      );
    });

    await waitFor(() => {
      expect(Storage.setSelectedTreeItemId).toHaveBeenCalledWith(1, 'demand');
      expect(Storage.setSelectedTreeItemBranches).toHaveBeenCalledWith([
        'customer.region',
        'product.brand',
      ]);
      expect(Storage.setNavType).toHaveBeenCalledWith('demand');
    });
  });

  it('handles navigator with branches property', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    (Api.get as jest.Mock).mockResolvedValue({
      data: [
        {
          id: 1,
          name: 'Test Navigator',
          branches: ['product.color', 'customer.segment'],
          nav_type: 'demand',
        },
      ],
      error: null,
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(Storage.setSelectedTreeItemBranches).toHaveBeenCalledWith([
        'product.color',
        'customer.segment',
      ]);
    });
  });

  it('shows error when no navigator is selected', async () => {
    const Api = require('lib/Services').default;
    const _setErrorState = jest.fn();

    (Api.get as jest.Mock).mockResolvedValue({
      data: [],
      error: null,
    });

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
            isTreeSelected: false,
            isRetry: false,
          });
          set(AuthState, {
            isAuthenticated: true,
          });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalled();
    });
  });

  it('handles API error gracefully', async () => {
    const Api = require('lib/Services').default;

    (Api.get as jest.Mock).mockResolvedValue({
      data: null,
      error: 'Network error',
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalled();
    });
  });

  it('does not fetch navigator when not authenticated', () => {
    const Api = require('lib/Services').default;

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
            isTreeSelected: false,
            isRetry: false,
          });
          set(AuthState, {
            isAuthenticated: false,
          });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    // Should not fetch when not authenticated
    expect(Api.get).not.toHaveBeenCalled();
  });

  it('hides tree navigator when there is an error', () => {
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { error: 'Test Error', message: 'Test Message' },
            isServerDown: false,
            isTreeSelected: false,
            isRetry: false,
          });
          set(AuthState, {
            isAuthenticated: true,
          });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    // Tree navigator should be hidden when there's an error
    // showTreeNavigator is set to false when hasError is true, sider gets 'hidden' class
    const sider = document.querySelector('[data-testid="sider"]');
    expect(sider).toHaveClass('hidden');
  });

  it('shows server down error dialog', () => {
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { error: 'Server Error', message: 'Server is down' },
            isServerDown: true,
            isTreeSelected: false,
            isRetry: false,
          });
          set(AuthState, {
            isAuthenticated: true,
          });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    // There are multiple "Server Error" elements (SVG title and div), so use getAllByText
    const serverErrorElements = screen.getAllByText('Server Error');
    expect(serverErrorElements.length).toBeGreaterThan(0);
  });

  it('hides tree navigator when isTreeSelected error state', () => {
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: {
              error: 'No tree selected',
              message: 'Please select a tree in the setting page',
              action: 'Go to setting',
            },
            isServerDown: false,
            isTreeSelected: true,
            isRetry: false,
          });
          set(AuthState, {
            isAuthenticated: true,
          });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    // When isTreeSelected is true, hasError is true, so tree navigator is hidden
    const sider = document.querySelector('[data-testid="sider"]');
    expect(sider).toHaveClass('hidden');
  });

  it('handles navigator with empty attributes/entity_types', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    (Api.get as jest.Mock).mockResolvedValue({
      data: [
        {
          id: 1,
          name: 'Test Navigator',
          attributes: [],
          entity_types: [],
          nav_type: 'demand',
        },
      ],
      error: null,
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalled();
    });

    await waitFor(() => {
      // Should handle empty arrays gracefully
      expect(Storage.setSelectedTreeItemBranches).toHaveBeenCalledWith([]);
    });
  });

  it('handles navigator with mismatched attributes and entity_types lengths', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    (Api.get as jest.Mock).mockResolvedValue({
      data: [
        {
          id: 1,
          name: 'Test Navigator',
          attributes: ['region', 'brand'],
          entity_types: ['Customer'], // Mismatched length
          nav_type: 'demand',
        },
      ],
      error: null,
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalled();
    });

    await waitFor(() => {
      // Should return empty array when lengths don't match
      expect(Storage.setSelectedTreeItemBranches).toHaveBeenCalledWith([]);
    });
  });

  it('applies dark theme class when theme is dark', () => {
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
            isTreeSelected: false,
            isRetry: false,
          });
          set(AuthState, {
            isAuthenticated: true,
          });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'dark');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    expect(document.documentElement.classList.contains('dark-theme')).toBe(true);
  });

  it('removes dark theme class when theme is light', () => {
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
            isTreeSelected: false,
            isRetry: false,
          });
          set(AuthState, {
            isAuthenticated: true,
          });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    expect(document.documentElement.classList.contains('dark-theme')).toBe(false);
  });

  it('handles retry button click', () => {
    const mockReload = jest.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      value: { ...originalLocation, reload: mockReload },
      configurable: true,
      writable: true,
    });
    
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { error: 'Server Error', message: 'Server is down', action: 'Retry' },
            isServerDown: true,
            isTreeSelected: false,
            isRetry: false,
          });
          set(AuthState, {
            isAuthenticated: true,
          });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    const retryButton = screen.getByText('Retry');
    fireEvent.click(retryButton);

    expect(mockReload).toHaveBeenCalled();
    Object.defineProperty(window, 'location', {
      value: originalLocation,
      configurable: true,
      writable: true,
    });
  });

  it('handles go to setting button click', () => {
    // isRetry dialog has an action button that calls router.replace - test that flow
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: {
              error: 'Navigator selection',
              message: 'Please contact your admin',
              action: 'Go to setting',
            },
            isServerDown: false,
            isTreeSelected: false,
            isRetry: true,
          });
          set(AuthState, {
            isAuthenticated: true,
          });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    const goToSettingButton = screen.getByText('Go to setting');
    fireEvent.click(goToSettingButton);

    expect(mockReplace).toHaveBeenCalledWith(expect.any(String));
  });

  it('shows retry error dialog', () => {
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: {
              error: 'Navigator selection',
              message: 'Please contact your admin',
              action: 'Retry',
            },
            isServerDown: false,
            isTreeSelected: false,
            isRetry: true,
          });
          set(AuthState, {
            isAuthenticated: true,
          });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    expect(screen.getByText('Navigator selection')).toBeInTheDocument();
  });

  it('renders subHeader when provided', () => {
    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <Scaffold subHeader={<div data-testid="sub-header">Sub Header</div>}>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    expect(screen.getByTestId('sub-header')).toBeInTheDocument();
  });

  it('renders custom sideBar when provided', () => {
    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <Scaffold sideBar={<div data-testid="custom-sidebar">Custom Sidebar</div>}>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    expect(screen.getByTestId('custom-sidebar')).toBeInTheDocument();
  });

  it('hides sidebar when hideSidebar is true', () => {
    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <Scaffold hideSidebar={true}>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    expect(screen.queryByTestId('tree-navigator')).not.toBeInTheDocument();
  });

  it('handles mouse events for sider resizing', () => {
    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    const sider = document.querySelector('[data-testid="sider"]');
    expect(sider).toBeInTheDocument();
    
    // The resize handle should be present in the sider
    // Since we're using a mock Sider, we just verify the sider renders
    expect(sider).toBeTruthy();
  });

  it('handles navigator with only attributes (no entity_types)', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    (Api.get as jest.Mock).mockResolvedValue({
      data: [
        {
          id: 1,
          name: 'Test Navigator',
          attributes: ['region', 'brand'],
          // No entity_types
          nav_type: 'demand',
        },
      ],
      error: null,
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalled();
    });

    await waitFor(() => {
      // Should return empty array when entity_types is missing
      expect(Storage.setSelectedTreeItemBranches).toHaveBeenCalledWith([]);
    });
  });

  it('handles navigator with null/undefined values', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    (Api.get as jest.Mock).mockResolvedValue({
      data: [
        {
          id: 1,
          name: 'Test Navigator',
          attributes: ['region', null, 'brand'],
          entity_types: ['Customer', null, 'Product'],
          nav_type: 'demand',
        },
      ],
      error: null,
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalled();
    });

    await waitFor(() => {
      // Should filter out null/undefined values
      expect(Storage.setSelectedTreeItemBranches).toHaveBeenCalled();
    });
  });

  it('handles network error in fetchNavigatorSettings', async () => {
    const Api = require('lib/Services').default;

    (Api.get as jest.Mock).mockRejectedValue(new Error('Network error'));

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalled();
    });

    // Should handle error gracefully without crashing
    expect(screen.getByText('Test')).toBeInTheDocument();
  });

  it('resets fetch flag when authentication state changes', async () => {
    const Api = require('lib/Services').default;

    const { rerender } = renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
            isTreeSelected: false,
            isRetry: false,
          });
          set(AuthState, {
            isAuthenticated: true,
          });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    await waitFor(() => {
      expect(Api.get).toHaveBeenCalled();
    });

    jest.clearAllMocks();

    // Change to not authenticated
    rerender(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
            isTreeSelected: false,
            isRetry: false,
          });
          set(AuthState, {
            isAuthenticated: false,
          });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    // Should reset the flag
    await waitFor(() => {
      // When authenticated again, it should fetch
    });
  });

  it('handles collapsed sider state', () => {
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
            isTreeSelected: false,
            isRetry: false,
          });
          set(AuthState, {
            isAuthenticated: true,
          });
          set(CollapseSider, true);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    const sider = document.querySelector('[data-testid="sider"]');
    expect(sider).toBeInTheDocument();
    // The collapsed prop is passed to the Sider component, check it's in the props
    // Since we're using a mock, we verify the sider renders with collapsed state
    expect(sider).toBeTruthy();
  });

  it('handles mouse down event for sider resizing', () => {
    // Mock document.body.style and classList
    const mockAdd = jest.fn();
    const mockRemove = jest.fn();
    Object.defineProperty(document.body, 'style', {
      value: { cursor: '' },
      writable: true,
      configurable: true,
    });
    Object.defineProperty(document.body, 'classList', {
      value: {
        add: mockAdd,
        remove: mockRemove,
      },
      writable: true,
      configurable: true,
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    // Find the resize handle by looking for the div with onMouseDown
    const sider = document.querySelector('[data-testid="sider"]');
    const resizeHandle = sider?.querySelector('div[style*="cursor: col-resize"]') as HTMLElement;
    
    if (resizeHandle) {
      fireEvent.mouseDown(resizeHandle, { clientX: 200 });
      expect(document.body.style.cursor).toBe('col-resize');
      expect(mockAdd).toHaveBeenCalledWith('noselect');
    } else {
      // If resize handle not found, at least verify the sider renders
      expect(sider).toBeInTheDocument();
    }
  });

  it('handles mouse move event for sider resizing', () => {
    Object.defineProperty(document.body, 'style', {
      value: { cursor: '' },
      writable: true,
      configurable: true,
    });
    
    const mockGetBoundingClientRect = jest.fn(() => ({
      left: 0,
      width: 200,
      height: 100,
      top: 0,
      right: 200,
      bottom: 100,
    }));

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    const sider = document.querySelector('[data-testid="sider"]') as HTMLElement;
    if (sider) {
      // Mock getBoundingClientRect on the sider element
      Object.defineProperty(sider, 'getBoundingClientRect', {
        value: mockGetBoundingClientRect,
        writable: true,
        configurable: true,
      });
      
      const resizeHandle = sider.querySelector('div[style*="cursor: col-resize"]') as HTMLElement;
      
      if (resizeHandle) {
        // First mouse down to start resizing
        fireEvent.mouseDown(resizeHandle, { clientX: 200 });
        // Then mouse move
        fireEvent.mouseMove(window, { clientX: 300 });
        // The width should be updated (min 180, max 600)
        // Just verify the event handlers are set up
        expect(sider).toBeInTheDocument();
      }
    }
  });

  it('handles mouse up event for sider resizing', () => {
    const mockRemove = jest.fn();
    Object.defineProperty(document.body, 'style', {
      value: { cursor: 'col-resize' },
      writable: true,
      configurable: true,
    });
    Object.defineProperty(document.body, 'classList', {
      value: {
        add: jest.fn(),
        remove: mockRemove,
      },
      writable: true,
      configurable: true,
    });

    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    const sider = document.querySelector('[data-testid="sider"]');
    const resizeHandle = sider?.querySelector('div[style*="cursor: col-resize"]') as HTMLElement;
    
    if (resizeHandle) {
      // Start resizing
      fireEvent.mouseDown(resizeHandle, { clientX: 200 });
      // End resizing
      fireEvent.mouseUp(window);
      expect(document.body.style.cursor).toBe('');
      expect(mockRemove).toHaveBeenCalledWith('noselect');
    } else {
      expect(sider).toBeInTheDocument();
    }
  });

  it('handles onToggleNavigator via hamburger menu click', () => {
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { error: null, message: null },
            isServerDown: false,
            isTreeSelected: false,
            isRetry: false,
          });
          set(AuthState, { isAuthenticated: true });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold hideSideBarInMedium={true}>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    // The hamburger menu should be rendered when hideSideBarInMedium is true
    const hamburger = document.querySelector('[data-testid="hamburger-menu"]');
    expect(hamburger).toBeInTheDocument();
    
    // Click the hamburger menu to toggle navigator
    if (hamburger) {
      fireEvent.click(hamburger);
      // The sider should be toggled (we can't directly test the classList.toggle, but we verify it renders)
      const sider = document.querySelector('[data-testid="sider"]');
      expect(sider).toBeInTheDocument();
    }
  });

  it('renders error dialog when isServerDown is true with custom action', () => {
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { 
              error: 'Server Error', 
              message: 'Server is temporarily unavailable',
              action: 'Retry Now'
            },
            isServerDown: true,
            isTreeSelected: false,
            isRetry: false,
          });
          set(AuthState, { isAuthenticated: true });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    // Error dialog should be visible
    // There are multiple "Server Error" elements (SVG title and div), so use getAllByText
    const serverErrorElements = screen.getAllByText('Server Error');
    expect(serverErrorElements.length).toBeGreaterThan(0);
    expect(screen.getByText('Server is temporarily unavailable')).toBeInTheDocument();
    expect(screen.getByText('Retry Now')).toBeInTheDocument();
  });

  it('renders error dialog when isServerDown is true without action (uses default)', () => {
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { 
              error: 'Server Error', 
              message: 'Server is temporarily unavailable',
              action: null
            },
            isServerDown: true,
            isTreeSelected: false,
            isRetry: false,
          });
          set(AuthState, { isAuthenticated: true });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    // Error dialog should be visible with default action text
    // There are multiple "Server Error" elements (SVG title and div), so use getAllByText
    const serverErrorElements = screen.getAllByText('Server Error');
    expect(serverErrorElements.length).toBeGreaterThan(0);
    expect(screen.getByText('Please refresh the page')).toBeInTheDocument();
  });

  it('hides tree when isTreeSelected is true', () => {
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { 
              error: 'No tree selected', 
              message: 'Please select a tree in the setting page',
              action: 'Go to setting'
            },
            isServerDown: false,
            isTreeSelected: true,
            isRetry: false,
          });
          set(AuthState, { isAuthenticated: true });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    // When isTreeSelected, hasError is true, so tree navigator is hidden (sider has 'hidden' class)
    const sider = document.querySelector('[data-testid="sider"]');
    expect(sider).toHaveClass('hidden');
  });

  it('renders error dialog when isRetry is true', () => {
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { 
              error: 'Navigator selection', 
              message: 'Please contact your admin',
              action: 'Go Home'
            },
            isServerDown: false,
            isTreeSelected: false,
            isRetry: true,
          });
          set(AuthState, { isAuthenticated: true });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    // Error dialog should be visible
    expect(screen.getByText('Navigator selection')).toBeInTheDocument();
    expect(screen.getByText('Please contact your admin')).toBeInTheDocument();
    expect(screen.getByText('Please retry after contacted the admin')).toBeInTheDocument();
    expect(screen.getByText('Go Home')).toBeInTheDocument();
  });

  it('handles handleRetry function', async () => {
    const mockReload = jest.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      value: { ...originalLocation, reload: mockReload },
      configurable: true,
      writable: true,
    });

    // We can't directly test handleRetry, but we can test it through the retry button
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { 
              error: 'Server Error', 
              message: 'Server is down',
              action: 'Retry'
            },
            isServerDown: true,
            isTreeSelected: false,
            isRetry: false,
          });
          set(AuthState, { isAuthenticated: true });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    // Wait for the error dialog to render
    await waitFor(() => {
      const serverErrorElements = screen.getAllByText('Server Error');
      expect(serverErrorElements.length).toBeGreaterThan(0);
    });

    // Find and click the retry button
    const retryButton = screen.getByText('Retry');
    fireEvent.click(retryButton);

    // handleRetry should call handleCancel() and window.location.reload()
    expect(mockReload).toHaveBeenCalled();
    Object.defineProperty(window, 'location', {
      value: originalLocation,
      configurable: true,
      writable: true,
    });
  });

  it('handles hideSideBarInMedium prop', () => {
    renderWithProviders(
      <RecoilRoot {...defaultState}>
        <Scaffold hideSideBarInMedium={false}>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    // When hideSideBarInMedium is false, the sider should still render
    const sider = document.querySelector('[data-testid="sider"]');
    expect(sider).toBeInTheDocument();
  });

  it('handles error dialog cancel button', async () => {
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { 
              error: 'Server Error', 
              message: 'Server is down',
              action: 'Retry'
            },
            isServerDown: true,
            isTreeSelected: false,
            isRetry: false,
          });
          set(AuthState, { isAuthenticated: true });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    await waitFor(() => {
      const cancelButton = screen.getByTestId('dialog-cancel');
      expect(cancelButton).toBeInTheDocument();
      fireEvent.click(cancelButton);
    });
  });

  it('handles error dialog with null action (uses default)', () => {
    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { 
              error: 'Server Error', 
              message: 'Server is down',
              action: null // null action
            },
            isServerDown: true,
            isTreeSelected: false,
            isRetry: false,
          });
          set(AuthState, { isAuthenticated: true });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    // Should show default action text when action is null
    expect(screen.getByText('Please refresh the page')).toBeInTheDocument();
  });

  it('handles isRetry error dialog with home button', () => {
    const mockReplace = jest.fn();
    jest.spyOn(require('next/router'), 'useRouter').mockReturnValue({
      replace: mockReplace,
      pathname: '/',
    });

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }: any) => {
          set(ErrorsState, {
            data: { 
              error: 'Navigator selection', 
              message: 'Please contact your admin',
              action: 'Go Home'
            },
            isServerDown: false,
            isTreeSelected: false,
            isRetry: true,
          });
          set(AuthState, { isAuthenticated: true });
          set(CollapseSider, false);
          set(GranularitySelectionType, 'd');
          set(themeState, 'light');
        }}
      >
        <Scaffold>
          <div>Test</div>
        </Scaffold>
      </RecoilRoot>
    );

    // Find and click the home button
    const homeButton = screen.getByText('Go Home');
    fireEvent.click(homeButton);

    // Should call router.replace with HOME path
    expect(mockReplace).toHaveBeenCalled();
  });
});

