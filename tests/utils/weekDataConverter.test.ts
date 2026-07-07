import {
  groupByWeek,
  groupByMonth,
  groupByWeekMetrics,
  groupByMonthMetrics,
  groupByWeekMetricsOverHistory,
  groupByMonthMetricsOverHistory,
} from 'lib/utils/WeekDataConverter';

describe('WeekDataConverter', () => {
  describe('groupByWeek', () => {
    it('aggregates daily numbers into weekly ranges', () => {
      const input = {
        '2024-01-01': 1,
        '2024-01-02': 2,
        '2024-01-08': 3, // next week
      };
      const result = groupByWeek(input);
      expect(result).toHaveLength(2);
      // first week sum 3, second week sum 3
      const first = Object.values(result[0])[0] as number;
      const second = Object.values(result[1])[0] as number;
      expect(first).toBe(3);
      expect(second).toBe(3);
    });

    it('aggregates values within same week (else branch)', () => {
      const input = {
        '2024-01-01': 1,
        '2024-01-02': 2,
      };
      const result = groupByWeek(input);
      expect(result).toHaveLength(1);
      const sum = Object.values(result[0])[0] as number;
      expect(sum).toBe(3);
    });

    it('returns [] on empty input', () => {
      expect(groupByWeek({})).toEqual([]);
    });

    it('returns entry for invalid date', () => {
      const spy = jest.spyOn(console, 'info').mockImplementation(() => {});
      const res = groupByWeek({ invalid: 1 });
      expect(res.length).toBe(1);
      expect(Object.keys(res[0])[0]).toContain('Invalid date');
      spy.mockRestore();
    });
  });

  describe('groupByMonth', () => {
    it('sums numeric values per month', () => {
      const input = {
        '2024-Jan-01': 1,
        '2024-Jan-15': 2,
        '2024-Feb-01': 3,
      };
      const result = groupByMonth({ data: input });
      expect(result).toContainEqual({ '2024-Jan': 3 });
      expect(result).toContainEqual({ '2024-Feb': 3 });
    });

    it('sums percentage strings and returns percent strings', () => {
      const input = {
        '2024-Jan-01': '1%',
        '2024-Jan-02': '2%',
      };
      const result = groupByMonth({ data: input, isNumber: false });
      expect(result).toEqual([{ '2024-Jan': '3%' }]);
    });

    it('handles invalid numbers returning "-"', () => {
      const input = {
        '2024-Jan-01': 'not-a-number' as any,
      };
      const result = groupByMonth({ data: input, isNumber: false });
      expect(result[0]).toEqual({ '2024-Jan': '-' });
    });

    it('returns [] for empty data', () => {
      expect(groupByMonth({ data: {} })).toEqual([]);
    });
  });

  describe('groupByWeekMetrics', () => {
    it('aggregates weekly metrics keeping percent suffix', () => {
      const input = {
        '2024-01-01': '1%',
        '2024-01-02': '2%',
      };
      const result = groupByWeekMetrics(input);
      expect(result).toHaveLength(1);
      const val = Object.values(result[0])[0] as string;
      expect(val).toBe('3%');
    });

    it('aggregates weekly metrics without percent', () => {
      const input = {
        '2024-01-01': '1',
        '2024-01-02': '2',
      };
      const result = groupByWeekMetrics(input);
      const val = Object.values(result[0])[0] as number;
      expect(val).toBe(3);
    });

    it('aggregates values in same week (else branch)', () => {
      const input = {
        '2024-01-01': '1',
        '2024-01-02': '2',
      };
      const result = groupByWeekMetrics(input);
      expect(result).toHaveLength(1);
      const val = Object.values(result[0])[0] as number;
      expect(val).toBe(3);
    });

    it('returns [] for empty input', () => {
      expect(groupByWeekMetrics({} as any)).toEqual([]);
    });
  });

  describe('groupByMonthMetrics', () => {
    it('aggregates monthly metrics and keeps percent if present', () => {
      const input = {
        '2024-Jan-01': '1%',
        '2024-Jan-02': '2%',
        '2024-Feb-01': '3%',
      };
      const result = groupByMonthMetrics({ data: input });
      expect(result).toContainEqual({ '2024-Jan': '3%' });
      expect(result).toContainEqual({ '2024-Feb': '3%' });
    });

    it('returns [] for empty input', () => {
      expect(groupByMonthMetrics({ data: {} })).toEqual([]);
    });

    it('aggregates numeric monthly metrics (no percent)', () => {
      const input = {
        '2024-Jan-01': '1',
        '2024-Jan-02': '2',
      };
      const result = groupByMonthMetrics({ data: input });
      expect(result).toEqual([{ '2024-Jan': 3 }]);
    });
  });

  describe('groupByWeekMetricsOverHistory', () => {
    it('aggregates weekly history metrics and keeps percent', () => {
      const input = {
        '2024-01-01': '1%',
        '2024-01-02': '2%',
      };
      const result = groupByWeekMetricsOverHistory(input);
      const val = Object.values(result[0])[0] as string;
      expect(val).toBe('3%');
    });

    it('returns [] for empty input', () => {
      expect(groupByWeekMetricsOverHistory({})).toEqual([]);
    });

    it('aggregates same-week values (else branch) and returns numeric when no %', () => {
      const input = {
        '2024-01-01': '1',
        '2024-01-02': '2',
      };
      const result = groupByWeekMetricsOverHistory(input);
      expect(result).toHaveLength(1);
      const val = Object.values(result[0])[0] as number;
      expect(val).toBe(3);
    });
  });

  describe('groupByMonthMetricsOverHistory', () => {
    it('aggregates monthly history metrics and keeps percent', () => {
      const input = {
        '2024-Jan-01': '1%',
        '2024-Jan-02': '2%',
        '2024-Feb-01': '3%',
      };
      const result = groupByMonthMetricsOverHistory(input);
      expect(result).toContainEqual({ '2024-Jan': '3%' });
      expect(result).toContainEqual({ '2024-Feb': '3%' });
    });

    it('returns [] for empty input', () => {
      expect(groupByMonthMetricsOverHistory({})).toEqual([]);
    });
  });
});

