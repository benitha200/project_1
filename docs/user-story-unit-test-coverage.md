# Unit Test Coverage – Creation and Updates

## Context

The Barbados application requires comprehensive unit test coverage to ensure code quality, prevent regressions, and facilitate safe refactoring.

---

## Scope

- **In scope:** 
  - Creation of new unit tests for components, hooks, pages, and utilities that lack test coverage
  - Updates to existing unit tests to align with current implementation
  - Improvement of test quality, readability, and maintainability
  - Coverage reporting and monitoring
---

## Requirements

### 1. Test Coverage Analysis

- [x] Identify components, hooks, pages, and utilities without unit tests
- [x] Review existing test coverage reports
- [x] Document gaps in test coverage by module (MPS, S&OP, Demand, Analytics, Supply)

---

### 2. Test Creation

- [ ] **Hooks:** Create or update tests for hooks
- [x] **Components:** Create tests for components
- [ ] **Pages:** Create tests for pages (Demand, Analytics, MPS, IDR Settings)
- [x] **Utilities:** Create tests for utilities

---

### 3. Test Updates and Maintenance

- [ ] Review and update tests that are failing or outdated
- [x] Update mocks to match current API contracts

---

### 4. CI/CD Integration

- [ ] Ensure tests run in GitLab CI pipeline
- [ ] Generate and publish coverage reports

---

## Acceptance Criteria

- [ ] Test coverage gaps are identified and documented
- [ ] New unit tests are created for untested components, hooks, pages, and utilities
- [x] Existing tests are updated to reflect current implementation
- [ ] Tests run automatically in GitLab CI pipeline
- [ ] Coverage reports are generated and accessible

---

## Test Files Reference

### Old existing test files

Tests that existed before this week (created in December 2025):

**Pages** (`tests/pages/`)
- `pages/supply/index.test.tsx`
- `pages/supply/supplyNavigator.test.tsx`
- `pages/supply/extractItemsFromNode.test.tsx`
- `pages/supply/extractItems.test.tsx`
- `pages/sop/index.test.tsx`

**Hooks** (`tests/hooks/`)
- `hooks/useAnalytics.test.tsx`
- `hooks/useLogout.test.tsx`
- `hooks/useTreeData.test.tsx`

**Components** (`tests/components/`)
- `components/Scaffold.test.tsx`
- `components/TreeNavigator.test.tsx`

**Utils** (`tests/utils/`)
- `utils/elementizers.test.tsx`
- `utils/helpersIndex.test.ts`
- `utils/weekDataConverter.test.ts`

### New test files

**Hooks** (`tests/hooks/`)
- `hooks/useIdr.test.tsx`
- `hooks/useInventoryOptimization.test.tsx`
- `hooks/useNavAttributes.test.tsx`
- `hooks/useMediaQuery.test.tsx`
- `hooks/useSop.test.tsx`
- `hooks/useSupply.test.tsx`
- `hooks/useAuthSync.test.tsx`
- `hooks/useDemand.test.tsx`
- `hooks/useDemandFilters.test.tsx`
- `hooks/useFva.test.tsx`

**Components** (`tests/components/`)
- `components/pages/supply/IdrGrid.test.tsx`
- `components/pages/settings/SettingsMenu.test.tsx`
- `components/pages/settings/NavigatorSettings.test.tsx`