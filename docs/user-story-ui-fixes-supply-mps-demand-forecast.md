# UI Fixes – Supply, MPS, Demand, and Forecasting Selection

## Context

Several usability defects impact daily planning workflows across Supply, MPS, and Demand/Forecasting screens. This story consolidates the fixes into one delivery scope so users can navigate, configure planning parameters, enter corrections, and track selected forecasting methods reliably.

---

## Scope

- **Modules in scope:** Supply, MPS, Demand (including horizon/table navigation), Forecasting method selection panel.
- **Focus:** Functional bug fixes and UI/UX clarity improvements.
- **Out of scope:** New planning logic, algorithm changes, or large redesigns.

---

## Requirements

### 1. Supply module – Navigator not clickable on first load

- [ ] Reproduce and fix the state where the navigator is visible but nodes are not clickable when entering the Supply module.
- [ ] Ensure users can select navigator items immediately after module load, without needing to re-apply filters.
- [ ] Verify filter state hydration does not block click handlers or tree interaction state.

---

### 2. MPS – Planning Parameters Drawer (Lot Size Procedure)

- [ ] In `Planning Parameters Drawer`, when `Lot Size Procedure = Fixed lot`, display an input field named `Fixed lot size`.
- [ ] Ensure the `Fixed lot size` field is hidden/disabled for non-fixed lot procedures.
- [ ] Validate `Fixed lot size` input (numeric, positive, and aligned with backend constraints).
- [ ] Include `Fixed lot size` in save payload only when the selected procedure requires it.

---

### 3. Demand – Forecast correction input usability

- [ ] Increase forecast correction field size (or editable cell/input width) so values can be entered and reviewed comfortably.
- [ ] Keep alignment and responsiveness consistent across common screen sizes and zoom levels.
- [ ] Ensure larger inputs do not break table layout, overflow behavior, or keyboard navigation.

---

### 4. Forecasting method panel – Selected option visibility

- [ ] In the right-side forecasting method panel, always show a clear visual state for the currently selected method.
- [ ] Guarantee that exactly one method is selected by default when the panel opens (if business rules require single selection).
- [ ] When users expand/collapse methods, preserve and highlight the last selected method.
- [ ] Improve selected-state styling (e.g., radio state, check indicator, row highlight) so it is immediately identifiable.

---

### 5. Demand – Center view on load and horizon navigation

- [ ] On initial load (and when sensible after data refresh), **center the demand forecast grid** on a meaningful anchor (e.g. **today** or the current planning period) so users are not left at the far left of a long horizon.
- [ ] Add **navigation controls** for the time axis, for example:
  - Jump back / previous period
  - **Today** (or equivalent) to re-center on the current date
  - Next period / jump forward
- [ ] Keep controls consistent with existing Demand UI patterns (placement, labels, accessibility).
- [ ] If columns load progressively, surface **clear progress** (e.g. “Loaded X of Y columns”) so users understand partial vs full horizon.

---

## Acceptance Criteria

- [ ] **Supply:** Navigator is clickable immediately on module entry; no filter re-apply workaround is needed.
- [ ] **MPS:** `Fixed lot size` appears only for `Fixed lot` procedure, validates correctly, and persists correctly.
- [ ] **Demand:** Forecast correction fields are large enough for practical data entry without layout regressions.
- [ ] **Demand navigation:** The grid is centered appropriately on load; users can move along the horizon with explicit controls (including a way to jump to **today**).
- [ ] **Forecasting panel:** One active method is always clearly visible; users can always identify the last selected method.
- [ ] **Quality:** No regressions in related flows; test coverage or QA checklist updated for these scenarios.
