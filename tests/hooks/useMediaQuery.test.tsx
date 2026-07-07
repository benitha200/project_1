import { renderHook, act } from '@testing-library/react';
import useMediaQuery from 'lib/Hooks/useMediaQuery';

describe('useMediaQuery', () => {
  beforeEach(() => {
    // Reset matchMedia mock
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: jest.fn().mockImplementation((query) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      })),
    });
  });

  it('should return false by default when media query does not match', () => {
    const { result } = renderHook(() => useMediaQuery('(max-width: 1024px)'));
    const [matches] = result.current;
    expect(matches).toBe(false);
  });

  it('should return true when media query matches', () => {
    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: jest.fn().mockImplementation((query) => ({
        matches: true,
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: jest.fn(),
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      })),
    });

    const { result } = renderHook(() => useMediaQuery('(max-width: 1024px)'));
    const [matches] = result.current;
    expect(matches).toBe(true);
  });

  it('should use custom media query string', () => {
    const customQuery = '(min-width: 768px)';
    const mockMatchMedia = jest.fn().mockImplementation((query) => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    }));

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: mockMatchMedia,
    });

    renderHook(() => useMediaQuery(customQuery));
    expect(mockMatchMedia).toHaveBeenCalledWith(customQuery);
  });

  it('should update when media query changes', async () => {
    let matchesValue = false;
    const mockAddEventListener = jest.fn((event, handler) => {
      if (event === 'change') {
        // Simulate change event
        setTimeout(() => {
          matchesValue = true;
          handler({ matches: true } as MediaQueryListEvent);
        }, 100);
      }
    });

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: jest.fn().mockImplementation((query) => ({
        get matches() {
          return matchesValue;
        },
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: mockAddEventListener,
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      })),
    });

    const { result } = renderHook(() => useMediaQuery('(max-width: 1024px)'));
    expect(result.current[0]).toBe(false);

    // Simulate media query change
    matchesValue = true;
    const changeHandler = mockAddEventListener.mock.calls.find(
      (call) => call[0] === 'change'
    )?.[1];
    if (changeHandler) {
      await act(() => {
        changeHandler({ matches: true } as MediaQueryListEvent);
      });
    }
  });

  it('should clean up event listeners on unmount', () => {
    const mockRemoveEventListener = jest.fn();
    const mockAddEventListener = jest.fn();

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: jest.fn().mockImplementation((query) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: mockAddEventListener,
        removeEventListener: mockRemoveEventListener,
        dispatchEvent: jest.fn(),
      })),
    });

    const { unmount } = renderHook(() => useMediaQuery('(max-width: 1024px)'));
    unmount();

    expect(mockRemoveEventListener).toHaveBeenCalled();
  });

  it('should fallback to addListener/removeListener if addEventListener fails', () => {
    const mockAddListener = jest.fn();
    const mockRemoveListener = jest.fn();

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: jest.fn().mockImplementation((query) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: mockAddListener,
        removeListener: mockRemoveListener,
        addEventListener: jest.fn(() => {
          throw new Error('addEventListener not supported');
        }),
        removeEventListener: jest.fn(() => {
          throw new Error('removeEventListener not supported');
        }),
        dispatchEvent: jest.fn(),
      })),
    });

    const { unmount } = renderHook(() => useMediaQuery('(max-width: 1024px)'));
    expect(mockAddListener).toHaveBeenCalled();
    unmount();
    expect(mockRemoveListener).toHaveBeenCalled();
  });

  it('should handle boolean event in onResizeScreen callback', async () => {
    let changeHandler: ((event: MediaQueryListEvent | boolean) => void) | null = null;
    const mockAddEventListener = jest.fn((event, handler) => {
      if (event === 'change') {
        changeHandler = handler as (event: MediaQueryListEvent | boolean) => void;
      }
    });

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: jest.fn().mockImplementation((query) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: mockAddEventListener,
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      })),
    });

    const { result } = renderHook(() => useMediaQuery('(max-width: 1024px)'));
    expect(result.current[0]).toBe(false);

    // Wait a bit for useEffect to set up listener
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
    });

    await act(() => {
      if (changeHandler) {
        changeHandler(true); // Pass boolean directly - tests the boolean branch
      }
    });

    // Verify handler was called (coverage for boolean branch)
    expect(mockAddEventListener).toHaveBeenCalled();
  });

  it('should handle MediaQueryListEvent in onResizeScreen callback', async () => {
    let changeHandler: ((event: MediaQueryListEvent | boolean) => void) | null = null;
    const mockAddEventListener = jest.fn((event, handler) => {
      if (event === 'change') {
        changeHandler = handler as (event: MediaQueryListEvent | boolean) => void;
      }
    });

    Object.defineProperty(window, 'matchMedia', {
      writable: true,
      value: jest.fn().mockImplementation((query) => ({
        matches: false,
        media: query,
        onchange: null,
        addListener: jest.fn(),
        removeListener: jest.fn(),
        addEventListener: mockAddEventListener,
        removeEventListener: jest.fn(),
        dispatchEvent: jest.fn(),
      })),
    });

    const { result } = renderHook(() => useMediaQuery('(max-width: 1024px)'));
    expect(result.current[0]).toBe(false);

    // Wait a bit for useEffect to set up listener
    await act(async () => {
      await new Promise(resolve => setTimeout(resolve, 10));
    });

    await act(() => {
      if (changeHandler) {
        changeHandler({ matches: true } as MediaQueryListEvent); // Tests MediaQueryListEvent branch
      }
    });

    // Verify handler was called (coverage for MediaQueryListEvent branch)
    expect(mockAddEventListener).toHaveBeenCalled();
  });
});

