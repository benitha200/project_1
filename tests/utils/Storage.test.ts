import Cookies from 'js-cookie';
import Storage from 'lib/utils/helpers/Storage';
import keys from 'lib/utils/configs/keys';
import { NavType } from 'lib/typings';

jest.mock('js-cookie');
jest.mock('lib/utils/configs/keys', () => ({
  __esModule: true,
  default: {
    THEME_KEY: 'theme',
    TOKEN_STORAGE_KEY: 'token_storage_key',
    REFRESH_TOKEN_STORAGE_KEY: 'refresh_token_storage_key',
    TREE_SELECTION_KEY: 'tree_selection_key',
    TREE_SELECTION_KEY_SUPPLY: 'tree_selection_key_supply',
    SELECTED_TREE_KEY: 'selected_tree_key',
    SELECTED_TREE_KEY_SUPPLY: 'selected_tree_key_supply',
    EXPANDED_TREE_KEY: 'expanded_tree_key',
    EXPANDED_TREE_KEY_SUPPLY: 'expanded_tree_key_supply',
    HORIZON_KEY: 'horizon_key',
    HORIZON_INDEX_KEY: 'horizon_index_key',
    FORECAST_BRANCH_KEY: 'forecast_branch_key',
    SELECTED_TREE_ITEM_ID: 'selected_tree_item_id',
    SELECTED_TREE_ITEM_ID_DEMAND: 'selected_tree_item_id_demand',
    SELECTED_TREE_ITEM_ID_SUPPLY: 'selected_tree_item_id_supply',
    SELECTED_TREE_ITEM_BRANCHES: 'selected_tree_item_branches',
    SELECTED_NAV_TYPE: 'selected_nav_type',
    GRANULARITY_KEY: 'granularity_key',
    GRANULARITY_MODE_KEY: 'granularity_mode_key',
    FORECAST_HORIZON_KEY: 'forecast_horizon',
    HISTORY_DEPTH_KEY: 'history_depth',
    FILTER_SELECTED_ATTRIBUTES: 'filter_selected_attributes',
    FILTER_SELECTED_ATTRIBUTES_SUPPLY: 'filter_selected_attributes_supply',
    FILTER_VALUES: 'filter_values',
    FILTER_VALUES_SUPPLY: 'filter_values_supply',
    FILTERS_APPLIED_FLAG: 'filters_applied_flag',
    FILTERS_APPLIED_FLAG_SUPPLY: 'filters_applied_flag_supply',
    USER_EMAIL: 'user_email',
    USER_ID: 'user_id',
    USER_ROLE_STORAGE: 'user_role_storage',
  },
}));

const mockCookies = Cookies as jest.Mocked<typeof Cookies>;

describe('Storage', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('basic methods', () => {
    it('should get value from cookies', () => {
      mockCookies.get.mockReturnValue('test-value');
      expect(Storage.get('test-key')).toBe('test-value');
      expect(mockCookies.get).toHaveBeenCalledWith('test-key');
    });

    it('should return null when cookie does not exist', () => {
      mockCookies.get.mockReturnValue(undefined);
      expect(Storage.get('non-existent')).toBe(null);
    });

    it('should set string value to cookies', () => {
      Storage.set('test-key', 'test-value');
      expect(mockCookies.set).toHaveBeenCalledWith('test-key', 'test-value');
    });

    it('should stringify non-string values when setting', () => {
      const obj = { key: 'value' };
      Storage.set('test-key', obj);
      expect(mockCookies.set).toHaveBeenCalledWith('test-key', JSON.stringify(obj));
    });

    it('should remove cookie', () => {
      Storage.remove('test-key');
      expect(mockCookies.remove).toHaveBeenCalledWith('test-key');
    });
  });

  describe('theme methods', () => {
    it('should set theme', () => {
      Storage.setTheme('dark');
      expect(mockCookies.set).toHaveBeenCalledWith('theme', 'dark');
    });

    it('should get theme with light as default', () => {
      mockCookies.get.mockReturnValue(undefined);
      expect(Storage.getTheme()).toBe('light');
    });

    it('should get stored theme', () => {
      mockCookies.get.mockReturnValue('dark');
      expect(Storage.getTheme()).toBe('dark');
    });
  });

  describe('token methods', () => {
    it('should set access token', () => {
      Storage.setAccessToken('token123');
      expect(mockCookies.set).toHaveBeenCalledWith('token_storage_key', 'token123');
    });

    it('should get access token', () => {
      mockCookies.get.mockReturnValue('token123');
      expect(Storage.getAccessToken()).toBe('token123');
    });

    it('should return null when access token does not exist', () => {
      mockCookies.get.mockReturnValue(undefined);
      expect(Storage.getAccessToken()).toBe(null);
    });

    it('should remove access token', () => {
      Storage.removeAccessToken();
      expect(mockCookies.remove).toHaveBeenCalledWith('token_storage_key');
    });

    it('should set refresh token', () => {
      Storage.setRefreshToken('refresh123');
      expect(mockCookies.set).toHaveBeenCalledWith('refresh_token_storage_key', 'refresh123');
    });

    it('should get refresh token', () => {
      mockCookies.get.mockReturnValue('refresh123');
      expect(Storage.getRefreshToken()).toBe('refresh123');
    });

    it('should return null when refresh token does not exist', () => {
      mockCookies.get.mockReturnValue(undefined);
      expect(Storage.getRefreshToken()).toBe(null);
    });

    it('should remove refresh token', () => {
      Storage.removeRefreshToken();
      expect(mockCookies.remove).toHaveBeenCalledWith('refresh_token_storage_key');
    });
  });

  describe('tree selection methods', () => {
    it('should set tree selection for DEMAND navType', () => {
      const value = { key: 'value' };
      Storage.setTreeSelection(value, NavType.DEMAND);
      expect(mockCookies.set).toHaveBeenCalledWith('tree_selection_key', value);
    });

    it('should set tree selection for SUPPLY navType', () => {
      const value = { key: 'value' };
      Storage.setTreeSelection(value, NavType.SUPPLY);
      expect(mockCookies.set).toHaveBeenCalledWith('tree_selection_key_supply', value);
    });

    it('should get tree selection for DEMAND navType', () => {
      const value = JSON.stringify({ key: 'value' });
      mockCookies.get.mockReturnValue(value);
      expect(Storage.getTreeSelection(NavType.DEMAND)).toEqual({ key: 'value' });
    });

    it('should get tree selection for SUPPLY navType', () => {
      const value = JSON.stringify({ key: 'value' });
      mockCookies.get.mockReturnValue(value);
      expect(Storage.getTreeSelection(NavType.SUPPLY)).toEqual({ key: 'value' });
    });

    it('should return null when tree selection does not exist', () => {
      mockCookies.get.mockReturnValue(undefined);
      expect(Storage.getTreeSelection()).toBe(null);
    });

    it('should return null when tree selection is "undefined" string', () => {
      mockCookies.get.mockReturnValue('undefined');
      expect(Storage.getTreeSelection()).toBe(null);
    });
  });

  describe('selected tree key methods', () => {
    it('should set selected tree key for DEMAND', () => {
      const value = ['key1', 'key2'];
      Storage.setSelectedTreeKey(value, NavType.DEMAND);
      expect(mockCookies.set).toHaveBeenCalledWith('selected_tree_key', value);
    });

    it('should set selected tree key for SUPPLY', () => {
      const value = ['key1', 'key2'];
      Storage.setSelectedTreeKey(value, NavType.SUPPLY);
      expect(mockCookies.set).toHaveBeenCalledWith('selected_tree_key_supply', value);
    });

    it('should get selected tree key for DEMAND', () => {
      const value = JSON.stringify(['key1', 'key2']);
      mockCookies.get.mockReturnValue(value);
      expect(Storage.getSelectedTreeKey(NavType.DEMAND)).toEqual(['key1', 'key2']);
    });

    it('should return null when selected tree key does not exist', () => {
      mockCookies.get.mockReturnValue(undefined);
      expect(Storage.getSelectedTreeKey()).toBe(null);
    });

    it('should return null and remove invalid JSON', () => {
      mockCookies.get.mockReturnValue('invalid-json');
      expect(Storage.getSelectedTreeKey()).toBe(null);
      expect(mockCookies.remove).toHaveBeenCalledWith('selected_tree_key');
    });
  });

  describe('expanded tree key methods', () => {
    it('should set expanded tree key for DEMAND', () => {
      const value = ['key1'];
      Storage.setExpandedTreeKey(value, NavType.DEMAND);
      expect(mockCookies.set).toHaveBeenCalledWith('expanded_tree_key', value);
    });

    it('should get expanded tree key for SUPPLY', () => {
      const value = JSON.stringify(['key1']);
      mockCookies.get.mockReturnValue(value);
      expect(Storage.getExpandedTreeKey(NavType.SUPPLY)).toEqual(['key1']);
    });

    it('should return null and remove invalid JSON', () => {
      mockCookies.get.mockReturnValue('invalid-json');
      expect(Storage.getExpandedTreeKey()).toBe(null);
      expect(mockCookies.remove).toHaveBeenCalledWith('expanded_tree_key');
    });
  });

  describe('horizon methods', () => {
    it('should set horizon', () => {
      Storage.setHorizon('60');
      expect(mockCookies.set).toHaveBeenCalledWith('horizon_key', '60');
    });

    it('should get horizon with default "30"', () => {
      mockCookies.get.mockReturnValue(undefined);
      expect(Storage.getHorizon()).toBe('30');
    });

    it('should get stored horizon', () => {
      mockCookies.get.mockReturnValue('60');
      expect(Storage.getHorizon()).toBe('60');
    });

    it('should set horizon index', () => {
      Storage.setHorizonIndex('2');
      expect(mockCookies.set).toHaveBeenCalledWith('horizon_index_key', '2');
    });

    it('should get horizon index with default "30"', () => {
      mockCookies.get.mockReturnValue(undefined);
      expect(Storage.getHorizonIndex()).toBe('30');
    });
  });

  describe('forecast branch methods', () => {
    it('should set forecast branch', () => {
      Storage.setForecastBranch('branch1');
      expect(mockCookies.set).toHaveBeenCalledWith('forecast_branch_key', 'branch1');
    });

    it('should get forecast branch', () => {
      mockCookies.get.mockReturnValue('branch1');
      expect(Storage.getForecastBranch()).toBe('branch1');
    });

    it('should return undefined when forecast branch does not exist', () => {
      mockCookies.get.mockReturnValue(undefined);
      expect(Storage.getForecastBranch()).toBeUndefined();
    });
  });

  describe('selected tree item ID methods', () => {
    it('should set selected tree item ID for DEMAND', () => {
      const value = 'item123';
      Storage.setSelectedTreeItemId(value, NavType.DEMAND);
      expect(mockCookies.set).toHaveBeenCalledWith('selected_tree_item_id_demand', JSON.stringify(value));
    });

    it('should set selected tree item ID for SUPPLY', () => {
      const value = 'item456';
      Storage.setSelectedTreeItemId(value, NavType.SUPPLY);
      expect(mockCookies.set).toHaveBeenCalledWith('selected_tree_item_id_supply', JSON.stringify(value));
    });

    it('should get selected tree item ID for DEMAND', () => {
      const value = JSON.stringify('item123');
      mockCookies.get.mockReturnValue(value);
      expect(Storage.getSelectedTreeItemId(NavType.DEMAND)).toBe('item123');
    });

    it('should fallback to legacy key when navType key does not exist', () => {
      mockCookies.get.mockImplementation((key: string) => {
        if (key === 'selected_tree_item_id_demand') return undefined;
        if (key === 'selected_tree_item_id') return JSON.stringify('legacy-item');
        return undefined;
      });
      expect(Storage.getSelectedTreeItemId(NavType.DEMAND)).toBe('legacy-item');
    });

    it('should return null and remove invalid JSON', () => {
      mockCookies.get.mockReturnValue('invalid-json');
      expect(Storage.getSelectedTreeItemId()).toBe(null);
      expect(mockCookies.remove).toHaveBeenCalledWith('selected_tree_item_id_demand');
    });
  });

  describe('selected tree item branches methods', () => {
    it('should set selected tree item branches', () => {
      const value = ['branch1', 'branch2'];
      Storage.setSelectedTreeItemBranches(value);
      expect(mockCookies.set).toHaveBeenCalledWith('selected_tree_item_branches', JSON.stringify(value));
    });

    it('should get selected tree item branches', () => {
      const value = JSON.stringify(['branch1', 'branch2']);
      mockCookies.get.mockReturnValue(value);
      expect(Storage.getSelectedTreeItemBranches()).toEqual(['branch1', 'branch2']);
    });

    it('should return null when branches do not exist', () => {
      mockCookies.get.mockReturnValue(undefined);
      expect(Storage.getSelectedTreeItemBranches()).toBe(null);
    });
  });

  describe('nav type methods', () => {
    it('should set nav type', () => {
      Storage.setNavType(NavType.SUPPLY);
      expect(mockCookies.set).toHaveBeenCalledWith('selected_nav_type', NavType.SUPPLY);
    });

    it('should get SUPPLY nav type', () => {
      mockCookies.get.mockReturnValue(NavType.SUPPLY);
      expect(Storage.getNavType()).toBe(NavType.SUPPLY);
    });

    it('should default to DEMAND when nav type is not SUPPLY', () => {
      mockCookies.get.mockReturnValue('other');
      expect(Storage.getNavType()).toBe(NavType.DEMAND);
    });

    it('should default to DEMAND when nav type does not exist', () => {
      mockCookies.get.mockReturnValue(undefined);
      expect(Storage.getNavType()).toBe(NavType.DEMAND);
    });
  });

  describe('granularity methods', () => {
    it('should set granularity', () => {
      Storage.setGranularity('w');
      expect(mockCookies.set).toHaveBeenCalledWith('granularity_key', 'w');
    });

    it('should get granularity with default "d"', () => {
      mockCookies.get.mockReturnValue(undefined);
      expect(Storage.getGranularity()).toBe('d');
    });

    it('should get stored granularity', () => {
      mockCookies.get.mockReturnValue('w');
      expect(Storage.getGranularity()).toBe('w');
    });

    it('should set granularity mode', () => {
      Storage.setGranularityMode('Manual');
      expect(mockCookies.set).toHaveBeenCalledWith('granularity_mode_key', 'Manual');
    });

    it('should get granularity mode with default "Auto"', () => {
      mockCookies.get.mockReturnValue(undefined);
      expect(Storage.getGranularityMode()).toBe('Auto');
    });
  });

  describe('forecast horizon and history depth methods', () => {
    it('should set forecast horizon', () => {
      Storage.setForecastHorizon('60');
      expect(mockCookies.set).toHaveBeenCalledWith('forecast_horizon', '60');
    });

    it('should get forecast horizon with default "30"', () => {
      mockCookies.get.mockReturnValue(undefined);
      expect(Storage.getForecastHorizon()).toBe('30');
    });

    it('should set history depth', () => {
      Storage.setHistoryDepth('20');
      expect(mockCookies.set).toHaveBeenCalledWith('history_depth', '20');
    });

    it('should get history depth with default "10"', () => {
      mockCookies.get.mockReturnValue(undefined);
      expect(Storage.getHistoryDepth()).toBe('10');
    });
  });

  describe('filter methods', () => {
    it('should set filter selected attributes for DEMAND', () => {
      const value = ['attr1', 'attr2'];
      Storage.setFilterSelectedAttributes(value, NavType.DEMAND);
      expect(mockCookies.set).toHaveBeenCalledWith('filter_selected_attributes', JSON.stringify(value));
    });

    it('should get filter selected attributes as Set', () => {
      const value = JSON.stringify(['attr1', 'attr2']);
      mockCookies.get.mockReturnValue(value);
      const result = Storage.getFilterSelectedAttributes();
      expect(result).toBeInstanceOf(Set);
      expect(Array.from(result)).toEqual(['attr1', 'attr2']);
    });

    it('should return empty Set when filter attributes do not exist', () => {
      mockCookies.get.mockReturnValue(undefined);
      const result = Storage.getFilterSelectedAttributes();
      expect(result).toBeInstanceOf(Set);
      expect(result.size).toBe(0);
    });

    it('should handle non-array values in filter attributes', () => {
      const value = JSON.stringify({ not: 'array' });
      mockCookies.get.mockReturnValue(value);
      const result = Storage.getFilterSelectedAttributes();
      expect(result).toBeInstanceOf(Set);
      expect(result.size).toBe(0);
    });

    it('should set filter values for SUPPLY', () => {
      const value = { key: 'value' };
      Storage.setFilterValues(value, NavType.SUPPLY);
      expect(mockCookies.set).toHaveBeenCalledWith('filter_values_supply', JSON.stringify(value));
    });

    it('should get filter values', () => {
      const value = JSON.stringify({ key: 'value' });
      mockCookies.get.mockReturnValue(value);
      expect(Storage.getFilterValues()).toEqual({ key: 'value' });
    });

    it('should return empty object when filter values do not exist', () => {
      mockCookies.get.mockReturnValue(undefined);
      expect(Storage.getFilterValues()).toEqual({});
    });

    it('should set filters applied flag', () => {
      Storage.setFiltersAppliedFlag(true, NavType.DEMAND);
      expect(mockCookies.set).toHaveBeenCalledWith('filters_applied_flag', 'true');
    });

    it('should get filters applied flag as boolean', () => {
      mockCookies.get.mockReturnValue('true');
      expect(Storage.getFiltersAppliedFlag()).toBe(true);
    });

    it('should return false when filters applied flag is not "true"', () => {
      mockCookies.get.mockReturnValue('false');
      expect(Storage.getFiltersAppliedFlag()).toBe(false);
    });
  });

  describe('clear method', () => {
    it('should remove all storage keys', () => {
      Storage.clear();
      expect(mockCookies.remove).toHaveBeenCalledTimes(29); // All keys in the clear array
    });
  });
});
