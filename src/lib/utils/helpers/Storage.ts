import Cookies from 'js-cookie';
import keys from '../configs/keys';
import { ITheme, NavType, TAny } from "../../typings";

class Storage {
  static get(key: string) {
    return Cookies.get(key) || null;
  }

  static set(key: string, value: TAny) {
    Cookies.set(key, typeof value === 'string' ? value : JSON.stringify(value));
  }

  static remove(key: string) {
    Cookies.remove(key);
  }

  static setTheme(value: ITheme) {
    Cookies.set(keys.THEME_KEY as string, value);
  }

  static getTheme() {
    return Cookies.get(keys.THEME_KEY as string) as ITheme || 'light';
  }

  static setAccessToken(value: string) {
    // Store token without cookie expiration - let JWT token's own expiration handle it
    Cookies.set(keys.TOKEN_STORAGE_KEY as string, value);
  }

  static getAccessToken() {
    return Cookies.get(keys.TOKEN_STORAGE_KEY as string) || null;
  }

  static removeAccessToken() {
    Cookies.remove(keys.TOKEN_STORAGE_KEY as string);
  }

  static setRefreshToken(value: string) {
    Cookies.set(keys.REFRESH_TOKEN_STORAGE_KEY as string, value);
  }

  static getRefreshToken() {
    return Cookies.get(keys.REFRESH_TOKEN_STORAGE_KEY as string) || null;
  }

  static setTreeSelection(value: TAny, navType: NavType = NavType.DEMAND) {
    const storageKey = navType === NavType.SUPPLY ? keys.TREE_SELECTION_KEY_SUPPLY : keys.TREE_SELECTION_KEY;
    Cookies.set(storageKey as string, value);
  }

  static getTreeSelection(navType: NavType = NavType.DEMAND) {
    const storageKey = navType === NavType.SUPPLY ? keys.TREE_SELECTION_KEY_SUPPLY : keys.TREE_SELECTION_KEY;
    const key = Cookies.get(storageKey as string);
    return key && key !== 'undefined' ? JSON.parse(key) : null;
  }

  static setSelectedTreeKey(value: TAny, navType: NavType = NavType.DEMAND) {
    const storageKey = navType === NavType.SUPPLY ? keys.SELECTED_TREE_KEY_SUPPLY : keys.SELECTED_TREE_KEY;
    Cookies.set(storageKey as string, value);
  }

  static getSelectedTreeKey(navType: NavType = NavType.DEMAND) {
    const storageKey = navType === NavType.SUPPLY ? keys.SELECTED_TREE_KEY_SUPPLY : keys.SELECTED_TREE_KEY;
    const key = Cookies.get(storageKey as string);
    if (!key || key === 'undefined') return null;
    try {
      return JSON.parse(key);
    } catch (e) {
      // If stored value is invalid JSON, clear it and return null
      Cookies.remove(storageKey as string);
      return null;
    }
  }

  static setExpandedTreeKey(value: TAny, navType: NavType = NavType.DEMAND) {
    const storageKey = navType === NavType.SUPPLY ? keys.EXPANDED_TREE_KEY_SUPPLY : keys.EXPANDED_TREE_KEY;
    Cookies.set(storageKey as string, value);
  }

  static getExpandedTreeKey(navType: NavType = NavType.DEMAND) {
    const storageKey = navType === NavType.SUPPLY ? keys.EXPANDED_TREE_KEY_SUPPLY : keys.EXPANDED_TREE_KEY;
    const key = Cookies.get(storageKey as string);
    if (!key || key === 'undefined') return null;
    try {
      return JSON.parse(key);
    } catch (e) {
      // If stored value is invalid JSON, clear it and return null
      Cookies.remove(storageKey as string);
      return null;
    }
  }

  static setHorizon(value: TAny) {
    Cookies.set(keys.HORIZON_KEY as string, value);
  }

  static getHorizon() {
    return Cookies.get(keys.HORIZON_KEY as string) || '30';
  }

  static setHorizonIndex(value: TAny) {
    Cookies.set(keys.HORIZON_INDEX_KEY as string, value);
  }

  static getHorizonIndex() {
    return Cookies.get(keys.HORIZON_INDEX_KEY as string) || '30';
  }

  static setForecastBranch(value: TAny) {
    Cookies.set(keys.FORECAST_BRANCH_KEY as string, value);
  }

  static getForecastBranch() {
    return Cookies.get(keys.FORECAST_BRANCH_KEY as string);
  }

  static setSelectedTreeItemId(value: TAny, navType: NavType = NavType.DEMAND) {
    const storageKey = navType === NavType.SUPPLY ? keys.SELECTED_TREE_ITEM_ID_SUPPLY : keys.SELECTED_TREE_ITEM_ID_DEMAND;
    Cookies.set(storageKey as string, JSON.stringify(value));
    // Don't overwrite the legacy key - it's for backward compatibility only
    // Each navType maintains its own selected ID independently
  }

  static getSelectedTreeItemId(navType: NavType = NavType.DEMAND) {
    const storageKey = navType === NavType.SUPPLY ? keys.SELECTED_TREE_ITEM_ID_SUPPLY : keys.SELECTED_TREE_ITEM_ID_DEMAND;
    const key = Cookies.get(storageKey as string);
    if (key && key !== 'undefined') {
      try {
        return JSON.parse(key);
      } catch (e) {
        Cookies.remove(storageKey as string);
        return null;
      }
    }
    // Fallback to legacy key for backward compatibility
    const legacyKey = Cookies.get(keys.SELECTED_TREE_ITEM_ID as string);
    return legacyKey && legacyKey !== 'undefined' ? JSON.parse(legacyKey) : null;
  }

  static setSelectedTreeItemBranches(value: TAny) {
    Cookies.set(keys.SELECTED_TREE_ITEM_BRANCHES as string, JSON.stringify(value));
  }

  static getSelectedTreeItemBranches() {
    const key = Cookies.get(keys.SELECTED_TREE_ITEM_BRANCHES as string);
    return key && key !== 'undefined' ? JSON.parse(key) : null;
  }

  static setNavType(value: NavType) {
    Cookies.set(keys.SELECTED_NAV_TYPE as string, value);
  }

  static getNavType(): NavType {
    const value = Cookies.get(keys.SELECTED_NAV_TYPE as string);
    return value === NavType.SUPPLY ? NavType.SUPPLY : NavType.DEMAND;
  }

  static setGranularity(value: string) {
    Cookies.set(keys.GRANULARITY_KEY as string, value);
  }

  static getGranularity() {
    return Cookies.get(keys.GRANULARITY_KEY as string) || 'd';
  }

  static setGranularityMode(value: string) {
    Cookies.set(keys.GRANULARITY_MODE_KEY as string, value);
  }

  static getGranularityMode() {
    return Cookies.get(keys.GRANULARITY_MODE_KEY as string) || 'Auto';
  }

  // forecast_horizon, history_depth, forecast_branch

  static setForecastHorizon(value: string) {
    Cookies.set(keys.FORECAST_HORIZON_KEY as string, value);
  }

  static getForecastHorizon() {
    return Cookies.get(keys.FORECAST_HORIZON_KEY as string) || '30';
  }

  static setHistoryDepth(value: string) {
    Cookies.set(keys.HISTORY_DEPTH_KEY as string, value);
  }

  static getHistoryDepth() {
    return Cookies.get(keys.HISTORY_DEPTH_KEY as string) || '10';
  }

  static removeRefreshToken() {
    Cookies.remove(keys.REFRESH_TOKEN_STORAGE_KEY as string);
  }

  static setFilterSelectedAttributes(value: TAny, navType: NavType = NavType.DEMAND) {
    const storageKey = navType === NavType.SUPPLY ? keys.FILTER_SELECTED_ATTRIBUTES_SUPPLY : keys.FILTER_SELECTED_ATTRIBUTES;
    Cookies.set(storageKey as string, JSON.stringify(value));
  }

  static getFilterSelectedAttributes(navType: NavType = NavType.DEMAND): Set<string> {
    const storageKey = navType === NavType.SUPPLY ? keys.FILTER_SELECTED_ATTRIBUTES_SUPPLY : keys.FILTER_SELECTED_ATTRIBUTES;
    const value = Cookies.get(storageKey as string);
    if (!value || value === 'undefined') return new Set();
    try {
      const parsed = JSON.parse(value);
      return new Set(Array.isArray(parsed) ? parsed : []);
    } catch (e) {
      Cookies.remove(storageKey as string);
      return new Set();
    }
  }

  static setFilterValues(value: TAny, navType: NavType = NavType.DEMAND) {
    const storageKey = navType === NavType.SUPPLY ? keys.FILTER_VALUES_SUPPLY : keys.FILTER_VALUES;
    Cookies.set(storageKey as string, JSON.stringify(value));
  }

  static getFilterValues(navType: NavType = NavType.DEMAND): { [key: string]: string } {
    const storageKey = navType === NavType.SUPPLY ? keys.FILTER_VALUES_SUPPLY : keys.FILTER_VALUES;
    const value = Cookies.get(storageKey as string);
    if (!value || value === 'undefined') return {};
    try {
      return JSON.parse(value) || {};
    } catch (e) {
      Cookies.remove(storageKey as string);
      return {};
    }
  }

  static setFiltersAppliedFlag(value: boolean, navType: NavType = NavType.DEMAND) {
    const storageKey = navType === NavType.SUPPLY ? keys.FILTERS_APPLIED_FLAG_SUPPLY : keys.FILTERS_APPLIED_FLAG;
    Cookies.set(storageKey as string, String(value));
  }

  static getFiltersAppliedFlag(navType: NavType = NavType.DEMAND): boolean {
    const storageKey = navType === NavType.SUPPLY ? keys.FILTERS_APPLIED_FLAG_SUPPLY : keys.FILTERS_APPLIED_FLAG;
    const value = Cookies.get(storageKey as string);
    return value === 'true';
  }

  /** Clears all persisted supply navigator state (filters + tree). For logout or full reset — do not call on sidebar mount. */
  static clearSupplyNavigatorSession() {
    [
      keys.TREE_SELECTION_KEY_SUPPLY,
      keys.SELECTED_TREE_KEY_SUPPLY,
      keys.EXPANDED_TREE_KEY_SUPPLY,
      keys.SELECTED_TREE_ITEM_ID_SUPPLY,
      keys.FILTER_SELECTED_ATTRIBUTES_SUPPLY,
      keys.FILTER_VALUES_SUPPLY,
      keys.FILTERS_APPLIED_FLAG_SUPPLY,
    ].forEach((key) => Cookies.remove(key as string));
  }

  /** Supply tree cookies only (not filters). Call when filter scope changes so stale selection is not restored from cookies. */
  static clearSupplyPersistedTreeKeys() {
    [
      keys.TREE_SELECTION_KEY_SUPPLY,
      keys.SELECTED_TREE_KEY_SUPPLY,
      keys.EXPANDED_TREE_KEY_SUPPLY,
      keys.SELECTED_TREE_ITEM_ID_SUPPLY,
    ].forEach((key) => Cookies.remove(key as string));
  }

  static clear() {
    [
      keys.USER_EMAIL,
      keys.USER_ID,
      keys.USER_ROLE_STORAGE,
      keys.TOKEN_STORAGE_KEY,
      keys.REFRESH_TOKEN_STORAGE_KEY,
      keys.TREE_SELECTION_KEY,
      keys.TREE_SELECTION_KEY_SUPPLY,
      keys.SELECTED_TREE_KEY,
      keys.EXPANDED_TREE_KEY,
      keys.SELECTED_TREE_KEY_SUPPLY,
      keys.EXPANDED_TREE_KEY_SUPPLY,
      keys.HORIZON_KEY,
      keys.HORIZON_INDEX_KEY,
      keys.SELECTED_TREE_ITEM_ID,
      keys.SELECTED_TREE_ITEM_ID_DEMAND,
      keys.SELECTED_TREE_ITEM_ID_SUPPLY,
      keys.SELECTED_TREE_ITEM_BRANCHES,
      keys.SELECTED_NAV_TYPE,
      keys.GRANULARITY_KEY,
      keys.GRANULARITY_MODE_KEY,
      keys.FORECAST_HORIZON_KEY,
      keys.HISTORY_DEPTH_KEY,
      keys.FORECAST_BRANCH_KEY,
      keys.FILTER_SELECTED_ATTRIBUTES,
      keys.FILTER_SELECTED_ATTRIBUTES_SUPPLY,
      keys.FILTER_VALUES,
      keys.FILTER_VALUES_SUPPLY,
      keys.FILTERS_APPLIED_FLAG,
      keys.FILTERS_APPLIED_FLAG_SUPPLY,
    ].forEach((key) => Cookies.remove(key as string));
  }
}

export default Storage;
