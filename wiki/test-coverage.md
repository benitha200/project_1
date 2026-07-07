# Test Coverage – Guide for the Team

This page explains **what test coverage is**, **how to run it**, and **how to read the results**. No prior experience with testing is required.

---

## What is test coverage?

When we write **unit tests**, we run small pieces of the app in isolation to check they behave as expected. **Test coverage** is a report that answers: *“When we run all those tests, which parts of our code did we actually execute?”*

- **High coverage** = most of the code ran during tests → we have more confidence it works.
- **Low coverage** = a lot of code never ran → we might be missing tests for that part.

Coverage doesn’t replace thinking (“did we test the right behaviour?”), but it helps us see **gaps** so we know where to add or improve tests.

---

## Quick start: run tests and see coverage

From the project root, in a terminal:

```bash
yarn test:ci
```

Or with npm:

```bash
npm test -- --coverage --watchAll=false
```

- You’ll see a **summary table** in the terminal with percentages.
- An **HTML report** is generated in `coverage/` – open `coverage/lcov-report/index.html` in a browser to click through files and see which lines are covered.

That’s all you need to run coverage locally.

---

## What do the percentages mean?

The report shows four kinds of percentages. Here’s what they mean in plain language:

| Column    | What it measures |
|-----------|-------------------|
| **% Stmts** | Of all the *statements* (lines that do something), what % did at least one test run? |
| **% Branch** | When code has *choices* (e.g. `if/else`, `switch`), what % of those branches did a test hit? Low branch % often means we’re missing tests for error paths or edge cases. |
| **% Funcs** | Of all *functions* in the file, what % were called by at least one test? |
| **% Lines** | Of all *executable lines*, what % were run during tests? |

**Uncovered Line #s**  
That column lists **line numbers** in the source file that were *never* executed. Those are the best places to add or extend tests if you’re trying to improve coverage.

---

## Which code is included in the report?

We only measure coverage for **certain folders**. Everything else (e.g. many pages or components) might have tests, but it **won’t appear** in this report.

| Folder / file we measure | What’s in it (in simple terms) |
|---------------------------|----------------------------------|
| `src/lib/Hooks/**`        | Hooks (e.g. data fetching, state) used across the app |
| `src/lib/utils/helpers/**`| Helper functions (dates, storage, parsing, constants, etc.) |
| `src/lib/utils/configs/**`| Config (e.g. keys, settings) |
| `src/lib/utils/WeekDataConverter` | Logic that converts data to week-based format |

So when we talk about “coverage” on this page, we mean coverage of **these** areas. Other code is out of scope for this report.

---

## Coverage results (latest run)

The table below is a **snapshot** of the last coverage run. Each row is a file or a group of files; the numbers are the four percentages explained above.

**How to read it:**  
- **100%** = every statement/line/branch/function in that file was run by tests.  
- **Lower numbers** = some code wasn’t run; the “Uncovered Line #s” column tells you where.

| File | % Stmts | % Branch | % Funcs | % Lines | Uncovered Line #s |
|------|---------|----------|---------|---------|-------------------|
| **All files** | 85.7 | 70.48 | 86.85 | 86.14 | |
| **Hooks** | 86.7 | 67.8 | 89.36 | 88.05 | |
| useAnalytics.ts | 89.16 | 71.89 | 90.9 | 93.96 | 202-203, 243-252, 444-445 |
| useAuthSync.ts | 90.62 | 63.15 | 75 | 96.42 | 45 |
| useDemand.ts | 91.4 | 72.56 | 93.33 | 92.62 | 372, 396, 409, 428-441, 598, 635-636 |
| useDemandFilters.ts | 100 | 92.59 | 100 | 100 | 33, 36 |
| useFva.ts | 80.15 | 64.81 | 72 | 84.4 | 65, 107-117, 128, 209-213, 225-226 |
| useIdr.ts | 96.93 | 76.66 | 100 | 98.78 | 37 |
| useInventoryOptimization.ts | 95.83 | 55.17 | 100 | 100 | 33-37, 63-73 |
| useLogout.ts | 98.57 | 50 | 100 | 98.52 | 181 |
| useMediaQuery.ts | 100 | 66.66 | 100 | 100 | 3 |
| useNavAttributes.ts | 100 | 93.54 | 100 | 100 | 19, 119 |
| useSop.ts | 83.56 | 59.8 | 87.23 | 86.13 | 128, 303, 452-453, 469-508, 525-526 |
| useSupply.ts | 79.17 | 61.03 | 85.71 | 78.59 | 4, 1084-1095, 1404, 1441, 1445, 1452 |
| useTreeData.ts | 88.8 | 75.92 | 86.36 | 92 | 31-33, 88-89, 107, 129, 142 |
| **utils** | 89.76 | 91.3 | 100 | 88.88 | |
| WeekDataConverter.tsx | 89.76 | 91.3 | 100 | 88.88 | 150-151, 177-178, 214-215, 242-243 |
| **utils/configs** | 86.66 | 66.66 | 66.66 | 91.66 | |
| index.ts | 83.33 | 0 | 66.66 | 90 | 15 |
| keys.ts | 100 | 100 | 100 | 100 | |
| **utils/helpers** | 84.17 | 73.34 | 83.11 | 83.61 | |
| Storage.ts | 95 | 80.41 | 100 | 95.78 | 210-211, 227-228 |
| colors.ts | 100 | 100 | 100 | 100 | |
| constants.ts | 100 | 100 | 100 | 100 | |
| debounce.ts | 100 | 100 | 100 | 100 | |
| elementizers.tsx | 93.12 | 85.47 | 88.23 | 92.56 | 140-141, 146, 218-223, 227-230, 292 |
| espaceRemover.ts | 100 | 100 | 100 | 100 | |
| excelFileParser.ts | 94.44 | 83.58 | 90.9 | 95.3 | 65-68, 84, 116-117 |
| exportFiles.ts | 92.85 | 92.85 | 50 | 92.3 | 15, 46 |
| granularityData.ts | 95.55 | 72.72 | 100 | 96.34 | 21, 36, 128 |
| index.ts | 71.12 | 57.2 | 70.92 | 69.64 | (many scattered) |
| isExpired.ts | 100 | 100 | 100 | 100 | |
| streamingFileParser.ts | 94.25 | 73.19 | 90 | 93.97 | 117, 139, 153, 192-198, 432-438, 444 |
| supplyPlanningDataGenerator.ts | 100 | 100 | 100 | 100 | |

*To refresh this table: run `yarn test:ci` (or `npm test -- --coverage --watchAll=false`), then copy the terminal table here.*

---

## Where are the test files?

Tests live under the **`tests/`** folder. Structure mirrors the app: e.g. hooks are tested in `tests/hooks/`, utilities in `tests/utils/`.

**If you’re adding a test:**  
- Find the **source file** (e.g. `src/lib/Hooks/useSupply.ts`).  
- Put the test in the matching place under `tests/` (e.g. `tests/hooks/useSupply.test.tsx`).  
- Name the file like the source plus `.test.ts` or `.test.tsx`.

### By area

**Hooks** (`tests/hooks/`) – one test file per hook, e.g. `useSupply.test.tsx`, `useIdr.test.tsx`.

**Utilities** (`tests/utils/`) – one test file per util, e.g. `Storage.test.ts`, `constants.test.ts`, `helpersIndex.test.ts`.

**Components** (`tests/components/`) – e.g. `Scaffold.test.tsx`, `TreeNavigator.test.tsx`, and tests under `pages/`.

**Pages** (`tests/pages/`) – e.g. supply and S&OP page tests.

The tables below list each test file, which source file it tests, and a short note.

### Hooks

| Test file | Tests this source file | What it’s about |
|-----------|------------------------|------------------|
| useAnalytics.test.tsx | useAnalytics.ts | Analytics data and filters |
| useAuthSync.test.tsx | useAuthSync.ts | Auth sync |
| useDemand.test.tsx | useDemand.ts | Demand planning |
| useDemandFilters.test.tsx | useDemandFilters.ts | Demand filters |
| useFva.test.tsx | useFva.ts | FVA |
| useIdr.test.tsx | useIdr.ts | IDR coverage report, pegging, pagination |
| useInventoryOptimization.test.tsx | useInventoryOptimization.ts | Inventory optimization |
| useLogout.test.tsx | useLogout.ts | Logout and state reset |
| useMediaQuery.test.tsx | useMediaQuery.ts | Responsive media queries |
| useNavAttributes.test.tsx | useNavAttributes.ts | Nav attributes |
| useSop.test.tsx | useSop.ts | S&OP |
| useSupply.test.tsx | useSupply.ts | Supply/MPS, coverage, parameters, tree |
| useTreeData.test.tsx | useTreeData.ts | Tree data fetch and build |

### Utilities

| Test file | Tests this source file | What it’s about |
|-----------|------------------------|------------------|
| constants.test.ts | constants.ts | Date formats, error measures, roles |
| debounce.test.ts | debounce.ts | Debounce and throttle |
| elementizers.test.tsx | elementizers.tsx | Table/element helpers |
| espaceRemover.test.ts | espaceRemover.ts | Space removal |
| excelFileParser.test.ts | excelFileParser.ts | Excel/CSV parsing, chunking, forecast |
| exportFiles.test.ts | exportFiles.ts | Export to PDF/image |
| granularityData.test.ts | granularityData.ts | Granularity and horizon |
| helpersIndex.test.ts | helpers/index.ts | Dates, horizon, templates, formatting |
| colors.test.ts | colors.ts | Graph and coverage colors |
| isExpired.test.ts | isExpired.ts | Token expiration |
| Storage.test.ts | Storage.ts | Cookie-backed storage |
| streamingFileParser.test.ts | streamingFileParser.ts | Streaming CSV/Excel parsing |
| supplyPlanningDataGenerator.test.ts | supplyPlanningDataGenerator.ts | Mock supply data |
| weekDataConverter.test.ts | WeekDataConverter.tsx | Week-based data conversion |

### Components and pages

| Test file | What it’s about |
|-----------|------------------|
| Scaffold.test.tsx | Layout scaffold |
| TreeNavigator.test.tsx | Tree navigation |
| pages/supply/IdrGrid.test.tsx | IDR grid |
| pages/settings/NavigatorSettings.test.tsx | Navigator settings |
| pages/settings/SettingsMenu.test.tsx | Settings menu |
| supply/index.test.tsx | Supply page |
| supply/supplyNavigator.test.tsx | Supply navigator |
| supply/extractItems.test.tsx, extractItemsFromNode.test.tsx | Item extraction |
| sop/index.test.tsx | S&OP page |

---

## Tips: where we usually add tests

When we improve coverage, we often focus on:

1. **Utils and helpers** – Parsers, storage, date/format helpers, constants.  
2. **Hooks** – Especially branches and error handling (e.g. API failures, empty data).  
3. **Edge cases** – Invalid input, empty arrays, missing “next/previous” page, catch blocks.

So if you’re not sure where to start, files with **low Branch %** or **many Uncovered Line #s** in the table above are good candidates.

---

## How to update this page

1. Run coverage: `yarn test:ci` or `npm test -- --coverage --watchAll=false`.
2. Copy the **terminal table** (the one with File, % Stmts, % Branch, etc.).
3. Paste it into the **Coverage results (latest run)** section above, replacing the old table.
4. If we add new test files or new code we care about for coverage, add them to the **Test Files Reference** tables and, if needed, to the “Which code is included” section.

---

## More detail (for later)

- **Unit test scope and checklist:** `docs/user-story-unit-test-coverage.md`  
- **What we run for coverage:** `jest.config.ts` (see `collectCoverageFrom`)  
- **Global test setup:** `jest.setup.ts`
