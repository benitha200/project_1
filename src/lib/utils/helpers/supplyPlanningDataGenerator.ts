import { ISupplyPlanningData, ISupplyPlanningRow } from 'lib/typings';

export const generateMockSupplyPlanningData = (): ISupplyPlanningData => {
  // Demand section
  const forecast: ISupplyPlanningRow = {
    key: 'forecast',
    row_title: 'Forecast',
    initial: 0,
    d1: 24,
    d2: 150,
    d3: 92,
    d4: 14,
    d5: 41,
    d6: 40,
    d7: 66,
    d8: 59,
    d9: 41,
  };

  const salesOrders: ISupplyPlanningRow = {
    key: 'salesOrders',
    row_title: 'Sales orders',
    initial: 0,
    d1: 7,
    d2: 50,
    d3: 150,
    d4: 20,
    d5: 20,
    d6: 5,
    d7: 0,
    d8: 0,
    d9: 1,
  };

  // Receipts section
  const plannedReceipts: ISupplyPlanningRow = {
    key: 'plannedReceipts',
    row_title: 'Planned Receipts',
    initial: 0,
    d1: 160,
    d2: 120,
    d3: 190,
    d4: 50,
    d5: 0,
    d6: 100,
    d7: 0,
    d8: 0,
    d9: 0,
    editable: true,
  };

  const confirmedReceipts: ISupplyPlanningRow = {
    key: 'confirmedReceipts',
    row_title: 'Confirmed receipts (orders)',
    initial: 0,
    d1: 50,
    d2: 0,
    d3: 0,
    d4: 0,
    d5: 0,
    d6: 0,
    d7: 0,
    d8: 0,
    d9: 0,
  };

  // Planning parameters
  const parameters = {
    moq: 50,
    rounding: 5,
    lot_size_procedure: 'Lot-for-lot',
    // Legacy alias for backward compatibility with older consumers/tests
    lot_size_policy: 'Lot-for-lot',
    planning_strategy: 'Make to stock' as const,
    lot_size_period: {},
    forecast_consumption_direction: 'both' as const,
    forecast_consumption_logic: { w: 2 },
    fixed_safety_stock: null,
    safety_stock_coverage: {},
    safety_time: {},
    lead_time: {},
    planning_heuristic: 'Baseline',
    alerts: {
      critical: 4,
      low: 8,
      good: 12,
    },
    // Legacy/computed fields for backward compatibility
    lotsize: '2W',
    planningTimeFence: 3,
  };

  return {
    demand: {
      forecast,
      salesOrders,
      totalDemand: {
        key: 'totalDemand',
        row_title: 'Total demand',
        initial: 0,
        d1: 0,
        d2: 0,
        d3: 0,
        d4: 0,
        d5: 0,
        d6: 0,
        d7: 0,
        d8: 0,
        d9: 0,
      },
    },
    receipts: {
      plannedReceipts,
      confirmedReceipts,
      totalReceipts: {
        key: 'totalReceipts',
        row_title: 'Total Receipts',
        initial: 0,
        d1: 0,
        d2: 0,
        d3: 0,
        d4: 0,
        d5: 0,
        d6: 0,
        d7: 0,
        d8: 0,
        d9: 0,
      },
    },
    inventory: {
      projectedInventory: {
        key: 'projectedInventory',
        row_title: 'Projected Inventory',
        initial: 30,
        d1: 0,
        d2: 0,
        d3: 0,
        d4: 0,
        d5: 0,
        d6: 0,
        d7: 0,
        d8: 0,
        d9: 0,
      },
      daysCoverage: {
        key: 'daysCoverage',
        row_title: 'Days Coverage',
        initial: 0,
        d1: 0,
        d2: 0,
        d3: 0,
        d4: 0,
        d5: 0,
        d6: 0,
        d7: 0,
        d8: 0,
        d9: 0,
      },
    },
    parameters,
    initialInventory: 30,
  };
};
