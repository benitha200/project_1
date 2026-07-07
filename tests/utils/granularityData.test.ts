import {
  getDataByGranularity,
  getGranularityData,
  getAdjustmentDataByGranularity,
  calculateHorizonRangeFromResponse,
} from 'lib/utils/helpers/granularityData';
import Storage from 'lib/utils/helpers/Storage';
import { groupByWeek, groupByMonth } from 'lib/utils/WeekDataConverter';

jest.mock('lib/utils/helpers/Storage');
jest.mock('lib/utils/helpers/index', () => ({
  transformedAdjustment: jest.fn((adj: Record<string, { value: number; message: string }>) =>
    Object.fromEntries(Object.entries(adj).map(([k, v]) => [k, v.value]))
  ),
  getGranularityDateFormatDisplay: () => 'YYYY-MM-DD',
}));
jest.mock('lib/utils/WeekDataConverter', () => ({
  groupByWeek: jest.fn((_data: Record<string, number>) => [
    { '2024-W01': 10 },
    { '2024-W02': 20 },
  ]),
  groupByMonth: jest.fn(({ data: _data }: { data: Record<string, number> }) => [
    { '2024-Jan': 30 },
  ]),
}));

const mockStorage = Storage as jest.Mocked<typeof Storage>;

describe('granularityData', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('getDataByGranularity', () => {
    it('returns empty object when data is undefined', () => {
      expect(getDataByGranularity(undefined)).toEqual({});
    });

    it('returns empty object when data is null', () => {
      expect(getDataByGranularity(null)).toEqual({});
    });

    it('returns empty object when data is empty object', () => {
      expect(getDataByGranularity({})).toEqual({});
    });

    it('normalizes daily keys when granularity is d', () => {
      mockStorage.getGranularity.mockReturnValue('d');
      const data = { '2024-Apr-01-00:00:00': 10, '2024-Apr-02': 20 };
      const result = getDataByGranularity(data);
      expect(result).toHaveProperty('2024-Apr-01', 10);
      expect(result).toHaveProperty('2024-Apr-02', 20);
    });

    it('aggregates by week when granularity is w', () => {
      mockStorage.getGranularity.mockReturnValue('w');
      const data = { '2024-01-01': 5, '2024-01-08': 15 };
      const result = getDataByGranularity(data);
      expect(groupByWeek).toHaveBeenCalledWith(data);
      expect(result).toEqual({ '2024-W01': 10, '2024-W02': 20 });
    });

    it('aggregates by month when granularity is m', () => {
      mockStorage.getGranularity.mockReturnValue('m');
      const data = { '2024-01-01': 10, '2024-01-15': 20 };
      const result = getDataByGranularity(data);
      expect(groupByMonth).toHaveBeenCalledWith({ data });
      expect(result).toEqual({ '2024-Jan': 30 });
    });

    it('returns data as-is for default/unknown granularity', () => {
      mockStorage.getGranularity.mockReturnValue('x');
      const data = { a: 1, b: 2 };
      expect(getDataByGranularity(data)).toEqual(data);
    });
  });

  describe('getGranularityData', () => {
    it('is an alias for getDataByGranularity', () => {
      mockStorage.getGranularity.mockReturnValue('d');
      const data = { '2024-01-01': 1 };
      expect(getGranularityData(data)).toEqual(getDataByGranularity(data));
    });
  });

  describe('getAdjustmentDataByGranularity', () => {
    it('returns undefined when data is null/undefined', () => {
      expect(getAdjustmentDataByGranularity(null)).toBeUndefined();
      expect(getAdjustmentDataByGranularity(undefined)).toBeUndefined();
    });

    it('normalizes daily adjustment keys when granularity is d', () => {
      mockStorage.getGranularity.mockReturnValue('d');
      const data = {
        '2024-Apr-01-00:00:00': { value: 10, message: '' },
        '2024-Apr-02': { value: 20, message: '' },
      };
      const result = getAdjustmentDataByGranularity(data);
      expect(result).toHaveProperty('2024-Apr-01');
      expect(result).toHaveProperty('2024-Apr-02');
    });

    it('aggregates by week when granularity is w', () => {
      mockStorage.getGranularity.mockReturnValue('w');
      const data = { '2024-01-01': { value: 5, message: '' } };
      const result = getAdjustmentDataByGranularity(data);
      expect(result).toEqual({ '2024-W01': 10, '2024-W02': 20 });
    });

    it('aggregates by month when granularity is m', () => {
      mockStorage.getGranularity.mockReturnValue('m');
      const data = { '2024-01-01': { value: 10, message: '' } };
      const result = getAdjustmentDataByGranularity(data);
      expect(result).toEqual({ '2024-Jan': 30 });
    });
  });

  describe('calculateHorizonRangeFromResponse', () => {
    it('returns defaultHorizonRange when actual is null/undefined', () => {
      const def = ['2024-01-01', '2024-01-31'];
      expect(calculateHorizonRangeFromResponse(null as any, {} as any, def)).toEqual(def);
      expect(calculateHorizonRangeFromResponse(undefined as any, {} as any, def)).toEqual(def);
    });

    it('returns defaultHorizonRange when no dates in actual or model', () => {
      const def = ['2024-01-01', '2024-01-31'];
      expect(calculateHorizonRangeFromResponse({}, {} as any, def)).toEqual(def);
    });

    it('returns sorted min/max from actual and model forecast dates', () => {
      const actual = { '2024-01-15': 1, '2024-01-01': 2 };
      const model = { forecast: { '2024-01-31': 3 } };
      const def = ['2020-01-01', '2020-12-31'];
      const result = calculateHorizonRangeFromResponse(actual, model as any, def);
      expect(result[0]).toBe('2024-01-01');
      expect(result[1]).toBe('2024-01-31');
    });

    it('includes allModels forecast dates when provided', () => {
      const actual = { '2024-01-01': 1 };
      const model = { forecast: {} };
      const allModels = [{ forecast: { '2024-02-15': 1 } }];
      const result = calculateHorizonRangeFromResponse(
        actual,
        model as any,
        ['2020-01-01', '2020-12-31'],
        allModels as any
      );
      expect(result[0]).toBe('2024-01-01');
      expect(result[1]).toBe('2024-02-15');
    });
  });
});
