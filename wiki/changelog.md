# Changelog

All notable changes to the Barbados project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Forecast Navigator Settings section in Settings with three states (add form, empty state, list), available only when at least one navigator exists
- Forecast settings creation flow wired to `POST /core/settings` with `forecast_level`, `forecast_granularity`, `horizon`, and `history`
- Lead-time style granularity selector (Days/Weeks/Months radio buttons) for forecast settings form
- Forecast level option hydration from both navigator `branches` and legacy `attributes` + `entity_types` payload shapes
- NavigatorSettings tests covering forecast level options and forecast settings submission payload
- Comprehensive GitLab wiki documentation with 13 wiki pages covering:
  - Home page with navigation index
  - Getting Started guide
  - User guides for Planners, Sales, and Administrators
  - Feature documentation for Demand Planning, Supply Chain Planning, Analytics & Reporting
  - Technical documentation for API Integration, Deployment, Architecture Overview
  - Troubleshooting guide
  - Changelog summary
- Responsive padding for Navigator Settings page using CSS media queries
- Mobile-responsive layout for Navigator Settings (stacks vertically on mobile)
- Tab state persistence in SettingsMenu component (maintains active tab when clicking navigator items)
- React.memo optimization for NavigatorForm and SettingsMenu components to prevent unnecessary re-renders
- Empty state handling when no navigator is selected for demand or supply types
- Comprehensive test coverage for SettingsMenu and NavigatorSettings components
- TanStack Query integration across analytics, demand forecasting, supply chain, user management, pegging, and IDR features for standardized data fetching and caching
- New pegging visualizations (Sankey and scatter views) with D3-powered diagrams, pagination, and dynamic warehouse naming for clearer supply chain insights
- IDR enhancements enabling richer item coverage visualizations and improved drill-through from dashboard to detail views

### Changed
- Improved Navigator Settings padding: replaced JavaScript-based responsive calculation with CSS media queries
- Enhanced back button spacing and visibility across all settings pages
- Optimized NavigatorSettings component with useMemo and useCallback hooks
- Updated SettingsMenu to maintain active tab state when switching between navigator items
- Improved click handler in SettingsMenu to prevent event bubbling and unnecessary state updates
- Refactored demand, supply, analytics, IDR, and S&OP hooks to use TanStack Query with improved loading and error handling semantics
- Replaced TreeView with HierarchicalView in pegging and updated pegging data structure to support richer aggregations and visualizations
- Enhanced TreeNavigator, DemandSidebar, NavigatorAttributeFilter, and related components with better filter management, multi-selection behavior, and styling
- Restructured authentication flow and routing, updated environment tags in the UI, and refined environment variable usage
- Updated CI/CD and Docker configuration (including `NEXT_PUBLIC_DEFAULT_API` build argument and memory-related settings) for more reliable deployments
- Updated demand planning default horizon (daily granularity) to span from **yesterday to 45 days ahead**, keeping weekly/monthly ranges aligned with existing behavior
- Normalized demand adjustment API payloads to use lower‑cased selector keys and improved handling of `_ITEM_ID_` leaf nodes vs selector objects
- Clarified demand consensus behavior so that the UI always reflects backend‑recalculated Consensus Demand rather than local recomputation

### Fixed
- Fixed "GENERAL SETTINGS" title clipping in sidebar by adding proper padding
- Fixed back button clipping in Navigator Settings, Profile, and Notifications pages
- Fixed tab switching issue where clicking Supply navigator items would reset to Demand tab
- Prevented unnecessary re-renders when clicking navigator items in the list
- Fixed responsive padding not working on Navigator Settings page
- Corrected pegging endpoint configuration and item ID handling in supply chain components
- Fixed product label in SankeyView and alignment issues in Scaffold/global layout to improve clarity and consistency
- Fixed demand adjustment failures when no forecast model is available by showing a clear Ant Design error message instead of throwing runtime errors
- Fixed demand table rollback behavior when an update fails to avoid mutating frozen row objects ("object is not extensible" errors)
- Fixed duplicate demand planning forecast calls on some horizon changes by tightening initial fetch and refetch triggers

## [0.0.3] - 2025-12-23

### Added
- Sandbox deployment pipeline configuration
- Demand filters and sidebar in analytics and demand pages
- Enhanced date formatting for demand and FVA tables
- Improved dark theme support for analytics table layout
- Day.js-based date handling across ForecastHorizon, analytics, demand, S&OP, and supply pages

### Changed
- Streamlined DemandSidebar component and enhanced filter handling
- Standardized navigation type usage across all components
- Unified selector handling across analytics, demand, and supply hooks
- Enhanced tree selection handling to support navigation type
- Improved date range handling in ForecastHorizon component
- Enhanced storage handling for tree keys with navigation type
- Updated Select components to use small size for improved UI consistency
- Enhanced cell styling in SupplyChainTable for days coverage visualization
- Broadened navigator attribute types (string/number/null) and cleaned unused imports for lighter bundle

### Fixed
- Improved test assertions for error handling
- Refined key exclusion logic in useTreeData for improved branch inference
- Enhanced error handling and UI consistency in Scaffold component

### Improved
- Enhanced analytics page data fetching and state management
- Improved navigation type handling and data fetching in TreeNavigator and useTreeData
- Enhanced coverage reporting and streamlined useSupply hook
- Enhanced FvaTable component with date formatting and improved data handling
- Enhanced getNodePath function for improved entity-attribute mapping
- Cleaned up formatting and whitespace in supply components
- Removed debug logging from supply components

## [0.0.2] - 2025-12-19

### Added
- Comprehensive README documentation with features and technology stack
- Navigator configuration system for demand and supply navigators
- Mock data integration for navigator API
- Enhanced test coverage for Scaffold and useAnalytics components
- Coverage reporting configuration in Jest

### Changed
- Standardized nav_type usage across analytics hooks
- Enhanced branch inference and storage in useTreeData
- Improved branch handling in useTreeData and elementizers
- Updated nav.json to standardize entity naming convention
- Enhanced entity and attribute handling in buildTree and getNodePath functions
- Removed obsolete navigator and nav configuration files
- Updated build script for improved performance
- Enhanced item extraction and API integration in SupplyChainPlanning
- Updated supply chain planning to utilize new item structure
- Enhanced handling of _ITEM_ID_ nodes in tree navigation

### Fixed
- Removed unused Subheader import from supply index
- Improved entity handling in elementizers
- Enhanced error handling in navigator settings and tree data processing

### Improved
- Removed console logging and streamlined data fetching in components
- Adjusted NavigatorForm button styling for improved layout
- Removed mock data files and cleaned up API service
- Updated Jest configuration for coverage reporting

## [0.0.1] - 2025-05-16

### Added
- Initial project setup and core infrastructure
- Next.js 15.2.2 application framework with React 18.2.0
- TypeScript 5.4.2 configuration
- Ant Design 5.25.1 UI component library
- Recoil 0.7.7 for state management
- Tailwind CSS 3.4.1 for styling

### Features

#### Analytics & Reporting
- Forecast Accuracy Evolution tracking with multiple error metrics (RMSE, MAPE, wMAPE)
- Waterfall Report for visual breakdown of forecast changes
- Forecast Value Added (FVA) comparison tool
- Interactive charts using Chart.js and Recharts
- Powerful and dynamic navigation filters for data selection

#### Demand Planning
- Statistical forecasting models:
  - ARIMA (AutoRegressive Integrated Moving Average)
  - SARIMA (Seasonal ARIMA)
  - Exponential Smoothing (ES, SES)
  - Holt-Winters (HWA, HWM)
  - Moving Average (MA)
  - C-TSP (Custom Time Series Prediction)
- Consensus forecasting combining sales and planner models
- Manual adjustments by planners and sales representatives
- Configurable forecast horizons (15, 30, 60, 90 days for daily; 4, 6, 8, 12 weeks for weekly; 3, 6, 12, 18 months for monthly)
- Planning cycle management
- Real-time inline table editing with auto-save

#### Supply Chain Planning
- Master Production Schedule (MPS) with:
  - Demand, receipts, and inventory projections
  - Planned, confirmed, and committed receipts tracking
  - Inventory levels and coverage days monitoring
  - Color-coded coverage indicators (critical, low, good)
- Inventory Dashboard Report (IDR) with:
  - Grid view of inventory coverage across locations and products
  - Interactive filtering by location and product
  - Navigation from IDR to detailed MPS view
- Planning parameters:
  - MOQ (Minimum Order Quantity)
  - Lot sizing strategies (Lot-for-lot, Fixed lot size, Lot coverage)
  - Planning strategies (Make to stock, Make to order, Engineer to order)
  - Safety stock (fixed or dynamic)
  - Safety time and lead time configuration
  - Forecast consumption logic
- Heuristic computation:
  - Multilevel planning
  - Location-based planning
  - Network planning
- Granularity support: Daily, weekly, and monthly views
- Progressive rendering for efficient handling of large datasets

#### Sales & Operations Planning (S&OP)
- Fiscal year planning with quarterly aggregation
- Budget vs Forecast comparison
- Long-term planning projections
- Interactive graphs for S&OP data visualization
- Powerful and dynamic navigation filters

#### Hierarchical Navigation
- Tree Navigator with:
  - Powerful and dynamic navigation filters for hierarchical data selection (Products, Locations, Customers, Attributes)
  - Separate navigators for demand and supply planning
  - Multi-level attribute filtering with real-time updates
  - Persistent selection state across sessions
  - Dynamic tree building that adapts to filter selections
  - Intelligent filter suggestions based on context
- Dynamic tree building from API data
- Entity type support: Product, Location, Customer entities with attribute-based filtering

#### User Management
- Role-based access control:
  - Admin: Full system access
  - Planner: Demand and supply planning access
  - Sales: S&OP and limited planning access
- User management: Create, update, and manage users
- Profile management with user preferences
- JWT-based authentication with refresh tokens

#### Settings & Configuration
- Navigator configuration for demand and supply navigators
- Granularity settings configuration
- Navigation filter configuration and customization
- Planning parameters configuration

### Technical Infrastructure
- Next.js 15.2.2 with Turbo mode
- TypeScript 5.4.2
- React Hook Form 7.51.0 with Zod validation
- Day.js 1.11.19 and Moment.js 2.30.1 for date handling
- XLSX 0.18.5 and PapaParse 5.5.3 for file processing
- Jest 29.7.0 and React Testing Library 16.3.0 for testing
- ESLint 8.57.0 and Prettier 3.2.5 for code quality
- Husky 9.0.11 for git hooks
- Docker deployment configuration with Nginx
- Multiple deployment environments: Development, Staging, Production, Sandbox

### Changed
- Refactored settings pages: removed Notification components, updated Profile and Users navigation paths
- Enhanced styling for Profile and UserTable components
- Added responsive design elements in CSS
- Refactored settings structure: removed unused components and files, updated import paths
- Added js-cookie dependency and refactored Storage utility to use cookies for state management
- Updated import paths for better organization across components
- Enhanced Forecast and Demand components with granularity prop support
- Updated data handling in DemandTable
- Improved type definitions in typings

---

## Types of Changes

- **Added** for new features
- **Changed** for changes in existing functionality
- **Deprecated** for soon-to-be removed features
- **Removed** for now removed features
- **Fixed** for any bug fixes
- **Security** for vulnerability fixes
- **Improved** for performance improvements and code quality enhancements