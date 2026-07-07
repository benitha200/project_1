'use client'

import React, {
  useCallback,
  useEffect,
  useRef,
  useState,
  useMemo,
} from 'react';
import { Button, Input, message, Spin, Table } from "antd";
import type { InputRef } from 'antd/es/input';
import moment from 'moment';
import { TAny } from 'lib/typings';
import {
  EditableCell,
  EditableRow,
} from 'components/EditableRow';
import { getGranularityDateFormatDisplay } from 'lib/utils/helpers';
import { HiChevronDoubleLeft, HiChevronDoubleRight, HiChevronLeft, HiChevronRight, HiOutlineArrowLeft, HiOutlineCalendar } from 'react-icons/hi';

type Props = {
  columns;
  data?: TAny[];
  loading?: boolean;
  saving?: boolean;
  granularity?: string;
  currentDate?: string;
  onSave?: (
    adjustments: TAny,
    nodeInfo?: TAny,
    options?: { successMessage?: string },
  ) => void | Promise<boolean>;
  onPreviousCycle?: () => void;
  nodeInfo?: TAny;
};

const DemandTable = ({
  columns = [],
  data = [],
  loading = false,
  saving = false,
  granularity = 'd',
  currentDate,
  onSave = async () => false,
  onPreviousCycle: _onPreviousCycle,
  nodeInfo,
}: Props) => {
  type NavAction = 'start' | 'previous' | 'today' | 'next' | 'end';
  const [dataSource, setDataSource] = useState(data);
  const [editingCell, setEditingCell] = useState<{ key: string, dataIndex: string } | null>(null);
  const [selectedCellIds, setSelectedCellIds] = useState<string[]>([]);
  const [bulkAdjustmentDraft, setBulkAdjustmentDraft] = useState('');
  const bulkInputRef = useRef<InputRef | null>(null);
  const selectionAnchorRef = useRef<{ rowKey: string; dataIndex: string } | null>(null);
  const dragStateRef = useRef<{
    origin: { rowKey: string; dataIndex: string } | null;
    hasDragged: boolean;
  }>({ origin: null, hasDragged: false });
  const tableRef = useRef<HTMLDivElement>(null);
  const [hasScrolledToCurrentDay, setHasScrolledToCurrentDay] = useState(false);
  const CENTER_LOOK_AHEAD_DAYS = 6;
  const [stepSelection, setStepSelection] = useState<NavAction>('today');
  const [navLoading, setNavLoading] = useState<NavAction | null>(null);
  const navLoadingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoTodayTriggeredRef = useRef(false);

  const setNavActionLoading = useCallback(
    (action: NavAction, durationMs: number) => {
      setNavLoading(action);
      if (navLoadingTimeoutRef.current) {
        clearTimeout(navLoadingTimeoutRef.current);
      }
      navLoadingTimeoutRef.current = setTimeout(() => {
        setNavLoading(null);
      }, durationMs);
    },
    [],
  );

  useEffect(() => {
    return () => {
      if (navLoadingTimeoutRef.current) {
        clearTimeout(navLoadingTimeoutRef.current);
      }
    };
  }, []);

  // Re-center when the dataset (selection) or granularity changes.
  useEffect(() => {
    setHasScrolledToCurrentDay(false);
    autoTodayTriggeredRef.current = false;
  }, [data, columns, granularity, nodeInfo]);


  // Calculate cell width based on granularity and focus state
  const getCellWidth = (isFocused: boolean = false) => {
    // Base widths increased by 10px for better fit
    const baseWidth = granularity === 'd' ? 55 : 70;
    return baseWidth + (isFocused ? 20 : 0);
  };

  const isEditing = (record: TAny, dataIndex: string) =>
    editingCell && editingCell.key === record.key && editingCell.dataIndex === dataIndex;

  const edit = useCallback((record: TAny, dataIndex: string) => {
    setEditingCell({ key: record.key, dataIndex });
  }, []);

  const suppressNextPlainCellClickRef = useRef(false);

  const handleSave = useCallback(async (row) => {
    const { key } = row;
    delete row.key;
    const adjustments = { [key]: { ...row } };
    const success = typeof onSave === 'function' ? await onSave(adjustments as TAny, nodeInfo) : true;

    // if (!success) {
    //   // Clear the cell value if save failed - revert to original data
    //   const newData = [...(dataSource || [])];
    //   const index = newData.findIndex((item) => key === item.key);
    //   if (index !== -1) {
    //     const dataIndex = Object.keys(adjustments[key])[0];
    //     newData[index][dataIndex] = undefined;
    //     setDataSource(newData);
    //   }
    // } 
    if (!success) {
      const newData = [...(dataSource || [])];
      const index = newData.findIndex((item) => key === item.key);
      if (index !== -1) {
        const rowCopy = { ...newData[index] };           // clone row, not frozen
        const dataIndex = Object.keys(adjustments[key])[0];
        rowCopy[dataIndex] = undefined;                 // safe: mutating our copy
        newData[index] = rowCopy;
        setDataSource(newData);
      }
    }
    else {
      // On success, close the editing cell and let the backend response update the data
      // The useEffect will update dataSource when the data prop changes from the backend
      setEditingCell(null);
    }
  }, [dataSource, onSave]);

  useEffect(() => {
    setDataSource(data);
  }, [data]);

  const getScrollableTableBody = useCallback(() => {
    const byBody = document.querySelector(
      '.demand-table .ant-table-body',
    ) as HTMLElement | null;
    if (byBody) return byBody;

    return document.querySelector(
      '.demand-table .ant-table-content',
    ) as HTMLElement | null;
  }, []);

  const centerTableOnCurrentDate = useCallback((lookAheadDays = CENTER_LOOK_AHEAD_DAYS) => {
    if (!data || data.length === 0) return false;

    // Defer lookup slightly to let Ant table layout settle.
    let attempts = 0;
    const maxAttempts = 8;
    const retryDelayMs = 120;
    let retryTimeoutId: ReturnType<typeof setTimeout> | null = null;

    const tryScroll = () => {
      const selector =
        lookAheadDays > 0
          ? '.demand-table .currentDay-scrollTarget'
          : '.demand-table .currentDay';
      const element =
        document.querySelector(selector) ||
        document.querySelector('.demand-table .currentDay');

      if (element) {
        element.scrollIntoView({ block: 'nearest', inline: 'center' });
        setHasScrolledToCurrentDay(true);
        return;
      }

      attempts += 1;
      if (attempts < maxAttempts) {
        retryTimeoutId = setTimeout(tryScroll, retryDelayMs);
      }
    };

    const timeoutId = setTimeout(tryScroll, 100);
    return () => {
      clearTimeout(timeoutId);
      if (retryTimeoutId) clearTimeout(retryTimeoutId);
    };
  }, [data]);

  useEffect(() => {
    if (hasScrolledToCurrentDay || !data || data.length === 0) return;
    const cleanup = centerTableOnCurrentDate(CENTER_LOOK_AHEAD_DAYS);
    return typeof cleanup === 'function' ? cleanup : undefined;
  }, [data, columns, granularity, nodeInfo, hasScrolledToCurrentDay, centerTableOnCurrentDate]);

  // Horizontal windowing over date columns to avoid rendering the full horizon at once.
  const WINDOW_SIZE = 60;
  const halfWindow = Math.floor(WINDOW_SIZE / 2);
  const todayIndexRef = useRef<number>(-1);

  const dateColumns = useMemo(
    () =>
      (columns || []).filter(
        (col: any) =>
          col &&
          col.dataIndex &&
          col.dataIndex !== 'row_title' &&
          col.dataIndex !== 'key',
      ),
    [columns],
  );

  const parseDateLike = useCallback(
    (value: string, unit: 'day' | 'month', baseYear?: number) => {
      const raw = String(value ?? '').trim();
      if (!raw) return null;

      const formats =
        unit === 'month'
          ? [
            'YYYY-MMM',
            'YYYY-MM',
            'YY-MMM',
            'YY.MMM',
            'MMM-YYYY',
            'MMM.YYYY',
            'MMM-YY',
            'MMM.YY',
            'MMM YYYY',
            'YYYY/MM',
            getGranularityDateFormatDisplay(),
          ]
          : [
            'YYYY-MMM-DD',
            'YYYY-MM-DD',
            'YYYY/MM/DD',
            'YY.MMM.DD',
            'YY-MMM-DD',
            'YY/MM/DD',
            'DD-MMM-YY',
            'DD.MMM.YY',
            'DD-MMM-YYYY',
            'DD.MMM.YYYY',
            'MMM-DD-YYYY',
            'MMM.DD.YYYY',
            'MMM-DD-YY',
            'MMM.DD.YY',
            'MMM-DD',
            'MM-DD',
            'MMM D, YYYY',
            'MMM D YYYY',
            getGranularityDateFormatDisplay(),
            moment.ISO_8601 as any,
          ];

      const strict = moment(raw, formats as any, true);
      if (strict.isValid()) {
        const hasYear = /\b\d{4}\b/.test(raw);
        return !hasYear && baseYear ? strict.year(baseYear) : strict;
      }

      // Handle unix timestamps represented as strings.
      if (/^\d{10,13}$/.test(raw)) {
        const ts = Number(raw);
        if (!Number.isNaN(ts)) {
          const asMoment = moment(raw.length === 10 ? ts * 1000 : ts);
          if (asMoment.isValid()) return asMoment;
        }
      }

      const loose = moment(raw);
      if (loose.isValid()) return loose;

      return null;
    },
    [],
  );

  const normalizeDateToken = useCallback((value: string) => {
    return String(value ?? '')
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, '');
  }, []);

  const parseWeekPart = useCallback(
    (part: string, baseYear: number) => {
      const parsed = parseDateLike(part, 'day', baseYear);
      if (!parsed) return null;

      const hasYear = /^\d{4}-/.test(String(part ?? '').trim());
      return hasYear ? parsed : parsed.year(baseYear);
    },
    [parseDateLike],
  );

  const splitWeekRangeLabel = useCallback((label: string): [string, string] | null => {
    const raw = String(label ?? '').trim();
    if (!raw) return null;
    const separators = ['->', ' to ', ' - ', ' – ', ' — '];
    for (const sep of separators) {
      if (!raw.includes(sep)) continue;
      const parts = raw.split(sep).map((s) => s.trim()).filter(Boolean);
      if (parts.length === 2) return [parts[0], parts[1]];
    }
    return null;
  }, []);

  const getColumnMoment = useCallback(
    (column: any, now: moment.Moment) => {
      const fromDataIndex =
        typeof column?.dataIndex === 'string' ? column.dataIndex.trim() : '';
      const fromKey = typeof column?.key === 'string' ? column.key.trim() : '';
      const fromTitle =
        typeof column?.title === 'string'
          ? column.title.trim()
          : column?.title &&
            typeof column.title === 'object' &&
            typeof column.title.props?.children === 'string'
            ? String(column.title.props.children).trim()
            : '';
      const label = fromDataIndex || fromKey || fromTitle;
      if (!label) return null;

      if (granularity === 'w') {
        const weekParts = splitWeekRangeLabel(label);
        if (!weekParts) return null;
        const [startStr, endStr] = weekParts;
        const start = parseWeekPart(startStr, now.year());
        const end = parseWeekPart(endStr, now.year());
        if (!start || !end) return null;
        return start.clone().add(end.diff(start, 'days') / 2, 'days');
      }

      if (granularity === 'm') {
        return parseDateLike(label, 'month', now.year());
      }

      return parseDateLike(label, 'day', now.year());
    },
    [granularity, parseDateLike, parseWeekPart, splitWeekRangeLabel],
  );

  const getColumnDateLabel = useCallback((column: any): string => {
    if (!column) return '';

    const fromDataIndex =
      typeof column.dataIndex === 'string' ? column.dataIndex.trim() : '';
    if (fromDataIndex) return fromDataIndex;

    const fromKey = typeof column.key === 'string' ? column.key.trim() : '';
    if (fromKey) return fromKey;

    if (typeof column.title === 'string') return column.title.trim();
    if (
      column.title &&
      typeof column.title === 'object' &&
      typeof column.title.props?.children === 'string'
    ) {
      return String(column.title.props.children).trim();
    }

    return '';
  }, []);

  const isColumnMarkedAsCurrentDay = useCallback((col: any) => {
    if (!col) return false;

    const fromColumnClass =
      typeof col.className === 'string' ? col.className : '';
    if (fromColumnClass.split(' ').includes('currentDay')) return true;

    if (typeof col.onHeaderCell === 'function') {
      const header = col.onHeaderCell(col) || {};
      const headerClass =
        typeof header.className === 'string' ? header.className : '';
      if (headerClass.split(' ').includes('currentDay')) return true;
    }

    return false;
  }, []);

  const referenceDate = useMemo(() => {
    if (currentDate) {
      const parsed = moment(
        String(currentDate),
        [
          'YYYY-MM-DD',
          'YYYY-MMM-DD',
          'YYYY-MM-DDTHH:mm:ss',
          'YYYY-MM-DDTHH:mm:ss.SSSZ',
          getGranularityDateFormatDisplay(),
        ],
        true,
      );
      if (parsed.isValid()) return parsed;
    }
    return moment();
  }, [currentDate, granularity]);

  const baseColumns = useMemo(
    () =>
      (columns || []).filter(
        (col: any) =>
          !col ||
          !col.dataIndex ||
          col.dataIndex === 'row_title' ||
          col.dataIndex === 'key',
      ),
    [columns],
  );

  // Number of date columns currently rendered (like IDR's visibleColumnsCount)
  const [visibleColumnsCount, setVisibleColumnsCount] = useState<number>(() => {
    return Math.min(WINDOW_SIZE, dateColumns.length || WINDOW_SIZE);
  });

  // When date columns or granularity change, choose an initial count that
  // ensures the current day is included (and ideally has some look-ahead),
  // similar in spirit to IDR's getInitialVisibleColumns.
  useEffect(() => {
    if (!dateColumns.length) {
      setVisibleColumnsCount(0);
      return;
    }

    const isTodayColumn = (column: any) => {
      const today = referenceDate;
      const dateLabel = getColumnDateLabel(column);
      if (!dateLabel) return false;

      const normalizedLabel = normalizeDateToken(dateLabel);
      const todayTokens = [
        today.format('YYYYMMDD'),
        today.format('YYYYMMMDD'),
        today.format('YYMMDD'),
        today.format('YYMMMDD'),
        normalizeDateToken(today.format('YYYY-MM-DD')),
        normalizeDateToken(today.format('YYYY-MMM-DD')),
        normalizeDateToken(today.format('YY.MMM.DD')),
        normalizeDateToken(today.format('DD.MMM.YY')),
      ];
      if (todayTokens.some((token) => token && token === normalizedLabel)) {
        return true;
      }

      if (granularity === 'w') {
        const weekParts = splitWeekRangeLabel(dateLabel);
        if (!weekParts) return false;
        const [startStr, endStr] = weekParts;
        const startParsed = parseWeekPart(startStr, today.year());
        const endParsed = parseWeekPart(endStr, today.year());
        if (!startParsed || !endParsed) return false;

        const start = startParsed.clone().startOf('day');
        const end = endParsed.clone().endOf('day');

        // Handle year wrap (e.g. week end in next year).
        if (end.isBefore(start)) end.add(1, 'year');

        return today.isSameOrAfter(start, 'day') && today.isSameOrBefore(end, 'day');
      }

      if (granularity === 'm') {
        const month = parseDateLike(dateLabel, 'month', today.year());
        return !!month && month.isSame(today, 'month');
      }

      // Daily: dataIndex is a single day string.
      const day = parseDateLike(dateLabel, 'day', today.year());
      return !!day && day.isSame(today, 'day');
    };

    // Prefer upstream "currentDay" marker from demand planning when available.
    const markedTodayIndex = dateColumns.findIndex((col: any) =>
      isColumnMarkedAsCurrentDay(col),
    );

    let todayIndex =
      markedTodayIndex !== -1
        ? markedTodayIndex
        : dateColumns.findIndex((col: any) => isTodayColumn(col));

    // Fallback for daily only: pick the closest parsed day to reference date.
    // Weekly/monthly must match their interval/month semantics explicitly.
    if (todayIndex === -1 && granularity === 'd') {
      let bestIndex = -1;
      let bestDistance = Number.POSITIVE_INFINITY;
      dateColumns.forEach((col: any, idx: number) => {
        const parsed = getColumnMoment(col, referenceDate);
        if (!parsed || !parsed.isValid()) return;
        const unit: moment.unitOfTime.Diff = 'days';
        const distance = Math.abs(parsed.diff(referenceDate, unit));
        if (distance < bestDistance) {
          bestDistance = distance;
          bestIndex = idx;
        }
      });
      todayIndex = bestIndex;
    }
    todayIndexRef.current = todayIndex;

    let desired = WINDOW_SIZE;

    if (todayIndex !== -1) {
      // Make sure we include today plus some look-ahead
      desired = Math.max(WINDOW_SIZE, todayIndex + halfWindow);
    }

    const clamped = Math.min(desired, dateColumns.length);
    setVisibleColumnsCount(clamped);
  }, [dateColumns, getColumnDateLabel, getColumnMoment, granularity, isColumnMarkedAsCurrentDay, normalizeDateToken, parseDateLike, parseWeekPart, referenceDate, splitWeekRangeLabel]);

  const visibleDateColumns = useMemo(
    () => dateColumns.slice(0, visibleColumnsCount),
    [dateColumns, visibleColumnsCount],
  );

  const visibleColumns = useMemo(
    () => [...baseColumns, ...visibleDateColumns],
    [baseColumns, visibleDateColumns],
  );

  const makeCellId = useCallback(
    (rowKey: string, dataIndex: string) => `${rowKey}\x1f${dataIndex}`,
    [],
  );

  const fillRectangleSelection = useCallback(
    (
      a: { rowKey: string; dataIndex: string },
      b: { rowKey: string; dataIndex: string },
    ) => {
      const rowKeys = dataSource.map((r) => r.key);
      const ri = rowKeys.indexOf(a.rowKey);
      const rj = rowKeys.indexOf(b.rowKey);
      const dateCols = visibleDateColumns;
      const ci = dateCols.findIndex((c: TAny) => c.dataIndex === a.dataIndex);
      const cj = dateCols.findIndex((c: TAny) => c.dataIndex === b.dataIndex);
      if (ri === -1 || rj === -1 || ci === -1 || cj === -1) {
        return { ids: [] as string[], skipped: 0 };
      }
      const minR = Math.min(ri, rj);
      const maxR = Math.max(ri, rj);
      const minC = Math.min(ci, cj);
      const maxC = Math.max(ci, cj);
      let skipped = 0;
      const ids: string[] = [];
      for (let r = minR; r <= maxR; r++) {
        const row = dataSource[r];
        for (let c = minC; c <= maxC; c++) {
          const col = dateCols[c] as TAny;
          if (!row?.editable) {
            skipped++;
            continue;
          }
          ids.push(makeCellId(row.key, col.dataIndex as string));
        }
      }
      return { ids, skipped };
    },
    [dataSource, visibleDateColumns, makeCellId],
  );

  const selectedSet = useMemo(
    () => new Set(selectedCellIds),
    [selectedCellIds],
  );

  const clearBulkSelection = useCallback(() => {
    setSelectedCellIds([]);
    setBulkAdjustmentDraft('');
  }, []);

  useEffect(() => {
    setSelectedCellIds([]);
    setBulkAdjustmentDraft('');
  }, [data]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && selectedCellIds.length > 0) {
        clearBulkSelection();
        setEditingCell(null);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => document.removeEventListener('keydown', onKeyDown);
  }, [selectedCellIds.length, clearBulkSelection]);

  useEffect(() => {
    const endDrag = () => {
      const d = dragStateRef.current;
      if (d.hasDragged) {
        suppressNextPlainCellClickRef.current = true;
      }
      dragStateRef.current = { origin: null, hasDragged: false };
    };
    document.addEventListener('mouseup', endDrag);
    return () => document.removeEventListener('mouseup', endDrag);
  }, []);

  useEffect(() => {
    if (selectedCellIds.length >= 2) {
      bulkInputRef.current?.focus();
    }
  }, [selectedCellIds.length]);

  const handleEditableCellClick = useCallback(
    (e: React.MouseEvent, record: TAny, dataIndex: string) => {
      if (!record.editable) return;

      if (e.metaKey || e.ctrlKey) {
        e.preventDefault();
        const id = makeCellId(record.key, dataIndex);
        setSelectedCellIds((prev) => {
          const next = new Set(prev);
          if (next.has(id)) next.delete(id);
          else next.add(id);
          return Array.from(next);
        });
        selectionAnchorRef.current = { rowKey: record.key, dataIndex };
        setEditingCell(null);
        return;
      }

      if (e.shiftKey && selectionAnchorRef.current) {
        e.preventDefault();
        const { ids, skipped } = fillRectangleSelection(
          selectionAnchorRef.current,
          { rowKey: record.key, dataIndex },
        );
        setSelectedCellIds(ids);
        setEditingCell(null);
        if (skipped > 0) {
          message.info(`${skipped} non-editable cell(s) skipped.`);
        }
        return;
      }

      if (suppressNextPlainCellClickRef.current) {
        suppressNextPlainCellClickRef.current = false;
        selectionAnchorRef.current = { rowKey: record.key, dataIndex };
        return;
      }

      setSelectedCellIds([]);
      selectionAnchorRef.current = { rowKey: record.key, dataIndex };
      edit(record, dataIndex);
    },
    [edit, fillRectangleSelection, makeCellId],
  );

  const handleBulkMouseDown = useCallback(
    (e: React.MouseEvent, record: TAny, dataIndex: string) => {
      if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey) return;
      if (!record.editable) return;
      dragStateRef.current = {
        origin: { rowKey: record.key, dataIndex },
        hasDragged: false,
      };
    },
    [],
  );

  const handleBulkMouseEnter = useCallback(
    (e: React.MouseEvent, record: TAny, dataIndex: string) => {
      if (e.buttons !== 1) return;
      const origin = dragStateRef.current.origin;
      if (!origin || !record.editable) return;
      dragStateRef.current.hasDragged = true;
      const { ids, skipped } = fillRectangleSelection(origin, {
        rowKey: record.key,
        dataIndex,
      });
      setSelectedCellIds(ids);
      selectionAnchorRef.current = { rowKey: record.key, dataIndex };
      setEditingCell(null);
      if (skipped > 0) {
        message.info(`${skipped} non-editable cell(s) skipped.`);
      }
    },
    [fillRectangleSelection],
  );

  const applyBulkAdjustment = useCallback(async () => {
    if (selectedCellIds.length < 2) return;
    const raw = bulkAdjustmentDraft.trim();
    const num = Number.parseInt(raw, 10);
    if (raw === '' || num === 0 || Number.isNaN(num)) {
      message.info('The adjustment is ignored');
      return;
    }
    if (num < 1) {
      message.error('Enter a positive adjustment of at least 1.');
      return;
    }

    const merged: Record<string, Record<string, { value: string; message: string }>> = {};
    let applied = 0;
    for (const id of selectedCellIds) {
      const sep = id.indexOf('\x1f');
      if (sep === -1) continue;
      const rowKey = id.slice(0, sep);
      const cellDataIndex = id.slice(sep + 1);
      const row = dataSource.find((r) => r.key === rowKey);
      if (!row?.editable) continue;
      if (!merged[rowKey]) merged[rowKey] = {};
      merged[rowKey][cellDataIndex] = { value: String(num), message: 'N/A' };
      applied++;
    }

    if (applied === 0) {
      message.warning('No editable cells in the selection.');
      return;
    }

    const success =
      typeof onSave === 'function'
        ? await onSave(merged, nodeInfo, {
          successMessage: `Applied adjustment to ${applied} cell${applied === 1 ? '' : 's'}`,
        })
        : true;
    if (success) {
      clearBulkSelection();
      setEditingCell(null);
    }
  }, [
    bulkAdjustmentDraft,
    clearBulkSelection,
    dataSource,
    nodeInfo,
    onSave,
    selectedCellIds,
  ]);

  const totalDateColumns = dateColumns.length;
  const [viewRange, setViewRange] = useState<{ start: number; end: number }>({
    start: 0,
    end: 0,
  });

  const updateViewRange = useCallback(() => {
    if (!totalDateColumns) {
      setViewRange({ start: 0, end: 0 });
      return;
    }

    const tableBody = getScrollableTableBody();
    const loaded = Math.min(visibleColumnsCount, totalDateColumns);
    if (!tableBody) {
      setViewRange({
        start: loaded ? 1 : 0,
        end: loaded ? Math.min(loaded, WINDOW_SIZE) : 0,
      });
      return;
    }

    const headerCell = document.querySelector(
      '.demand-table .ant-table-thead th.mps-date-column-header',
    ) as HTMLElement | null;
    const widthFromDom = headerCell?.getBoundingClientRect().width || 0;
    const columnWidth = widthFromDom > 0 ? widthFromDom : getCellWidth(false);

    const rawStart = Math.floor(tableBody.scrollLeft / columnWidth) + 1;
    const visibleCount = Math.max(1, Math.ceil(tableBody.clientWidth / columnWidth));
    const start = Math.max(1, Math.min(rawStart, loaded));
    const end = Math.max(start, Math.min(loaded, start + visibleCount - 1));

    setViewRange({ start, end });
  }, [getScrollableTableBody, totalDateColumns, visibleColumnsCount]);

  // Grow the visible columns count as the user scrolls right, like IDR.
  useEffect(() => {
    if (!totalDateColumns || visibleColumnsCount >= totalDateColumns) return;

    let timeoutId: ReturnType<typeof setTimeout> | null = null;
    let tableBody: HTMLElement | null = null;
    let cleanupFn: (() => void) | null = null;

    const setupScrollListener = () => {
      // Find the scrollable table body for the demand table
      tableBody = document.querySelector(
        '.demand-table .ant-table-body',
      ) as HTMLElement | null;

      if (!tableBody) {
        tableBody = document.querySelector(
          '.demand-table .ant-table-content',
        ) as HTMLElement | null;
      }

      if (!tableBody) {
        // Retry after a short delay if the body is not yet in the DOM
        timeoutId = setTimeout(setupScrollListener, 100);
        return;
      }

      const handleScroll = () => {
        if (!tableBody) return;

        const { scrollLeft, scrollWidth, clientWidth } = tableBody;
        const distanceFromRight = scrollWidth - scrollLeft - clientWidth;
        const threshold = 200;

        // If today isn't yet rendered in the current horizontal window,
        // ensure it becomes available as the user scrolls toward it.
        const todayTarget =
          todayIndexRef.current !== -1
            ? Math.min(todayIndexRef.current + halfWindow, totalDateColumns)
            : null;
        if (
          todayTarget != null &&
          visibleColumnsCount < todayTarget &&
          scrollLeft > 0
        ) {
          setVisibleColumnsCount(todayTarget);
          return;
        }

        if (
          distanceFromRight < threshold &&
          visibleColumnsCount < totalDateColumns
        ) {
          const increment = WINDOW_SIZE; // mirror IDR: grow by a window at a time
          setVisibleColumnsCount((prev) =>
            Math.min(prev + increment, totalDateColumns),
          );
        }
      };

      tableBody.addEventListener('scroll', handleScroll, {
        passive: true,
      } as any);

      cleanupFn = () => {
        if (tableBody) {
          tableBody.removeEventListener('scroll', handleScroll);
        }
      };
    };

    setupScrollListener();

    return () => {
      if (timeoutId) {
        clearTimeout(timeoutId);
      }
      if (cleanupFn) {
        cleanupFn();
      }
    };
  }, [totalDateColumns, visibleColumnsCount]);

  useEffect(() => {
    updateViewRange();

    const tableBody = getScrollableTableBody();
    if (!tableBody) return;

    const onScroll = () => updateViewRange();
    const onResize = () => updateViewRange();
    tableBody.addEventListener('scroll', onScroll, { passive: true } as any);
    window.addEventListener('resize', onResize);

    return () => {
      tableBody.removeEventListener('scroll', onScroll);
      window.removeEventListener('resize', onResize);
    };
  }, [getScrollableTableBody, updateViewRange]);

  const handleStart = useCallback(() => {
    const tableBody = getScrollableTableBody();
    if (!tableBody) return;
    tableBody.scrollTo({ left: 0, behavior: 'smooth' });
  }, [getScrollableTableBody]);

  const handlePreviousStep = useCallback(() => {
    const tableBody = getScrollableTableBody();
    if (!tableBody) return;
    const step = Math.max(1, Math.round(tableBody.clientWidth * 0.35));
    tableBody.scrollTo({
      left: Math.max(0, tableBody.scrollLeft - step),
      behavior: 'smooth',
    });
  }, [getScrollableTableBody]);

  const centerOnTodayByDomPosition = useCallback(() => {
    const target = (document.querySelector(
      '.demand-table .currentDay-scrollTarget',
    ) ||
      document.querySelector(
        '.demand-table .currentDay',
      )) as HTMLElement | null;
    if (!target) {
      return false;
    }
    target.scrollIntoView({
      block: 'nearest',
      inline: 'center',
      behavior: 'smooth',
    });
    setHasScrolledToCurrentDay(true);
    return true;
  }, []);

  const centerOnTodayByIndex = useCallback(() => {
    const tableBody = getScrollableTableBody();
    if (!tableBody) return false;

    const todayIndex = todayIndexRef.current;
    if (todayIndex < 0) return false;

    const columnWidth = getCellWidth(false);
    const targetCenter = todayIndex * columnWidth + columnWidth / 2;
    const nextLeft = Math.max(0, targetCenter - tableBody.clientWidth / 2);
    tableBody.scrollTo({ left: nextLeft, behavior: 'smooth' });
    return true;
  }, [getScrollableTableBody]);

  const handleToday = useCallback(() => {
    // Make sure today's column exists in the rendered horizontal window.
    const todayIndex = todayIndexRef.current;

    if (todayIndex !== -1) {
      const requiredVisibleColumns = todayIndex + 1;
      if (visibleColumnsCount < requiredVisibleColumns) {
        setVisibleColumnsCount(requiredVisibleColumns);
      }
    }

    // Retry a few times because Ant table may reflow after visible columns update.
    let attempts = 0;
    const maxAttempts = 8;
    const retryDelayMs = 120;
    let retryTimeoutId: ReturnType<typeof setTimeout> | null = null;

    const tryCenter = () => {
      const centered = centerOnTodayByIndex() || centerOnTodayByDomPosition();
      if (centered) return;

      // With horizontal windowing, today's column may not be rendered yet.
      // Grow window toward today (or progressively when todayIndex is unknown) and retry.
      setVisibleColumnsCount((prev) => {
        if (prev >= totalDateColumns) return prev;
        const nextCount =
          todayIndex !== -1
            ? Math.min(totalDateColumns, Math.max(prev, todayIndex + 1))
            : Math.min(totalDateColumns, prev + WINDOW_SIZE);
        return nextCount;
      });

      attempts += 1;
      if (attempts < maxAttempts) {
        retryTimeoutId = setTimeout(tryCenter, retryDelayMs);
      }
    };

    const timeoutId = setTimeout(tryCenter, 80);

    setHasScrolledToCurrentDay(false);

    setTimeout(() => {
      clearTimeout(timeoutId);
      if (retryTimeoutId) clearTimeout(retryTimeoutId);
    }, maxAttempts * retryDelayMs + 200);
  }, [
    centerOnTodayByIndex,
    centerOnTodayByDomPosition,
    visibleColumnsCount,
    totalDateColumns,
  ]);

  const handleNextStep = useCallback(() => {
    const tableBody = getScrollableTableBody();
    if (!tableBody) return;

    if (visibleColumnsCount < totalDateColumns) {
      const columnWidth = Math.max(1, getCellWidth(false));
      const visibleColumnsInViewport = Math.max(
        1,
        Math.ceil(tableBody.clientWidth / columnWidth),
      );
      const loadIncrement = Math.max(
        1,
        Math.round(visibleColumnsInViewport * 0.8),
      );
      setVisibleColumnsCount((prev) =>
        Math.min(prev + loadIncrement, totalDateColumns),
      );
    }

    const step = Math.max(1, Math.round(tableBody.clientWidth * 0.35));
    tableBody.scrollTo({
      left: tableBody.scrollLeft + step,
      behavior: 'smooth',
    });
  }, [getScrollableTableBody, totalDateColumns, visibleColumnsCount]);

  const isAtStart = viewRange.start <= 1;
  const isAtEnd =
    totalDateColumns > 0 &&
    visibleColumnsCount >= totalDateColumns &&
    viewRange.end >= totalDateColumns;

  const handleEnd = useCallback(() => {
    const tableBody = getScrollableTableBody();
    if (!tableBody) return;

    if (visibleColumnsCount < totalDateColumns) {
      setVisibleColumnsCount(totalDateColumns);
      setTimeout(() => {
        const refreshedBody = getScrollableTableBody();
        if (!refreshedBody) return;
        refreshedBody.scrollTo({
          left: refreshedBody.scrollWidth,
          behavior: 'smooth',
        });
      }, 120);
      return;
    }

    tableBody.scrollTo({
      left: tableBody.scrollWidth,
      behavior: 'smooth',
    });
  }, [getScrollableTableBody, totalDateColumns, visibleColumnsCount]);

  const handleStepChange = useCallback((value: NavAction) => {
    setStepSelection(value);
    setNavActionLoading(value, value === 'today' ? 1200 : 400);

    switch (value) {
      case 'start':
        handleStart();
        break;
      case 'previous':
        handlePreviousStep();
        break;
      case 'today':
        handleToday();
        break;
      case 'next':
        handleNextStep();
        break;
      case 'end':
        handleEnd();
        break;
    }
  }, [handleEnd, handleNextStep, handlePreviousStep, handleStart, handleToday, setNavActionLoading]);

  useEffect(() => {
    if (loading || totalDateColumns <= 0 || autoTodayTriggeredRef.current) return;
    autoTodayTriggeredRef.current = true;
    handleStepChange('today');
  }, [handleStepChange, loading, totalDateColumns]);

  // Memoize columns to prevent re-computation on every render
  const cols = useMemo(
    () => {
      return visibleColumns.map((col: any) => {
        // Check if this is a date column (not row_title or key)
        const isDateColumn =
          col.dataIndex !== 'row_title' && col.dataIndex !== 'key';

        // Determine if this column is currently focused/being edited
        const isFocusedColumn =
          isDateColumn && editingCell?.dataIndex === col.dataIndex;

        // Calculate cell width for date columns, adding extra width for focused column
        const cellWidth = getCellWidth(isFocusedColumn);
        const cellWidthPx = `${cellWidth}px`;

        // Base header cell style for date columns - using CSS variable for border color
        const rotatedColumnHeaderStyle = isDateColumn
          ? {
            borderLeft: '1px solid var(--table-border-color)',
            borderRight: 'none',
            borderTop: '1px solid var(--table-border-color)',
            borderBottom: 'none',
            writingMode: 'vertical-rl' as const,
            textOrientation: 'mixed' as any,
            transform: 'rotate(180deg)',
            whiteSpace: 'nowrap',
            height: 'auto',
            width: cellWidthPx,
            minWidth: cellWidthPx,
            maxWidth: cellWidthPx,
            padding: '2px',
            boxSizing: 'border-box' as const,
          }
          : {};

        const buildHeaderCell = (column: TAny) => {
          const baseHeader =
            typeof col.onHeaderCell === 'function'
              ? col.onHeaderCell(column)
              : {};

          const baseClassName =
            typeof baseHeader.className === 'string'
              ? baseHeader.className
              : '';

          const now = referenceDate;
          const lookAhead = now.clone().add(6, 'days');

          const isColumnContainingDate = (dateLabel: string, date: moment.Moment) => {
            if (granularity === 'w') {
              const weekParts = splitWeekRangeLabel(dateLabel);
              if (!weekParts) return false;
              const [startStr, endStr] = weekParts;
              const startParsed = parseWeekPart(startStr, now.year());
              const endParsed = parseWeekPart(endStr, now.year());
              if (!startParsed || !endParsed) return false;

              const start = startParsed.clone().startOf('day');
              const end = endParsed.clone().endOf('day');

              // Handle year wrap (e.g. week end in next year).
              if (end.isBefore(start)) end.add(1, 'year');

              return (
                date.isSameOrAfter(start, 'day') &&
                date.isSameOrBefore(end, 'day')
              );
            }

            if (granularity === 'm') {
              const month = parseDateLike(dateLabel, 'month', now.year());
              return !!month && month.isSame(date, 'month');
            }

            const day = parseDateLike(dateLabel, 'day', now.year());
            return !!day && day.isSame(date, 'day');
          };

          const dateLabel = getColumnDateLabel(column);

          const isTodayColumn =
            isDateColumn &&
            !!dateLabel &&
            isColumnContainingDate(dateLabel, now);

          const isScrollTargetColumn =
            isDateColumn &&
            !!dateLabel &&
            isColumnContainingDate(dateLabel, lookAhead);

          return {
            ...baseHeader,
            style: {
              ...(baseHeader.style || {}),
              ...rotatedColumnHeaderStyle,
            },
            className: [
              baseClassName,
              isDateColumn ? 'mps-date-column-header' : '',
              isTodayColumn ? 'currentDay' : '',
              isScrollTargetColumn ? 'currentDay-scrollTarget' : '',
            ]
              .filter(Boolean)
              .join(' ')
              .trim(),
          };
        };

        if (col.editable) {
          return {
            ...col,
            className: `${isDateColumn ? 'mps-date-column' : ''
              } ${isFocusedColumn ? 'demand-focused-column-cell' : ''}`.trim() ||
              col.className,
            onHeaderCell: isDateColumn ? buildHeaderCell : col.onHeaderCell,
            onCell: (record: TAny) => {
              // Merge with existing onCell if it exists
              const existingOnCell = col.onCell ? col.onCell(record) : {};
              const isColumnFocused =
                isDateColumn && editingCell?.dataIndex === col.dataIndex;
              const cellWidth = getCellWidth(isColumnFocused);
              const bulkSelected =
                record.editable &&
                selectedSet.has(makeCellId(record.key, col.dataIndex as string));
              return {
                ...existingOnCell,
                record,
                editable: record?.editable,
                dataIndex: col.dataIndex,
                title: col.title,
                requireMessage: 'Adjustment',
                className: [
                  'demand-editable-row',
                  'min-h-[2rem]',
                  isDateColumn ? 'mps-date-column' : '',
                  isColumnFocused ? 'demand-focused-column-cell' : '',
                  bulkSelected ? 'demand-bulk-selected' : '',
                ]
                  .filter(Boolean)
                  .join(' '),
                style: {
                  padding: isDateColumn ? '4px' : 0,
                  ...(isDateColumn ? {
                    width: `${cellWidth}px`,
                    minWidth: `${cellWidth}px`,
                    maxWidth: `${cellWidth}px`,
                    height: '35px',
                    boxSizing: 'border-box',
                  } : {}),
                },
                handleSave,
                loading,
                editing: isEditing(record, col.dataIndex),
                onClick: record.editable
                  ? (e) => handleEditableCellClick(e, record, col.dataIndex as string)
                  : undefined,
                onMouseDown: record.editable
                  ? (e) => handleBulkMouseDown(e, record, col.dataIndex as string)
                  : undefined,
                onMouseEnter: record.editable
                  ? (e) => handleBulkMouseEnter(e, record, col.dataIndex as string)
                  : undefined,
              };
            },
          };
        }

        // Special handling for row_title column
        if (col.dataIndex === 'row_title') {
          return {
            ...col,
            render: (text: string) => <span>{text}</span>,
            onCell: (record: TAny) => ({
              record,
              className: 'extend-padding font-medium',
            }),
          };
        }

        const isColumnFocused =
          isDateColumn && editingCell?.dataIndex === col.dataIndex;

        return {
          ...col,
          className: `${isDateColumn ? 'mps-date-column' : ''
            } ${isColumnFocused ? 'demand-focused-column-cell' : ''}`.trim() ||
            col.className,
          onHeaderCell: isDateColumn ? buildHeaderCell : col.onHeaderCell,
          onCell: (record: TAny) => ({
            record,
            className: `${isDateColumn ? 'mps-date-column ' : ''
              }extend-padding font-medium`,
            style: isDateColumn ? {
              width: `${cellWidth}px`,
              minWidth: `${cellWidth}px`,
              maxWidth: `${cellWidth}px`,
              height: '35px',
              padding: '4px',
              boxSizing: 'border-box',
            } : undefined,
          }),
        };
      });
    },
    [
      visibleColumns,
      dataSource,
      editingCell,
      getColumnDateLabel,
      loading,
      handleSave,
      granularity,
      parseDateLike,
      parseWeekPart,
      referenceDate,
      splitWeekRangeLabel,
      selectedSet,
      makeCellId,
      handleEditableCellClick,
      handleBulkMouseDown,
      handleBulkMouseEnter,
    ],
  );

  const components = useRef({
    body: { cell: EditableCell, row: EditableRow },
  });

  return (
    <>
      {/* {!loading && !isAdmin && (
        <div className="flex justify-end mb-2">
          <Button
            color="primary"
            variant="solid"
            icon={<BiImport />}
            disabled={disabled}
            onClick={onPreviousCycle}
          >
            Previous cycle
          </Button>
        </div>
      )} */}
      <style>{`
        .demand-table .ant-table-thead > tr > th.mps-date-column-header {
          border-left: 1px solid var(--table-border-color) !important;
          border-right: none !important;
          border-top: 1px solid var(--table-border-color) !important;
          border-bottom: none !important;
          writing-mode: vertical-rl !important;
          text-orientation: mixed !important;
          transform: rotate(180deg) !important;
          white-space: nowrap !important;
          height: auto !important;
          vertical-align: bottom !important;
          padding: 2px !important;
          box-sizing: border-box !important;
        }
        .demand-table .ant-table-thead > tr > th.mps-date-column-header::before {
          display: none !important;
        }
        .demand-table .ant-table-tbody > tr > td.mps-date-column {
          height: 35px !important;
          padding: 4px !important;
          overflow: hidden !important;
          box-sizing: border-box !important;
        }
        .demand-table[data-granularity="d"] .ant-table-tbody > tr > td.mps-date-column {
          width: 55px !important;
          min-width: 55px !important;
          max-width: 55px !important;
        }
        .demand-table[data-granularity="w"] .ant-table-tbody > tr > td.mps-date-column,
        .demand-table[data-granularity="m"] .ant-table-tbody > tr > td.mps-date-column {
          width: 70px !important;
          min-width: 70px !important;
          max-width: 70px !important;
        }
        .demand-table[data-granularity="d"] .ant-table-thead > tr > th.mps-date-column-header {
          width: 55px !important;
          min-width: 55px !important;
          max-width: 55px !important;
        }
        .demand-table[data-granularity="w"] .ant-table-thead > tr > th.mps-date-column-header,
        .demand-table[data-granularity="m"] .ant-table-thead > tr > th.mps-date-column-header {
          width: 70px !important;
          min-width: 70px !important;
          max-width: 70px !important;
        }
        /* Focused column: add extra 10px for better editing experience */
        .demand-table[data-granularity="d"] .ant-table-tbody > tr > td.mps-date-column.demand-focused-column-cell {
          width: 65px !important;
          min-width: 65px !important;
          max-width: 65px !important;
        }
        .demand-table[data-granularity="w"] .ant-table-tbody > tr > td.mps-date-column.demand-focused-column-cell,
        .demand-table[data-granularity="m"] .ant-table-tbody > tr > td.mps-date-column.demand-focused-column-cell {
          width: 80px !important;
          min-width: 80px !important;
          max-width: 80px !important;
        }
        .demand-table[data-granularity="d"] .ant-table-thead > tr > th.mps-date-column-header.demand-focused-column-header {
          width: 65px !important;
          min-width: 65px !important;
          max-width: 65px !important;
        }
        .demand-table[data-granularity="w"] .ant-table-thead > tr > th.mps-date-column-header.demand-focused-column-header,
        .demand-table[data-granularity="m"] .ant-table-thead > tr > th.mps-date-column-header.demand-focused-column-header {
          width: 80px !important;
          min-width: 80px !important;
          max-width: 80px !important;
        }
        .demand-table .ant-table-tbody > tr > td.mps-date-column > div {
          overflow: hidden !important;
          text-overflow: ellipsis !important;
          white-space: nowrap !important;
          width: 100% !important;
        }
        /* Fixed label column (row_title) - 250px width, min-width, max-width */
        .demand-table .ant-table-thead > tr > th.ant-table-cell-fix-left:first-child,
        .demand-table .ant-table-tbody > tr > td.ant-table-cell-fix-left:first-child {
          width: 250px !important;
          min-width: 250px !important;
          max-width: 250px !important;
          box-sizing: border-box !important;
        }
        /* Style editable rows with header background color */
        .demand-table .ant-table-tbody > tr.demand-editable-row-background > td {
          background-color: var(--table-header-bg) !important;
        }
        .demand-table .ant-table-tbody > tr.demand-editable-row-background:hover > td {
          background-color: var(--table-row-hover-bg) !important;
        }
        .demand-table .ant-table-tbody > tr > td.demand-bulk-selected {
          box-shadow: inset 0 0 0 2px var(--ant-color-primary, #1677ff);
        }
        .demand-bulk-adjustment-wrap {
          flex: 0 0 auto;
          width: 400px;
          max-width: 100%;
          min-width: 0;
          box-sizing: border-box;
        }
        .demand-bulk-adjustment-wrap .ant-input-affix-wrapper,
        .demand-bulk-adjustment-wrap .ant-input-outlined,
        .demand-bulk-adjustment-wrap .ant-input {
          width: 100% !important;
          max-width: 100% !important;
          box-sizing: border-box !important;
        }
      `}</style>
      {selectedCellIds.length >= 2 && (
        <div
          className="flex w-full max-w-full flex-wrap flex-row items-center justify-end gap-1 px-3 py-2 mb-2 rounded-md border border-gray-300 dark:border-gray-600 bg-[var(--table-header-bg)]"
          role="region"
          aria-label="Bulk adjustment for selected demand cells"
        >
          <span className="shrink-0 text-sm text-gray-700 dark:text-gray-200">
            {selectedCellIds.length} cells selected
          </span>
          <div
            className="demand-bulk-adjustment-wrap"
            style={{ width: 200, maxWidth: '100%' }}
          >
            <Input
              ref={bulkInputRef}
              type="number"
              min={1}
              autoComplete="off"
              placeholder="Adjustment"
              value={bulkAdjustmentDraft}
              onChange={(e) => setBulkAdjustmentDraft(e.target.value)}
              onPressEnter={() => applyBulkAdjustment()}
              aria-label="Adjustment amount for all selected cells"
              className="!w-full !max-w-full"
            />
          </div>
          <Button
            type="primary"
            size="middle"
            loading={saving}
            onClick={() => applyBulkAdjustment()}
          >
            Apply adjustment
          </Button>
          <Button size="middle" onClick={clearBulkSelection}>
            Cancel
          </Button>
        </div>
      )}
      <Table
        //@ts-ignore
        ref={tableRef}
        columns={cols as TAny}
        components={components.current}
        dataSource={dataSource}
        pagination={false}
        // Horizontal scroll based on content width. We avoid AntD's
        // virtual mode here because this table has very few rows but
        // complex editable cells and rotated headers, and virtual
        // rendering interferes with that layout.
        scroll={{ x: 'max-content' }}
        loading={loading}
        className="demand-table"
        data-granularity={granularity}
        style={{
          border: '1px solid #d1d5db',
          borderRadius: '6px',
        }}
        onRow={(record: TAny) => ({
          className: record?.editable ? 'demand-editable-row-background' : '',
        })}
      />
      {!loading && (
        <div className="flex justify-between items-center my-2 px-3 text-xs text-gray">
          <p>
            Press ESC to clear selection or dismiss the adjustment input. Multi-select: Cmd/Ctrl+click, Shift+click for a range, or click-drag across cells.
          </p>
          <div className="flex items-center gap-2">
            {totalDateColumns > 0 && (
              <div className="flex items-center gap-1">
                <Button
                  size="small"
                  onClick={() => handleStepChange('start')}
                  title="Start"
                  icon={<HiChevronDoubleLeft />}
                  loading={navLoading === 'start'}
                  disabled={!!navLoading || isAtStart}
                />
                <Button
                  size="small"
                  onClick={() => handleStepChange('previous')}
                  title="Previous day"
                  icon={<HiChevronLeft />}
                  loading={navLoading === 'previous'}
                  disabled={!!navLoading || isAtStart}
                />
                <Button
                  size="small"
                  onClick={() => handleStepChange('today')}
                  title="Center on current date"
                  icon={<HiOutlineCalendar />}
                  loading={navLoading === 'today'}
                  disabled={!!navLoading}
                >
                  today
                </Button>
                <Button
                  size="small"
                  onClick={() => handleStepChange('next')}
                  title="Next day"
                  icon={<HiChevronRight />}
                  loading={navLoading === 'next'}
                  disabled={!!navLoading || isAtEnd}
                />
                <Button
                  size="small"
                  onClick={() => handleStepChange('end')}
                  title="End"
                  icon={<HiChevronDoubleRight />}
                  loading={navLoading === 'end'}
                  disabled={!!navLoading || isAtEnd}
                />
              </div>
            )}
            {totalDateColumns > 0 && (
              <div className="flex flex-col items-end leading-tight">
                <span className="text-gray-500">
                  Loaded {visibleColumnsCount} of {totalDateColumns} columns{" "}
                  {totalDateColumns > 0 && (
                    <span>
                      ({Math.round((visibleColumnsCount / totalDateColumns) * 100)}%)
                    </span>
                  )}
                </span>
              </div>
            )}
            {saving && (
              <div className="flex flex-row items-center">
                <Spin spinning={saving} size="small" />
                <span className="ml-2 text-primary-500">Saving adjustments...</span>
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};

export default DemandTable;
