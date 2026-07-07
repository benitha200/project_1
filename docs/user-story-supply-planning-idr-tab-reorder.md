# Reorder and Rename Tabs/Modules: Supply Planning and IDR

## Context

The Supply area currently exposes **Supply Planning** and **IDR** as separate top-level navigation items. UX requirements call for renaming and reorganising into:

1. **Master Planning** (renamed from Supply Planning), with sub-tabs **MPS** and **Pegging** — **route: `/master-planning`**
2. **Details Production Scheduling (DPS)** — new top-level module (route: `/dps`)
3. **IO** (Inventory Optimisation) — new top-level module — **route: `/iop`** — with sub-tabs **IDR** and **IO**

---

## Requirements

### 1. Top-Level Navigation (new order)

- [x] **Demand Planning** — existing route `/demand`.
- [x] **Master Planning** — route **`/master-planning`**; label changed from "Supply Planning". Legacy `/supply` redirects to `/master-planning`.
- [x] **Details Production Scheduling (DPS)** — route **`/dps`**; placeholder page until content is ready.
- [x] **IO** (Inventory Optimisation) — route **`/iop`**; contains sub-tabs **IDR** and **IO**.
- [x] **S&OP** — existing route `/sop`.
- [x] **Analytics** — existing route `/analytics`.
- [x] Nav order (left → right): **Demand Planning**, **Master Planning**, **Details Production Scheduling (DPS)**, **IO**, **S&OP**, **Analytics** (IDR is no longer a standalone top-level item; it becomes a tab under IO).

### 2. Master Planning Module (formerly Supply Planning)

- [x] **Sub-tabs**
  - [x] **MPS** (Master Production Schedule / master plan) — current MPS supply chain table experience.
  - [x] **Pegging** — Pegging tab (moved from IDR/IO area). Initially can be a **placeholder page** until the existing Pegging view is migrated.
- [x] Tab order: **MPS** first, then **Pegging**; default view when opening Master Planning is MPS.
- [x] Use **MPS** and **Pegging** consistently in navigation and page titles; add tooltips where helpful.

### 3. Details Production Scheduling (DPS)

- [x] **DPS as its own top-level module**
  - [x] Expose **Details Production Scheduling (DPS)** as a top-level nav item with route `/dps`.
  - [x] **Placeholder page** with title and short message until real DPS content is implemented.

### 4. IO (Inventory Optimisation)

- [x] **IO as its own top-level module**
  - [x] Expose **IO** (Inventory Optimisation) as a top-level nav item with route `/iop`.
  - [x] **Sub-tabs**
    - [x] **IDR** (Inventory Dashboard Report) — current IDR grid/dashboard experience (moved from standalone IDR page).
    - [x] **IO** — current Inventory Optimisation tab (formerly “Optimization” in the IDR module).
  - [x] Tab order: **IDR** first, then **IO**; default view when opening IO is IDR.
- [x] Route `/idr` redirects to `/iop` (default tab IDR).

## Acceptance Criteria

- [x] Top nav shows **Demand Planning**, **Master Planning**, **Details Production Scheduling (DPS)**, **IO**, **S&OP**, and **Analytics** in the new order.
- [x] **Master Planning** has sub-tabs **MPS** and **Pegging**; default is MPS; Pegging can initially be a placeholder until the Pegging view is migrated.
- [x] **DPS** is a distinct top-level module with a placeholder page.
- [x] **IO** is a distinct top-level module with sub-tabs **IDR** and **IO**; default is IDR; existing IDR and Inventory Optimisation behaviour is preserved under IO.
- [x] **Tests** updated and passing.