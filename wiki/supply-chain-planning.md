# Supply Chain Planning

Comprehensive guide to supply chain planning features in Barbados.

## Overview

Supply Chain Planning manages inventory, production schedules, and material requirements based on demand forecasts.

## Master Production Schedule (MPS)

### What is MPS?

The MPS shows projected demand, receipts, and inventory levels over time.

### Key Components

#### Demand Projections
- Forecasted demand
- Actual orders
- Safety stock requirements

#### Receipts
- **Planned Receipts**: Scheduled but not confirmed
- **Confirmed Receipts**: Confirmed with suppliers
- **Committed Receipts**: Firm commitments

#### Inventory Levels
- Current inventory
- Projected inventory
- Coverage days

### Coverage Indicators

- 🔴 **Critical**: Coverage < minimum threshold
- 🟡 **Low**: Coverage below target
- 🟢 **Good**: Coverage at or above target

### Viewing MPS

1. Navigate to **Supply** → **MPS**
2. Select items from Tree Navigator
3. Choose granularity (Daily, Weekly, Monthly)
4. View demand, receipts, and inventory

## Inventory Dashboard Report (IDR)

### Overview

IDR provides a grid view of inventory coverage across locations and products.

### Features

- **Grid View**: See all locations and products at once
- **Powerful Dynamic Filtering**: Advanced navigation filters for location, product, and attribute-based filtering
- **Coverage Visualization**: Color-coded coverage indicators
- **Navigation**: Click items to view detailed MPS

### Using IDR

1. Navigate to **Supply** → **IDR**
2. Use powerful dynamic navigation filters to filter by location, product, and attributes
3. Filters update in real-time as you make selections
4. Review coverage grid with filtered data
5. Click items for detailed view

### Navigation Filters

The IDR features powerful and dynamic navigation filters:

- **Dynamic Filter Updates**: Filters instantly update the coverage grid as selections change
- **Multi-attribute Filtering**: Filter by location, product, and custom attributes simultaneously
- **Hierarchical Filtering**: Apply filters at any level of the product or location hierarchy
- **Persistent Filter State**: Your filter selections are saved and remembered
- **Smart Filter Suggestions**: System suggests relevant filters based on your current view
- **Real-time Data Refresh**: Filter changes trigger immediate data updates

## Planning Parameters

### MOQ (Minimum Order Quantity)

Minimum quantity that must be ordered.

**Configuration:**
- Set per item
- Can be location-specific
- Affects order quantities

### Lot Sizing Strategies

#### Lot-for-Lot
- Order exactly what's needed
- No excess inventory
- Higher ordering frequency

#### Fixed Lot Size
- Order fixed quantity
- Simple to manage
- May create excess inventory

#### Lot Coverage
- Order to cover specific period
- Balance between frequency and quantity
- Configurable coverage period

### Planning Strategies

#### Make to Stock (MTS)
- Produce based on forecast
- Stock inventory
- Fast delivery

#### Make to Order (MTO)
- Produce when order received
- No stock
- Longer lead time

#### Engineer to Order (ETO)
- Custom design and production
- Longest lead time
- Highest customization

### Safety Stock

#### Fixed Safety Stock
- Constant safety stock level
- Simple to manage
- May be inefficient

#### Dynamic Safety Stock
- Varies based on demand variability
- More efficient
- Requires statistical analysis

### Safety Time

Buffer time added to lead time for uncertainty.

### Lead Time

Time from order to receipt:
- **Procurement Lead Time**: Supplier delivery time
- **Production Lead Time**: Manufacturing time
- **Transportation Lead Time**: Shipping time

### Forecast Consumption Logic

How actual orders consume forecasts:
- **Backward Consumption**: Consume from future periods
- **Forward Consumption**: Consume from past periods
- **No Consumption**: Keep forecasts separate

## Heuristic Computation

### Baseline

Standard planning algorithm:
- Simple and fast
- Good for stable demand
- Basic MRP logic

### Multilevel Planning

Multi-level BOM planning:
- Considers component requirements
- Explodes BOM structure
- Plans all levels simultaneously

### Location-Based Planning

Location-specific planning:
- Considers location constraints
- Transfers between locations
- Location-specific parameters

### Network Planning

Network-wide optimization:
- Optimizes across network
- Considers all locations
- Global optimization

## Granularity Support

### Daily View
- Day-by-day planning
- Detailed scheduling
- Short-term focus

### Weekly View
- Week-by-week planning
- Medium-term focus
- Less detailed

### Monthly View
- Month-by-month planning
- Long-term focus
- Strategic planning

## Progressive Rendering

For large datasets:
- Lazy loading of data
- Virtual scrolling
- Efficient rendering
- Better performance

## Integration with Demand Planning

Supply planning uses:
- Demand forecasts
- Sales orders
- Inventory targets
- Planning parameters

## Best Practices

1. **Regular Reviews**: Review MPS regularly
2. **Monitor Coverage**: Watch coverage indicators
3. **Adjust Parameters**: Fine-tune planning parameters
4. **Optimize Heuristics**: Choose appropriate heuristic
5. **Collaborate**: Work with demand planners
6. **Document Changes**: Document parameter changes
7. **Performance**: Monitor system performance

## Related Documentation

- [[Demand Planning]] - Understanding demand forecasts
- [[Planner Guide]] - General planner guide
- [[Troubleshooting]] - Common issues

