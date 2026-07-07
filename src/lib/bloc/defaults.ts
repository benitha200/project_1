import moment from 'moment';
import {
  IDemandPlanning,
  ISupplyChainPlanning,
  INode,
  TPredictionModel,
  IOptimization,
} from 'lib/typings';
import {
  DAILY_DATE_FORMAT,
  PERFORMANCE_CHOICES,
  PREDICTION_MODELS,
} from 'lib/utils/helpers/constants';
import { defaultHorizonSelection } from "../utils/helpers";

export const DEMAND_PLANNING_DEFAULT: IDemandPlanning = {
  loading: false,
  hasLoaded: false,
  horizon: defaultHorizonSelection().value,
  horizonRange: [
    moment().subtract(30, 'days').format(DAILY_DATE_FORMAT),
    moment().add(15, 'days').format(DAILY_DATE_FORMAT),
  ],
  performance: PERFORMANCE_CHOICES?.Machine?.value || 'Machine',
  data: {
    columns: [],
    rowData: [],
    accuracy: 0,
    metric: 'RMSE',
    consensus: {
      salesConsensus: [
        {
          name: PREDICTION_MODELS?.HWM?.value as TPredictionModel || 'HWM',
          accuracy: 0,
          RMSE: 0,
          forecast: {},
          description: PREDICTION_MODELS?.HWM?.name || 'Holt Winters multiplicative (HWM)',
        },
      ],
      plannerConsensus: [],
    },
    adjustments: {
      actualAdjts: {},
      plannerAdjts: {},
      salesAdjts: {},
    },
    model: {
      name: PREDICTION_MODELS?.HWM?.value as TPredictionModel || 'HWM',
      accuracy: 0,
      RMSE: 0,
      forecast: {},
              description: PREDICTION_MODELS?.HWM?.name || 'Holt Winters multiplicative (HWM)',
    },
    graphData: {
      labels: [],
      datasets: [{ label: 'Actual', data: [] }],
    },
  },
};

export const SUPPLY_CHAIN_PLANNING_DEFAULT: ISupplyChainPlanning = {
  loading: false,
  hasLoaded: false,
  horizonRange: [
    moment().subtract(30, 'days').format(DAILY_DATE_FORMAT),
    moment().add(15, 'days').format(DAILY_DATE_FORMAT),
  ],
  data: {
    columns: [],
    rowData: [],
  },
};

export const OPTIMIZATION_DEFAULT: IOptimization = {
  loading: false,
  hasLoaded: false,
  data: {
    columns: [],
    rowData: [],
  },
};

export const DEFAULT_SELECTED_NODE: Partial<INode> = {};

export const DEFAULT_SELECTION_KEYS = {
  analyticsKeys: '',
  sopKeys: '',
  fvaKeys: '',
  planningKeys: '',
  supplyKeys: '',
  supplyChainKeys: '',
  optimizationKeys: '',
};
