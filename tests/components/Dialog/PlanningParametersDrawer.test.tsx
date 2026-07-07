import React from 'react';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import PlanningParametersDrawer from 'components/Dialog/PlanningParametersDrawer';

const baseParameters: any = {
  moq: 100,
  rounding: 1,
  fixed_lot_size: 50,
  planning_strategy: 'Make to stock',
  lot_size_procedure: 'Fixed lot',
  lot_size_period: {},
  forecast_consumption_direction: 'both',
  forecast_consumption_logic: {},
  fixed_safety_stock: null,
  safety_stock_coverage: {},
  safety_time: {},
  lead_time: {},
  inventory_coverage_traffic_lights: { critical: null, low: null, good: null },
  min_stock: null,
  max_stock: null,
};

describe('PlanningParametersDrawer', () => {
  it('shows Fixed lot size immediately when procedure is Fixed lot', async () => {
    render(
      <PlanningParametersDrawer
        parameters={baseParameters}
        onSave={jest.fn().mockResolvedValue(true)}
        open
        onOpenChange={jest.fn()}
      />,
    );

    await waitFor(() => {
      expect(screen.getByText('Fixed lot size')).toBeInTheDocument();
    });
  });

  it('requires Fixed lot size when Fixed lot is selected', async () => {
    const onSave = jest.fn().mockResolvedValue(true);
    render(
      <PlanningParametersDrawer
        parameters={baseParameters}
        onSave={onSave}
        open
        onOpenChange={jest.fn()}
      />,
    );

    const fixedLotSizeInput = await screen.findByPlaceholderText('Enter fixed lot size');
    fireEvent.change(fixedLotSizeInput, { target: { value: '' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save' }));

    await waitFor(() => {
      expect(onSave).not.toHaveBeenCalled();
    });
  });
});

