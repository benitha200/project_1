# Demand – Bulk Adjustments (Multi-Cell Selection)

As a planner or seller,  
I want to select multiple cells in the demand table, enter one adjustment amount, and apply it to every selected cell in a single submit action,  
So that I can correct or align many periods or rows quickly without repeating the same entry cell by cell.

---

## Context

Demand planning often requires the same correction (e.g. a uniform override or a shared target) across several time buckets, products, or dimensions. Today, entering the same value repeatedly is slow and error-prone. Bulk adjustment lets users treat a selection as one logical edit and submit once.

---

## Scope

- **In scope:** Demand forecast table (or equivalent demand correction grid), multi-cell selection, single value entry, one submission that applies the value to all selected editable cells.
- **Out of scope:** New forecasting algorithms, backend batching beyond what is needed to persist the adjustment, unrelated modules.

---

## Requirements

### 1. Selection

- [ ] Users can select **multiple cells** in the demand table using patterns consistent with the app (e.g. click-drag, Shift+click, or platform-appropriate multi-select), without breaking existing single-cell editing.
- [ ] Only **editable** demand cells participate in bulk apply; read-only or locked cells are excluded or clearly surfaced as skipped.
- [ ] Clear visual feedback shows which cells are in the current selection before apply.

### 2. Single value entry

- [ ] When two or more cells are selected, the user can open **one** input (toolbar, inline panel, or modal—aligned with existing Demand UX) to enter **one** numeric adjustment amount.
- [ ] The entered value applies to **all** selected cells that accept that adjustment type (same rules as single-cell entry).
- [ ] Validation matches single-cell rules (format, min/max, business constraints); invalid values are blocked with clear messages before submit.

### 3. Submit once

- [ ] **One** primary action (e.g. **Apply** or **Submit adjustment**) commits the bulk change for all selected cells.
- [ ] On success, users get confirmation (toast or inline feedback) indicating how many cells were updated.
- [ ] On partial failure (e.g. some cells rejected by the server), surface which cells failed and why, without silently dropping errors.

### 4. Cancel and clear

- [ ] User can cancel bulk entry without changing the grid.
- [ ] Clearing selection or navigating away behaves predictably (unsaved bulk draft discarded or prompted per existing app patterns).

### 5. Accessibility and keyboard

- [ ] Bulk flow remains usable with keyboard where the table already supports it; focus order for the bulk value field and submit action is logical.

---

## Acceptance Criteria

- [ ] A planner/seller can select multiple demand cells, enter **one** amount, and apply it to **all** selected editable cells in **one** submit.
- [ ] Validation and business rules are consistent with per-cell adjustments.
- [ ] Users always know what is selected and whether the operation succeeded or partially failed.
- [ ] No regression to single-cell edit or table navigation; QA covers multi-select, validation failure, and API error paths.
