import {
  PREVIOUS_HISTORY,
  LAG_SELECTION,
  ERROR_MEASURES,
  PREDICTION_MODELS,
  PERFORMANCE_CHOICES,
  USER_ROLES,
  DAILY_DATE_FORMAT,
  DAILY_SHORT_DATE_FORMAT,
  DAILY_DISPLAY_FORMAT,
  DAILY_SHORT_DISPLAY_FORMAT,
  WEEKLY_DATE_FORMAT,
  WEEKLY_DISPLAY_FORMAT,
  WEEKLY_SHORT_DISPLAY_FORMAT,
  MONTHLY_DATE_FORMAT,
  MONTHLY_DISPLAY_FORMAT,
  UNIT_MEASURES,
} from 'lib/utils/helpers/constants';

describe('constants', () => {
  describe('PREVIOUS_HISTORY', () => {
    it('should be an array with expected values', () => {
      expect(PREVIOUS_HISTORY).toEqual([3, 6, 12, 18, 24]);
    });
  });

  describe('LAG_SELECTION', () => {
    it('should be an array with expected values', () => {
      expect(LAG_SELECTION).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9, 10]);
    });
  });

  describe('ERROR_MEASURES', () => {
    it('should have RMSE, MAPE, and wMAPE properties', () => {
      expect(ERROR_MEASURES.RMSE).toEqual({ name: 'RMSE', value: 'rmse' });
      expect(ERROR_MEASURES.MAPE).toEqual({ name: 'MAPE', value: 'mape' });
      expect(ERROR_MEASURES.wMAPE).toEqual({ name: 'wMAPE', value: 'wmape' });
    });

    it('should have all required error measure keys', () => {
      expect(Object.keys(ERROR_MEASURES)).toContain('RMSE');
      expect(Object.keys(ERROR_MEASURES)).toContain('MAPE');
      expect(Object.keys(ERROR_MEASURES)).toContain('wMAPE');
    });
  });

  describe('PREDICTION_MODELS', () => {
    it('should have all prediction model keys', () => {
      expect(PREDICTION_MODELS.MA).toBeDefined();
      expect(PREDICTION_MODELS.ARIMA).toBeDefined();
      expect(PREDICTION_MODELS.SARIMA).toBeDefined();
      expect(PREDICTION_MODELS.ES).toBeDefined();
      expect(PREDICTION_MODELS.HWA).toBeDefined();
      expect(PREDICTION_MODELS.HWM).toBeDefined();
      expect(PREDICTION_MODELS.SES).toBeDefined();
      expect(PREDICTION_MODELS['C-TSP']).toBeDefined();
    });

    it('should have correct structure for each model', () => {
      expect(PREDICTION_MODELS.MA).toEqual({
        name: 'Moving Average (MA)',
        value: 'ma',
      });
      expect(PREDICTION_MODELS.ARIMA).toEqual({
        name: 'Autoregressive Integrated Moving Average (ARIMA)',
        value: 'arima',
      });
    });
  });

  describe('PERFORMANCE_CHOICES', () => {
    it('should have Planner, Sales, and Machine properties', () => {
      expect(PERFORMANCE_CHOICES.Planner).toEqual({ name: 'Planner', value: 'Planner' });
      expect(PERFORMANCE_CHOICES.Sales).toEqual({ name: 'Sales', value: 'Sales' });
      expect(PERFORMANCE_CHOICES.Machine).toEqual({ name: 'Machine', value: 'Machine' });
    });
  });

  describe('USER_ROLES', () => {
    it('should have Admin, Planner, and Sales properties', () => {
      expect(USER_ROLES.Admin).toEqual({ label: 'Admin', value: 'AD' });
      expect(USER_ROLES.Planner).toEqual({ label: 'Planner', value: 'PL' });
      expect(USER_ROLES.Sales).toEqual({ label: 'Sales', value: 'SA' });
    });
  });

  describe('Date formats', () => {
    it('should have all date format constants defined', () => {
      expect(DAILY_DATE_FORMAT).toBe('YYYY-MM-DD');
      expect(DAILY_SHORT_DATE_FORMAT).toBe('YY-MM-DD');
      expect(DAILY_DISPLAY_FORMAT).toBe('YYYY-MMM-DD');
      expect(DAILY_SHORT_DISPLAY_FORMAT).toBe('YY-MMM-DD');
      expect(WEEKLY_DATE_FORMAT).toBe('MM-DD');
      expect(WEEKLY_DISPLAY_FORMAT).toBe('MMM-DD');
      expect(WEEKLY_SHORT_DISPLAY_FORMAT).toBe('YY-[W]ww');
      expect(MONTHLY_DATE_FORMAT).toBe('YYYY-MM');
      expect(MONTHLY_DISPLAY_FORMAT).toBe('YYYY-MMM');
    });
  });

  describe('UNIT_MEASURES', () => {
    it('should be an array with Hours, Minutes, Seconds', () => {
      expect(UNIT_MEASURES).toEqual(['Hours', 'Minutes', 'Seconds']);
    });
  });
});
