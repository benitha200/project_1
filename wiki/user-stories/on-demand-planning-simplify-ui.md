# Demand planning – simplify UI and bar chart

---

## Title
As a planner, I want demand planning to use a fixed horizon and a bar chart so that the UI is simpler and values are easier to compare.

---
## Description
Simplify the Demand Planning experience by removing the date-range selector and the `made_on` concept from the UI and API, and by switching the planning chart from a line chart to a bar chart for clearer comparison of Actual, Model, and Forecast.

---

## Scope

### 1. Remove `made_on`
- Stop sending `made_on` in all demand planning API payloads (planning forecast fetch and update).
- Remove `made_on` from client state (e.g. `DemandPlanningState`, defaults) and from any selectors or payloads that still reference it.
- Ensure backend compatibility (or document that API must no longer require `made_on`).

### 2. Remove date range (picker)
- Remove the **Forecast Horizon** (date range) selector from the Demand Planning subheader.
- Horizon continues to be determined by app default (e.g. `getDefaultHorizonRange()`) and/or by the API response; users can no longer change the range from the Demand Planning page.

### 3. Use bar graph
- Replace the Demand Planning chart from a **line chart** to a **bar chart**.
- Keep the same series: Actual, Model, Forecast (and any existing behaviour, e.g. full screen).
- Ensure accessibility and legend/tooltip behaviour remain correct.

---

## Acceptance criteria

- [ ] No `made_on` is sent in any demand planning request; no `made_on` in relevant client state or defaults.
- [ ] Forecast Horizon (date range) picker is removed from the Demand Planning header; horizon is driven by default and/or API only.
- [ ] Demand Planning chart is a bar chart (same data: Actual, Model, Forecast) with legend and full-screen support unchanged.
- [ ] Existing tests updated or added as needed; no regressions in load/save/export flows.