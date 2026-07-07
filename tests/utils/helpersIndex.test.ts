import moment from 'moment';
import {
  getSelectedKeys,
  getSelectedNodeByKeys,
  isObject,
  sumArrayObjectsValues,
  getDaysBetweenDates,
  getWeeksBetweenDates,
  getMonthsBetweenDates,
  getSelectedGranularity,
  bgColor,
  sortByDateAfter,
  formatDate,
  defaultHorizonSelection,
  defaultHorizonUnit,
  getDefaultHorizonRange,
  handleHorizonSelection,
  getTemplateByGranularity,
  getGranularityDateFormatDisplay,
  downloadActualTemplate,
  downloadForecastTemplate,
  downloadBudgetTemplate,
  getGranularityData,
  truncate,
  reload,
  getGranularity,
  getGranularityDay,
  getGranularityDateFormat,
  getColumnRanges,
  getMadeOnDays,
  getActualRow,
  getForecastRow,
  getHistoryRows,
  getLeadRows,
  getMetricRows,
  getFvaRow,
  getFvaRowMetrics,
  formatDateByGranularity,
  toAdjPayload,
} from 'lib/utils/helpers';

jest.mock('xlsx', () => ({
  utils: {
    json_to_sheet: jest.fn(() => ({})),
    book_new: jest.fn(() => ({})),
    book_append_sheet: jest.fn(),
  },
  write: jest.fn(() => new ArrayBuffer(1)),
}));

jest.mock('file-saver', () => ({
  saveAs: jest.fn(),
}));

jest.mock('lib/utils/helpers/Storage', () => ({
  __esModule: true,
  default: {
    getSelectedTreeItemBranches: jest.fn(() => new Set(['product.brand', 'location.country'])),
    getGranularity: jest.fn(() => 'd'),
  },
}));

describe('helpers index', () => {
  it('getSelectedKeys collects selected nodes', () => {
    const tree = [
      { key: 'a', selected: true, children: [{ key: 'b', selected: false }] },
      { key: 'c', selected: true },
    ];
    expect(getSelectedKeys(tree)).toEqual(['a', 'c']);
  });

  it('getSelectedNodeByKeys checks branches', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    (Storage.getSelectedTreeItemBranches as jest.Mock).mockReturnValue(new Set(['x', 'y']));
    expect(getSelectedNodeByKeys('x')).toBe(true);
    expect(getSelectedNodeByKeys('z')).toBe(false);
  });

  it('isObject detects plain objects', () => {
    expect(isObject({})).toBe(true);
    expect(isObject([])).toBe(false);
    expect(isObject(null)).toBe(false);
  });

  it('sumArrayObjectsValues aggregates by key', () => {
    const arr: Array<Record<string, number>> = [{ a: 1, b: 2 }, { a: 3 }];
    expect(sumArrayObjectsValues(arr as any)).toEqual({ a: 4, b: 2 });
  });

  it('getDaysBetweenDates returns inclusive days', () => {
    const res = getDaysBetweenDates(moment('2024-01-01'), moment('2024-01-03'));
    expect(res).toEqual(['2024-Jan-01', '2024-Jan-02', '2024-Jan-03']);
  });

  it('getWeeksBetweenDates returns ISO week ranges', () => {
    const res = getWeeksBetweenDates(moment('2024-01-01'), moment('2024-01-15'));
    expect(res.length).toBeGreaterThan(0);
    expect(res[0]).toContain('->');
  });

  it('getMonthsBetweenDates returns month list', () => {
    const res = getMonthsBetweenDates(moment('2024-01-01'), moment('2024-03-01'));
    expect(res).toEqual(['2024-Jan', '2024-Feb', '2024-Mar']);
  });

  it('getSelectedGranularity maps indices', () => {
    expect(getSelectedGranularity('1')).toBe('daily');
    expect(getSelectedGranularity('2')).toBe('weekly');
    expect(getSelectedGranularity('3')).toBe('monthly');
    expect(getSelectedGranularity('x')).toBe('daily');
  });

  it('bgColor handles highlights and defaults', () => {
    expect(bgColor({ highlight: true }, { key: 'x' })).toBe('lightblue');
    expect(bgColor(1, { key: 'actual highlight' })).toBe('#04abd3');
    expect(bgColor(1, { key: 'test bg-gray' })).toBe('#fafafa');
    expect(bgColor(1, { key: 'none' })).toBe('');
  });

  it('sortByDateAfter orders by date', () => {
    const unordered = { '2024-01-02': 2, '2024-01-01': 1 };
    expect(Object.keys(sortByDateAfter(unordered))).toEqual(['2024-01-01', '2024-01-02']);
  });

  it('formatDate converts month abbreviations', () => {
    expect(formatDate('2025-Jan-05')).toBe('2025-01-05');
  });

  it('getGranularityDateFormatDisplay reads storage', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');
    expect(getGranularityDateFormatDisplay()).toBe('MMM-DD'); // WEEKLY_DISPLAY_FORMAT
    Storage.getGranularity.mockReturnValue('m');
    expect(getGranularityDateFormatDisplay()).toBe('YYYY-MMM'); // MONTHLY_DISPLAY_FORMAT
  });

  it('toAdjPayload daily and weekly', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');
    const daily = toAdjPayload({ '2025-Jan-01': 5 });
    expect(daily[0]).toEqual({ date: '2025-01-01', value: 5, message: undefined });

    Storage.getGranularity.mockReturnValue('w');
    // Weekly expects week range format (e.g. Jan-01->Jan-07) for generateDateValueMessageMap
    const weekly = toAdjPayload({ 'Jan-01->Jan-07': 5 });
    expect(Array.isArray(weekly)).toBe(true);
    expect(weekly.length).toBeGreaterThan(0);
    expect(weekly[0]).toHaveProperty('date');
  });

  it('getGranularity / day / date format helpers', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');
    expect(getGranularity()).toBe('date');
    expect(getGranularityDay()).toBe('day');
    expect(getGranularityDateFormat()).toBeDefined();
    Storage.getGranularity.mockReturnValue('w');
    expect(getGranularity()).toBe('week');
    expect(getGranularityDay()).toBe('week');
    Storage.getGranularity.mockReturnValue('m');
    expect(getGranularity()).toBe('month');
    expect(getGranularityDay()).toBe('month');
  });

  it('getColumnRanges and getMadeOnDays for d/w/m', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');
    expect(getColumnRanges('2024-01-01', '2024-01-02').length).toBeGreaterThan(0);
    expect(getMadeOnDays(moment('2024-01-01'), moment('2024-01-02')).length).toBeGreaterThan(0);
    Storage.getGranularity.mockReturnValue('w');
    const weekCols = getColumnRanges('2024-01-01', '2024-01-15');
    expect(weekCols[0]).toContain('->');
    Storage.getGranularity.mockReturnValue('m');
    const monthCols = getColumnRanges('2024-01-01', '2024-03-01');
    expect(monthCols.length).toBeGreaterThan(0);
  });

  it('getActualRow formats per granularity', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');
    // Daily normalizes API keys (e.g. 2024-01-01 or 2024-Jan-01-00:00:00) to DAILY_DISPLAY_FORMAT for column matching
    const daily = getActualRow({ '2024-01-01': 1 });
    expect(daily['2024-Jan-01']).toBe(1);

    Storage.getGranularity.mockReturnValue('w');
    const weekly = getActualRow({ '2024-01-01': 1, '2024-01-02': 2 });
    expect(Object.keys(weekly).some(k => k.includes('->'))).toBe(true);

    Storage.getGranularity.mockReturnValue('m');
    const monthly = getActualRow({ '2024-01-01': 1, '2024-02-01': 2 });
    expect(Object.keys(monthly).some(k => k.startsWith('2024'))).toBe(true);
  });

  it('getForecastRow daily builds highlighted row', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');
    const forecast = { '2024-01-01': { '2024-01-02': 5 } };
    const rows = getForecastRow(forecast, ['2024-01-02'], ['2024-01-01']);
    expect(rows).toHaveLength(1);
    expect(rows[0]['2024-01-02']).toEqual({ highlight: true, value: 5 });
  });

  it('getHistoryRows weekly returns rows', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');
    const forecast = { '2024-01-01': { '2024-01-02': 1 } };
    const rows = getHistoryRows(forecast);
    expect(rows.length).toBeGreaterThan(0);
  });

  it('getLeadRows monthly aggregates', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('m');
    const leads = { '2024-01-01': 1, '2024-02-01': 2 };
    const leadRow = getLeadRows(leads);
    expect(leadRow.analyticTitle).toBe('Lag');
  });

  it('getMetricRows daily over_history and weekly default', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('d');
    const metrics = { m1: { '2024-01-01': 1 } };
    const rows = getMetricRows('over_history', '2024-01-01', 1, metrics, ['2024-01-01']);
    expect(rows[0].key).toBe('metrics m1');

    Storage.getGranularity.mockReturnValue('w');
    // groupByWeekMetrics expects string values, so use string format
    const metricsWeekly = { m1: { '2024-01-01': '1' } };
    const rowsW = getMetricRows('default' as any, '2024-01-01', 1, metricsWeekly, ['2024-01-01->2024-01-07']);
    expect(rowsW[0].key).toBe('metrics m1');
  });

  it('getFvaRow and getFvaRowMetrics aggregate per granularity', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getGranularity.mockReturnValue('w');
    const fva = getFvaRow('k', 't', { '2024-01-01': 1, '2024-01-02': 2 });
    expect(Object.keys(fva).some(k => k.includes('->'))).toBe(true);

    Storage.getGranularity.mockReturnValue('m');
    // Ensure the value is a string for groupByMonthMetrics which expects strings
    const fvaM = getFvaRowMetrics('k', 't', { '2024-01': '2%' });
    expect(Object.keys(fvaM).some(k => k.startsWith('2024'))).toBe(true);
  });

  it('formatDateByGranularity formats d/w/m', () => {
    expect(formatDateByGranularity('2025-01-02', 'd')).toContain('.');
    expect(formatDateByGranularity('2025-01-02', 'w')).toContain('-W');
    expect(formatDateByGranularity('2025-01', 'm')).toContain('.');
  });

  it('formatDateByGranularity handles empty string', () => {
    expect(formatDateByGranularity('', 'd')).toBe('');
    expect(formatDateByGranularity('', 'w')).toBe('');
    expect(formatDateByGranularity('', 'm')).toBe('');
  });

  it('formatDateByGranularity handles week iso, arrow, and fallbacks', () => {
    expect(formatDateByGranularity('2025-W3', 'w')).toBe('25-W03');
    expect(formatDateByGranularity('2025-01-01->2025-01-07', 'w')).toContain('W');
    expect(formatDateByGranularity('invalid-week', 'w')).toBe('invalid-week');
  });

  it('formatDateByGranularity handles daily with invalid date fallback', () => {
    // Mock console.error to suppress error logs
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    const result = formatDateByGranularity('invalid-date', 'd');
    expect(typeof result).toBe('string');
    // Should attempt to parse and fallback (line 1482-1483)
    expect(result).toBe('invalid-date'); // Fallback returns original string
    consoleSpy.mockRestore();
  });

  it('formatDateByGranularity handles month variants and fallback', () => {
    expect(formatDateByGranularity('2025-03', 'm')).toBe('25.MAR');
    expect(formatDateByGranularity('2025-Mar', 'm')).toBe('25.MAR');
    expect(formatDateByGranularity('2025-XYZ', 'm')).toBe('25.XYZ');
    // Test fallback when dateString doesn't match expected formats (line 1546)
    // The function tries to parse parts, so result may be transformed
    const result = formatDateByGranularity('not-a-date', 'm');
    expect(typeof result).toBe('string');
    expect(formatDateByGranularity('unknown', 'x' as any)).toBe('unknown');
  });

  it('download templates call xlsx and saveAs', () => {
    const Storage = require('lib/utils/helpers/Storage').default;
    Storage.getSelectedTreeItemBranches.mockReturnValue(new Set(['brand', 'country']));
    const XLSX = require('xlsx');
    const { saveAs } = require('file-saver');
    downloadActualTemplate();
    downloadForecastTemplate();
    downloadBudgetTemplate();
    expect(XLSX.utils.json_to_sheet).toHaveBeenCalled();
    expect(saveAs).toHaveBeenCalled();
  });

  it('downloadForecastTemplate handles errors gracefully', () => {
    const XLSX = require('xlsx');
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    
    // Mock XLSX to throw an error
    XLSX.utils.json_to_sheet.mockImplementationOnce(() => {
      throw new Error('XLSX error');
    });

    // Should not throw, should catch and log error (line 1405)
    expect(() => downloadForecastTemplate()).not.toThrow();
    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it('downloadBudgetTemplate handles errors gracefully', () => {
    const XLSX = require('xlsx');
    const consoleSpy = jest.spyOn(console, 'error').mockImplementation(() => {});
    
    // Mock XLSX to throw an error
    XLSX.utils.json_to_sheet.mockImplementationOnce(() => {
      throw new Error('XLSX error');
    });

    // Should not throw, should catch and log error (line 1427)
    expect(() => downloadBudgetTemplate()).not.toThrow();
    expect(consoleSpy).toHaveBeenCalled();
    consoleSpy.mockRestore();
  });

  it('getGranularityData has expected entries', () => {
    expect(getGranularityData.find((g) => g.index === 'd')).toBeTruthy();
    expect(getGranularityData.find((g) => g.index === 'w')).toBeTruthy();
    expect(getGranularityData.find((g) => g.index === 'm')).toBeTruthy();
  });

  it('truncate trims to 3 decimals', () => {
    expect(truncate(1.2345)).toBe(1.234);
  });

  it('reload calls window.location.reload after timeout', () => {
    jest.useFakeTimers();
    const reloadMock = jest.fn();
    const originalLocation = window.location;
    Object.defineProperty(window, 'location', {
      value: { ...originalLocation, reload: reloadMock },
      configurable: true,
      writable: true,
    });
    reload();
    jest.runAllTimers();
    expect(reloadMock).toHaveBeenCalled();
    Object.defineProperty(window, 'location', {
      value: originalLocation,
      configurable: true,
      writable: true,
    });
    jest.useRealTimers();
  });
});

const mockStorage = () => require('lib/utils/helpers/Storage').default as { getGranularity: jest.Mock };

describe('helpers: granularity-dependent utils', () => {
  afterEach(() => {
    jest.clearAllMocks();
  });

  it('computes default horizon selection per granularity', () => {
    const storage = mockStorage();
    storage.getGranularity.mockReturnValueOnce('d');
    expect(defaultHorizonSelection()).toEqual({ value: 30, unit: 'days' });

    storage.getGranularity.mockReturnValueOnce('w');
    expect(defaultHorizonSelection()).toEqual({ value: 4, unit: 'weeks' });

    storage.getGranularity.mockReturnValueOnce('m');
    expect(defaultHorizonSelection()).toEqual({ value: 6, unit: 'months' });

    storage.getGranularity.mockReturnValueOnce('x');
    expect(defaultHorizonSelection()).toEqual({ value: 30, unit: 'days' });
  });

  it('returns default horizon range per granularity (15/30 daily, 4/8 weekly, 4/8 monthly)', () => {
    const storage = mockStorage();
    storage.getGranularity.mockReturnValueOnce('d');
    const daily = getDefaultHorizonRange();
    expect(daily).toHaveLength(2);
    expect(moment(daily[0]).startOf('day').diff(moment().startOf('day'), 'days')).toBe(-15);
    expect(moment(daily[1]).startOf('day').diff(moment().startOf('day'), 'days')).toBe(30);

    storage.getGranularity.mockReturnValueOnce('w');
    const weekly = getDefaultHorizonRange();
    expect(weekly).toHaveLength(2);
    expect(moment(weekly[0]).isBefore(weekly[1])).toBe(true);
    expect(moment(weekly[0]).diff(moment(), 'weeks')).toBeLessThanOrEqual(-3);
    expect(moment(weekly[1]).diff(moment(), 'weeks')).toBeGreaterThanOrEqual(7);

    storage.getGranularity.mockReturnValueOnce('m');
    const monthly = getDefaultHorizonRange();
    expect(monthly).toHaveLength(2);
    expect(moment(monthly[0]).isBefore(monthly[1])).toBe(true);
    expect(moment(monthly[0]).diff(moment(), 'months')).toBeLessThanOrEqual(-3);
    expect(moment(monthly[1]).diff(moment(), 'months')).toBeGreaterThanOrEqual(7);
  });

  it('returns default horizon unit based on granularity', () => {
    const storage = mockStorage();
    storage.getGranularity.mockReturnValueOnce('d');
    expect(defaultHorizonUnit()).toBe('days');

    storage.getGranularity.mockReturnValueOnce('w');
    expect(defaultHorizonUnit()).toBe('weeks');

    storage.getGranularity.mockReturnValueOnce('m');
    expect(defaultHorizonUnit()).toBe('months');

    storage.getGranularity.mockReturnValueOnce('x');
    expect(defaultHorizonUnit()).toBe('days');
  });

  it('scales horizon by granularity for handleHorizonSelection', () => {
    const storage = mockStorage();
    storage.getGranularity.mockReturnValue('d');
    expect(handleHorizonSelection(5)).toBe(5);

    storage.getGranularity.mockReturnValue('w');
    expect(handleHorizonSelection(5)).toBe(35);

    storage.getGranularity.mockReturnValue('m');
    expect(handleHorizonSelection(5)).toBe(150);

    storage.getGranularity.mockReturnValue('x');
    expect(handleHorizonSelection(5)).toBe(5);
  });

  it('returns template paths per granularity', () => {
    const storage = mockStorage();
    storage.getGranularity.mockReturnValue('d');
    expect(getTemplateByGranularity().forecast.path).toContain('/daily/forecast-daily.xlsx');

    storage.getGranularity.mockReturnValue('w');
    expect(getTemplateByGranularity().forecast.path).toContain('/weekly/forecast-weekly.xlsx');

    storage.getGranularity.mockReturnValue('m');
    expect(getTemplateByGranularity().forecast.path).toContain('/monthly/forecast-monthly.xlsx');
  });

  it('converts adjustment payload with daily granularity (expects MMM month)', () => {
    const storage = mockStorage();
    storage.getGranularity.mockReturnValue('d');
    const payload = toAdjPayload({
      '2025-Jan-01': { value: '10', message: 'note' },
      '2025-Jan-02': { value: '5', message: '' },
    });

    expect(payload).toEqual([
      { date: '2025-01-01', value: 10, message: 'note' },
      { date: '2025-01-02', value: 5, message: undefined },
    ]);
  });
});

describe('helpers: additional utils', () => {
  const {
    aggregateQuarters,
    getDayWeekMonthBetweenDates,
    sortByDateAfter,
    getPreviousDay,
    toUser,
    staleAndWait,
    isEmpty,
    formatDate,
    getHistoryRows,
    getLeadRows,
    getMetricRows,
    getFvaRow,
    getFvaRowMetrics,
    generateDateValueMap,
    findDuplicates,
    removeDuplicatesWithLastItemKept,
    handleHorizonList,
    toPayload,
  } = require('lib/utils/helpers');

  it('aggregateQuarters aggregates data by quarters', () => {
    const data = {
      '2024-01-15': { value: 10 },
      '2024-02-20': { value: 20 },
      '2024-04-10': { value: 30 },
    };
    const result = aggregateQuarters(data, '2024', 'value');
    expect(result).toBeDefined();
  });

  it('getDayWeekMonthBetweenDates returns dates based on granularity', () => {
    const storage = mockStorage();
    storage.getGranularity.mockReturnValue('d');
    const result = getDayWeekMonthBetweenDates('d', ['2024-01-01', '2024-01-03']);
    expect(result.length).toBeGreaterThan(0);
  });

  it('sortByDateAfter sorts object keys by date', () => {
    const storage = mockStorage();
    storage.getGranularity.mockReturnValue('d');
    const unordered = {
      '2024-Mar-01': 3,
      '2024-Jan-01': 1,
      '2024-Feb-01': 2,
    };
    const sorted = sortByDateAfter(unordered);
    const keys = Object.keys(sorted);
    expect(keys.length).toBe(3);
    expect(sorted['2024-Jan-01']).toBe(1);
    expect(sorted['2024-Mar-01']).toBe(3);
  });

  it('getPreviousDay returns yesterday formatted', () => {
    const yesterday = getPreviousDay();
    expect(yesterday).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const customFormat = getPreviousDay('YYYY-MMM-DD');
    expect(customFormat).toMatch(/^\d{4}-[A-Za-z]{3}-\d{2}$/);
  });

  it('toUser transforms user datum', () => {
    const datum = {
      id: 1,
      first_name: 'John',
      last_name: 'Doe',
      profile_image: 'avatar.jpg',
      role: 'admin',
      email: 'john@example.com',
      is_staff: true,
    };
    const user = toUser(datum);
    expect(user).toEqual({
      key: 1,
      info: {
        firstName: 'John',
        lastName: 'Doe',
        avatarUrl: 'avatar.jpg',
      },
      role: 'admin',
      email: 'john@example.com',
      isStaff: true,
    });
  });

  it('staleAndWait returns a promise that resolves after delay', async () => {
    const start = Date.now();
    await staleAndWait(100);
    const elapsed = Date.now() - start;
    expect(elapsed).toBeGreaterThanOrEqual(90);
  });

  it('isEmpty checks if object is empty', () => {
    // isEmpty returns: obj && Object.keys(obj).length && Object.getPrototypeOf(obj) === Object.prototype
    // For {}: true && 0 && true = 0 (falsy)
    expect(isEmpty({})).toBeFalsy();
    // For {a:1}: true && 1 && true = true
    expect(isEmpty({ a: 1 })).toBe(true);
    // For []: true && 0 && false = false
    expect(isEmpty([])).toBeFalsy();
    // For null: false && ... = false
    expect(isEmpty(null)).toBeFalsy();
  });

  it('formatDate handles various date formats', () => {
    expect(formatDate('2024-Jan-15')).toBe('2024-01-15');
    expect(formatDate('2024-Feb-29')).toBe('2024-02-29');
    // formatDate may transform invalid dates, so just check it returns a string
    const invalidResult = formatDate('invalid');
    expect(typeof invalidResult).toBe('string');
  });

  it('getHistoryRows handles weekly granularity', () => {
    const storage = mockStorage();
    storage.getGranularity.mockReturnValue('w');
    const forecast = {
      '2024-01-01': { '2024-01-08': 10 },
      '2024-01-15': { '2024-01-22': 20 },
    };
    const rows = getHistoryRows(forecast);
    expect(Array.isArray(rows)).toBe(true);
  });

  it('getHistoryRows handles monthly granularity', () => {
    const storage = mockStorage();
    storage.getGranularity.mockReturnValue('m');
    const forecast = {
      '2024-01-15': { '2024-02-15': 10 },
    };
    const rows = getHistoryRows(forecast);
    expect(Array.isArray(rows)).toBe(true);
  });

  it('getLeadRows processes leads data', () => {
    const storage = mockStorage();
    storage.getGranularity.mockReturnValue('d');
    const leads = { '2024-01-01': 5 };
    const rows = getLeadRows(leads);
    expect(rows).toBeDefined();
  });

  it('getMetricRows generates metric rows', () => {
    const storage = mockStorage();
    storage.getGranularity.mockReturnValue('d');
    const metrics = { rmse: { '2024-01-01': 1.5 } };
    const rows = getMetricRows('over_items', '2024-01-01', 1, metrics, ['2024-01-01']);
    expect(rows).toBeDefined();
  });

  it('getFvaRow processes FVA data', () => {
    const inputData = { '2024-01-01': 10 };
    const row = getFvaRow('key1', 'Title1', inputData);
    expect(row).toHaveProperty('key', 'key1');
    expect(row).toHaveProperty('analyticTitle', 'Title1');
  });

  it('getFvaRowMetrics processes FVA metrics', () => {
    const inputData = { mape: { '2024-01-01': 5 } };
    const row = getFvaRowMetrics('key1', 'Title1', inputData);
    expect(row).toBeDefined();
  });

  it('generateDateValueMap converts date/value to array', () => {
    const result = generateDateValueMap({ date: '2024-01-01', value: 10 });
    expect(Array.isArray(result)).toBe(true);
  });

  it('findDuplicates finds duplicate items', () => {
    const data = [
      { branch_values: { product: 'A' }, item: 'Item1', data: [] },
      { branch_values: { product: 'A' }, item: 'Item1', data: [] },
      { branch_values: { product: 'B' }, item: 'Item2', data: [] },
    ];
    const duplicates = findDuplicates(data);
    expect(duplicates).toBeDefined();
    expect(Array.isArray(duplicates)).toBe(true);
  });

  it('removeDuplicatesWithLastItemKept removes duplicates', () => {
    const data = [
      { branch_values: { product: 'A' }, item: 'Item1', data: [{ date: '2024-01-01', value: 1 }] },
      { branch_values: { product: 'A' }, item: 'Item1', data: [{ date: '2024-01-01', value: 2 }] },
    ];
    const result = removeDuplicatesWithLastItemKept(data);
    expect(result.length).toBeLessThanOrEqual(data.length);
  });

  it('handleHorizonList returns horizon list', () => {
    const list = handleHorizonList();
    expect(Array.isArray(list)).toBe(true);
  });

  it('toPayload converts forecast to payload array', () => {
    const forecast = { '2024-01-01': 10, '2024-01-02': 20 };
    const payload = toPayload(forecast);
    expect(Array.isArray(payload)).toBe(true);
    expect(payload.length).toBe(2);
  });
});

