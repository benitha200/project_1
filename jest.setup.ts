// Mock window.matchMedia for Ant Design components
Object.defineProperty(window, 'matchMedia', {
  writable: true,
  value: jest.fn().mockImplementation(query => ({
    matches: false,
    media: query,
    onchange: null,
    addListener: jest.fn(), // deprecated
    removeListener: jest.fn(), // deprecated
    addEventListener: jest.fn(),
    removeEventListener: jest.fn(),
    dispatchEvent: jest.fn(),
  })),
});

// Extend expect with testing library matchers
import '@testing-library/jest-dom';

// Only set up MSW if it's available
try {
    const { server } = require('./mocks/server')
    
    beforeAll(() => {
        server.listen()
    })

    afterEach(() => {
        server.resetHandlers()
    })

    afterAll(() => {
        server.close()
    })
} catch (error) {
    // MSW server file not found - this is expected if mocks/server.ts was removed
    // Suppress the error message since tests can run without MSW
    // Mock the server to prevent errors
    global.server = {
        listen: jest.fn(),
        resetHandlers: jest.fn(),
        close: jest.fn(),
    }
}