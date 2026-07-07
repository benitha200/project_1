# Supply Navigator Test Suite

This directory contains comprehensive tests for the Supply Navigator functionality, focusing on item extraction from tree nodes with `_ITEM_ID_` leaf nodes.

## Test Files

### 1. `extractItems.test.tsx`
Tests for `buildTree` function with `_ITEM_ID_` nodes and tree traversal logic:
- Building trees with `_ITEM_ID_` leaf nodes
- Handling `empty_history` property
- Preserving item ID values
- Tree traversal and node finding
- Edge cases (empty trees, deep nesting, etc.)

### 2. `extractItemsFromNode.test.tsx`
Unit tests for the core `extractItemsFromNode` logic:
- Node not found scenarios
- Item ID parsing (locationId-productId format)
- Item ID parsing (numeric ID format)
- Tree traversal scenarios
- Edge cases with itemsData
- Item ID format edge cases

### 3. `supplyNavigator.test.tsx`
Integration tests for the Supply Navigator in the Supply page component:
- Tree node selection
- Item extraction on selection
- MPS API calls with item_ids
- Response data storage
- Error handling

## Test Coverage Goals

- **Target Coverage: 95%+**
- **Key Areas Covered:**
  - `extractItemsFromNode` function: All branches and edge cases
  - `buildTree` with `_ITEM_ID_` nodes: Entity type handling
  - Tree traversal: Recursive item collection
  - Item ID parsing: Both formats (locationId-productId and numeric)
  - Error handling: Null/undefined values, empty data, invalid formats
  - Integration: Full flow from selection to API call

## Running Tests

```bash
# Run all supply navigator tests
npm test -- tests/pages/supply

# Run with coverage
npm test -- tests/pages/supply --coverage --collectCoverageFrom="src/pages/supply/index.tsx"

# Run specific test file
npm test -- tests/pages/supply/extractItems.test.tsx
```

## Test Scenarios Covered

### Tree Building
- ✅ `_ITEM_ID_` nodes without entity_type
- ✅ `empty_history` property handling
- ✅ Item ID value preservation
- ✅ Root level `_ITEM_ID_` nodes
- ✅ Deep nested structures

### Item Extraction
- ✅ Node not found
- ✅ Empty tree/data
- ✅ locationId-productId format parsing
- ✅ Numeric ID parsing
- ✅ Multiple items extraction
- ✅ Nested tree traversal
- ✅ Mixed valid/invalid item IDs
- ✅ Null/undefined handling

### Integration
- ✅ Tree selection handler
- ✅ API call with item_ids
- ✅ Response data storage
- ✅ Error scenarios

## Key Test Patterns

1. **Mock Structure**: Uses jest mocks for Storage, API, and elementizers
2. **Tree Building**: Creates realistic tree structures with `_ITEM_ID_` nodes
3. **Data Matching**: Tests item ID matching against mock itemsData
4. **Edge Cases**: Comprehensive coverage of null, undefined, empty, and invalid scenarios

