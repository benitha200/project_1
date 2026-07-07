# Demand Planning

Comprehensive guide to demand planning features in Barbados.

## Overview

Demand Planning in Barbados enables planners to create, adjust, and manage forecasts using statistical models and manual adjustments.

## Statistical Forecasting Models

### ARIMA (AutoRegressive Integrated Moving Average)

Best for: Non-seasonal time series with trends

**When to use:**
- Stable demand patterns
- Trend-based forecasting
- Short to medium-term forecasts

### SARIMA (Seasonal ARIMA)

Best for: Seasonal time series with trends

**When to use:**
- Seasonal demand patterns
- Year-over-year seasonality
- Quarterly or monthly seasonality

### Exponential Smoothing (ES, SES)

Best for: Smoothing out fluctuations

**Simple Exponential Smoothing (SES):**
- No trend or seasonality
- Recent data weighted more heavily

**Exponential Smoothing (ES):**
- Handles trends
- Adaptive to changes

### Holt-Winters

**Holt-Winters Additive (HWA):**
- Seasonal patterns with constant amplitude
- Additive seasonality

**Holt-Winters Multiplicative (HWM):**
- Seasonal patterns with increasing amplitude
- Multiplicative seasonality

### Moving Average (MA)

Best for: Simple smoothing

**When to use:**
- Quick forecasts
- Stable demand
- Simple baseline

### C-TSP (Custom Time Series Prediction)

Best for: Custom business logic

**When to use:**
- Business-specific rules
- Custom algorithms
- Specialized forecasting needs

## Forecast Horizon Configuration

### Daily Granularity
- **15 days**: Short-term planning
- **30 days**: Monthly planning
- **60 days**: Quarterly planning
- **90 days**: Long-term planning

### Weekly Granularity
- **4 weeks**: Monthly planning
- **6 weeks**: Short-term planning
- **8 weeks**: Medium-term planning
- **12 weeks**: Quarterly planning

### Monthly Granularity
- **3 months**: Quarterly planning
- **6 months**: Semi-annual planning
- **12 months**: Annual planning
- **18 months**: Long-term planning

## Consensus Forecasting

### Process

1. **Statistical Forecast**: System generates baseline
2. **Planner Adjustments**: Planners review and adjust
3. **Sales Input**: Sales reps provide market insights
4. **Consensus**: Combine all inputs into final forecast

### Best Practices

- Review all inputs before creating consensus
- Document reasoning for adjustments
- Consider market conditions
- Align with business objectives

## Manual Adjustments

### Making Adjustments

1. Select items in Tree Navigator using powerful dynamic filters
2. Choose granularity and horizon
3. Review statistical forecast
4. Click cells to edit inline
5. Changes auto-save

### Navigation Filters

Demand planning features powerful and dynamic navigation filters:

- **Dynamic Tree Building**: Filters automatically build and adapt the tree structure based on your selections
- **Multi-level Filtering**: Filter by Products, Locations, Customers, and Attributes simultaneously
- **Real-time Filter Updates**: Filter changes instantly update forecast data and tables
- **Persistent Filter State**: Your filter selections persist across sessions
- **Intelligent Filtering**: System suggests relevant filters based on your planning context
- **Hierarchical Filter Support**: Apply filters at any level of the hierarchy for precise forecast selection

### Adjustment Tracking

- All adjustments are tracked
- Previous cycle adjustments visible
- Change history maintained
- Audit trail available

## Planning Cycles

### Cycle Management

- Track planning cycles
- View previous cycle adjustments
- Compare cycle-over-cycle changes
- Plan for upcoming cycles

### Cycle Workflow

1. **Preparation**: Review previous cycle
2. **Forecasting**: Generate new forecasts
3. **Adjustment**: Make manual adjustments
4. **Consensus**: Create consensus forecast
5. **Approval**: Finalize and approve
6. **Execution**: Use in supply planning

## Real-time Editing

### Features

- Inline table editing
- Auto-save functionality
- Undo/redo support
- Bulk editing capabilities

### Keyboard Shortcuts

- `Tab`: Next cell
- `Shift+Tab`: Previous cell
- `Enter`: Save and next row
- `Esc`: Cancel editing
- `Ctrl+Z` / `Cmd+Z`: Undo
- `Ctrl+Y` / `Cmd+Y`: Redo

## Integration with Supply Planning

Demand forecasts automatically feed into:
- Master Production Schedule (MPS)
- Inventory planning
- Production scheduling
- Purchase planning

## Tips & Best Practices

1. **Start with Statistical**: Use statistical forecasts as baseline
2. **Review Historical Accuracy**: Check forecast accuracy metrics
3. **Consider Seasonality**: Account for seasonal patterns
4. **Collaborate**: Work with sales team
5. **Document Changes**: Add notes for significant adjustments
6. **Regular Reviews**: Review forecasts regularly
7. **Monitor Performance**: Track forecast accuracy over time

## Related Documentation

- [[Analytics & Reporting]] - Forecast accuracy analysis
- [[Supply Chain Planning]] - Using forecasts in supply planning
- [[Planner Guide]] - General planner guide

