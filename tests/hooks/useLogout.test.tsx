import React from 'react';
import { waitFor, act } from '@testing-library/react';
import { RecoilRoot } from 'recoil';
import { useRouter } from 'next/router';
import useLogout from 'lib/Hooks/useLogout';
import { AuthState } from 'lib/bloc/atoms';
import { renderWithProviders } from '../utils/test-utils';

jest.mock('next/router', () => ({
  useRouter: jest.fn(),
}));

jest.mock('lib/utils/helpers/Storage', () => ({
  __esModule: true,
  default: {
    getRefreshToken: jest.fn(() => 'mock-refresh-token'),
    clear: jest.fn(),
    setGranularity: jest.fn(),
    getGranularity: jest.fn(() => 'd'),
    getGranularityMode: jest.fn(() => 'Auto'),
  },
}));

jest.mock('lib/Services', () => ({
  __esModule: true,
  default: {
    post: jest.fn(),
  },
}));

const TestComponent = () => {
  const logout = useLogout();
  React.useEffect(() => {
    // Expose logout function for testing
    (window as any).testLogout = logout;
  }, [logout]);
  return null;
};

describe('useLogout', () => {
  const mockRouter = {
    replace: jest.fn(),
    push: jest.fn(),
    pathname: '/',
    query: {},
    asPath: '/',
  };

  beforeEach(() => {
    jest.clearAllMocks();
    (useRouter as jest.Mock).mockReturnValue(mockRouter);
    (window as any).testLogout = null;
  });

  it('should call logout API and clear storage', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    Api.post.mockResolvedValue({ data: { success: true } });
    Storage.clear.mockReturnValue(undefined);

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AuthState, {
            isAuthenticated: true,
            user: { id: 1 },
            loading: false,
          });
        }}
      >
        <TestComponent />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect((window as any).testLogout).toBeTruthy();
    });

    const logout = (window as any).testLogout;
    await act(async () => {
      await logout();
    });

    await waitFor(() => {
      expect(Api.post).toHaveBeenCalledWith(
        expect.any(String),
        expect.objectContaining({
          refresh_token: 'mock-refresh-token',
        })
      );
      expect(Storage.clear).toHaveBeenCalled();
      expect(mockRouter.replace).toHaveBeenCalledWith('/login');
    });
  });

  it('should handle API errors gracefully', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    Api.post.mockRejectedValue(new Error('API Error'));
    Storage.clear.mockReturnValue(undefined);

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AuthState, {
            isAuthenticated: true,
            user: { id: 1 },
            loading: false,
          });
        }}
      >
        <TestComponent />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect((window as any).testLogout).toBeTruthy();
    });

    const logout = (window as any).testLogout;
    await act(async () => {
      await logout();
    });

    // Should still clear storage and redirect even if API fails
    await waitFor(() => {
      expect(Storage.clear).toHaveBeenCalled();
      expect(mockRouter.replace).toHaveBeenCalledWith('/login');
    });
  });

  it('should handle storage clear errors', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    Api.post.mockResolvedValue({ data: { success: true } });
    Storage.clear.mockImplementation(() => {
      throw new Error('Storage clear failed');
    });

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AuthState, {
            isAuthenticated: true,
            user: { id: 1 },
            loading: false,
          });
        }}
      >
        <TestComponent />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect((window as any).testLogout).toBeTruthy();
    });

    const logout = (window as any).testLogout;
    const result = await act(async () => {
      return await logout();
    });

    // Should return error status if storage clear failed
    expect(result).toEqual({
      success: false,
      error: 'Storage clear failed',
    });
  });

  it('should return success when logout completes successfully', async () => {
    const Api = require('lib/Services').default;
    const Storage = require('lib/utils/helpers/Storage').default;

    Api.post.mockResolvedValue({ data: { success: true } });
    Storage.clear.mockReturnValue(undefined);

    renderWithProviders(
      <RecoilRoot
        initializeState={({ set }) => {
          set(AuthState, {
            isAuthenticated: true,
            user: { id: 1 },
            loading: false,
          });
        }}
      >
        <TestComponent />
      </RecoilRoot>
    );

    await waitFor(() => {
      expect((window as any).testLogout).toBeTruthy();
    });

    const logout = (window as any).testLogout;
    const result = await act(async () => {
      return await logout();
    });

    expect(result).toEqual({ success: true });
  });
});

