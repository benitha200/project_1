/**
 * Performance test using the actual mps.json file
 * Tests the transformMpsResponse function with real API response data
 */

const fs = require('fs');
const path = require('path');

// Mock the batchAggregateByDate function (same as in useSupply.ts)
const batchAggregateByDate = (timeAxis, dataArrays) => {
  const dateGroups = new Map();
  const normalizedDateOrder = [];
  
  timeAxis.forEach((dateStr, index) => {
    const normalizedDate = dateStr.split(' ')[0].split('T')[0];
    
    if (!dateGroups.has(normalizedDate)) {
      dateGroups.set(normalizedDate, []);
      normalizedDateOrder.push(normalizedDate);
    }
    dateGroups.get(normalizedDate).push(index);
  });

  const aggregatedTimeAxis = [];
  const aggregatedData = {};
  
  Object.keys(dataArrays).forEach(key => {
    aggregatedData[key] = [];
  });

  normalizedDateOrder.forEach((normalizedDate) => {
    aggregatedTimeAxis.push(normalizedDate);
    const indices = dateGroups.get(normalizedDate);
    
    Object.keys(dataArrays).forEach(key => {
      const dataArray = dataArrays[key];
      const aggregatedValue = indices.reduce((sum, idx) => {
        return sum + (dataArray[idx] || 0);
      }, 0);
      aggregatedData[key].push(aggregatedValue);
    });
  });

  return { aggregatedTimeAxis, aggregatedData };
};

// Mock yieldToBrowser
const yieldToBrowser = () => new Promise(resolve => setTimeout(resolve, 0));

// Simulate transformMpsResponse function (simplified version matching useSupply.ts)
const transformMpsResponse = async (response, itemsData) => {
  if (!response || !response.time_axis || !response.locations) {
    return [];
  }

  const { time_axis, locations } = response;
  const tables = [];
  
  const PRODUCTS_PER_CHUNK = 5;
  const hasInitialInventory = locations.some(location =>
    location.products.some(product =>
      product.initial_inventory !== undefined && product.initial_inventory !== null
    )
  );

  // Pre-build lookup maps
  const locationMap = new Map();
  const productMap = new Map();
  
  if (itemsData) {
    itemsData.forEach(loc => {
      const locId = typeof loc.id === 'string' ? parseInt(loc.id, 10) : loc.id;
      const productsMap = new Map();
      loc.products.forEach(prod => {
        productsMap.set(prod.id, prod);
        if (!productMap.has(prod.id)) {
          productMap.set(prod.id, { name: prod.name, locationName: loc.name });
        }
      });
      locationMap.set(loc.id, { name: loc.name, products: productsMap });
      locationMap.set(locId, { name: loc.name, products: productsMap });
    });
  }

  let productCount = 0;
  for (const location of locations) {
    const locationData = locationMap.get(location.id) || locationMap.get(String(location.id));
    const locationName = locationData?.name || `Location ${location.id}`;

    for (const product of location.products) {
      if (productCount > 0 && productCount % PRODUCTS_PER_CHUNK === 0) {
        await yieldToBrowser();
      }
      productCount++;

      const productData = locationData?.products.get(product.id) || productMap.get(product.id);
      const productName = productData?.name || `Product ${product.id}`;
      const initialInventory = product.initial_inventory ?? 0;

      // Aggregate all data arrays
      const aggregatedResult = batchAggregateByDate(time_axis, {
        forecasts: product.forecasts || [],
        salesOrders: product.sales_orders || [],
        dependentDemand: product.dependent_demand || [],
        distributionDemand: product.distribution_demand || [],
        plannedReceipts: product.planned_receipts || [],
        confirmedReceipts: product.confirmed_receipts || [],
        committedReceipts: product.committed_receipts || [],
        projected_inventory: product.projected_inventory || [],
        days_coverage: product.days_coverage || [],
        total_demand: product.total_demand || [],
        total_receipts: product.total_receipts || [],
      });

      const {aggregatedTimeAxis} = aggregatedResult;
      const {forecasts} = aggregatedResult.aggregatedData;
      const {salesOrders} = aggregatedResult.aggregatedData;
      const {dependentDemand} = aggregatedResult.aggregatedData;
      const {distributionDemand} = aggregatedResult.aggregatedData;
      const {plannedReceipts} = aggregatedResult.aggregatedData;
      const {confirmedReceipts} = aggregatedResult.aggregatedData;
      const {committedReceipts} = aggregatedResult.aggregatedData;
      const projectedInventory = aggregatedResult.aggregatedData.projected_inventory;
      const daysCoverage = aggregatedResult.aggregatedData.days_coverage;
      const totalDemand = aggregatedResult.aggregatedData.total_demand;
      const totalReceipts = aggregatedResult.aggregatedData.total_receipts;

      // Build row configs
      const rowConfigs = [
        { key: 'forecast', row_title: 'Forecast', editable: false, className: 'bg-primary-dark text-black', dataArray: forecasts },
        { key: 'sales_orders', row_title: 'Sales orders', editable: false, className: 'bg-primary-dark text-black', dataArray: salesOrders },
        { key: 'dependent_demand', row_title: 'Dependent Demand', editable: false, className: 'bg-primary-dark text-black', dataArray: dependentDemand },
        { key: 'distribution_demand', row_title: 'Distribution Demand', editable: false, className: 'bg-primary-dark text-black', dataArray: distributionDemand },
        { key: 'total_demand', row_title: 'Total Demand', editable: false, className: 'font-bold bg-primary-darker text-black', dataArray: totalDemand },
        { key: 'planned_receipt', row_title: 'Planned Receipt', editable: true, className: 'bg-white text-black', dataArray: plannedReceipts },
        { key: 'confirmed_receipt', row_title: 'Confirmed Receipt', editable: false, className: 'bg-primary-dark text-black', dataArray: confirmedReceipts },
        { key: 'committed_receipts', row_title: 'Committed Receipts', editable: false, className: 'bg-primary-dark text-black', dataArray: committedReceipts },
        { key: 'total_receipts', row_title: 'Total Receipts', editable: false, className: 'font-bold bg-primary-darker text-black', dataArray: totalReceipts },
        { key: 'projected_inventory', row_title: 'Projected inventory', editable: false, className: 'bg-primary-dark text-black', dataArray: projectedInventory },
        { key: 'days_coverage', row_title: 'Days Coverage', editable: false, className: 'bg-primary-dark text-black', dataArray: daysCoverage },
      ];

      // Build row data
      const rowData = rowConfigs.map((config) => {
        const row = {
          key: config.key,
          row_title: config.row_title,
          editable: config.editable,
          className: config.className,
          initial: config.key === 'projected_inventory' ? initialInventory : null,
        };

        aggregatedTimeAxis.forEach((normalizedDate, index) => {
          const value = config.dataArray && Array.isArray(config.dataArray) && config.dataArray.length > index
            ? (config.dataArray[index] ?? 0)
            : 0;
          row[normalizedDate] = value;
        });

        return row;
      });

      // Build columns
      const columns = [
        { key: 'row_title', dataIndex: 'row_title', fixed: 'left', width: 150, title: '' },
        ...(hasInitialInventory ? [{ key: 'initial', title: 'INITIAL', dataIndex: 'initial', fixed: 'left' }] : []),
        ...aggregatedTimeAxis.map((normalizedDate) => ({
          key: normalizedDate,
          title: normalizedDate,
          dataIndex: normalizedDate,
          editable: true,
          render: (value) => {
            const displayValue = typeof value === 'number'
              ? (Number.isInteger(value) ? value : Number(value).toFixed(2))
              : (value ?? '');
            return displayValue;
          },
        })),
      ];

      tables.push({
        rowData,
        columns,
        productName,
        locationName,
        locationId: location.id,
        productId: product.id,
      });
    }
  }

  return tables;
};

// Load and test with real data
async function testWithRealData() {
  console.log('🚀 Testing MPS Transformation with Real Data (mps.json)\n');
  console.log('='.repeat(70));

  try {
    // Load the actual JSON file
    const jsonPath = path.join(__dirname, 'mps.json');
    console.log(`📂 Loading: ${jsonPath}`);
    const rawData = fs.readFileSync(jsonPath, 'utf8');
    const response = JSON.parse(rawData);

    console.log(`✅ File loaded successfully`);
    console.log(`   File size: ${(rawData.length / 1024 / 1024).toFixed(2)} MB`);
    console.log(`   Time axis length: ${response.time_axis?.length || 0}`);
    console.log(`   Locations: ${response.locations?.length || 0}`);
    
    const totalProducts = response.locations?.reduce((sum, loc) => sum + (loc.products?.length || 0), 0) || 0;
    console.log(`   Total products: ${totalProducts}`);
    
    const productsPerLocation = response.locations?.map(loc => loc.products?.length || 0) || [];
    console.log(`   Products per location: ${JSON.stringify(productsPerLocation)}`);

    // Check data structure
    if (response.locations && response.locations.length > 0) {
      const firstProduct = response.locations[0]?.products?.[0];
      if (firstProduct) {
        console.log(`\n📊 First Product Sample:`);
        console.log(`   Product ID: ${firstProduct.id}`);
        console.log(`   Initial inventory: ${firstProduct.initial_inventory ?? 'N/A'}`);
        console.log(`   Forecasts array length: ${firstProduct.forecasts?.length || 0}`);
        console.log(`   Has projected_inventory: ${!!firstProduct.projected_inventory}`);
        console.log(`   Has days_coverage: ${!!firstProduct.days_coverage}`);
        console.log(`   Has total_demand: ${!!firstProduct.total_demand}`);
        console.log(`   Has total_receipts: ${!!firstProduct.total_receipts}`);
      }
    }

    // Generate mock itemsData (since we don't have it in the JSON)
    const itemsData = response.locations?.map((loc) => ({
      id: String(loc.id),
      name: `Location ${loc.id}`,
      products: loc.products?.map(prod => ({
        id: prod.id,
        name: `Product ${prod.id}`,
      })) || [],
    })) || [];

    console.log(`\n⚡ Starting transformation...`);
    const startTime = performance.now();
    
    const result = await transformMpsResponse(response, itemsData);
    
    const endTime = performance.now();
    const duration = endTime - startTime;

    console.log(`\n✅ Transformation completed!`);
    console.log(`   ⏱️  Duration: ${duration.toFixed(2)}ms (${(duration / 1000).toFixed(2)}s)`);
    console.log(`   📈 Tables generated: ${result.length}`);
    
    if (result.length > 0) {
      const firstTable = result[0];
      console.log(`   📋 First table:`);
      console.log(`      Location: ${firstTable.locationName}`);
      console.log(`      Product: ${firstTable.productName}`);
      console.log(`      Rows: ${firstTable.rowData.length}`);
      console.log(`      Columns: ${firstTable.columns.length}`);
      console.log(`      Date columns: ${firstTable.columns.filter(c => c.dataIndex !== 'row_title' && c.dataIndex !== 'initial').length}`);
    }

    // Performance assessment
    console.log(`\n📊 Performance Assessment:`);
    if (duration < 500) {
      console.log(`   ✅ Excellent: < 500ms`);
    } else if (duration < 1000) {
      console.log(`   ✅ Good: < 1 second`);
    } else if (duration < 2000) {
      console.log(`   ⚠️  Acceptable: < 2 seconds`);
    } else {
      console.log(`   ❌ Slow: > 2 seconds`);
    }

    // Check if UI would freeze (if duration > 3s, it might cause issues)
    if (duration > 3000) {
      console.log(`   ⚠️  WARNING: Transformation might cause UI freeze (> 3 seconds)`);
    } else {
      console.log(`   ✅ UI should remain responsive (async chunking prevents freeze)`);
    }

    console.log('\n' + '='.repeat(70));
    console.log('✅ Test completed successfully!\n');

  } catch (error) {
    console.error('❌ Error:', error.message);
    console.error(error.stack);
    process.exit(1);
  }
}

// Run the test
testWithRealData().catch(console.error);









