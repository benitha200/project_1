# Planner Guide

This guide is for demand and supply planners using the Barbados platform.

## Overview

As a planner, you have access to:
- **Demand Planning** - Create and adjust forecasts
- **Supply Chain Planning** - Manage inventory and production schedules
- **Analytics** - Analyze forecast accuracy and performance

## Demand Planning

### Accessing Demand Planning

1. Navigate to **Demand** from the main menu
2. Select your items using the Tree Navigator with powerful dynamic filters
3. Choose your granularity (Daily, Weekly, Monthly)
4. Select forecast horizon

### Navigation Filters

The Tree Navigator features powerful and dynamic filtering capabilities:

- **Multi-level Attribute Filtering**: Filter by Products, Locations, Customers, and their attributes simultaneously
- **Dynamic Tree Building**: The tree structure adapts dynamically based on your filter selections
- **Real-time Filter Updates**: Changes to filters instantly update the displayed data
- **Persistent Filter State**: Your filter selections are saved and persist across sessions
- **Intelligent Filtering**: The system intelligently suggests relevant filters based on your context
- **Hierarchical Filtering**: Apply filters at any level of the hierarchy for precise data selection

### Creating Forecasts

#### Statistical Forecasting

Barbados supports multiple forecasting models:

- **ARIMA** - AutoRegressive Integrated Moving Average
- **SARIMA** - Seasonal ARIMA
- **Exponential Smoothing** (ES, SES)
- **Holt-Winters** (HWA, HWM)
- **Moving Average** (MA)
- **C-TSP** - Custom Time Series Prediction

#### Forecast Horizons

- **Daily**: 15, 30, 60, or 90 days
- **Weekly**: 4, 6, 8, or 12 weeks
- **Monthly**: 3, 6, 12, or 18 months

### Making Adjustments

1. Review the statistical forecast in the table
2. Click on any cell to edit inline
3. Your changes are automatically saved
4. Adjustments are tracked per planning cycle

### Consensus Forecasting

- Review sales representative forecasts
- Compare with statistical models
- Create consensus forecasts combining multiple inputs

## Supply Chain Planning

### Master Production Schedule (MPS)

The MPS shows:
- **Demand** projections
- **Receipts** (planned, confirmed, committed)
- **Inventory levels** and coverage days
- **Color-coded indicators**:
  - 🔴 Critical coverage
  - 🟡 Low coverage
  - 🟢 Good coverage

### Inventory Dashboard Report (IDR)

1. Navigate to **Supply** → **IDR**
2. View inventory coverage grid
3. Use powerful dynamic navigation filters to filter by location, product, and attributes
4. Click items to view detailed MPS

### Planning Parameters

Configure planning parameters for each item:

- **MOQ** (Minimum Order Quantity)
- **Lot Sizing**: Lot-for-lot, Fixed lot size, Lot coverage
- **Planning Strategy**: Make to stock, Make to order, Engineer to order
- **Safety Stock**: Fixed or dynamic
- **Safety Time** and **Lead Time**
- **Forecast Consumption Logic**

### Heuristic Computation

Select planning heuristics:
- **Baseline** - Standard planning
- **Multilevel** - Multi-level BOM planning
- **Location** - Location-based planning
- **Network** - Network-wide optimization

## Analytics

### Forecast Accuracy Evolution

Track forecast accuracy over time:
- **RMSE** (Root Mean Square Error)
- **MAPE** (Mean Absolute Percentage Error)
- **wMAPE** (Weighted MAPE)

### Forecast Value Added (FVA)

Compare forecast improvements:
- Statistical forecast
- Planner adjustments
- Sales rep forecasts
- Measure value added at each stage

### Waterfall Report

Visualize forecast changes:
- Starting forecast
- Adjustments made
- Final forecast
- Identify major change drivers

## Best Practices

1. **Regular Reviews**: Review forecasts weekly or monthly
2. **Document Adjustments**: Add notes when making significant changes
3. **Monitor Accuracy**: Use analytics to improve forecasting
4. **Collaborate**: Work with sales team on consensus forecasts
5. **Check Coverage**: Regularly review inventory coverage in MPS

## Keyboard Shortcuts

- `Tab` - Navigate between cells
- `Enter` - Save and move to next row
- `Esc` - Cancel editing
- `Ctrl+S` / `Cmd+S` - Save all changes

## Need Help?

- Check [[Troubleshooting]] for common issues
- Contact your administrator for access issues
- Review [[Demand Planning]] for detailed feature documentation

