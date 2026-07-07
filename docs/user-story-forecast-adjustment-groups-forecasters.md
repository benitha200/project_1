# Forecast – Multiple Adjustment Groups & Forecaster APIs

As an administrator or planning lead,  
I want customers to define **multiple forecast adjustment groups** beyond the legacy Sales Rep / Planner pairing (e.g. Finance, Marketing), assign **forecasters** to those groups, and expose each group as its own lane for values and messages,  
So that every stakeholder who may adjust forecasts has a clear identity, permissions, and traceability without being limited to a single planner role.

As a **forecaster** user,  
I want to belong to a **forecaster group** and still **perform forecasting** in the product,  
So that group membership defines how my adjustments are labeled and stored, not whether I can forecast at all.

---

## Context

Today the product effectively assumes a narrow set of roles (e.g. Sales Rep and Planner) and a **single** planner-style adjustment path. Real customers need **several parallel “voices”** on the forecast—Finance, Marketing, Operations, and more—each with its own adjustments and optional commentary. Those groups should be **data-driven**: created and listed via APIs, not hard-coded in the UI. New groups must **surface immediately** in the forecast grid as additional adjustment rows so planners always work against the current org structure.

---

## Scope

- **In scope:** Forecaster and Forecaster Group APIs (read + create), loading adjustment groups from the **forecast** domain APIs, per-group adjustment **values** and **messages**, UI rows driven by API data, automatic appearance of new groups after creation.
- **Out of scope:** Redefining core demand algorithms; unrelated RBAC for non-forecast modules unless required to gate forecaster actions.

---

## Requirements

### 1. Integrate Forecaster and Forecaster Group APIs (fetch & create)

- [ ] **Forecasters:** Call the Forecaster API to **list** forecasters and to **create** forecasters where the API allows (payloads and errors aligned with backend contracts).
- [ ] **Forecaster groups:** Call the Forecaster Group API to **list** groups and to **create** new groups (e.g. Finance, Marketing) per customer configuration.
- [ ] Handle loading, empty, and error states; avoid stale UI after create (refresh or optimistic update per existing patterns).
- [ ] Map API identifiers to UI keys consistently so per-group edits round-trip reliably.

### 2. Retrieve adjustment groups dynamically from the forecast API

- [ ] **Do not** hard-code a fixed list of adjustment groups for the forecast grid.
- [ ] **Fetch** the set of adjustment groups from the forecast API (or the documented endpoint that aggregates group + forecast context) so the UI always reflects server-side configuration.
- [ ] When the API returns new or reordered groups, the forecast adjustment section **updates** without requiring a full app redeploy.

### 3. Per-group adjustment values and messages

- [ ] For each adjustment group returned by the API, users can **enter and update** the **adjustment value** (same validation rules as today’s single-planner path unless product specifies stricter rules per group).
- [ ] For each group, users can **enter and update** an optional **message** (or comment) tied to that group’s adjustment, persisted through the same forecast/adjustment save flow the backend exposes.
- [ ] Clear labeling shows **which group** each value and message belongs to (group display name from API).

### 4. New forecaster groups appear as new adjustment rows

- [ ] When a customer **creates** a new forecaster group via API (or in-app flow backed by that API), that group **automatically appears** as a **new row** (or equivalent row model) in the forecast adjustment UI—no manual developer step.
- [ ] Existing groups and saved data remain intact; new rows start from empty/default state per API rules.

### 5. Forecaster users and forecasting capability

- [ ] A user assigned as a **forecaster** (and placed in a forecaster group) can still **use forecasting features** (e.g. demand/forecast adjustments they are allowed to make); group membership defines **attribution**, not a blanket denial of forecasting.
- [ ] Document or implement any **permission** matrix differences (e.g. read-only Finance vs editable Marketing) **only** if specified by API/backend; otherwise default to existing edit rules per environment.

---

## Acceptance Criteria

- [ ] Forecasters and forecaster groups are **created and listed** through integrated APIs; the UI does not rely on a hard-coded single “planner” only.
- [ ] Adjustment groups for the forecast view are **loaded dynamically** from the forecast API.
- [ ] Users can **save and update** adjustment **values** and **messages** **per group**, with labels matching API-provided group names.
- [ ] **Newly created** forecaster groups **show up as new adjustment rows** without code changes or redeploy.
- [ ] **Forecaster** users in a group can **forecast** per product rules; regressions in legacy Sales Rep / Planner flows are covered by QA or automated tests where applicable.
