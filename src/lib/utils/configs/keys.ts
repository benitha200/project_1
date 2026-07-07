type kType = {
  DEFAULT_API: string;
  TOKEN_STORAGE_KEY: string;
  REFRESH_TOKEN_STORAGE_KEY: string;
  USER_ROLE_STORAGE: string;
  USER_ID: string;
  USER_NAME: string;
  USER_EMAIL: string;
  TREE_SELECTION_KEY: string;
  TREE_SELECTION_KEY_SUPPLY: string;
  SELECTED_TREE_KEY: string;
  EXPANDED_TREE_KEY: string;
  SELECTED_TREE_KEY_SUPPLY: string;
  EXPANDED_TREE_KEY_SUPPLY: string;
  GRANULARITY_KEY: string;
  GRANULARITY_MODE_KEY: string;
  HORIZON_KEY: string;
  HORIZON_INDEX_KEY: string;
  SELECTED_TREE_ITEM_ID: string;
  SELECTED_TREE_ITEM_ID_DEMAND: string;
  SELECTED_TREE_ITEM_ID_SUPPLY: string;
  SELECTED_TREE_ITEM_BRANCHES: string;
  SELECTED_NAV_TYPE: string;
  THEME_KEY: string;
  FORECAST_BRANCH_KEY: string;
  HISTORY_DEPTH_KEY: string;
  FORECAST_HORIZON_KEY: string;
  FILTER_SELECTED_ATTRIBUTES: string;
  FILTER_SELECTED_ATTRIBUTES_SUPPLY: string;
  FILTER_VALUES: string;
  FILTER_VALUES_SUPPLY: string;
  FILTERS_APPLIED_FLAG: string;
  FILTERS_APPLIED_FLAG_SUPPLY: string;
};

const keys: kType = {
  DEFAULT_API: process.env.NEXT_PUBLIC_DEFAULT_API || 'https://barbados.dev-api.xeco.be/',
  TOKEN_STORAGE_KEY: 'token_storage_key',
  REFRESH_TOKEN_STORAGE_KEY: 'refresh_token_storage_key',
  USER_ROLE_STORAGE: 'user_role_storage',
  USER_ID: 'user_id',
  USER_NAME: 'user_name',
  USER_EMAIL: 'user_email',
  TREE_SELECTION_KEY: 'tree_selection_key',
  TREE_SELECTION_KEY_SUPPLY: 'tree_selection_key_supply',
  SELECTED_TREE_KEY: 'selected_tree_key',
  EXPANDED_TREE_KEY: 'expanded_tree_key',
  SELECTED_TREE_KEY_SUPPLY: 'selected_tree_key_supply',
  EXPANDED_TREE_KEY_SUPPLY: 'expanded_tree_key_supply',
  GRANULARITY_KEY: 'granularity_key',
  GRANULARITY_MODE_KEY: 'granularity_mode_key',
  HORIZON_KEY: 'horizon_key',
  HORIZON_INDEX_KEY: 'horizon_index_key',
  SELECTED_TREE_ITEM_ID: 'selected_tree_item_id',
  SELECTED_TREE_ITEM_ID_DEMAND: 'selected_tree_item_id_demand',
  SELECTED_TREE_ITEM_ID_SUPPLY: 'selected_tree_item_id_supply',
  SELECTED_TREE_ITEM_BRANCHES: 'selected_tree_item_branches',
  SELECTED_NAV_TYPE: 'selected_nav_type',
  FORECAST_BRANCH_KEY: 'forecast_branch_key',
  HISTORY_DEPTH_KEY: 'history_depth',
  FORECAST_HORIZON_KEY: 'forecast_horizon',
  THEME_KEY: 'theme',
  FILTER_SELECTED_ATTRIBUTES: 'filter_selected_attributes',
  FILTER_SELECTED_ATTRIBUTES_SUPPLY: 'filter_selected_attributes_supply',
  FILTER_VALUES: 'filter_values',
  FILTER_VALUES_SUPPLY: 'filter_values_supply',
  FILTERS_APPLIED_FLAG: 'filters_applied_flag',
  FILTERS_APPLIED_FLAG_SUPPLY: 'filters_applied_flag_supply',
};

export default keys;