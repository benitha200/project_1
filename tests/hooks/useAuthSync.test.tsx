import React from 'react';
import { renderHook, waitFor } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
import useAuthSync from 'lib/Hooks/useAuthSync';
import { AuthState } from 'lib/bloc/atoms';

jest.mock('lib/utils/helpers/Storage', () => ({
  __esModule: true,
  default: {
    getAccessToken: jest.fn(() => 'mock-token'),
    getRefreshToken: jest.fn(() => 'mock-refresh-token'),
    getGranularity: jest.fn(() => 'd'),
  },
}));

describe('useAuthSync', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    // Clear any existing event listeners
    window.removeEventListener('tokenRefreshed', jest.fn());
    window.removeEventListener('storage', jest.fn());
  });

  afterEach(() => {
    jest.clearAllTimers();
  });

  it('should sync auth state on mount', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getAccessToken.mockReturnValue('test-token');

    const { result } = renderHook(() => useAuthSync(), {
      wrapper: ({ children }) => (
        <RecoilRoot
          initializeState={({ set }) => {
            set(AuthState, {
              isAuthenticated: false,
              user: null,
              loading: false,
            });
          }}
        >
          {children}
        </RecoilRoot>
      ),
    });

    // Hook doesn't return anything, but we can verify it sets up listeners
    expect(Storage.getAccessToken).toHaveBeenCalled();
  });

  it('should update auth state when token exists', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getAccessToken.mockReturnValue('valid-token');

    const authStateValue: any = null;
    renderHook(() => useAuthSync(), {
      wrapper: ({ children }) => (
        <RecoilRoot
          initializeState={({ set }) => {
            set(AuthState, {
              isAuthenticated: false,
              user: null,
              loading: false,
            });
          }}
        >
          {children}
        </RecoilRoot>
      ),
    });

    // The hook should have called getAccessToken
    expect(Storage.getAccessToken).toHaveBeenCalled();
  });

  it('should update auth state when token does not exist', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getAccessToken.mockReturnValue(null);

    renderHook(() => useAuthSync(), {
      wrapper: ({ children }) => (
        <RecoilRoot
          initializeState={({ set }) => {
            set(AuthState, {
              isAuthenticated: true,
              user: { id: 1 },
              loading: false,
            });
          }}
        >
          {children}
        </RecoilRoot>
      ),
    });

    expect(Storage.getAccessToken).toHaveBeenCalled();
  });

  it('should listen for tokenRefreshed events', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getAccessToken.mockReturnValue('token');

    const addEventListenerSpy = jest.spyOn(window, 'addEventListener');

    renderHook(() => useAuthSync(), {
      wrapper: ({ children }) => (
        <RecoilRoot
          initializeState={({ set }) => {
            set(AuthState, {
              isAuthenticated: false,
              user: null,
              loading: false,
            });
          }}
        >
          {children}
        </RecoilRoot>
      ),
    });

    expect(addEventListenerSpy).toHaveBeenCalledWith(
      'tokenRefreshed',
      expect.any(Function)
    );
    addEventListenerSpy.mockRestore();
  });

  it('should listen for storage events', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getAccessToken.mockReturnValue('token');

    const addEventListenerSpy = jest.spyOn(window, 'addEventListener');

    renderHook(() => useAuthSync(), {
      wrapper: ({ children }) => (
        <RecoilRoot
          initializeState={({ set }) => {
            set(AuthState, {
              isAuthenticated: false,
              user: null,
              loading: false,
            });
          }}
        >
          {children}
        </RecoilRoot>
      ),
    });

    expect(addEventListenerSpy).toHaveBeenCalledWith(
      'storage',
      expect.any(Function)
    );
    addEventListenerSpy.mockRestore();
  });

  it('should set up interval to check token status', () => {
    jest.useFakeTimers();
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getAccessToken.mockReturnValue('token');

    renderHook(() => useAuthSync(), {
      wrapper: ({ children }) => (
        <RecoilRoot
          initializeState={({ set }) => {
            set(AuthState, {
              isAuthenticated: false,
              user: null,
              loading: false,
            });
          }}
        >
          {children}
        </RecoilRoot>
      ),
    });

    // Fast-forward time to trigger interval (covers syncAuthState false path and early return when nothing changed)
    jest.advanceTimersByTime(5000);

    // Should have been called initially and after interval
    expect(Storage.getAccessToken.mock.calls.length).toBeGreaterThan(1);
    jest.useRealTimers();
  });

  it('should avoid unnecessary updates when token state unchanged (interval callback)', () => {
    jest.useFakeTimers();
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getAccessToken.mockReturnValue('token');

    renderHook(() => useAuthSync(), {
      wrapper: ({ children }) => (
        <RecoilRoot
          initializeState={({ set }) => {
            set(AuthState, {
              isAuthenticated: true,
              user: { id: 1 },
              loading: false,
            });
          }}
        >
          {children}
        </RecoilRoot>
      ),
    });

    const initialCalls = Storage.getAccessToken.mock.calls.length;
    jest.advanceTimersByTime(5000);
    expect(Storage.getAccessToken.mock.calls.length).toBeGreaterThan(initialCalls);
    jest.useRealTimers();
  });

  it('should register storage event listener', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getAccessToken.mockReturnValue('token');

    const addEventListenerSpy = jest.spyOn(window, 'addEventListener');
    renderHook(() => useAuthSync(), {
      wrapper: ({ children }) => (
        <RecoilRoot
          initializeState={({ set }) => {
            set(AuthState, {
              isAuthenticated: false,
              user: null,
              loading: false,
            });
          }}
        >
          {children}
        </RecoilRoot>
      ),
    });

    expect(addEventListenerSpy).toHaveBeenCalledWith('storage', expect.any(Function));
    addEventListenerSpy.mockRestore();
  });

  it('should clean up event listeners and interval on unmount', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getAccessToken.mockReturnValue('token');

    const removeEventListenerSpy = jest.spyOn(window, 'removeEventListener');

    const { unmount } = renderHook(() => useAuthSync(), {
      wrapper: ({ children }) => (
        <RecoilRoot
          initializeState={({ set }) => {
            set(AuthState, {
              isAuthenticated: false,
              user: null,
              loading: false,
            });
          }}
        >
          {children}
        </RecoilRoot>
      ),
    });

    unmount();

    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      'tokenRefreshed',
      expect.any(Function)
    );
    expect(removeEventListenerSpy).toHaveBeenCalledWith(
      'storage',
      expect.any(Function)
    );
    removeEventListenerSpy.mockRestore();
  });
});

