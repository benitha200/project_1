/**
 * Performance test for MPS transformation
 * Tests the transformMpsResponse function with realistic data sizes
 */

// Mock the batchAggregateByDate function (simplified version for testing)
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

// Simulate transformMpsResponse function (simplified version)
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

// Generate test data
function generateTestData(timePeriods, numLocations, productsPerLocation) {
  const time_axis = [];
  const now = new Date();
  for (let i = 0; i < timePeriods; i++) {
    const date = new Date(now);
    date.setDate(date.getDate() + i);
    // Generate multiple entries per day with different hours
    for (let h = 0; h < 3; h++) {
      const hour = String(8 + h).padStart(2, '0');
      const minutes = String(Math.floor(Math.random() * 60)).padStart(2, '0');
      const seconds = String(Math.floor(Math.random() * 60)).padStart(2, '0');
      const dateStr = `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')} ${hour}:${minutes}:${seconds}`;
      time_axis.push(dateStr);
    }
  }

  const locations = [];
  for (let locId = 1; locId <= numLocations; locId++) {
    const products = [];
    for (let prodId = 1; prodId <= productsPerLocation; prodId++) {
      products.push({
        id: prodId,
        initial_inventory: Math.floor(Math.random() * 1000),
        forecasts: Array(time_axis.length).fill(0).map(() => Math.floor(Math.random() * 100)),
        sales_orders: Array(time_axis.length).fill(0).map(() => Math.floor(Math.random() * 50)),
        dependent_demand: Array(time_axis.length).fill(0).map(() => Math.floor(Math.random() * 30)),
        distribution_demand: Array(time_axis.length).fill(0).map(() => Math.floor(Math.random() * 20)),
        planned_receipts: Array(time_axis.length).fill(0).map(() => Math.floor(Math.random() * 80)),
        confirmed_receipts: Array(time_axis.length).fill(0).map(() => Math.floor(Math.random() * 40)),
        committed_receipts: Array(time_axis.length).fill(0).map(() => Math.floor(Math.random() * 25)),
        projected_inventory: Array(time_axis.length).fill(0).map(() => Math.floor(Math.random() * 500)),
        days_coverage: Array(time_axis.length).fill(0).map(() => Math.random() * 30),
        total_demand: Array(time_axis.length).fill(0).map(() => Math.floor(Math.random() * 150)),
        total_receipts: Array(time_axis.length).fill(0).map(() => Math.floor(Math.random() * 100)),
      });
    }
    locations.push({
      id: locId,
      products,
    });
  }

  const itemsData = locations.map((loc, _idx) => ({
    id: String(loc.id),
    name: `Location ${loc.id}`,
    products: loc.products.map(prod => ({
      id: prod.id,
      name: `Product ${prod.id}`,
    })),
  }));

  return {
    time_axis,
    locations,
    itemsData,
  };
}

// Run performance tests
async function runPerformanceTests() {
  console.log('🚀 Starting MPS Transformation Performance Tests\n');
  console.log('='.repeat(60));

  const testCases = [
    { name: 'Small (30 days, 1 location, 5 products)', timePeriods: 30, numLocations: 1, productsPerLocation: 5 },
    { name: 'Medium (90 days, 5 locations, 10 products)', timePeriods: 90, numLocations: 5, productsPerLocation: 10 },
    { name: 'Large (180 days, 10 locations, 15 products)', timePeriods: 180, numLocations: 10, productsPerLocation: 15 },
    { name: 'XLarge (263 days, 17 locations, 11 products) - Your case', timePeriods: 263, numLocations: 17, productsPerLocation: 11 },
    { name: 'Huge (787 days, 1 location, 11 products) - API response', timePeriods: 787, numLocations: 1, productsPerLocation: 11 },
  ];

  for (const testCase of testCases) {
    console.log(`\n📊 Test: ${testCase.name}`);
    console.log(`   Time periods: ${testCase.timePeriods} days (${testCase.timePeriods * 3} entries with different hours)`);
    console.log(`   Locations: ${testCase.numLocations}`);
    console.log(`   Products per location: ${testCase.productsPerLocation}`);
    console.log(`   Total products: ${testCase.numLocations * testCase.productsPerLocation}`);
    
    const testData = generateTestData(
      testCase.timePeriods,
      testCase.numLocations,
      testCase.productsPerLocation
    );

    const totalEntries = testData.time_axis.length * testCase.numLocations * testCase.productsPerLocation * 11; // 11 data arrays
    console.log(`   Total data points: ${totalEntries.toLocaleString()}`);

    // Warm up
    await transformMpsResponse(
      { time_axis: testData.time_axis, locations: testData.locations.slice(0, 1) },
      testData.itemsData.slice(0, 1)
    );

    // Run actual test
    const startTime = performance.now();
    const result = await transformMpsResponse(
      { time_axis: testData.time_axis, locations: testData.locations },
      testData.itemsData
    );
    const endTime = performance.now();
    const duration = endTime - startTime;

    console.log(`   ✅ Transformation completed`);
    console.log(`   ⏱️  Duration: ${duration.toFixed(2)}ms (${(duration / 1000).toFixed(2)}s)`);
    console.log(`   📈 Tables generated: ${result.length}`);
    console.log(`   ⚡ Speed: ${(totalEntries / duration).toFixed(0)} data points/ms`);
    
    if (duration > 3000) {
      console.log(`   ⚠️  WARNING: Transformation took longer than 3 seconds!`);
    } else if (duration > 1000) {
      console.log(`   ⚠️  Notice: Transformation took longer than 1 second`);
    } else {
      console.log(`   ✅ Performance: Excellent (< 1 second)`);
    }
  }

  console.log('\n' + '='.repeat(60));
  console.log('✅ Performance tests completed!\n');
}

// Run the tests
runPerformanceTests().catch(console.error);

