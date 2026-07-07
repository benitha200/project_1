import type { Config } from 'jest'

const config: Config = {
  rootDir: __dirname,
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  testMatch: [
    '<rootDir>/tests/**/*.test.{ts,tsx,js,jsx}',
    '<rootDir>/tests/**/*.spec.{ts,tsx,js,jsx}'
  ],
  transform: {
    '^.+\\.(t|j)sx?$': '@swc/jest',
  },
  // Allow transpiling ESM packages (msw, antd, @ant-design, rc-*, @babel/runtime) for Jest
  transformIgnorePatterns: [
    'node_modules/(?!(msw|antd|@ant-design|rc-[^/]+|@babel/runtime)/)'
  ],
  moduleNameMapper: {
    '^lib/(.*)$': '<rootDir>/src/lib/$1',
    '^components/(.*)$': '<rootDir>/src/components/$1',
    '^@jest/test-sequencer$': '<rootDir>/tests/__mocks__/@jest/test-sequencer.js',
  },
  testEnvironment: 'jsdom',

  // Enable coverage for hooks and utils/* files
  collectCoverage: true,
  collectCoverageFrom: [
    '<rootDir>/src/lib/utils/configs/**/*.{ts,tsx}',
    '<rootDir>/src/lib/utils/helpers/**/*.{ts,tsx}',
    '<rootDir>/src/lib/utils/WeekDataConverter.{ts,tsx}',
    '<rootDir>/src/lib/Hooks/**/*.{ts,tsx}',
  ],
  coverageDirectory: '<rootDir>/coverage',
  coverageReporters: ['text', 'lcov'],
}

// Skip tests if SKIP_TESTS environment variable is set
if (process.env.SKIP_TESTS === 'true') {
  config.testPathIgnorePatterns = ['<rootDir>'];
}

export default config