# Barbados - Supply Chain & Demand Planning Platform

A comprehensive web application for supply chain management, demand planning, and forecasting analytics. Built with Next.js, React, and TypeScript, Barbados provides a powerful platform for planners, sales teams, and administrators to manage inventory, forecast demand, and optimize supply chain operations.

## 🚀 Features

### 📊 Analytics & Reporting
- **Forecast Accuracy Evolution**: Track forecast accuracy over time with multiple error metrics (RMSE, MAPE, wMAPE)
- **Waterfall Report**: Visual breakdown of forecast changes and adjustments
- **Forecast Value Added (FVA)**: Compare statistical, planner, and sales rep forecasts to measure forecast improvement
- **Interactive Charts**: Visualize data with Chart.js and Recharts
- **Export Capabilities**: Export reports to Excel format

### 📈 Demand Planning
- **Statistical Forecasting**: Multiple forecasting models including:
  - ARIMA (AutoRegressive Integrated Moving Average)
  - SARIMA (Seasonal ARIMA)
  - Exponential Smoothing (ES, SES)
  - Holt-Winters (HWA, HWM)
  - Moving Average (MA)
  - C-TSP (Custom Time Series Prediction)
- **Consensus Forecasting**: Combine sales and planner consensus models
- **Adjustments**: Manual adjustments by planners and sales representatives
- **Forecast Horizon**: Configurable forecast periods (15, 30, 60, 90 days for daily; 4, 6, 8, 12 weeks for weekly; 3, 6, 12, 18 months for monthly)
- **Cycle Management**: Track planning cycles and previous cycle adjustments
- **Real-time Editing**: Inline table editing with auto-save functionality

### 📦 Supply Chain Planning
- **Master Production Schedule (MPS)**: 
  - View demand, receipts, and inventory projections
  - Track planned receipts, confirmed receipts, and committed receipts
  - Monitor inventory levels and coverage days
  - Color-coded coverage indicators (critical, low, good)
- **Inventory Dashboard Report (IDR)**: 
  - Grid view of inventory coverage across locations and products
  - Interactive filtering by location and product
  - Navigate from IDR to detailed MPS view
- **Planning Parameters**: 
  - MOQ (Minimum Order Quantity)
  - Lot sizing strategies (Lot-for-lot, Fixed lot size, Lot coverage)
  - Planning strategies (Make to stock, Make to order, Engineer to order)
  - Safety stock (fixed or dynamic)
  - Safety time and lead time configuration
  - Forecast consumption logic
- **Heuristic Computation**: 
  - Multilevel planning
  - Location-based planning
  - Network planning
- **Granularity Support**: Daily, weekly, and monthly views
- **Progressive Rendering**: Efficient handling of large datasets with lazy loading

### 📋 Sales & Operations Planning (S&OP)
- **Fiscal Year Planning**: Quarterly aggregation and projection
- **Budget vs Forecast Comparison**: Compare actuals, forecasts, and budgets
- **Projection Tables**: Long-term planning projections
- **Interactive Graphs**: Visual representation of S&OP data
- **Excel Export**: Export S&OP reports

### 🌳 Hierarchical Navigation
- **Tree Navigator**: 
  - Hierarchical data selection (Products, Locations, Customers, Attributes)
  - Separate navigators for demand and supply planning
  - Multi-level attribute filtering
  - Persistent selection state
- **Dynamic Tree Building**: Automatically builds tree structure from API data
- **Entity Type Support**: Product, Location, Customer entities with attribute-based filtering

### 👥 User Management
- **Role-Based Access Control**: 
  - Admin: Full system access
  - Planner: Demand and supply planning access
  - Sales: S&OP and limited planning access
- **User Management**: Create, update, and manage users
- **Profile Management**: User profile settings and preferences
- **Authentication**: JWT-based authentication with refresh tokens

### ⚙️ Settings & Configuration
- **Navigator Configuration**: Configure demand and supply navigators
- **Granularity Settings**: Configure time granularity preferences
- **Notification Management**: Track file uploads and processing status
- **Planning Parameters**: Configure default planning parameters

### 📤 Data Import/Export
- **File Upload**: 
  - Excel/CSV file uploads
  - Chunked upload support for large files
  - Upload history tracking
  - Processing status notifications
- **Data Export**: 
  - Export to Excel format
  - Include metadata and selection context
  - Customizable export formats

## 🛠️ Technology Stack

### Frontend
- **Framework**: Next.js 15.2.2 (React 18.2.0)
- **Language**: TypeScript 5.4.2
- **UI Library**: Ant Design 5.25.1
- **State Management**: Recoil 0.7.7
- **Charts**: Chart.js 4.4.9, Recharts 2.12.2
- **Forms**: React Hook Form 7.51.0 with Zod validation
- **Date Handling**: Day.js 1.11.19, Moment.js 2.30.1
- **Styling**: Tailwind CSS 3.4.1
- **File Processing**: XLSX 0.18.5, PapaParse 5.5.3

### Development Tools
- **Testing**: Jest 29.7.0, React Testing Library 16.3.0
- **Linting**: ESLint 8.57.0
- **Formatting**: Prettier 3.2.5
- **Build**: SWC (Speedy Web Compiler)
- **Git Hooks**: Husky 9.0.11

## 📁 Project Structure

```
barbados/
├── src/
│   ├── components/          # React components
│   │   ├── pages/           # Page-specific components
│   │   ├── Scaffold/        # Layout components
│   │   ├── TreeNavigator/   # Navigation tree
│   │   └── Selectors/       # UI selectors
│   ├── lib/
│   │   ├── bloc/            # Recoil state atoms
│   │   ├── Hooks/            # Custom React hooks
│   │   ├── Services/         # API services
│   │   ├── routes/           # Route definitions
│   │   ├── typings/          # TypeScript types
│   │   └── utils/            # Utility functions
│   ├── pages/               # Next.js pages
│   │   ├── analytics/       # Analytics page
│   │   ├── demand/          # Demand planning page
│   │   ├── supply/          # Supply planning page
│   │   ├── sop/             # S&OP page
│   │   └── settings/        # Settings pages
│   └── workers/             # Web workers
├── config/                  # Deployment configurations
├── tests/                   # Test files
└── public/                  # Static assets
```

## 🚦 Getting Started

### Prerequisites
- Node.js 18+ 
- Yarn or npm
- Access to the Barbados API backend

### Installation

1. Clone the repository:
```bash
git clone <repository-url>
cd barbados
```

2. Install dependencies:
```bash
yarn install
# or
npm install
```

3. Set up environment variables:
```bash
# Copy and configure environment variables
cp .env.example .env.local
```

4. Run the development server:
```bash
yarn dev
# or
npm run dev
```

5. Open [http://localhost:3000](http://localhost:3000) in your browser

### Available Scripts

- `yarn dev` - Start development server with Turbo
- `yarn build` - Build for production
- `yarn start` - Start production server
- `yarn lint` - Run ESLint
- `yarn lint:fix` - Fix ESLint errors
- `yarn type-check` - Run TypeScript type checking
- `yarn format` - Format code with Prettier
- `yarn test` - Run tests in watch mode
- `yarn test:ci` - Run tests in CI mode with coverage
- `yarn test:run` - Run tests once

## 🔐 Authentication

The application uses JWT-based authentication:
- Access tokens for API requests
- Refresh tokens for session renewal
- Automatic token refresh on expiration
- Role-based route protection

## 📊 Key Concepts

### Granularity
Data can be viewed at three granularity levels:
- **Daily**: Day-by-day view with date format `YYYY-MM-DD`
- **Weekly**: Week-by-week view with ISO week format
- **Monthly**: Month-by-month view with format `YYYY-MMM`

### Forecast Horizon
Configurable forecast periods based on granularity:
- Daily: 15, 30, 60, 90 days
- Weekly: 4, 6, 8, 12 weeks
- Monthly: 3, 6, 12, 18 months

### Navigator Types
- **Demand Navigator**: Used for demand planning, analytics, and S&OP
- **Supply Navigator**: Used for supply chain planning with item-based selection

### Planning Heuristics
- **Baseline**: Standard planning algorithm
- **Multilevel**: Multi-level BOM planning
- **Location**: Location-based planning
- **Network**: Network-wide optimization

## 🧪 Testing

Run tests with:
```bash
yarn test
```

Run tests with coverage:
```bash
yarn test:ci
```

## 🚢 Deployment

The application includes deployment configurations for:
- Development
- Staging
- Production
- Sandbox

Deployment uses Docker with Nginx for serving the application.

## 📝 License

Private - XECO

## 👥 Roles & Permissions

### Admin
- Full system access
- User management
- Navigator configuration
- All planning features

### Planner
- Demand planning
- Supply planning
- Analytics access
- Forecast adjustments

### Sales
- S&OP access
- Limited planning view
- File upload/download
- Forecast adjustments (sales rep)

## 🔄 Data Flow

1. **Selection**: User selects items from tree navigator
2. **API Request**: Application sends request with selector and parameters
3. **Data Processing**: Backend processes and returns formatted data
4. **Transformation**: Frontend transforms data for display
5. **Rendering**: Components render tables, charts, and visualizations
6. **User Interaction**: Users can edit, adjust, and save changes
7. **Persistence**: Changes are saved via API calls

## 🐛 Troubleshooting

### Common Issues

1. **Tree Navigator Not Loading**: Check navigator selection in settings
2. **Data Not Appearing**: Verify tree selection and date range
3. **Export Failing**: Ensure data is loaded before exporting
4. **Performance Issues**: Use granularity filtering and limit date ranges

## 📚 Additional Resources

- [Next.js Documentation](https://nextjs.org/docs)
- [Ant Design Components](https://ant.design/components/overview/)
- [Recoil Documentation](https://recoiljs.org/)
- [Chart.js Documentation](https://www.chartjs.org/docs/)

---

**Version**: 0.0.2  
**Last Updated**: 2024
