# Bug Stabilization – Planning Modules (MPS, S&OP, Demand, Analytics)

## Context

The current planning applications (MPS, S&OP, Demand, Analytics) contain a set of UI and functional inconsistencies that impact usability, performance, and correctness. This story aims to systematically review each module, identify defects, and implement targeted fixes to improve stability and user experience.

---

## Scope

- **Modules in scope:** MPS, S&OP, Demand, Analytics.
- **Focus:** Bug finding and bug fixing within each module, plus small UX/polish improvements where clearly justified.
- **Out of scope:** Large new features or redesigns that are not strictly required to close identified defects.

---

## Requirements

### 1. MPS

- [ ] **Planning parameters renaming**
  - [ ] Audit all planning parameter labels and tooltips.
  - [ ] Align naming with the latest functional specification / business glossary.
  - [ ] Ensure consistency across navigation, grids, dialogs, and API payload mappings.

- [ ] **Heuristic call correctness**
  - [ ] Verify that the correct heuristic endpoint is called for each relevant MPS action.
  - [ ] Confirm all required parameters are passed with correct types and units.
  - [ ] Handle and surface heuristic call errors gracefully (user feedback, logging, and retry/disable patterns as needed).

- [ ] **Navigation loading performance**
  - [ ] Analyze current navigation loading flow (API calls, data transformations, rendering).
  - [ ] Reduce API round-trips and unnecessary re-renders where possible.
  - [ ] Implement optimizations (caching, virtualization, pagination, lazy loading, etc.) to significantly reduce initial navigation load time.

- [ ] **Node click performance**
  - [ ] Profile interactions when clicking on a node in the navigation/tree.
  - [ ] Minimize heavy computations or redundant requests triggered on each click.
  - [ ] Ensure node expansion/content loading feels responsive under typical data volumes.

- [ ] **MPS grid polish**
  - [ ] Apply a maximum column width of `100px` where applicable in the MPS grid.
  - [ ] Verify that text truncation/ellipsis, tooltips, and resizing behave consistently.
  - [ ] Ensure grid layout remains responsive and readable across common screen sizes.

---

### 2. S&OP

- [ ] **Bug pass on core flows**
  - [ ] Review end-to-end S&OP workflows (data loading, scenario selection, approvals, etc.) for errors, crashes, and confusing states.
  - [ ] Fix high-impact bugs affecting data correctness or user actions (e.g. save, approve, navigate).
  - [ ] Align UI labels, tooltips, and messages with current business terminology.

- [ ] **Performance and UX**
  - [ ] Identify obvious performance bottlenecks (slow views, heavy tables, redundant calls).
  - [ ] Implement low-risk improvements that enhance perceived speed and clarity (loading states, error messages, empty states).

---

### 3. Demand

- [ ] **Editable fields behavior**
  - [ ] Validate which demand grid rows and date columns are editable for:
    - Planner users (`Forecast adjustments (Planner)`, `Actual Sales adjustments` when allowed).
    - Sales users (`Forecast adjustments (Sales Rep)`).
  - [ ] Ensure inline editing works reliably:
    - Correct focus into the cell, ESC to cancel, ENTER/blur to save.
    - Proper rollback when the backend rejects a change (no crashes from frozen row objects).
  - [ ] Confirm adjustments are sent with the correct payload:
    - Item vs selector (including lower‑cased selector keys).
    - Granularity and horizon range values.
    - Statistical model metadata when available.
  - [ ] Verify that, after a successful save, the grid is refreshed from the backend response and closes the editing state.

- [ ] **Planning interactions and calculations**
  - [ ] Horizon range defaults:
    - For daily granularity, default planning horizon is **from yesterday to 45 days in the future**.
    - Weekly/monthly defaults remain aligned with existing behavior.
  - [ ] Demand adjustments:
    - Confirm that adjustments update the appropriate series (actual/sales/planner adj rows).
    - Confirm that **Consensus Demand** values change only based on backend‑recalculated consensus, not ad‑hoc frontend math.
  - [ ] API interactions:
    - Ensure only one planning forecast request is triggered per user action (no duplicate calls on horizon change or initial load).
    - For update failures such as missing `stats_model` or invalid cycles, show clear Ant Design messages and avoid leaving the grid in an inconsistent state.

- [ ] **General bug sweep**
  - [ ] Capture and fix visual glitches, alignment issues, and inconsistent styles in the demand views (table headers, current‑day highlight, previous‑cycle icons).
  - [ ] Standardize loading, empty, and error states across demand pages and ensure meaningful error messages for conflicts (e.g. “No active planning cycle found …”).

---

### 4. Analytics

- [ ] **Data correctness**
  - [ ] Validate that analytics widgets, charts, and KPIs use the correct data sources and filters.
  - [ ] Fix any mismatches between analytics outputs and underlying transactional/planning data.

- [ ] **Editable fields and planning behavior**
  - [ ] Where analytics views expose editable or interactive planning inputs, verify which fields are editable and under which conditions.
  - [ ] Ensure edits are correctly validated, persisted, and reflected in downstream analytics (same expectations as Demand module).
  - [ ] Fix any discrepancies between edited values, recalculated KPIs, and what is stored in the backend.

- [ ] **Usability and performance**
  - [ ] Identify and address slow-loading analytics views.
  - [ ] Fix layout or responsiveness issues that make dashboards hard to read.
  - [ ] Ensure filters, drill-downs, and navigation inside analytics screens behave consistently.

---

## Acceptance Criteria

- [ ] **MPS:** Planning parameters are consistently named; heuristic calls are correct and robust; navigation and node interactions are noticeably faster; grid columns respect a `max-width: 100px` without breaking usability.
- [ ] **S&OP:** No known blocking bugs in main workflows; terminology and messages are consistent; performance is acceptable for standard datasets.
- [ ] **Demand:** Editable fields behave reliably with correct validations and persistence; planning interactions produce correct and traceable outcomes.
- [ ] **Analytics:** Analytics data is trusted by stakeholders; charts and KPIs match backend sources; dashboards are performant and readable.
- [ ] **Quality:** No new critical/severe defects introduced; automated and/or regression tests updated where relevant; changes are documented in release notes or internal changelog.
