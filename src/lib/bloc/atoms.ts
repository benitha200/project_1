import { atom } from 'recoil';
import React from 'react';
import moment from 'moment';
import dayjs from 'dayjs';
import isoWeek from 'dayjs/plugin/isoWeek';
import weekday from 'dayjs/plugin/weekday';
import localeData from 'dayjs/plugin/localeData';
import {
  IErrorState,
  ITree,
  RowType,
  ISelectedKeys,
  ISop,
  TForecastTableType,
  IDemandPlanning,
  ISupplyChainPlanning,
  INode,
  IAnalyticsTableData,
  IMutateUserState,
  ISupplyPlanning,
  INotificationResponse,
  TForecastSelectionType, IFvaTableData, TGranularitySelectionType, IUserState, TSupportedNodes,
  IGranularityMode,
  ITheme,
  NavType,
  TAny,
  IOptimization,
} from "lib/typings";
import Storage from 'lib/utils/helpers/Storage';
import { getDefaultHorizonRange } from 'lib/utils/helpers';
import {
  DEFAULT_SELECTED_NODE,
  DEFAULT_SELECTION_KEYS,
  DEMAND_PLANNING_DEFAULT,
  OPTIMIZATION_DEFAULT,
  SUPPLY_CHAIN_PLANNING_DEFAULT,
} from './defaults';
import {
  MONTHLY_DATE_FORMAT
} from "../utils/helpers/constants";

dayjs.extend(isoWeek);
dayjs.extend(weekday);
dayjs.extend(localeData);

export const themeState = atom<ITheme>({
  key: 'theme',
  default: (() => {
    try {
      return Storage.getTheme() as ITheme || 'light';
    } catch {
      return 'light';
    }
  })(),
});

export const TreeDataState = atom<{
  treeData: ITree[];
  treeDataResponse: Array<Record<string, TAny>>;
  allKeys: React.Key[];
  loading?: boolean;
  hasLoaded?: boolean;
  navType?: NavType | null;
}>({
  key: 'treeData',
  default: {
    treeData: [],
    treeDataResponse: [],
    allKeys: [],
    loading: false,
    hasLoaded: false,
    navType: null,
  },
});

export const AnalyticsDataState = atom<{
  loading: boolean;
  hasLoaded: boolean;
  data: RowType[];
}>({
  key: 'analyticsData',
  default: { loading: false, hasLoaded: false, data: [] },
});

export const FvaDataState = atom<{
  loading: boolean;
  hasLoaded: boolean;
  data: RowType[];
}>({
  key: 'fvaData',
  default: { loading: false, hasLoaded: false, data: [] },
});

export const selectedKeysState = atom<ISelectedKeys>({
  key: 'selectedKeys',
  default: DEFAULT_SELECTION_KEYS,
});

export const OptimizationSelectedKeysState = atom<ISelectedKeys>({
  key: 'optimizationSelectedKeys',
  default: DEFAULT_SELECTION_KEYS,
});

export const expandedKeysState = atom<ISelectedKeys>({
  key: 'expandedKeys',
  default: DEFAULT_SELECTION_KEYS,
});

// Tree keys state per navType (for demand and supply)
// Initialize with empty arrays to prevent hydration errors (storage is client-side only)
export const TreeSelectedKeysState = atom<{
  [NavType.DEMAND]: React.Key[];
  [NavType.SUPPLY]: React.Key[];
}>({
  key: 'treeSelectedKeys',
  default: {
    [NavType.DEMAND]: [],
    [NavType.SUPPLY]: [],
  },
});

export const TreeExpandedKeysState = atom<{
  [NavType.DEMAND]: React.Key[];
  [NavType.SUPPLY]: React.Key[];
}>({
  key: 'treeExpandedKeys',
  default: {
    [NavType.DEMAND]: [],
    [NavType.SUPPLY]: [],
  },
});

export const HorizonRangeDataState = atom<string[]>({
  key: 'horizonRangeData',
  default: getDefaultHorizonRange(),
});

// Demand Planning uses its own horizon range so it doesn't affect Analytics/FVA.
export const DemandHorizonRangeDataState = atom<string[]>({
  key: 'demandHorizonRangeData',
  default: getDefaultHorizonRange(),
});

// New state specifically for supply chain module
export const HorizonSupplyRangeDataState = atom<string[]>({
  key: 'horizonSupplyRangeData',
  default: getDefaultHorizonRange(),
});

export const HorizonOptimizationRangeDataState = atom<string[]>({
  key: 'horizonOptimizationRangeData',
  default: getDefaultHorizonRange(),
});

export const HorizonRangeState = atom<string[]>({
  key: 'horizonRange',
  default: [],
});

export const ErrorsState = atom<IErrorState>({
  key: 'error',
  default: {
    data: {
      error: null,
      message: null,
      action: null,
    },
    isServerDown: false,
  },
});

export const SopState = atom<ISop>({
  key: 'sop',
  default: {
    hasLoaded: false,
    fiscalData: [],
    currentYear: moment().format('YYYY-MM-DD'),
    projectionData: [],
    graphSop: { datasets: [] },
  },
});

export const GranularitySelectionType = atom<TGranularitySelectionType>({
  key: 'GranularitySelectionType',
  default: (() => {
    // js-cookie is client-only; during SSR/hydration we must not rely on it.
    // Fallback to 'd' and let client components sync from Storage.
    try {
      if (typeof window === 'undefined') return 'd';
      return (Storage.getGranularity() as TGranularitySelectionType) || 'd';
    } catch {
      return 'd';
    }
  })(),
});

export const ForecastSelectionType = atom<TForecastSelectionType>({
  key: 'ForecastSelectionType',
  default: 'statistical_forecast',
});

export const ForecastAnalyticsType = atom<TForecastTableType>({
  key: 'ForecastAnalyticsType',
  default: 'over_items',
});

export const DemandPlanningState = atom<IDemandPlanning>({
  key: 'DemandPlanning',
  default: DEMAND_PLANNING_DEFAULT,
});

export const SupplyChainPlanningState = atom<ISupplyChainPlanning>({
  key: 'SupplyChainPlanning',
  default: SUPPLY_CHAIN_PLANNING_DEFAULT,
});

export const OptimizationState = atom<IOptimization>({
  key: 'Optimization',
  default: OPTIMIZATION_DEFAULT,
});

// IDR State - shares horizon with Supply
export interface IIdrState {
  loading: boolean;
  hasLoaded: boolean;
  coverageReportData: any | null;
  peggingData: any | null;
  peggingPagination: {
    count: number;
    next: string | null;
    previous: string | null;
  } | null;
}

const IDR_DEFAULT: IIdrState = {
  loading: false,
  hasLoaded: false,
  coverageReportData: null,
  peggingData: null,
  peggingPagination: null,
};

export const IdrState = atom<IIdrState>({
  key: 'IdrState',
  default: IDR_DEFAULT,
});

export const SelectedNode = atom<{
  [key in TSupportedNodes]: Partial<INode>;
}>({
  key: 'selectedNode',
  default: {
    analyticsNode: DEFAULT_SELECTED_NODE,
    planningNode: DEFAULT_SELECTED_NODE,
    sopNode: DEFAULT_SELECTED_NODE,
    fvaNode: DEFAULT_SELECTED_NODE,
    supplyNode: DEFAULT_SELECTED_NODE,
    supplyChainNode: DEFAULT_SELECTED_NODE,
    optimizationNode: DEFAULT_SELECTED_NODE,
  },
});

export const AnalyticsTableData = atom<IAnalyticsTableData>({
  key: 'analyticsTableData',
  default: {
    actualRow: {} as RowType,
    forecastRows: [] as RowType[],
    historyRows: [] as RowType[],
    leadRow: {} as RowType | undefined,
    metricRows: [] as RowType[] | undefined,
    dataLoaded: false,
    forecastEvol: {},
  },
});

export const FvaTableData = atom<IFvaTableData>({
  key: 'fvaTableData',
  default: {
    actualRow: {} as RowType,
    statForecastRow: {} as RowType,
    plannerForecastRow: {} as RowType,
    salesRepForecastRow: {} as RowType,
    statMapeRow: {} as RowType,
    plannerMapeRow: {} as RowType,
    salesRepMapeRow: {} as RowType,
    salesRepFvaRow: {} as RowType,
    plannerFvaRow: {} as RowType,
    dataLoaded: false,
  },
});

export const UsersState = atom<IMutateUserState>({
  key: 'usersState',
  default: {
    loading: false,
    showDetails: false,
    hasLoaded: false,
    currentUser: {},
    isCreate: false,
    isEdit: false,
    users: [],
  },
});

export const UserState = atom<IUserState>({
  key: 'userState',
  default: {
    loading: false,
    showDetails: false,
    hasLoaded: false,
    currentUser: {},
    isEdit: false,
  },
});

export const CollapseSider = atom<boolean>({
  key: 'collapseSider',
  default: false,
});

export const SupplyPlanningState = atom<ISupplyPlanning>({
  key: 'supplyPlanningState',
  default: {
    loading: true,
    hasLoaded: false,
    unit: 0,
    dateFilter: [
      moment().format(MONTHLY_DATE_FORMAT),
      moment().add(3, 'months').format(MONTHLY_DATE_FORMAT),
    ],
    currentChart: 0,
    supplies: {
      items: 1,
      months: [],
      weeks: [],
      days: [],
    },
  },
});

export const NotificationState = atom<INotificationResponse>({
  key: 'notification',
  default: {
    loading: false,
    items: 0,
    data: [],
  },
})

export const LagSelectionState = atom<number>({
  key: 'lagSelectionState',
  default: 1,
});

export const GranularityModeState = atom<IGranularityMode>({
  key: 'appGranularityModeState',
  default: (() => {
    try {
      return Storage.getGranularityMode() as IGranularityMode || 'Auto';
    } catch {
      return 'Auto';
    }
  })(),
});

export const HistoryLengthState = atom<number>({
  key: "appHistoryLengthState",
  default: 3,
});

// Authentication state atom
export const AuthState = atom<{
  isAuthenticated: boolean;
  user: any;
  loading: boolean;
}>({
  key: 'authState',
  default: {
    isAuthenticated: false, // Will be set by useAuthSync after checking
    user: null,
    loading: true, // Start with loading true to show loading screen during initial auth check
  },
});

// State for selected item IDs in supply chain planning
export const SupplySelectedItemIdsState = atom<string[]>({
  key: 'supplySelectedItemIds',
  default: [],
});