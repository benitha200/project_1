import React from 'react';
import { render, screen } from '@testing-library/react';
import Model from '../../../../src/components/pages/demand/Model';

// Required for components compiled with classic JSX runtime in tests
(global as any).React = React;

jest.mock('recoil', () => {
  const actual = jest.requireActual('recoil');
  return {
    ...actual,
    useRecoilState: jest.fn(),
  };
});

jest.mock('components/RestrictedTo', () => {
  return function MockRestrictedTo({ children }: { children: React.ReactNode }) {
    return <>{children}</>;
  };
});

jest.mock('components/drawables/DropdownArrow', () => {
  return function MockDropdownArrow() {
    return <span data-testid="dropdown-arrow">v</span>;
  };
});

jest.mock('antd', () => {
  const React = require('react');
  const Select = ({ children, value }: any) => (
    <div data-testid="select" data-value={value}>
      {children}
    </div>
  );
  Select.Option = ({ children, value }: any) => (
    <div data-testid={`option-${String(value)}`}>{children}</div>
  );

  return {
    Progress: () => <div data-testid="progress" />,
    Select,
  };
});

const recoil = jest.requireMock('recoil') as {
  useRecoilState: jest.Mock;
};

describe('Demand Model dropdown', () => {
  it('highlights best_model option with BEST badge', () => {
    recoil.useRecoilState.mockReturnValue([
      {
        performance: 'Machine',
        data: {
          model: { name: 'CrostonSBA', accuracy: 99.8, RMSE: 21, description: 'Croston-SBA' },
          best_model: 'CrostonSBA',
          models: [
            { name: 'ARIMA', description: 'Auto Regressive Integrated Moving Average' },
            { name: 'CrostonSBA', description: 'Croston-SBA (Syntetos and Boylan Approximation)' },
          ],
          consensus: { salesConsensus: [], plannerConsensus: [] },
        },
      },
      jest.fn(),
    ]);

    render(<Model onPredictionChange={jest.fn()} />);

    expect(screen.getByText('BEST')).toBeInTheDocument();
    expect(
      screen.getByText(/Croston-SBA \(Syntetos and Boylan Approximation\)\(CrostonSBA\)/)
    ).toBeInTheDocument();
  });
});

