# Analytics & Reporting

Comprehensive guide to analytics and reporting features in Barbados.

## Overview

Analytics & Reporting provides insights into forecast accuracy, performance metrics, and forecast value added.

## Default Horizon

The default date range for analytics depends on the selected granularity (daily, weekly, or monthly):

| Granularity | Past | Future |
|-------------|------|--------|
| **Daily**   | 15 days | 30 days |
| **Weekly**  | 4 weeks | 8 weeks |
| **Monthly** | 4 months | 8 months |

These defaults define the initial window shown when you open Analytics. You can change the range using the date controls.

## Forecast Accuracy Evolution

### Purpose

Track how forecast accuracy changes over time to identify trends and improvement opportunities.

### Metrics

#### RMSE (Root Mean Square Error)

Measures the magnitude of forecast errors.

**Formula**: √(Σ(Actual - Forecast)² / n)

**Interpretation:**
- Lower is better
- Sensitive to outliers
- Absolute scale

#### MAPE (Mean Absolute Percentage Error)

Measures forecast error as a percentage.

**Formula**: (1/n) × Σ|(Actual - Forecast) / Actual| × 100

**Interpretation:**
- Percentage scale
- Easy to understand
- Can be misleading with low actuals

#### wMAPE (Weighted MAPE)

Weighted version of MAPE, accounts for item importance.

**Formula**: Σ|Actual - Forecast| / Σ|Actual| × 100

**Interpretation:**
- Weighted by volume
- Better for mixed portfolios
- More representative

### Using Forecast Accuracy

1. Navigate to **Analytics**
2. Select items and date range
3. View accuracy metrics over time
4. Identify trends and patterns
5. Compare different forecast types

## Forecast Value Added (FVA)

### Purpose

Measure the value added at each stage of the forecasting process.

### Stages

1. **Statistical Forecast**: Baseline from algorithms
2. **Planner Adjustments**: Value added by planners
3. **Sales Input**: Value added by sales team
4. **Final Forecast**: Combined consensus forecast

### Interpretation

- **Positive FVA**: Improvement over previous stage
- **Negative FVA**: Degradation from previous stage
- **Zero FVA**: No change

### Using FVA

1. Navigate to **Analytics** → **FVA**
2. Select items and date range
3. Compare forecast stages
4. Identify where value is added
5. Optimize forecasting process

## Waterfall Report

### Purpose

Visual breakdown of forecast changes and adjustments.

### Components

- **Starting Forecast**: Initial forecast value
- **Adjustments**: Changes made at each stage
- **Final Forecast**: End result
- **Change Drivers**: Major contributors to changes

### Using Waterfall Report

1. Navigate to **Analytics** → **Waterfall**
2. Select items and date range
3. View forecast breakdown
4. Identify major change drivers
5. Understand forecast evolution

## Interactive Charts

### Chart Types

- **Line Charts**: Time series trends
- **Bar Charts**: Comparative analysis
- **Waterfall Charts**: Change breakdown
- **Scatter Plots**: Correlation analysis

### Chart Libraries

- **Chart.js**: Primary charting library
- **Recharts**: Additional chart types

### Customization

- Zoom and pan
- Data point tooltips
- Custom date ranges

## Navigation Filters

### Powerful and Dynamic Filtering

The analytics page features powerful navigation filters that enable:

- **Dynamic Data Selection**: Filters dynamically update the displayed analytics based on your selections
- **Multi-level Filtering**: Filter by Products, Locations, Customers, and Attributes simultaneously
- **Real-time Updates**: Filter changes instantly refresh analytics and charts
- **Persistent Filter State**: Your filter selections are saved across sessions
- **Intelligent Filtering**: The system suggests relevant filters based on your analytics context
- **Hierarchical Filtering**: Apply filters at any level for precise data analysis

### Using Filters in Analytics

1. Navigate to **Analytics**
2. Use the Tree Navigator with dynamic filters to select items
3. Apply multiple filters for precise data selection
4. Filters automatically update all charts and metrics
5. Combine filters with date range selections for comprehensive analysis

## Best Practices

1. **Regular Monitoring**: Check accuracy regularly
2. **Trend Analysis**: Look for patterns over time
3. **Compare Forecasts**: Compare different forecast types
4. **Identify Issues**: Use analytics to find problems
5. **Optimize Process**: Use FVA to improve process
6. **Document Insights**: Document findings and actions

## Related Documentation

- [[Demand Planning]] - Creating forecasts
- [[Planner Guide]] - Using analytics as a planner

