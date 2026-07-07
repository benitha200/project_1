import { ElementType, Key, ReactNode } from "react";

export default interface IRoute {
  path: string | string[];
  name: string;
  exact: boolean;
  secured?: boolean;
  roles?: string[];
  component: ElementType;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type TAny = any;

export enum NavType {
  DEMAND = 'demand',
  SUPPLY = 'supply',
}
export interface ITree {
  switcherIcon?: ReactNode;
  key: string;
  type: string;
  entityType?: string | null; // Entity type from API (Product, Location, Customer)
  attributeName?: string; // Attribute name extracted from type
  title: Element;
  name: string;
  parent?: { key: string, type: string, name: string, entityType?: string | null };
  icon?: ReactNode;
  selected?: boolean;
  disabled?: boolean;
  children?: ITree[];
}

export interface INode {
  key: string;
  type: string;
  title: string;
  name: string;
  parent: object | null;
  children: string;
}

export interface RowType {
  key: string;
  [key: string]:
  | string
  | boolean
  | number
  | Record<string, string | number | boolean>
  | JSX.Element
  | (() => void)
  | ((record: any) => {
    record: any;
    editable: any;
    dataIndex: string;
    title: string;
    requireMessage: string;
    className: string;
    handleSave: (row: any) => void;
    loading: boolean;
  })
  | RowType[];
}

export interface IErrorState {
  data?: {
    error: string | null
    message: string | React.ReactNode | null
    action?: string | null
  };
  isServerDown?: boolean;
  isTreeSelected?: boolean;
  isRetry?: boolean;
}

export type ITheme = 'light' | 'dark';

export type TSupportedKeys =
  | 'analyticsKeys'
  | 'sopKeys'
  | 'fvaKeys'
  | 'planningKeys'
  | 'supplyKeys'
  | 'supplyChainKeys'
  | 'optimizationKeys';

export type TSupportedNodes =
  | 'analyticsNode'
  | 'sopNode'
  | 'fvaNode'
  | 'planningNode'
  | 'supplyNode'
  | 'supplyChainNode'
  | 'optimizationNode';


export type ISelectedKeys = { [key in TSupportedKeys]: string; };

export type ISelectedNode = { [key in TSupportedNodes]: Key; };

export interface IDataset {
  type: 'line' | 'bar';
  label: string;
  fill?: boolean;
  pointRadius?: number;
  data: (Record<string, number> | string)[];
  backgroundColor?: string;
  borderColor?: string;
}

export interface IGraphData {
  datasets: IDataset[];
}

export interface TDataset {
  label: 'Actual' | 'Model' | 'Forecast' | string;
  data: Record<string, number> | number[];
  borderColor?: string;
  backgroundColor?: string;
}

export interface IChartLine {
  labels?: string[];
  datasets: TDataset[];
}

export interface IChartLineProps {
  data: IChartLine;
  loading?: boolean;
}

export interface IChartLineDataProps {
  name: string;
  Actual: Record<string, number>;
  Model: Record<string, number>;
  Forecast: Record<string, number>;
}

export interface ISop {
  hasLoaded: boolean;
  currentYear: string;
  fiscalData: { [key: string]: number | string }[];
  projectionData: { [key: string]: number | string }[];
  graphSop: IGraphData;
}

export const dailyHorizon = [15, 30, 60, 90]
export const weeklyHorizon = [4, 6, 8, 12]
export const monthlyHorizon = [3, 6, 12, 18]

export type TGranularityDateFormatDisplay = 'YYYY-MMM-DD' | 'MMM-DD' | 'YYYY-MMM';

export type TGranularityDateFormat = 'YYYY-MM-DD' | 'MM-DD' | 'YYYY-MM';

export type TGranularityTypeDay = 'day' | 'week' | 'month';
export type TGranularityType = 'date' | 'week' | 'month';
export type TGranularitySelectionType = 'daily' | 'weekly' | 'm' | string;

export type TForecastSelectionType = 'statistical_forecast' | 'external_forecast';
export type TForecastTableType = 'over_items' | 'over_history' | 'forecast_value_added';

export type TErrorMeasure = 'RMSE' | 'MAPE' | 'wMAPE';

export type ITemplateGranularity = {
  actual: { path: string, name: string },
  forecast: { path: string, name: string },
  budget: { path: string, name: string },
}

export type TPredictionModel =
  | 'MA'
  | 'ARIMA'
  | 'SARIMA'
  | 'ES'
  | 'SES'
  | 'HWA'
  | 'HWM'
  | 'C-TSP';

export interface IModel {
  accuracy: number;
  description: string;
  forecast: Record<string, number>;
  name: TPredictionModel;
  RMSE: number;
}

export interface ICycle {
  date: string;
  done: boolean;
}

export interface IDemandResponse {
  sales_orders: Record<string, number>;
  sales_orders_adj: Record<string, number>;
  planner_adj: Record<string, number>;
  sales_adj: Record<string, number>;
  external_forecast: Record<string, number>;
  planner_consensus: IModel[];
  sales_consensus: IModel[];
  statistical: IModel;
  cycle: ICycle;
  best_model: TPredictionModel;
  model: IModel;
  models: IModel[];
}

export interface IAdjustments {
  actualAdjts: Record<string, number>;
  plannerAdjts: Record<string, number>;
  salesAdjts: Record<string, number>;
}

export interface IConsensus {
  salesConsensus: IModel[];
  plannerConsensus: IModel[];
}

export interface IDemandPlanning {
  loading?: boolean;
  hasLoaded: boolean;
  horizon: number;
  horizonRange: string[];
  performance: string;
  data: {
    columns?: {
      title: string;
      dataIndex: string;
      key: string;
      editable: boolean;
    }[];
    rowData?: {
      key: string;
      row_title: string;
    }[];
    actual?: Record<string, number>;
    externalForecast?: Record<string, number>;
    adjustments: IAdjustments;
    consensus: IConsensus;
    graphData: IChartLine;
    accuracy?: number;
    metric?: TErrorMeasure;
    best_model?: TPredictionModel;
    model?: IModel;
    cycle?: ICycle;
    statistical?: IModel;
    models?: IModel[];
  };
}

export interface IAnalyticsTableData {
  actualRow: RowType;
  forecastRows: RowType[];
  historyRows: RowType[];
  leadRow?: RowType;
  metricRows?: RowType[];
  dataLoaded: boolean;
  forecastEvol: object;
}

export interface IFvaTableData {
  actualRow: RowType;
  statForecastRow: RowType;
  plannerForecastRow: RowType;
  salesRepForecastRow: RowType;
  statMapeRow: RowType;
  plannerMapeRow: RowType;
  salesRepMapeRow: RowType;
  salesRepFvaRow: RowType;
  plannerFvaRow: RowType;
  dataLoaded: boolean;
}

export interface IUserTableData {
  key?: string;
  user_id?: number;
  info: {
    firstName: string;
    lastName: string;
    avatarUrl?: string;
  };
  role: string;
  email: string;
  location?: string;
  phone?: string;
}

export interface IUserData {
  id?: number;
  first_name: string;
  last_name: string;
  username: string;
  profile_image?: string;
  role: string;
  email: string;
  is_staff?: string;
}

export interface IMutateUserState {
  currentUser: Partial<IUserTableData>;
  isCreate: boolean;
  isEdit: boolean;
  hasLoaded: boolean;
  loading: boolean;
  showDetails: boolean;
  users: IUserTableData[];
}
export interface IUserState {
  currentUser: Partial<IUserData>;
  isEdit: boolean;
  hasLoaded: boolean;
  loading: boolean;
  showDetails: boolean;
}

export type TPerformanceCheckers = 'Planner' | 'Sales' | 'Machine';

export type TUserRoles = 'Admin' | 'Planner' | 'Sales';

export type TSupplyPlanning = {
  items: number;
  months: {
    title: string;
    load: number;
  }[];
  weeks: {
    title: string;
    load: number;
    months: string[];
  }[];
  days: {
    title: string;
    load: number;
    week: string;
    month: string;
    day: string;
  }[];
};
export interface ISupplyPlanning {
  dateFilter: [string, string];
  currentChart: number;
  supplies: TSupplyPlanning;
  loading: boolean;
  hasLoaded: boolean;
  unit: number;
}

// Supply Planning Row Types
export interface ISupplyPlanningRow {
  key: string;
  row_title: string;
  initial?: number;
  d1?: number;
  d2?: number;
  d3?: number;
  d4?: number;
  d5?: number;
  d6?: number;
  d7?: number;
  d8?: number;
  d9?: number;
  editable?: boolean;
  className?: string;
  alert?: string;
}

export interface ISupplyPlanningParameters {
  moq: number;
  rounding: number;
  lot_size_procedure: string;
  // Legacy field for backward compatibility with older planning parameters
  lot_size_policy?: string;
  planning_strategy?: 'Make to stock' | 'Make to order' | 'Engineer to order';
  lot_size_period: {
    d?: number;
    w?: number;
    m?: number;
  };
  forecast_consumption_direction?: 'forward' | 'backward' | 'both';
  forecast_consumption_logic?: {
    d?: number;
    w?: number;
    m?: number;
  };
  fixed_safety_stock: number | null;
  safety_stock_coverage?: {
    d?: number;
    w?: number;
    m?: number;
  };
  safety_time: {
    d?: number;
    w?: number;
    m?: number;
  };
  lead_time: {
    d?: number;
    w?: number;
    m?: number;
  };
  alerts?: {
    critical?: number | null;
    low?: number | null;
    good?: number | null;
  };
  min_stock?: number | null;
  max_stock?: number | null;
  // Legacy/computed fields for backward compatibility
  lotsize?: string;
  planningTimeFence?: number;
  safety_stock?: number | null; // Legacy field for backward compatibility
}

export interface ISupplyPlanningData {
  demand: {
    forecast: ISupplyPlanningRow;
    salesOrders: ISupplyPlanningRow;
    totalDemand: ISupplyPlanningRow;
  };
  receipts: {
    plannedReceipts: ISupplyPlanningRow;
    confirmedReceipts: ISupplyPlanningRow;
    totalReceipts: ISupplyPlanningRow;
  };
  inventory: {
    projectedInventory: ISupplyPlanningRow;
    daysCoverage: ISupplyPlanningRow;
  };
  parameters: ISupplyPlanningParameters;
  initialInventory: number;
}

export interface ISupplyChainPlanning {
  loading: boolean;
  hasLoaded: boolean;
  horizonRange: string[];
  data: {
    columns: Array<{
      key: string;
      title?: string;
      dataIndex: string;
      fixed?: 'left' | 'right';
      editable?: boolean;
      render?: (value: any, record: any) => any;
      onCell?: (record: any) => any;
      onHeaderCell?: (record: any) => any;
    }>;
    rowData: Array<{
      key: string;
      row_title: string;
      editable?: boolean;
      className?: string;
      initial?: number | null;
      [dateKey: string]: string | boolean | number | null | undefined;
    }>;
    exelData?: IMpsProduct;
    adjustments?: {
      planned_receipt?: Record<string, number | string | null | undefined>;
    };
  };
}

export interface IOptimization {
  loading: boolean;
  hasLoaded: boolean;
  data: {
    columns: Array<{
      key: string;
      title?: string;
      dataIndex: string;
    }>;
    rowData: Array<{
      key: string;
      row_title: string;
      className?: string;
      [dateKey: string]: string | boolean | number | null | undefined;
    }>;
  };
}

export type INotificationType = 'AC' | 'FO' | 'BU';
export type INotificationStatus = 'PR' | 'PA' | 'CU';
export type IGranularityMode = 'Auto' | 'Manual' | string;

export interface INotification {
  id: string;
  file_name: string;
  upload_type: INotificationType;
  status: INotificationStatus;
  created_at: string;
}
export interface INotificationResponse {
  loading: boolean,
  items: number,
  data?: INotification[];
}

export interface IHorizon {
  value: number;
  name?: string;
}

export interface IHorizonData {
  loading: boolean;
  selected: IHorizon;
  horizon: IHorizon[];
}

export interface IResponseAccuracyData {
  sales_orders: { [key: string]: number; };
  forecast: { [key: string]: number; };
  leads: { [key: string]: number; };
  metrics: {
    MAE: { [key: string]: string; };
    BIAS: { [key: string]: string; };
    RMSE: { [key: string]: string; };
    MAPE: { [key: string]: string; };
    wMAPE: { [key: string]: string; };
  };
}

export interface IResponseFvaData {
  sales_orders: { [key: string]: number; };
  statistical_forecast: { [key: string]: number; };
  planner_forecast: { [key: string]: number; };
  sales_rep_forecast: { [key: string]: number; };
  statistical_mape: { [key: string]: string; };
  planner_mape: { [key: string]: string; };
  sales_rep_mape: { [key: string]: string; };
  fva_sales_rep_mape: { [key: string]: string; };
  fva_planner_mape: { [key: string]: string; };
}

export interface IResponseWaterfallData {
  sales_orders: { [key: string]: number; };
  forecast: { [key: string]: { [key: string]: number; }; };
  leads: { [key: string]: number; };
  metrics: {
    MAE: { [key: string]: string; };
    BIAS: { [key: string]: string; };
    RMSE: { [key: string]: string; };
    MAPE: { [key: string]: string; };
    wMAPE: { [key: string]: string; };
  };
}

export type IPayloadProps = {
  made_on?: unknown,
  branch_values: object,
  item: string,
  reference?: string,
  data: unknown,
  file_name?: string,
  chunk_info?: {
    chunk_index: number,
    total_chunks: number,
    date_range: {
      start: string,
      end: string
    }
  }
}

export type IChunkedPayloadResult = {
  isChunked: true;
  chunks: IPayloadProps[][];
  chunkInfo: {
    totalChunks: number;
    dateRanges: Array<{
      start: string;
      end: string;
    }>;
  };
}

export type IRegularPayloadResult = {
  isChunked: false;
  data: IPayloadProps[];
}

export type IPayloadResult = IChunkedPayloadResult | IRegularPayloadResult;

export type IFileStatus = {
  isUploading: boolean;
  percent: number;
  status: 'normal' | 'success' | 'exception' | 'active';
}

export type IDuplicate = {
  items: IPayloadProps[];
  options: TAny;
}

export type PropGranularity = {
  key?: string;
  icon?: JSX.Element;
  title?: string;
  format?: string;
  index?: string;
  selected?: boolean;
  loading?: boolean;
  disabled?: boolean;
  onSelect?: (key: string) => void;
}

export interface GranularityItem {
  icon?: JSX.Element;
  title?: string;
  format?: string;
  index?: string;
}

export interface ForecastHorizonProps {
  title?: string;
  format?: string;
  index?: string;
  selected?: boolean;
  disable?: boolean;
  onSelect?: (key: string) => void;
}

export interface ITreeGranularity {
  id?: number,
  name?: string,
  branches?: string[],
  is_empty?: boolean
}

export interface DeleteNavigatorProps {
  visible: boolean,
  id?: number,
  name?: string
}

export interface INavigator {
  id: number;
  name: string;
  granularity: string;
  forecast_horizon: number;
  history_depth: number;
  forecast_branch?: string | null;
  has_data: boolean;
  branches: string[];
  nav_type?: NavType;
  is_selected?: boolean;
}

// MPS API Response Types
export interface IMpsProduct {
  id: number;
  forecasts: number[];
  sales_orders: number[];
  dependent_demand: number[];
  distribution_demand: number[];
  planned_receipts: number[];
  confirmed_receipts: number[];
  committed_receipts: number[];
  inventories: number[];
  coverages: number[];
  coverage_colors?: string[]; // Color hex codes for each coverage value
  total_demand: number[];
  total_receipts: number[];
  initial_inventory?: number;
  initial_coverage_days?: number;
  initial_coverage_color?: string;
}

export interface IMpsLocation {
  id: number;
  products: IMpsProduct[];
}

export interface IMpsResponse {
  time_axis: string[]; // Format: "YYYY-MM-DD hh:mm:ss"
  items: Record<string, IMpsProduct>; // Items keyed by item ID (string)
}

// Inventory optimization API response (paginated)
export interface IInventoryOptimizationBucket {
  id: string;
  supply_planning_item_id: string;
  bucket_id: string;
  bucket: {
    id: string;
    start: string; // ISO 8601
    end: string;   // ISO 8601
  };
  actual: {
    safety_stock: number;
    pipeline_stock: number;
    event_stock: number;
    cycle_stock: number;
    total: number;
  };
  theoretical: {
    safety_stock: number;
    pipeline_stock: number;
    event_stock: number;
    cycle_stock: number;
    total: number;
  };
}

export interface IInventoryOptimizationResult {
  supply_planning_item_id: string;
  buckets: IInventoryOptimizationBucket[];
}

export interface IInventoryOptimizationResponse {
  count: number;
  next: string | null;
  previous: string | null;
  results: IInventoryOptimizationResult[];
}

// Legacy alias
export interface IOptimizationResponse {
  supply_planning_item_id: string;
  buckets: Array<IInventoryOptimizationBucket>;
}

// Inventory optimization table row (after transform)
export interface IInventoryOptimizationTableRow {
  key: string;
  row_title: string;
  className?: string;
  actuals: number;
  rightsized: number;
  savings: number;
  remainingPotential: number;
}

// Inventory optimization bar chart data
export interface IInventoryOptimizationChartData {
  actualInventory: number;
  rightSizeInventory: number;
  saving: number;
}

export interface IItemsData {
  id: string;
  name: string;
  products: Array<{ id: number; name: string }>;
}

export interface IMpsTableData {
  rowData: Array<{
    key: string;
    row_title: string;
    editable?: boolean;
    className?: string;
    initial?: number | null;
    [dateKey: string]: string | boolean | number | null | undefined;
  }>;
  columns: Array<{
    key: string;
    title: string;
    dataIndex: string;
    fixed?: 'left' | 'right';
    editable?: boolean;
    render?: (value: any) => any;
  }>;
  productName: string;
  locationName: string;
  productLocationId: string;
}

// Transformed format used by components (nested structure)
export interface IPeggingItem {
  id: string;
  created_at: string;
  modified_at: string;
  deleted_at: string | null;
  location_id: string | null;
  product_id: string;
  demand_element_type: string;
  demand_element_id: string;
  demand_date: string;
  demand_qty: number;
  supply_element_type: string;
  supply_element_id: string;
  supply_date: string;
  supply_qty: number;
  pegged_qty: number;
  demand_overage: number;
  supply_overage: number;
  pegging_type: string;
  supply_planning_item: string;
  demand_planning_item: string | null;
  demand: any | null;
  receipt: any | null;
  inventory: string;
}