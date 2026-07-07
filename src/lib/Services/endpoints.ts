const ENDPOINTS = {
  LOGIN: '/auth/login',
  REFRESH: '/auth/refresh',
  LOG_OUT: '/auth/logout',
  USERS: '/auth/users',

  NAVIGATOR: '/core/nav',
  NAVIGATOR_FETCH: '/core/fetch/nav',
  NAV_ATTRIBUTES: '/core/nav_attributes',
  SETTINGS: '/core/settings',

  FETCH_ANALYTICS: '/core/fetch/data',
  FETCH_FVA: '/core/fva/calculate',
  FETCH_SOPS: '/core/fetch/analytics',
  EXPORT_CSV: '/core/csv_report',

  PLANNING_FORECAST: '/core/planning/forecast',
  PREVIOUS_CYCLE: '/core/planning/previous_adj',
  DEMAND_ITEMS: '/core/demand/items',

  UPLOAD: '/core/upload?type=',
  UPLOAD_STREAMING: '/core/upload',
  UPLOAD_HISTORY: '/core/uploaded/files',

  UPLOAD_IMAGE: 'https://fs.xeco.be/api/upload',
};

export default ENDPOINTS;
