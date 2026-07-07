# Add Forecast Navigator Settings in Settings

As a planner or sales user,  
I want to configure Forecast Navigator settings (level, granularity, horizon, and history),  
So that forecast calculations use consistent navigator attributes and time settings.

---

## Requirements

### 1. Placement and Visibility

- [ ] Add a new section named **Forecast Navigator Settings** directly below **Navigator Settings**.
- [ ] Keep role-based create permissions aligned with existing settings behavior.

### 2. Three UI States

- [ ] **Add Forecast Navigator** state: user can create a new forecast setting.
- [ ] **Empty state**: show a clear call-to-action when no forecast settings exist.
- [ ] **ForecastNavigatorList** state: show existing forecast settings cards.

### 3. Form Fields and UX

- [ ] **Forecast Level** selector sourced from navigator attributes.
  - [ ] `entity_types` + `attributes` (e.g. `product.id`)
- [ ] **Granularity** selector with options:
  - [ ] Days
  - [ ] Weeks
  - [ ] Months
- [ ] **Horizon** numeric input (`>= 1`).
- [ ] **History** numeric input (`>= 1`).

### 4. API Contract

- [ ] Fetch forecast settings from `GET /core/settings`.
- [ ] Create forecast setting with `POST /core/settings` and payload:
  - [ ] `forecast_level`
  - [ ] `forecast_granularity`
  - [ ] `horizon`
  - [ ] `history`

### 5. Error Handling and Feedback

- [ ] Show success toast after create.
- [ ] Show API error messages when present.
- [ ] Refresh forecast list after create.

### 6. Testing

- [ ] Add tests to verify forecast level options render from both supported navigator shapes.
- [ ] Add tests to verify create request payload matches expected API contract.

---

## Acceptance Criteria

- [ ] UI supports add, empty, and list states.
- [ ] Forecast Level dropdown is populated from navigator `entity_types` + `attributes`.
- [ ] Granularity uses Days/Weeks/Months button group.
- [ ] Create action posts correct payload to `/core/settings`.
- [ ] Automated tests cover the new core behavior.
