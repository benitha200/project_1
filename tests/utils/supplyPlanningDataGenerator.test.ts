import { generateMockSupplyPlanningData } from 'lib/utils/helpers/supplyPlanningDataGenerator';

describe('supplyPlanningDataGenerator', () => {
  describe('generateMockSupplyPlanningData', () => {
    it('returns an object with demand, receipts, inventory, parameters, and initialInventory', () => {
      const data = generateMockSupplyPlanningData();
      expect(data).toHaveProperty('demand');
      expect(data).toHaveProperty('receipts');
      expect(data).toHaveProperty('inventory');
      expect(data).toHaveProperty('parameters');
      expect(data).toHaveProperty('initialInventory');
    });

    it('demand section has forecast, salesOrders, and totalDemand rows', () => {
      const data = generateMockSupplyPlanningData();
      expect(data.demand).toHaveProperty('forecast');
      expect(data.demand).toHaveProperty('salesOrders');
      expect(data.demand).toHaveProperty('totalDemand');
      expect(data.demand.forecast).toMatchObject({ key: 'forecast', row_title: 'Forecast' });
      expect(data.demand.salesOrders).toMatchObject({ key: 'salesOrders', row_title: 'Sales orders' });
      expect(data.demand.totalDemand).toMatchObject({ key: 'totalDemand', row_title: 'Total demand' });
    });

    it('receipts section has plannedReceipts, confirmedReceipts, and totalReceipts', () => {
      const data = generateMockSupplyPlanningData();
      expect(data.receipts).toHaveProperty('plannedReceipts');
      expect(data.receipts).toHaveProperty('confirmedReceipts');
      expect(data.receipts).toHaveProperty('totalReceipts');
      expect(data.receipts.plannedReceipts.editable).toBe(true);
    });

    it('inventory section has projectedInventory and daysCoverage', () => {
      const data = generateMockSupplyPlanningData();
      expect(data.inventory).toHaveProperty('projectedInventory');
      expect(data.inventory).toHaveProperty('daysCoverage');
      expect(data.inventory.projectedInventory.initial).toBe(30);
    });

    it('parameters include moq, rounding, planning_strategy, planningTimeFence, alerts', () => {
      const data = generateMockSupplyPlanningData();
      const p = data.parameters;
      expect(p.moq).toBe(50);
      expect(p.rounding).toBe(5);
      expect(p.lot_size_policy).toBe('Lot-for-lot');
      expect(p.planning_strategy).toBe('Make to stock');
      expect(p.planningTimeFence).toBe(3);
      expect(p.alerts).toEqual({ critical: 4, low: 8, good: 12 });
    });

    it('initialInventory is 30', () => {
      const data = generateMockSupplyPlanningData();
      expect(data.initialInventory).toBe(30);
    });

    it('demand rows have d1..d9 numeric columns', () => {
      const data = generateMockSupplyPlanningData();
      expect(data.demand.forecast.d1).toBe(24);
      expect(data.demand.forecast.d2).toBe(150);
      expect(typeof data.demand.forecast.d9).toBe('number');
    });

    it('returns new object each call (no shared reference)', () => {
      const a = generateMockSupplyPlanningData();
      const b = generateMockSupplyPlanningData();
      expect(a).not.toBe(b);
      expect(a.demand).not.toBe(b.demand);
    });
  });
});
