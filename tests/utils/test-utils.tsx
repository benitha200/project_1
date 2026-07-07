import React, { ReactElement } from 'react';
import * as RTL from '@testing-library/react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { createQueryClient } from '../../src/lib/queryClient';

/**
 * Create a fresh QueryClient for each test to avoid cache leakage between tests.
 */
function createTestQueryClient() {
  return createQueryClient();
}

const AllProviders = ({ children, client }: { children: React.ReactNode; client?: QueryClient }) => {
  const queryClient = client ?? createTestQueryClient();
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

interface CustomRenderOptions extends Omit<RTL.RenderOptions, 'wrapper'> {
  client?: QueryClient;
}

/**
 * Render that wraps UI with QueryClientProvider. Use for components that use
 * useQuery, useMutation, or useQueryClient (e.g. Supply page, useSupply, Scaffold).
 */
function renderWithProviders(ui: ReactElement, options: CustomRenderOptions = {}) {
  const { client, ...renderOptions } = options;
  const wrapper = ({ children }: { children: React.ReactNode }) => (
    <AllProviders client={client}>{children}</AllProviders>
  );
  return RTL.render(ui, { wrapper, ...renderOptions });
}

// Re-export everything from RTL, with render overridden by our wrapper
export * from '@testing-library/react';
export { renderWithProviders };
