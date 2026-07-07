const paths = {
  HOME                 : '/',
  LOGIN                : '/login',
  REPORT_ANALYTICS     : '/analytics',
  DEMAND_PLANNING      : '/demand',
  REPORT_SOP           : '/sop',
  SUPPLY_PLANNING      : '/supply',   // Legacy; redirect to /master-planning
  MASTER_PLANNING      : '/master-planning',
  DPS                  : '/dps',      // Details Production Scheduling
  IOP                  : '/iop',      // Inventory Optimisation (IDR, Optimization, Pegging)
  IDR                  : '/idr',      // Redirect to /iop
  USERS_ACTIVITY       : '/users',
  SETTINGS             : '/settings',
  SETTINGS_USERS       : '/settings/users',
  SETTINGS_PROFILE     : '/settings/profile',
  SETTINGS_NOTIFICATION: '/settings/notifications',
};

export default paths;
